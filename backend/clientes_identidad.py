"""Resolución de clientes: catálogo oficial y alias; sin coincidencias parciales."""
import re
import unicodedata
from collections import defaultdict


def texto(value):
    value = unicodedata.normalize('NFKD', str(value or '').replace('\u00a0', ' '))
    value = ''.join(c for c in value if not unicodedata.combining(c)).upper()
    return ' '.join(re.sub(r'[^A-Z0-9]+', ' ', value).split())


def clave(value):
    value = texto(value)
    # Solo sufijos al final; conservar las palabras que distinguen sociedades.
    suffix = re.compile(r'\s+(?:S A S|SAS|S A|SA|LTDA|LIMITADA|LLC|INC|E S P|ESP)$')
    while suffix.search(value):
        value = suffix.sub('', value).strip()
    return value


class IndiceClientes:
    def __init__(self, clientes, aliases=()):
        self.clientes = {int(c.id): c for c in clientes}
        self.exactos = defaultdict(set)
        self.normalizados = defaultdict(set)
        self.manuales = defaultdict(set)
        for c in self.clientes.values():
            for attr in ('nombre_cliente', 'razon_social', 'alias'):
                value = getattr(c, attr, None)
                if texto(value):
                    self.exactos[texto(value)].add(c.id)
                    self.normalizados[clave(value)].add(c.id)
        for alias in aliases:
            try:
                cid = int(alias.extra_1)
            except (ValueError, TypeError):
                continue
            if cid in self.clientes and texto(alias.valor):
                self.manuales[texto(alias.valor)].add(cid)

    def resolver(self, value):
        full, normalized = texto(value), clave(value)
        if not full:
            return {'cliente': None, 'motivo': 'SIN NOMBRE', 'candidatos': []}
        for mapping, key, reason in ((self.manuales, full, 'ALIAS MANUAL'),
                                      (self.exactos, full, 'COINCIDENCIA EXACTA'),
                                      (self.normalizados, normalized, 'NOMBRE NORMALIZADO')):
            ids = mapping.get(key, set())
            if ids:
                if len(ids) == 1:
                    return {'cliente': self.clientes[next(iter(ids))], 'motivo': reason, 'candidatos': sorted(ids)}
                return {'cliente': None, 'motivo': 'AMBIGUO', 'candidatos': sorted(ids)}
        return {'cliente': None, 'motivo': 'SIN COINCIDENCIA', 'candidatos': []}

    def resolver_fila(self, row):
        current = getattr(row, 'cliente_id', None)
        if current in self.clientes:
            return {'cliente': self.clientes[current], 'motivo': 'ASOCIACION EXISTENTE', 'candidatos': [current]}
        results = [self.resolver(getattr(row, attr, None)) for attr in ('cliente_asociado_nombre', 'sociedad')]
        ids = {r['cliente'].id for r in results if r['cliente'] is not None}
        if len(ids) > 1 or any(r['motivo'] == 'AMBIGUO' for r in results):
            candidates = sorted({cid for r in results for cid in r['candidatos']})
            return {'cliente': None, 'motivo': 'AMBIGUO', 'candidatos': candidates}
        if len(ids) == 1:
            return next(r for r in results if r['cliente'] is not None)
        return {'cliente': None, 'motivo': 'SIN COINCIDENCIA', 'candidatos': []}


def resumen_mapeo(rows, indice):
    report = {'asociables': 0, 'ya_asociados': 0, 'pendientes': 0, 'ambiguos': 0, 'grupos': []}
    groups = {}
    for row in rows:
        result = indice.resolver_fila(row)
        cliente = result['cliente']
        key = (getattr(row, 'sociedad', None) or '', cliente.id if cliente else None, result['motivo'])
        group = groups.setdefault(key, {'sociedad': key[0], 'cliente_id': cliente.id if cliente else None,
                                       'cliente': cliente.nombre_cliente if cliente else None,
                                       'motivo': result['motivo'], 'candidatos': result['candidatos'], 'casos': 0})
        group['casos'] += 1
        if result['motivo'] == 'ASOCIACION EXISTENTE':
            report['ya_asociados'] += 1
        elif cliente is not None:
            report['asociables'] += 1
        else:
            report['pendientes'] += 1
            if result['motivo'] == 'AMBIGUO': report['ambiguos'] += 1
    report['grupos'] = list(groups.values())
    return report


def obtener_indice():
    """Índice de lectura compartido por solicitud, sin modificar la base."""
    from flask import g
    from backend.models import Cliente, CoeSapFuncionalCatalogo
    if not hasattr(g, '_coe_indice_clientes'):
        clientes = Cliente.query.order_by(Cliente.nombre_cliente.asc()).all()
        aliases = CoeSapFuncionalCatalogo.query.filter_by(tipo='CLIENTE_ALIAS', activo=True).all()
        g._coe_indice_clientes = IndiceClientes(clientes, aliases)
    return g._coe_indice_clientes


def condicion_casos_cliente(model, cliente_id):
    """Incluye históricos inequívocos aun antes de persistir sus asociaciones."""
    from flask import g
    from sqlalchemy import or_
    indice = obtener_indice()
    if not hasattr(g, '_coe_clientes_casos_legacy'):
        groups = defaultdict(list)
        rows = model.query.with_entities(model.id, model.cliente_id, model.cliente_asociado_nombre, model.sociedad).filter(model.cliente_id.is_(None)).yield_per(500)
        for row in rows:
            cliente = indice.resolver_fila(row)['cliente']
            if cliente is not None:
                groups[cliente.id].append(row.id)
        g._coe_clientes_casos_legacy = groups
    ids = g._coe_clientes_casos_legacy.get(cliente_id, [])
    return or_(model.cliente_id == cliente_id, model.id.in_(ids)) if ids else model.cliente_id == cliente_id
