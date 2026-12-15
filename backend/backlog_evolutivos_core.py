import re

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
    bloque = '\n'.join(lines[start:end]).strip()
    # Las entradas manuales nuevas sangran sus continuaciones y se separan
    # del historial mediante una línea vacía; no anexar texto antiguo sin fecha.
    if re.match(r'^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})? - Seguimiento por ', bloque):
        return re.split(r'\n\s*\n', bloque, maxsplit=1)[0].strip()
    return bloque
