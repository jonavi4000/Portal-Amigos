// Pagina "Arbol completo": diagrama con caritas, zoom, arrastre, ramas que se abren/cierran y buscador.
(async function () {
  construirMenu("arbol");
  let datos;
  try {
    datos = await cargarRed();
  } catch (e) {
    return errorPagina("No se pudieron cargar los datos. Recarga la página.");
  }
  if (!datos) return;

  const NW = 150, NH = 100, VH = 40, GAPX = 22, GAPY = 62;
  const lienzo = document.getElementById("lienzo");
  const escena = document.getElementById("escena");
  let mostrarRetirados = false;
  let vista = { x: 0, y: 0, k: 1 };
  let seleccionado = null;

  // ---------- Modelo ----------
  function crear(d, padre) {
    const n = { d, padre, abierto: false, hijos: [], equipo: 0 };
    n.hijos = (d.hijos || []).map((h) => crear(h, n));
    return n;
  }
  const raiz = { virtual: true, d: { nombre: "Red completa", hijos: [] }, padre: null, abierto: true, hijos: [], equipo: 0 };
  raiz.hijos = datos.arbol.map((r) => crear(r, raiz));
  raiz.hijos.forEach((h) => {
    h.abierto = true; // al inicio se ven las raices y sus hijos
  });
  const activo = (n) => n.d.estado !== "retirado";
  function contar(n) {
    n.equipo = 0;
    n.hijos.forEach((h) => {
      n.equipo += (activo(h) ? 1 : 0) + contar(h);
    });
    return n.equipo;
  }
  contar(raiz);
  const todosNodos = [];
  (function juntar(n) {
    n.hijos.forEach((h) => {
      todosNodos.push(h);
      juntar(h);
    });
  })(raiz);

  const visibles = (n) => (n.abierto ? n.hijos.filter((h) => mostrarRetirados || activo(h)) : []);

  // ---------- Distribucion ----------
  function medir(n) {
    const hs = visibles(n);
    hs.forEach(medir);
    const suma = hs.reduce((t, h) => t + h.w, 0) + GAPX * Math.max(0, hs.length - 1);
    n.hijosAncho = suma;
    n.w = Math.max(NW, suma);
  }
  const yNivel = (l) => (l === 0 ? 0 : VH + GAPY + (l - 1) * (NH + GAPY));
  function colocar(n, xIni, nivel) {
    n.x = xIni + n.w / 2;
    n.y = yNivel(nivel);
    n.h = n.virtual ? VH : NH;
    let cx = xIni + (n.w - n.hijosAncho) / 2;
    visibles(n).forEach((h) => {
      colocar(h, cx, nivel + 1);
      cx += h.w + GAPX;
    });
  }

  // ---------- Dibujo ----------
  function elNodo(n) {
    const d = n.d;
    const div = document.createElement("div");
    div.className = "nodo-arbol" + (n.virtual ? " virtual" : "") + (d.estado === "retirado" ? " retirado" : "") + (n === seleccionado ? " seleccionado" : "");
    div.style.left = n.x - NW / 2 + "px";
    div.style.top = n.y + "px";
    div.style.height = n.h + "px";
    div.dataset.id = n.virtual ? "raiz" : d.id;
    if (n.virtual) {
      div.textContent = `${d.nombre} · ${n.equipo}`;
      return div;
    }
    div.tabIndex = 0;
    div.setAttribute("role", "button");
    const av = document.createElement("div");
    av.className = "nodo-av";
    av.innerHTML = avatarSVG(d.genero, { rol: d.rol, retirado: d.estado === "retirado", tam: 44 });
    const nombre = document.createElement("div");
    nombre.className = "nombre";
    nombre.textContent = d.nombre;
    const sub = document.createElement("div");
    sub.className = "sub";
    sub.textContent = d.estado === "retirado" ? "Retirado" : n.equipo > 0 ? `${n.equipo} en su equipo` : d.rol === "lider" ? d.codigo : "Persona";
    div.append(av, nombre, sub);
    const hay = n.hijos.filter((h) => mostrarRetirados || activo(h)).length;
    if (hay > 0) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "abrir";
      b.setAttribute("aria-label", n.abierto ? "Cerrar equipo" : "Abrir equipo");
      b.textContent = n.abierto ? "−" : `+${hay}`;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        n.abierto = !n.abierto;
        dibujar();
      });
      div.appendChild(b);
    }
    const elegir = () => {
      if (movido) return;
      seleccionado = n;
      mostrarDetalle(n);
      escena.querySelectorAll(".nodo-arbol.seleccionado").forEach((e) => e.classList.remove("seleccionado"));
      div.classList.add("seleccionado");
    };
    div.addEventListener("click", elegir);
    div.addEventListener("keydown", (e) => {
      if (e.key === "Enter") elegir();
    });
    return div;
  }

  function dibujar() {
    medir(raiz);
    colocar(raiz, 0, 0);
    escena.innerHTML = "";
    const lineas = [];
    const nodos = [];
    let maxY = 0;
    (function recorrer(n) {
      nodos.push(n);
      maxY = Math.max(maxY, n.y + n.h);
      visibles(n).forEach((h) => {
        const y1 = n.y + n.h, y2 = h.y, medio = y1 + (y2 - y1) / 2;
        lineas.push(`M${n.x} ${y1} V${medio} H${h.x} V${y2}`);
        recorrer(h);
      });
    })(raiz);
    const ancho = raiz.w, alto = maxY + 30;
    escena.style.width = ancho + "px";
    escena.style.height = alto + "px";
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", ancho);
    svg.setAttribute("height", alto);
    svg.setAttribute("class", "lineas-arbol");
    lineas.forEach((d) => {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    });
    escena.appendChild(svg);
    nodos.forEach((n) => escena.appendChild(elNodo(n)));
    aplicarVista();
  }

  // ---------- Vista (zoom y arrastre) ----------
  function aplicarVista() {
    escena.style.transform = `translate(${vista.x}px, ${vista.y}px) scale(${vista.k})`;
  }
  function encajar() {
    const w = lienzo.clientWidth;
    vista.k = Math.min(1, (w - 40) / Math.max(raiz.w, 1));
    vista.k = Math.max(0.3, vista.k);
    vista.x = (w - raiz.w * vista.k) / 2;
    vista.y = 20;
    aplicarVista();
  }
  function zoom(f, px, py) {
    const k2 = Math.min(2, Math.max(0.25, vista.k * f));
    if (px === undefined) {
      px = lienzo.clientWidth / 2;
      py = lienzo.clientHeight / 2;
    }
    vista.x = px - (px - vista.x) * (k2 / vista.k);
    vista.y = py - (py - vista.y) * (k2 / vista.k);
    vista.k = k2;
    aplicarVista();
  }
  function centrarEn(n) {
    vista.k = Math.max(vista.k, 0.8);
    vista.x = lienzo.clientWidth / 2 - n.x * vista.k;
    vista.y = 90 - n.y * vista.k;
    aplicarVista();
  }
  let arrastrando = false, movido = false, inicio = null;
  lienzo.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".zoom-botones") || e.target.closest("button")) return;
    arrastrando = true;
    movido = false;
    inicio = { x: e.clientX, y: e.clientY, vx: vista.x, vy: vista.y };
    lienzo.classList.add("arrastrando");
  });
  window.addEventListener("pointermove", (e) => {
    if (!arrastrando) return;
    const dx = e.clientX - inicio.x, dy = e.clientY - inicio.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) movido = true;
    vista.x = inicio.vx + dx;
    vista.y = inicio.vy + dy;
    aplicarVista();
  });
  window.addEventListener("pointerup", () => {
    if (!arrastrando) return;
    arrastrando = false;
    lienzo.classList.remove("arrastrando");
    setTimeout(() => (movido = false), 0);
  });
  lienzo.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const r = lienzo.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false }
  );
  document.getElementById("arMas").addEventListener("click", () => zoom(1.25));
  document.getElementById("arMenos").addEventListener("click", () => zoom(0.8));
  document.getElementById("arCentrar").addEventListener("click", encajar);

  // ---------- Botones de la barra ----------
  document.getElementById("arExpandir").addEventListener("click", () => {
    const visiblesTotal = todosNodos.filter((n) => mostrarRetirados || activo(n)).length;
    if (visiblesTotal > 800 && !confirm(`Son ${visiblesTotal} personas: dibujarlas todas puede ir lento. ¿Continuar?`)) return;
    todosNodos.forEach((n) => (n.abierto = true));
    dibujar();
    encajar();
  });
  document.getElementById("arContraer").addEventListener("click", () => {
    todosNodos.forEach((n) => (n.abierto = false));
    raiz.hijos.forEach((h) => (h.abierto = true));
    dibujar();
    encajar();
  });
  document.getElementById("arRetirados").addEventListener("change", (e) => {
    mostrarRetirados = e.target.checked;
    dibujar();
  });

  // ---------- Detalle ----------
  function mostrarDetalle(n) {
    const d = n.d;
    const caja = document.getElementById("arDetalle");
    const lugar = d.tipo_zona === "urbana" ? `Comuna ${d.comuna || "?"} · ${d.barrio || "?"}` : `Rural · ${d.vereda || "?"}`;
    const genero = (window.ETIQUETA_GENERO || {})[["hombre", "mujer", "no_binario", "otra"].includes(d.genero) ? d.genero : ""];
    caja.classList.remove("oculto");
    caja.innerHTML =
      `<div class="detalle-nodo">` +
      `<span class="avatar-mini grande">${avatarSVG(d.genero, { rol: d.rol, retirado: d.estado === "retirado", tam: 64 })}</span>` +
      `<div><h2 style="margin:0 0 4px;">${esc(d.nombre)}</h2>` +
      `<div class="subtitulo" style="margin:0 0 6px;">${d.rol === "lider" ? "Líder " + esc(d.codigo) : "Persona simple"}${d.estado === "retirado" ? " · Retirado" : ""}${d.heredada ? " · Heredado" : ""}</div>` +
      `<div class="datos-nodo"><span>Tel. ${esc(d.telefono)}</span><span>C.C. ${esc(d.cedula)}</span><span>${esc(lugar)}</span><span>${esc(d.rango_edad)}</span><span>${esc(genero)}</span>` +
      `<span>${n.equipo} en su equipo</span><span>Registrado: ${esc(String(d.creado_en || "").slice(0, 10))}</span></div></div></div>`;
  }

  // ---------- Buscador ----------
  const buscar = document.getElementById("arBuscar");
  const lista = document.getElementById("arResultados");
  function irA(n) {
    for (let p = n.padre; p && !p.virtual; p = p.padre) p.abierto = true;
    if (!mostrarRetirados && !activo(n)) {
      mostrarRetirados = true;
      document.getElementById("arRetirados").checked = true;
    }
    seleccionado = n;
    dibujar();
    centrarEn(n);
    mostrarDetalle(n);
    const e = escena.querySelector(`.nodo-arbol[data-id="${n.d.id}"]`);
    if (e) {
      e.classList.add("resaltado");
      setTimeout(() => e.classList.remove("resaltado"), 2500);
    }
    lista.classList.add("oculto");
  }
  function resultados(q) {
    const t = normalizarTexto(q);
    if (t.length < 2) return [];
    return todosNodos.filter((n) => normalizarTexto(`${n.d.nombre} ${n.d.cedula} ${n.d.codigo || ""}`).includes(t)).slice(0, 8);
  }
  buscar.addEventListener("input", () => {
    const rs = resultados(buscar.value);
    lista.innerHTML = "";
    lista.classList.toggle("oculto", rs.length === 0);
    rs.forEach((n) => {
      const li = document.createElement("li");
      li.tabIndex = 0;
      li.textContent = `${n.d.nombre} · ${n.d.rol === "lider" ? n.d.codigo : "persona"}${activo(n) ? "" : " · retirado"}`;
      li.addEventListener("click", () => irA(n));
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter") irA(n);
      });
      lista.appendChild(li);
    });
  });
  buscar.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const rs = resultados(buscar.value);
      if (rs.length) irA(rs[0]);
    }
  });

  dibujar();
  encajar();
  const pedido = new URLSearchParams(location.search).get("buscar");
  if (pedido) {
    buscar.value = pedido;
    const t = normalizarTexto(pedido);
    const n = todosNodos.find((x) => normalizarTexto(x.d.codigo || "") === t || normalizarTexto(x.d.cedula) === t) || resultados(pedido)[0];
    if (n) irA(n);
  }
})();
