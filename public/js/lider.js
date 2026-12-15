// Escapa texto antes de meterlo en HTML (evita que un dato raro se ejecute como codigo)
function esc(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const vistaLogin = document.getElementById("vistaLogin");
const vistaPanel = document.getElementById("vistaPanel");

async function verificarSesion() {
  const resp = await fetch("/api/mi-info");
  if (resp.ok) {
    const info = await resp.json();
    mostrarPanel(info);
  }
}
verificarSesion();

document.getElementById("formLogin").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById("errorLogin");
  errorEl.classList.add("oculto");

  const cedula = document.getElementById("cedulaLogin").value.trim();
  const pin = document.getElementById("pin").value.trim();

  const resp = await fetch("/api/login-lider", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cedula, pin }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    errorEl.textContent = data.error || "No se pudo entrar.";
    errorEl.classList.remove("oculto");
    return;
  }
  const info = await (await fetch("/api/mi-info")).json();
  mostrarPanel(info);
});

async function mostrarPanel(info) {
  vistaLogin.classList.add("oculto");
  document.getElementById("marcaLogin").classList.add("oculto");
  vistaPanel.classList.remove("oculto");
  document.getElementById("saludo").textContent = info.nombre;
  document.getElementById("miCodigo").textContent = info.codigo;
  document.getElementById("miLink").value = info.link;
  const mensajeInvitacion = `Hola 👋 soy ${info.nombre}. Te invito a registrarte y ser parte de nuestra comunidad en Portal Amigos: ${info.link}`;
  document.getElementById("botonWhatsappInvitar").href = `https://wa.me/?text=${encodeURIComponent(mensajeInvitacion)}`;

  await refrescarEquipo();
}

async function refrescarEquipo() {
  const datos = await (await fetch("/api/mi-equipo")).json();
  window._arbolCompleto = datos.arbol;
  const plano = aplanar(datos.arbol, []).filter((n) => n.codigo !== document.getElementById("miCodigo").textContent);
  document.getElementById("totalEquipo").textContent = datos.total;
  document.getElementById("totalLideresEquipo").textContent = plano.filter((n) => n.rol === "lider").length;
  document.getElementById("totalPersonasEquipo").textContent = plano.filter((n) => n.rol === "persona").length;
  renderArbol(datos.arbol, document.getElementById("arbolEquipo"), true);
}

function iniciales(nombre) {
  return nombre.trim().charAt(0).toUpperCase();
}

function renderArbol(nodos, contenedorUl, esRaiz) {
  contenedorUl.innerHTML = "";
  nodos.forEach((nodo) => {
    const li = document.createElement("li");
    const zona =
      nodo.tipo_zona === "urbana"
        ? `Comuna ${nodo.comuna} · Barrio ${nodo.barrio}`
        : nodo.vereda;
    const etiquetaCodigo = nodo.codigo
      ? `<span class="nodo-codigo">${esc(nodo.codigo)}</span>`
      : `<span class="nodo-codigo persona-tag">persona</span>`;
    const miCodigo = document.getElementById("miCodigo").textContent;
    // Solo puede retirar a las personas simples que el mismo registro (no a lideres ni a heredadas)
    const puedeRetirar = !esRaiz && nodo.rol === "persona" && !nodo.heredada && nodo.referido_por === miCodigo;
    const etiquetaHeredado = nodo.heredada ? '<span class="etiqueta-estado heredado" title="Llegó a tu equipo por un cambio de líder">Heredado</span>' : "";
    li.innerHTML = `
      <div class="nodo-tarjeta">
        <span class="avatar-mini">${avatarSVG(nodo.genero, { rol: nodo.rol, retirado: nodo.estado === "retirado", tam: 40 })}</span>
        <div class="nodo-info">
          <div class="nodo-cabecera">
            <span class="nodo-nombre">${esc(nodo.nombre)}${esRaiz ? " (tú)" : ""}${etiquetaHeredado}</span>
            ${etiquetaCodigo}
          </div>
          <div class="nodo-detalle">
            Tel. ${esc(nodo.telefono)} · C.C. ${esc(nodo.cedula)} · ${esc(nodo.rango_edad)} ·
            <span class="badge-zona">${esc(zona)}</span>
          </div>
          ${puedeRetirar ? '<div class="nodo-acciones"><button type="button" class="secundario chico" data-retirar="1">Retirar</button></div>' : ""}
        </div>
      </div>
    `;
    const botonRetirar = li.querySelector("[data-retirar]");
    if (botonRetirar) botonRetirar.addEventListener("click", () => pedirRetiro(nodo));
    if (nodo.hijos && nodo.hijos.length) {
      const subUl = document.createElement("ul");
      subUl.className = "arbol-tarjetas";
      li.appendChild(subUl);
      renderArbol(nodo.hijos, subUl, false);
    }
    contenedorUl.appendChild(li);
  });
}

// ---------- Retirar a una persona que yo registre (de una en una; los lideres los retira el admin) ----------
function pedirRetiro(nodo) {
  abrirModal({
    titulo: `Retirar a ${nodo.nombre}`,
    mensaje:
      "La persona sale de tu equipo y deja de contar. Su registro queda guardado en el historial. " +
      "Solo el administrador puede reactivarla.",
    campos: [{ id: "motivo", etiqueta: "Motivo del retiro", tipo: "textarea", placeholder: "Ej: pidió salirse de la red" }],
    textoConfirmar: "Retirar",
    peligro: true,
    onConfirmar: async ({ motivo }) => {
      if ((motivo || "").trim().length < 5) return "Escribe el motivo del retiro (mínimo 5 letras).";
      const resp = await fetch("/api/lider/retirar-persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: nodo.id, motivo }),
      });
      const data = await resp.json();
      if (!resp.ok) return data.error || "No se pudo retirar.";
      await refrescarEquipo();
      return null;
    },
  });
}

function aplanar(nodos, acumulado) {
  nodos.forEach((n) => {
    acumulado.push(n);
    if (n.hijos) aplanar(n.hijos, acumulado);
  });
  return acumulado;
}

document.getElementById("buscador").addEventListener("input", (e) => {
  const texto = e.target.value.trim().toLowerCase();
  const contenedor = document.getElementById("arbolEquipo");
  if (!texto) {
    renderArbol(window._arbolCompleto, contenedor, true);
    return;
  }
  const plano = aplanar(window._arbolCompleto, []);
  const encontrados = plano.filter(
    (n) =>
      n.nombre.toLowerCase().includes(texto) ||
      n.cedula.toLowerCase().includes(texto) ||
      (n.codigo && n.codigo.toLowerCase().includes(texto))
  );
  renderArbol(
    encontrados.map((n) => ({ ...n, hijos: [] })),
    contenedor,
    false
  );
});

document.getElementById("botonCopiar").addEventListener("click", () => {
  const input = document.getElementById("miLink");
  input.select();
  document.execCommand("copy");
});

// ---------- Formulario: registrar nuevo lider debajo de mi ----------
document.getElementById("nombre").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s'.-]/g, "");
});
document.getElementById("telefono").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
});
const cedulaInputLider = document.getElementById("cedula");
const avisoCedulaLider = document.getElementById("avisoCedula");
let cedulaDuplicadaLider = false;

cedulaInputLider.addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 12);
  avisoCedulaLider.classList.add("oculto");
  cedulaDuplicadaLider = false;
});
cedulaInputLider.addEventListener("blur", async () => {
  const valor = cedulaInputLider.value.trim();
  if (valor.length < 5) return;
  try {
    const resp = await fetch(`/api/verificar-cedula/${encodeURIComponent(valor)}`);
    const data = await resp.json();
    if (data.existe) {
      avisoCedulaLider.textContent = "Esta cédula ya está registrada.";
      avisoCedulaLider.classList.remove("oculto");
      cedulaDuplicadaLider = true;
    } else {
      avisoCedulaLider.classList.add("oculto");
      cedulaDuplicadaLider = false;
    }
  } catch (err) {}
});

document.querySelectorAll('#formNuevoLider input[name="tipo_zona"]').forEach((r) =>
  r.addEventListener("change", () => {
    const valor = document.querySelector('#formNuevoLider input[name="tipo_zona"]:checked').value;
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

  if (cedulaDuplicadaLider) {
    errorEl.textContent = "Ya hay alguien registrado con esa cédula. Corrígela antes de continuar.";
    errorEl.classList.remove("oculto");
    return;
  }

  const tipo_zona = document.querySelector('#formNuevoLider input[name="tipo_zona"]:checked').value;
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

  const resp = await fetch("/api/lider/crear-lider", {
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
  document.getElementById("codigoNuevoLider").textContent = data.codigo;
  document.getElementById("pinNuevoLider").textContent = data.pin;
  exitoEl.classList.remove("oculto");
  document.getElementById("formNuevoLider").reset();

  await refrescarEquipo();
});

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

document.getElementById("cedulaLogin").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/\D/g, "");
});

// ---------- Pantalla de entrada: ojito del PIN, foto del candidato y año ----------
document.getElementById("verPin").addEventListener("click", () => {
  const pin = document.getElementById("pin");
  pin.type = pin.type === "password" ? "text" : "password";
});
document.getElementById("anioLogin").textContent = new Date().getFullYear();

// La foto se carga desde /img/candidato.jpg (o .png). Si no existe, se muestra una silueta.
(function () {
  const foto = document.getElementById("fotoCandidato");
  if (!foto) return;
  const alternativas = ["/img/candidato.png"];
  function siguiente() {
    const sig = alternativas.shift();
    if (sig) {
      foto.src = sig;
      return;
    }
    const caja = document.getElementById("cajaFoto");
    caja.innerHTML = avatarSVG("", { rol: "lider", tam: 100 });
    caja.classList.add("sin-foto");
  }
  foto.addEventListener("error", siguiente);
  if (foto.complete && foto.naturalWidth === 0) siguiente(); // ya fallo antes de que este codigo corriera
})();
