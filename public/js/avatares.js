// Avatares dibujados (SVG) segun genero: hombre, mujer, no binario, otra identidad y "sin dato".
// El aro marca el rol: rojo = lider, verde = persona simple. Los retirados salen apagados.
// Solo se usan valores fijos (nunca texto de usuarios), asi que es seguro meterlo como HTML.
(function () {
  const ROJO = "#e70511";
  const VERDE = "#087939";
  const PELO = "#3a2a22";
  const OJOS = "#2a2a2a";

  const ETIQUETA = {
    hombre: "Hombre",
    mujer: "Mujer",
    no_binario: "No binario",
    otra: "Otra identidad de género",
    "": "Sin dato de género",
  };
  const CAMISA = { hombre: "#2563eb", mujer: "#db2777", no_binario: "#0d9488", otra: "#7c3aed", "": "#b5b8bd" };

  // Cada genero: pelo que va DETRAS de la cabeza y pelo que va DELANTE
  const DETRAS = {
    mujer:
      '<path d="M19 30 C17 14 27 11 32 11 C38 11 47 14 45 30 C45 40 47 46 44 51 L38 51 L38 36 L26 36 L26 51 L20 51 C17 46 19 40 19 30 Z" fill="' + PELO + '"/>',
  };
  const DELANTE = {
    hombre:
      '<path d="M21 28 C20 17 27 14 32 14 C38 14 44 17 43 28 C41 23 37 21 32 21 C27 21 23 23 21 28 Z" fill="' + PELO + '"/>',
    mujer:
      '<path d="M22 27 C24 18 30 17 32 17 C36 17 41 19 42 27 C38 22 34 21 32 21 C28 21 25 22 22 27 Z" fill="' + PELO + '"/>',
    no_binario:
      '<path d="M20 31 C18 16 28 12 34 13 C42 14 46 20 44 30 C44 33 45 35 43 38 C42 33 40 26 35 22 C30 24 25 24 22 30 C21 34 22 36 21 38 Z" fill="' + PELO + '"/>',
    otra:
      '<path d="M22 27 C22 18 27 15 32 15 C37 15 42 18 42 27 C40 23 36 21 32 21 C28 21 24 23 22 27 Z" fill="' + PELO + '"/>' +
      '<path d="M50 9 L51.4 12.8 L55.5 13.1 L52.3 15.7 L53.4 19.7 L50 17.4 L46.6 19.7 L47.7 15.7 L44.5 13.1 L48.6 12.8 Z" fill="#f59e0b"/>',
  };

  // Hombros dentro del circulo (no se salen del aro)
  const HOMBROS = "M14 54 C16 45 24 42 32 42 C40 42 48 45 50 54 Q32 66 14 54 Z";

  function normalizar(g) {
    return g === "hombre" || g === "mujer" || g === "no_binario" || g === "otra" ? g : "";
  }

  // avatarSVG(genero, { rol: "lider" | "persona", retirado: bool, tam: px })
  window.avatarSVG = function (genero, opciones) {
    const o = opciones || {};
    const g = normalizar(genero);
    const aro = o.retirado ? "#9aa0a6" : o.rol === "lider" ? ROJO : VERDE;
    const tam = o.tam || 40;
    const piel = g === "" ? "#cfd2d6" : "#f0c7a3";
    const cara =
      g === ""
        ? ""
        : '<circle cx="28.3" cy="30" r="1.3" fill="' + OJOS + '"/><circle cx="35.7" cy="30" r="1.3" fill="' + OJOS + '"/>' +
          '<path d="M28.6 34 Q32 37 35.4 34" fill="none" stroke="' + OJOS + '" stroke-width="1.3" stroke-linecap="round"/>';
    const quien = (o.rol === "lider" ? "Líder" : "Persona") + ", " + ETIQUETA[g];
    return (
      '<svg class="avatar-svg" viewBox="0 0 64 64" width="' + tam + '" height="' + tam + '" role="img" aria-label="' + quien + '"' +
      (o.retirado ? ' style="opacity:.55"' : "") + ">" +
      '<circle cx="32" cy="32" r="31" fill="#f1f2f4"/>' +
      (DETRAS[g] || "") +
      '<path d="' + HOMBROS + '" fill="' + CAMISA[g] + '"/>' +
      '<rect x="28" y="36" width="8" height="9" rx="3" fill="' + piel + '"/>' +
      '<circle cx="32" cy="29" r="11" fill="' + piel + '"/>' +
      (DELANTE[g] || "") +
      cara +
      '<circle cx="32" cy="32" r="30" fill="none" stroke="' + aro + '" stroke-width="3"/>' +
      "</svg>"
    );
  };
  window.ETIQUETA_GENERO = ETIQUETA;
})();
