// Calculos de la red para las paginas de Lideres, Estadisticas y Arbol (sin pantalla, probables en Node).
// Todo cuenta solo la red ACTIVA: los retirados no entran en los numeros.

const RANGOS_EDAD = ["18-26", "27-35", "36-45", "46-55", "56-65", "66 o más"];
const GENEROS = [
  { clave: "hombre", texto: "Hombre" },
  { clave: "mujer", texto: "Mujer" },
  { clave: "no_binario", texto: "No binario" },
  { clave: "otra", texto: "Otra identidad de género" },
  { clave: "", texto: "Sin dato" },
];

function aplanar(nodos, acumulado = []) {
  (nodos || []).forEach((n) => {
    acumulado.push(n);
    if (n.hijos) aplanar(n.hijos, acumulado);
  });
  return acumulado;
}

const esActivo = (n) => n.estado !== "retirado";

// "YYYY-MM-DD" en hora local de una fecha
function diaLocal(d) {
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Registros por dia de los ultimos N dias (incluye hoy). creado_en llega como "YYYY-MM-DD HH:MM:SS".
function registrosPorDia(personas, dias = 30, hoy = new Date()) {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const puntos = [];
  const indice = {};
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const clave = diaLocal(d);
    indice[clave] = puntos.length;
    puntos.push({ fecha: clave, valor: 0 });
  }
  personas.forEach((p) => {
    const dia = String(p.creado_en || "").slice(0, 10);
    if (dia in indice) puntos[indice[dia]].valor += 1;
  });
  return puntos;
}

function sumaUltimos(puntos, n) {
  return puntos.slice(-n).reduce((t, p) => t + p.valor, 0);
}

function contar(personas, clave) {
  const m = new Map();
  personas.forEach((p) => {
    const k = clave(p);
    if (k === null || k === undefined) return;
    m.set(k, (m.get(k) || 0) + 1);
  });
  return m;
}

// Barrios (y corregimientos) con mas personas. "Sin registro" y vacios se cuentan aparte.
// Si un nombre de barrio esta en dos comunas, se muestra "Nombre (Comuna)".
function topBarrios(personas, limite = 15) {
  const porNombre = new Map();
  let sinUbicar = 0;
  personas.forEach((p) => {
    const nombre = p.tipo_zona === "urbana" ? p.barrio : p.vereda;
    if (!nombre || nombre === "Sin registro") {
      sinUbicar += 1;
      return;
    }
    const detalle = p.tipo_zona === "urbana" ? p.comuna || "" : "Rural";
    if (!porNombre.has(nombre)) porNombre.set(nombre, new Map());
    const m = porNombre.get(nombre);
    m.set(detalle, (m.get(detalle) || 0) + 1);
  });
  const items = [];
  porNombre.forEach((m, nombre) => {
    m.forEach((valor, detalle) => {
      const repetido = m.size > 1;
      items.push({ etiqueta: repetido && detalle ? `${nombre} (${detalle})` : nombre, valor });
    });
  });
  items.sort((a, b) => b.valor - a.valor || a.etiqueta.localeCompare(b.etiqueta, "es"));
  return { items: items.slice(0, limite), sinUbicar, totalBarrios: items.length };
}

function porComuna(personas) {
  const urbanas = personas.filter((p) => p.tipo_zona === "urbana");
  const m = contar(urbanas, (p) => p.comuna || "Sin comuna");
  const items = [...m.entries()].map(([etiqueta, valor]) => ({ etiqueta: "Comuna " + etiqueta, valor }));
  const rurales = personas.filter((p) => p.tipo_zona === "rural").length;
  if (rurales) items.push({ etiqueta: "Zona rural", valor: rurales });
  items.sort((a, b) => b.valor - a.valor);
  return items;
}

function porEdad(personas) {
  const m = contar(personas, (p) => p.rango_edad);
  return RANGOS_EDAD.map((r) => ({ etiqueta: r, valor: m.get(r) || 0 }));
}

function porGenero(personas) {
  const m = contar(personas, (p) => (["hombre", "mujer", "no_binario", "otra"].includes(p.genero) ? p.genero : ""));
  return GENEROS.map((g) => ({ clave: g.clave, etiqueta: g.texto, valor: m.get(g.clave) || 0 }));
}

function resumenGeneral(todos) {
  const activos = todos.filter(esActivo);
  return {
    total: activos.length,
    lideres: activos.filter((p) => p.rol === "lider").length,
    personas: activos.filter((p) => p.rol === "persona").length,
    urbana: activos.filter((p) => p.tipo_zona === "urbana").length,
    rural: activos.filter((p) => p.tipo_zona === "rural").length,
    retirados: todos.length - activos.length,
  };
}

// Lideres activos con sus numeros. "directos" no incluye a los heredados (no los registro el).
function calcularLideres(arbol) {
  function equipoDe(nodo) {
    const fechas = [];
    let total = 0;
    let ultima = "";
    (function bajar(n) {
      (n.hijos || []).filter(esActivo).forEach((h) => {
        total += 1;
        fechas.push(h.creado_en || "");
        if ((h.creado_en || "") > ultima) ultima = h.creado_en || "";
        bajar(h);
      });
    })(nodo);
    return { total, ultima, fechas };
  }
  const lista = [];
  (function recorrer(nodos) {
    nodos.forEach((n) => {
      if (!esActivo(n)) return;
      if (n.rol === "lider") {
        const e = equipoDe(n);
        const propios = (n.hijos || []).filter((h) => esActivo(h) && !h.heredada);
        lista.push({
          id: n.id,
          nombre: n.nombre,
          codigo: n.codigo || "",
          telefono: n.telefono || "",
          cedula: n.cedula || "",
          genero: n.genero || "",
          lugar: (n.tipo_zona === "urbana" ? n.barrio : n.vereda) || "",
          directos: propios.length,
          directosLideres: propios.filter((h) => h.rol === "lider").length,
          equipo: e.total,
          ultima: e.ultima,
          fechasEquipo: e.fechas,
          personasDirectas: (n.hijos || []).filter(esActivo),
        });
      }
      recorrer(n.hijos || []);
    });
  })(arbol || []);
  lista.sort((a, b) => a.directos - b.directos || a.nombre.localeCompare(b.nombre, "es"));
  return lista;
}

if (typeof module !== "undefined") {
  module.exports = { aplanar, esActivo, registrosPorDia, sumaUltimos, topBarrios, porComuna, porEdad, porGenero, resumenGeneral, calcularLideres, RANGOS_EDAD, GENEROS };
}
