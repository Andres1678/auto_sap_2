"""Asignación exacta de casos; no usa coincidencias parciales de nombres."""
import re
import unicodedata
from collections import defaultdict


def normalizar(value):
    value = unicodedata.normalize('NFKD', str(value or ''))
    value = ''.join(c for c in value if not unicodedata.combining(c))
    return ' '.join(re.sub(r'[^A-Z0-9]+', ' ', value.upper()).split())


def indice_consultores(consultores):
    index = defaultdict(set)
    for c in consultores:
        for name in (c.nombre, c.usuario):
            if normalizar(name): index[normalizar(name)].add(c.id)
    return index


def resolver_asignados(value, index):
    raw = str(value or '').strip()
    if normalizar(raw) in index:
        ids = index[normalizar(raw)]
        return set(ids) if len(ids) == 1 else set()
    result = set()
    for part in re.split(r'[;|\n]+', raw):
        ids = index.get(normalizar(part), set())
        if len(ids) == 1: result.update(ids)
    return result


def agrupar_asignaciones(asignaciones):
    groups = {}
    for caso, consultor in asignaciones:
        g = groups.setdefault(consultor.id, {'id': consultor.id, 'nombre': consultor.nombre or consultor.usuario, 'casos': set(), 'estados': {}})
        estado = str(caso.estado or '').strip() or 'Sin estado'
        key = normalizar(estado)
        state = g['estados'].setdefault(key, {'estado': estado, 'ids': set()})
        state['ids'].add(caso.id); g['casos'].add(caso.id)
    result = []
    for group in groups.values():
        result.append({'id': group['id'], 'nombre': group['nombre'], 'total': len(group['casos']),
                       'estados': sorted([{'estado': s['estado'], 'cantidad': len(s['ids'])} for s in group['estados'].values()], key=lambda s:(-s['cantidad'],s['estado']))})
    return sorted(result, key=lambda r:(-r['total'], r['nombre']))
