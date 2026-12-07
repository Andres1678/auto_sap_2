import React, { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import Select from "react-select";
import { jfetch } from "./lib/api";
import "./DashboardClientesCoeSap.css";

function getDefaultFilters() {
  const hoy = new Date();
  const anioActual = String(hoy.getFullYear());
  const mesActual = String(hoy.getMonth() + 1);

  return {
    q: "",

    // El dashboard carga por defecto el mes actual para no consultar toda la base.
    modoPeriodo: "mes",
    anio: anioActual,
    mes: mesActual,
    anioDesde: anioActual,
    mesDesde: mesActual,
    anioHasta: anioActual,
    mesHasta: mesActual,
    fechaDesde: "",
    fechaHasta: "",

    sociedad: [],
    clienteAsociadoNombre: [],
    validarCliente: [],
    estadoConsolidado: [],
    estadoPrincipal: [],
    subestado: [],
    validarEstadoControl: [],
    modulo: [],
    tipoSolicitud: [],
    responsableEstado: [],
    controlHoras: [],
    liderClaro: [],
    asignadoA: [],
  };
}

function getDefaultGraphFilters() {
  const hoy = new Date();
  const anio = String(hoy.getFullYear());
  const mes = String(hoy.getMonth() + 1);

  return {
    graficasAnioDesde: anio,
    graficasMesDesde: mes,
    graficasAnioHasta: anio,
    graficasMesHasta: mes,
    graficasSociedad: [],
    graficasEstado: [],
    graficasEstadoEstimacion: [],
  };
}

const FILTER_PARAM_MAP = {
  modoPeriodo: "modo_periodo",
  anioDesde: "anio_desde",
  mesDesde: "mes_desde",
  anioHasta: "anio_hasta",
  mesHasta: "mes_hasta",
  fechaDesde: "fecha_desde",
  fechaHasta: "fecha_hasta",
  recibidosAnio: "recibidos_anio",
  recibidosMes: "recibidos_mes",
  estimacionAnio: "estimacion_anio",
  estimacionMes: "estimacion_mes",
  estimacionEstado: "estimacion_estado",
  graficasAnioDesde: "graficas_anio_desde",
  graficasMesDesde: "graficas_mes_desde",
  graficasAnioHasta: "graficas_anio_hasta",
  graficasMesHasta: "graficas_mes_hasta",
  graficasSociedad: "graficas_sociedad",
  graficasEstado: "graficas_estado",
  graficasEstadoEstimacion: "graficas_estado_estimacion",
  aplicarFiltrosBacklog: "aplicar_filtros_backlog",
};

const PIE_COLORS = [
  "#7f63a8",
  "#c94f4f",
  "#5a8cc9",
  "#9abc56",
  "#f2b84b",
  "#4aa889",
  "#b85ca5",
  "#60758f",
];

function readStoredUser() {
  try {
    const raw =
      localStorage.getItem("userData") ||
      localStorage.getItem("user") ||
      sessionStorage.getItem("userData") ||
      sessionStorage.getItem("user") ||
      "{}";

    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function normalizePermisos(user) {
  const raw = user?.permisos || user?.user?.permisos || [];

  if (!Array.isArray(raw)) return [];

  return raw
    .map((p) => (typeof p === "string" ? p : p?.codigo || p?.code || p?.nombre))
    .filter(Boolean)
    .map((p) => String(p).trim().toUpperCase());
}

function cleanText(value) {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function numberText(value, decimals = 0) {
  const n = Number(value || 0);
  if (Number.isNaN(n)) return "0";

  return n.toLocaleString("es-CO", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function moneyText(value) {
  const n = Number(value || 0);
  if (Number.isNaN(n)) return "$0";

  return n.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function dateText(value) {
  if (!value) return "—";
  const raw = String(value).slice(0, 10);
  const parts = raw.split("-");
  if (parts.length !== 3) return cleanText(value);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getFilenameFromDisposition(disposition, fallback) {
  const header = disposition || "";
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) return decodeURIComponent(utf8Match[1]);

  const normalMatch = header.match(/filename="?([^";]+)"?/i);
  if (normalMatch?.[1]) return normalMatch[1];

  return fallback;
}

async function downloadExcelFile(url, headers, fallbackName) {
  const res = await jfetch(url, {
    method: "GET",
    headers,
  });

  if (!res.ok) {
    let data = {};
    try {
      data = await res.json();
    } catch {}

    throw new Error(data?.error || data?.mensaje || `HTTP ${res.status}`);
  }

  const blob = await res.blob();
  const filename = getFilenameFromDisposition(
    res.headers.get("Content-Disposition"),
    fallbackName
  );

  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}

function buildQuery(filters) {
  const qs = new URLSearchParams();

  Object.entries(filters || {}).forEach(([key, value]) => {
    const paramKey = FILTER_PARAM_MAP[key] || key;

    if (Array.isArray(value)) {
      value.forEach((item) => {
        const s = String(item ?? "").trim();
        if (s) qs.append(paramKey, s);
      });
      return;
    }

    const s = String(value ?? "").trim();
    if (!s) return;

    qs.set(paramKey, s);
  });

  return qs.toString();
}

function cloneFilters(filters) {
  const source = filters || getDefaultFilters();
  return Object.fromEntries(
    Object.entries(source).map(([key, value]) => [
      key,
      Array.isArray(value) ? [...value] : value,
    ])
  );
}

function valuesAreEqual(left, right) {
  if (Array.isArray(left) || Array.isArray(right)) {
    const a = Array.isArray(left) ? left.map(String).sort() : [];
    const b = Array.isArray(right) ? right.map(String).sort() : [];
    return a.length === b.length && a.every((item, index) => item === b[index]);
  }

  return String(left ?? "") === String(right ?? "");
}

function countChangedFilterGroups(filters, defaults) {
  const source = filters || {};
  const base = defaults || {};
  const periodKeys = new Set([
    "modoPeriodo",
    "anio",
    "mes",
    "anioDesde",
    "mesDesde",
    "anioHasta",
    "mesHasta",
    "fechaDesde",
    "fechaHasta",
    "graficasAnioDesde",
    "graficasMesDesde",
    "graficasAnioHasta",
    "graficasMesHasta",
  ]);

  let count = 0;
  let periodChanged = false;

  Object.keys(base).forEach((key) => {
    if (valuesAreEqual(source[key], base[key])) return;
    if (periodKeys.has(key)) {
      periodChanged = true;
      return;
    }
    count += 1;
  });

  return count + (periodChanged ? 1 : 0);
}

function formatUpdateTime(date) {
  if (!(date instanceof Date)) return "";

  return date.toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function uniqueValues(values) {
  const list = Array.isArray(values) ? values : [];
  return [...new Set(list.map((item) => {
    if (item && typeof item === "object") return String(item.value ?? item.label ?? "").trim();
    return String(item ?? "").trim();
  }).filter(Boolean))];
}

function buildYearOptions(opciones) {
  const currentYear = String(new Date().getFullYear());
  const years = uniqueValues(opciones?.anio);
  if (!years.includes(currentYear)) years.unshift(currentYear);

  return years
    .map((value) => Number(value))
    .filter((value) => !Number.isNaN(value))
    .sort((a, b) => b - a)
    .map((value) => ({ value: String(value), label: String(value) }));
}

function buildMonthOptions(opciones) {
  const backendItems = optionItems(opciones?.mes);
  const backendLabels = new Map(
    backendItems.map((item) => [String(item.value), String(item.label)])
  );

  const monthNames = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];

  return monthNames.map((label, index) => {
    const value = String(index + 1);
    return {
      value,
      label: backendLabels.get(value) || label,
    };
  });
}

function optionItems(values) {
  if (!Array.isArray(values)) return [];

  return values
    .map((item) => {
      if (item && typeof item === "object") {
        return {
          value: item.value ?? item.label ?? "",
          label: item.label ?? item.value ?? "",
        };
      }

      return {
        value: item,
        label: item,
      };
    })
    .filter((item) => String(item.value ?? "").trim() !== "");
}

function MultiSelect({ label, value, options, onChange, disabled = false }) {
  const items = optionItems(options);
  const selectedValues = Array.isArray(value) ? value : value ? [value] : [];
  const selectedMap = new Set(selectedValues.map((item) => String(item)));
  const selectedOptions = items.filter((item) => selectedMap.has(String(item.value)));

  return (
    <label className="coedash-filter coedash-filter-select">
      <span>{label}</span>
      <Select
        className="coedash-rselect"
        classNamePrefix="coedash-rselect"
        isMulti
        isClearable
        isDisabled={disabled}
        closeMenuOnSelect={false}
        hideSelectedOptions={false}
        options={items}
        value={selectedOptions}
        placeholder="Todos"
        noOptionsMessage={() => "Sin opciones"}
        onChange={(selected) => {
          const values = Array.isArray(selected) ? selected.map((item) => item.value) : [];
          onChange(values);
        }}
      />
    </label>
  );
}

function PeriodFilters({ filters, opciones, updateFilter, disabled }) {
  const yearOptions = buildYearOptions(opciones);
  const monthOptions = buildMonthOptions(opciones);
  const modo = filters.modoPeriodo || "mes";

  return (
    <div className="coedash-period-box">
      <div className="coedash-period-heading">
        <span className="coedash-period-icon" aria-hidden="true">◷</span>
        <div>
          <strong>Periodo global</strong>
          <small>Selecciona el rango que deseas analizar.</small>
        </div>
      </div>

      <label className="coedash-filter">
        <span>Periodo de consulta</span>
        <select
          value={modo}
          disabled={disabled}
          onChange={(e) => updateFilter("modoPeriodo", e.target.value)}
        >
          <option value="mes">Mes específico</option>
          <option value="rango_meses">Rango de meses</option>
          <option value="rango_dias">Rango de días</option>
        </select>
      </label>

      {modo === "mes" && (
        <>
          <label className="coedash-filter">
            <span>Año</span>
            <select
              value={filters.anio}
              disabled={disabled}
              onChange={(e) => updateFilter("anio", e.target.value)}
            >
              {yearOptions.map((item) => (
                <option key={`anio-${item.value}`} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="coedash-filter">
            <span>Mes</span>
            <select
              value={filters.mes}
              disabled={disabled}
              onChange={(e) => updateFilter("mes", e.target.value)}
            >
              {monthOptions.map((item) => (
                <option key={`mes-${item.value}`} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
        </>
      )}

      {modo === "rango_meses" && (
        <>
          <label className="coedash-filter">
            <span>Año desde</span>
            <select value={filters.anioDesde} disabled={disabled} onChange={(e) => updateFilter("anioDesde", e.target.value)}>
              {yearOptions.map((item) => (
                <option key={`anio-desde-${item.value}`} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="coedash-filter">
            <span>Mes desde</span>
            <select value={filters.mesDesde} disabled={disabled} onChange={(e) => updateFilter("mesDesde", e.target.value)}>
              {monthOptions.map((item) => (
                <option key={`mes-desde-${item.value}`} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="coedash-filter">
            <span>Año hasta</span>
            <select value={filters.anioHasta} disabled={disabled} onChange={(e) => updateFilter("anioHasta", e.target.value)}>
              {yearOptions.map((item) => (
                <option key={`anio-hasta-${item.value}`} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="coedash-filter">
            <span>Mes hasta</span>
            <select value={filters.mesHasta} disabled={disabled} onChange={(e) => updateFilter("mesHasta", e.target.value)}>
              {monthOptions.map((item) => (
                <option key={`mes-hasta-${item.value}`} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
        </>
      )}

      {modo === "rango_dias" && (
        <>
          <label className="coedash-filter">
            <span>Fecha desde</span>
            <input
              type="date"
              value={filters.fechaDesde}
              disabled={disabled}
              onChange={(e) => updateFilter("fechaDesde", e.target.value)}
            />
          </label>

          <label className="coedash-filter">
            <span>Fecha hasta</span>
            <input
              type="date"
              value={filters.fechaHasta}
              disabled={disabled}
              onChange={(e) => updateFilter("fechaHasta", e.target.value)}
            />
          </label>
        </>
      )}
    </div>
  );
}

function periodoMensualText(periodo) {
  if (!periodo) return "Mes propio";

  if (periodo.desde && periodo.hasta) {
    const desde = `${cleanText(periodo.desde.mesNombre)} ${cleanText(periodo.desde.anio)}`;
    const hasta = `${cleanText(periodo.hasta.mesNombre)} ${cleanText(periodo.hasta.anio)}`;
    return desde === hasta ? desde : `${desde} – ${hasta}`;
  }

  const mes = cleanText(periodo.mesNombre);
  const anio = cleanText(periodo.anio);

  if (mes === "—" || anio === "—") return "Mes propio";
  return `${mes} ${anio}`;
}

function GraphMonthFilter({ title, description, anioKey, mesKey, filters, opciones, updateFilter, disabled, children }) {
  const yearOptions = buildYearOptions(opciones);
  const monthOptions = buildMonthOptions(opciones);

  return (
    <div className="coedash-graph-filter-card">
      <div className="coedash-graph-filter-head">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>

      <div className="coedash-graph-filter-fields">
        <label className="coedash-filter">
          <span>Año</span>
          <select
            value={filters[anioKey]}
            disabled={disabled}
            onChange={(e) => updateFilter(anioKey, e.target.value)}
          >
            {yearOptions.map((item) => (
              <option key={`${anioKey}-${item.value}`} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>

        <label className="coedash-filter">
          <span>Mes</span>
          <select
            value={filters[mesKey]}
            disabled={disabled}
            onChange={(e) => updateFilter(mesKey, e.target.value)}
          >
            {monthOptions.map((item) => (
              <option key={`${mesKey}-${item.value}`} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>

        {children}
      </div>
    </div>
  );
}


function MetricCard({ title, value, sub, tone = "default", icon = "•" }) {
  return (
    <article className={`coedash-metric ${tone}`}>
      <div className="coedash-metric-top">
        <span>{title}</span>
        <i aria-hidden="true">{icon}</i>
      </div>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </article>
  );
}

function BarList({ title, rows, labelKey, valueKey = "cantidad", emptyText = "Sin datos" }) {
  const max = useMemo(() => {
    const nums = (rows || []).map((r) => Number(r?.[valueKey] || 0));
    return Math.max(...nums, 0);
  }, [rows, valueKey]);

  return (
    <section className="coedash-panel">
      <div className="coedash-panel-head">
        <h2>{title}</h2>
      </div>

      <div className="coedash-bar-list">
        {!rows?.length ? (
          <div className="coedash-empty small">{emptyText}</div>
        ) : (
          rows.map((row, index) => {
            const value = Number(row?.[valueKey] || 0);
            const pct = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0;

            return (
              <div key={`${title}-${index}-${row?.[labelKey]}`} className="coedash-bar-row">
                <div className="coedash-bar-info">
                  <span>{cleanText(row?.[labelKey])}</span>
                  <strong>{numberText(value)}</strong>
                </div>
                <div className="coedash-bar-track">
                  <span style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

function PieSvg({
  rows,
  labelKey,
  valueKey = "cantidad",
  onSelect,
  selectedLabel = "",
}) {
  const total = (rows || []).reduce(
    (acc, row) => acc + Number(row?.[valueKey] || 0),
    0
  );
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  if (!total) {
    return (
      <div className="coedash-pie-empty">
        <span>Sin datos</span>
      </div>
    );
  }

  const handleKeyDown = (event, row) => {
    if (!onSelect) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(row);
    }
  };

  return (
    <div className="coedash-pie-layout">
      <svg viewBox="0 0 120 120" className="coedash-pie-svg" aria-label="Gráfico circular">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#eef2f7" strokeWidth="24" />
        {(rows || []).map((row, index) => {
          const value = Number(row?.[valueKey] || 0);
          const dash = (value / total) * circumference;
          const color = PIE_COLORS[index % PIE_COLORS.length];
          const label = cleanText(row?.[labelKey]);
          const active = String(selectedLabel || "") === String(row?.[labelKey] || "");
          const segment = (
            <circle
              key={`${labelKey}-${index}`}
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth="24"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 60 60)"
              strokeLinecap="butt"
              className={`${onSelect ? "coedash-pie-segment-clickable" : ""}${active ? " active" : ""}`}
              role={onSelect ? "button" : undefined}
              tabIndex={onSelect ? 0 : undefined}
              aria-label={onSelect ? `Ver casos de ${label}` : undefined}
              onClick={onSelect ? () => onSelect(row) : undefined}
              onKeyDown={onSelect ? (event) => handleKeyDown(event, row) : undefined}
            />
          );
          offset += dash;
          return segment;
        })}
        <text x="60" y="56" textAnchor="middle" className="coedash-pie-total">{numberText(total)}</text>
        <text x="60" y="72" textAnchor="middle" className="coedash-pie-label">casos</text>
      </svg>

      <div className="coedash-pie-legend">
        {(rows || []).map((row, index) => {
          const value = Number(row?.[valueKey] || 0);
          const pct = total ? Math.round((value / total) * 100) : 0;
          const label = cleanText(row?.[labelKey]);
          const active = String(selectedLabel || "") === String(row?.[labelKey] || "");

          if (!onSelect) {
            return (
              <div key={`legend-${labelKey}-${index}`}>
                <i style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
                <span>{label}</span>
                <strong>{numberText(value)} · {pct}%</strong>
              </div>
            );
          }

          return (
            <button
              type="button"
              key={`legend-${labelKey}-${index}`}
              className={`coedash-pie-legend-button${active ? " active" : ""}`}
              onClick={() => onSelect(row)}
              title={`Ver ${numberText(value)} caso(s) de ${label}`}
            >
              <i style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
              <span>{label}</span>
              <strong>{numberText(value)} · {pct}%</strong>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EstadoDetalleTable({ detalle, loading, onClose, onPageChange }) {
  const rows = detalle?.data || [];
  const total = Number(detalle?.total || 0);
  const page = Number(detalle?.page || 1);
  const totalPages = Math.max(Number(detalle?.total_pages || 1), 1);
  const selection = detalle?.selection || null;

  if (!selection) return null;

  const selectedText =
    selection.tipo === "subestado"
      ? selection.subestado
      : selection.estadoPrincipal;

  return (
    <div className="coedash-state-detail">
      <div className="coedash-state-detail-head">
        <div>
          <span className="coedash-section-kicker blue">Control de casos</span>
          <h3>{cleanText(selectedText)}</h3>
          <p>
            {loading
              ? "Consultando casos del estado seleccionado..."
              : `${numberText(total)} caso(s) asociados al segmento seleccionado.`}
          </p>
        </div>

        <button type="button" className="coedash-btn ghost compact" onClick={onClose}>
          Cerrar detalle
        </button>
      </div>

      <div className="coedash-table-wrap coedash-state-detail-table-wrap">
        <table className="coedash-table coedash-state-detail-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Caso SM</th>
              <th>Sociedad</th>
              <th>Observaciones</th>
              <th>Estado herramienta</th>
              <th>Estado consolidado</th>
              <th>Asignado a</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="coedash-empty small">Cargando detalle...</td>
              </tr>
            ) : !rows.length ? (
              <tr>
                <td colSpan="7" className="coedash-empty small">No hay casos para este estado.</td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={`detalle-estado-${row.idBd || row.id}-${index}`}>
                  <td className="mono strong">{cleanText(row.id)}</td>
                  <td className="mono">{cleanText(row.casoSm)}</td>
                  <td>{cleanText(row.sociedad)}</td>
                  <td className="coedash-detail-long-text" title={cleanText(row.observaciones)}>
                    {cleanText(row.observaciones)}
                  </td>
                  <td>{cleanText(row.estadoHerramienta)}</td>
                  <td>{cleanText(row.estadoConsolidado)}</td>
                  <td>{cleanText(row.asignadoA)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="coedash-state-detail-pagination">
        <span>
          Página <b>{page}</b> de <b>{totalPages}</b> · {numberText(total)} caso(s)
        </span>
        <div>
          <button
            type="button"
            className="coedash-btn light compact"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Anterior
          </button>
          <button
            type="button"
            className="coedash-btn light compact"
            disabled={loading || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Siguiente
          </button>
        </div>
      </div>
    </div>
  );
}

function EstadoGeneralRequerimientos({
  data,
  filtrosAplicados = false,
  detalle,
  detalleLoading = false,
  onSelectEstado,
  onCloseDetalle,
  onDetallePageChange,
}) {
  const subestados = data?.subestados || [];
  const principales = data?.principales || [];
  const selection = detalle?.selection || null;

  const selectPrincipal = (row) => {
    onSelectEstado?.({
      tipo: "principal",
      estadoPrincipal: row?.estadoPrincipal || "",
      subestado: "",
    });
  };

  const selectSubestado = (row) => {
    onSelectEstado?.({
      tipo: "subestado",
      estadoPrincipal: row?.estadoPrincipal || "",
      subestado: row?.subestado || "",
    });
  };

  return (
    <section className="coedash-panel coedash-wide-panel coedash-excel-card">
      <div className="coedash-panel-head center">
        <h2>Estado general de requerimientos</h2>
        <p>
          {filtrosAplicados
            ? "Backlog filtrado por cliente, estados y demás criterios, sin limitar la fecha de creación. El período se aplica a las métricas mensuales. Solo incluye En curso y Pendiente de cliente."
            : "Backlog completo sin filtros en el primer cargue. Solo incluye En curso y Pendiente de cliente."}
          {" "}Si el caso no tiene subestado, se muestra el estado principal. Selecciona una porción de la gráfica o su leyenda para ver los casos.
        </p>
      </div>

      <div className="coedash-excel-grid">
        <div className="coedash-table-wrap small">
          <table className="coedash-table pivot">
            <thead>
              <tr>
                <th>Etiquetas de fila</th>
                <th>Cuenta de ID</th>
              </tr>
            </thead>
            <tbody>
              {!subestados.length ? (
                <tr><td colSpan="2" className="coedash-empty small">Sin datos.</td></tr>
              ) : (
                subestados.map((row, index) => (
                  <tr
                    key={`estado-general-${index}-${row.subestado}`}
                    className="coedash-state-row-clickable"
                    onClick={() => selectSubestado(row)}
                    title={`Ver casos de ${cleanText(row.subestado)}`}
                  >
                    <td>{cleanText(row.subestado)}</td>
                    <td className="right strong">{numberText(row.cantidad)}</td>
                  </tr>
                ))
              )}
              <tr className="coedash-total-row">
                <td>Total general</td>
                <td className="right">{numberText(data?.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="coedash-chart-panel">
          <h3>Distribución por estado principal</h3>
          <PieSvg
            rows={principales}
            labelKey="estadoPrincipal"
            onSelect={selectPrincipal}
            selectedLabel={selection?.tipo === "principal" ? selection?.estadoPrincipal : ""}
          />
        </div>

        <div className="coedash-chart-panel">
          <h3>Detalle por subestado</h3>
          <PieSvg
            rows={subestados}
            labelKey="subestado"
            onSelect={selectSubestado}
            selectedLabel={selection?.tipo === "subestado" ? selection?.subestado : ""}
          />
        </div>
      </div>

      <EstadoDetalleTable
        detalle={detalle}
        loading={detalleLoading}
        onClose={onCloseDetalle}
        onPageChange={onDetallePageChange}
      />
    </section>
  );
}

function ClientesBacklogTable({ data }) {
  const rows = data?.clientes || [];
  const [expandedClient, setExpandedClient] = useState("");

  const toggleClient = (cliente) => {
    setExpandedClient((current) => (current === cliente ? "" : cliente));
  };

  return (
    <section className="coedash-panel coedash-wide-panel coedash-clientes-backlog">
      <div className="coedash-panel-head">
        <div>
          <span className="coedash-section-kicker blue">Backlog por cliente</span>
          <h2>Clientes y casos con orden de trabajo</h2>
          <p>
            Resume los casos activos por cliente. Abre una fila para identificar
            los casos que tienen OT y consultar su número y valor.
          </p>
        </div>
        <div className="coedash-client-summary" aria-label="Resumen de clientes y órdenes">
          <span><b>{numberText(data?.totalClientes)}</b> clientes</span>
          <span className="with-ot"><b>{numberText(data?.totalConOt)}</b> con OT</span>
          <span><b>{numberText(data?.totalSinOt)}</b> sin OT</span>
        </div>
      </div>

      <div className="coedash-table-wrap">
        <table className="coedash-table coedash-client-table">
          <thead>
            <tr>
              <th aria-label="Ver detalle" />
              <th>Cliente</th>
              <th>Total casos</th>
              <th>Casos con OT</th>
              <th>Casos sin OT</th>
              <th>Valor OT</th>
            </tr>
          </thead>
          <tbody>
            {!rows.length ? (
              <tr><td colSpan="6" className="coedash-empty small">No hay clientes asociados al backlog.</td></tr>
            ) : rows.map((row) => {
              const isOpen = expandedClient === row.cliente;
              return (
                <React.Fragment key={`cliente-backlog-${row.cliente}`}>
                  <tr className={`coedash-client-row${isOpen ? " open" : ""}`}>
                    <td className="center">
                      <button
                        type="button"
                        className="coedash-expand-button"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? "Ocultar" : "Ver"} casos de ${row.cliente}`}
                        onClick={() => toggleClient(row.cliente)}
                      >
                        {isOpen ? "−" : "+"}
                      </button>
                    </td>
                    <td className="strong">{cleanText(row.cliente)}</td>
                    <td className="right strong">{numberText(row.totalCasos)}</td>
                    <td className="right"><span className="coedash-ot-count">{numberText(row.casosConOt)}</span></td>
                    <td className="right">{numberText(row.casosSinOt)}</td>
                    <td className="right strong">{moneyText(row.valorOt)}</td>
                  </tr>
                  {isOpen && (
                    <tr className="coedash-client-detail-row">
                      <td colSpan="6">
                        <div className="coedash-client-detail">
                          <div className="coedash-table-wrap small">
                            <table className="coedash-table coedash-client-cases-table">
                              <thead>
                                <tr>
                                  <th>Caso</th><th>Asunto</th><th>Estado</th><th>Subestado</th>
                                  <th>¿Tiene OT?</th><th>N.° OT</th><th>Valor OT</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(row.casos || []).map((caso, index) => (
                                  <tr key={`caso-cliente-${caso.idBd || caso.numero}-${index}`}>
                                    <td className="mono strong">{cleanText(caso.numero)}</td>
                                    <td className="coedash-client-subject" title={cleanText(caso.asunto)}>{cleanText(caso.asunto)}</td>
                                    <td>{cleanText(caso.estadoPrincipal)}</td>
                                    <td>{cleanText(caso.subestado)}</td>
                                    <td><span className={`coedash-ot-badge ${caso.tieneOt ? "yes" : "no"}`}>{caso.tieneOt ? "Sí" : "No"}</span></td>
                                    <td className="mono strong">{caso.tieneOt ? cleanText(caso.nroOt) : "—"}</td>
                                    <td className="right">{caso.tieneOt ? moneyText(caso.valorOt) : "—"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
            {!!rows.length && (
              <tr className="coedash-total-row">
                <td /><td>Total general</td>
                <td className="right">{numberText(data?.totalCasos)}</td>
                <td className="right">{numberText(data?.totalConOt)}</td>
                <td className="right">{numberText(data?.totalSinOt)}</td><td />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function moduloConsultorTooltipText(row) {
  const consultores = Array.isArray(row?.consultores) ? row.consultores : [];
  const detalle = consultores.length
    ? consultores.map((item) => `${cleanText(item?.consultor)}: ${numberText(item?.cantidad)} caso(s)`).join("\n")
    : "Sin consultores asociados";

  return `${cleanText(row?.modulo)}
Total: ${numberText(row?.cantidad)} caso(s)

${detalle}`;
}

function DistribucionModulosConsultores({ data }) {
  const rows = data?.modulos || [];
  const total = Number(data?.total || 0);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!rows.length) {
      setActiveIndex(0);
      return;
    }

    if (activeIndex > rows.length - 1) {
      setActiveIndex(0);
    }
  }, [rows, activeIndex]);

  const activeRow = rows[activeIndex] || rows[0] || null;
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <section className="coedash-panel coedash-wide-panel coedash-excel-card">
      <div className="coedash-panel-head center">
        <h2>Distribución por módulos y consultores asignados</h2>
        <p>
          Distribución del mismo backlog controlado por módulo. Si el caso no trae módulo,
          se infiere desde el consultor asignado y sus módulos configurados.
        </p>
      </div>

      {!rows.length ? (
        <div className="coedash-empty">Sin datos para la distribución por módulos.</div>
      ) : (
        <div className="coedash-module-grid">
          <div className="coedash-chart-panel coedash-module-pie-panel">
            <div className="coedash-module-pie-layout">
              <svg viewBox="0 0 180 180" className="coedash-module-pie-svg" aria-label="Distribución por módulos">
                <circle cx="90" cy="90" r={radius} fill="none" stroke="#eef2f7" strokeWidth="30" />
                {rows.map((row, index) => {
                  const value = Number(row?.cantidad || 0);
                  const dash = total ? (value / total) * circumference : 0;
                  const color = PIE_COLORS[index % PIE_COLORS.length];
                  const segment = (
                    <circle
                      key={`modulo-slice-${index}-${row?.modulo}`}
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke={color}
                      strokeWidth="30"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={-offset}
                      transform="rotate(-90 90 90)"
                      strokeLinecap="butt"
                      className={index === activeIndex ? "active" : ""}
                      onMouseEnter={() => setActiveIndex(index)}
                      title={moduloConsultorTooltipText(row)}
                    />
                  );
                  offset += dash;
                  return segment;
                })}
                <text x="90" y="84" textAnchor="middle" className="coedash-pie-total">{numberText(total)}</text>
                <text x="90" y="104" textAnchor="middle" className="coedash-pie-label">casos</text>
              </svg>

              <div className="coedash-module-note">
                <strong>Backlog por módulo</strong>
                <span>Pasa el mouse por cada color para revisar el detalle.</span>
              </div>
            </div>
          </div>

          <div className="coedash-chart-panel coedash-module-legend-panel">
            <h3>Módulos</h3>
            <div className="coedash-module-legend">
              {rows.map((row, index) => {
                const color = PIE_COLORS[index % PIE_COLORS.length];
                const isActive = index === activeIndex;
                return (
                  <button
                    type="button"
                    key={`modulo-legend-${index}-${row?.modulo}`}
                    className={`coedash-module-legend-row${isActive ? " active" : ""}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    title={moduloConsultorTooltipText(row)}
                  >
                    <i style={{ background: color }} />
                    <span>{cleanText(row?.modulo)}</span>
                    <strong>{numberText(row?.cantidad)} · {numberText(row?.porcentaje, 2)}%</strong>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="coedash-chart-panel coedash-module-detail-panel">
            <h3>{cleanText(activeRow?.modulo)}</h3>
            <p className="coedash-module-detail-meta">
              Total del módulo: <b>{numberText(activeRow?.cantidad)}</b> caso(s)
              {" · "}
              <b>{numberText(activeRow?.porcentaje, 2)}%</b> del backlog controlado.
            </p>

            <div className="coedash-module-detail-list">
              {!(activeRow?.consultores || []).length ? (
                <div className="coedash-empty small">No hay consultores relacionados.</div>
              ) : (
                (activeRow?.consultores || []).map((item, index) => (
                  <div className="coedash-module-detail-row" key={`consultor-${index}-${item?.consultor}`}>
                    <span>{cleanText(item?.consultor)}</span>
                    <strong>{numberText(item?.cantidad)} caso(s)</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function RecibidosVsCerrados({ rows, periodo }) {
  const max = useMemo(() => {
    const nums = [];
    (rows || []).forEach((row) => {
      nums.push(Number(row.abierto || 0));
      nums.push(Number(row.cerrado || 0));
    });
    return Math.max(...nums, 0);
  }, [rows]);

  return (
    <section className="coedash-panel coedash-wide-panel coedash-excel-card">
      <div className="coedash-panel-head center">
        <h2>Casos recibidos vs cerrados</h2>
        <p>
          Mes propio: <b>{periodoMensualText(periodo)}</b>. Abierto/recibido se cuenta por fecha de asignación y cerrado/finalizado por fecha de finalización/cierre o cierre del sistema de gestión.
        </p>
      </div>

      <div className="coedash-excel-grid two">
        <div className="coedash-table-wrap small">
          <table className="coedash-table pivot">
            <thead>
              <tr>
                <th>Etiquetas de fila</th>
                <th>Abierto</th>
                <th>Cerrado</th>
              </tr>
            </thead>
            <tbody>
              {!rows?.length ? (
                <tr><td colSpan="3" className="coedash-empty small">Sin datos.</td></tr>
              ) : rows.map((row) => (
                <tr key={`rec-vs-cerr-${row.modulo}`}>
                  <td className="mono strong">{cleanText(row.modulo)}</td>
                  <td className="right">{numberText(row.abierto)}</td>
                  <td className="right">{numberText(row.cerrado)}</td>
                </tr>
              ))}
              <tr className="coedash-total-row">
                <td>Total general</td>
                <td className="right">{numberText((rows || []).reduce((a, r) => a + Number(r.abierto || 0), 0))}</td>
                <td className="right">{numberText((rows || []).reduce((a, r) => a + Number(r.cerrado || 0), 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="coedash-chart-panel">
          <h3>Casos recibidos vs cerrados</h3>
          <div className="coedash-column-chart">
            {!rows?.length ? (
              <div className="coedash-empty small">Sin datos para graficar.</div>
            ) : rows.map((row) => {
              const abierto = Number(row.abierto || 0);
              const cerrado = Number(row.cerrado || 0);
              const abiertoPct = max ? Math.max(3, Math.round((abierto / max) * 100)) : 0;
              const cerradoPct = max ? Math.max(3, Math.round((cerrado / max) * 100)) : 0;

              return (
                <div className="coedash-column-group" key={`chart-${row.modulo}`}>
                  <div className="coedash-columns">
                    <span className="open" style={{ height: `${abiertoPct}%` }} title={`Abierto: ${abierto}`} />
                    <span className="closed" style={{ height: `${cerradoPct}%` }} title={`Cerrado: ${cerrado}`} />
                  </div>
                  <small>{cleanText(row.modulo)}</small>
                </div>
              );
            })}
          </div>
          <div className="coedash-chart-legend-inline">
            <span><i className="open" />Abierto</span>
            <span><i className="closed" />Cerrado</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function calculateEstadoEstimacionTotals(rows) {
  return (rows || []).reduce(
    (acc, row) => {
      acc.totalHorasFuncionales += Number(row?.totalHorasFuncionales || 0);
      acc.horasEstimadasAbap += Number(row?.horasEstimadasAbap || 0);
      acc.totalHorasEstimadas += Number(row?.totalHorasEstimadas || 0);
      acc.valorOt += Number(row?.valorOt || 0);
      return acc;
    },
    {
      totalHorasFuncionales: 0,
      horasEstimadasAbap: 0,
      totalHorasEstimadas: 0,
      valorOt: 0,
    }
  );
}

function EstadoEstimacionHoras({ rows, periodo }) {
  const totals = useMemo(() => calculateEstadoEstimacionTotals(rows), [rows]);

  return (
    <section className="coedash-panel coedash-wide-panel coedash-estimacion-card">
      <div className="coedash-panel-head center">
        <h2>Estado estimación y horas</h2>
        <p>
          Periodo aplicado: <b>{periodoMensualText(periodo)}</b>. Las horas se distribuyen según la
          fecha de aprobación de cada movimiento, incluso cuando pertenecen al mismo caso.
        </p>
      </div>

      <div className="coedash-table-wrap">
        <table className="coedash-table estimation">
          <thead>
            <tr>
              <th>Estado estimación</th>
              <th>Estado del caso</th>
              <th>Fecha asignación</th>
              <th>Fecha cierre</th>
              <th>Año de referencia</th>
              <th>Mes de referencia</th>
              <th>ID</th>
              <th>Asunto</th>
              <th>Suma total horas funcionales</th>
              <th>Suma total horas ABAP</th>
              <th>Suma total horas estimadas</th>
              <th>Valor OT</th>
            </tr>
          </thead>
          <tbody>
            {!rows?.length ? (
              <tr><td colSpan="12" className="coedash-empty small">Sin información de estimación.</td></tr>
            ) : rows.map((row, index) => (
              <tr key={`estimacion-${index}-${row.numero}`}>
                <td className="strong">{cleanText(row.estadoEstimacion)}</td>
                <td><span className="coedash-status-chip">{cleanText(row.estado)}</span></td>
                <td className="mono">{dateText(row.fechaAsignacion)}</td>
                <td className="mono">{dateText(row.fechaCierre)}</td>
                <td className="center">{cleanText(row.anioAprobadoEstimacion)}</td>
                <td className="center">{cleanText(row.mesAprobadoEstimacion)}</td>
                <td className="mono">{cleanText(row.numero)}</td>
                <td className="coedash-estimation-subject" title={cleanText(row.asunto)}>{cleanText(row.asunto)}</td>
                <td className="right strong">{numberText(row.totalHorasFuncionales, 2)}</td>
                <td className="right strong">{numberText(row.horasEstimadasAbap, 2)}</td>
                <td className="right strong">{numberText(row.totalHorasEstimadas, 2)}</td>
                <td className="right strong">{moneyText(row.valorOt)}</td>
              </tr>
            ))}
            <tr className="coedash-total-row">
              <td colSpan="8">Total general</td>
              <td className="right">{numberText(totals.totalHorasFuncionales, 2)}</td>
              <td className="right">{numberText(totals.horasEstimadasAbap, 2)}</td>
              <td className="right">{numberText(totals.totalHorasEstimadas, 2)}</td>
              <td className="right">{moneyText(totals.valorOt)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AbapSeguimientoTable({ rows, periodo }) {
  const totals = useMemo(() => (rows || []).reduce((acc, row) => {
    acc.aprobadas += Number(row.horasAprobadas || 0);
    acc.entregadas += Number(row.horasEntregadas || 0);
    return acc;
  }, { aprobadas: 0, entregadas: 0 }), [rows]);

  return (
    <section className="coedash-panel coedash-wide-panel coedash-abap-card">
      <div className="coedash-panel-head center">
        <span className="coedash-section-kicker blue">Seguimiento técnico</span>
        <h2>Detalle de horas ABAP</h2>
        <p>Casos que requieren ABAP en <b>{periodoMensualText(periodo)}</b>. Los apoyos se normalizan con el catálogo de consultores.</p>
      </div>
      <div className="coedash-table-wrap">
        <table className="coedash-table abap">
          <thead><tr>
            <th>ID</th><th>Cliente / sociedad</th><th>Asunto</th><th>Estado</th>
            <th>Consultor ABAP</th><th>H. aprobadas</th><th>H. entregadas</th><th>Diferencia</th><th>Control</th>
          </tr></thead>
          <tbody>
            {!rows?.length ? (
              <tr><td colSpan="9" className="coedash-empty small">No hay casos que requieran ABAP en este periodo.</td></tr>
            ) : rows.map((row, index) => (
              <tr key={`abap-${row.numero}-${index}`}>
                <td className="mono strong">{cleanText(row.numero)}</td>
                <td>{cleanText(row.sociedad)}</td>
                <td className="coedash-estimation-subject" title={cleanText(row.asunto)}>{cleanText(row.asunto)}</td>
                <td><span className="coedash-status-chip">{cleanText(row.estado)}</span></td>
                <td className="strong">{cleanText(row.consultoresAbap?.join(", "))}</td>
                <td className="right strong">{numberText(row.horasAprobadas, 2)}</td>
                <td className="right strong">{numberText(row.horasEntregadas, 2)}</td>
                <td className={`right strong ${Number(row.diferencia || 0) > 0 ? "coedash-over" : ""}`}>{numberText(row.diferencia, 2)}</td>
                <td><span className={`coedash-pill ${row.controlTone || "neutral"}`}>{cleanText(row.control)}</span></td>
              </tr>
            ))}
            <tr className="coedash-total-row">
              <td colSpan="5">Total general</td>
              <td className="right">{numberText(totals.aprobadas, 2)}</td>
              <td className="right">{numberText(totals.entregadas, 2)}</td>
              <td className="right">{numberText(totals.entregadas - totals.aprobadas, 2)}</td>
              <td>—</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function HorasModuloTable({ rows }) {
  return (
    <section className="coedash-panel coedash-wide-panel">
      <div className="coedash-panel-head">
        <h2>Horas por módulo</h2>
        <p>Estimadas vs ejecutadas según la calificación.</p>
      </div>

      <div className="coedash-table-wrap small">
        <table className="coedash-table">
          <thead>
            <tr>
              <th>Módulo</th>
              <th>Horas estimadas</th>
              <th>Horas ejecutadas</th>
              <th>Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {!rows?.length ? (
              <tr>
                <td colSpan="4" className="coedash-empty small">Sin horas registradas.</td>
              </tr>
            ) : (
              rows.map((row) => {
                const estimadas = Number(row.estimadas || 0);
                const ejecutadas = Number(row.ejecutadas || 0);

                return (
                  <tr key={`hora-${row.modulo}`}>
                    <td className="mono strong">{cleanText(row.modulo)}</td>
                    <td className="right">{numberText(estimadas, 2)}</td>
                    <td className="right">{numberText(ejecutadas, 2)}</td>
                    <td className="right">{numberText(estimadas - ejecutadas, 2)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FacturacionTable({ rows }) {
  return (
    <section className="coedash-panel coedash-wide-panel">
      <div className="coedash-panel-head">
        <h2>OT / Facturación</h2>
        <p>Resumen por estado de facturación de la OT.</p>
      </div>

      <div className="coedash-table-wrap small">
        <table className="coedash-table">
          <thead>
            <tr>
              <th>Estado facturación OT</th>
              <th>Cantidad</th>
              <th>Valor OT</th>
              <th>Horas oferta</th>
            </tr>
          </thead>
          <tbody>
            {!rows?.length ? (
              <tr>
                <td colSpan="4" className="coedash-empty small">Sin datos de facturación.</td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={`ot-${index}-${row.estadoFacturacionOt}`}>
                  <td>{cleanText(row.estadoFacturacionOt)}</td>
                  <td className="right">{numberText(row.cantidad)}</td>
                  <td className="right">{moneyText(row.valor)}</td>
                  <td className="right">{numberText(row.horas, 2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function DashboardClientesCoeSap() {
  const user = useMemo(() => readStoredUser(), []);
  const rol = String(user?.rol || user?.user?.rol || "").toUpperCase();
  const permisos = useMemo(() => normalizePermisos(user), [user]);

  const isAdmin = rol === "ADMIN";
  const canView = isAdmin || permisos.includes("BASE_REGISTRO_VER");

  const commonHeaders = useMemo(() => {
    return {
      "X-User-Rol": rol,
      "X-User-Usuario": user?.usuario || user?.user?.usuario || "",
    };
  }, [rol, user]);

  const [filters, setFilters] = useState(() => getDefaultFilters());
  const [appliedFilters, setAppliedFilters] = useState(() => getDefaultFilters());
  const [backlogFiltersApplied, setBacklogFiltersApplied] = useState(false);

  // Filtro independiente para las dos secciones mensuales.
  // No se actualiza cuando se aplican los filtros globales.
  const [graphFilters, setGraphFilters] = useState(() => getDefaultGraphFilters());
  const [appliedGraphFilters, setAppliedGraphFilters] = useState(() => getDefaultGraphFilters());

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);

  // Detalle de Estado general: se carga solo al hacer clic en una porción.
  const [estadoDetalleSelection, setEstadoDetalleSelection] = useState(null);
  const [estadoDetalleData, setEstadoDetalleData] = useState(null);
  const [estadoDetalleLoading, setEstadoDetalleLoading] = useState(false);

  const defaultFilters = useMemo(() => getDefaultFilters(), []);
  const defaultGraphFilters = useMemo(() => getDefaultGraphFilters(), []);

  const activeGlobalFilterCount = useMemo(
    () => countChangedFilterGroups(filters, defaultFilters),
    [filters, defaultFilters]
  );
  const activeGraphFilterCount = useMemo(
    () => countChangedFilterGroups(graphFilters, defaultGraphFilters),
    [graphFilters, defaultGraphFilters]
  );
  const filtersDirty = useMemo(
    () => buildQuery(filters) !== buildQuery(appliedFilters),
    [filters, appliedFilters]
  );
  const graphFiltersDirty = useMemo(
    () => buildQuery(graphFilters) !== buildQuery(appliedGraphFilters),
    [graphFilters, appliedGraphFilters]
  );

  const resumen = payload?.resumen || {};
  const resumenEstadoGeneral = payload?.resumenEstadoGeneral || resumen;
  const estadoEstimacionHoras = payload?.estadoEstimacionHoras || [];
  const detalleAbap = payload?.detalleAbap || [];
  const resumenEstimacionHoras = useMemo(
    () => calculateEstadoEstimacionTotals(estadoEstimacionHoras),
    [estadoEstimacionHoras]
  );
  const periodoEstadoEstimacion = payload?.periodosGraficas?.estadoEstimacionHoras;
  const opciones = payload?.opciones || {};

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const updateGraphFilter = (key, value) => {
    setGraphFilters((prev) => ({ ...prev, [key]: value }));
  };

  const fetchDashboard = useCallback(async () => {
    if (!canView) return;

    setLoading(true);

    try {
      const qs = buildQuery({
        ...appliedFilters,
        ...appliedGraphFilters,
        aplicarFiltrosBacklog: backlogFiltersApplied ? "1" : "",
      });
      const url = `/coe-sap-funcional/calificacion/dashboard-clientes${qs ? `?${qs}` : ""}`;

      const res = await jfetch(url, {
        method: "GET",
        headers: commonHeaders,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.error || data?.mensaje || `HTTP ${res.status}`);
      }

      setPayload(data);
      setLastUpdatedAt(new Date());
    } catch (error) {
      console.error("Error dashboard clientes COE SAP:", error);
      setPayload(null);

      Swal.fire({
        icon: "error",
        title: "No se pudo consultar el dashboard",
        text: error?.message || "Revisa el backend.",
        confirmButtonColor: "#DA291C",
      });
    } finally {
      setLoading(false);
    }
  }, [
    canView,
    commonHeaders,
    appliedFilters,
    appliedGraphFilters,
    backlogFiltersApplied,
  ]);

  const descargarExcel = useCallback(async () => {
    setDownloadingExcel(true);

    try {
      const qs = buildQuery({
        ...appliedFilters,
        ...appliedGraphFilters,
        aplicarFiltrosBacklog: backlogFiltersApplied ? "1" : "",
      });
      const url = `/coe-sap-funcional/calificacion/dashboard-clientes/export-excel${qs ? `?${qs}` : ""}`;

      await downloadExcelFile(
        url,
        commonHeaders,
        "dashboard_clientes_coe_sap_funcional.xlsx"
      );
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "No se pudo descargar el Excel",
        text: error?.message || "Revisa el backend.",
        confirmButtonColor: "#DA291C",
      });
    } finally {
      setDownloadingExcel(false);
    }
  }, [
    appliedFilters,
    appliedGraphFilters,
    commonHeaders,
    backlogFiltersApplied,
  ]);

  const fetchEstadoDetalle = useCallback(async (selection, page = 1) => {
    if (!canView || !selection) return;

    setEstadoDetalleLoading(true);

    try {
      const qs = buildQuery({
        ...appliedFilters,
        aplicarFiltrosBacklog: backlogFiltersApplied ? "1" : "",
        detalle_tipo: selection.tipo,
        detalle_estado_principal: selection.estadoPrincipal || "",
        detalle_subestado: selection.subestado || "",
        page: String(page),
        page_size: "50",
      });

      const res = await jfetch(
        `/coe-sap-funcional/calificacion/dashboard-clientes/detalle-estado${qs ? `?${qs}` : ""}`,
        {
          method: "GET",
          headers: commonHeaders,
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.error || data?.mensaje || `HTTP ${res.status}`);
      }

      setEstadoDetalleData({
        ...data,
        selection,
      });
    } catch (error) {
      console.error("Error consultando detalle de estado:", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo consultar el detalle",
        text: error?.message || "Revisa el backend.",
        confirmButtonColor: "#DA291C",
      });
    } finally {
      setEstadoDetalleLoading(false);
    }
  }, [
    canView,
    appliedFilters,
    backlogFiltersApplied,
    commonHeaders,
  ]);

  const handleEstadoSelect = useCallback((selection) => {
    setEstadoDetalleSelection(selection);
    setEstadoDetalleData({
      data: [],
      total: 0,
      page: 1,
      total_pages: 1,
      selection,
    });
    fetchEstadoDetalle(selection, 1);
  }, [fetchEstadoDetalle]);

  const closeEstadoDetalle = useCallback(() => {
    setEstadoDetalleSelection(null);
    setEstadoDetalleData(null);
  }, []);

  const changeEstadoDetallePage = useCallback((page) => {
    if (!estadoDetalleSelection) return;
    fetchEstadoDetalle(estadoDetalleSelection, page);
  }, [estadoDetalleSelection, fetchEstadoDetalle]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const applyFilters = () => {
    setEstadoDetalleSelection(null);
    setEstadoDetalleData(null);
    setBacklogFiltersApplied(true);
    setAppliedFilters(cloneFilters(filters));
  };

  const clearFilters = () => {
    const defaults = getDefaultFilters();
    setEstadoDetalleSelection(null);
    setEstadoDetalleData(null);
    setBacklogFiltersApplied(false);
    setFilters(defaults);
    setAppliedFilters(cloneFilters(defaults));
  };

  const applyGraphFilters = () => {
    setAppliedGraphFilters(cloneFilters(graphFilters));
  };

  const clearGraphFilters = () => {
    const defaults = getDefaultGraphFilters();
    setGraphFilters(defaults);
    setAppliedGraphFilters(cloneFilters(defaults));
  };

  if (!canView) {
    return (
      <div className="coedash-page">
        <div className="coedash-access-card">
          <div className="coedash-access-icon">🔒</div>
          <h2>Acceso restringido</h2>
          <p>Necesitas el permiso BASE_REGISTRO_VER para consultar esta vista.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="coedash-page" aria-busy={loading}>
      <section className="coedash-hero">
        <div className="coedash-hero-copy">
          <span className="coedash-eyebrow">Dashboard clientes</span>
          <h1>Dashboard COE SAP</h1>
          <p>
            Consulta el backlog, revisa su distribución y analiza el comportamiento mensual desde una sola vista.
          </p>

          <div className="coedash-hero-meta">
            <span>
              <b>{numberText(resumenEstadoGeneral.totalCasos)}</b>
              casos en el backlog
            </span>
            {lastUpdatedAt && (
              <span>
                <b>{formatUpdateTime(lastUpdatedAt)}</b>
                última actualización
              </span>
            )}
          </div>
        </div>

        <div className="coedash-hero-actions">
          <button type="button" className="coedash-btn light" onClick={fetchDashboard} disabled={loading}>
            <span className={`coedash-btn-icon${loading ? " spinning" : ""}`} aria-hidden="true">↻</span>
            {loading ? "Actualizando..." : "Actualizar"}
          </button>

          <button type="button" className="coedash-btn danger" onClick={descargarExcel} disabled={loading || downloadingExcel}>
            <span className="coedash-btn-icon" aria-hidden="true">⇩</span>
            {downloadingExcel ? "Descargando..." : "Descargar Excel"}
          </button>
        </div>
      </section>

      {loading && payload && (
        <div className="coedash-refresh-banner" role="status" aria-live="polite">
          <span className="coedash-loader mini" aria-hidden="true" />
          Actualizando la información sin ocultar los resultados actuales…
        </div>
      )}

      <section className="coedash-card coedash-filters-card">
        <div className="coedash-card-head">
          <div>
            <span className="coedash-section-kicker">Consulta principal</span>
            <h2>Filtros globales</h2>
            <p>
              Ajustan las métricas y el backlog general. Las dos gráficas mensuales conservan su filtro independiente.
            </p>
          </div>

          <div className="coedash-card-tools">
            <span className={`coedash-filter-counter${activeGlobalFilterCount ? " active" : ""}`}>
              {activeGlobalFilterCount
                ? `${activeGlobalFilterCount} filtro${activeGlobalFilterCount === 1 ? "" : "s"} personalizado${activeGlobalFilterCount === 1 ? "" : "s"}`
                : "Periodo actual"}
            </span>
            <button type="button" className="coedash-btn ghost compact" onClick={clearFilters} disabled={loading || (!filtersDirty && activeGlobalFilterCount === 0)}>
              <span className="coedash-btn-icon" aria-hidden="true">×</span>
              Limpiar
            </button>
          </div>
        </div>

        <div className="coedash-filters-grid">
          <PeriodFilters
            filters={filters}
            opciones={opciones}
            updateFilter={updateFilter}
            disabled={loading}
          />

          <label className="coedash-filter search">
            <span>Búsqueda general</span>
            <input
              type="text"
              value={filters.q}
              placeholder="ID, asunto, sociedad, observación..."
              onChange={(e) => updateFilter("q", e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyFilters();
              }}
            />
          </label>

          <MultiSelect label="Cliente del catálogo" value={filters.sociedad} options={opciones.sociedad} onChange={(v) => updateFilter("sociedad", v)} />
          <MultiSelect label="Cliente asociado" value={filters.clienteAsociadoNombre} options={opciones.clienteAsociadoNombre} onChange={(v) => updateFilter("clienteAsociadoNombre", v)} />
          <MultiSelect label="Validar cliente" value={filters.validarCliente} options={opciones.validarCliente} onChange={(v) => updateFilter("validarCliente", v)} />
          <MultiSelect label="Tipo solicitud" value={filters.tipoSolicitud} options={opciones.tipoSolicitud} onChange={(v) => updateFilter("tipoSolicitud", v)} />
          <MultiSelect label="Líder Claro" value={filters.liderClaro} options={opciones.liderClaro} onChange={(v) => updateFilter("liderClaro", v)} />
          <MultiSelect label="Control horas" value={filters.controlHoras} options={opciones.controlHoras} onChange={(v) => updateFilter("controlHoras", v)} />
          <MultiSelect label="Estado consolidado" value={filters.estadoConsolidado} options={opciones.estadoConsolidado} onChange={(v) => updateFilter("estadoConsolidado", v)} />
          <MultiSelect label="Estado principal" value={filters.estadoPrincipal} options={opciones.estadoPrincipal} onChange={(v) => updateFilter("estadoPrincipal", v)} />
          <MultiSelect label="Subestado" value={filters.subestado} options={opciones.subestado} onChange={(v) => updateFilter("subestado", v)} />
          <MultiSelect label="Validar estado" value={filters.validarEstadoControl} options={opciones.validarEstadoControl} onChange={(v) => updateFilter("validarEstadoControl", v)} />
          <MultiSelect label="Módulo" value={filters.modulo} options={opciones.modulo} onChange={(v) => updateFilter("modulo", v)} />
          <MultiSelect label="Responsable estado" value={filters.responsableEstado} options={opciones.responsableEstado} onChange={(v) => updateFilter("responsableEstado", v)} />
          <MultiSelect label="Asignado a" value={filters.asignadoA} options={opciones.asignadoA} onChange={(v) => updateFilter("asignadoA", v)} />
        </div>

        <div className="coedash-actions coedash-filter-actions">
          <div className="coedash-action-hint">
            <span className={filtersDirty ? "pending" : "saved"} aria-hidden="true" />
            {filtersDirty ? "Tienes cambios pendientes por aplicar." : "Los filtros visibles ya están aplicados."}
          </div>

          <div className="coedash-action-buttons">
            <button type="button" className="coedash-btn light" onClick={clearFilters} disabled={loading || (!filtersDirty && activeGlobalFilterCount === 0)}>
              Restablecer
            </button>
            <button type="button" className="coedash-btn danger" onClick={applyFilters} disabled={loading || !filtersDirty}>
              <span className="coedash-btn-icon" aria-hidden="true">✓</span>
              {loading ? "Consultando..." : "Aplicar filtros"}
            </button>
          </div>
        </div>
      </section>

      {loading && !payload ? (
        <section className="coedash-card coedash-loading-card">
          <div className="coedash-loader" />
          Cargando dashboard...
        </section>
      ) : (
        <>
          <section className="coedash-metrics-grid coedash-metrics-grid-summary">
            <MetricCard
              title="Backlog total"
              icon="▦"
              value={numberText(resumenEstadoGeneral.totalCasos)}
              sub="En curso + pendiente cliente"
              tone="dark"
            />

            <MetricCard
              title="En curso"
              icon="◔"
              value={numberText(resumenEstadoGeneral.enCurso)}
              sub="Casos activos del backlog"
              tone="warn"
            />

            <MetricCard
              title="Pend. cliente"
              icon="◷"
              value={numberText(resumenEstadoGeneral.pendienteCliente)}
              sub="Casos pendientes por cliente"
              tone="info"
            />

          </section>

          <EstadoGeneralRequerimientos
            data={payload?.estadoGeneralRequerimientos}
            filtrosAplicados={backlogFiltersApplied}
            detalle={estadoDetalleData}
            detalleLoading={estadoDetalleLoading}
            onSelectEstado={handleEstadoSelect}
            onCloseDetalle={closeEstadoDetalle}
            onDetallePageChange={changeEstadoDetallePage}
          />
          <DistribucionModulosConsultores data={payload?.distribucionModulosConsultores} />
          <ClientesBacklogTable data={payload?.clientesBacklog} />

          <section className="coedash-card coedash-graph-filter-section coedash-graph-filter-attached">
            <div className="coedash-graph-filter-title">
              <div>
                <span className="coedash-section-kicker blue">Análisis mensual</span>
                <h2>Rango propio de gráficas mensuales</h2>
              </div>
              <span className={`coedash-filter-counter blue${activeGraphFilterCount ? " active" : ""}`}>
                {activeGraphFilterCount
                  ? "Filtros mensuales personalizados"
                  : "Mes actual · todos los estados"}
              </span>
              <p>
                Este filtro afecta Casos recibidos vs cerrados, Estado estimación y horas,
                detalle ABAP y las tarjetas H. funcionales, H. estimadas y Valor OT. No modifica el backlog.
              </p>
            </div>

            <div className="coedash-graph-filter-grid single">
              <div className="coedash-graph-filter-card coedash-graph-shared-card">
                <div className="coedash-graph-filter-head">
                  <h3>Periodo, sociedad y estados para gráficas mensuales</h3>
                  <p>
                    Selecciona el periodo, las sociedades y los estados que deseas analizar. El mismo filtro
                    se aplica a Casos recibidos vs cerrados, Estado estimación y horas,
                    y a las tarjetas H. funcionales, H. estimadas y Valor OT.
                  </p>
                </div>

                <div className="coedash-graph-filter-fields">
                  <label className="coedash-filter">
                    <span>Año desde</span>
                    <select
                      value={graphFilters.graficasAnioDesde}
                      disabled={loading}
                      onChange={(e) => updateGraphFilter("graficasAnioDesde", e.target.value)}
                    >
                      {buildYearOptions(opciones).map((item) => (
                        <option key={`graficas-anio-desde-${item.value}`} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="coedash-filter">
                    <span>Mes desde</span>
                    <select
                      value={graphFilters.graficasMesDesde}
                      disabled={loading}
                      onChange={(e) => updateGraphFilter("graficasMesDesde", e.target.value)}
                    >
                      {buildMonthOptions(opciones).map((item) => (
                        <option key={`graficas-mes-desde-${item.value}`} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="coedash-filter">
                    <span>Año hasta</span>
                    <select value={graphFilters.graficasAnioHasta} disabled={loading} onChange={(e) => updateGraphFilter("graficasAnioHasta", e.target.value)}>
                      {buildYearOptions(opciones).map((item) => <option key={`graficas-anio-hasta-${item.value}`} value={item.value}>{item.label}</option>)}
                    </select>
                  </label>

                  <label className="coedash-filter">
                    <span>Mes hasta</span>
                    <select value={graphFilters.graficasMesHasta} disabled={loading} onChange={(e) => updateGraphFilter("graficasMesHasta", e.target.value)}>
                      {buildMonthOptions(opciones).map((item) => <option key={`graficas-mes-hasta-${item.value}`} value={item.value}>{item.label}</option>)}
                    </select>
                  </label>

                  <MultiSelect
                    label="Sociedad"
                    value={graphFilters.graficasSociedad}
                    options={opciones.sociedad || []}
                    onChange={(v) => updateGraphFilter("graficasSociedad", v)}
                    disabled={loading}
                  />

                  <MultiSelect
                    label="Estado del caso"
                    value={graphFilters.graficasEstado}
                    options={opciones.estado || []}
                    onChange={(v) => updateGraphFilter("graficasEstado", v)}
                    disabled={loading}
                  />

                  <MultiSelect
                    label="Estado estimación"
                    value={graphFilters.graficasEstadoEstimacion}
                    options={opciones.estadoEstimacion || []}
                    onChange={(v) => updateGraphFilter("graficasEstadoEstimacion", v)}
                    disabled={loading}
                  />
                </div>

                <div className="coedash-actions coedash-graph-actions">
                  <div className="coedash-action-hint">
                    <span className={graphFiltersDirty ? "pending" : "saved"} aria-hidden="true" />
                    {graphFiltersDirty
                      ? "Hay cambios de periodo, sociedad o estado pendientes por aplicar."
                      : "El periodo, la sociedad y los estados visibles ya están aplicados."}
                  </div>
                  <div className="coedash-action-buttons">
                    <button type="button" className="coedash-btn light" onClick={clearGraphFilters} disabled={loading || (!graphFiltersDirty && activeGraphFilterCount === 0)}>
                      Restablecer periodo
                    </button>
                    <button type="button" className="coedash-btn danger" onClick={applyGraphFilters} disabled={loading || !graphFiltersDirty}>
                      <span className="coedash-btn-icon" aria-hidden="true">✓</span>
                      {loading ? "Consultando..." : "Aplicar a estas gráficas"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="coedash-monthly-kpi-grid">
              <MetricCard title="H. funcionales" icon="HF" value={numberText(resumenEstimacionHoras.totalHorasFuncionales, 2)} sub={`Tabla de estimación · ${periodoMensualText(periodoEstadoEstimacion)}`} tone="ok" />
              <MetricCard title="H. estimadas" icon="HE" value={numberText(resumenEstimacionHoras.totalHorasEstimadas, 2)} sub={`Funcionales + ABAP · ${periodoMensualText(periodoEstadoEstimacion)}`} tone="dark" />
              <MetricCard title="Valor OT" icon="$" value={moneyText(resumenEstimacionHoras.valorOt)} sub={`Tabla de estimación · ${periodoMensualText(periodoEstadoEstimacion)}`} tone="money" />
            </div>
          </section>

          <RecibidosVsCerrados rows={payload?.casosRecibidosVsCerrados || []} periodo={payload?.periodosGraficas?.recibidosVsCerrados} />
          <EstadoEstimacionHoras rows={estadoEstimacionHoras} periodo={periodoEstadoEstimacion} />
          <AbapSeguimientoTable rows={detalleAbap} periodo={periodoEstadoEstimacion} />


          <section className="coedash-grid-panels two">
            <BarList title="Cerrados por mes" rows={payload?.cerradosPorMes || []} labelKey="periodo" />
            <HorasModuloTable rows={payload?.horasPorModulo || []} />
            <FacturacionTable rows={payload?.otFacturacion || []} />
          </section>
        </>
      )}
    </div>
  );
}
