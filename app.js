const usuarioActivo =
  localStorage.getItem("sesion_usuario_activa") ||
  localStorage.getItem("usuario_activo") ||
  "usuario.demo";

const CLAVE_USUARIOS_CREADOS = "portal_usuarios_creados_v1";

function obtenerListaUsuariosCreados() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_USUARIOS_CREADOS) || "[]");
  } catch (_) {
    return [];
  }
}

function obtenerPerfilActivo() {
  try {
    const raw = localStorage.getItem("portal_perfil_activo");
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && (!parsed.usuario || parsed.usuario.toLowerCase() === usuarioActivo.toLowerCase())) {
      return parsed;
    }
  } catch (_) {}

  try {
    const lista = obtenerListaUsuariosCreados();
    const encontrado = lista.find(
      (u) => (u.usuario || "").toLowerCase() === usuarioActivo.toLowerCase()
    );
    if (encontrado) return encontrado;
  } catch (_) {}

  if (usuarioActivo.toLowerCase() === "admin") {
    return {
      usuario: "admin",
      nombreCompleto: "COLABORADOR DE PRUEBA",
      correo: "admin@ejemplo.com",
      area: "SOPORTE",
      fechaAfiliacion: "2026-01-01"
    };
  }

  return {
    usuario: usuarioActivo,
    nombreCompleto: usuarioActivo.toUpperCase(),
    correo: `${usuarioActivo}@ejemplo.com`,
    area: "GENERAL",
    fechaAfiliacion: "2026-01-01"
  };
}

function actualizarUsuarioPorAdmin(usuarioTarget, nuevaArea, nuevaClave) {
  const lista = obtenerListaUsuariosCreados();
  const userNorm = (usuarioTarget || "").trim().toLowerCase();
  if (!userNorm) {
    return { ok: false, msg: "Selecciona un usuario válido." };
  }

  const idx = lista.findIndex((u) => (u.usuario || "").toLowerCase() === userNorm);
  if (idx === -1) {
    return {
      ok: false,
      msg: "Solo se pueden editar usuarios creados desde el registro (el usuario 'admin' base no se edita aquí)."
    };
  }

  const areaLimpia = (nuevaArea || "").trim().toUpperCase();
  const claveLimpia = nuevaClave || "";

  if (areaLimpia) {
    lista[idx].area = areaLimpia;
  }
  if (claveLimpia.trim().length > 0) {
    lista[idx].clave = claveLimpia;
  }

  localStorage.setItem(CLAVE_USUARIOS_CREADOS, JSON.stringify(lista));

  try {
    const activoRaw = localStorage.getItem("portal_perfil_activo");
    const activoObj = activoRaw ? JSON.parse(activoRaw) : null;
    if (activoObj && (activoObj.usuario || "").toLowerCase() === userNorm) {
      localStorage.setItem("portal_perfil_activo", JSON.stringify(lista[idx]));
    }
  } catch (_) {}

  return {
    ok: true,
    msg: `Datos actualizados para "${lista[idx].usuario}" (Área: ${lista[idx].area}${
      claveLimpia.trim().length > 0 ? ", clave cambiada" : ""
    }).`
  };
}

const perfilActivo = obtenerPerfilActivo();
const esAdmin = usuarioActivo.trim().toLowerCase() === "admin";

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

function aplicarDatosPerfilEnDOM() {
  if (usuarioTagEl) usuarioTagEl.textContent = `(${usuarioActivo})`;
  if (infoEmailEl) infoEmailEl.textContent = perfilActivo.correo || `${usuarioActivo}@ejemplo.com`;

  const elNombre =
    document.getElementById("nombreColaborador") ||
    document.getElementById("usuarioNombre") ||
    document.getElementById("infoNombre");
  if (elNombre && perfilActivo.nombreCompleto) {
    elNombre.textContent = perfilActivo.nombreCompleto;
  }

  const elArea =
    document.getElementById("infoArea") ||
    document.getElementById("areaColaborador") ||
    document.getElementById("usuarioArea");
  if (elArea && perfilActivo.area) {
    elArea.textContent = perfilActivo.area;
  }

  const elFechaAf =
    document.getElementById("infoFechaAfiliacion") || document.getElementById("fechaAfiliacion");
  if (elFechaAf && perfilActivo.fechaAfiliacion) {
    elFechaAf.textContent = perfilActivo.fechaAfiliacion;
  }

  // Respaldo si el HTML no tiene IDs en nombre o área
  document.querySelectorAll("*").forEach((el) => {
    if (el.children.length > 0) return;
    const txt = (el.textContent || "").trim();

    if (/^COLABORADOR DE PRUEBA$/i.test(txt) && perfilActivo.nombreCompleto) {
      el.textContent = perfilActivo.nombreCompleto;
    }
    if (txt === "SOPORTE" && perfilActivo.area) {
      el.textContent = perfilActivo.area;
    }
  });
}

aplicarDatosPerfilEnDOM();

if (btnSalirEl) {
  btnSalirEl.addEventListener("click", () => {
    localStorage.removeItem("sesion_usuario_activa");
    localStorage.removeItem("usuario_activo");
    localStorage.removeItem("portal_perfil_activo");
    window.location.href = "index.html";
  });
}

let vistaActual = "registro";
let modoGestionEmpleados = false;
let tipoMarcacionPendiente = null; // "INGRESO" | "SALIDA"

function obtenerFechaCortaHoy() {
  return new Date().toLocaleDateString("es-EC").replaceAll("/", "-");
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

function obtenerTodosLosRegistrosTrabajadores() {
  const mapaPerfiles = {};

  try {
    const creados = obtenerListaUsuariosCreados();
    creados.forEach((u) => {
      if (u && u.usuario) {
        mapaPerfiles[u.usuario.toLowerCase()] = u;
      }
    });
  } catch (_) {}

  mapaPerfiles["admin"] = {
    usuario: "admin",
    nombreCompleto: "COLABORADOR DE PRUEBA",
    area: "SOPORTE"
  };

  const todos = [];
  const prefijo = "portal_asistencia_registros_";

  for (let i = 0; i < localStorage.length; i++) {
    const clave = localStorage.key(i);
    if (!clave || !clave.startsWith(prefijo)) continue;

    const userKey = clave.slice(prefijo.length);
    let lista = [];
    try {
      lista = JSON.parse(localStorage.getItem(clave) || "[]");
    } catch (_) {
      lista = [];
    }

    const perfil = mapaPerfiles[userKey.toLowerCase()] || {};
    const nombreTrabajador = perfil.nombreCompleto || userKey;
    const areaTrabajador = perfil.area || "-";

    lista.forEach((r) => {
      todos.push({
        ...r,
        usuario: userKey,
        trabajador: nombreTrabajador,
        area: areaTrabajador
      });
    });
  }

  return todos.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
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
    card.classList.toggle("active-card", !modoGestionEmpleados && card.dataset.view === vista);
  });

  if (esAdmin && modoGestionEmpleados) {
    const usuariosDisponibles = obtenerListaUsuariosCreados();
    const opcionesHTML = usuariosDisponibles.length
      ? usuariosDisponibles
          .map(
            (u) =>
              `<option value="${u.usuario}" data-area="${u.area || ""}">${
                u.nombreCompleto || u.usuario
              } (${u.usuario}) — ${u.area || "-"}</option>`
          )
          .join("")
      : `<option value="">No hay empleados creados aún</option>`;

    panelBoxEl.innerHTML = `
      <div class="admin-section-header">
        <h3>Gestión de Empleados (Área, Clave o Borrar)</h3>
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="admin-count-pill">${usuariosDisponibles.length} empleados</span>
          <button type="button" id="btnVolverAsistenciasAdmin" class="btn-ghost">← Volver</button>
        </div>
      </div>
      <form id="formGestionUsuarioAdmin" class="admin-form-grid">
        <div class="admin-field">
          <label for="selUsuarioAdmin">Empleado</label>
          <select id="selUsuarioAdmin">
            ${opcionesHTML}
          </select>
        </div>
        <div class="admin-field">
          <label for="inputNuevaAreaAdmin">Nueva Área</label>
          <input type="text" id="inputNuevaAreaAdmin" placeholder="Ej. SISTEMAS / AVANCE" />
        </div>
        <div class="admin-field">
          <label for="inputNuevaClaveAdmin">Nueva Clave (opcional)</label>
          <input type="password" id="inputNuevaClaveAdmin" placeholder="Dejar vacío si no cambia" />
        </div>
        <div class="admin-field">
          <label style="opacity:0; user-select:none;">Acciones</label>
          <div class="admin-actions-row" style="margin-top:0; justify-content:stretch;">
            <button type="button" id="btnBorrarEmpleadoAdmin" class="btn-danger-outline" style="flex:1;">Borrar empleado</button>
            <button type="submit" class="btn-secondary" style="flex:1; padding:10px 14px;">Guardar cambios</button>
          </div>
        </div>
      </form>
      <p id="msgGestionUsuarioAdmin" class="feedback-msg" style="margin-top:10px;">${mensajeFeedback}</p>
    `;

    const btnVolverEl = document.getElementById("btnVolverAsistenciasAdmin");
    if (btnVolverEl) {
      btnVolverEl.addEventListener("click", () => {
        modoGestionEmpleados = false;
        const btnToggle = document.getElementById("btnToggleGestionAdmin");
        if (btnToggle) btnToggle.classList.remove("is-open");
        renderVista(vistaActual);
      });
    }

    const selUsuarioEl = document.getElementById("selUsuarioAdmin");
    const inputNuevaAreaEl = document.getElementById("inputNuevaAreaAdmin");
    const inputNuevaClaveEl = document.getElementById("inputNuevaClaveAdmin");
    const btnBorrarEmpleadoEl = document.getElementById("btnBorrarEmpleadoAdmin");
    const formGestionEl = document.getElementById("formGestionUsuarioAdmin");
    const msgGestionEl = document.getElementById("msgGestionUsuarioAdmin");

    function sincronizarAreaSeleccionada() {
      if (!selUsuarioEl || !inputNuevaAreaEl) return;
      const opt = selUsuarioEl.options[selUsuarioEl.selectedIndex];
      inputNuevaAreaEl.value = opt ? opt.dataset.area || "" : "";
    }

    if (selUsuarioEl) {
      sincronizarAreaSeleccionada();
      selUsuarioEl.addEventListener("change", sincronizarAreaSeleccionada);
    }

    if (formGestionEl) {
      formGestionEl.addEventListener("submit", (e) => {
        e.preventDefault();
        const userSel = selUsuarioEl ? selUsuarioEl.value : "";
        const areaVal = inputNuevaAreaEl ? inputNuevaAreaEl.value : "";
        const claveVal = inputNuevaClaveEl ? inputNuevaClaveEl.value : "";

        const res = actualizarUsuarioPorAdmin(userSel, areaVal, claveVal);
        if (msgGestionEl) {
          msgGestionEl.style.color = res.ok ? "#059669" : "#dc2626";
          msgGestionEl.textContent = res.msg;
        }

        if (res.ok) {
          if (inputNuevaClaveEl) inputNuevaClaveEl.value = "";
          renderVista(vistaActual, res.msg);
        }
      });
    }

    if (btnBorrarEmpleadoEl) {
      btnBorrarEmpleadoEl.addEventListener("click", () => {
        const userSel = (selUsuarioEl ? selUsuarioEl.value : "").trim();
        if (!userSel) {
          if (msgGestionEl) {
            msgGestionEl.style.color = "#dc2626";
            msgGestionEl.textContent = "Selecciona un empleado para borrar.";
          }
          return;
        }

        if (!confirm(`¿Seguro que deseas borrar al empleado "${userSel}" y sus marcas de asistencia?`)) {
          return;
        }

        const listaActual = obtenerListaUsuariosCreados().filter(
          (u) => (u.usuario || "").toLowerCase() !== userSel.toLowerCase()
        );
        localStorage.setItem(CLAVE_USUARIOS_CREADOS, JSON.stringify(listaActual));
        localStorage.removeItem(`portal_asistencia_registros_${userSel}`);
        localStorage.removeItem(`portal_asistencia_estado_${userSel}`);

        renderVista(vistaActual, `Empleado "${userSel}" eliminado correctamente.`);
      });
    }

    return;
  }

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

  const hoyCorta = obtenerFechaCortaHoy();
  const registrosVista =
    vista === "registro"
      ? registros.filter((r) => r.fechaCorta === hoyCorta)
      : registros;

  const titulo =
    vista === "registro"
      ? `Registro de Asistencia - Hoy (${hoyCorta})`
      : "Historial Completo de Asistencias";

  const mensajeVacio =
    vista === "registro"
      ? "Aún no hay marcas registradas hoy. Presiona el botón para marcar."
      : "Aún no hay marcas registradas. Presiona el botón para marcar.";

  const filasHTML = registrosVista.length
    ? registrosVista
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
    : `<tr><td colspan="6" style="text-align:center; color:#64748b;">${mensajeVacio}</td></tr>`;

  const botonLimpiarHTML = esAdmin
    ? `<button type="button" id="btnReset" class="btn-ghost">Limpiar</button>`
    : "";

  panelBoxEl.innerHTML = `
    <div class="panel-header">
      <h3>${titulo}</h3>
      <div class="panel-actions">
        <button type="button" id="btnExportar" class="btn-secondary">Exportar CSV</button>
        ${botonLimpiarHTML}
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
  const btnResetEl = document.getElementById("btnReset");
  if (btnResetEl && esAdmin) {
    btnResetEl.addEventListener("click", limpiarHistorial);
  }

  if (esAdmin) {
    const modulesContainer = document.querySelector(".modules-grid");
    if (modulesContainer && !document.getElementById("btnToggleGestionAdmin")) {
      const btnToggle = document.createElement("button");
      btnToggle.type = "button";
      btnToggle.id = "btnToggleGestionAdmin";
      btnToggle.className = "btn-admin-toggle";
      btnToggle.textContent = "⚙️ Gestionar Empleados (Área, Clave o Borrar)";

      btnToggle.addEventListener("click", () => {
        modoGestionEmpleados = true;
        btnToggle.classList.add("is-open");
        renderVista(vistaActual);
      });

      const tarjetaHistorial =
        modulesContainer.querySelector('[data-view="historial"]') ||
        modulesContainer.lastElementChild;

      if (tarjetaHistorial) {
        tarjetaHistorial.insertAdjacentElement("afterend", btnToggle);
      } else {
        modulesContainer.appendChild(btnToggle);
      }
    }

    const registrosGlobales = obtenerTodosLosRegistrosTrabajadores();
    const filasGlobalesHTML = registrosGlobales.length
      ? registrosGlobales
          .map((r) => {
            const esSalida = /salida/i.test(r.tipo || "");
            const tipoBadge = esSalida
              ? `<span class="badge-tipo-salida">${r.tipo}</span>`
              : `<span class="badge-tipo-ingreso">${r.tipo}</span>`;

            return `
            <tr>
              <td>
                <div style="font-weight:700; color:#0f172a;">${r.trabajador}</div>
                <div style="font-size:0.78rem; color:#64748b;">@${r.usuario}</div>
              </td>
              <td><span class="badge-area-tag">${r.area}</span></td>
              <td>${tipoBadge}</td>
              <td style="white-space:nowrap;">${r.fechaCorta}</td>
              <td style="white-space:nowrap;">${r.hora12}</td>
              <td style="white-space:nowrap;"><strong>${r.horasJornada ?? "-"}</strong></td>
              <td class="col-ubicacion-limpia">${r.ubicacion || "-"}</td>
              <td>${r.motivo || "-"}</td>
            </tr>
          `;
          })
          .join("")
      : `<tr><td colspan="8" style="text-align:center; color:#64748b; padding:18px;">Aún no hay entradas ni salidas registradas por trabajadores.</td></tr>`;

    const bloqueAdmin = document.createElement("section");
    bloqueAdmin.className = "admin-section-card";
    bloqueAdmin.innerHTML = `
      <div class="admin-section-header">
        <h3>Entradas y Salidas de Todos los Trabajadores</h3>
        <span class="admin-count-pill">${registrosGlobales.length} marcas</span>
      </div>
      <div class="table-wrap" style="overflow-x:auto;">
        <table class="table-admin-clean">
          <thead>
            <tr>
              <th>Trabajador</th>
              <th>Área</th>
              <th>Tipo</th>
              <th>Fecha</th>
              <th>Hora</th>
              <th>Horas Jornada</th>
              <th>Ubicación</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>${filasGlobalesHTML}</tbody>
        </table>
      </div>
    `;
    panelBoxEl.appendChild(bloqueAdmin);
  }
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
  const registros = esAdmin
    ? obtenerTodosLosRegistrosTrabajadores()
    : obtenerRegistros();

  if (!registros.length) {
    renderVista(vistaActual, "No hay registros para exportar.");
    return;
  }

  const filas = esAdmin
    ? [
        ["Usuario", "Trabajador", "Area", "Tipo", "Fecha", "Hora", "Horas_Jornada", "Ubicacion", "Motivo"],
        ...registros.map((r) => [
          r.usuario || "",
          r.trabajador || "",
          r.area || "",
          r.tipo || "",
          r.fechaCorta || "",
          r.hora12 || "",
          r.horasJornada || "",
          r.ubicacion || "",
          r.motivo || ""
        ])
      ]
    : [
        ["Usuario", "Tipo", "Fecha", "Hora", "Horas_Jornada", "Ubicacion", "Motivo"],
        ...registros.map((r) => [
          usuarioActivo,
          r.tipo || "",
          r.fechaCorta || "",
          r.hora12 || "",
          r.horasJornada || "",
          r.ubicacion || "",
          r.motivo || ""
        ])
      ];

  const csv = filas
    .map((f) => f.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
    .join("\n");

  const nombreArchivo = esAdmin
    ? "asistencia_todo_el_personal.csv"
    : `asistencia_${usuarioActivo}.csv`;

  descargarArchivo(nombreArchivo, csv);
}

function limpiarHistorial() {
  if (!esAdmin) {
    alert("Solo el administrador puede limpiar el historial.");
    return;
  }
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
    modoGestionEmpleados = false;
    const btnToggle = document.getElementById("btnToggleGestionAdmin");
    if (btnToggle) btnToggle.classList.remove("is-open");
    renderVista(card.dataset.view);
  });
});

actualizarReloj();
setInterval(actualizarReloj, 1000);
refrescarEstadoLateral();
renderVista("registro");