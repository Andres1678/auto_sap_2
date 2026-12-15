export const BACKLOG_COLUMNS = [
  { key: 'cliente', label: 'Cliente', width: 180 },
  { key: 'tipo', label: 'Tipo', width: 130 },
  { key: 'sd', label: 'SD / ID', width: 120 },
  { key: 'rf', label: 'RF / Caso SM', width: 130 },
  { key: 'actividad', label: 'Actividad', width: 280 },
  { key: 'fecha_inicio', label: 'Inicio', width: 120 },
  { key: 'fecha_fin', label: 'Fin', width: 120 },
  { key: 'porcentaje', label: 'Avance / consumo', width: 190 },
  { key: 'estado', label: 'Estado', width: 160 },
  { key: 'responsable', label: 'Responsable', width: 180 },
  { key: 'horas_estimadas', label: 'Estimadas · Calificación', width: 135 },
  { key: 'horas_ejecutadas', label: 'Ejecutadas', width: 120 },
  { key: 'observaciones', label: 'Observaciones', width: 360 },
  { key: 'asignado_a', label: 'Consultor asignado', width: 210 },
  { key: 'modulo', label: 'Módulo', width: 120 },
  { key: 'responsable_estado', label: 'Siguiente acción / lado', width: 170 },
  { key: 'estado_principal', label: 'Estado principal', width: 160 },
  { key: 'subestado', label: 'Subestado', width: 180 },
  { key: 'estado_consolidado', label: 'Estado consolidado', width: 150 },
  { key: 'fecha_asignacion', label: 'Asignación', width: 140 },
  { key: 'fecha_cierre', label: 'Cierre', width: 140 },
  { key: 'acciones', label: 'Planificación', width: 125 },
];
export const ESSENTIAL_COLUMNS = ['cliente', 'sd', 'rf', 'actividad', 'porcentaje', 'estado', 'horas_estimadas', 'horas_ejecutadas', 'acciones'];
export function columnasValidas(value) {
  const allowed = new Set(Array.isArray(value) ? value : []);
  const result = BACKLOG_COLUMNS.filter((c) => allowed.has(c.key)).map((c) => c.key);
  return result.length ? result : BACKLOG_COLUMNS.map((c) => c.key);
}
export function parametrosBacklog(filters, page = 1) {
  const params = new URLSearchParams({ page: String(page), page_size: '50', activos: filters.activos || '1', q: filters.q || '' });
  for (const key of ['cliente_id', 'responsable_cliente_id', 'estado', 'asignado_a', 'modulo', 'responsable_estado']) {
    const values = Array.isArray(filters[key]) ? filters[key] : [filters[key]];
    for (const value of [...new Set(values.filter((v) => v !== '' && v !== null && v !== undefined).map(String))]) params.append(key, value);
  }
  return params;
}
