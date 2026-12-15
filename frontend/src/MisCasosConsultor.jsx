import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { jfetch } from './lib/api';
import './SeguimientoCasos.css';
const coloresEstado = ['#2563b9', '#16826d', '#ad6b24', '#7e57a5', '#bd4b63', '#397b94', '#6b7b36', '#8a6674'];
const fmt = value => value === null || value === undefined ? 'Sin dato' : `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(value)} h`;
export async function consultarMisCasos(query = '', signal) {
  const response = await jfetch(`/casos/mis-pendientes${query ? `?${query}` : ''}`, { signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.mensaje || 'No se pudieron consultar tus casos.');
  return data;
}
export default function MisCasosConsultor({ onClose, pagina = false }) {
  const dialog = useRef(null);
  const [data, setData] = useState(null), [loading, setLoading] = useState(false), [error, setError] = useState('');
  const [estado, setEstado] = useState(''), [solo, setSolo] = useState(false), [page, setPage] = useState(1), [reload, setReload] = useState(0);
  const [q, setQ] = useState(''), [busqueda, setBusqueda] = useState('');
  const [edit, setEdit] = useState(null), [comentario, setComentario] = useState(''), [saving, setSaving] = useState(false), [saveError, setSaveError] = useState(''), [success, setSuccess] = useState('');
  const operation = useRef(''); const editor = useRef(null);
  useEffect(() => { if (pagina) return undefined; const node = dialog.current; if (node && !node.open) node.showModal(); return () => { if (node?.open) node.close(); }; }, [pagina]);
  useEffect(() => {
    const controller = new AbortController(); let live = true;
    setLoading(true); setError('');
    const params = new URLSearchParams({ page: String(page), estado, q: busqueda, solo_alertas: solo ? '1' : '0' });
    consultarMisCasos(params.toString(), controller.signal).then(next => { if (live) setData(next); }).catch(e => { if (live && e.name !== 'AbortError') setError(e.message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; controller.abort(); };
  }, [estado, solo, page, busqueda, reload]);
  const cambiarEstado = value => { setEstado(value); setPage(1); };
  const editar = row => { setEdit(row); setComentario(''); setSaveError(''); setSuccess(''); operation.current = window.crypto?.randomUUID?.() || `envio-${Date.now()}-${Math.random().toString(36).slice(2)}`; setTimeout(() => editor.current?.focus(), 0); };
  const guardar = async event => {
    event.preventDefault(); if (saving || !edit || !comentario.trim()) return;
    setSaving(true); setSaveError('');
    try {
      const response = await jfetch(`/casos/mis-pendientes/${edit.id}/comentario`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comentario, operacion: operation.current }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.mensaje || 'No se pudo guardar.');
      setEdit(null); setComentario(''); setSuccess('Comentario guardado en Calificación y disponible en las vistas que la consultan.'); setReload(v => v + 1);
      window.dispatchEvent(new Event('casos-actualizar'));
      try { localStorage.setItem('casos-actualizar', String(Date.now())); } catch { /* El guardado no depende del almacenamiento local. */ }
    } catch (e) { setSaveError(e.message); } finally { setSaving(false); }
  };
  const max = Math.max(1, ...(data?.estados || []).map(s => s.cantidad));
  const contenido = <>
    <header className="msc-head"><div><span>COE SAP · Mi seguimiento</span><h1 id="msc-title">Mis casos asignados</h1><p>Comenta tus avances y consulta los casos que necesitan atención.</p></div><button type="button" disabled={saving} onClick={onClose}>{pagina ? 'Volver al registro' : 'Cerrar ×'}</button></header>
    <div className="msc-body">
      <div className="msc-metrics">{[['Activos', data?.resumen?.total], ['Sin actualizar', data?.resumen?.desactualizados], ['Estimación > 3 días', data?.resumen?.estimacion_vencida], ['Prioridad alta', data?.resumen?.alta]].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value ?? '—'}</strong></article>)}</div>
      <p className="msc-note">Días calendario: 1 día sin actualización = aviso; 2 o más = prioridad alta. Un caso en proceso o pendiente de aprobación también requiere seguimiento. Comentar no cambia su estado ni sus horas.</p>
      <section className="msc-chart" aria-label="Mis casos por estado">
        <div className="msc-chart-head"><div><span className="msc-eyebrow">Seguimiento de casos</span><h2>Casos por estado</h2><p>Selecciona un estado para ver sus casos en la tabla. Pulsa de nuevo para quitar el filtro.</p></div><span className="msc-total">{data?.resumen?.total ?? '—'} casos activos</span></div>
        <div className="msc-state-grid">{(data?.estados || []).map((s, index) => <button type="button" key={s.estado} className={`msc-state-card ${estado === s.estado ? 'selected' : ''}`} onClick={() => cambiarEstado(estado === s.estado ? '' : s.estado)} aria-pressed={estado === s.estado} aria-controls="msc-cases-table" style={{ '--state-color': coloresEstado[index % coloresEstado.length] }}>
          <span className="msc-state-name"><i aria-hidden="true" />{s.estado}</span><strong>{s.cantidad}<small>{s.cantidad === 1 ? 'caso' : 'casos'}</small></strong><span className="msc-state-track" aria-hidden="true"><span style={{ width: `${s.cantidad / max * 100}%` }} /></span><span className="msc-state-action">{estado === s.estado ? 'Estado seleccionado · quitar filtro' : 'Ver casos de este estado →'}</span>
        </button>)}</div>
      </section>
      <form className="msc-filters" onSubmit={event => { event.preventDefault(); setBusqueda(q.trim()); setPage(1); }}><label>Buscar caso<input value={q} onChange={e => setQ(e.target.value)} placeholder="SD, RF, asunto o sociedad" /></label><label>Estado<select value={estado} onChange={e => cambiarEstado(e.target.value)}><option value="">Todos</option>{(data?.estados || []).map(s => <option key={s.estado}>{s.estado}</option>)}</select></label><label className="msc-check"><input type="checkbox" checked={solo} onChange={e => { setSolo(e.target.checked); setPage(1); }} />Solo requieren atención</label><button disabled={loading}>Aplicar búsqueda</button><button type="button" disabled={loading} onClick={() => setReload(v => v + 1)}>Actualizar</button></form>
      {estado && <div className="msc-active-filter" role="status"><span>Estado aplicado: <strong>{estado}</strong></span><button type="button" onClick={() => cambiarEstado('')}>Ver todos los estados ×</button></div>}
      {success && <p className="msc-success" role="status">{success}</p>}{error && <p className="msc-error" role="alert">{error}</p>}
      {edit && <form className="msc-editor" onSubmit={guardar}><h2>Actualizar comentario · {edit.sd || edit.rf}</h2><p>{edit.asunto}</p><label htmlFor="msc-comment">Nuevo seguimiento (se añade al historial)</label><textarea id="msc-comment" ref={editor} value={comentario} disabled={saving} onChange={e => { setComentario(e.target.value); operation.current = window.crypto?.randomUUID?.() || `envio-${Date.now()}-${Math.random().toString(36).slice(2)}`; }} maxLength={5000} required rows={5} /><small>{comentario.length}/5000 caracteres</small>{saveError && <p role="alert" className="msc-error">{saveError}</p>}<div><button disabled={saving || !comentario.trim()}>{saving ? 'Guardando…' : 'Guardar comentario'}</button><button type="button" disabled={saving} onClick={() => setEdit(null)}>Cancelar</button></div></form>}
      {loading ? <p className="msc-empty" role="status">Consultando tus casos…</p> : !error && <>
        <div id="msc-cases-table" className="msc-table-scroll" tabIndex={0} role="region" aria-label="Casos personales, tabla desplazable"><table><thead><tr>{['SD / RF','Cliente y caso','Estado','Seguimiento','Horas del caso','Observaciones','Acción'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{(data?.data || []).map(row => <tr key={row.id}><td>{row.sd || '—'}<small>{row.rf || '—'}</small></td><td><strong>{row.cliente}</strong><p>{row.asunto || 'Sin asunto'}</p></td><td>{row.estado}</td><td><span className={`msc-level ${row.nivel}`}>{row.nivel === 'alta' ? 'Prioridad alta' : row.nivel === 'aviso' ? 'Revisar' : 'Al día'}</span><ul>{row.motivos.map(m => <li key={m}>{m}</li>)}</ul>{row.referencia_estimacion && <small>Referencia: {row.referencia_estimacion}</small>}<small>Última actualización: {row.ultima_actualizacion ? row.ultima_actualizacion.slice(0, 16).replace('T', ' ') : 'Sin dato'}</small></td><td>Estimadas: {fmt(row.horas_estimadas)}<small>Registradas: {row.horas_ejecutadas === null ? 'Cliente por asociar' : fmt(row.horas_ejecutadas)}</small>{row.registros_ambiguos > 0 && <small>{row.registros_ambiguos} registros de horas por revisar</small>}</td><td><div className="msc-last-comment"><span>Último comentario</span><p>{row.ultima_observacion || 'Sin observaciones'}</p></div></td><td><button type="button" disabled={saving} onClick={() => editar(row)}>Comentar avance</button></td></tr>)}</tbody></table></div>
        {!data?.data?.length && <p className="msc-empty">No hay casos activos con estos filtros y una asignación inequívoca a tu usuario.</p>}
        <footer className="msc-pager"><span>{data?.total ?? 0} casos · página {data?.page ?? page} de {Math.max(1, Math.ceil((data?.total || 0) / 25))}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage(v => v - 1)}>Anterior</button><button type="button" disabled={page * 25 >= (data?.total || 0)} onClick={() => setPage(v => v + 1)}>Siguiente</button></div></footer>
      </>}
    </div>
  </>;
  if (pagina) return <main className="msc-dialog msc-page" aria-labelledby="msc-title">{contenido}</main>;
  return createPortal(<dialog className="msc-dialog" ref={dialog} onCancel={event => { event.preventDefault(); if (!saving) onClose(); }} aria-labelledby="msc-title">{contenido}</dialog>, document.body);
}
