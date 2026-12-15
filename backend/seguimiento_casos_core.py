"""Reglas de seguimiento personal. Días calendario en America/Bogota."""
import re
import unicodedata
from datetime import datetime

CERRADOS = {'CERRADO','CERRADA','CANCELADO','CANCELADA','RECHAZADO','RECHAZADA','FINALIZADO','FINALIZADA','COMPLETADO','COMPLETADA'}
def normalizar(value):
    return ' '.join(''.join(c for c in unicodedata.normalize('NFKD',str(value or '').upper()) if not unicodedata.combining(c)).split())

def fecha(value):
    if isinstance(value,datetime): return value.replace(tzinfo=None)
    raw=str(value or '').strip()
    match=re.match(r'^(\d{4}-\d{2}-\d{2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?|\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?)(?=\s|$| -)',raw)
    if not match:return None
    raw=match.group(1)
    try:return datetime.fromisoformat(raw)
    except ValueError:pass
    for fmt in ('%d/%m/%Y','%d/%m/%y','%d.%m.%Y','%d.%m.%y','%d-%m-%Y','%d-%m-%y'):
        for suffix in ('',' %H:%M',' %H:%M:%S'):
            try:return datetime.strptime(raw,fmt+suffix)
            except ValueError:pass
    return None

def evaluar(caso, ahora):
    estado=str(getattr(caso,'estado',None) or '').strip() or 'Sin estado'
    principal=normalizar(getattr(caso,'estado_principal',None))
    if normalizar(estado) in CERRADOS or principal in CERRADOS:return None
    historial=str(getattr(caso,'observaciones',None) or '')
    entradas=[fecha(line) for line in historial.splitlines()]
    entradas=[f for f in entradas if f and f<=ahora]
    # No usar updated_at: una sincronización sin cambios también lo modifica.
    ultima=max(entradas) if entradas else fecha(getattr(caso,'hora_ultima_actualizacion',None)) or fecha(getattr(caso,'fecha_asignacion',None))
    dias=max(0,(ahora.date()-ultima.date()).days) if ultima and ultima<=ahora else None
    estado_norm=normalizar(estado)
    estimacion='ESTIMACION' in estado_norm and not any(x in estado_norm for x in ('APROBADO','APROBADA','APROBACION'))
    base_est=fecha(getattr(caso,'fecha_inicio_laboracion_estimacion',None)) if estimacion else None
    origen='Inicio de elaboración de estimación' if base_est else None
    if estimacion and not base_est:
        cambios=[fecha(line) for line in historial.splitlines() if 'Cambio de estado controlado' in line and '→' in line and 'ESTIMACION' in normalizar(line.split('→')[-1])]
        cambios=[f for f in cambios if f and f<=ahora]
        if cambios:base_est=max(cambios);origen='Último cambio documentado a estimación'
    if estimacion and not base_est:
        base_est=fecha(getattr(caso,'fecha_asignacion',None));origen='Asignación (referencia: falta fecha de entrada al estado)'
    dias_est=max(0,(ahora.date()-base_est.date()).days) if base_est and base_est<=ahora else None
    motivos=[]
    if dias is None:motivos.append('Sin fecha fiable de actualización')
    elif dias>=1:motivos.append(f'{dias} días sin actualizar')
    if estimacion and dias_est is not None and dias_est>3:motivos.append('Estimación supera tres días: actualizar el caso y enviar la estimación al cliente')
    proceso='PROCESO' in estado_norm or 'EJECUCION' in estado_norm
    aprobacion='APROBACION' in estado_norm or 'APROBAD' in estado_norm
    if proceso:motivos.append('Caso en proceso: revisar avance')
    if aprobacion:motivos.append('Dar seguimiento a la aprobación')
    nivel='alta' if (dias is not None and dias>=2) or (estimacion and dias_est is not None and dias_est>3) else 'aviso' if motivos else 'al_dia'
    return dict(estado=estado,dias_sin_actualizar=dias,ultima_actualizacion=ultima.isoformat() if ultima else None,
                estimacion=estimacion,dias_estimacion=dias_est,referencia_estimacion=origen,
                motivos=motivos,nivel=nivel,requiere_atencion=bool(motivos))
