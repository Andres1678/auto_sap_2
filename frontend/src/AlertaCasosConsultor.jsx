import React, { useEffect, useRef, useState } from 'react';
import { consultarMisCasos } from './MisCasosConsultor';
import { useNavigate, useLocation } from 'react-router-dom';
import './SeguimientoCasos.css';
export default function AlertaCasosConsultor({ userData }) {
  const navigate = useNavigate();
  const location = useLocation();
  const abrir = () => navigate('/mis-casos');
  const usuario = String(userData?.usuario ?? userData?.user?.usuario ?? '').trim().toLowerCase();
  const [data, setData] = useState(null), [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);
  useEffect(() => {
    if (!usuario) return undefined;
    let live = true, busy = false, first = true, controller; const key = `recordatorio-casos:${usuario}`;
    setData(null); setVisible(false); visibleRef.current = false;
    const read = () => { try { return Number(localStorage.getItem(key) || 0); } catch { return 0; } };
    const revisar = async () => {
      if (!live || busy || document.visibilityState === 'hidden') return;
      busy = true; controller = new AbortController();
      try {
        const next = await consultarMisCasos('resumen=1', controller.signal); if (!live) return;
        setData(next);
        const mostrar = next.resumen.alertas > 0 && (visibleRef.current || first || Date.now() - read() >= 7200000);
        visibleRef.current = mostrar; setVisible(mostrar);
        if (mostrar && (first || Date.now() - read() >= 7200000)) { try { localStorage.setItem(key, String(Date.now())); } catch {} }
        first = false;
      } catch { /* La siguiente revisión vuelve a intentar sin bloquear el registro. */ } finally { busy = false; }
    };
    revisar(); const timer = window.setInterval(revisar, 300000);
    window.addEventListener('focus', revisar); window.addEventListener('casos-actualizar', revisar); document.addEventListener('visibilitychange', revisar);
    const storage = event => { if (event.key === 'casos-actualizar') revisar(); }; window.addEventListener('storage', storage);
    return () => { live = false; controller?.abort(); clearInterval(timer); window.removeEventListener('focus', revisar); window.removeEventListener('casos-actualizar', revisar); document.removeEventListener('visibilitychange', revisar); window.removeEventListener('storage', storage); };
  }, [usuario]);
  const cerrar = () => { visibleRef.current = false; setVisible(false); };
  if (location.pathname === "/mis-casos") return null;
  return <>{visible && data ? <aside className="mca-alert" role="status" aria-live="polite"><header><strong>Tus casos necesitan seguimiento</strong><button type="button" onClick={cerrar} aria-label="Cerrar alerta de casos">×</button></header><p>{data.resumen.alertas} de tus {data.resumen.total} casos activos requieren revisión.</p><div className="mca-counts"><span>{data.resumen.desactualizados} sin actualizar</span><span>{data.resumen.estimacion_vencida} en estimación &gt; 3 días</span></div><button type="button" onClick={abrir}>Ver mis casos y actualizar comentarios</button></aside> : usuario && <button className="mca-access" type="button" onClick={abrir}>Mis casos asignados{data ? ` (${data.resumen.total})` : ''}</button>}</>;
}
