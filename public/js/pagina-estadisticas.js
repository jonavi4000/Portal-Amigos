// Pagina "Estadisticas": barrios, zonas, edades y genero de la red activa.
(async function () {
  construirMenu("estadisticas");
  let datos;
  try {
    datos = await cargarRed();
  } catch (e) {
    return errorPagina("No se pudieron cargar los datos. Recarga la página.");
  }
  if (!datos) return;

  const todos = aplanar(datos.arbol);
  const activos = todos.filter(esActivo);
  const r = resumenGeneral(todos);
  const dias = registrosPorDia(activos, 30);

  document.getElementById("esTarjetas").innerHTML =
    tarjetaStat("", "resumen", r.total, "Personas en la red") +
    tarjetaStat("morado", "lideres", r.lideres, "Líderes") +
    tarjetaStat("naranja", "arbol", r.personas, "Personas simples") +
    tarjetaStat("verde", "mapa", `${r.urbana} / ${r.rural}`, "Urbana / rural") +
    tarjetaStat("", "stats", sumaUltimos(dias, 7), "Registros en 7 días");

  lineaDias(document.getElementById("grDias"), dias, { titulo: "Registros por día" });

  const b = topBarrios(activos, 15);
  document.getElementById("notaBarrios").textContent =
    b.totalBarrios === 0
      ? ""
      : `Se muestran los ${Math.min(15, b.totalBarrios)} con más personas, de ${b.totalBarrios} barrios con registros.` +
        (b.sinUbicar ? ` ${b.sinUbicar} persona(s) sin barrio de la lista ("Sin registro").` : "");
  barrasH(document.getElementById("grBarrios"), b.items, { color: "#e70511", titulo: "Barrios con más personas", vacio: "Todavía no hay personas con barrio registrado." });

  dona(
    document.getElementById("grZona"),
    [
      { etiqueta: "Zona urbana", valor: r.urbana, color: "#e70511" },
      { etiqueta: "Zona rural", valor: r.rural, color: "#087939" },
    ],
    { centro: r.total, subcentro: "personas", titulo: "Zona urbana y rural" }
  );
  barrasH(document.getElementById("grComunas"), porComuna(activos), { color: "#2563eb", izq: 120, titulo: "Personas por comuna" });
  barrasH(document.getElementById("grEdad"), porEdad(activos), { color: "#0d9488", izq: 70, titulo: "Personas por rango de edad" });

  const g = porGenero(activos);
  const sinDato = g.find((x) => x.clave === "").valor;
  const colores = { hombre: "#2563eb", mujer: "#db2777", no_binario: "#0d9488", otra: "#7c3aed", "": "#c3c7cd" };
  dona(document.getElementById("grGenero"), g.map((x) => ({ etiqueta: x.etiqueta, valor: x.valor, color: colores[x.clave] })), {
    centro: r.total,
    subcentro: "personas",
    titulo: "Personas por género",
  });
  const nota = document.getElementById("notaGenero");
  nota.textContent = sinDato
    ? `${sinDato} persona(s) todavía sin dato de género (es opcional). `
    : "Todas las personas tienen dato de género. ";
  if (sinDato) {
    const a = document.createElement("a");
    a.href = "/admin.html#generos";
    a.textContent = "Completar género";
    nota.appendChild(a);
  }
})();
