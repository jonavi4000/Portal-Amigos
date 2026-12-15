// Ventana de confirmacion reutilizable (la usan el panel del lider y el del admin).
// abrirModal({
//   titulo, mensaje,                      // textos (se muestran como texto, nunca como HTML)
//   campos: [{ id, etiqueta, tipo, opciones, placeholder, lista, mostrarSi }],
//        tipo: "textarea" | "texto" | "clave" | "select"
//        opciones (select): [{ valor, texto }]
//        lista (texto): [{ valor, texto }] -> sugerencias que salen mientras se escribe
//        mostrarSi: { campo, valor }  -> el campo solo aparece si otro campo tiene ese valor
//   textoConfirmar, peligro (boton rojo),
//   onConfirmar: async (valores) => null | "texto de error"   (si devuelve null, se cierra)
// })
(function () {
  let abierto = null;

  function el(tag, clase, texto) {
    const e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  function cerrar() {
    if (abierto) {
      abierto.remove();
      abierto = null;
      document.removeEventListener("keydown", alTeclear);
    }
  }
  function alTeclear(e) {
    if (e.key === "Escape") cerrar();
  }

  window.abrirModal = function (op) {
    cerrar();
    const fondo = el("div", "modal-fondo");
    const caja = el("div", "modal-caja");
    caja.setAttribute("role", "dialog");
    caja.setAttribute("aria-modal", "true");
    caja.appendChild(el("h3", "modal-titulo", op.titulo || ""));
    if (op.mensaje) caja.appendChild(el("p", "modal-mensaje", op.mensaje));

    const controles = {};
    const contenedores = {};
    (op.campos || []).forEach((c, i) => {
      const bloque = el("div", "modal-campo");
      const idCampo = "modal-campo-" + c.id;
      const label = el("label", "", c.etiqueta || "");
      label.setAttribute("for", idCampo);
      let control;
      if (c.tipo === "textarea") {
        control = el("textarea");
        control.rows = 3;
        control.maxLength = 300;
      } else if (c.tipo === "select") {
        control = el("select");
        (c.opciones || []).forEach((o) => {
          const op2 = el("option", "", o.texto);
          op2.value = o.valor;
          control.appendChild(op2);
        });
      } else {
        control = el("input");
        control.type = c.tipo === "clave" ? "password" : "text";
        control.autocomplete = "off";
        if (c.lista) {
          const dl = el("datalist");
          dl.id = idCampo + "-lista";
          c.lista.forEach((o) => {
            const opt = el("option");
            opt.value = o.valor;
            opt.label = o.texto;
            dl.appendChild(opt);
          });
          control.setAttribute("list", dl.id);
          bloque.appendChild(dl);
        }
      }
      control.id = idCampo;
      if (c.placeholder) control.placeholder = c.placeholder;
      bloque.insertBefore(label, bloque.firstChild);
      bloque.insertBefore(control, label.nextSibling);
      caja.appendChild(bloque);
      controles[c.id] = control;
      contenedores[c.id] = { bloque, c };
      if (i === 0) setTimeout(() => control.focus(), 30);
    });

    function actualizarVisibles() {
      Object.values(contenedores).forEach(({ bloque, c }) => {
        if (!c.mostrarSi) return;
        const otro = controles[c.mostrarSi.campo];
        bloque.classList.toggle("oculto", !otro || otro.value !== c.mostrarSi.valor);
      });
    }
    Object.values(controles).forEach((ctl) => ctl.addEventListener("change", actualizarVisibles));
    actualizarVisibles();

    const error = el("p", "error oculto");
    caja.appendChild(error);

    const botones = el("div", "modal-botones");
    const cancelar = el("button", "secundario", "Cancelar");
    cancelar.type = "button";
    const confirmar = el("button", op.peligro ? "peligro" : "", op.textoConfirmar || "Confirmar");
    confirmar.type = "button";
    botones.append(cancelar, confirmar);
    caja.appendChild(botones);

    cancelar.addEventListener("click", cerrar);
    fondo.addEventListener("mousedown", (e) => {
      if (e.target === fondo) cerrar();
    });
    confirmar.addEventListener("click", async () => {
      error.classList.add("oculto");
      const valores = {};
      Object.keys(controles).forEach((k) => {
        valores[k] = contenedores[k].bloque.classList.contains("oculto") ? "" : controles[k].value;
      });
      confirmar.disabled = true;
      cancelar.disabled = true;
      let msg = null;
      try {
        msg = await op.onConfirmar(valores);
      } catch (err) {
        msg = "No se pudo completar la acción. Intenta de nuevo.";
      }
      confirmar.disabled = false;
      cancelar.disabled = false;
      if (msg) {
        error.textContent = msg;
        error.classList.remove("oculto");
        return;
      }
      cerrar();
    });

    fondo.appendChild(caja);
    document.body.appendChild(fondo);
    document.addEventListener("keydown", alTeclear);
    abierto = fondo;
  };
  window.cerrarModal = cerrar;
})();
