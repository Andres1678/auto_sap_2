import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Modal from 'react-modal';
import { jfetch } from '../lib/api';
import './CasosConsultorEstadoChart.css';

const number = (n) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(n || 0);
const palette = ['#2563b9','#16826d','#ad6b24','#7e57a5','#bd4b63','#397b94','#6b7b36','#8a6674'];
function paramsFrom(filters) {
  const params = new URLSearchParams();
  for (const key of ['consultor','equipo','cliente','modulo']) {
    for (const value of filters[key] || []) params.append(key, value);
  }
  return params;
}
async function getJson(url, headers, signal) {
  const response = await jfetch(url, { headers, signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.mensaje || data.error || `Error ${response.status}`);
  return data;
}
export default function CasosConsultorEstadoChart({ filtros, rol, usuario, equipo }) {
  const headers = useMemo(() => ({ 'X-User-Rol':rol,'X-User-Usuario':usuario,'X-User-Equipo':equipo }), [rol,usuario,equipo]);
  const query = paramsFrom(filtros).toString();
  const [data, setData] = useState(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState('');
  const [page,setPage] = useState(1);
  const [selection,setSelection] = useState(null);
  const [detail,setDetail] = useState(null);
  const [detailError,setDetailError] = useState('');
  const [detailLoading,setDetailLoading] = useState(false);
  const detailAbort = useRef(null);
  const detailSeq = useRef(0);
  const [reload,setReload] = useState(0);
  useEffect(() => {
    const refresh = () => setReload(value => value + 1);
    const storage = event => { if (event.key === 'casos-actualizar') refresh(); };
    window.addEventListener('casos-actualizar', refresh);
    window.addEventListener('storage', storage);
    return () => { window.removeEventListener('casos-actualizar', refresh); window.removeEventListener('storage', storage); };
  }, []);
  useEffect(() => {
    const controller = new AbortController(); let live = true;
    setLoading(true); setError(''); setPage(1); setData(null);
    detailSeq.current += 1; detailAbort.current?.abort(); setSelection(null); setDetail(null);
    getJson(`/casos/consultores-estados?${query}`,headers,controller.signal)
      .then((next) => { if (live) setData(next); })
      .catch((e) => { if (live && e.name !== 'AbortError') setError(e.message); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live=false; controller.abort(); detailSeq.current += 1; detailAbort.current?.abort(); };
  },[query,headers,reload]);
  const loadDetail = useCallback(async (group, detailPage=1) => {
    detailAbort.current?.abort(); const controller = new AbortController(); detailAbort.current=controller;
    const seq=++detailSeq.current;
    setSelection(group); setDetail(null); setDetailError(''); setDetailLoading(true);
    const params = new URLSearchParams(query);
    params.set('consultor_id',String(group.id)); params.set('estado',group.estado); params.set('page',String(detailPage)); params.set('page_size','50');
    try { const next=await getJson(`/casos/consultores-estados/detalle?${params}`,headers,controller.signal); if(seq===detailSeq.current) setDetail(next); }
    catch(e) { if(seq===detailSeq.current && e.name!=='AbortError') setDetailError(e.message); }
    finally { if(seq===detailSeq.current) setDetailLoading(false); }
  },[query,headers]);
  const close = () => { detailSeq.current += 1; detailAbort.current?.abort(); setSelection(null); setDetail(null); };
  const groups = data?.consultores || [];
  const visible = groups.slice((page-1)*8,page*8);
  const max = Math.max(1,...groups.flatMap((c) => c.estados.map((s) => s.cantidad)));
  const estados = [...new Set(groups.flatMap((c) => c.estados.map((s) => s.estado)))].sort();
  const color = (estado) => palette[estados.indexOf(estado)%palette.length];
  return <section className="cc-chart" aria-busy={loading}>
    <header className="cc-head"><div><span className="cc-eyebrow">Seguimiento de casos</span><h2>Casos por consultor y estado</h2><p>Selecciona una barra para consultar los casos y sus horas.</p></div><button type="button" className="cc-button" disabled={loading} onClick={() => setReload((v) => v+1)}>Actualizar casos</button></header>
    <div className="cc-caption">Casos activos de Calificación · sin límite de antigüedad · filtros de consultor, equipo, cliente y módulo aplicados. Horas acumuladas de todo el caso.</div>
    {error && <p className="cc-error" role="alert">{error}</p>}
    {loading ? <p className="cc-empty" role="status">Consultando casos asignados…</p> : !groups.length ? <p className="cc-empty">No hay casos activos con asignación reconocida para estos filtros.</p> : <>
      <div className="cc-summary"><span><strong>{number(data.total_casos)}</strong> casos únicos</span><span><strong>{number(groups.length)}</strong> consultores</span><span><strong>{number(data.total_asignaciones)}</strong> asignaciones</span></div>
      <div className="cc-legend">{estados.map((estado) => <span key={estado}><i style={{background:color(estado)}} />{estado}</span>)}</div>
      <div className="cc-groups">{visible.map((consultor) => <article className="cc-consultor" key={consultor.id}>
        <div className="cc-consultor-name"><h3>{consultor.nombre}</h3><span>{consultor.total} casos</span></div>
        <div className="cc-bars">{consultor.estados.map((state) => <button type="button" key={state.estado} className="cc-bar-row" onClick={() => loadDetail({id:consultor.id,nombre:consultor.nombre,estado:state.estado})} aria-label={`${consultor.nombre}: ${state.cantidad} casos en ${state.estado}. Abrir detalle.`}>
          <span className="cc-bar-label">{state.estado}</span><span className="cc-track"><span className="cc-fill" style={{width:`${state.cantidad/max*100}%`,background:color(state.estado)}} /></span><strong>{state.cantidad}</strong>
        </button>)}</div>
      </article>)}</div>
      <footer className="cc-pager"><span>Consultores {(page-1)*8+1}–{Math.min(page*8,groups.length)} de {groups.length}</span><div><button className="cc-button" disabled={page<=1} onClick={() => setPage((p) => p-1)}>Anterior</button><button className="cc-button" disabled={page*8>=groups.length} onClick={() => setPage((p) => p+1)}>Siguiente</button></div></footer>
    </>}
    {data?.sin_asignacion_resuelta > 0 && <p className="cc-warning">{data.sin_asignacion_resuelta} casos no tienen una asignación inequívoca en el catálogo de consultores y no se incluyen en las barras.</p>}
    <p className="cc-note">Un caso asignado a varios consultores cuenta para cada uno. Las horas registradas del modal incluyen a todos los consultores que trabajaron en el caso; no representan un avance funcional certificado.</p>
    <Modal isOpen={Boolean(selection)} onRequestClose={close} className="cc-modal" overlayClassName="cc-overlay" contentLabel="Casos del consultor por estado" shouldCloseOnEsc shouldCloseOnOverlayClick>
      <header className="cc-modal-head"><div><span className="cc-eyebrow">Detalle por estado</span><h2>{selection?.nombre}</h2><p>{selection?.estado}{detail ? ` · ${detail.total} casos` : ''}</p></div><button type="button" className="cc-button" onClick={close} aria-label="Cerrar detalle">Cerrar ×</button></header>
      <p className="cc-caption">Estimación: Total horas estimadas de Calificación. Registradas: histórico completo asociado al SD/RF y cliente, sin duplicar una fila que coincida por ambas referencias.</p>
      {detailError && <p className="cc-error" role="alert">{detailError} <button type="button" className="cc-button" onClick={() => loadDetail(selection)}>Reintentar</button></p>}
      {detailLoading ? <p className="cc-empty" role="status">Calculando horas de los casos…</p> : detail && <>
        <div className="cc-table-scroll" tabIndex={0} role="region" aria-label="Casos y horas, tabla desplazable"><table><thead><tr>{['SD / ID','RF','Cliente','Caso / actividad','Estado','Estimadas','Registradas del caso','Consumo','Observaciones','Por revisar'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{detail.data.map((row) => <tr key={row.id}>
          <td>{row.sd || '—'}</td><td>{row.rf || '—'}</td><td>{row.cliente}</td><td>{row.asunto || '—'}</td><td>{row.estado}</td>
          <td>{row.horas_estimadas === null ? 'Sin estimación' : `${number(row.horas_estimadas)} h`}</td><td>{row.horas_ejecutadas === null ? 'Cliente por asociar' : `${number(row.horas_ejecutadas)} h`}</td>
          <td><span className={row.porcentaje>100?'cc-over':''}>{row.porcentaje===null?'—':`${number(row.porcentaje)} %`}</span>{row.horas_excedidas>0 && <small>+{number(row.horas_excedidas)} h</small>}</td><td className="cc-observations">{row.observaciones ? <details>
            <summary><span className="cc-observation-label cc-closed-only">Última observación</span><span className="cc-observation-preview">{row.ultima_observacion || row.observaciones}</span><span className="cc-observation-toggle"><span className="cc-closed-only">Ver historial completo</span><span className="cc-open-only">Ocultar historial</span></span></summary>
            <div className="cc-observation-history"><span>Historial de Calificación</span><p>{row.observaciones}</p></div>
          </details> : <span className="cc-muted">Sin observaciones</span>}</td><td>{row.cliente_sin_mapear ? 'Mapear cliente' : row.registros_ambiguos ? `${row.registros_ambiguos} registros ambiguos` : '—'}</td>
        </tr>)}</tbody></table></div>
        {!detail.data.length && <p className="cc-empty">El grupo ya no tiene casos. Actualiza el gráfico.</p>}
        <footer className="cc-pager"><span>Página {detail.page} de {Math.max(1,Math.ceil(detail.total/detail.page_size))}</span><div><button className="cc-button" disabled={detailLoading || detail.page<=1} onClick={() => loadDetail(selection,detail.page-1)}>Anterior</button><button className="cc-button" disabled={detailLoading || detail.page*detail.page_size>=detail.total} onClick={() => loadDetail(selection,detail.page+1)}>Siguiente</button></div></footer>
      </>}
    </Modal>
  </section>;
}
