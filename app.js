const usuarioActivo = localStorage.getItem("sesion_usuario_activa") || "usuario.demo";

const STORAGE_KEY = `portal_asistencia_registros_${usuarioActivo}`;
const ESTADO_KEY = `portal_asistencia_estado_${usuarioActivo}`;

const usuarioTagEl = document.getElementById("usuarioTag");
const infoEmailEl = document.getElementById("infoEmail");
const btnSalirEl = document.getElementById("btnSalir");
const relojGrandeEl = document.getElementById("relojGrande");
const fechaLargaEl = document.getElementById("fechaLarga");
const ultimoEstadoEl = document.getElementById("ultimoEstado");
const ultimoFechaHoraEl = document.getElementById("ultimoFechaHora");
const btnMarcarEl = document.getElementById("btnMarcar");
const textoBotonEl = document.getElementById("textoBoton");
const panelBoxEl = document.querySelector(".panel-box");
const moduleCards = document.querySelectorAll(".module-card");

// Elementos del modal
const modalMarcacionEl = document.getElementById("modalMarcacion");
const modalTituloEl = document.getElementById("modalTitulo");
const modalSubtituloEl = document.getElementById("modalSubtitulo");
const formMarcacionEl = document.getElementById("formMarcacion");
const inputUbicacionEl = document.getElementById("inputUbicacion");
const btnObtenerUbicacionEl = document.getElementById("btnObtenerUbicacion");
const estadoGPSEl = document.getElementById("estadoGPS");
const grupoMotivoEl = document.getElementById("grupoMotivo");
const inputMotivoEl = document.getElementById("inputMotivo");
const errorModalEl = document.getElementById("errorModal");
const btnCancelarModalEl = document.getElementById("btnCancelarModal");

let vistaActual = "registro";
let tipoMarcacionPendiente = null; // "INGRESO" | "SALIDA"

if (usuarioTagEl) usuarioTagEl.textContent = `(${usuarioActivo})`;
if (infoEmailEl) infoEmailEl.textContent = `${usuarioActivo}@ejemplo.com`;

if (btnSalirEl) {
  btnSalirEl.addEventListener("click", () => {
    localStorage.removeItem("sesion_usuario_activa");
    window.location.href = "index.html";
  });
}

function actualizarReloj() {
  const ahora = new Date();
  const hh = String(ahora.getHours()).padStart(2, "0");
  const mm = String(ahora.getMinutes()).padStart(2, "0");
  if (relojGrandeEl) relojGrandeEl.textContent = `${hh}:${mm}`;

  const fechaTexto = ahora.toLocaleDateString("es-EC", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  if (fechaLargaEl) {
    fechaLargaEl.textContent = fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1);
  }
}

function obtenerEstadoActual() {
  return localStorage.getItem(ESTADO_KEY) || "SALIDA";
}

function guardarEstadoActual(estado) {
  localStorage.setItem(ESTADO_KEY, estado);
}

function obtenerRegistros() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function guardarRegistros(registros) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(registros));
}

function refrescarEstadoLateral() {
  const estado = obtenerEstadoActual();
  const registros = obtenerRegistros();

  if (estado === "SALIDA") {
    ultimoEstadoEl.textContent = "Salida de Jornada";
    ultimoEstadoEl.className = "estado-salida";
    textoBotonEl.textContent = "REGISTRAR INGRESO JORNADA";
    btnMarcarEl.classList.remove("salida-mode");
  } else {
    ultimoEstadoEl.textContent = "Ingreso de Jornada";
    ultimoEstadoEl.className = "estado-ingreso";
    textoBotonEl.textContent = "REGISTRAR SALIDA JORNADA";
    btnMarcarEl.classList.add("salida-mode");
  }

  if (registros.length > 0) {
    const ultimo = registros[registros.length - 1];
    ultimoFechaHoraEl.textContent = `${ultimo.fechaCorta} - ${ultimo.hora12}`;
  } else {
    ultimoFechaHoraEl.textContent = "Sin registros previos";
  }
}

// Geolocalización actual del navegador
function detectarUbicacionActual() {
  if (!navigator.geolocation) {
    estadoGPSEl.textContent = "Tu navegador no soporta GPS. Escribe la ubicación manualmente.";
    return;
  }

  estadoGPSEl.textContent = "Obteniendo ubicación actual...";

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude.toFixed(5);
      const lon = pos.coords.longitude.toFixed(5);
      let ubicacionTexto = `Lat ${lat}, Lon ${lon}`;

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data.display_name) {
            ubicacionTexto = `${data.display_name.split(",").slice(0, 3).join(",")} (${lat}, ${lon})`;
          }
        }
      } catch {
        // Si no hay internet para geocodificación inversa, se quedan las coordenadas
      }

      inputUbicacionEl.value = ubicacionTexto;
      estadoGPSEl.textContent = "Ubicación actual detectada.";
    },
    () => {
      estadoGPSEl.textContent = "No se pudo obtener GPS automáticamente. Ingresa tu ubicación.";
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function abrirModalMarcacion() {
  const estadoActual = obtenerEstadoActual();
  tipoMarcacionPendiente = estadoActual === "SALIDA" ? "INGRESO" : "SALIDA";

  errorModalEl.textContent = "";
  inputUbicacionEl.value = "";
  inputMotivoEl.value = "";

  if (tipoMarcacionPendiente === "SALIDA") {
    modalTituloEl.textContent = "Registrar Salida de Jornada";
    modalSubtituloEl.textContent = "Indica tu ubicación actual y el motivo de salida (obligatorios).";
    grupoMotivoEl.hidden = false;
    inputMotivoEl.required = true;
  } else {
    modalTituloEl.textContent = "Registrar Ingreso de Jornada";
    modalSubtituloEl.textContent = "Confirma o ingresa tu ubicación actual para marcar entrada.";
    grupoMotivoEl.hidden = true;
    inputMotivoEl.required = false;
  }

  modalMarcacionEl.hidden = false;
  detectarUbicacionActual();
  setTimeout(() => inputUbicacionEl.focus(), 50);
}

function cerrarModalMarcacion() {
  modalMarcacionEl.hidden = true;
  tipoMarcacionPendiente = null;
}

function guardarMarcacionConfirmada(e) {
  e.preventDefault();

  const ubicacion = inputUbicacionEl.value.trim();
  const motivo = inputMotivoEl.value.trim();

  if (!ubicacion) {
    errorModalEl.textContent = "La ubicación actual es obligatoria.";
    inputUbicacionEl.focus();
    return;
  }

  if (tipoMarcacionPendiente === "SALIDA" && !motivo) {
    errorModalEl.textContent = "Debes indicar el motivo de salida para continuar.";
    inputMotivoEl.focus();
    return;
  }

  const ahora = new Date();
  const registros = obtenerRegistros();
  const fechaCorta = ahora.toLocaleDateString("es-EC").replaceAll("/", "-");
  const hora12 = ahora.toLocaleTimeString("es-EC", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });

  let mensaje = "";

  if (tipoMarcacionPendiente === "INGRESO") {
    registros.push({
      tipo: "Ingreso de Jornada",
      fechaCorta,
      hora12,
      timestamp: ahora.getTime(),
      horasJornada: null,
      ubicacion,
      motivo: "-"
    });
    guardarRegistros(registros);
    guardarEstadoActual("INGRESO");
    mensaje = `Ingreso registrado a las ${hora12} en ${ubicacion}.`;
  } else {
    let horasTexto = "-";
    for (let i = registros.length - 1; i >= 0; i--) {
      if (registros[i].tipo === "Ingreso de Jornada" && registros[i].timestamp) {
        const diffHoras = (ahora.getTime() - registros[i].timestamp) / (1000 * 60 * 60);
        horasTexto = `${diffHoras.toFixed(2)} hrs`;
        break;
      }
    }

    registros.push({
      tipo: "Salida de Jornada",
      fechaCorta,
      hora12,
      timestamp: ahora.getTime(),
      horasJornada: horasTexto,
      ubicacion,
      motivo
    });
    guardarRegistros(registros);
    guardarEstadoActual("SALIDA");
    mensaje = `Salida registrada a las ${hora12} (${horasTexto}) — Motivo: ${motivo}.`;
  }

  cerrarModalMarcacion();
  refrescarEstadoLateral();
  renderVista(vistaActual, mensaje);
}

function renderVista(vista, mensajeFeedback = "") {
  vistaActual = vista;
  const registros = obtenerRegistros();

  moduleCards.forEach((card) => {
    card.classList.toggle("active-card", card.dataset.view === vista);
  });

  if (vista === "rol") {
    panelBoxEl.innerHTML = `
      <div class="panel-header">
        <h3>Consulta de Rol de Pagos</h3>
        <div class="panel-actions">
          <button type="button" id="btnDescargarRol" class="btn-secondary">Descargar Rol (CSV)</button>
        </div>
      </div>
      <p class="feedback-msg">${mensajeFeedback}</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Período</th>
              <th>Sueldo Base</th>
              <th>Ingresos Extra</th>
              <th>Total Descuentos</th>
              <th>Neto a Recibir</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Diciembre 2026</td>
              <td>$850.00</td>
              <td>$45.00</td>
              <td>$80.33</td>
              <td><strong>$814.67</strong></td>
              <td><span class="badge badge-green">Disponible</span></td>
            </tr>
            <tr>
              <td>Noviembre 2026</td>
              <td>$850.00</td>
              <td>$0.00</td>
              <td>$80.33</td>
              <td><strong>$769.67</strong></td>
              <td><span class="badge badge-blue">Pagado</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("btnDescargarRol").addEventListener("click", () => {
      descargarArchivo(
        `rol_pagos_${usuarioActivo}.csv`,
        "Periodo,Sueldo_Base,Ingresos_Extra,Descuentos,Neto\nDiciembre 2026,850.00,45.00,80.33,814.67\nNoviembre 2026,850.00,0.00,80.33,769.67"
      );
    });
    return;
  }

  if (vista === "descuento") {
    panelBoxEl.innerHTML = `
      <div class="panel-header">
        <h3>Detalle de Descuentos</h3>
      </div>
      <p class="feedback-msg">${mensajeFeedback}</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Fecha</th>
              <th>Detalle</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Aporte Personal (9.45%)</strong></td>
              <td>15-12-2026</td>
              <td>Deducción mensual de ley</td>
              <td>$80.33</td>
            </tr>
            <tr>
              <td><strong>Atrasos / Faltas</strong></td>
              <td>15-12-2026</td>
              <td>Sin novedades registradas</td>
              <td>$0.00</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
    return;
  }

  const titulo = vista === "registro"
    ? "Registro de Asistencia - Marcas Recientes"
    : "Historial Completo de Asistencias";

  const filasHTML = registros.length
    ? registros
        .slice()
        .reverse()
        .map(
          (r) => `
          <tr>
            <td><strong>${r.tipo}</strong></td>
            <td>${r.fechaCorta}</td>
            <td>${r.hora12}</td>
            <td>${r.horasJornada ?? "-"}</td>
            <td>${r.ubicacion || "-"}</td>
            <td>${r.motivo || "-"}</td>
          </tr>
        `
        )
        .join("")
    : `<tr><td colspan="6" style="text-align:center; color:#64748b;">Aún no hay marcas registradas. Presiona el botón para marcar.</td></tr>`;

  panelBoxEl.innerHTML = `
    <div class="panel-header">
      <h3>${titulo}</h3>
      <div class="panel-actions">
        <button type="button" id="btnExportar" class="btn-secondary">Exportar CSV</button>
        <button type="button" id="btnReset" class="btn-ghost">Limpiar</button>
      </div>
    </div>
    <p id="mensajeEstado" class="feedback-msg">${mensajeFeedback}</p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Tipo</th>
            <th>Fecha</th>
            <th>Hora</th>
            <th>Horas Jornada</th>
            <th>Ubicación</th>
            <th>Motivo</th>
          </tr>
        </thead>
        <tbody>${filasHTML}</tbody>
      </table>
    </div>
  `;

  document.getElementById("btnExportar").addEventListener("click", exportarCSV);
  document.getElementById("btnReset").addEventListener("click", limpiarHistorial);
}

function descargarArchivo(nombreArchivo, contenido) {
  const blob = new Blob(["\uFEFF" + contenido], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  a.click();
  URL.revokeObjectURL(url);
}

function exportarCSV() {
  const registros = obtenerRegistros();
  if (!registros.length) {
    renderVista(vistaActual, "No hay registros para exportar.");
    return;
  }

  const filas = [
    ["Usuario", "Tipo", "Fecha", "Hora", "Horas_Jornada", "Ubicacion", "Motivo"],
    ...registros.map((r) => [
      usuarioActivo,
      r.tipo,
      r.fechaCorta,
      r.hora12,
      r.horasJornada || "",
      r.ubicacion || "",
      r.motivo || ""
    ])
  ];

  const csv = filas
    .map((f) => f.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
    .join("\n");

  descargarArchivo(`asistencia_${usuarioActivo}.csv`, csv);
}

function limpiarHistorial() {
  if (confirm("¿Seguro que deseas borrar el historial guardado en este navegador?")) {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ESTADO_KEY);
    refrescarEstadoLateral();
    renderVista(vistaActual, "Historial limpiado correctamente.");
  }
}

if (btnMarcarEl) btnMarcarEl.addEventListener("click", abrirModalMarcacion);
if (btnCancelarModalEl) btnCancelarModalEl.addEventListener("click", cerrarModalMarcacion);
if (btnObtenerUbicacionEl) btnObtenerUbicacionEl.addEventListener("click", detectarUbicacionActual);
if (formMarcacionEl) formMarcacionEl.addEventListener("submit", guardarMarcacionConfirmada);

moduleCards.forEach((card) => {
  card.addEventListener("click", () => {
    renderVista(card.dataset.view);
  });
});

actualizarReloj();
setInterval(actualizarReloj, 1000);
refrescarEstadoLateral();
renderVista("registro");