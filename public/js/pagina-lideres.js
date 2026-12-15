// Pagina "Lideres": tarjetas, graficas y la tabla de lideres con su detalle.
(async function () {
  construirMenu("lideres");
  let datos;
  try {
    datos = await cargarRed();
  } catch (e) {
    return errorPagina("No se pudieron cargar los datos. Recarga la página.");
  }
  if (!datos) return;

  const todos = aplanar(datos.arbol);
  const activos = todos.filter(esActivo);
  const lideres = calcularLideres(datos.arbol);
  const dias = registrosPorDia(activos, 30);
  const con = lideres.filter((l) => l.directos > 0).length;
  const sin = lideres.length - con;

  document.getElementById("lrTarjetas").innerHTML =
    tarjetaStat("morado", "lideres", lideres.length, "Líderes activos") +
    tarjetaStat("verde", "resumen", con, "Con registros") +
    tarjetaStat("naranja", "stats", sin, "Sin registros") +
    tarjetaStat("", "arbol", sumaUltimos(dias, 7), "Registros en 7 días") +
    tarjetaStat("", "arbol", sumaUltimos(dias, 30), "Registros en 30 días");

  const top = lideres.slice().sort((a, b) => b.equipo - a.equipo || b.directos - a.directos).slice(0, 10);
  barrasH(document.getElementById("grTop"), top.map((l) => ({ etiqueta: l.nombre, valor: l.equipo, parte: l.directos })), {
    titulo: "Líderes con más personas en su equipo",
    vacio: "Todavía no hay líderes con equipo.",
  });
  dona(
    document.getElementById("grDona"),
    [
      { etiqueta: "Con registros", valor: con, color: "#087939" },
      { etiqueta: "Sin registros", valor: sin, color: "#e70511" },
    ],
    { centro: lideres.length, subcentro: "líderes", titulo: "Líderes con y sin registros", vacio: "Todavía no hay líderes." }
  );
  lineaDias(document.getElementById("grDias"), dias, { titulo: "Registros por día" });

  // ---------- Tabla ----------
  function filtrados() {
    const estado = document.getElementById("lrEstado").value;
    const q = normalizarTexto(document.getElementById("lrBuscar").value);
    return lideres.filter((l) => {
      if (estado === "sin" && l.directos > 0) return false;
      if (estado === "con" && l.directos === 0) return false;
      if (q && !normalizarTexto(`${l.nombre} ${l.cedula} ${l.codigo}`).includes(q)) return false;
      return true;
    });
  }

  function detalle(l) {
    const tr = document.createElement("tr");
    tr.className = "detalle-lider";
    const td = document.createElement("td");
    td.colSpan = 9;
    const caja = document.createElement("div");
    caja.className = "detalle-lider-caja";
    const izq = document.createElement("div");
    const t = document.createElement("strong");
    t.textContent = l.personasDirectas.length ? "Personas que tiene directamente:" : "Todavía no tiene personas registradas.";
    izq.appendChild(t);
    const ul = document.createElement("ul");
    ul.className = "lista-mini";
    l.personasDirectas.slice(0, 12).forEach((p) => {
      const li = document.createElement("li");
      li.innerHTML = `<span class="avatar-mini chico">${avatarSVG(p.genero, { rol: p.rol, tam: 28 })}</span>`;
      const s = document.createElement("span");
      s.textContent = `${p.nombre}${p.heredada ? " (heredado)" : ""}${p.rol === "lider" ? " · líder" : ""}`;
      li.appendChild(s);
      ul.appendChild(li);
    });
    if (l.personasDirectas.length > 12) {
      const li = document.createElement("li");
      li.textContent = `… y ${l.personasDirectas.length - 12} más`;
      ul.appendChild(li);
    }
    izq.appendChild(ul);
    const a = document.createElement("a");
    a.className = "secundario chico enlace-boton";
    a.href = `/arbol.html?buscar=${encodeURIComponent(l.codigo)}`;
    a.textContent = "Ver en el árbol";
    izq.appendChild(a);

    const der = document.createElement("div");
    der.className = "detalle-lider-grafica";
    const t2 = document.createElement("strong");
    t2.textContent = "Registros de su equipo (30 días)";
    const g = document.createElement("div");
    der.append(t2, g);
    caja.append(izq, der);
    td.appendChild(caja);
    tr.appendChild(td);
    // dibujar despues de insertarlo no es necesario: es SVG independiente
    lineaDias(g, registrosPorDia(l.fechasEquipo.map((f) => ({ creado_en: f })), 30), { alto: 160, titulo: "Registros del equipo" });
    return tr;
  }

  function dibujar() {
    const lista = filtrados();
    document.getElementById("lrConteo").textContent = `Mostrando ${lista.length} de ${lideres.length} líderes.`;
    const cuerpo = document.getElementById("lrCuerpo");
    cuerpo.innerHTML = "";
    if (!lista.length) {
      cuerpo.innerHTML = '<tr><td colspan="9">No hay líderes con ese filtro.</td></tr>';
      return;
    }
    lista.forEach((l) => {
      const primer = l.nombre.split(" ")[0];
      const msg = `Hola ${primer}, te escribimos de la campaña. ¿Cómo vas con tus invitaciones? Cualquier duda te ayudamos.`;
      const contacto = /^3\d{9}$/.test(l.telefono)
        ? `<a class="link-wsp-lider" target="_blank" rel="noopener" href="https://wa.me/57${esc(l.telefono)}?text=${encodeURIComponent(msg)}">Escribirle</a>`
        : "—";
      const estado = l.directos === 0 ? '<span class="estado-lider sin">Sin registros</span>' : '<span class="estado-lider ok">Activo</span>';
      const extra = l.directosLideres ? ` <small>(${l.directosLideres} líder${l.directosLideres > 1 ? "es" : ""})</small>` : "";
      const tr = document.createElement("tr");
      tr.className = "fila-click";
      tr.tabIndex = 0;
      tr.innerHTML =
        `<td><div class="celda-lider"><span class="avatar-mini">${avatarSVG(l.genero, { rol: "lider", tam: 36 })}</span><strong>${esc(l.nombre)}</strong></div></td>` +
        `<td>${esc(l.codigo)}</td><td>${esc(l.telefono)}</td><td>${esc(l.lugar)}</td>` +
        `<td><strong>${l.directos}</strong>${extra}</td><td>${l.equipo}</td>` +
        `<td>${l.ultima ? esc(l.ultima.slice(0, 10)) : "—"}</td><td>${estado}</td><td>${contacto}</td>`;
      let abierto = null;
      const alternar = (e) => {
        if (e.target.closest("a")) return;
        if (abierto) {
          abierto.remove();
          abierto = null;
        } else {
          abierto = detalle(l);
          tr.after(abierto);
        }
      };
      tr.addEventListener("click", alternar);
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter") alternar(e);
      });
      cuerpo.appendChild(tr);
    });
  }

  document.getElementById("lrEstado").addEventListener("change", dibujar);
  document.getElementById("lrBuscar").addEventListener("input", dibujar);
  document.getElementById("lrExportar").addEventListener("click", () => {
    const filas = [["Líder", "Código", "Cédula", "Teléfono", "Barrio / sector", "Invitados directos", "Equipo total", "Último registro", "Estado"]];
    filtrados().forEach((l) =>
      filas.push([l.nombre, l.codigo, l.cedula, l.telefono, l.lugar, l.directos, l.equipo, l.ultima ? l.ultima.slice(0, 10) : "", l.directos === 0 ? "Sin registros" : "Activo"])
    );
    descargarCSV("lideres", filas);
  });
  dibujar();
})();
