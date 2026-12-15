"""Vista de backlog: estimación, estado y observaciones desde Consolidación."""
import json
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from backend.backlog_seguimiento_core import ultima_observacion
from decimal import Decimal
from flask import request, jsonify, g, current_app
from sqlalchemy import func, or_, and_, case
from sqlalchemy.exc import IntegrityError
from backend.models import db, Cliente, Registro, CoeSapFuncionalCalificacion as Caso, CoeSapBacklogEvolutivo as Backlog
from backend.backlog_evolutivos_core import CERRADOS, texto, identidades, indice_casos, resolver_registro, metricas


def _aliases(cliente):
    from backend.clientes_identidad import obtener_indice
    aliases = {texto(v) for v in (cliente.nombre_cliente, cliente.razon_social, cliente.alias) if texto(v)}
    # Resolver también los nombres históricos de los registros de horas.
    from flask import g
    if not hasattr(g, '_backlog_aliases_registros'):
        indice = obtener_indice()
        grupos = {}
        for (nombre,) in db.session.query(Registro.cliente).distinct().all():
            resolved = indice.resolver(nombre)['cliente']
            if resolved is not None:
                grupos.setdefault(resolved.id, set()).add(texto(nombre))
        g._backlog_aliases_registros = grupos
    return aliases | g._backlog_aliases_registros.get(cliente.id, set())


def _cliente_casos(cliente):
    from backend.clientes_identidad import condicion_casos_cliente
    return condicion_casos_cliente(Caso, cliente.id)


def _sql_clave(column):
    value = func.upper(func.trim(column))
    for char in (' ', '-', '\t', '\r', '\n', '\u00a0'):
        value = func.replace(value, char, '')
    return value


def _ejecutadas(cliente, casos):
    """Agrega en SQL por pareja de IDs; cada fila física cuenta una sola vez."""
    totals = {c.id: Decimal('0') for c in casos}
    ambiguos = {c.id: 0 for c in casos}
    if not casos:
        return totals, ambiguos
    # Incluir también casos fuera de página y cerrados para detectar RF compartidos.
    identities = db.session.query(Caso.id, Caso.numero, Caso.caso_sm).filter(_cliente_casos(cliente)).all()
    index = indice_casos(identities)
    tokens = set()
    for caso in casos:
        tokens.update(identidades(caso.numero) | identidades(caso.caso_sm))
    if not tokens:
        return totals, ambiguos
    aliases = _aliases(cliente)
    for caso in casos:
        if caso.cliente_id == cliente.id:
            aliases.update(texto(v) for v in (caso.cliente_asociado_nombre, caso.sociedad) if texto(v))
    # No buscar por sociedad si pertenece a otro cliente conocido en el catálogo.
    otros = Cliente.query.filter(Cliente.id != cliente.id).all()
    aliases -= {a for c in otros for a in _aliases(c)}
    a, b = _sql_clave(Registro.nro_caso_cliente), _sql_clave(Registro.nro_caso_interno)
    grupos = db.session.query(a.label('caso_cliente'), b.label('caso_interno'),
                             func.sum(func.coalesce(Registro.total_horas, Registro.tiempo_invertido, 0)).label('horas'),
                             func.count(Registro.id).label('cantidad')).filter(
        func.upper(func.trim(Registro.cliente)).in_(aliases),
        or_(a.in_(tokens), b.in_(tokens))
    ).group_by(a, b).yield_per(500)
    for group in grupos:
        owner, conflicts = resolver_registro(group.caso_cliente, group.caso_interno, index)
        if owner in totals:
            totals[owner] += Decimal(str(group.horas or 0))
        for conflict in conflicts:
            if conflict in ambiguos:
                ambiguos[conflict] += int(group.cantidad)
    return totals, ambiguos


def _fecha(value):
    if value is None or value == '':
        return None
    try:
        result = datetime.strptime(str(value), '%Y-%m-%d').date()
    except (ValueError, TypeError):
        raise ValueError('Las fechas deben usar el formato AAAA-MM-DD.')
    if result.isoformat() != value:
        raise ValueError('Las fechas deben usar el formato AAAA-MM-DD.')
    return result


def _serializar(caso, config, cliente, horas, ambiguos, nombres):
    responsable_id = config.responsable_cliente_id if config and config.responsable_cliente_id else cliente.id
    return dict(id=caso.id, tipo=caso.tipo_solicitud or 'Sin tipo', sd=caso.numero or '', rf=caso.caso_sm or '',
                actividad=caso.asunto or caso.caso_tarea or '', estado=caso.estado or 'Sin estado',
                observaciones=caso.observaciones or '', ultima_observacion=ultima_observacion(caso.observaciones),
                asignado_a=caso.asignado_a or '', modulo=caso.modulo or '',
                estado_principal=getattr(caso, 'estado_principal', '') or '',
                subestado=getattr(caso, 'subestado', '') or '',
                estado_consolidado=caso.estado_consolidado or '',
                responsable_estado=caso.responsable_estado or '', sociedad=caso.sociedad or '',
                fecha_asignacion=caso.fecha_asignacion.isoformat() if caso.fecha_asignacion else '',
                fecha_cierre=caso.fecha_finalizacion_cierre.isoformat() if caso.fecha_finalizacion_cierre else '', cliente_id=cliente.id, cliente=cliente.nombre_cliente,
                responsable_cliente_id=responsable_id, responsable=nombres.get(responsable_id, cliente.nombre_cliente),
                fecha_inicio=config.fecha_inicio.isoformat() if config and config.fecha_inicio else '',
                fecha_fin=config.fecha_fin.isoformat() if config and config.fecha_fin else '',
                version=config.version if config else 0,
                registros_ambiguos=ambiguos,
                actualizado_por=config.actualizado_por if config else None,
                actualizado_en=config.actualizado_en.isoformat() if config and config.actualizado_en else None,
                **metricas(caso.total_horas_estimadas, horas))


def _lista_parametro(nombre, ids=False):
    values = request.args.getlist(nombre) or request.args.getlist(nombre + '[]')
    if ids:
        values = [part.strip() for value in values for part in str(value).split(',')]
    else:
        values = [str(value).strip() for value in values]
    values = list(dict.fromkeys(value for value in values if value))
    if len(values) > 250:
        raise ValueError('Selecciona como máximo 250 valores por filtro.')
    if ids:
        if any(not value.isdigit() or int(value) <= 0 for value in values):
            raise ValueError('Los identificadores de cliente deben ser enteros positivos.')
        return list(dict.fromkeys(int(value) for value in values))
    return values


def registrar_rutas_backlog(bp, permission_required):
    @bp.route('/coe-sap-funcional/backlog/catalogos', methods=['GET'])
    @permission_required('BASE_REGISTRO_VER')
    def backlog_evolutivos_catalogos():
        clientes = Cliente.query.order_by(Cliente.nombre_cliente).all()
        estados = db.session.query(Caso.estado).filter(Caso.estado.isnot(None)).distinct().order_by(Caso.estado).all()
        return jsonify(clientes=[{'id': c.id, 'nombre': c.nombre_cliente} for c in clientes],
                       estados=[r[0] for r in estados if str(r[0] or '').strip()],
                       asignados=[v for (v,) in db.session.query(Caso.asignado_a).distinct().order_by(Caso.asignado_a).all() if v],
                       modulos=[v for (v,) in db.session.query(Caso.modulo).distinct().order_by(Caso.modulo).all() if v],
                       responsables_estado=[v for (v,) in db.session.query(Caso.responsable_estado).distinct().order_by(Caso.responsable_estado).all() if v],
                       estados_cerrados=sorted(CERRADOS))

    @bp.route('/coe-sap-funcional/backlog', methods=['GET'])
    @permission_required('BASE_REGISTRO_VER')
    def backlog_evolutivos_listar():
        try:
            cliente_ids = _lista_parametro('cliente_id', ids=True)
            responsables = _lista_parametro('responsable_cliente_id', ids=True)
            estados = _lista_parametro('estado')
            asignados = _lista_parametro('asignado_a')
            modulos = _lista_parametro('modulo')
            lados = _lista_parametro('responsable_estado')
            page = max(1, int(request.args.get('page', '1')))
            page_size = min(100, max(1, int(request.args.get('page_size', '50'))))
            if not cliente_ids:
                raise ValueError('Selecciona al menos un cliente.')
        except (TypeError, ValueError) as error:
            return jsonify(mensaje=str(error)), 400
        catalogo = Cliente.query.all()
        clientes = {c.id: c for c in catalogo}
        if any(cid not in clientes for cid in cliente_ids + responsables):
            return jsonify(mensaje='Uno de los clientes seleccionados no existe.'), 404
        from backend.clientes_identidad import obtener_indice
        indice = obtener_indice()
        condiciones = [(cid, _cliente_casos(clientes[cid])) for cid in cliente_ids]
        query = db.session.query(Caso, Backlog).outerjoin(Backlog, Backlog.calificacion_id == Caso.id).filter(or_(*[cond for _, cond in condiciones]))
        if request.args.get('activos', '1') != '0':
            query = query.filter(or_(Caso.estado.is_(None), ~func.upper(func.trim(Caso.estado)).in_(CERRADOS)))
        if responsables:
            # El responsable por defecto es el cliente de cada caso, también para históricos sin vínculo.
            cliente_efectivo = case(*[(cond, cid) for cid, cond in condiciones], else_=Caso.cliente_id)
            query = query.filter(func.coalesce(Backlog.responsable_cliente_id, cliente_efectivo).in_(responsables))
        search = str(request.args.get('q') or '').strip()[:120]
        if search:
            query = query.filter(or_(*[col.contains(search, autoescape=True) for col in (Caso.numero, Caso.caso_sm, Caso.asunto, Caso.observaciones)]))
        if asignados: query = query.filter(Caso.asignado_a.in_(asignados))
        if modulos: query = query.filter(Caso.modulo.in_(modulos))
        if lados: query = query.filter(Caso.responsable_estado.in_(lados))
        # Conteos de todos los resultados, antes del filtro de estado y de paginar.
        estado_clave = func.coalesce(func.nullif(func.trim(Caso.estado), ''), 'Sin estado')
        resumen_estados = [dict(estado=estado, cantidad=int(n)) for estado, n in
                          query.with_entities(estado_clave, func.count(Caso.id)).group_by(estado_clave).order_by(estado_clave).all()]
        if estados: query = query.filter(estado_clave.in_(estados))
        total = query.count()
        rows = query.order_by(Caso.id.desc()).offset((page - 1) * page_size).limit(page_size).all()
        grupos = {}
        propietarios = {}
        for caso, config in rows:
            cliente_resuelto = indice.resolver_fila(caso)['cliente']
            # Cada fila pertenece a un único cliente del catálogo.
            propietarios[caso.id] = cliente_resuelto
            grupos.setdefault(cliente_resuelto.id, []).append(caso)
        horas, ambiguos = {}, {}
        for cid, cases in grupos.items():
            totales_grupo, ambiguos_grupo = _ejecutadas(clientes[cid], cases)
            horas.update(totales_grupo)
            ambiguos.update(ambiguos_grupo)
        nombres = {c.id: c.nombre_cliente for c in catalogo}
        data = [_serializar(caso, config, propietarios[caso.id], horas[caso.id], ambiguos[caso.id], nombres) for caso, config in rows]
        return jsonify(data=data, total=total, page=page, page_size=page_size, estados=resumen_estados,
                       resumen_pagina={'casos': len(data),
                           'horas_estimadas': round(sum(r['horas_estimadas'] or 0 for r in data), 2),
                           'horas_ejecutadas': round(sum(r['horas_ejecutadas'] for r in data), 2),
                           'sin_estimacion': sum(r['porcentaje'] is None for r in data),
                           'casos_con_exceso': sum((r['horas_excedidas'] or 0) > 0 for r in data)})

    @bp.route('/coe-sap-funcional/backlog/<int:caso_id>', methods=['PUT'])
    @permission_required('BASE_REGISTRO_IMPORTAR')
    def backlog_evolutivos_guardar(caso_id):
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify(mensaje='El cuerpo debe ser un objeto JSON.'), 400
        allowed = {'fecha_inicio', 'fecha_fin', 'responsable_cliente_id', 'version'}
        if set(data) - allowed:
            return jsonify(mensaje='Solo se pueden editar fechas y responsable. La estimación se toma de Calificación.'), 400
        try:
            inicio, fin = _fecha(data.get('fecha_inicio')), _fecha(data.get('fecha_fin'))
            if inicio and fin and fin < inicio:
                raise ValueError('La fecha fin no puede ser anterior al inicio.')
            raw_responsable = data.get('responsable_cliente_id')
            responsable = int(raw_responsable) if raw_responsable not in (None, '') else None
            if isinstance(raw_responsable, bool) or (responsable is not None and str(responsable) != str(raw_responsable)):
                raise ValueError('Responsable inválido.')
            if responsable is not None and db.session.get(Cliente, responsable) is None:
                raise ValueError('Selecciona un responsable del catálogo de clientes.')
            version = data.get('version')
            if isinstance(version, bool) or not isinstance(version, int) or version < 0:
                raise ValueError('La versión del registro es obligatoria.')
            # Bloquear el caso serializa también la primera inserción de configuración.
            caso = Caso.query.filter_by(id=caso_id).with_for_update().first()
            if caso is None:
                db.session.rollback()
                return jsonify(mensaje='Caso no encontrado.'), 404
            config = Backlog.query.filter_by(calificacion_id=caso_id).with_for_update().first()
            if version != (config.version if config else 0):
                db.session.rollback()
                return jsonify(mensaje='Otro usuario actualizó este caso. Actualiza la consulta antes de guardar.'), 409
            if config is None:
                config = Backlog(calificacion_id=caso_id, version=0)
                db.session.add(config)
            config.fecha_inicio, config.fecha_fin = inicio, fin
            config.responsable_cliente_id = responsable
            config.actualizado_por = getattr(getattr(g, 'current_user', None), 'usuario', None)
            config.actualizado_en = datetime.utcnow()
            config.version += 1
            db.session.commit()
            return jsonify(mensaje='Planificación guardada.', version=config.version)
        except (TypeError, ValueError) as error:
            db.session.rollback()
            return jsonify(mensaje=str(error)), 400
        except IntegrityError:
            db.session.rollback()
            return jsonify(mensaje='El caso cambió mientras guardabas. Actualiza la consulta.'), 409
        except Exception:
            db.session.rollback()
            current_app.logger.exception('Error guardando planificación del backlog')
            return jsonify(mensaje='No se pudo guardar la planificación.'), 500

    @bp.route('/coe-sap-funcional/backlog/<int:caso_id>/comentario',methods=['POST'])
    @permission_required('BASE_REGISTRO_IMPORTAR')
    def comentar_caso_backlog(caso_id):
        payload=request.get_json(silent=True) or {}
        if not isinstance(payload,dict):return jsonify(mensaje='Solicitud inválida.'),400
        comentario=payload.get('comentario');operacion=payload.get('operacion')
        if not isinstance(comentario,str) or not comentario.strip() or len(comentario)>5000:return jsonify(mensaje='Escribe un comentario de 1 a 5000 caracteres.'),400
        if not isinstance(operacion,str) or not 8<=len(operacion)<=100:return jsonify(mensaje='Identificador de envío inválido.'),400
        try:
            caso=Caso.query.filter_by(id=caso_id).with_for_update().first()
            if caso is None:db.session.rollback();return jsonify(mensaje='Caso no disponible.'),404
            try:origen=json.loads(caso.origen_datos_json or '{}')
            except (ValueError,TypeError):origen={}
            if not isinstance(origen,dict):origen={}
            key=f'{g.current_user.id}:{operacion}';operaciones=origen.get('_seguimiento_envios',[])
            if not isinstance(operaciones,list):operaciones=[]
            if key in operaciones:db.session.rollback();return jsonify(mensaje='Comentario ya guardado.'),200
            ahora=datetime.now(ZoneInfo('America/Bogota')).replace(tzinfo=None)
            texto=comentario.strip().replace('\r\n','\n').replace('\r','\n')
            # Sangrar líneas siguientes evita interpretarlas como otra entrada fechada.
            texto=texto.replace('\n','\n    ')
            entrada=f'{ahora:%Y-%m-%d %H:%M:%S} - Seguimiento por {g.current_user.usuario}: {texto}'
            caso.observaciones=entrada+ ('\n\n'+caso.observaciones if caso.observaciones else '')
            caso.hora_ultima_actualizacion=ahora;caso.actualizado_por=g.current_user.usuario;caso.updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
            origen['observaciones']='SEGUIMIENTO_BACKLOG';origen['_seguimiento_envios']=(operaciones+[key])[-50:]
            caso.origen_datos_json=json.dumps(origen,ensure_ascii=False)
            try:manual=json.loads(caso.campos_editados_manual_json or '{}')
            except (ValueError,TypeError):manual={}
            if not isinstance(manual,dict):manual={}
            manual['observaciones']=True;caso.campos_editados_manual_json=json.dumps(manual)
            db.session.commit()
            return jsonify(mensaje='Comentario guardado en Calificación.',id=caso.id),200
        except Exception:
            db.session.rollback();current_app.logger.exception('Error al guardar seguimiento personal')
            return jsonify(mensaje='No se pudo guardar el comentario. Puedes reintentar.'),500
