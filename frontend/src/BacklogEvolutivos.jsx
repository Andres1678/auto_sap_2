import Swal from "sweetalert2";
import * as XLSX from "xlsx";
import Select from 'react-select';
import { BACKLOG_COLUMNS, ESSENTIAL_COLUMNS, columnasValidas, parametrosBacklog } from './backlogEvolutivosUi';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { jfetch } from './lib/api';
import './BacklogEvolutivos.css';

const EMPTY = { cliente_id: [], responsable_cliente_id: [], estado: [], asignado_a: [], modulo: [], responsable_estado: [], q: '', activos: '1' };
const number = (value) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(value || 0);
const date = (value) => value ? String(value).slice(0, 10).split('-').reverse().join('/') : 'Sin definir';
async function jsonResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.mensaje || `Error al consultar (${response.status}).`);
  return data;
}
function readUser() {
  try { return JSON.parse(localStorage.getItem('userData') || '{}') || {}; }
  catch { return {}; }
}

function Planificacion({ row, clientes, headers, onClose, onSaved }) {
  const dialog = useRef(null);
  const [form, setForm] = useState({ fecha_inicio: row.fecha_inicio, fecha_fin: row.fecha_fin,
    responsable_cliente_id: row.responsable_cliente_id || '', version: row.version });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  useEffect(() => { const element = dialog.current; element.showModal(); return () => element.close(); }, []);
  useEffect(() => {
    const actualizar = () => { if (applied) load(applied, result?.page || 1); };
    const alStorage = event => { if (event.key === 'casos-actualizar') actualizar(); };
    window.addEventListener('casos-actualizar', actualizar);
    window.addEventListener('focus', actualizar);
    window.addEventListener('storage', alStorage);
    return () => { window.removeEventListener('casos-actualizar', actualizar); window.removeEventListener('focus', actualizar); window.removeEventListener('storage', alStorage); };
  }, [applied, result?.page, load]);
  const change = (event) => setForm((old) => ({ ...old, [event.target.name]: event.target.value }));
  const save = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true; setSaving(true); setError('');
    try {
      await jsonResponse(await jfetch(`/coe-sap-funcional/backlog/${row.id}`, { method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(form) }));
      onSaved();
    } catch (e) { setError(e.message); }
    finally { busy.current = false; setSaving(false); }
  };
  return <dialog ref={dialog} className="bev-dialog" aria-labelledby="bev-edit-title" onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}>
    <form onSubmit={save}>
      <div className="bev-dialog-head"><div><span className="bev-eyebrow">Planificación del caso</span><h2 id="bev-edit-title">{row.sd || row.rf}</h2></div>
        <button type="button" className="bev-icon-button" disabled={saving} onClick={onClose} aria-label="Cerrar edición">×</button></div>
      <p className="bev-dialog-activity">{row.actividad || 'Sin actividad'}</p>
      <div className="bev-form-grid">
        <label>Fecha de inicio<input autoFocus name="fecha_inicio" type="date" value={form.fecha_inicio} onChange={change} /></label>
        <label>Fecha de fin<input name="fecha_fin" type="date" min={form.fecha_inicio || undefined} value={form.fecha_fin} onChange={change} /></label>
        <label>Total horas estimadas · Calificación<input type="text" readOnly value={row.horas_estimadas === null ? "Sin estimación" : `${number(row.horas_estimadas)} h`} /></label>
        <label>Responsable / cliente<select name="responsable_cliente_id" value={form.responsable_cliente_id} onChange={change}><option value="">Cliente del caso</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
      </div>
      <p className="bev-note">La estimación, el estado y las observaciones se consultan desde Calificación. Para cambiar la estimación, edita el caso en esa vista.</p>
      {error && <div className="bev-error" role="alert">{error}</div>}
      <div className="bev-dialog-actions"><button type="button" className="bev-button secondary" disabled={saving} onClick={onClose}>Cancelar</button><button type="submit" className="bev-button primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar planificación'}</button></div>
    </form>
  </dialog>;
}

function FiltroMultiple({ id, label, options, value, onChange, placeholder }) {
  return <div className="bev-field"><label htmlFor={id}>{label}</label><Select
    inputId={id} instanceId={id} isMulti isClearable isSearchable
    options={options} value={options.filter((o) => value.includes(String(o.value)))}
    onChange={(items) => onChange((items || []).map((o) => String(o.value)))}
    placeholder={placeholder} closeMenuOnSelect={false} hideSelectedOptions={false}
    className="bev-select" classNamePrefix="bev-select"
    menuPortalTarget={typeof document === 'undefined' ? undefined : document.body}
    menuPosition="fixed" styles={{ menuPortal: (base) => ({ ...base, zIndex: 12000 }) }}
    noOptionsMessage={() => 'Sin opciones'} />
  </div>;
}

export default function BacklogEvolutivos() {
  const user = useMemo(readUser, []);
  const role = String(user?.rol_ref?.nombre || user?.rol_obj?.nombre || user?.rol || user?.user?.rol || '').trim().toUpperCase();
  const permisos = (Array.isArray(user.permisos) ? user.permisos : []).map((p) => String(typeof p === 'string' ? p : p?.codigo || '').trim().toUpperCase());
  const canEdit = role === 'ADMIN' || permisos.includes('BASE_REGISTRO_IMPORTAR');
  const headers = useMemo(() => ({ 'X-User-Rol': role, 'X-User-Usuario': user.usuario || user?.user?.usuario || '' }), [role, user]);
  const [catalogos, setCatalogos] = useState({ clientes: [], estados: [], asignados: [], modulos: [], responsables_estado: [] });
  const [catalogError, setCatalogError] = useState('');
  const [draft, setDraft] = useState(EMPTY);
  const [applied, setApplied] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mapping, setMapping] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [progresoExcel, setProgresoExcel] = useState('');
  const exportAbort = useRef(null);
  useEffect(() => () => exportAbort.current?.abort(), []);
  const [edit, setEdit] = useState(null);
  const storageKey = `autosap:backlog:columns:v2:${user.usuario || user?.user?.usuario || 'sesion'}`;
  const [visibleColumns, setVisibleColumns] = useState(() => {
    try { return columnasValidas(JSON.parse(localStorage.getItem(storageKey) || 'null')); }
    catch { return columnasValidas(null); }
  });
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(visibleColumns)); } catch {} }, [storageKey, visibleColumns]);
  const columns = BACKLOG_COLUMNS.filter((c) => visibleColumns.includes(c.key));
  const toggleColumn = (key) => setVisibleColumns((old) => old.includes(key)
    ? (old.length > 1 ? old.filter((item) => item !== key) : old)
    : BACKLOG_COLUMNS.filter((c) => c.key === key || old.includes(c.key)).map((c) => c.key));
  const setMultiple = (key, values) => setDraft((old) => ({ ...old, [key]: values }));
  const clientOptions = catalogos.clientes.map((c) => ({ value: String(c.id), label: c.nombre }));
  const stateOptions = catalogos.estados.map((estado) => ({ value: estado, label: estado }));
  const sequence = useRef(0);
  const controller = useRef(null);
  useEffect(() => {
    let alive = true;
    jsonResponsePromise();
    async function jsonResponsePromise() {
      try { const data = await jsonResponse(await jfetch('/coe-sap-funcional/backlog/catalogos', { headers })); if (alive) setCatalogos(data); }
      catch (e) { if (alive) setCatalogError(e.message); }
    }
    return () => { alive = false; sequence.current += 1; controller.current?.abort(); };
  }, [headers]);
  const load = useCallback(async (filters, page = 1) => {
    const seq = ++sequence.current;
    controller.current?.abort();
    const abort = new AbortController(); controller.current = abort;
    setLoading(true); setError('');
    try {
      const params = parametrosBacklog(filters, page);
      const data = await jsonResponse(await jfetch(`/coe-sap-funcional/backlog?${params}`, { headers, signal: abort.signal }));
      if (seq === sequence.current) setResult(data);
    } catch (e) {
      if (seq === sequence.current && e.name !== 'AbortError') { setError(e.message); setResult(null); }
    } finally { if (seq === sequence.current) setLoading(false); }
  }, [headers]);
  const change = (event) => setDraft((old) => ({ ...old, [event.target.name]: event.target.value }));
  const pending = applied && JSON.stringify(draft) !== JSON.stringify(applied);
  const apply = (event) => { event.preventDefault(); if (!draft.cliente_id.length) { setError('Selecciona al menos un cliente.'); return; } setNotice(''); setApplied({ ...draft }); load(draft); };
  const clear = () => { sequence.current += 1; controller.current?.abort(); setDraft({ ...EMPTY }); setApplied(null); setResult(null); setError(''); setNotice(''); setLoading(false); };
  const mapearClientes = async () => {
    if (mapping) return;
    setMapping(true);
    try {
      const endpoint = '/coe-sap-funcional/config/asociar-clientes';
      const options = (modo) => ({ method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ modo }) });
      const preview = await jsonResponse(await jfetch(endpoint, options('preview')));
      const decision = await Swal.fire({ icon: 'info', title: 'Mapeo general de clientes',
        text: `${preview.asociables} casos se pueden asociar; ${preview.ya_asociados} ya están asociados. Quedan ${preview.pendientes} pendientes de revisión (${preview.ambiguos} ambiguos). Se utilizará el catálogo oficial y se conservarán las asociaciones existentes.`,
        showCancelButton: true, confirmButtonText: 'Aplicar mapeo', cancelButtonText: 'Cancelar' });
      if (!decision.isConfirmed) return;
      const response = await jsonResponse(await jfetch(endpoint, options('auto')));
      setNotice(`Mapeo aplicado. ${response.actualizados} casos asociados y ${response.pendientes} pendientes de revisión.`);
      if (applied) await load(applied, 1);
    } catch (e) { setError(e.message); }
    finally { setMapping(false); }
  };
  const saved = () => { setEdit(null); setNotice('Planificación guardada.'); load(applied, result?.page || 1); };
  const descargarExcel = async () => {
    if (!applied || exportAbort.current) return;
    const abort = new AbortController(); exportAbort.current = abort;
    setExportando(true); setProgresoExcel('Preparando…'); setError('');
    const filtros = { ...applied }; const elegidas = columns.filter(c => c.key !== 'acciones');
    try {
      const filas = []; let pagina = 1; let paginas = 1;
      do {
        const params = parametrosBacklog(filtros, pagina); params.set('page_size', '100');
        const lote = await jsonResponse(await jfetch(`/coe-sap-funcional/backlog?${params}`, { headers, signal: abort.signal }));
        if (pagina === 1) paginas = Math.max(1, Math.ceil(lote.total / lote.page_size));
        filas.push(...lote.data); setProgresoExcel(`Lote ${pagina} de ${paginas}`); pagina += 1;
      } while (pagina <= paginas);
      if (abort.signal.aborted) return;
      const ws = XLSX.utils.aoa_to_sheet([elegidas.map(c => c.label), ...filas.map(row => elegidas.map(c => {
        if (c.key === 'observaciones') return row.ultima_observacion || '';
        return row[c.key] ?? '';
      }))]);
      ws['!cols'] = elegidas.map(c => ({ wch: Math.min(60, Math.max(15, c.width / 7)) }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Backlog');
      XLSX.writeFile(wb, 'backlog_evolutivos.xlsx');
      setNotice(`Excel generado: ${filas.length} casos con los filtros aplicados y las columnas visibles.`);
    } catch (e) { if (e.name !== 'AbortError') setError(e.message); }
    finally { if (exportAbort.current === abort) { exportAbort.current = null; setExportando(false); setProgresoExcel(''); } }
  };
  const comentar = async row => {
    let operacion = window.crypto?.randomUUID?.() || `backlog-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let ultimoTexto = null;
    const decision = await Swal.fire({ title: `Seguimiento · ${row.sd || row.rf || row.id}`, input: 'textarea',
      inputLabel: 'Nuevo comentario (se añade al historial de Calificación)', inputAttributes: { maxlength: '5000' },
      showCancelButton: true, confirmButtonText: 'Guardar comentario', cancelButtonText: 'Cancelar', showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(), preConfirm: async value => {
        if (!String(value || '').trim()) { Swal.showValidationMessage('Escribe un comentario.'); return false; }
        if (ultimoTexto !== null && ultimoTexto !== value) operacion = window.crypto?.randomUUID?.() || `backlog-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        ultimoTexto = value;
        try { return await jsonResponse(await jfetch(`/coe-sap-funcional/backlog/${row.id}/comentario`, {
          method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ comentario: value, operacion })
        })); } catch (e) { Swal.showValidationMessage(e.message); return false; }
      } });
    if (decision.isConfirmed) {
      setNotice('Comentario guardado en Calificación.');
      window.dispatchEvent(new Event('casos-actualizar'));
      try { localStorage.setItem('casos-actualizar', String(Date.now())); } catch {}
    }
  };
  const filtrarEstado = estado => {
    const siguiente = { ...applied, estado: applied.estado.length === 1 && applied.estado[0] === estado ? [] : [estado] };
    setDraft({ ...siguiente }); setApplied(siguiente); load(siguiente, 1);
  };
  const renderCell = (row, key) => {
    if (key === 'acciones') return canEdit ? <div className="bev-row-actions"><button className="bev-button small secondary" onClick={() => setEdit(row)} aria-label={`Editar planificación ${row.sd || row.rf || row.id}`}>Planificar</button><button type="button" className="bev-button small primary" onClick={() => comentar(row)}>Comentar</button></div> : <span className="bev-muted">Solo consulta</span>;
    if (['fecha_inicio', 'fecha_fin', 'fecha_asignacion', 'fecha_cierre'].includes(key)) return date(row[key]);
    if (key === 'horas_estimadas') return row.horas_estimadas === null ? '—' : `${number(row.horas_estimadas)} h`;
    if (key === 'horas_ejecutadas') return `${number(row.horas_ejecutadas)} h`;
    if (key === 'estado') return <span className="bev-state">{row.estado}</span>;
    if (key === 'observaciones') return <div className="bev-last-comment"><span>Último comentario</span><p>{row.ultima_observacion || 'Sin observaciones'}</p></div>;
    if (key === 'porcentaje') return <><div className={`bev-progress ${row.porcentaje > 100 ? 'exceeded' : row.porcentaje >= 100 ? 'full' : ''}`}>
      <div><strong>{row.porcentaje === null ? 'Sin estimación' : `${number(row.porcentaje)} %`}</strong>{row.horas_excedidas > 0 && <small>+{number(row.horas_excedidas)} h</small>}</div>
      {row.porcentaje !== null && <progress max="100" value={Math.max(0, Math.min(100, row.porcentaje))} aria-label={`Consumo de estimación ${row.sd || row.rf}`} />}
      {row.porcentaje !== null && !row.horas_excedidas && <small>{number(row.horas_restantes)} h disponibles</small>}
    </div>{row.registros_ambiguos > 0 && <span className="bev-warning" title="Referencias compartidas o contradictorias. No se incluyeron en las horas del caso.">{row.registros_ambiguos} registros por revisar</span>}</>;
    return row[key] || '—';
  };
  const resumen = result?.resumen_pagina;
  return <main className="bev-page">
    <header className="bev-hero"><div><span className="bev-eyebrow">COE SAP · Seguimiento por cliente</span><h1>Backlog de evolutivos</h1><p>Casos, planificación y consumo de horas en un solo lugar.</p></div>
      {canEdit && <button type="button" className="bev-button secondary" disabled={mapping} onClick={mapearClientes}>{mapping ? 'Mapeando…' : 'Mapear clientes'}</button>}
      <button type="button" className="bev-button primary" disabled={!applied || loading || exportando || Boolean(pending)} onClick={descargarExcel}>{exportando ? progresoExcel : 'Descargar Excel'}</button>
      <Link className="bev-button secondary" to="/coe-sap-funcional/calificacion">Ir a Consolidación ↗</Link></header>
    <form className="bev-filters" onSubmit={apply}>
      <FiltroMultiple id="bev-clientes" label="Clientes del caso" options={clientOptions} value={draft.cliente_id} onChange={(v) => setMultiple('cliente_id', v)} placeholder="Selecciona uno o varios clientes" />
      <FiltroMultiple id="bev-responsables" label="Responsables / clientes" options={clientOptions} value={draft.responsable_cliente_id} onChange={(v) => setMultiple('responsable_cliente_id', v)} placeholder="Todos los responsables" />
      <FiltroMultiple id="bev-estados" label="Estados" options={stateOptions} value={draft.estado} onChange={(v) => setMultiple('estado', v)} placeholder="Todos los estados" />
      <FiltroMultiple id="bev-asignados" label="Consultores asignados" options={(catalogos.asignados || []).map(v => ({value:v,label:v}))} value={draft.asignado_a} onChange={v => setMultiple('asignado_a',v)} placeholder="Todos los consultores" />
      <FiltroMultiple id="bev-modulos" label="Módulos" options={(catalogos.modulos || []).map(v => ({value:v,label:v}))} value={draft.modulo} onChange={v => setMultiple('modulo',v)} placeholder="Todos los módulos" />
      <FiltroMultiple id="bev-lados" label="Siguiente acción / lado" options={(catalogos.responsables_estado || []).map(v => ({value:v,label:v}))} value={draft.responsable_estado} onChange={v => setMultiple('responsable_estado',v)} placeholder="CLARO, CLIENTE, SAP…" />
      <label>Mostrar<select name="activos" value={draft.activos} onChange={change}><option value="1">Solo casos activos</option><option value="0">Activos y cerrados</option></select></label>
      <label className="bev-search">Buscar caso o actividad<input name="q" maxLength={120} value={draft.q} onChange={change} placeholder="SD, RF, actividad u observación" type="search" /></label>
      <div className="bev-filter-actions"><button type="button" className="bev-button secondary" onClick={clear}>Limpiar</button><button className="bev-button primary" disabled={loading || !draft.cliente_id.length}>{loading ? 'Consultando…' : 'Aplicar filtros'}</button></div>
      {pending && <p className="bev-pending" role="status">Hay cambios pendientes. Pulsa Aplicar filtros para actualizar la información.</p>}
    </form>
    {catalogError && <div className="bev-error" role="alert">No se pudieron cargar los catálogos: {catalogError}. Recarga la vista para volver a intentar.</div>}
    {error && <div className="bev-error" role="alert">{error}</div>}
    {notice && <p className="bev-success" role="status">{notice}</p>}
    {resumen && <section className="bev-metrics" aria-label="Resumen de la página visible">
      {[['Casos encontrados', result.total, 'Con los filtros aplicados'], ['Horas estimadas', `${number(resumen.horas_estimadas)} h`, 'Página visible'], ['Horas ejecutadas', `${number(resumen.horas_ejecutadas)} h`, 'Página visible'], ['Casos con exceso', resumen.casos_con_exceso, `${resumen.sin_estimacion} sin estimación · página visible`]].map(([title, value, subtitle]) => <article key={title}><span>{title}</span><strong>{value}</strong><small>{subtitle}</small></article>)}
    </section>}
    {result && applied && <section className="bev-status-summary" aria-label="Casos por estado"><h2>Casos por estado</h2><p>Todos los resultados de los filtros aplicados, antes de filtrar por estado. Selecciona una tarjeta para filtrar la tabla; púlsala otra vez para quitar ese estado.</p><div>{(result.estados || []).map(item => <button type="button" key={item.estado} disabled={loading || Boolean(pending)} aria-pressed={applied.estado.includes(item.estado)} onClick={() => filtrarEstado(item.estado)}><span>{item.estado}</span><strong>{item.cantidad}</strong><small>casos · ver en la tabla</small></button>)}</div></section>}
    <section className="bev-panel" aria-busy={loading}>
      <div className="bev-panel-head"><div><h2>{result && applied ? applied.cliente_id.length === 1 ? catalogos.clientes.find((c) => String(c.id) === applied.cliente_id[0])?.nombre || 'Casos del cliente' : `${applied.cliente_id.length} clientes seleccionados` : 'Backlog de evolutivos'}</h2><p>Consumo = horas ejecutadas ÷ estimadas. El estado determina el cierre del caso.</p></div>
        {applied && <button className="bev-button secondary" disabled={loading} onClick={() => load(applied, result?.page || 1)}>Actualizar</button>}</div>
      <div className="bev-table-tools">
        <div><strong>Personaliza tu tabla</strong><span>{columns.length} de {BACKLOG_COLUMNS.length} columnas visibles · tu selección se guarda en este navegador</span></div>
        <details className="bev-columns"><summary>Columnas <span>{columns.length}/{BACKLOG_COLUMNS.length}</span></summary>
          <div className="bev-columns-popover"><div className="bev-columns-actions">
            <button type="button" onClick={() => setVisibleColumns(BACKLOG_COLUMNS.map((c) => c.key))}>Mostrar todas</button>
            <button type="button" onClick={() => setVisibleColumns([...ESSENTIAL_COLUMNS])}>Esenciales</button>
          </div><fieldset><legend>Mostrar u ocultar columnas</legend>{BACKLOG_COLUMNS.map((column) => <label key={column.key}>
            <input type="checkbox" checked={visibleColumns.includes(column.key)} disabled={columns.length === 1 && visibleColumns.includes(column.key)} onChange={() => toggleColumn(column.key)} />{column.label}
          </label>)}</fieldset></div>
        </details>
      </div>
      {!applied ? <div className="bev-empty"><span aria-hidden="true">▦</span><h3>Selecciona tus clientes</h3><p>Puedes elegir varios clientes, responsables y estados. Pulsa Aplicar filtros para consultar los casos.</p></div>
      : loading ? <div className="bev-empty" role="status"><h3>Consultando casos y horas…</h3><p>Estamos cruzando los SD y RF con los registros asociados.</p></div>
      : result && !result.data.length ? <div className="bev-empty"><h3>No hay casos con estos filtros</h3><p>Prueba otro estado o incluye los casos cerrados.</p></div>
      : result ? <>
        <p className="bev-scroll-help">Desliza horizontalmente para ver todas las columnas. Los encabezados permanecen visibles dentro de la tabla.</p>
        <div className="bev-table-scroll" tabIndex={0} role="region" aria-label="Tabla de backlog con desplazamiento horizontal y vertical">
          <table className="bev-table" style={{ minWidth: `${columns.reduce((sum, c) => sum + c.width, 0)}px` }}>
            <thead><tr>{columns.map((column, index) => <th scope="col" key={column.key} className={index === 0 ? 'bev-sticky-column' : undefined}>{column.label}</th>)}</tr></thead>
            <tbody>{result.data.map((row) => <tr key={row.id}>{columns.map((column, index) => <td key={column.key} className={[
              index === 0 ? 'bev-sticky-column' : '',
              column.key === 'actividad' ? 'bev-activity' : '',
              ['sd', 'rf'].includes(column.key) ? 'bev-case' : '',
              ['fecha_inicio', 'fecha_fin'].includes(column.key) ? 'bev-date' : '',
              ['horas_estimadas', 'horas_ejecutadas'].includes(column.key) ? 'bev-numeric' : '',
              column.key === 'observaciones' ? 'bev-observations' : '',
            ].filter(Boolean).join(' ')}>{renderCell(row, column.key)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <footer className="bev-pagination"><span>{result.total} casos · Página {result.page} de {Math.max(1, Math.ceil(result.total / result.page_size))}</span><div><button className="bev-button secondary" disabled={loading || result.page <= 1} onClick={() => load(applied, result.page - 1)}>Anterior</button><button className="bev-button secondary" disabled={loading || result.page * result.page_size >= result.total} onClick={() => load(applied, result.page + 1)}>Siguiente</button></div></footer>
      </> : null}
    </section>
    <p className="bev-footnote">La estimación corresponde a Total horas estimadas de Calificación. Las horas ejecutadas se consultan en todo el histórico del cliente, sin limitarse a las fechas de planificación. Alcanzar el 100 % de consumo no cierra el caso.</p>
    {edit && <Planificacion key={edit.id} row={edit} clientes={catalogos.clientes} headers={headers} onClose={() => setEdit(null)} onSaved={saved} />}
  </main>;
}
