"""Gráfico de casos asignados y detalle paginado de horas por caso."""
from flask import g, request, jsonify
from sqlalchemy import func, or_
from backend.models import db, Consultor, CoeSapFuncionalCalificacion as Caso
from backend.clientes_identidad import obtener_indice
from backend.backlog_evolutivos import _ejecutadas
from backend.backlog_evolutivos_core import CERRADOS, metricas
from backend.casos_consultores_core import normalizar, indice_consultores, resolver_asignados, agrupar_asignaciones, ultima_observacion


def _values(name):
    return {normalizar(v) for v in request.args.getlist(name) if str(v).strip()}


def _poblacion(scope_fn):
    actor = g.current_user
    rol = str(getattr(getattr(actor, 'rol_obj', None), 'nombre', '') or getattr(actor, 'rol', '') or '')
    scope, team = scope_fn(actor, rol)
    if scope not in {'ALL', 'TEAM', 'SELF'}: scope = 'SELF'
    consultores = Consultor.query.all()
    index = indice_consultores(consultores)
    nombres, equipos = _values('consultor'), _values('equipo')
    allowed = {}
    for c in consultores:
        if scope == 'SELF' and c.id != actor.id: continue
        if scope == 'TEAM' and c.equipo_id != team: continue
        if nombres and not ({normalizar(c.nombre), normalizar(c.usuario)} & nombres): continue
        if equipos and normalizar(getattr(getattr(c, 'equipo_obj', None), 'nombre', '')) not in equipos: continue
        allowed[c.id] = c
    clientes_index = obtener_indice()
    seleccion_clientes = _values('cliente')
    ids_cliente = {r['cliente'].id for n in request.args.getlist('cliente') for r in [clientes_index.resolver(n)] if r['cliente'] is not None}
    modulos = _values('modulo')
    query = db.session.query(Caso.id, Caso.numero, Caso.caso_sm, Caso.cliente_id, Caso.cliente_asociado_nombre,
                             Caso.sociedad, Caso.asunto, Caso.asignado_a, Caso.estado, Caso.modulo, Caso.total_horas_estimadas)
    query = query.filter(or_(Caso.estado.is_(None), ~func.upper(func.trim(Caso.estado)).in_(CERRADOS)))
    asignaciones = []
    sin_resolver = 0
    for caso in query.yield_per(500):
        if modulos and normalizar(caso.modulo) not in modulos: continue
        cliente = clientes_index.resolver_fila(caso)['cliente']
        if seleccion_clientes and (cliente is None or cliente.id not in ids_cliente): continue
        resolved = resolver_asignados(caso.asignado_a, index)
        if not resolved and scope == 'ALL': sin_resolver += 1
        for cid in resolved & set(allowed): asignaciones.append((caso, allowed[cid]))
    return asignaciones, sin_resolver, clientes_index


def registrar_casos_consultores(bp, permission_required, scope_fn):
    @bp.route('/casos/consultores-estados', methods=['GET'])
    @permission_required('GRAFICOS_VER')
    def casos_consultores_estados():
        rows, sin_resolver, _ = _poblacion(scope_fn)
        data = agrupar_asignaciones(rows)
        return jsonify(consultores=data, total_casos=len({c.id for c, _ in rows}),
                       total_asignaciones=sum(c['total'] for c in data), sin_asignacion_resuelta=sin_resolver)

    @bp.route('/casos/consultores-estados/detalle', methods=['GET'])
    @permission_required('GRAFICOS_VER')
    def casos_consultores_estados_detalle():
        try:
            consultor_id = int(request.args.get('consultor_id', ''))
            if consultor_id <= 0: raise ValueError('Consultor inválido')
            page = max(1, int(request.args.get('page', '1')))
            size = min(100, max(1, int(request.args.get('page_size', '50'))))
        except (ValueError, TypeError):
            return jsonify(mensaje='Consultor o página inválidos.'), 400
        estado = str(request.args.get('estado') or '').strip()
        if not estado: return jsonify(mensaje='Selecciona un estado.'), 400
        population, _, indice = _poblacion(scope_fn)
        # La población ya está limitada al alcance real del usuario autenticado.
        casos = {c.id:c for c, consultor in population if consultor.id == consultor_id and normalizar(str(c.estado or '').strip() or 'Sin estado') == normalizar(estado)}
        ordered = sorted(casos.values(), key=lambda c:c.id, reverse=True)
        page_rows = ordered[(page-1)*size:page*size]
        # Cargar el historial completo solo para los casos autorizados de la página del modal.
        observaciones = dict(db.session.query(Caso.id, Caso.observaciones).filter(
            Caso.id.in_([c.id for c in page_rows])
        ).all()) if page_rows else {}
        groups, owners = {}, {}
        for caso in page_rows:
            cliente = indice.resolver_fila(caso)['cliente']
            owners[caso.id] = cliente
            if cliente is not None: groups.setdefault(cliente.id, []).append(caso)
        totales, ambiguos = {}, {}
        for cid, rows in groups.items():
            horas, conflictos = _ejecutadas(indice.clientes[cid], rows)
            totales.update(horas); ambiguos.update(conflictos)
        data = []
        for caso in page_rows:
            cliente = owners[caso.id]
            total = totales.get(caso.id)
            metrics = metricas(caso.total_horas_estimadas, total)
            if cliente is None:
                metrics.update(horas_ejecutadas=None, porcentaje=None, horas_restantes=None, horas_excedidas=None)
            data.append(dict(id=caso.id, sd=caso.numero or '', rf=caso.caso_sm or '', asunto=caso.asunto or '',
                             estado=str(caso.estado or '').strip() or 'Sin estado', cliente=cliente.nombre_cliente if cliente else caso.sociedad or 'Sin cliente',
                             observaciones=observaciones.get(caso.id) or '',
                             ultima_observacion=ultima_observacion(observaciones.get(caso.id)),
                             cliente_sin_mapear=cliente is None, registros_ambiguos=ambiguos.get(caso.id,0), **metrics))
        return jsonify(data=data,total=len(ordered),page=page,page_size=size)
