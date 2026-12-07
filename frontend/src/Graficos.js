import CasosConsultorEstadoChart from './GraficosOperacion/CasosConsultorEstadoChart';
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import Modal from 'react-modal';
import './PanelGraficos.css';
import { filtrarRegistrosGraficos, personasEquiposFiltradas } from './graficosFiltros';
import ConsultorOcupacionesModal from './ConsultorOcupacionesModal';
import { jfetch } from './lib/api';
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import HorasPorConsultorChart from './GraficosOperacion/HorasPorConsultorChart';
import HorasPorTareaChart from './GraficosOperacion/HorasPorTareaChart';
import HorasPorClienteChart from './GraficosOperacion/HorasPorClienteChart';
import HorasPorModuloChart from './GraficosOperacion/HorasPorModuloChart';
import HorasPorEquipoChart from './GraficosOperacion/HorasPorEquipoChart';
import CasosPorEquipoChart from './GraficosOperacion/CasosPorEquipoChart';
import HorasPorProyectoChart from './GraficosOperacion/HorasPorProyectoChart';
import HorasPorDiaChart from './GraficosOperacion/HorasPorDiaChart';
import GraficoDeMes from './GraficosOperacion/GraficoDeMes';
import PieTareasChart from './GraficosOperacion/PieTareasChart';
import PieOcupacionChart from './GraficosOperacion/PieOcupacionChart';
import HorasPorOcupacionChart from './GraficosOperacion/HorasPorOcupacionChart';

Modal.setAppElement('#root');

const HOLIDAYS = [];

const toNum = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

const isISO = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

const normTxt = (s) =>
  String(s ?? "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ");

const inRangeISO = (fechaISO, desdeISO, hastaISO) => {
  if (!isISO(fechaISO)) return false;

  const d = isISO(desdeISO) ? desdeISO : null;
  const h = isISO(hastaISO) ? hastaISO : null;

  if (!d && !h) return true;
  if (d && !h) return fechaISO >= d;
  if (!d && h) return fechaISO <= h;
  return fechaISO >= d && fechaISO <= h;
};

const coincideMes = (fechaISO, mesYYYYMM) => {
  if (!mesYYYYMM) return true;
  const [y, m] = mesYYYYMM.split('-');
  return typeof fechaISO === 'string' && fechaISO.startsWith(`${y}-${m}`);
};

const equipoOf = (r, fallback = 'SIN EQUIPO') =>
  (String(r?.equipo || '').trim().toUpperCase() || fallback);

function rangoUltimos12Meses(now = new Date()) {
  const parts = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = type => parts.find(part => part.type === type).value;
  const year = get('year');
  const month = get('month');
  return {
    desde: new Date(Date.UTC(Number(year), Number(month) - 12, 1)).toISOString().slice(0, 10),
    hasta: year + '-' + month + '-' + get('day'),
  };
}

function workdaysInMonth(year, month, holidays = []) {
  const y = Number(year);
  const m = Number(month);
  if (!y || !m) return 0;
  const daysInMonth = new Date(y, m, 0).getDate();
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    if (dow === 0 || dow === 6) continue;
    const iso = dt.toISOString().slice(0, 10);
    if (holidays.includes(iso)) continue;
    count++;
  }
  return count;
}

function MultiFiltro({
  titulo,
  opciones = [],
  seleccion = [],
  onChange,
  placeholder = 'Todas',
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handler = (e) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [open]);

  const lower = search.toLowerCase();

  const filtered = (opciones || []).filter((o) =>
    o && String(o).toLowerCase().includes(lower)
  );

  const toggleValue = (val) => {
    if (disabled) return;

    const exists = seleccion.includes(val);
    const next = exists
      ? seleccion.filter((v) => v !== val)
      : [...seleccion, val];

    onChange(next);
  };

  const removeChip = (val) => {
    if (disabled) return;
    onChange(seleccion.filter((v) => v !== val));
  };

  const handleSelectAll = (e) => {
    e.stopPropagation();
    if (disabled) return;

    const base = new Set(seleccion);
    filtered.forEach((val) => base.add(val));
    onChange(Array.from(base));
  };

  const handleClearAll = (e) => {
    e.stopPropagation();
    if (disabled) return;
    onChange([]);
  };

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((val) => seleccion.includes(val));

  const showPlaceholder = seleccion.length === 0;

  return (
    <div className="pgx-multi-filter" ref={containerRef}>
      {titulo && <span className="pgx-mf-label">{titulo}</span>}

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-expanded={open}
        aria-disabled={disabled}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!disabled) setOpen(o=>!o); }
          if (e.key === 'Escape') setOpen(false);
        }}
        className={
          'pgx-mf-control' +
          (open ? ' is-open' : '') +
          (disabled ? ' is-disabled' : '')
        }
        onClick={() => {
          if (!disabled) setOpen((o) => !o);
        }}
      >
        {showPlaceholder ? (
          <span className="pgx-mf-placeholder">{placeholder}</span>
        ) : (
          <div className="pgx-mf-chips">
            {seleccion.map((val) => (
              <span key={val} className="pgx-mf-chip">
                <span>{val}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeChip(val);
                    }}
                  >
                    ✕
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
        <span className="pgx-mf-arrow">▾</span>
      </div>

      {open && !disabled && (
        <div
          className="pgx-mf-dropdown"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pgx-mf-search">
            <input
              type="text"
              placeholder="Buscar..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="pgx-mf-actions">
            <button
              type="button"
              className="pgx-mf-action-btn"
              onClick={handleSelectAll}
              disabled={filtered.length === 0 || allFilteredSelected}
            >
              Seleccionar todo
            </button>

            <button
              type="button"
              className="pgx-mf-action-btn pgx-mf-action-btn-clear"
              onClick={handleClearAll}
              disabled={seleccion.length === 0}
            >
              Quitar selección
            </button>
          </div>

          <div className="pgx-mf-options">
            {filtered.length === 0 && (
              <div className="pgx-mf-option pgx-mf-option-empty">
                Sin resultados
              </div>
            )}

            {filtered.map((val) => (
              <label key={val} className="pgx-mf-option">
                <input
                  type="checkbox"
                  checked={seleccion.includes(val)}
                  onChange={() => toggleValue(val)}
                />
                <span>{val}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Graficos() {
  const [registros, setRegistros] = useState([]);
  const [consultaRegistros, setConsultaRegistros] = useState('');
  const [consultaPersonas, setConsultaPersonas] = useState('');
  const [catalogoOpciones, setCatalogoOpciones] = useState({key:'', rows:[]});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [ocupacionesCatalogo, setOcupacionesCatalogo] = useState([]);
  const [ocupacionesCatalogoRaw, setOcupacionesCatalogoRaw] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [consultorDetalle, setConsultorDetalle] = useState(null);
  const [modalRows, setModalRows] = useState([]);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMode, setModalMode] = useState('registros');
  const [modalPersonasEquipo, setModalPersonasEquipo] = useState([]);
  const [modalResumenEquipo, setModalResumenEquipo] = useState(null);
  const [mapeosProyecto, setMapeosProyecto] = useState([]);
  const [proyectos, setProyectos] = useState([]);
  const [personasPorEquipo, setPersonasPorEquipo] = useState([]);

  const navigate = useNavigate();
  const fetchAbortRef = useRef(null);
  const personasEquipoAbortRef = useRef(null);
  const ocupacionesCatalogoRawRef = useRef([]);

  useEffect(() => {
    ocupacionesCatalogoRawRef.current = Array.isArray(ocupacionesCatalogoRaw)
      ? ocupacionesCatalogoRaw
      : [];
  }, [ocupacionesCatalogoRaw]);

  const user = useMemo(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('userData') || 'null') ||
        JSON.parse(localStorage.getItem('user') || 'null') ||
        {}
      );
    } catch {
      return {};
    }
  }, []);

  const rolUpper = String(user?.rol || user?.user?.rol || '').toUpperCase();
  const nombreUser = String(user?.nombre || user?.user?.nombre || '').trim();
  const equipoUser = String(user?.equipo || user?.user?.equipo || '').toUpperCase();
  const usuario = String(user?.usuario || user?.user?.usuario || '').trim();

  const GRAFICOS_ALL_ROLES = new Set([
    'ADMIN',
    'JEFE',
    'ADMIN_GERENTES',
    'ADMIN_GESTION_PREVENTA',
    'ADMIN_OPORTUNIDADES',
  ]);

  const PROYECTOS_ALLOWED_ROLES = new Set([
    'ADMIN',
    'ADMIN_GERENTES',
  ]);

  const isAdminAll = GRAFICOS_ALL_ROLES.has(rolUpper);
  const isAdminLike = rolUpper.startsWith('ADMIN_');
  const isAdminTeam = !isAdminAll && (rolUpper === 'LIDER' || isAdminLike) && !!equipoUser;

  const scope = isAdminAll ? 'ALL' : (isAdminTeam ? 'TEAM' : 'SELF');
  const isAdmin = scope !== 'SELF';
  const canOpenProyectos = PROYECTOS_ALLOWED_ROLES.has(rolUpper) || scope === 'TEAM';

  const currentMonth = useMemo(() => rangoUltimos12Meses().hasta.slice(0, 7), []);

  const buildScopedFilters = useCallback(() => {
    const next = {
      consultor: [],
      tarea: [],
      cliente: [],
      modulo: [],
      mes: currentMonth,
      nroCliente: [],
      nroEscalado: [],
      equipo: [],
      ocupacion: [],
      desde: "",
      hasta: "",
    };

    if (scope === 'SELF') {
      next.consultor = nombreUser ? [nombreUser] : [];
      next.equipo = equipoUser ? [equipoUser] : [];
    } else if (scope === 'TEAM') {
      next.consultor = [];
      next.equipo = equipoUser ? [equipoUser] : [];
    }

    return next;
  }, [scope, nombreUser, equipoUser, currentMonth]);

  const [draftFilters, setDraftFilters] = useState(() => buildScopedFilters());
  const [appliedFilters, setAppliedFilters] = useState(() => buildScopedFilters());

  const updateDraftFilter = useCallback((key, value) => {
    setDraftFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const handleApplyFilters = useCallback(() => {
    if (loading) return;

    const tieneDesde = Boolean(draftFilters.desde);
    const tieneHasta = Boolean(draftFilters.hasta);

    if (!draftFilters.mes && !tieneDesde && !tieneHasta) {
      Swal.fire({
        icon: 'warning',
        title: 'Período requerido',
        text: 'Selecciona un mes o un rango completo de fechas.',
      });
      return;
    }

    if (!draftFilters.mes && tieneDesde !== tieneHasta) {
      Swal.fire({
        icon: 'warning',
        title: 'Rango incompleto',
        text: 'Debes seleccionar la fecha inicial y la fecha final.',
      });
      return;
    }

    if (draftFilters.desde && draftFilters.hasta && draftFilters.desde > draftFilters.hasta) {
      Swal.fire({
        icon: 'warning',
        title: 'Rango inválido',
        text: 'La fecha inicial no puede ser mayor que la fecha final.',
      });
      return;
    }

    if (!draftFilters.mes && draftFilters.desde && draftFilters.hasta) {
      const desde = new Date(`${draftFilters.desde}T00:00:00Z`);
      const hasta = new Date(`${draftFilters.hasta}T00:00:00Z`);
      const dias = Math.floor((hasta - desde) / 86400000) + 1;

      if (dias > 397) {
        Swal.fire({
          icon: 'warning',
          title: 'Rango demasiado amplio',
          text: 'El rango admite hasta 397 días, contando ambas fechas. Acorta el período o usa Últimos 12 meses.',
        });
        return;
      }
    }

    // Copia defensiva: la consulta solo se ejecutará con esta fotografía
    // de los filtros cuando el usuario pulse "Aplicar filtros".
    setAppliedFilters({
      ...draftFilters,
      consultor: [...draftFilters.consultor],
      tarea: [...draftFilters.tarea],
      cliente: [...draftFilters.cliente],
      modulo: [...draftFilters.modulo],
      nroCliente: [...draftFilters.nroCliente],
      nroEscalado: [...draftFilters.nroEscalado],
      equipo: [...draftFilters.equipo],
      ocupacion: [...draftFilters.ocupacion],
    });
  }, [draftFilters, loading]);

  const handleClearDraftFilters = useCallback(() => {
    setDraftFilters(buildScopedFilters());
  }, [buildScopedFilters]);

  const handleClearDraftRange = useCallback(() => {
    setDraftFilters((prev) => ({
      ...prev,
      desde: "",
      hasta: "",
      mes: currentMonth,
    }));
  }, [currentMonth]);

  const hasPendingChanges = useMemo(() => {
    return JSON.stringify(draftFilters) !== JSON.stringify(appliedFilters);
  }, [draftFilters, appliedFilters]);

  const fetchRegistros = useCallback(async (filters) => {
    if (fetchAbortRef.current) {
      try { fetchAbortRef.current.abort(); } catch {}
    }

    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setLoading(true);
    setError('');

    const appendMany = (params, key, values) => {
      (Array.isArray(values) ? values : [])
        .map((value) => String(value ?? '').trim())
        .filter(Boolean)
        .forEach((value) => params.append(key, value));
    };

    try {
      const params = new URLSearchParams();

      if (filters.mes) {
        params.set('mes', filters.mes);
      } else {
        if (filters.desde) params.set('desde', filters.desde);
        if (filters.hasta) params.set('hasta', filters.hasta);
      }

      // Todos los filtros se envían al backend. De esta manera la base de datos
      // reduce el conjunto antes de construir el JSON y no el navegador después.
      appendMany(params, 'consultor', filters.consultor);
      appendMany(params, 'tarea', filters.tarea);
      appendMany(params, 'cliente', filters.cliente);
      appendMany(params, 'modulo', filters.modulo);
      appendMany(params, 'equipo', filters.equipo);
      appendMany(params, 'nro_cliente', filters.nroCliente);
      appendMany(params, 'nro_escalado', filters.nroEscalado);

      // La ocupación se envía por ID para que el filtro use la FK/index y no
      // tenga que comparar textos concatenados.
      const ocupacionIds = new Map();
      (ocupacionesCatalogoRawRef.current || []).forEach((ocupacion) => {
        const codigo = String(ocupacion?.codigo ?? '').trim();
        const nombre = String(ocupacion?.nombre ?? '').trim();
        const label = [codigo, nombre].filter(Boolean).join(' - ');
        const id = Number(ocupacion?.id);

        if (label && Number.isFinite(id) && id > 0) {
          ocupacionIds.set(label, id);
        }
      });

      (filters.ocupacion || []).forEach((label) => {
        const id = ocupacionIds.get(label);
        if (id) params.append('ocupacion_id', String(id));
      });

      const res = await jfetch(`/registros/graficos?${params.toString()}`, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'X-User-Rol': rolUpper,
          'X-User-Usuario': usuario,
          'X-User-Equipo': equipoUser,
        }
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        console.error('Respuesta error /registros/graficos:', json);
        throw new Error(
          json?.detalle ||
          json?.error ||
          json?.mensaje ||
          `HTTP ${res.status}`
        );
      }

      const arr = Array.isArray(json) ? json : [];
      if (controller.signal.aborted || fetchAbortRef.current !== controller) return;
      setRegistros(arr);
      setConsultaRegistros(JSON.stringify(filters));
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted || fetchAbortRef.current !== controller) return;
      setRegistros([]);
      setConsultaRegistros('');
      setError(String(err?.message || err));
      console.error('Error al cargar registros:', err);
    } finally {
      // Una petición cancelada no debe apagar el loader de la petición nueva.
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
        setLoading(false);
      }
    }
  }, [
    rolUpper,
    usuario,
    equipoUser,
  ]);

  const fetchPersonasPorEquipo = useCallback(async (filters) => {
    if (personasEquipoAbortRef.current) {
      try { personasEquipoAbortRef.current.abort(); } catch {}
    }

    const controller = new AbortController();
    personasEquipoAbortRef.current = controller;

    try {
      const params = new URLSearchParams();

      if (filters.mes) {
        params.set('mes', filters.mes);
      } else {
        if (filters.desde) params.set('desde', filters.desde);
        if (filters.hasta) params.set('hasta', filters.hasta);
      }

      (Array.isArray(filters.equipo) ? filters.equipo : [])
        .map((value) => String(value ?? '').trim())
        .filter(Boolean)
        .forEach((value) => params.append('equipo', value));

      const res = await jfetch(
        `/registros/graficos/equipos-personas?${params.toString()}`,
        {
          method: 'GET',
          signal: controller.signal,
          headers: {
            'X-User-Rol': rolUpper,
            'X-User-Usuario': usuario,
            'X-User-Equipo': equipoUser,
          },
        }
      );

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          json?.detalle ||
          json?.error ||
          json?.mensaje ||
          `HTTP ${res.status}`
        );
      }

      if (controller.signal.aborted || personasEquipoAbortRef.current !== controller) return;
      setConsultaPersonas(JSON.stringify(filters));
      setPersonasPorEquipo(
        Array.isArray(json?.equipos) ? json.equipos : []
      );
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted || personasEquipoAbortRef.current !== controller) return;
      setConsultaPersonas('');
      console.error('Error cargando validación de personas por equipo:', err);
      setPersonasPorEquipo([]);
    } finally {
      if (personasEquipoAbortRef.current === controller) {
        personasEquipoAbortRef.current = null;
      }
    }
  }, [rolUpper, usuario, equipoUser]);

  useEffect(() => {
    if (!usuario) return undefined;

    fetchRegistros(appliedFilters);

    return () => {
      if (fetchAbortRef.current) {
        try { fetchAbortRef.current.abort(); } catch {}
      }
    };
  }, [fetchRegistros, usuario, appliedFilters]);

  useEffect(() => {
    if (!usuario) return undefined;

    fetchPersonasPorEquipo(appliedFilters);

    return () => {
      if (personasEquipoAbortRef.current) {
        try { personasEquipoAbortRef.current.abort(); } catch {}
      }
    };
  }, [fetchPersonasPorEquipo, usuario, appliedFilters]);

  useEffect(() => {
    const cachedLabels = sessionStorage.getItem("pgx_ocupaciones_catalogo");
    const cachedRaw = sessionStorage.getItem("pgx_ocupaciones_catalogo_raw");

    if (cachedLabels) {
      try {
        setOcupacionesCatalogo(JSON.parse(cachedLabels));
      } catch {}
    }

    if (cachedRaw) {
      try {
        setOcupacionesCatalogoRaw(JSON.parse(cachedRaw));
      } catch {}
    }

    const fetchCatalogoOcupaciones = async () => {
      try {
        const res = await jfetch("/ocupaciones", { method: "GET" });
        const json = await res.json().catch(() => []);
        if (!res.ok) throw new Error(json?.mensaje || `HTTP ${res.status}`);

        const ocus = Array.isArray(json) ? json : [];

        const labels = ocus
          .map((o) => {
            const codigo = String(o?.codigo ?? "").trim();
            const nombre = String(o?.nombre ?? "").trim();
            const label = [codigo, nombre].filter(Boolean).join(" - ");
            return label || null;
          })
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b));

        setOcupacionesCatalogo(labels);
        setOcupacionesCatalogoRaw(ocus);

        sessionStorage.setItem("pgx_ocupaciones_catalogo", JSON.stringify(labels));
        sessionStorage.setItem("pgx_ocupaciones_catalogo_raw", JSON.stringify(ocus));
      } catch (err) {
        console.error("Error cargando /ocupaciones:", err);
      }
    };

    if (!cachedLabels || !cachedRaw) fetchCatalogoOcupaciones();
  }, []);

  useEffect(() => {
    const fetchMapeos = async () => {
      try {
        const res = await jfetch("/proyecto-mapeos");
        const json = await res.json().catch(() => []);
        if (!res.ok) throw new Error(json?.mensaje || `HTTP ${res.status}`);
        setMapeosProyecto(Array.isArray(json) ? json : []);
      } catch (err) {
        console.error("Error cargando mapeos:", err);
        setMapeosProyecto([]);
      }
    };
    fetchMapeos();
  }, []);

  useEffect(() => {
    const fetchProyectos = async () => {
      try {
        const res = await jfetch("/proyectos", {
          method: "GET",
          headers: {
            "X-User-Rol": rolUpper,
            "X-User-Usuario": usuario,
            "X-User-Equipo": equipoUser,
          }
        });

        const json = await res.json().catch(() => []);
        if (!res.ok) throw new Error(json?.mensaje || `HTTP ${res.status}`);

        setProyectos(Array.isArray(json) ? json : []);
      } catch (e) {
        console.error("Error cargando proyectos:", e);
        setProyectos([]);
      }
    };

    fetchProyectos();
  }, [rolUpper, usuario, equipoUser]);

  const proyectosByCodigo = useMemo(() => {
    const map = new Map();
    (proyectos || []).forEach((p) => {
      const codigo = normTxt(p.codigo);
      if (!codigo) return;
      map.set(codigo, p);
    });
    return map;
  }, [proyectos]);

  const proyectosById = useMemo(() => {
    const map = new Map();
    (proyectos || []).forEach((p) => {
      const id = Number(p.id);
      if (!id) return;
      map.set(id, p);
    });
    return map;
  }, [proyectos]);

  const mapeoOrigenToProyecto = useMemo(() => {
    const map = new Map();
    (mapeosProyecto || []).forEach((m) => {
      if (!m?.activo) return;

      const proyectoId = Number(m.proyecto_id);
      const origen = normTxt(m.valor_origen);

      if (!proyectoId || !origen) return;

      const proyecto = proyectosById.get(proyectoId);
      if (!proyecto) return;

      map.set(origen, proyecto);
    });

    return map;
  }, [mapeosProyecto, proyectosById]);

  const projectOfficialResolved = useCallback((r) => {
    const codigoDirecto = String(r?.proyecto_codigo || r?.proyecto?.codigo || "").trim();
    const nombreDirecto = String(r?.proyecto_nombre || r?.proyecto?.nombre || "").trim();

    if (codigoDirecto) {
      return `${codigoDirecto} - ${nombreDirecto || "SIN NOMBRE"}`;
    }

    const nroCaso = String(r?.nroCasoCliente || "").trim();
    const nroCasoNorm = normTxt(nroCaso);

    if (nroCasoNorm && proyectosByCodigo.has(nroCasoNorm)) {
      const p = proyectosByCodigo.get(nroCasoNorm);
      return `${p.codigo} - ${p.nombre || "SIN NOMBRE"}`;
    }

    if (nroCasoNorm && mapeoOrigenToProyecto.has(nroCasoNorm)) {
      const p = mapeoOrigenToProyecto.get(nroCasoNorm);
      return `${p.codigo} - ${p.nombre || "SIN NOMBRE"}`;
    }

    const descripcion = String(r?.descripcion || "").trim();
    const descripcionNorm = normTxt(descripcion);

    if (descripcionNorm && mapeoOrigenToProyecto.has(descripcionNorm)) {
      const p = mapeoOrigenToProyecto.get(descripcionNorm);
      return `${p.codigo} - ${p.nombre || "SIN NOMBRE"}`;
    }

    if (!nroCaso && !descripcion) return "SIN PROYECTO";
    return "NO MAPEADO";
  }, [proyectosByCodigo, mapeoOrigenToProyecto]);

  const registrosBase = useMemo(() => {
    return (registros ?? []).filter(r => {
      const eq = equipoOf(r);

      if (scope === 'SELF') {
        const u = String(usuario || '').trim().toLowerCase();
        const ru = String(r.usuario_consultor || '').trim().toLowerCase();
        if (!u || ru !== u) return false;
        if (equipoUser && eq !== equipoUser) return false;
      }

      if (scope === 'TEAM') {
        if (equipoUser && eq !== equipoUser) return false;
      }

      if (!coincideMes(String(r.fecha || "").slice(0, 10), appliedFilters.mes)) return false;
      if (!inRangeISO(String(r.fecha || "").slice(0, 10), appliedFilters.desde, appliedFilters.hasta)) return false;

      return true;
    });
  }, [
    registros,
    scope,
    usuario,
    equipoUser,
    appliedFilters.mes,
    appliedFilters.desde,
    appliedFilters.hasta,
  ]);

  // Conservar opciones del período autorizado aunque el servidor reduzca la nueva respuesta.
  const claveCatalogo = JSON.stringify([usuario, scope, equipoUser, appliedFilters.mes, appliedFilters.desde, appliedFilters.hasta]);
  useEffect(() => {
    if (consultaRegistros !== JSON.stringify(appliedFilters)) return;
    setCatalogoOpciones(prev => {
      const map = new Map((prev.key === claveCatalogo ? prev.rows : []).map(r=>[r.id,r]));
      registrosBase.forEach(r=>map.set(r.id,r));
      return {key:claveCatalogo, rows:[...map.values()]};
    });
  }, [registrosBase, consultaRegistros, appliedFilters, claveCatalogo]);
  const registrosOpciones = catalogoOpciones.key === claveCatalogo ? catalogoOpciones.rows : registrosBase;

  const opcionesBase = useMemo(() => filtrarRegistrosGraficos(registrosOpciones, { equipo: draftFilters.equipo, consultor: draftFilters.consultor }), [registrosOpciones, draftFilters.equipo, draftFilters.consultor]);

  const consultoresUnicos = useMemo(() => {
    const set = new Set(filtrarRegistrosGraficos(registrosOpciones, {equipo: draftFilters.equipo}).map(r => r.consultor));
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [registrosOpciones, draftFilters.equipo]);

  const tareasUnicos = useMemo(() => {
    const set = new Set((opcionesBase ?? []).map(r => r.tipoTarea));
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [opcionesBase]);

  const clientesUnicos = useMemo(() => {
    const set = new Set((opcionesBase ?? []).map(r => r.cliente));
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [opcionesBase]);

  const modulosUnicos = useMemo(() => {
    const set = new Set((opcionesBase ?? []).map(r => r.modulo));
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [opcionesBase]);

  const equiposUnicos = useMemo(() => {
    const set = new Set((registrosOpciones ?? []).map(r => equipoOf(r)));
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [registrosOpciones]);

  const nroClienteUnicos = useMemo(() => {
    const set = new Set((opcionesBase ?? []).map(r => r.nroCasoCliente));
    return Array.from(set)
      .filter(v => (v !== null && v !== undefined && String(v).trim() !== '' && String(v).trim() !== '0'))
      .map(v => String(v))
      .sort((a, b) => a.localeCompare(b));
  }, [opcionesBase]);

  const nroEscaladoUnicos = useMemo(() => {
    const set = new Set((opcionesBase ?? []).map(r => r.nroCasoEscaladoSap));
    return Array.from(set)
      .filter(v => (v !== null && v !== undefined && String(v).trim() !== '' && String(v).trim() !== '0'))
      .map(v => String(v))
      .sort((a, b) => a.localeCompare(b));
  }, [opcionesBase]);

  const datosFiltrados = useMemo(() => {
    if (consultaRegistros !== JSON.stringify(appliedFilters)) return [];
    return filtrarRegistrosGraficos(registrosBase, appliedFilters);
  }, [registrosBase, appliedFilters, consultaRegistros]);

  const horasPorConsultor = useMemo(() => {
    const acc = new Map();
    (datosFiltrados ?? []).forEach(r => {
      const k = r.consultor || '—';
      acc.set(k, (acc.get(k) || 0) + toNum(r.tiempoInvertido));
    });
    return Array.from(acc, ([consultor, horas]) => ({
      consultor, horas: +horas.toFixed(2),
    })).sort((a, b) => b.horas - a.horas);
  }, [datosFiltrados]);

  const horasPorTarea = useMemo(() => {
    const acc = new Map();
    (datosFiltrados ?? []).forEach(r => {
      const k = r.tipoTarea || '—';
      acc.set(k, (acc.get(k) || 0) + toNum(r.tiempoInvertido));
    });
    return Array.from(acc, ([tipoTarea, horas]) => ({
      tipoTarea, horas: +horas.toFixed(2),
    })).sort((a, b) => b.horas - a.horas);
  }, [datosFiltrados]);

  const horasPorCliente = useMemo(() => {
    const acc = new Map();
    (datosFiltrados ?? []).forEach(r => {
      const k = r.cliente || '—';
      acc.set(k, (acc.get(k) || 0) + toNum(r.tiempoInvertido));
    });
    return Array.from(acc, ([cliente, horas]) => ({
      cliente, horas: +horas.toFixed(2),
    })).sort((a, b) => b.horas - a.horas);
  }, [datosFiltrados]);

  const horasPorModulo = useMemo(() => {
    const acc = new Map();
    (datosFiltrados ?? []).forEach(r => {
      const k = r.modulo || '—';
      acc.set(k, (acc.get(k) || 0) + toNum(r.tiempoInvertido));
    });
    return Array.from(acc, ([modulo, horas]) => ({
      modulo, horas: +horas.toFixed(2),
    })).sort((a, b) => b.horas - a.horas);
  }, [datosFiltrados]);

  const personasPorEquipoMap = useMemo(() => {
    if (consultaPersonas !== JSON.stringify(appliedFilters)) return new Map();
    return personasEquiposFiltradas(personasPorEquipo, datosFiltrados, appliedFilters);
  }, [personasPorEquipo, datosFiltrados, appliedFilters, consultaPersonas]);

  const personasActivasPorUsuario = useMemo(() => {
    const map = new Map();

    personasPorEquipoMap.forEach((equipoData) => {
      (equipoData?.personas || []).forEach((persona) => {
        const usuarioPersona = String(persona?.usuario || "").trim().toLowerCase();
        if (usuarioPersona) map.set(usuarioPersona, persona);
      });
    });

    return map;
  }, [personasPorEquipoMap]);

  const personasActivasPorNombre = useMemo(() => {
    const map = new Map();

    personasPorEquipoMap.forEach((equipoData) => {
      (equipoData?.personas || []).forEach((persona) => {
        const nombrePersona = normTxt(persona?.nombre);
        if (nombrePersona) map.set(nombrePersona, persona);
      });
    });

    return map;
  }, [personasPorEquipoMap]);

  // Mantener el mismo criterio de consultores activos de la gráfica de horas por equipo.
  const registrosCasosEquipo = useMemo(() => datosFiltrados.filter((r) => {
    const login = String(r?.usuario_consultor || '').trim().toLowerCase();
    const nombre = normTxt(r?.consultor);
    return Boolean((login && personasActivasPorUsuario.get(login)) ||
      (nombre && personasActivasPorNombre.get(nombre)));
  }).map(r => {
    const persona = personasActivasPorUsuario.get(String(r.usuario_consultor || "").trim().toLowerCase()) || personasActivasPorNombre.get(normTxt(r.consultor));
    return {...r, equipo: equipoOf(persona, equipoOf(r))};
  }), [datosFiltrados, personasActivasPorUsuario, personasActivasPorNombre]);

  const horasPorEquipo = useMemo(() => {
    const horasMap = new Map();

    (datosFiltrados ?? []).forEach((r) => {
      const usuarioRegistro = String(r?.usuario_consultor || "").trim().toLowerCase();
      const nombreRegistro = normTxt(r?.consultor);

      const personaActiva =
        (usuarioRegistro ? personasActivasPorUsuario.get(usuarioRegistro) : null) ||
        (nombreRegistro ? personasActivasPorNombre.get(nombreRegistro) : null);

      // Si no aparece en la lista actual de consultores activos, no participa
      // en la gráfica de equipos, aunque tenga registros históricos.
      if (!personaActiva) return;

      const equipo = equipoOf(personaActiva, equipoOf(r));
      horasMap.set(
        equipo,
        (horasMap.get(equipo) || 0) + toNum(r.tiempoInvertido)
      );
    });

    const equipos = new Set([
      ...personasPorEquipoMap.keys(),
      ...horasMap.keys(),
    ]);

    return Array.from(equipos, (equipo) => {
      const validacion = personasPorEquipoMap.get(equipo) || {};
      const horas = horasMap.get(equipo) || 0;

      return {
        equipo,
        horas: +horas.toFixed(2),
        totalPersonas: Number(validacion.totalPersonas || 0),
        registraron: Number(validacion.registraron || 0),
        noRegistraron: Number(validacion.noRegistraron || 0),
        porcentajeRegistro: Number(validacion.porcentajeRegistro || 0),
        personas: Array.isArray(validacion.personas) ? validacion.personas : [],
      };
    }).sort((a, b) => {
      const diffHoras = b.horas - a.horas;
      if (diffHoras !== 0) return diffHoras;
      return a.equipo.localeCompare(b.equipo);
    });
  }, [
    datosFiltrados,
    personasPorEquipoMap,
    personasActivasPorUsuario,
    personasActivasPorNombre,
  ]);

  const horasPorProyecto = useMemo(() => {
    const acc = new Map();
    (datosFiltrados ?? []).forEach((r) => {
      const key = projectOfficialResolved(r);
      acc.set(key, (acc.get(key) || 0) + toNum(r.tiempoInvertido));
    });

    return Array.from(acc, ([proyecto, horas]) => ({
      proyecto,
      horas: +horas.toFixed(2),
    })).sort((a, b) => b.horas - a.horas);
  }, [datosFiltrados, projectOfficialResolved]);

  const horasPorDia = useMemo(() => {
    const acc = new Map();
    (datosFiltrados ?? []).forEach(r => {
      const fecha = r.fecha || '—';
      acc.set(fecha, (acc.get(fecha) || 0) + toNum(r.tiempoInvertido));
    });

    const arr = Array.from(acc, ([fecha, horas]) => {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? Number(fecha.slice(8, 10)) : 0;
      return { fecha, day, horas: +horas.toFixed(2) };
    });

    return arr.sort((a, b) => a.day - b.day);
  }, [datosFiltrados]);

  const horasPorOcupacion = useMemo(() => {
    const acc = new Map();

    (datosFiltrados ?? []).forEach(r => {
      const ocup =
        (r.ocupacion_codigo && r.ocupacion_nombre)
          ? `${r.ocupacion_codigo} - ${r.ocupacion_nombre}`
          : (r.ocupacion_nombre || "SIN OCUPACIÓN");

      const horas = Number(r.tiempoInvertido) || 0;
      acc.set(ocup, (acc.get(ocup) || 0) + horas);
    });

    return Array.from(acc, ([ocupacion, horas]) => ({
      ocupacion,
      horas: +horas.toFixed(2),
    })).sort((a, b) => b.horas - a.horas);
  }, [datosFiltrados]);

  const pieTareasData = useMemo(() => {
    const totalHoras = horasPorTarea.reduce((s, r) => s + r.horas, 0);
    if (totalHoras <= 0) {
      return {
        chartData: [],
        otrosDetalle: [],
        totalHoras: 0,
      };
    }

    const base = horasPorTarea.map((t) => ({
      name: t.tipoTarea,
      horas: +t.horas.toFixed(2),
      value: +((t.horas / totalHoras) * 100).toFixed(2),
    }));

    const MAX_SEGMENTOS = 8;
    const ordenado = [...base].sort((a, b) => b.horas - a.horas);
    const visibles = ordenado.slice(0, MAX_SEGMENTOS);
    const resto = ordenado.slice(MAX_SEGMENTOS);

    if (resto.length > 0) {
      visibles.push({
        name: "Otros",
        horas: +resto.reduce((s, r) => s + r.horas, 0).toFixed(2),
        value: +resto.reduce((s, r) => s + r.value, 0).toFixed(2),
        isOthers: true,
      });
    }

    return {
      chartData: visibles,
      otrosDetalle: resto,
      totalHoras,
    };
  }, [horasPorTarea]);

  const pieTareas = pieTareasData.chartData;
  const otrosTareasDetalle = pieTareasData.otrosDetalle;

  const totalHorasPieTareas = useMemo(
    () => pieTareasData.totalHoras,
    [pieTareasData]
  );

  const pieOcupacion = useMemo(() => {
    const total = horasPorOcupacion.reduce((sum, r) => sum + r.horas, 0);
    if (total === 0) return [];
    return horasPorOcupacion.map(o => ({
      name: o.ocupacion,
      value: +(o.horas * 100 / total).toFixed(2),
      horas: o.horas
    }));
  }, [horasPorOcupacion]);

  const totalHorasPieOcupacion = useMemo(
    () => pieOcupacion.reduce((s, r) => s + r.horas, 0),
    [pieOcupacion]
  );

  const openDetail = (kind, value, pretty, displayValueOverride = null) => {
    if (kind === 'equipo') {
      const equipoKey = equipoOf({ equipo: value });
      const resumen = personasPorEquipoMap.get(equipoKey) || {
        equipo: equipoKey,
        totalPersonas: 0,
        registraron: 0,
        noRegistraron: 0,
        porcentajeRegistro: 0,
        personas: [],
      };

      const horasEquipo = horasPorEquipo.find(
        (row) => equipoOf(row) === equipoKey
      );

      const personas = (Array.isArray(resumen.personas) ? resumen.personas : [])
        .filter((persona) => persona?.activo !== false)
        .slice()
        .sort((a, b) => {
          if (Boolean(a?.registro) !== Boolean(b?.registro)) {
            return a?.registro ? 1 : -1;
          }
          return String(a?.nombre || '').localeCompare(String(b?.nombre || ''));
        });

      setModalMode('personasEquipo');
      setModalRows([]);
      setModalPersonasEquipo(personas);
      setModalResumenEquipo({
        ...resumen,
        equipo: equipoKey,
        horas: Number(horasEquipo?.horas || 0),
        personas,
      });
      setModalTitle(`Equipo: ${equipoKey} — Cumplimiento de registro`);
      setModalOpen(true);
      return;
    }

    let rows = [];

    if (kind === 'consultor') {
      rows = datosFiltrados.filter(r => r.consultor === value);
    }

    if (kind === 'tipoTarea') {
      rows = datosFiltrados.filter(r => r.tipoTarea === value);
    }

    if (kind === 'cliente') {
      rows = datosFiltrados.filter(r => r.cliente === value);
    }

    if (kind === 'modulo') {
      rows = datosFiltrados.filter(r => r.modulo === value);
    }

    if (kind === 'fecha') {
      rows = datosFiltrados.filter(r => r.fecha === value);
    }

    if (kind === 'mes') {
      rows = datosFiltrados.filter(
        r => String(r.fecha || '').slice(0, 7) === String(value || '')
      );
    }

    if (kind === 'ocupacion') {
      rows = datosFiltrados.filter(r => {
        const ocupacionLabel =
          (r.ocupacion_codigo && r.ocupacion_nombre)
            ? `${String(r.ocupacion_codigo).trim()} - ${String(r.ocupacion_nombre).trim()}`
            : (r.ocupacion_nombre ? String(r.ocupacion_nombre).trim() : "SIN OCUPACIÓN");

        return ocupacionLabel === value;
      });
    }

    rows = rows
      .slice()
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

    const total = rows.reduce((sum, r) => sum + toNum(r.tiempoInvertido), 0);
    const displayValue = displayValueOverride || value;

    setModalMode('registros');
    setModalPersonasEquipo([]);
    setModalResumenEquipo(null);
    setModalRows(rows);
    setModalTitle(`${pretty}: ${displayValue} — Total: ${total.toFixed(2)} h`);
    setModalOpen(true);
  };

  const closeModal = () => { setConsultorDetalle(null); setModalOpen(false); };

  // Cierra el detalle si se cambia la consulta para evitar resultados desactualizados.
  useEffect(() => { setConsultorDetalle(null); setModalOpen(false); }, [appliedFilters]);

  const registrosConsultorDetalle = useMemo(() => {
    if (!consultorDetalle) return [];
    const login = String(consultorDetalle.usuario || '').trim().toLowerCase();
    return datosFiltrados.filter((r) =>
      login && String(r.usuario_consultor || '').trim().toLowerCase() === login
    );
  }, [consultorDetalle, datosFiltrados]);

  const personasEquipoRegistraron = useMemo(() => {
    return (modalPersonasEquipo || [])
      .filter((persona) => Boolean(persona?.registro))
      .sort((a, b) => String(a?.nombre || '').localeCompare(String(b?.nombre || '')));
  }, [modalPersonasEquipo]);

  const personasEquipoNoRegistraron = useMemo(() => {
    return (modalPersonasEquipo || [])
      .filter((persona) => !persona?.registro)
      .sort((a, b) => String(a?.nombre || '').localeCompare(String(b?.nombre || '')));
  }, [modalPersonasEquipo]);

  const modalSubtotales = useMemo(() => {
    const byDay = new Map();
    (modalRows ?? []).forEach(r => {
      const f = r.fecha || '—';
      if (!byDay.has(f)) byDay.set(f, { rows: [], total: 0 });
      const bucket = byDay.get(f);
      bucket.rows.push(r);
      bucket.total += toNum(r.tiempoInvertido);
    });

    return Array.from(byDay.entries())
      .sort((a, b) => String(b[0]).localeCompare(String(a[0])))
      .map(([fecha, v]) => ({ fecha, rows: v.rows, total: +v.total.toFixed(2) }));
  }, [modalRows]);

  const metaMensual = useMemo(() => {
    if (!appliedFilters.mes) return null;
    const [y, m] = appliedFilters.mes.split('-').map(Number);
    const wd = workdaysInMonth(y, m, HOLIDAYS);
    return {
      diasHabiles: wd,
      limite: wd * 9
    };
  }, [appliedFilters.mes]);

  const filtroAnio = useMemo(() => {
    if (appliedFilters.mes && /^\d{4}-\d{2}$/.test(appliedFilters.mes)) {
      return Number(appliedFilters.mes.slice(0, 4));
    }

    if (appliedFilters.desde && /^\d{4}-\d{2}-\d{2}$/.test(appliedFilters.desde)) {
      return Number(appliedFilters.desde.slice(0, 4));
    }

    if (appliedFilters.hasta && /^\d{4}-\d{2}-\d{2}$/.test(appliedFilters.hasta)) {
      return Number(appliedFilters.hasta.slice(0, 4));
    }

    return new Date().getFullYear();
  }, [appliedFilters.mes, appliedFilters.desde, appliedFilters.hasta]);

  const filtroOcupacionIds = useMemo(() => {
    const labelToId = new Map();

    (ocupacionesCatalogoRaw || []).forEach((o) => {
      const codigo = String(o?.codigo ?? "").trim();
      const nombre = String(o?.nombre ?? "").trim();
      const label = [codigo, nombre].filter(Boolean).join(" - ");
      const id = Number(o?.id);

      if (label && Number.isFinite(id) && id > 0) {
        labelToId.set(label, id);
      }
    });

    return (Array.isArray(appliedFilters.ocupacion) ? appliedFilters.ocupacion : [])
      .map((label) => labelToId.get(label))
      .filter((id) => Number.isFinite(id) && id > 0);
  }, [appliedFilters.ocupacion, ocupacionesCatalogoRaw]);

  const dashboardCostosState = useMemo(() => {
    return {
      filtroEquipo: appliedFilters.equipo,
      filtroCliente: appliedFilters.cliente,
      filtroConsultor: appliedFilters.consultor,
      filtroModulo: appliedFilters.modulo,
      filtroMes: appliedFilters.mes,
      filtroAnio,
      filtroDesde: appliedFilters.desde,
      filtroHasta: appliedFilters.hasta,
      filtroOcupacionIds,
      filtroOcupacionLabels: appliedFilters.ocupacion,
      rol: rolUpper,
      modoDashboard: appliedFilters.mes ? "mes" : "rango",
    };
  }, [appliedFilters, filtroAnio, filtroOcupacionIds, rolUpper]);

  const consultoresUnicosTeam = useMemo(() => {
    const set = new Set(
      (registrosBase ?? [])
        .filter(r => !equipoUser || equipoOf(r) === equipoUser)
        .map(r => r.consultor)
    );
    return Array.from(set).filter(Boolean).sort((a,b) => a.localeCompare(b));
  }, [registrosBase, equipoUser]);

  const consultoresParaFiltro =
    scope === 'ALL' ? consultoresUnicos :
    scope === 'TEAM' ? consultoresUnicosTeam :
    (nombreUser ? [nombreUser] : []);

  return (
    <div className="pgx-scope">
      <div className="pgx-container">
        {error && (
          <div className="pgx-error">
            Error al cargar datos: {error}
          </div>
        )}

        <div className="pgx-filtros pgx-sticky">
          <MultiFiltro
            titulo="CONSULTORES"
            opciones={consultoresParaFiltro}
            seleccion={draftFilters.consultor}
            onChange={(scope === 'ALL' || scope === 'TEAM')
              ? (vals) => updateDraftFilter('consultor', vals)
              : () => {}
            }
            disabled={scope === 'SELF'}
            placeholder={
              scope === 'ALL' ? 'Todos los consultores' :
              scope === 'TEAM' ? 'Consultores del equipo' :
              (nombreUser || 'Tu usuario')
            }
          />

          <MultiFiltro
            titulo="TAREAS"
            opciones={tareasUnicos}
            seleccion={draftFilters.tarea}
            onChange={(vals) => updateDraftFilter('tarea', vals)}
            placeholder="Todas las tareas"
          />

          <MultiFiltro
            titulo="MÓDULOS"
            opciones={modulosUnicos}
            seleccion={draftFilters.modulo}
            onChange={(vals) => updateDraftFilter('modulo', vals)}
            placeholder="Todos los módulos"
          />

          <MultiFiltro
            titulo="CLIENTES"
            opciones={clientesUnicos}
            seleccion={draftFilters.cliente}
            onChange={(vals) => updateDraftFilter('cliente', vals)}
            placeholder="Todos los clientes"
          />

          <MultiFiltro
            titulo="OCUPACIONES"
            opciones={ocupacionesCatalogo}
            seleccion={draftFilters.ocupacion}
            onChange={(vals) => updateDraftFilter('ocupacion', vals)}
            placeholder="Todas las ocupaciones"
          />

          <MultiFiltro
            titulo="Nro. CASO CLIENTE"
            opciones={nroClienteUnicos}
            seleccion={draftFilters.nroCliente}
            onChange={(vals) => updateDraftFilter('nroCliente', vals)}
            placeholder="Nro. Caso Cliente (todos)"
          />

          <MultiFiltro
            titulo="Nro. ESCALADO SAP"
            opciones={nroEscaladoUnicos}
            seleccion={draftFilters.nroEscalado}
            onChange={(vals) => updateDraftFilter('nroEscalado', vals)}
            placeholder="Nro. Escalado SAP (todos)"
          />

          <MultiFiltro
            titulo="EQUIPOS"
            opciones={scope === 'ALL' ? equiposUnicos : (equipoUser ? [equipoUser] : [])}
            seleccion={draftFilters.equipo}
            onChange={scope === 'ALL'
              ? (vals) => updateDraftFilter('equipo', vals)
              : () => {}
            }
            disabled={scope !== 'ALL'}
            placeholder={scope === 'ALL' ? 'Todos los equipos' : 'Tu equipo'}
          />

          <div className="pgx-field">
            <span className="pgx-mf-label">MES</span>
            <input
              className="pgx-input-month"
              type="month"
              value={draftFilters.mes}
              onChange={(e) => {
                setDraftFilters(prev => ({
                  ...prev,
                  mes: e.target.value,
                  desde: "",
                  hasta: "",
                }));
              }}
            />
          </div>

          <div className="pgx-range-days">
            <span className="pgx-mf-label">RANGO DE DÍAS</span>
            <div className="pgx-range-days-row">
              <input
                className="pgx-input-date"
                type="date"
                value={draftFilters.desde}
                onChange={(e) => {
                  setDraftFilters(prev => ({
                    ...prev,
                    desde: e.target.value,
                    mes: "",
                  }));
                }}
              />
              <span className="pgx-range-sep">a</span>
              <input
                className="pgx-input-date"
                type="date"
                value={draftFilters.hasta}
                onChange={(e) => {
                  setDraftFilters(prev => ({
                    ...prev,
                    hasta: e.target.value,
                    mes: "",
                  }));
                }}
              />
            </div>
          </div>

          <button
            type="button"
            className="pgx-btn"
            disabled={loading}
            onClick={() => setDraftFilters(prev => ({
              ...prev, mes: "", ...rangoUltimos12Meses(),
            }))}
            title="Incluye el mes actual hasta hoy y los once meses anteriores"
          >
            Últimos 12 meses
          </button>

          <button
            type="button"
            className="pgx-btn"
            onClick={handleApplyFilters}
            disabled={!hasPendingChanges || loading}
          >
            {loading ? 'Aplicando...' : 'Aplicar filtros'}
          </button>

          <button
            type="button"
            className="pgx-btn pgx-btn-outline"
            onClick={handleClearDraftFilters}
          >
            Limpiar
          </button>

          <button
            type="button"
            className="pgx-btn pgx-btn-outline"
            onClick={handleClearDraftRange}
          >
            Limpiar rango
          </button>
        </div>

        <div className={hasPendingChanges ? 'pgx-filter-status is-pending' : 'pgx-filter-status'} role="status">
          {hasPendingChanges ? 'Tienes cambios pendientes. Pulsa Aplicar filtros para actualizar todas las gráficas.' :
            `Filtros aplicados · Equipo: ${appliedFilters.equipo.join(', ') || 'Todos'} · Consultor: ${appliedFilters.consultor.join(', ') || 'Todos'}`}
        </div>

        {loading && (
          <div className="pgx-loading">
            Cargando información...
          </div>
        )}

        <div className="pgx-grid pgx-grid-stack" aria-busy={loading}>
          <PieOcupacionChart
            data={pieOcupacion}
            totalHoras={totalHorasPieOcupacion}
            filtroMes={appliedFilters.mes}
            filtroEquipo={appliedFilters.equipo}
          />

          <PieTareasChart
            data={pieTareas}
            otrosDetalle={otrosTareasDetalle}
            totalHoras={totalHorasPieTareas}
            filtroMes={appliedFilters.mes}
            filtroEquipo={appliedFilters.equipo}
          />

          <GraficoDeMes
            filtroConsultor={appliedFilters.consultor}
            data={datosFiltrados}
            filtroMes={appliedFilters.mes}
            desde={appliedFilters.desde}
            hasta={appliedFilters.hasta}
            filtroEquipo={appliedFilters.equipo}
            onOpenDetail={openDetail}
          />

          <div className="pgx-chart-mono">
            <HorasPorOcupacionChart
              data={horasPorOcupacion}
              isAdmin={isAdmin}
              onOpenDetail={openDetail}
            />
          </div>

          <div className="pgx-chart-mono">
            <HorasPorTareaChart
              data={horasPorTarea}
              isAdmin={isAdmin}
              onOpenDetail={openDetail}
            />
          </div>

          <div className="pgx-chart-mono">
            <HorasPorClienteChart
              data={horasPorCliente}
              isAdmin={isAdmin}
              filtroMes={appliedFilters.mes}
              filtroEquipo={appliedFilters.equipo}
              onOpenDetail={openDetail}
            />
          </div>

          <div className="pgx-chart-mono">
            <HorasPorModuloChart
              data={horasPorModulo}
              isAdmin={isAdmin}
              filtroMes={appliedFilters.mes}
              filtroEquipo={appliedFilters.equipo}
              onOpenDetail={openDetail}
            />
          </div>

          <div className="pgx-chart-mono">
            <HorasPorEquipoChart
              data={horasPorEquipo}
              registros={registrosCasosEquipo}
              filtroMes={appliedFilters.mes}
              desde={appliedFilters.desde}
              hasta={appliedFilters.hasta}
              filtroEquipo={appliedFilters.equipo}
              onOpenDetail={openDetail}
            />
          </div>

          <CasosConsultorEstadoChart filtros={appliedFilters} rol={rolUpper} usuario={usuario} equipo={equipoUser} />

          <CasosPorEquipoChart
            data={registrosCasosEquipo}
            periodo={appliedFilters.mes || `${appliedFilters.desde} al ${appliedFilters.hasta}`}
          />

          <div className="pgx-chart-mono">
            <HorasPorConsultorChart
              data={horasPorConsultor}
              isAdmin={isAdmin}
              filtroMes={appliedFilters.mes}
              filtroEquipo={appliedFilters.equipo}
              metaMensual={metaMensual}
              onOpenDetail={openDetail}
            />
          </div>

          <div className="pgx-chart-mono">
            <HorasPorDiaChart
              data={horasPorDia}
              filtroMes={appliedFilters.mes}
              filtroEquipo={appliedFilters.equipo}
              onOpenDetail={openDetail}
            />
          </div>

          <div className="pgx-chart-mono">
            <HorasPorProyectoChart
              data={horasPorProyecto}
              isAdmin={isAdmin}
              filtroMes={appliedFilters.mes}
              filtroEquipo={appliedFilters.equipo}
            />
          </div>
        </div>

        <Modal
          isOpen={modalOpen && !consultorDetalle}
          onRequestClose={closeModal}
          className="pgx-modal-content"
          overlayClassName="pgx-modal-overlay"
          bodyOpenClassName="pgx-modal-body-open"
          htmlOpenClassName="pgx-modal-html-open"
          contentLabel="Detalle de barra"
          shouldCloseOnOverlayClick
          shouldCloseOnEsc
        >
          <div className="pgx-modal-header pgx-modal-header-gradient">
            <h3 className="pgx-modal-title">{modalTitle || 'Detalle'}</h3>
            <button className="pgx-close-button" onClick={closeModal} aria-label="Cerrar">✖</button>
          </div>

          <div className="pgx-modal-body pgx-modal-body-scroll">
            {modalMode === 'personasEquipo' ? (
              <div className="pgx-team-people-detail">
                <div className="pgx-team-people-summary">
                  <div className="pgx-team-people-metric">
                    <span>Personas activas</span>
                    <strong>{Number(modalResumenEquipo?.totalPersonas || modalPersonasEquipo.length || 0)}</strong>
                  </div>

                  <div className="pgx-team-people-metric is-success">
                    <span>Registraron</span>
                    <strong>{personasEquipoRegistraron.length}</strong>
                  </div>

                  <div className="pgx-team-people-metric is-danger">
                    <span>No registraron</span>
                    <strong>{personasEquipoNoRegistraron.length}</strong>
                  </div>

                  <div className="pgx-team-people-metric is-hours">
                    <span>Horas mostradas en gráfica</span>
                    <strong>{toNum(modalResumenEquipo?.horas).toFixed(2)} h</strong>
                  </div>
                </div>

                <section className="pgx-team-people-section is-danger">
                  <div className="pgx-team-people-section__head">
                    <div>
                      <h4>No registraron</h4>
                      <p>Consultores activos sin registros que cumplan los filtros aplicados.</p>
                    </div>
                    <span>{personasEquipoNoRegistraron.length}</span>
                  </div>

                  {personasEquipoNoRegistraron.length === 0 ? (
                    <div className="pgx-team-people-empty is-success">
                      Todas las personas activas del equipo registraron información.
                    </div>
                  ) : (
                    <div className="pgx-table-responsive">
                      <table className="pgx-detail-table pgx-team-people-table">
                        <thead>
                          <tr>
                            <th>Consultor</th>
                            <th>Usuario</th>
                            <th>Estado</th>
                            <th className="pgx-num">Registros</th>
                            <th className="pgx-num">Horas período</th>
                          </tr>
                        </thead>
                        <tbody>
                          {personasEquipoNoRegistraron.map((persona) => (
                            <tr key={`no-${persona.id || persona.usuario}`}>
                              <td><button type="button" className="pgx-consultor-link" onClick={() => setConsultorDetalle(persona)} aria-label={`Ver ocupaciones y casos de ${persona.nombre}`}><span>{persona.nombre}</span><small>Ver ocupaciones y casos →</small></button></td>
                              <td className="pgx-truncate" title={persona.usuario}>{persona.usuario || '—'}</td>
                              <td><span className="pgx-team-status is-danger">No registró</span></td>
                              <td className="pgx-num">{Number(persona.totalRegistros || 0)}</td>
                              <td className="pgx-num">{toNum(persona.horasRegistradas).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="pgx-team-people-section is-success">
                  <div className="pgx-team-people-section__head">
                    <div>
                      <h4>Registraron</h4>
                      <p>Consultores activos con registros que cumplen todos los filtros aplicados.</p>
                    </div>
                    <span>{personasEquipoRegistraron.length}</span>
                  </div>

                  {personasEquipoRegistraron.length === 0 ? (
                    <div className="pgx-team-people-empty">
                      Ninguna persona activa del equipo registró información.
                    </div>
                  ) : (
                    <div className="pgx-table-responsive">
                      <table className="pgx-detail-table pgx-team-people-table">
                        <thead>
                          <tr>
                            <th>Consultor</th>
                            <th>Usuario</th>
                            <th>Estado</th>
                            <th className="pgx-num">Registros</th>
                            <th className="pgx-num">Horas período</th>
                          </tr>
                        </thead>
                        <tbody>
                          {personasEquipoRegistraron.map((persona) => (
                            <tr key={`si-${persona.id || persona.usuario}`}>
                              <td><button type="button" className="pgx-consultor-link" onClick={() => setConsultorDetalle(persona)} aria-label={`Ver ocupaciones y casos de ${persona.nombre}`}><span>{persona.nombre}</span><small>Ver ocupaciones y casos →</small></button></td>
                              <td className="pgx-truncate" title={persona.usuario}>{persona.usuario || '—'}</td>
                              <td><span className="pgx-team-status is-success">Registró</span></td>
                              <td className="pgx-num">{Number(persona.totalRegistros || 0)}</td>
                              <td className="pgx-num">{toNum(persona.horasRegistradas).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            ) : modalSubtotales.length === 0 ? (
              <div className="pgx-empty">Sin registros para mostrar.</div>
            ) : (
              modalSubtotales.map((bucket) => (
                <details key={bucket.fecha} className="pgx-day-accordion" open>
                  <summary className="pgx-day-accordion-summary">
                    <div className="pgx-day-accordion-title">
                      <span className="pgx-badge-date">{bucket.fecha}</span>
                    </div>
                    <div className="pgx-day-accordion-meta">
                      <span className="pgx-chip">{bucket.rows.length} reg.</span>
                      <span className="pgx-chip pgx-chip-accent">
                        <b>Subtotal:</b> {bucket.total.toFixed(2)} h
                      </span>
                    </div>
                  </summary>

                  <div className="pgx-table-responsive">
                    <table className="pgx-detail-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Consultor</th>
                          <th>Cliente</th>
                          <th>Tarea</th>
                          <th>Módulo</th>
                          <th>Equipo</th>
                          <th>Inicio</th>
                          <th>Fin</th>
                          <th className="pgx-num">Horas</th>
                          <th>Nro. Caso Cliente</th>
                          <th>Horas adicionales</th>
                          <th>Descripción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bucket.rows.map((r, i) => (
                          <tr key={i}>
                            <td className="pgx-num">{r.id ?? r.registro_id ?? r.id_registro ?? r.ID ?? '—'}</td>
                            <td className="pgx-truncate" title={r.consultor}>{r.consultor}</td>
                            <td className="pgx-truncate" title={r.cliente}>{r.cliente}</td>
                            <td className="pgx-truncate" title={r.tipoTarea}>{r.tipoTarea}</td>
                            <td className="pgx-truncate" title={r.modulo}>{r.modulo}</td>
                            <td className="pgx-truncate" title={equipoOf(r)}>{equipoOf(r)}</td>
                            <td>{r.horaInicio}</td>
                            <td>{r.horaFin}</td>
                            <td className="pgx-num">{toNum(r.tiempoInvertido).toFixed(2)}</td>
                            <td className="pgx-truncate" title={r.nroCasoCliente || ''}>{r.nroCasoCliente}</td>
                            <td className="pgx-truncate" title={r.horasAdicionales || 'N/D'}>{r.horasAdicionales ?? 'N/D'}</td>
                            <td className="pgx-truncate" title={r.descripcion || ''}>{r.descripcion}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              ))
            )}
          </div>

          {modalMode === 'personasEquipo' ? (
            <div className="pgx-modal-footer-total">
              <span className="pgx-chip pgx-chip-ghost">
                Consultores activos · filtros aplicados
              </span>
              <span className="pgx-spacer" />
              <strong>
                Cobertura:&nbsp;
                {Number(modalResumenEquipo?.porcentajeRegistro || 0).toFixed(2)}%
              </strong>
            </div>
          ) : (
            <div className="pgx-modal-footer-total">
              <span className="pgx-chip pgx-chip-ghost">Filas: {modalRows.length}</span>
              <span className="pgx-spacer" />
              <strong>
                Total general:&nbsp;
                {modalRows.reduce((s,r)=>s+toNum(r.tiempoInvertido),0).toFixed(2)} h
              </strong>
            </div>
          )}
        </Modal>
        {modalOpen && consultorDetalle && (
          <ConsultorOcupacionesModal
            key={consultorDetalle.usuario || consultorDetalle.id}
            persona={consultorDetalle}
            rows={registrosConsultorDetalle}
            periodo={appliedFilters.mes || `${appliedFilters.desde} al ${appliedFilters.hasta}`}
            onClose={() => setConsultorDetalle(null)}
          />
        )}
      </div>
    </div>
  );
}
