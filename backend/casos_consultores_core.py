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


def ultima_observacion(value):
    """Último bloque fechado al inicio de línea; el texto fuente no se modifica."""
    from datetime import datetime
    raw = str(value or '').strip()
    if not raw:
        return ''
    pattern = re.compile(r'^\s*(?:(\d{4})[-/](\d{1,2})[-/](\d{1,2})|(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2}))(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?(?=\s|$|[-:])')
    lines = raw.splitlines()
    starts = []
    for i, line in enumerate(lines):
        match = pattern.match(line)
        if not match:
            continue
        a, b, c, d, e, f, hour, minute, second = match.groups()
        year, month, day = (int(a),int(b),int(c)) if a else (int(f) + (2000 if len(f)==2 else 0),int(e),int(d))
        try:
            stamp = datetime(year,month,day,int(hour or 0),int(minute or 0),int(second or 0))
        except ValueError:
            continue
        starts.append((i, stamp))
    if not starts:
        # Sin fechas no se inventa cronología: mostrar el primer bloque guardado.
        return re.split(r'\n\s*\n',raw,maxsplit=1)[0].strip()
    position = max(range(len(starts)), key=lambda n:(starts[n][1],-starts[n][0]))
    start = starts[position][0]
    end = starts[position+1][0] if position+1<len(starts) else len(lines)
    return '\n'.join(lines[start:end]).strip()
