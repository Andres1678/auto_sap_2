"""Reglas puras de identidad y consumo de estimación del backlog."""
import re
import unicodedata
from decimal import Decimal, InvalidOperation

CERRADOS = {'CERRADO', 'CERRADA', 'CANCELADO', 'CANCELADA', 'RECHAZADO', 'RECHAZADA',
            'FINALIZADO', 'FINALIZADA', 'COMPLETADO', 'COMPLETADA'}
INVALIDOS = {'', '0', 'NA', 'N/A', 'NONE', 'NULL', 'NO APLICA'}


def texto(value):
    return ' '.join(unicodedata.normalize('NFKC', str(value or '')).strip().upper().split())


def cerrado(value):
    return texto(value) in CERRADOS


def clave(value):
    return re.sub(r'[\s-]+', '', texto(value))


def identidades(value):
    raw = texto(value)
    if raw in INVALIDOS:
        return set()
    pattern = re.compile(r'(?<![A-Z0-9])(SD|RF)[ -]*(\d+)(?![A-Z0-9])')
    matches = list(pattern.finditer(raw))
    rest = pattern.sub('', raw).strip(' /,;|+()-\t\r\n')
    if matches and not rest:
        return {m.group(1) + m.group(2) for m in matches}
    return {clave(raw)} if clave(raw) not in {'', '0', 'NA', 'N/A', 'NONE', 'NULL'} else set()


def indice_casos(casos):
    indice = {}
    for row in casos:
        for token in identidades(row.numero) | identidades(row.caso_sm):
            indice.setdefault(token, set()).add(row.id)
    return indice


def resolver_registro(cliente_case, interno_case, indice):
    """Prioriza SD inequívoco; RF compartido exige SD. Conflictos no se suman."""
    tokens = identidades(cliente_case) | identidades(interno_case)
    sd_matches = [indice[t] for t in tokens if t.startswith('SD') and t in indice]
    other_matches = [indice[t] for t in tokens if not t.startswith('SD') and t in indice]
    candidates = set().union(*(sd_matches + other_matches)) if sd_matches or other_matches else set()
    if sd_matches:
        sd_ids = set().union(*sd_matches)
        if len(sd_ids) == 1:
            selected = next(iter(sd_ids))
            if all(selected in ids for ids in other_matches):
                return selected, set()
        return None, candidates
    if len(candidates) == 1:
        return next(iter(candidates)), set()
    return None, candidates


def metricas(estimadas, ejecutadas):
    estimadas = Decimal(str(estimadas)) if estimadas is not None else None
    ejecutadas = Decimal(str(ejecutadas or 0))
    return {'horas_estimadas': float(estimadas) if estimadas is not None else None,
            'horas_ejecutadas': round(float(ejecutadas), 2),
            'porcentaje': round(float(ejecutadas / estimadas * 100), 2) if estimadas and estimadas > 0 else None,
            'horas_restantes': round(float(max(Decimal('0'), estimadas - ejecutadas)), 2) if estimadas is not None else None,
            'horas_excedidas': round(float(max(Decimal('0'), ejecutadas - estimadas)), 2) if estimadas is not None else None}


def validar_estimacion(value):
    if value is None or value == '':
        return None
    if isinstance(value, bool):
        raise ValueError('Las horas estimadas deben ser un número válido.')
    try:
        amount = Decimal(str(value).strip().replace(',', '.'))
    except InvalidOperation:
        raise ValueError('Las horas estimadas deben ser un número válido.')
    if not amount.is_finite() or amount < 0 or amount > Decimal('99999999.99'):
        raise ValueError('Las horas estimadas deben estar entre 0 y 99999999,99.')
    if amount != amount.quantize(Decimal('0.01')):
        raise ValueError('Las horas estimadas admiten máximo dos decimales.')
    return amount
