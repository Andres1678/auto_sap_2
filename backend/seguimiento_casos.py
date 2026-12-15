"""Endpoints personales: autenticación por token y autorización por asignación exacta."""
import json
from collections import Counter
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from flask import g, request, jsonify, current_app
from backend.models import db, Consultor, CoeSapFuncionalCalificacion as Caso
from backend.casos_consultores_core import indice_consultores, resolver_asignados, ultima_observacion
from backend.seguimiento_casos_core import evaluar

def _indice():return indice_consultores(Consultor.query.all())
def _propio(caso,actor,indice):return actor.id in resolver_asignados(caso.asignado_a,indice)
def _filas(actor):
    indice=_indice()
    nombres=[name for (name,) in db.session.query(Caso.asignado_a).distinct().all() if actor.id in resolver_asignados(name,indice)]
    if not nombres:return []
    return Caso.query.filter(Caso.asignado_a.in_(nombres)).all()

def _datos(caso,meta,detalle=False):
    datos=dict(id=caso.id,sd=caso.numero or '',rf=caso.caso_sm or '',cliente=caso.cliente_asociado_nombre or caso.sociedad or 'Sin cliente',
               asunto=caso.asunto or '',horas_estimadas=float(caso.total_horas_estimadas) if caso.total_horas_estimadas is not None else None,**meta)
    if detalle:datos.update(observaciones=caso.observaciones or '',ultima_observacion=ultima_observacion(caso.observaciones))
    return datos

def registrar_seguimiento_casos(bp,auth_required):
    @bp.route('/casos/mis-pendientes',methods=['GET'])
    @auth_required
    def mis_casos_pendientes():
        ahora=datetime.now(ZoneInfo('America/Bogota')).replace(tzinfo=None)
        pares=[(row,evaluar(row,ahora)) for row in _filas(g.current_user)]
        pares=[(row,meta) for row,meta in pares if meta is not None]
        resumen=dict(total=len(pares),alertas=sum(meta['requiere_atencion'] for _,meta in pares),
                     alta=sum(meta['nivel']=='alta' for _,meta in pares),
                     desactualizados=sum(meta['dias_sin_actualizar'] is not None and meta['dias_sin_actualizar']>=1 for _,meta in pares),
                     estimacion_vencida=sum(meta['estimacion'] and meta['dias_estimacion'] is not None and meta['dias_estimacion']>3 for _,meta in pares))
        estados=[dict(estado=estado,cantidad=n) for estado,n in sorted(Counter(meta['estado'] for _,meta in pares).items())]
        if request.args.get('resumen')=='1':return jsonify(resumen=resumen,estados=estados)
        try:page=max(1,int(request.args.get('page','1')))
        except ValueError:return jsonify(mensaje='Página inválida'),400
        estado=request.args.get('estado','');q=request.args.get('q','').strip().casefold();solo=request.args.get('solo_alertas')=='1'
        filtrados=[(r,m) for r,m in pares if (not estado or m['estado']==estado) and (not solo or m['requiere_atencion']) and (not q or q in ' '.join(str(v or '') for v in (r.numero,r.caso_sm,r.asunto,r.sociedad)).casefold())]
        filtrados.sort(key=lambda pair:(0 if pair[1]['nivel']=='alta' else 1 if pair[1]['requiere_atencion'] else 2,-(pair[1]['dias_sin_actualizar'] or 0),pair[0].id))
        items=filtrados[(page-1)*25:page*25];out=[_datos(r,m,True) for r,m in items]
        # Misma regla de horas y clientes que el gráfico instalado del panel.
        from backend.clientes_identidad import obtener_indice
        from backend.backlog_evolutivos import _ejecutadas
        indice=obtener_indice();groups={};owners={}
        for r,_ in items:
            owner=indice.resolver_fila(r)['cliente'];owners[r.id]=owner
            if owner:groups.setdefault(owner.id,(owner,[]))[1].append(r)
        horas={};ambiguos={}
        for owner,rows in groups.values():
            totales,conflictos=_ejecutadas(owner,rows);horas.update(totales);ambiguos.update(conflictos)
        for row in out:
            row['horas_ejecutadas']=float(horas.get(row['id'],0)) if owners[row['id']] else None
            row['registros_ambiguos']=ambiguos.get(row['id'],0)
        return jsonify(resumen=resumen,estados=estados,data=out,total=len(filtrados),page=page,page_size=25)

    @bp.route('/casos/mis-pendientes/<int:caso_id>/comentario',methods=['POST'])
    @auth_required
    def comentar_mi_caso(caso_id):
        payload=request.get_json(silent=True) or {}
        if not isinstance(payload,dict):return jsonify(mensaje='Solicitud inválida.'),400
        comentario=payload.get('comentario');operacion=payload.get('operacion')
        if not isinstance(comentario,str) or not comentario.strip() or len(comentario)>5000:return jsonify(mensaje='Escribe un comentario de 1 a 5000 caracteres.'),400
        if not isinstance(operacion,str) or not 8<=len(operacion)<=100:return jsonify(mensaje='Identificador de envío inválido.'),400
        indice=_indice()
        try:
            caso=Caso.query.filter_by(id=caso_id).with_for_update().first()
            if caso is None:db.session.rollback();return jsonify(mensaje='Caso no disponible.'),404
            if not _propio(caso,g.current_user,indice):db.session.rollback();return jsonify(mensaje='Solo puedes comentar tus casos asignados.'),403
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
            origen['observaciones']='SEGUIMIENTO_CONSULTOR';origen['_seguimiento_envios']=(operaciones+[key])[-50:]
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
