// Piezas comunes de las paginas del admin (Lideres, Estadisticas, Arbol): menu lateral, carga de datos y salida.
function esc(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const ICONOS = {
  resumen: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  mapa: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  nomina: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  lideres: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
  stats: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  arbol: '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>',
  gestion: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
};
const icono = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONOS[n]}</svg>`;

// Menu lateral igual al del panel; "activa" = lideres | estadisticas | arbol
function construirMenu(activa) {
  const item = (clave, href, texto, ic) =>
    `<a class="navlink${clave === activa ? " activo" : ""}" href="${href}">${icono(ic)}<span>${texto}</span></a>`;
  const aside = document.createElement("aside");
  aside.className = "barra-lateral";
  aside.innerHTML =
    `<div class="marca-sidebar"><span class="logo-mark"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span><span>Portal Amigos</span></div>` +
    `<div class="nav-grupo">Panel</div>` +
    item("", "/admin.html", "Resumen", "resumen") +
    item("", "/admin.html#mapa", "Mapa de barrios", "mapa") +
    item("", "/admin.html#nomina", "Nómina", "nomina") +
    `<div class="nav-grupo">Red</div>` +
    item("lideres", "/lideres.html", "Líderes", "lideres") +
    item("estadisticas", "/estadisticas.html", "Estadísticas", "stats") +
    item("arbol", "/arbol.html", "Árbol completo", "arbol") +
    `<div class="nav-grupo">Gestión</div>` +
    item("", "/admin.html#retiros", "Retiros y género", "gestion") +
    `<div class="salir"><a href="#" id="botonSalir" class="navlink">${icono("salir")}<span>Salir</span></a></div>`;
  document.querySelector(".layout-panel").prepend(aside);
  document.getElementById("botonSalir").addEventListener("click", async (e) => {
    e.preventDefault();
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/admin.html";
  });
}

// Carga el arbol completo (todas las personas). Sin sesion de admin -> manda al login.
async function cargarRed() {
  const resp = await fetch("/api/arbol-completo");
  if (resp.status === 401) {
    window.location.href = "/admin.html";
    return null;
  }
  if (!resp.ok) throw new Error("No se pudieron cargar los datos.");
  return resp.json();
}

function normalizarTexto(t) {
  return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function celdaCSV(v) {
  let t = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
  return '"' + t.replace(/"/g, '""') + '"';
}

function descargarCSV(nombre, filas) {
  const csv = "\uFEFF" + filas.map((f) => f.map(celdaCSV).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nombre}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function tarjetaStat(clase, iconoNombre, valor, etiqueta) {
  return `<div class="tarjeta-stat ${clase}"><span class="ico-stat">${icono(iconoNombre)}</span><div class="valor">${esc(valor)}</div><div class="etiqueta">${esc(etiqueta)}</div></div>`;
}
function errorPagina(msg) {
  const e = document.getElementById("errorPagina");
  if (e) {
    e.textContent = msg;
    e.classList.remove("oculto");
  }
}
