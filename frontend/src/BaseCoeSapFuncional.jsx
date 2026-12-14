import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import { jfetch } from "./lib/api";
import "./BaseCoeSapFuncional.css";

const INITIAL_FILTERS = {
  q: "",
  estado: "",
  prioridad: "",
  categoria: "",
  compania: "",
  asignado_a: "",
  fecha_desde: "",
  fecha_hasta: "",
};

const EXCEL_COLUMNS = [
  {
    "key": "ID DE LA SOLICITUD",
    "label": "ID DE LA SOLICITUD",
    "cls": "mono coe-id-cell",
    "width": 170
  },
  {
    "key": "NUMERO",
    "label": "NO CASO SM",
    "cls": "mono",
    "width": 170
  },
  {
    "key": "COMPAÑÍA",
    "label": "CLIENTE / COMPAÑÍA",
    "cls": "",
    "width": 260
  },
  {
    "key": "ASUNTO",
    "label": "ASUNTO",
    "cls": "coe-long-cell",
    "width": 420
  },
  {
    "key": "NOMBRE DEL SOLICITANTE",
    "label": "NOMBRE DEL SOLICITANTE",
    "cls": "",
    "width": 240
  },
  {
    "key": "ASIGNADO A",
    "label": "ASIGNADO A",
    "cls": "",
    "width": 240
  },
  {
    "key": "VENCIMIENTO ANTES DE",
    "label": "VENCIMIENTO ANTES DE",
    "cls": "",
    "width": 176
  },
  {
    "key": "ESTADO",
    "label": "ESTADO",
    "cls": "",
    "width": 176
  },
  {
    "key": "FECHA DE CREACIÓN",
    "label": "FECHA DE CREACIÓN",
    "cls": "",
    "width": 176
  },
  {
    "key": "SITIO",
    "label": "SITIO",
    "cls": "",
    "width": 176
  },
  {
    "key": "PRIORIDAD",
    "label": "PRIORIDAD",
    "cls": "",
    "width": 176
  },
  {
    "key": "GRUPO",
    "label": "GRUPO",
    "cls": "",
    "width": 176
  },
  {
    "key": "CATÁLOGO DE SERVICIOS",
    "label": "CATÁLOGO DE SERVICIOS",
    "cls": "",
    "width": 240
  },
  {
    "key": "SOCIEDAD",
    "label": "SOCIEDAD (ORIGEN)",
    "cls": "",
    "width": 250
  },
  {
    "key": "CATEGORÍA DE SERVICIO",
    "label": "CATEGORÍA DE SERVICIO",
    "cls": "",
    "width": 240
  },
  {
    "key": "CATEGORÍA",
    "label": "CATEGORÍA",
    "cls": "",
    "width": 176
  },
  {
    "key": "SUBCATEGORÍA",
    "label": "SUBCATEGORÍA",
    "cls": "",
    "width": 176
  },
  {
    "key": "ARTÍCULO",
    "label": "ARTÍCULO",
    "cls": "",
    "width": 176
  },
  {
    "key": "IMPACTO",
    "label": "IMPACTO",
    "cls": "",
    "width": 176
  },
  {
    "key": "URGENCIA",
    "label": "URGENCIA",
    "cls": "",
    "width": 176
  },
  {
    "key": "NIVEL",
    "label": "NIVEL",
    "cls": "",
    "width": 176
  },
  {
    "key": "TIPO DE SOLICITUD",
    "label": "TIPO DE SOLICITUD",
    "cls": "",
    "width": 176
  },
  {
    "key": "ESTADO DE LA APROBACIÓN",
    "label": "ESTADO DE LA APROBACIÓN",
    "cls": "",
    "width": 176
  },
  {
    "key": "FECHA DE FINALIZACIÓN",
    "label": "FECHA DE FINALIZACIÓN",
    "cls": "",
    "width": 176
  },
  {
    "key": "CREADO POR",
    "label": "CREADO POR",
    "cls": "",
    "width": 176
  },
  {
    "key": "HORA Y OBSERVACION DE LA ÚLTIMA ACTUALIZACIÓN",
    "label": "HORA Y OBSERVACION DE LA ÚLTIMA ACTUALIZACIÓN",
    "cls": "coe-long-cell",
    "width": 380
  },
  {
    "key": "VENCIDO",
    "label": "VENCIDO",
    "cls": "",
    "width": 176
  },
  {
    "key": "USUARIO SOLICITANTE",
    "label": "USUARIO SOLICITANTE",
    "cls": "",
    "width": 176
  },
  {
    "key": "EN NOMBRE DE",
    "label": "EN NOMBRE DE",
    "cls": "",
    "width": 240
  },
  {
    "key": "RESPUESTA ANTES DE",
    "label": "RESPUESTA ANTES DE",
    "cls": "",
    "width": 176
  },
  {
    "key": "FECHA DE RESOLUCIÓN",
    "label": "FECHA DE RESOLUCIÓN",
    "cls": "",
    "width": 176
  },
  {
    "key": "MODO",
    "label": "MODO",
    "cls": "",
    "width": 176
  },
  {
    "key": "NOMBRE DE LA PLANTILLA",
    "label": "NOMBRE DE LA PLANTILLA",
    "cls": "",
    "width": 240
  },
  {
    "key": "DEPARTAMENTO",
    "label": "DEPARTAMENTO",
    "cls": "",
    "width": 176
  },
  {
    "key": "COSTE TOTAL",
    "label": "COSTE TOTAL",
    "cls": "",
    "width": 176
  },
  {
    "key": "NÚMERO DE ORDEN",
    "label": "NÚMERO DE ORDEN",
    "cls": "",
    "width": 176
  },
  {
    "key": "REFERENCIA DE LA ORDEN",
    "label": "REFERENCIA DE LA ORDEN",
    "cls": "",
    "width": 176
  },
  {
    "key": "DESCRIPCIÓN BREVE DE LA ORDEN",
    "label": "DESCRIPCIÓN BREVE DE LA ORDEN",
    "cls": "coe-long-cell",
    "width": 380
  },
  {
    "key": "TRANSPORTAR A",
    "label": "TRANSPORTAR A",
    "cls": "",
    "width": 176
  },
  {
    "key": "LIBERADORES",
    "label": "LIBERADORES",
    "cls": "",
    "width": 176
  },
  {
    "key": "TIQUETE PROVEEDOR EXTERNO",
    "label": "TIQUETE PROVEEDOR EXTERNO",
    "cls": "",
    "width": 176
  },
  {
    "key": "HORA DE INICIO PROGRAMADA",
    "label": "HORA DE INICIO PROGRAMADA",
    "cls": "",
    "width": 176
  },
  {
    "key": "HORA DE FINALIZACIÓN PROGRAMADA",
    "label": "HORA DE FINALIZACIÓN PROGRAMADA",
    "cls": "",
    "width": 176
  },
  {
    "key": "CORREO ELECTRÓNICO DE LA APROBACIÓN",
    "label": "CORREO ELECTRÓNICO DE LA APROBACIÓN",
    "cls": "",
    "width": 176
  },
  {
    "key": "NUMERO DE ERROR SAP",
    "label": "NUMERO DE ERROR SAP",
    "cls": "",
    "width": 176
  },
  {
    "key": "DATOS DEL TRANSPORTE",
    "label": "DATOS DEL TRANSPORTE",
    "cls": "coe-long-cell",
    "width": 380
  },
  {
    "key": "FECHA DE RESPUESTA",
    "label": "FECHA DE RESPUESTA",
    "cls": "",
    "width": 176
  },
  {
    "key": "TIEMPO ASIGNADO",
    "label": "TIEMPO ASIGNADO",
    "cls": "",
    "width": 240
  },
  {
    "key": "TIENE SOLICITUDES VINCULADAS",
    "label": "TIENE SOLICITUDES VINCULADAS",
    "cls": "",
    "width": 176
  },
  {
    "key": "ES SOLICITUD DE SERVICIO",
    "label": "ES SOLICITUD DE SERVICIO",
    "cls": "",
    "width": 240
  },
  {
    "key": "INCUMPLE EL SLA",
    "label": "INCUMPLE EL SLA",
    "cls": "",
    "width": 176
  }
];

const FOLLOW_UP_KEYS = ["ID DE LA SOLICITUD", "NUMERO", "COMPAÑÍA", "ASUNTO", "ESTADO", "ASIGNADO A", "PRIORIDAD", "FECHA DE CREACIÓN", "VENCIMIENTO ANTES DE", "FECHA DE FINALIZACIÓN", "HORA Y OBSERVACION DE LA ÚLTIMA ACTUALIZACIÓN"];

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

function formatCell(value) {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function formatBool(value) {
  if (value === true) return "Sí";
  if (value === false) return "No";
  return "—";
}

function getStatusClass(value) {
  const s = String(value || "").toUpperCase();

  if (s.includes("RESUELTO") || s.includes("CERRADO") || s.includes("SOLUCIONADO")) {
    return "ok";
  }

  if (s.includes("PENDIENTE") || s.includes("ABIERTO") || s.includes("ASIGNADO")) {
    return "warn";
  }

  if (s.includes("VENCIDO") || s.includes("INCUMPL")) {
    return "danger";
  }

  return "neutral";
}

function getPriorityClass(value) {
  const s = String(value || "").toUpperCase();

  if (s.includes("CRITICA") || s.includes("CRÍTICA") || s.includes("ALTA")) {
    return "danger";
  }

  if (s.includes("MEDIA")) {
    return "warn";
  }

  if (s.includes("BAJA")) {
    return "ok";
  }

  return "neutral";
}

export default function BaseCoeSapFuncional() {
  const [columnOrder, setColumnOrder] = useState("seguimiento");
  const tableScrollRef = useRef(null);
  const topScrollRef = useRef(null);
  const tableColumns = useMemo(() => {
    if (columnOrder === "excel") return EXCEL_COLUMNS;
    const rank = new Map(FOLLOW_UP_KEYS.map((key, index) => [key, index]));
    return [...EXCEL_COLUMNS].sort((a, b) =>
      (rank.get(a.key) ?? FOLLOW_UP_KEYS.length) - (rank.get(b.key) ?? FOLLOW_UP_KEYS.length)
    );
  }, [columnOrder]);
  const tableWidth = tableColumns.reduce((sum, col) => sum + col.width, 0);
  const syncScroll = (event, target) => {
    if (target.current && Math.abs(target.current.scrollLeft - event.currentTarget.scrollLeft) > 1) {
      target.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  };
  const principalInputRef = useRef(null);
  const adicionalInputRef = useRef(null);

  const user = useMemo(() => readStoredUser(), []);
  const rol = String(user?.rol || user?.user?.rol || "").toUpperCase();
  const nombre = user?.nombre || user?.user?.nombre || "";
  const permisos = useMemo(() => normalizePermisos(user), [user]);

  const isAdmin = rol === "ADMIN";
  const canView = isAdmin || permisos.includes("BASE_REGISTRO_VER");
  const canImport = isAdmin || permisos.includes("BASE_REGISTRO_IMPORTAR");

  const [rows, setRows] = useState([]);
  const [filtersOptions, setFiltersOptions] = useState({
    categoria: [],
    prioridad: [],
    estado: [],
    asignado_a: [],
    compania: [],
    subcategoria: [],
    modelo: [],
    impacto: [],
    urgencia: [],
  });

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);
  const [totalPagesApi, setTotalPagesApi] = useState(1);

  const [loading, setLoading] = useState(false);
  const [loadingFilters, setLoadingFilters] = useState(false);
  const [uploadingPrincipal, setUploadingPrincipal] = useState(false);
  const [uploadingAdicional, setUploadingAdicional] = useState(false);

  const totalPages = Math.max(1, Number(totalPagesApi || Math.ceil(total / pageSize) || 1));
  const canPrev = page > 1;
  const canNext = page < totalPages;

  const commonHeaders = useMemo(() => {
    return {
      "X-User-Rol": rol,
      "X-User-Usuario": user?.usuario || user?.user?.usuario || "",
    };
  }, [rol, user]);

  const buildQuery = useCallback(() => {
    const qs = new URLSearchParams();

    qs.set("page", String(page));
    qs.set("page_size", String(pageSize));

    Object.entries(appliedFilters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        qs.set(key, String(value).trim());
      }
    });

    return qs.toString();
  }, [page, pageSize, appliedFilters]);

  const fetchFilters = useCallback(async () => {
    if (!canView) return;

    setLoadingFilters(true);

    try {
      const res = await jfetch("/coe-sap-funcional/filters", {
        method: "GET",
        headers: commonHeaders,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const detail = data?.error || data?.detalle || data?.trace || "";
        throw new Error(
            detail
            ? `${data?.mensaje || "Error procesando archivo"}: ${detail}`
            : data?.mensaje || `HTTP ${res.status}`
        );
        }

      setFiltersOptions({
        categoria: data?.categoria || [],
        prioridad: data?.prioridad || [],
        estado: data?.estado || [],
        asignado_a: data?.asignado_a || [],
        compania: data?.compania || [],
        subcategoria: data?.subcategoria || [],
        modelo: data?.modelo || [],
        impacto: data?.impacto || [],
        urgencia: data?.urgencia || [],
      });
    } catch (error) {
      console.error("Error cargando filtros COE SAP Funcional:", error);
    } finally {
      setLoadingFilters(false);
    }
  }, [canView, commonHeaders]);

  const fetchRows = useCallback(async () => {
    if (!canView) return;

    setLoading(true);

    try {
      const qs = buildQuery();

      const res = await jfetch(`/coe-sap-funcional?${qs}`, {
        method: "GET",
        headers: commonHeaders,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error([data?.mensaje, data?.error].filter(Boolean).join(": ") || `HTTP ${res.status}`);
      }

      setRows(Array.isArray(data?.data) ? data.data : []);
      setTotal(Number(data?.total || 0));
      setTotalPagesApi(Number(data?.total_pages || 1));
    } catch (error) {
      console.error("Error listando COE SAP Funcional:", error);
      setRows([]);
      setTotal(0);
      setTotalPagesApi(1);

      Swal.fire({
        icon: "error",
        title: "No se pudo consultar la base",
        text:
          error?.message ||
          "Revisa que el backend esté activo y que la ruta /coe-sap-funcional exista.",
        confirmButtonColor: "#DA291C",
      });
    } finally {
      setLoading(false);
    }
  }, [canView, commonHeaders, buildQuery]);

  useEffect(() => {
    fetchFilters();
  }, [fetchFilters]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleBuscar = () => {
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const limpiarFiltros = () => {
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const triggerPrincipal = () => {
    if (!canImport) {
      Swal.fire({
        icon: "warning",
        title: "Sin permiso",
        text: "No tienes permiso para importar esta base.",
        confirmButtonColor: "#DA291C",
      });
      return;
    }

    principalInputRef.current?.click();
  };

  const triggerAdicional = () => {
    if (!canImport) {
      Swal.fire({
        icon: "warning",
        title: "Sin permiso",
        text: "No tienes permiso para importar esta base.",
        confirmButtonColor: "#DA291C",
      });
      return;
    }

    adicionalInputRef.current?.click();
  };

  const handleDeleteAll = async () => {
    if (!canImport) {
      Swal.fire({
        icon: "warning",
        title: "Sin permiso",
        text: "No tienes permiso para eliminar la base.",
        confirmButtonColor: "#DA291C",
      });
      return;
    }

    const confirm = await Swal.fire({
      icon: "warning",
      title: "Eliminar base completa",
      html: `
        <p>Esta acción eliminará TODOS los registros de la base.</p>
        <p><b>Esta acción NO se puede deshacer.</b></p>
      `,
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#991b1b",
    });

    if (!confirm.isConfirmed) return;

    try {
      const res = await jfetch("/coe-sap-funcional/delete-all", {
        method: "DELETE",
        headers: commonHeaders,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.mensaje || "Error eliminando los registros");
      }

      await Swal.fire({
        icon: "success",
        title: "Base eliminada",
        text: data?.mensaje || "Todos los registros fueron eliminados.",
        confirmButtonColor: "#008C67",
      });

      setRows([]);
      setTotal(0);

      fetchFilters();
      fetchRows();
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error?.message || "No se pudo eliminar la base.",
        confirmButtonColor: "#DA291C",
      });
    }
  };

  const uploadFile = async (files, tipo) => {
    const archivos = Array.from(files || []);
    if (!archivos.length) return;

    const isPrincipal = tipo === "principal";

    if (isPrincipal) {
      const confirm = await Swal.fire({
        icon: "warning",
        title: "Carga principal",
        text: "Esta acción reemplazará toda la información actual de la base COE SAP.",
        showCancelButton: true,
        confirmButtonText: "Sí, reemplazar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#DA291C",
      });

      if (!confirm.isConfirmed) return;
    }

    const formData = new FormData();
    archivos.forEach(file => formData.append("file", file));

    if (isPrincipal) {
      setUploadingPrincipal(true);
    } else {
      setUploadingAdicional(true);
    }

    try {
      const endpoint = isPrincipal
        ? "/coe-sap-funcional/import-principal"
        : "/coe-sap-funcional/import-adicional";

      let res = await jfetch(endpoint, {
        method: "POST",
        headers: commonHeaders,
        body: formData,
      });

      let data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error([data?.mensaje, data?.error].filter(Boolean).join(": ") || `HTTP ${res.status}`);
      }

      await Swal.fire({
        icon: "success",
        title: "Carga realizada",
        html: `
          <div style="text-align:left">
            <p><b>Mensaje:</b> ${data?.mensaje || "Proceso finalizado"}</p>
            <p><b>Total recibidos:</b> ${data?.total_recibidos ?? "—"}</p>
            <p><b>Insertados:</b> ${data?.insertados ?? "—"}</p>
            <p><b>Continuaciones de texto recuperadas:</b> ${data?.filas_continuacion_recuperadas ?? 0}</p>
            <p><b>Filas repetidas conservadas:</b> ${data?.filas_repetidas_conservadas ?? 0}</p>
            ${
              data?.actualizados !== undefined
                ? `<p><b>Actualizados:</b> ${data.actualizados}</p>`
                : ""
            }
          </div>
        `,
        confirmButtonColor: "#008C67",
      });

      if (principalInputRef.current) principalInputRef.current.value = "";
      if (adicionalInputRef.current) adicionalInputRef.current.value = "";

      fetchFilters();
      fetchRows();
    } catch (error) {
      console.error("Error importando COE SAP Funcional:", error);

      Swal.fire({
        icon: "error",
        title: "Error en la carga",
        text: error?.message || "No se pudo procesar el archivo.",
        confirmButtonColor: "#DA291C",
      });
    } finally {
      setUploadingPrincipal(false);
      setUploadingAdicional(false);
    }
  };

  const renderSelect = (label, field, options) => (
    <label className="coe-filter">
      <span>{label}</span>
      <select
        value={filters[field]}
        onChange={(e) => handleFilterChange(field, e.target.value)}
        disabled={loadingFilters}
      >
        <option value="">Todos</option>
        {(options || []).map((item) => (
          <option key={`${field}-${item}`} value={item}>
            {item}
          </option>
        ))}
      </select>
    </label>
  );

  if (!canView) {
    return (
      <div className="coe-page">
        <div className="coe-access-card">
          <div className="coe-access-icon">🔒</div>
          <h2>Acceso restringido</h2>
          <p>Necesitas el permiso BASE_REGISTRO_VER para consultar esta información.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="coe-page">
      <section className="coe-hero">
        <div>
          <span className="coe-eyebrow">Base principal</span>
          <h1>BASE DE REGISTRO DE INFORMACION COE SAP</h1>
          <p>
            Consulta, filtra y carga información principal o adicional desde archivos
            Excel o CSV.
          </p>
        </div>

        <div className="coe-hero-stats">
          <div className="coe-stat">
            <span>Total registros</span>
            <strong>{total.toLocaleString("es-CO")}</strong>
          </div>
          <div className="coe-stat">
            <span>Usuario</span>
            <strong>{nombre || "Usuario"}</strong>
          </div>
        </div>
      </section>

      <section className="coe-upload-grid">

        <article className="coe-upload-card principal">
          <div className="coe-upload-icon">📌</div>

          <div>
            <h3>Carga principal</h3>
            <p>
              Acepta SM, PROINDESA o la base unificada. Puedes seleccionar varios archivos; se validan juntos y reemplazan la base actual.
            </p>
          </div>

          <input
            ref={principalInputRef}
            type="file"
            accept=".xlsx,.xlsm,.xls,.csv"
            style={{ display: "none" }}
            multiple
            onChange={(e) => uploadFile(e.target.files, "principal")}
          />

          <button
            type="button"
            className="coe-btn danger"
            onClick={triggerPrincipal}
            disabled={uploadingPrincipal || uploadingAdicional}
          >
            {uploadingPrincipal ? "Cargando..." : "Cargar principal"}
          </button>
        </article>

        <article className="coe-upload-card adicional">
          <div className="coe-upload-icon">➕</div>

          <div>
            <h3>Carga adicional</h3>
            <p>
              Agrega todas las filas de SM, PROINDESA o la base unificada. Cada fila crea un registro independiente, aunque repita el Número.
            </p>
          </div>

          <input
            ref={adicionalInputRef}
            type="file"
            accept=".xlsx,.xlsm,.xls,.csv"
            style={{ display: "none" }}
            multiple
            onChange={(e) => uploadFile(e.target.files, "adicional")}
          />

          <button
            type="button"
            className="coe-btn dark"
            onClick={triggerAdicional}
            disabled={uploadingPrincipal || uploadingAdicional}
          >
            {uploadingAdicional ? "Cargando..." : "Cargar adicional"}
          </button>
        </article>

        <article className="coe-upload-card delete">
          <div className="coe-upload-icon">🗑️</div>

          <div>
            <h3>Vaciar base</h3>
            <p>
              Elimina completamente el contenido actual para cargar una nueva base.
            </p>
          </div>

          <button
            type="button"
            className="coe-btn delete"
            onClick={handleDeleteAll}
            disabled={uploadingPrincipal || uploadingAdicional}
          >
            Borrar base completa
          </button>
        </article>

      </section>

      <section className="coe-card coe-filters-card">
        <div className="coe-card-head">
          <div>
            <h2>Filtros de consulta</h2>
            <p>Busca por número, título, asignado, compañía, estado o rango de fechas.</p>
          </div>

          <button className="coe-btn ghost" type="button" onClick={limpiarFiltros}>
            Limpiar
          </button>
        </div>

        <div className="coe-filters-grid">
          <label className="coe-filter search">
            <span>Búsqueda general</span>
            <input
              type="text"
              value={filters.q}
              placeholder="Número, título, contacto, compañía..."
              onChange={(e) => handleFilterChange("q", e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleBuscar();
              }}
            />
          </label>

          {renderSelect("Estado", "estado", filtersOptions.estado)}
          {renderSelect("Prioridad", "prioridad", filtersOptions.prioridad)}
          {renderSelect("Categoría", "categoria", filtersOptions.categoria)}
          {renderSelect("Compañía", "compania", filtersOptions.compania)}
          {renderSelect("Asignado a", "asignado_a", filtersOptions.asignado_a)}

          <label className="coe-filter">
            <span>Fecha desde</span>
            <input
              type="date"
              value={filters.fecha_desde}
              onChange={(e) => handleFilterChange("fecha_desde", e.target.value)}
            />
          </label>

          <label className="coe-filter">
            <span>Fecha hasta</span>
            <input
              type="date"
              value={filters.fecha_hasta}
              onChange={(e) => handleFilterChange("fecha_hasta", e.target.value)}
            />
          </label>
        </div>

        <div className="coe-actions">
          <button className="coe-btn danger" type="button" onClick={handleBuscar} disabled={loading}>
            {loading ? "Buscando..." : "Buscar"}
          </button>

          <button className="coe-btn light" type="button" onClick={limpiarFiltros} disabled={loading}>
            Restablecer
          </button>
        </div>
      </section>

      <section className="coe-card coe-table-card">
        <div className="coe-table-head">
          <div>
            <h2>Información cargada</h2>
            <p>
              Total: <b>{total.toLocaleString("es-CO")}</b> registros • Página{" "}
              <b>{page}</b> de <b>{totalPages}</b>
            </p>
          </div>

          <div className="coe-page-size">
            <span>Mostrar</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPage(1);
                setPageSize(Number(e.target.value));
              }}
            >
              {[25, 50, 100, 200, 500, 1000].map((n) => (
                <option key={n} value={n}>
                  {n}/página
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="coe-table-tools">
          <label htmlFor="coe-column-order">Orden de columnas
            <select id="coe-column-order" value={columnOrder} onChange={(event) => setColumnOrder(event.target.value)}>
              <option value="seguimiento">Seguimiento de casos</option>
              <option value="excel">Orden del Excel</option>
            </select>
          </label>
          <p>Desplaza horizontalmente para ver todos los campos. Despliega los textos largos para leerlos completos.</p>
        </div>
        <div className="coe-top-scroll" ref={topScrollRef} onScroll={(event) => syncScroll(event, tableScrollRef)} tabIndex={0} role="region" aria-label="Desplazamiento horizontal superior">
          <div style={{ width: tableWidth, height: 1 }} />
        </div>
        <div className="coe-table-wrap" ref={tableScrollRef} onScroll={(event) => syncScroll(event, topScrollRef)} tabIndex={0} role="region" aria-label="Casos COE SAP, tabla desplazable">
          <table className="coe-table" style={{ width: tableWidth, minWidth: tableWidth }}>
            <colgroup>
              {tableColumns.map((col) => (
                <col key={col.key} style={{ width: col.width }} />
              ))}
            </colgroup>

            <thead>
              <tr>
                {tableColumns.map((col) => (
                  <th key={col.key} scope="col" className={col.key === "ID DE LA SOLICITUD" ? "coe-id-cell" : undefined}>{col.label}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={tableColumns.length} className="coe-empty">
                    <div className="coe-loader" />
                    Cargando información...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length} className="coe-empty">
                    No hay información para mostrar.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={`${row.id || row.numero || "row"}-${index}`}>
                    {tableColumns.map((col) => {
                      const value = row[col.key];

                      if (['VENCIDO', 'TIENE SOLICITUDES VINCULADAS', 'ES SOLICITUD DE SERVICIO', 'INCUMPLE EL SLA'].includes(col.key)) {
                        const boolValue = formatBool(value);
                        return (
                          <td key={col.key} className="center">
                            <span
                              className={`coe-mini-pill ${
                                value === true ? "danger" : value === false ? "ok" : "neutral"
                              }`}
                            >
                              {boolValue}
                            </span>
                          </td>
                        );
                      }

                      if (col.key === "ESTADO") {
                        return (
                          <td key={col.key}>
                            <span className={`coe-pill ${getStatusClass(value)}`}>
                              {formatCell(value)}
                            </span>
                          </td>
                        );
                      }

                      if (col.key === "PRIORIDAD") {
                        return (
                          <td key={col.key}>
                            <span className={`coe-pill ${getPriorityClass(value)}`}>
                              {formatCell(value)}
                            </span>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={col.key}
                          className={col.cls || ""}
                          title={col.cls?.includes("clip") ? formatCell(value) : undefined}
                        >
                          {col.cls === "coe-long-cell" && formatCell(value).length > 180 ? (
                            <details className="coe-cell-details">
                              <summary><span>{formatCell(value).slice(0, 180)}…</span><em>Ver texto completo</em></summary>
                              <div>{formatCell(value)}</div>
                            </details>
                          ) : <span className="coe-cell-text">{formatCell(value)}</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="coe-pager">
          <button
            className="coe-btn icon"
            type="button"
            onClick={() => setPage(1)}
            disabled={!canPrev || loading}
          >
            ⏮
          </button>

          <button
            className="coe-btn icon"
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={!canPrev || loading}
          >
            ◀
          </button>

          <span>
            Página <b>{page}</b> de <b>{totalPages}</b>
          </span>

          <button
            className="coe-btn icon"
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={!canNext || loading}
          >
            ▶
          </button>

          <button
            className="coe-btn icon"
            type="button"
            onClick={() => setPage(totalPages)}
            disabled={!canNext || loading}
          >
            ⏭
          </button>
        </div>
      </section>
    </div>
  );
}