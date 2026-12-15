// Escapa texto antes de meterlo en HTML (evita que un dato raro se ejecute como codigo)
function esc(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const vistaLogin = document.getElementById("vistaLogin");
const vistaPanel = document.getElementById("vistaPanel");

async function verificarSesion() {
  const resp = await fetch("/api/arbol-completo");
  if (resp.ok) {
    const datos = await resp.json();
    mostrarPanel(datos);
  }
}
verificarSesion();

document.getElementById("formLogin").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById("errorLogin");
  errorEl.classList.add("oculto");
  const password = document.getElementById("password").value;

  const resp = await fetch("/api/login-admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    errorEl.textContent = data.error || "No se pudo entrar.";
    errorEl.classList.remove("oculto");
    return;
  }
  const datos = await (await fetch("/api/arbol-completo")).json();
  mostrarPanel(datos);
});

function mostrarPanel(datos) {
  vistaLogin.classList.add("oculto");
  document.getElementById("marcaLogin").classList.add("oculto");
  vistaPanel.classList.remove("oculto");
  window._arbolCompleto = datos.arbol;

  const plano = aplanar(datos.arbol, []);
  // Las tarjetas y el mapa cuentan solo la red ACTIVA; los retirados siguen en las listas, marcados
  const activos = plano.filter((p) => p.estado !== "retirado");
  document.getElementById("totalPersonas").textContent = activos.length;
  document.getElementById("totalLideres").textContent = activos.filter((p) => p.rol === "lider").length;
  document.getElementById("totalPersonasSimples").textContent = activos.filter((p) => p.rol === "persona").length;
  document.getElementById("totalUrbana").textContent = activos.filter((p) => p.tipo_zona === "urbana").length;

  renderTabla();
  renderMapa(activos).catch((err) => console.error("No se pudo dibujar el mapa:", err));
  renderRetiros(plano);
  renderGeneros(plano);
  cargarNomina();
}

function iniciales(nombre) {
  return nombre.trim().charAt(0).toUpperCase();
}

function renderArbol(nodos, contenedorUl) {
  contenedorUl.innerHTML = "";
  nodos.forEach((nodo) => {
    const li = document.createElement("li");
    const zona =
      nodo.tipo_zona === "urbana"
        ? `Comuna ${nodo.comuna} · Barrio ${nodo.barrio}`
        : nodo.vereda;
    const marcas =
      (nodo.estado === "retirado" ? '<span class="etiqueta-estado retirado">Retirado</span>' : "") +
      (nodo.heredada && nodo.estado !== "retirado" ? '<span class="etiqueta-estado heredado">Heredado</span>' : "");
    li.innerHTML = `
      <div class="nodo-tarjeta ${nodo.estado === "retirado" ? "retirada" : ""}">
        <div class="avatar ${nodo.rol === "persona" ? "persona" : ""}">${esc(iniciales(nodo.nombre))}</div>
        <div class="nodo-info">
          <div class="nodo-cabecera">
            <span class="nodo-nombre">${esc(nodo.nombre)}${marcas}</span>
            ${nodo.codigo ? `<span class="nodo-codigo">${esc(nodo.codigo)}</span>` : `<span class="nodo-codigo persona-tag">persona</span>`}
          </div>
          <div class="nodo-detalle">
            Tel. ${esc(nodo.telefono)} · C.C. ${esc(nodo.cedula)} · ${esc(nodo.rango_edad)} ·
            <span class="badge-zona">${esc(zona)}</span>
          </div>
        </div>
      </div>
    `;
    if (nodo.hijos && nodo.hijos.length) {
      const subUl = document.createElement("ul");
      subUl.className = "arbol-tarjetas";
      li.appendChild(subUl);
      renderArbol(nodo.hijos, subUl);
    }
    contenedorUl.appendChild(li);
  });
}

function aplanar(nodos, acumulado) {
  nodos.forEach((n) => {
    acumulado.push(n);
    if (n.hijos) aplanar(n.hijos, acumulado);
  });
  return acumulado;
}

// El buscador de arriba lleva al diagrama del arbol, ya centrado en la persona buscada
document.getElementById("buscador").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const texto = e.target.value.trim();
  if (texto) window.location.href = "/arbol.html?buscar=" + encodeURIComponent(texto);
});

// ---------- Filtrar mientras se escribe: nombre sin numeros, telefono/cedula solo numeros ----------
document.getElementById("nombre").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s'.-]/g, "");
});
document.getElementById("telefono").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
});
const cedulaInput = document.getElementById("cedula");
const avisoCedula = document.getElementById("avisoCedula");
let cedulaDuplicada = false;

cedulaInput.addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 12);
  avisoCedula.classList.add("oculto");
  cedulaDuplicada = false;
});

cedulaInput.addEventListener("blur", async () => {
  const valor = cedulaInput.value.trim();
  if (valor.length < 5) return;
  try {
    const resp = await fetch(`/api/verificar-cedula/${encodeURIComponent(valor)}`);
    const data = await resp.json();
    if (data.existe) {
      avisoCedula.textContent = "Esta cédula ya está registrada.";
      avisoCedula.classList.remove("oculto");
      cedulaDuplicada = true;
    } else {
      avisoCedula.classList.add("oculto");
      cedulaDuplicada = false;
    }
  } catch (err) {}
});

// ---------- Formulario para crear un lider inicial (raiz) ----------
const radios = document.querySelectorAll('input[name="tipo_zona"]');
radios.forEach((r) =>
  r.addEventListener("change", () => {
    const valor = document.querySelector('input[name="tipo_zona"]:checked').value;
    document.getElementById("bloqueUrbana").classList.toggle("oculto", valor !== "urbana");
    document.getElementById("bloqueRural").classList.toggle("oculto", valor !== "rural");
  })
);

document.getElementById("formNuevoLider").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById("errorNuevoLider");
  const exitoEl = document.getElementById("exitoNuevoLider");
  errorEl.classList.add("oculto");
  exitoEl.classList.add("oculto");

  if (cedulaDuplicada) {
    errorEl.textContent = "Ya hay alguien registrado con esa cédula. Corrígela antes de continuar.";
    errorEl.classList.remove("oculto");
    return;
  }

  const tipo_zona = document.querySelector('input[name="tipo_zona"]:checked').value;
  const cuerpo = {
    nombre: document.getElementById("nombre").value,
    telefono: document.getElementById("telefono").value,
    cedula: document.getElementById("cedula").value,
    rango_edad: document.getElementById("rango_edad").value,
    genero: document.getElementById("genero").value,
    tipo_zona,
    comuna: tipo_zona === "urbana" ? document.getElementById("comuna").value : null,
    barrio: tipo_zona === "urbana" ? document.getElementById("barrio").value : null,
    vereda: tipo_zona === "rural" ? document.getElementById("vereda").value : null,
  };

  const resp = await fetch("/api/admin/crear-raiz", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  const data = await resp.json();
  if (!resp.ok) {
    errorEl.textContent = data.error || "No se pudo crear.";
    errorEl.classList.remove("oculto");
    return;
  }
  mostrarCredenciales(exitoEl, "Líder creado: " + data.nombre, data.codigo, data.pin);
  document.getElementById("formNuevoLider").reset();

  const datos = await (await fetch("/api/arbol-completo")).json();
  mostrarPanel(datos);
});

// ---------- Resetear PIN de alguien que lo olvido ----------
document.getElementById("formResetPin").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById("errorReset");
  const exitoEl = document.getElementById("exitoReset");
  errorEl.classList.add("oculto");
  exitoEl.classList.add("oculto");

  const valor = document.getElementById("valorReset").value;

  const resp = await fetch("/api/admin/resetear-pin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ valor }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    errorEl.textContent = data.error || "No se pudo resetear.";
    errorEl.classList.remove("oculto");
    return;
  }
  mostrarCredenciales(exitoEl, "Nuevo PIN para " + data.nombre, data.codigo, data.pin);
  document.getElementById("formResetPin").reset();
});

// ---------- Convertir una persona en lider ----------
document.getElementById("formPromover").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById("errorPromover");
  const exitoEl = document.getElementById("exitoPromover");
  errorEl.classList.add("oculto");
  exitoEl.classList.add("oculto");

  const cedula = document.getElementById("cedulaPromover").value;

  const resp = await fetch("/api/admin/promover-a-lider", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cedula }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    errorEl.textContent = data.error || "No se pudo convertir.";
    errorEl.classList.remove("oculto");
    return;
  }
  mostrarCredenciales(exitoEl, data.nombre + " ahora es líder", data.codigo, data.pin);
  document.getElementById("formPromover").reset();

  const datos = await (await fetch("/api/arbol-completo")).json();
  mostrarPanel(datos);
});

// ---------- Tabla completa con filtros ----------
function filtrarLista(lista) {
  const rol = document.getElementById("filtroRol").value;
  const zona = document.getElementById("filtroZona").value;
  const comuna = document.getElementById("filtroComuna").value;
  const edad = document.getElementById("filtroEdad").value;
  const barrio = document.getElementById("filtroBarrio").value.trim().toLowerCase();
  const estado = document.getElementById("filtroEstado").value;

  return lista.filter((p) => {
    if (estado && (p.estado || "activo") !== estado) return false;
    if (rol && p.rol !== rol) return false;
    if (zona && p.tipo_zona !== zona) return false;
    if (comuna && p.comuna !== comuna) return false;
    if (edad && p.rango_edad !== edad) return false;
    if (barrio) {
      const campo = (p.tipo_zona === "urbana" ? p.barrio : p.vereda) || "";
      if (!campo.toLowerCase().includes(barrio)) return false;
    }
    return true;
  });
}

function renderTabla() {
  const lista = aplanar(window._arbolCompleto || [], []);

  const filtrados = filtrarLista(lista);

  document.getElementById("totalFiltrados").textContent =
    `${filtrados.length} de ${lista.length} registros`;

  const cuerpo = document.getElementById("cuerpoTabla");
  cuerpo.innerHTML = filtrados
    .map((p) => {
      const zonaTexto = p.tipo_zona === "urbana" ? "Urbana" : "Rural";
      const lugar = p.tipo_zona === "urbana" ? p.barrio || "" : p.vereda || "";
      return `<tr>
        <td>${esc(p.nombre)}</td>
        <td>${esc(p.cedula)}</td>
        <td>${esc(p.telefono)}</td>
        <td>${esc(p.rango_edad)}</td>
        <td>${p.rol === "lider" ? "Líder" : "Persona"}</td>
        <td>${esc(p.codigo || "—")}</td>
        <td>${zonaTexto}</td>
        <td>${esc(p.tipo_zona === "urbana" ? p.comuna : "—")}</td>
        <td>${esc(lugar)}</td>
        <td>${esc(p.referido_por || "—")}</td>
        <td>${p.estado === "retirado" ? '<span class="etiqueta-estado retirado">Retirado</span>' : "Activo"}${p.heredada && p.estado !== "retirado" ? '<span class="etiqueta-estado heredado">Heredado</span>' : ""}</td>
        <td>${
          p.estado === "retirado"
            ? String(p.cedula).startsWith("ELIMINADO-") ? "—" : `<button type="button" class="secundario chico" data-acc="reactivar" data-id="${p.id}">Reactivar</button>`
            : `<button type="button" class="secundario chico" data-acc="retirar" data-id="${p.id}">Retirar</button>`
        }</td>
      </tr>`;
    })
    .join("");
  cuerpo.querySelectorAll("button[data-acc]").forEach((b) =>
    b.addEventListener("click", () => {
      const persona = nodoPorId(Number(b.dataset.id));
      if (!persona) return;
      if (b.dataset.acc === "retirar") iniciarRetiro(persona);
      else reactivarPersona(persona);
    })
  );
}

["filtroRol", "filtroZona", "filtroComuna", "filtroEdad", "filtroEstado"].forEach((id) =>
  document.getElementById(id).addEventListener("change", renderTabla)
);
document.getElementById("filtroBarrio").addEventListener("input", renderTabla);

document.getElementById("botonSalir").addEventListener("click", async (e) => {
  e.preventDefault();
  await fetch("/api/logout", { method: "POST" });
  window.location.reload();
});

// ---------- Barra lateral: resaltar seccion activa al hacer click ----------
document.querySelectorAll(".navlink[data-ir]").forEach((boton) => {
  boton.addEventListener("click", () => {
    document.querySelectorAll(".navlink[data-ir]").forEach((b) => b.classList.remove("activo"));
    boton.classList.add("activo");
    const destino = document.querySelector(boton.dataset.ir);
    if (destino) destino.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});


// ---------- Exportar a CSV (se abre con Excel / Google Sheets) ----------
function celdaCSV(valor) {
  let texto = valor === null || valor === undefined ? "" : String(valor);
  // Evita que Excel interprete texto como formula (=, +, -, @)
  if (/^[=+\-@\t\r]/.test(texto)) texto = "'" + texto;
  return '"' + texto.replace(/"/g, '""') + '"';
}

function exportarCSV(filas, prefijoArchivo) {
  const todos = aplanar(window._arbolCompleto || [], []);
  const nombrePorCodigo = {};
  todos.forEach((p) => {
    if (p.codigo) nombrePorCodigo[p.codigo] = p.nombre;
  });

  const encabezados = [
    "Nombre", "Cédula", "Teléfono", "Rango de edad", "Rol", "Código", "Zona",
    "Comuna", "Barrio / Vereda", "Invitado por (código)", "Invitado por (nombre)", "Fecha de registro", "Estado", "Género",
  ];
  const lineas = [encabezados.map(celdaCSV).join(";")];
  filas.forEach((p) => {
    lineas.push(
      [
        p.nombre,
        p.cedula,
        p.telefono,
        p.rango_edad,
        p.rol === "lider" ? "Líder" : "Persona",
        p.codigo || "",
        p.tipo_zona === "urbana" ? "Urbana" : "Rural",
        p.tipo_zona === "urbana" ? p.comuna : "",
        p.tipo_zona === "urbana" ? p.barrio : p.vereda,
        p.referido_por || "",
        p.referido_por ? nombrePorCodigo[p.referido_por] || "" : "",
        p.creado_en || "",
        p.estado === "retirado" ? "Retirado" : "Activo",
        (window.ETIQUETA_GENERO || {})[["hombre", "mujer", "no_binario", "otra"].includes(p.genero) ? p.genero : ""] || "",
      ].map(celdaCSV).join(";")
    );
  });

  // \uFEFF = marca para que Excel muestre bien tildes y la ñ
  const blob = new Blob(["\uFEFF" + lineas.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const hoy = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${prefijoArchivo}_${hoy}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  document.getElementById("infoExportar").textContent = `Se descargaron ${filas.length} registros.`;
}

document.getElementById("botonExportarTodo").addEventListener("click", () => {
  exportarCSV(aplanar(window._arbolCompleto || [], []), "personas_todas");
});

document.getElementById("botonExportarFiltrado").addEventListener("click", () => {
  const filtrados = filtrarLista(aplanar(window._arbolCompleto || [], []));
  exportarCSV(filtrados, "personas_filtradas");
});


// ---------- Muestra codigo + PIN bien visibles ----------
function mostrarCredenciales(el, titulo, codigo, pin) {
  el.className = "tarjeta-exito";
  el.innerHTML =
    `<p style="margin:0 0 6px;"><strong>${esc(titulo)}</strong></p>` +
    `<p style="margin:0;">Código: <span class="codigo">${esc(codigo)}</span></p>` +
    `<p style="margin:6px 0 0;">PIN: <span class="pin">${esc(pin)}</span></p>` +
    `<p class="subtitulo" style="margin:10px 0 0;">Entrégaselo ya, el PIN no vuelve a aparecer. Entra en /lider.html con su cédula y este PIN.</p>`;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
}


// ---------- Mapa de barrios (Leaflet + OpenStreetMap) ----------
function normalizarTexto(t) {
  return String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

let mapaBarrios = null;
let capaBarrios = null;
let catalogoMapa = null;

async function renderMapa(plano) {
  const contenedor = document.getElementById("mapaBarrios");
  if (typeof L === "undefined") {
    contenedor.style.height = "auto";
    contenedor.innerHTML = '<p class="error">El mapa necesita conexión a internet para cargar. Revisa tu conexión y recarga la página.</p>';
    return;
  }
  if (!catalogoMapa) {
    catalogoMapa = await (await fetch("/data/barrios.json")).json();
  }
  const cat = catalogoMapa;

  // ----- Contar personas por lugar -----
  const lugares = [];
  cat.barrios.forEach((b) => lugares.push({ ...b, zona: "Comuna " + b.comuna, rural: false, total: 0, lideres: 0, personas: 0 }));
  cat.rurales.forEach((r) => lugares.push({ ...r, zona: "Rural", rural: true, total: 0, lideres: 0, personas: 0 }));
  // Clave: nombre + comuna (hay barrios con el mismo nombre en comunas distintas)
  const claveLugar = (nombre, zona) => normalizarTexto(nombre) + "|" + zona;
  const porClave = {};
  const veces = {};
  lugares.forEach((l) => {
    porClave[claveLugar(l.nombre, l.rural ? "rural" : l.comuna)] = l;
    const n = normalizarTexto(l.nombre);
    veces[n] = (veces[n] || 0) + 1;
  });
  // Respaldo para registros viejos: si el nombre es unico en toda la lista, no importa la comuna guardada
  const unicoPorNombre = {};
  lugares.forEach((l) => {
    if (veces[normalizarTexto(l.nombre)] === 1) unicoPorNombre[normalizarTexto(l.nombre)] = l;
  });

  let sinUbicar = 0;
  const porComuna = { Occidental: 0, Norte: 0, Oriental: 0, Sur: 0 };
  let totalRural = 0;
  plano.forEach((p) => {
    const nombreLugar = p.tipo_zona === "urbana" ? p.barrio : p.vereda;
    const lugar =
      porClave[claveLugar(nombreLugar, p.tipo_zona === "urbana" ? p.comuna : "rural")] ||
      unicoPorNombre[normalizarTexto(nombreLugar)];
    if (lugar) {
      lugar.total++;
      if (p.rol === "lider") lugar.lideres++;
      else lugar.personas++;
    } else {
      sinUbicar++;
    }
    if (p.tipo_zona === "urbana") {
      if (p.comuna in porComuna) porComuna[p.comuna]++;
    } else {
      totalRural++;
    }
  });

  // ----- Tarjetas resumen por comuna -----
  const tarjetas = [
    ["", "Occidental", porComuna.Occidental],
    ["verde", "Norte", porComuna.Norte],
    ["morado", "Oriental", porComuna.Oriental],
    ["naranja", "Sur", porComuna.Sur],
    ["", "Zona rural", totalRural],
  ];
  document.getElementById("resumenComunas").innerHTML = tarjetas
    .map(([clase, nombre, n]) => `<div class="tarjeta-stat ${clase}"><div class="valor">${n}</div><div class="etiqueta">${nombre === "Zona rural" ? nombre : "Comuna " + nombre}</div></div>`)
    .join("");

  // ----- Crear el mapa una sola vez -----
  if (!mapaBarrios) {
    mapaBarrios = L.map("mapaBarrios").setView([1.6144, -75.6062], 13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapaBarrios);
    capaBarrios = L.layerGroup().addTo(mapaBarrios);

    const urbanos = cat.barrios.map((b) => [b.lat, b.lng]);
    const todos = urbanos.concat(cat.rurales.map((r) => [r.lat, r.lng]));
    document.getElementById("verCiudad").addEventListener("click", () => mapaBarrios.fitBounds(urbanos, { padding: [30, 30] }));
    document.getElementById("verTodo").addEventListener("click", () => mapaBarrios.fitBounds(todos, { padding: [30, 30] }));
    document.getElementById("verSinRegistros").addEventListener("change", () => dibujarCirculos());
    mapaBarrios.fitBounds(urbanos, { padding: [30, 30] });
  }
  setTimeout(() => mapaBarrios.invalidateSize(), 200);

  window._lugaresMapa = lugares;
  dibujarCirculos();

  // ----- Nota y ranking -----
  document.getElementById("notaSinUbicar").textContent = sinUbicar
    ? `${sinUbicar} persona(s) no se pueden ubicar en el mapa (eligieron "Mi barrio no está en la lista" o se registraron antes con el barrio escrito a mano). Siguen contadas en la tabla.`
    : "Todas las personas registradas están ubicadas en el mapa.";

  const ranking = lugares.filter((l) => l.total > 0).sort((a, b) => b.total - a.total).slice(0, 15);
  document.getElementById("cuerpoRanking").innerHTML = ranking.length
    ? ranking
        .map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.nombre)}</td><td>${esc(l.zona)}</td><td><strong>${l.total}</strong></td><td>${l.lideres}</td><td>${l.personas}</td></tr>`)
        .join("")
    : '<tr><td colspan="6">Todavía no hay personas ubicadas en barrios de la lista.</td></tr>';
}

function dibujarCirculos() {
  capaBarrios.clearLayers();
  const lugares = window._lugaresMapa || [];
  const verVacios = document.getElementById("verSinRegistros").checked;
  const maximo = Math.max(1, ...lugares.map((l) => l.total));

  lugares.forEach((l) => {
    if (l.total === 0) {
      if (!verVacios) return;
      L.circleMarker([l.lat, l.lng], { radius: 4, color: "#9aa3b2", fillColor: "#c3cad6", fillOpacity: 0.8, weight: 1 })
        .bindPopup(`<strong>${l.nombre}</strong><br>${l.zona}<br>Sin personas registradas`)
        .addTo(capaBarrios);
      return;
    }
    const ratio = l.total / maximo;
    const color = ratio < 0.25 ? "#8fd0a9" : ratio < 0.5 ? "#087939" : ratio < 0.75 ? "#f59e0b" : "#ef4444";
    const radio = 12 + 24 * Math.sqrt(ratio);
    L.circleMarker([l.lat, l.lng], { radius: radio, color: "#ffffff", weight: 2, fillColor: color, fillOpacity: 0.85 })
      .bindPopup(`<strong>${l.nombre}</strong><br>${l.zona}<br>Total: <strong>${l.total}</strong><br>Líderes: ${l.lideres} · Personas: ${l.personas}`)
      .bindTooltip(String(l.total), { permanent: true, direction: "center", className: "etiqueta-mapa" })
      .addTo(capaBarrios);
  });
}


// ================= Nomina / bonificaciones (3 rondas de pago) =================
let _nomina = { reglas: null, lideres: [], rondas: [], rondaAbierta: null };
const ETIQUETA_ESTADO = {
  en_progreso: "En progreso",
  cumple: "Cumple",
  habilitada: "Habilitado",
  completa: "3 pagos hechos",
  retirado: "Retirado",
};

const _fmtCOP = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
function dinero(n) {
  return _fmtCOP.format(n || 0);
}

function nomMostrarError(msg) {
  const el = document.getElementById("nomError");
  el.textContent = msg || "";
  el.classList.toggle("oculto", !msg);
}

async function cargarNomina() {
  const resp = await fetch("/api/admin/nomina");
  if (!resp.ok) return;
  _nomina = await resp.json();
  const r = _nomina.reglas;
  document.getElementById("reglaNomina").textContent =
    `Un líder se habilita cuando tiene al menos ${r.minDirectos} personas activas registradas por él, ` +
    `y al menos ${r.minRamas} de ellas (que deben ser líderes) registraron a su vez ${r.minPorRama} cada una. ` +
    `Una vez habilitado tiene derecho a las bonificaciones que falten (son 3, una por quincena); ` +
    `lo que no cumplió a tiempo no se paga hacia atrás. Los retirados y las personas que cambiaron de líder no cuentan.`;
  const cuenta = (e) => _nomina.lideres.filter((l) => l.estado === e).length;
  document.getElementById("nomCumplen").textContent = cuenta("cumple");
  document.getElementById("nomHabilitadas").textContent = cuenta("habilitada") + cuenta("completa");
  document.getElementById("nomPagadas").textContent = _nomina.lideres.filter((l) => l.listoParaPagar).length;
  document.getElementById("nomProgreso").textContent = cuenta("en_progreso");

  const totalPagado = _nomina.lideres.reduce((t, l) => t + (l.totalPagado || 0), 0);
  document.getElementById("nomTotales").textContent =
    `Valor actual por pago: ${dinero(r.valorBonificacion)} · Total pagado hasta hoy: ${dinero(totalPagado)} · ` +
    `Ronda abierta: ${_nomina.rondaAbierta ? _nomina.rondaAbierta : "ninguna"}`;

  // Rellena el formulario de configuracion (si el admin no esta escribiendo en el)
  const enfocado = document.activeElement && document.activeElement.id && document.activeElement.id.startsWith("nomCfg");
  if (!enfocado) {
    document.getElementById("nomCfgDirectos").value = r.minDirectos;
    document.getElementById("nomCfgRamas").value = r.minRamas;
    document.getElementById("nomCfgPorRama").value = r.minPorRama;
    document.getElementById("nomCfgValor").value = r.valorBonificacion;
  }
  renderRondas();
  renderNomina();
}

function nomFiltrados() {
  const estado = document.getElementById("nomFiltro").value;
  const q = normalizarTexto(document.getElementById("nomBuscar").value.trim());
  return _nomina.lideres.filter((l) => {
    if (estado === "listo") {
      if (!l.listoParaPagar) return false;
    } else if (estado && l.estado !== estado) {
      return false;
    }
    if (q && !normalizarTexto(`${l.nombre} ${l.codigo} ${l.cedula}`).includes(q)) return false;
    return true;
  });
}

function celdaProgreso(valor, meta) {
  const td = document.createElement("td");
  const caja = document.createElement("div");
  caja.className = "prog-nomina";
  const t = document.createElement("div");
  t.className = "texto";
  t.textContent = `${valor} / ${meta}`;
  const barra = document.createElement("div");
  barra.className = "barra";
  const relleno = document.createElement("span");
  relleno.style.width = Math.min(100, Math.round((valor / meta) * 100)) + "%";
  barra.appendChild(relleno);
  caja.append(t, barra);
  td.appendChild(caja);
  return td;
}

function botonNomina(texto, clase, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = texto;
  b.className = ("chico " + (clase || "")).trim();
  b.addEventListener("click", onClick);
  return b;
}

async function accionNomina(ruta, codigo, cuerpoExtra) {
  nomMostrarError("");
  const resp = await fetch("/api/admin/nomina/" + ruta, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ codigo, ...(cuerpoExtra || {}) }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    nomMostrarError(data.error || "No se pudo completar la acción.");
    return null;
  }
  await cargarNomina();
  return data;
}

// ----- Rondas: abrir / cerrar y habilitar a todos los que cumplen -----
function renderRondas() {
  const caja = document.getElementById("rondasNomina");
  caja.innerHTML = "";
  const abierta = _nomina.rondaAbierta;
  for (let n = 1; n <= 3; n++) {
    const fila = _nomina.rondas.find((x) => x.numero === n);
    const chip = document.createElement("span");
    const estado = !fila ? "pendiente" : fila.cerrada_en ? "cerrada" : "abierta";
    chip.className = "ronda-chip " + (estado === "pendiente" ? "" : estado);
    chip.textContent = `Ronda ${n}: ${estado}`;
    chip.title = fila ? `Abierta: ${fila.abierta_en}${fila.cerrada_en ? " · Cerrada: " + fila.cerrada_en : ""}` : "Todavía no se abre";
    caja.appendChild(chip);
  }
  const siguiente = (_nomina.rondas.reduce((m, x) => Math.max(m, x.numero), 0) || 0) + 1;
  if (!abierta && siguiente <= 3) {
    caja.appendChild(
      botonNomina(`Abrir ronda ${siguiente}`, "", () => {
        if (!confirm(`¿Abrir la ronda ${siguiente}? Cada pago será de ${dinero(_nomina.reglas.valorBonificacion)}.`)) return;
        accionNomina("ronda/abrir");
      })
    );
  }
  if (abierta) {
    const listos = _nomina.lideres.filter((l) => l.listoParaPagar).length;
    const porHabilitar = _nomina.lideres.filter((l) => l.cumple && !l.habilitada).length;
    if (porHabilitar > 0) {
      caja.appendChild(
        botonNomina(`Habilitar a los ${porHabilitar} que cumplen`, "secundario", async () => {
          if (!confirm(`¿Habilitar a ${porHabilitar} líder(es) que cumplen los requisitos? Quedan habilitados desde la ronda ${abierta}.`)) return;
          await accionNomina("habilitar-todos");
        })
      );
    }
    caja.appendChild(
      botonNomina(`Cerrar ronda ${abierta}`, "secundario", () => {
        const aviso = listos > 0 ? `Todavía hay ${listos} líder(es) listos sin pagar en esta ronda. ` : "";
        if (!confirm(`${aviso}¿Cerrar la ronda ${abierta}? Después no se pueden hacer pagos normales en ella.`)) return;
        accionNomina("ronda/cerrar");
      })
    );
  }
}

function textoPago(l, n) {
  const pg = l.pagos.find((x) => x.ronda === n);
  return pg ? `${pg.monto} (${pg.pagadoEn}${pg.tipo === "excepcion" ? " · por autorización" : ""})` : "";
}

// ----- Pago con autorizacion (a quien no cumple o esta retirado) -----
function pagarConAutorizacion(l) {
  const ronda = _nomina.rondaAbierta;
  const razon = l.estado === "retirado"
    ? "Está retirado."
    : !l.habilitada
    ? "Todavía no cumple los requisitos."
    : "Su derecho a cobrar empieza en una ronda posterior.";
  abrirModal({
    titulo: `Pagar con autorización a ${l.nombre}`,
    mensaje: `${razon} Se le pagará la bonificación de la ronda ${ronda} (${dinero(_nomina.reglas.valorBonificacion)}) como excepción. Queda registrado en la auditoría.`,
    campos: [
      { id: "motivo", etiqueta: "Motivo de la autorización", tipo: "textarea", placeholder: "Explica por qué se paga aunque no cumpla" },
      { id: "password", etiqueta: "Tu clave de administrador", tipo: "clave" },
    ],
    textoConfirmar: "Pagar con autorización",
    onConfirmar: async ({ motivo, password }) => {
      if ((motivo || "").trim().length < 10) return "Escribe el motivo de la autorización (mínimo 10 letras).";
      if (!password) return "Escribe tu clave de administrador.";
      const resp = await fetch("/api/admin/nomina/pagar-excepcion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: l.codigo, motivo, password }),
      });
      const data = await resp.json();
      if (!resp.ok) return data.error || "No se pudo registrar el pago.";
      await cargarNomina();
      return null;
    },
  });
}

function renderNomina() {
  const cuerpo = document.getElementById("cuerpoNomina");
  cuerpo.innerHTML = "";
  const lista = nomFiltrados();
  if (lista.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = "No hay líderes para mostrar con ese filtro.";
    tr.appendChild(td);
    cuerpo.appendChild(tr);
    return;
  }
  const r = _nomina.reglas;
  const abierta = _nomina.rondaAbierta;
  lista.forEach((l) => {
    const tr = document.createElement("tr");

    const tdNombre = document.createElement("td");
    const nom = document.createElement("strong");
    nom.textContent = l.nombre;
    const sub = document.createElement("div");
    sub.className = "subtitulo";
    sub.style.margin = "2px 0 0";
    sub.textContent = `${l.codigo} · Cédula ${l.cedula} · Descendencia: ${l.descendencia}`;
    tdNombre.append(nom, sub);

    const tdEstado = document.createElement("td");
    const et = document.createElement("span");
    et.className = "estado-nomina " + l.estado;
    et.textContent = ETIQUETA_ESTADO[l.estado];
    tdEstado.appendChild(et);
    if (l.listoParaPagar) {
      const listo = document.createElement("div");
      listo.className = "subtitulo";
      listo.style.margin = "4px 0 0";
      listo.textContent = `Listo para cobrar la ronda ${abierta}`;
      tdEstado.appendChild(listo);
    }
    if (l.habilitada) {
      const f = document.createElement("div");
      f.className = "subtitulo";
      f.style.margin = "4px 0 0";
      f.textContent = `Habilitado desde la ronda ${l.habilitadaRonda}`;
      tdEstado.appendChild(f);
    }

    const tdPagos = document.createElement("td");
    const chips = document.createElement("div");
    chips.className = "chips-pago";
    [1, 2, 3].forEach((n) => {
      const pg = l.pagos.find((x) => x.ronda === n);
      const c = document.createElement("span");
      c.className = "chip-pago" + (pg ? " pagado" + (pg.tipo === "excepcion" ? " excepcion" : "") : "");
      c.textContent = n;
      c.title = pg
        ? `Ronda ${n}: ${dinero(pg.monto)} · ${pg.pagadoEn}${pg.tipo === "excepcion" ? " · por autorización: " + pg.motivo : ""}`
        : `Ronda ${n}: sin pagar`;
      chips.appendChild(c);
    });
    tdPagos.appendChild(chips);
    if (l.totalPagado > 0) {
      const t = document.createElement("div");
      t.className = "subtitulo";
      t.style.margin = "4px 0 0";
      t.textContent = `Total: ${dinero(l.totalPagado)}`;
      tdPagos.appendChild(t);
    }

    const tdAccion = document.createElement("td");
    const acciones = document.createElement("div");
    acciones.className = "acciones-nomina";
    const detalle = document.createElement("tr");
    detalle.className = "detalle-nomina oculto";
    acciones.appendChild(botonNomina("Ver ramas", "secundario", () => detalle.classList.toggle("oculto")));

    if (abierta) {
      if (l.estado === "cumple") {
        acciones.appendChild(
          botonNomina("Habilitar", "", () => {
            if (!confirm(`¿Habilitar a ${l.nombre}? Tendrá derecho a las bonificaciones desde la ronda ${abierta}.`)) return;
            const nota = prompt("Nota opcional:", "") || "";
            accionNomina("habilitar", l.codigo, { nota });
          })
        );
      }
      if (l.listoParaPagar) {
        acciones.appendChild(
          botonNomina(`Pagar bonificación ${abierta} (${dinero(r.valorBonificacion)})`, "", () => {
            if (confirm(`¿Confirmas el pago de la bonificación ${abierta} a ${l.nombre} por ${dinero(r.valorBonificacion)}?`)) accionNomina("pagar", l.codigo);
          })
        );
      } else if (!l.pagos.some((x) => x.ronda === abierta)) {
        acciones.appendChild(botonNomina("Pagar con autorización", "secundario", () => pagarConAutorizacion(l)));
      }
    }
    if (l.habilitada) {
      acciones.appendChild(
        botonNomina("Revocar", "secundario", () => {
          if (confirm(`¿Quitar la habilitación de ${l.nombre}? Dejará de tener derecho a pagos futuros (lo ya pagado queda registrado).`)) accionNomina("revocar", l.codigo);
        })
      );
    }
    tdAccion.appendChild(acciones);
    if (l.nota) {
      const n = document.createElement("div");
      n.className = "subtitulo";
      n.style.margin = "6px 0 0";
      n.textContent = "Nota: " + l.nota;
      tdAccion.appendChild(n);
    }

    tr.append(tdNombre, celdaProgreso(l.directos, r.minDirectos), celdaProgreso(l.ramasQueCumplen, r.minRamas), tdEstado, tdPagos, tdAccion);

    const tdDet = document.createElement("td");
    tdDet.colSpan = 6;
    if (l.ramas.length === 0) {
      tdDet.textContent = "Todavía no tiene personas activas registradas directamente (las heredadas no cuentan).";
    } else {
      const titulo = document.createElement("div");
      titulo.className = "subtitulo";
      titulo.textContent = `Personas registradas por ${l.nombre} y cuántas registró cada una (meta: ${r.minPorRama}):`;
      const ul = document.createElement("ul");
      l.ramas.forEach((ra) => {
        const li = document.createElement("li");
        if (ra.cumple) li.className = "ok";
        const tipo = ra.rol === "lider" ? "" : " (persona simple, no puede registrar gente)";
        li.textContent = `${ra.nombre}${tipo}: ${ra.registrados}${ra.cumple ? " ✓" : ""}`;
        ul.appendChild(li);
      });
      tdDet.append(titulo, ul);
    }
    const pagosDet = l.pagos.filter((x) => x.tipo === "excepcion");
    if (pagosDet.length) {
      const ul2 = document.createElement("ul");
      pagosDet.forEach((x) => {
        const li = document.createElement("li");
        li.textContent = `Ronda ${x.ronda}: pagada por autorización (${dinero(x.monto)}, ${x.pagadoEn}) — ${x.motivo}`;
        ul2.appendChild(li);
      });
      tdDet.appendChild(ul2);
    }
    detalle.appendChild(tdDet);
    cuerpo.append(tr, detalle);
  });
}

document.getElementById("nomFiltro").addEventListener("change", renderNomina);
document.getElementById("nomBuscar").addEventListener("input", renderNomina);

document.getElementById("nomExportar").addEventListener("click", () => {
  const enc = ["Líder", "Código", "Cédula", "Teléfono", "Directos", "Ramas que cumplen", "Descendencia total", "Estado", "Habilitado desde la ronda", "Pago 1", "Pago 2", "Pago 3", "Total pagado (COP)", "Nota"];
  const lineas = [enc.map(celdaCSV).join(";")];
  nomFiltrados().forEach((l) => {
    lineas.push(
      [l.nombre, l.codigo, l.cedula, l.telefono, l.directos, l.ramasQueCumplen, l.descendencia,
       ETIQUETA_ESTADO[l.estado], l.habilitadaRonda || "", textoPago(l, 1), textoPago(l, 2), textoPago(l, 3), l.totalPagado, l.nota]
        .map(celdaCSV).join(";")
    );
  });
  const blob = new Blob(["\uFEFF" + lineas.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nomina_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

document.getElementById("nomCfgGuardar").addEventListener("click", async () => {
  const err = document.getElementById("nomCfgError");
  const ok = document.getElementById("nomCfgOk");
  err.classList.add("oculto");
  ok.classList.add("oculto");
  const cuerpo = {
    minDirectos: document.getElementById("nomCfgDirectos").value,
    minRamas: document.getElementById("nomCfgRamas").value,
    minPorRama: document.getElementById("nomCfgPorRama").value,
    valorBonificacion: document.getElementById("nomCfgValor").value,
  };
  const resp = await fetch("/api/admin/nomina/config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  const data = await resp.json();
  if (!resp.ok) {
    err.textContent = data.error || "No se pudo guardar.";
    err.classList.remove("oculto");
    return;
  }
  document.activeElement && document.activeElement.blur();
  await cargarNomina();
  ok.textContent = "✓ Cambios guardados.";
  ok.classList.remove("oculto");
});

// ================= Retiros: nadie se borra, se retira y queda el historial =================
function nodoPorId(id) {
  return aplanar(window._arbolCompleto || [], []).find((p) => p.id === id);
}

async function recargarTodo() {
  const resp = await fetch("/api/arbol-completo");
  if (resp.ok) mostrarPanel(await resp.json());
}

async function postAdmin(ruta, cuerpo) {
  const resp = await fetch(ruta, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  let data = {};
  try {
    data = await resp.json();
  } catch (e) {}
  return { ok: resp.ok, data };
}

function resolverLider(texto, candidatos) {
  const t = normalizarTexto(String(texto || "").trim());
  if (!t) return null;
  const exacto = candidatos.find(
    (c) => normalizarTexto(`${c.codigo} — ${c.nombre}`) === t || normalizarTexto(c.codigo) === t
  );
  if (exacto) return exacto;
  const porNombre = candidatos.filter((c) => normalizarTexto(c.nombre).includes(t));
  return porNombre.length === 1 ? porNombre[0] : null;
}

// Retirar a una persona o lider. Si es un lider con equipo, se escoge a donde pasa su equipo.
function iniciarRetiro(p) {
  const todos = aplanar(window._arbolCompleto || [], []);
  const equipo = p.rol === "lider" ? (p.hijos || []).filter((h) => h.estado !== "retirado") : [];
  const campos = [{ id: "motivo", etiqueta: "Motivo del retiro", tipo: "textarea", placeholder: "Ej: pidió salirse de la red" }];
  let mensaje = `${p.nombre} sale de la red y de la nómina, pero queda guardado en el historial. Lo puedes reactivar después.`;
  let candidatos = [];

  if (equipo.length > 0) {
    const idsEquipo = new Set(aplanar(p.hijos || [], []).map((x) => x.id));
    candidatos = todos.filter((x) => x.rol === "lider" && x.estado !== "retirado" && x.id !== p.id && !idsEquipo.has(x.id));
    const invitador = p.referido_por ? todos.find((x) => x.codigo === p.referido_por && x.estado !== "retirado") : null;
    const opciones = [];
    if (invitador) opciones.push({ valor: "invitador", texto: `Pasar al líder que lo invitó (${invitador.nombre})` });
    opciones.push({ valor: "otro", texto: "Pasar a otro líder (escribir el nombre)" });
    opciones.push({ valor: "ninguno", texto: "Dejarlos sin líder (siguen en las listas)" });
    mensaje +=
      ` Tiene ${equipo.length} persona(s) directas en su equipo. Escoge a dónde pasan: ` +
      "quedan marcadas como «heredadas» y no cuentan para la bonificación de quien las reciba, salvo que tú lo autorices.";
    campos.push({ id: "destino", etiqueta: "¿A dónde pasa su equipo?", tipo: "select", opciones });
    campos.push({
      id: "otroLider",
      etiqueta: "Nombre o código del líder",
      tipo: "texto",
      placeholder: "Escribe y escoge de la lista",
      lista: candidatos.map((c) => ({ valor: `${c.codigo} — ${c.nombre}`, texto: c.nombre })),
      mostrarSi: { campo: "destino", valor: "otro" },
    });
  }

  abrirModal({
    titulo: `Retirar a ${p.nombre}`,
    mensaje,
    campos,
    textoConfirmar: "Retirar",
    peligro: true,
    onConfirmar: async ({ motivo, destino, otroLider }) => {
      if ((motivo || "").trim().length < 5) return "Escribe el motivo del retiro (mínimo 5 letras).";
      const cuerpo = { id: p.id, motivo };
      if (equipo.length > 0) {
        if (destino === "otro") {
          const elegido = resolverLider(otroLider, candidatos);
          if (!elegido) return "Escoge un líder de la lista (escribe su nombre o código).";
          cuerpo.destino = elegido.codigo;
        } else {
          cuerpo.destino = destino;
        }
      }
      const { ok, data } = await postAdmin("/api/admin/retirar", cuerpo);
      if (!ok) return data.error || "No se pudo retirar.";
      await recargarTodo();
      return null;
    },
  });
}

async function reactivarPersona(p) {
  if (!confirm(`¿Reactivar a ${p.nombre}? Vuelve a la red activa (si quien lo invitó fue retirado, queda sin líder).`)) return;
  const { ok, data } = await postAdmin("/api/admin/reactivar", { id: p.id });
  if (!ok) return alert(data.error || "No se pudo reactivar.");
  await recargarTodo();
}

function borrarDatos(p) {
  abrirModal({
    titulo: "Borrar datos definitivamente",
    mensaje:
      `Se borran para siempre el nombre, teléfono y cédula de ${p.nombre}. Queda un registro anónimo para que los conteos y pagos del pasado no cambien. ` +
      "No se puede deshacer. Ojo: las copias de seguridad automáticas guardan los datos anteriores durante 14 días.",
    campos: [
      { id: "confirmacion", etiqueta: "Escribe BORRAR para confirmar", tipo: "texto" },
      { id: "password", etiqueta: "Tu clave de administrador", tipo: "clave" },
    ],
    textoConfirmar: "Borrar definitivamente",
    peligro: true,
    onConfirmar: async ({ confirmacion, password }) => {
      if (confirmacion !== "BORRAR") return "Escribe la palabra BORRAR (en mayúsculas) para confirmar.";
      if (!password) return "Escribe tu clave de administrador.";
      const { ok, data } = await postAdmin("/api/admin/borrar-datos", { id: p.id, confirmacion, password });
      if (!ok) return data.error || "No se pudo borrar.";
      await recargarTodo();
      return null;
    },
  });
}

async function contarHeredada(p) {
  if (!confirm(`¿Autorizar que ${p.nombre} SÍ cuente para la bonificación de su nuevo líder?`)) return;
  const { ok, data } = await postAdmin("/api/admin/contar-heredada", { id: p.id });
  if (!ok) return alert(data.error || "No se pudo autorizar.");
  await recargarTodo();
}

function filaRetiro(titulo, detalle, botones) {
  const li = document.createElement("li");
  const info = document.createElement("div");
  const t = document.createElement("strong");
  t.textContent = titulo;
  const d = document.createElement("div");
  d.className = "detalle";
  d.textContent = detalle;
  info.append(t, d);
  const acc = document.createElement("div");
  acc.style.display = "flex";
  acc.style.gap = "6px";
  botones.forEach((b) => acc.appendChild(b));
  li.append(info, acc);
  return li;
}

function renderRetiros(plano) {
  const porCodigo = {};
  plano.forEach((p) => {
    if (p.codigo) porCodigo[p.codigo] = p;
  });
  const nombreDe = (codigo) => (codigo ? (porCodigo[codigo] ? `${porCodigo[codigo].nombre} (${codigo})` : codigo) : "nadie");

  // Retirados
  const retirados = plano.filter((p) => p.estado === "retirado");
  document.getElementById("retCuenta").textContent = `(${retirados.length})`;
  const ulRet = document.getElementById("retListaRetirados");
  ulRet.innerHTML = "";
  if (retirados.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Todavía no hay personas retiradas.";
    ulRet.appendChild(li);
  }
  retirados.forEach((p) => {
    const borrado = String(p.cedula).startsWith("ELIMINADO-");
    const quien = p.retirado_por === "admin" ? "el administrador" : (p.retirado_por || "").replace("lider:", "el líder ");
    const detalle =
      `${p.rol === "lider" ? "Líder" : "Persona"} · Retirado el ${p.retirado_en || "?"} por ${quien}` +
      (p.retiro_motivo ? ` · Motivo: ${p.retiro_motivo}` : "") +
      (borrado ? " · Datos borrados" : "");
    const botones = [];
    if (!borrado) {
      botones.push(botonNomina("Reactivar", "secundario", () => reactivarPersona(p)));
      botones.push(botonNomina("Borrar datos", "peligro", () => borrarDatos(p)));
    }
    ulRet.appendChild(filaRetiro(p.nombre, detalle, botones));
  });

  // Heredados (activos que cambiaron de lider)
  const heredados = plano.filter((p) => p.heredada && p.estado !== "retirado");
  const ulHer = document.getElementById("retListaHeredados");
  ulHer.innerHTML = "";
  if (heredados.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No hay personas heredadas.";
    ulHer.appendChild(li);
  }
  heredados.forEach((p) => {
    const detalle = `Ahora con: ${nombreDe(p.referido_por)} · Antes con: ${nombreDe(p.referido_original)}`;
    ulHer.appendChild(filaRetiro(p.nombre, detalle, [botonNomina("Contar para su líder", "secundario", () => contarHeredada(p))]));
  });

  mostrarResultadosBusquedaRetiro();
}

function mostrarResultadosBusquedaRetiro() {
  const ul = document.getElementById("retResultados");
  const q = normalizarTexto(document.getElementById("retBuscar").value.trim());
  ul.innerHTML = "";
  if (q.length < 2) return;
  const activos = aplanar(window._arbolCompleto || [], []).filter((p) => p.estado !== "retirado");
  const encontrados = activos
    .filter((p) => normalizarTexto(`${p.nombre} ${p.cedula} ${p.codigo || ""}`).includes(q))
    .slice(0, 8);
  if (encontrados.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No se encontró a nadie activo con esa búsqueda.";
    ul.appendChild(li);
    return;
  }
  encontrados.forEach((p) => {
    const detalle = `${p.rol === "lider" ? "Líder " + (p.codigo || "") : "Persona"} · C.C. ${p.cedula}`;
    ul.appendChild(filaRetiro(p.nombre, detalle, [botonNomina("Retirar", "peligro", () => iniciarRetiro(p))]));
  });
}

document.getElementById("retBuscar").addEventListener("input", mostrarResultadosBusquedaRetiro);


// ================= Completar genero (opcional) para registros que no lo tienen =================
const ETIQUETAS_GENERO = { hombre: "Hombre", mujer: "Mujer", no_binario: "No binario", otra: "Otra identidad" };
window.ETIQUETA_GENERO = { hombre: "Hombre", mujer: "Mujer", no_binario: "No binario", otra: "Otra identidad de género", "": "Sin dato" };

function renderGeneros(plano) {
  const sin = plano.filter((p) => p.estado !== "retirado" && !["hombre", "mujer", "no_binario", "otra"].includes(p.genero));
  const ul = document.getElementById("genLista");
  ul.innerHTML = "";
  document.getElementById("genCuenta").textContent = sin.length
    ? `${sin.length} persona(s) sin dato de género.`
    : "Todas las personas tienen dato de género. ¡Listo!";
  sin.slice(0, 30).forEach((p) => {
    const botones = Object.keys(ETIQUETAS_GENERO).map((clave) =>
      botonNomina(ETIQUETAS_GENERO[clave], "secundario", async () => {
        const { ok, data } = await postAdmin("/api/admin/genero", { id: p.id, genero: clave });
        if (!ok) return alert(data.error || "No se pudo guardar.");
        p.genero = clave; // se actualiza en pantalla sin recargar todo
        renderGeneros(aplanar(window._arbolCompleto || [], []));
      })
    );
    const li = filaRetiro(p.nombre, `${p.rol === "lider" ? "Líder " + (p.codigo || "") : "Persona"} · C.C. ${p.cedula}`, botones);
    li.lastChild.style.flexWrap = "wrap";
    ul.appendChild(li);
  });
  document.getElementById("genMas").textContent = sin.length > 30 ? `Se muestran las primeras 30; al completarlas salen las siguientes.` : "";
}

// Si se llego con un ancla (ej: /admin.html#retiros desde otra pagina), baja a esa seccion cuando el panel ya cargo
(function () {
  const ancla = window.location.hash;
  if (!ancla) return;
  const t = setInterval(() => {
    const el = document.querySelector(ancla);
    if (el && el.offsetParent !== null) {
      clearInterval(t);
      el.scrollIntoView({ block: "start" });
    }
  }, 300);
  setTimeout(() => clearInterval(t), 8000);
})();
