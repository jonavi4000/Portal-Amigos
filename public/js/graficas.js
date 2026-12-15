// Graficas dibujadas a mano en SVG (sin librerias externas, sin internet).
// barrasH, dona y lineaDias. Todo el texto entra con textContent (nunca como HTML).
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const COLORES = ["#e70511", "#2563eb", "#087939", "#f59e0b", "#7c3aed", "#0d9488", "#db2777", "#6b7280"];

  function el(tag, attrs, texto) {
    const e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (texto !== undefined) e.textContent = texto;
    return e;
  }
  function vaciar(c) {
    while (c.firstChild) c.removeChild(c.firstChild);
  }
  function recortar(t, max) {
    t = String(t);
    return t.length > max ? t.slice(0, max - 1) + "…" : t;
  }
  function vacio(c, msg) {
    vaciar(c);
    const p = document.createElement("p");
    p.className = "grafica-vacia";
    p.textContent = msg || "Todavía no hay datos para mostrar.";
    c.appendChild(p);
  }

  // items: [{ etiqueta, valor, parte? }]  -> parte = tramo oscuro dentro de la barra (ej: directos dentro del equipo)
  window.barrasH = function (cont, items, op) {
    const o = op || {};
    if (!items.length || items.every((i) => !i.valor)) return vacio(cont, o.vacio);
    vaciar(cont);
    const W = 520, filaH = 32, izq = o.izq || 150, der = 40, alto = items.length * filaH + 6;
    const max = Math.max(...items.map((i) => i.valor), 1);
    const svg = el("svg", { viewBox: `0 0 ${W} ${alto}`, class: "grafica-svg", role: "img", "aria-label": o.titulo || "Gráfica de barras" });
    items.forEach((it, i) => {
      const y = i * filaH + 3;
      const ancho = Math.max(2, ((W - izq - der) * it.valor) / max);
      const g = el("g");
      g.appendChild(el("title", {}, `${it.etiqueta}: ${it.valor}${it.parte !== undefined ? ` (directos: ${it.parte})` : ""}`));
      g.appendChild(el("text", { x: izq - 8, y: y + 18, "text-anchor": "end", class: "graf-et" }, recortar(it.etiqueta, 22)));
      g.appendChild(el("rect", { x: izq, y: y + 4, width: ancho, height: 20, rx: 4, fill: o.color || "#fca5a5" }));
      if (it.parte !== undefined && it.valor > 0) {
        g.appendChild(el("rect", { x: izq, y: y + 4, width: Math.max(2, (ancho * it.parte) / it.valor), height: 20, rx: 4, fill: o.colorParte || "#e70511" }));
      }
      g.appendChild(el("text", { x: izq + ancho + 6, y: y + 19, class: "graf-val" }, String(it.valor)));
      svg.appendChild(g);
    });
    cont.appendChild(svg);
  };

  // items: [{ etiqueta, valor, color? }]
  window.dona = function (cont, items, op) {
    const o = op || {};
    const total = items.reduce((t, i) => t + i.valor, 0);
    if (!total) return vacio(cont, o.vacio);
    vaciar(cont);
    const caja = document.createElement("div");
    caja.className = "dona-caja";
    const R = 70, grosor = 26, C = 2 * Math.PI * R;
    const svg = el("svg", { viewBox: "0 0 200 200", class: "dona-svg", role: "img", "aria-label": o.titulo || "Gráfica circular" });
    svg.appendChild(el("circle", { cx: 100, cy: 100, r: R, fill: "none", stroke: "#eef0f3", "stroke-width": grosor }));
    let acumulado = 0;
    items.forEach((it, i) => {
      if (!it.valor) return;
      const largo = (it.valor / total) * C;
      const c = el("circle", {
        cx: 100, cy: 100, r: R, fill: "none", stroke: it.color || COLORES[i % COLORES.length], "stroke-width": grosor,
        "stroke-dasharray": `${largo} ${C - largo}`, "stroke-dashoffset": -acumulado, transform: "rotate(-90 100 100)",
      });
      c.appendChild(el("title", {}, `${it.etiqueta}: ${it.valor} (${Math.round((it.valor / total) * 100)}%)`));
      svg.appendChild(c);
      acumulado += largo;
    });
    svg.appendChild(el("text", { x: 100, y: 104, "text-anchor": "middle", class: "dona-centro" }, String(o.centro !== undefined ? o.centro : total)));
    if (o.subcentro) svg.appendChild(el("text", { x: 100, y: 122, "text-anchor": "middle", class: "dona-sub" }, o.subcentro));
    caja.appendChild(svg);
    const ul = document.createElement("ul");
    ul.className = "dona-leyenda";
    items.forEach((it, i) => {
      const li = document.createElement("li");
      const punto = document.createElement("span");
      punto.className = "dona-punto";
      punto.style.background = it.color || COLORES[i % COLORES.length];
      li.append(punto, document.createTextNode(`${it.etiqueta}: `));
      const b = document.createElement("strong");
      b.textContent = `${it.valor} (${Math.round((it.valor / total) * 100)}%)`;
      li.appendChild(b);
      ul.appendChild(li);
    });
    caja.appendChild(ul);
    cont.appendChild(caja);
  };

  // puntos: [{ fecha: "YYYY-MM-DD", valor }]
  window.lineaDias = function (cont, puntos, op) {
    const o = op || {};
    if (!puntos.length || puntos.every((p) => !p.valor)) return vacio(cont, o.vacio || "Todavía no hay registros en estos días.");
    vaciar(cont);
    const W = 640, H = o.alto || 220, mI = 34, mD = 12, mS = 14, mB = 28;
    const max0 = Math.max(...puntos.map((p) => p.valor), 1);
    const paso = max0 <= 5 ? 1 : max0 <= 10 ? 2 : max0 <= 25 ? 5 : max0 <= 50 ? 10 : Math.pow(10, Math.floor(Math.log10(max0)));
    const max = Math.ceil(max0 / paso) * paso;
    const x = (i) => mI + ((W - mI - mD) * i) / Math.max(1, puntos.length - 1);
    const y = (v) => H - mB - ((H - mB - mS) * v) / max;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "grafica-svg", role: "img", "aria-label": o.titulo || "Registros por día" });
    for (let v = 0; v <= max; v += paso) {
      svg.appendChild(el("line", { x1: mI, x2: W - mD, y1: y(v), y2: y(v), stroke: "#e6e8ec", "stroke-width": 1 }));
      svg.appendChild(el("text", { x: mI - 6, y: y(v) + 4, "text-anchor": "end", class: "graf-eje" }, String(v)));
    }
    const lineaPts = puntos.map((p, i) => `${x(i)},${y(p.valor)}`).join(" ");
    svg.appendChild(el("polygon", { points: `${x(0)},${y(0)} ${lineaPts} ${x(puntos.length - 1)},${y(0)}`, fill: "#e7051118" }));
    svg.appendChild(el("polyline", { points: lineaPts, fill: "none", stroke: o.color || "#e70511", "stroke-width": 2.5, "stroke-linejoin": "round" }));
    const cada = puntos.length > 14 ? 5 : 1;
    puntos.forEach((p, i) => {
      const c = el("circle", { cx: x(i), cy: y(p.valor), r: 3.2, fill: "#fff", stroke: o.color || "#e70511", "stroke-width": 2 });
      c.appendChild(el("title", {}, `${p.fecha.slice(8, 10)}/${p.fecha.slice(5, 7)}: ${p.valor} registro(s)`));
      svg.appendChild(c);
      if (i % cada === 0 || i === puntos.length - 1) {
        svg.appendChild(el("text", { x: x(i), y: H - 8, "text-anchor": "middle", class: "graf-eje" }, `${p.fecha.slice(8, 10)}/${p.fecha.slice(5, 7)}`));
      }
    });
    cont.appendChild(svg);
  };
})();
