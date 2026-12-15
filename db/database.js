const path = require("path");
const Database = require("better-sqlite3");

const dbPath = path.join(__dirname, "..", "campana.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

// Tabla principal: cada fila es una persona (puede ser lider o "persona simple",
// aqui no distinguimos rol: TODOS pueden tener gente registrada debajo si comparten
// su link/codigo).
db.exec(`
  CREATE TABLE IF NOT EXISTS personas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT UNIQUE,
    pin_hash TEXT,
    rol TEXT NOT NULL CHECK(rol IN ('lider','persona')),
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL,
    cedula TEXT NOT NULL UNIQUE,
    tipo_zona TEXT NOT NULL CHECK(tipo_zona IN ('urbana','rural')),
    rango_edad TEXT NOT NULL,
    comuna TEXT,
    barrio TEXT,
    vereda TEXT,
    referido_por TEXT,
    creado_en TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY (referido_por) REFERENCES personas(codigo)
  );
`);

db.exec(`CREATE INDEX IF NOT EXISTS idx_referido_por ON personas(referido_por);`);

// Bonificaciones (modulo de nomina, solo admin): un lider habilitado y, luego, pagado.
db.exec(`
  CREATE TABLE IF NOT EXISTS bonificaciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo_lider TEXT NOT NULL UNIQUE,
    estado TEXT NOT NULL CHECK(estado IN ('habilitada','pagada')),
    habilitada_en TEXT DEFAULT (datetime('now','localtime')),
    pagada_en TEXT,
    nota TEXT,
    monto INTEGER,
    FOREIGN KEY (codigo_lider) REFERENCES personas(codigo)
  );
`);

// Bases creadas antes de existir la columna "monto"
const colsBono = db.prepare("PRAGMA table_info(bonificaciones)").all().map((c) => c.name);
if (!colsBono.includes("monto")) db.exec("ALTER TABLE bonificaciones ADD COLUMN monto INTEGER");

// Consentimiento de tratamiento de datos (Ley 1581 de 2012): cuando y con que version del texto
const colsPersonas = db.prepare("PRAGMA table_info(personas)").all().map((c) => c.name);
if (!colsPersonas.includes("consentimiento_en")) db.exec("ALTER TABLE personas ADD COLUMN consentimiento_en TEXT");
if (!colsPersonas.includes("consentimiento_version")) db.exec("ALTER TABLE personas ADD COLUMN consentimiento_version TEXT");

// ---------- Retiros (nadie se borra: se "retira" y queda el historial) ----------
// estado: 'activo' | 'retirado'. Si el equipo de un lider retirado pasa a otro lider, esas personas
// quedan marcadas como "heredada": siguen en la red pero NO cuentan para la bonificacion de quien las recibe
// (salvo que el admin lo autorice). referido_original guarda quien las invito de verdad.
const columnasNuevas = [
  ["estado", "TEXT NOT NULL DEFAULT 'activo'"],
  ["retirado_en", "TEXT"],
  ["retirado_por", "TEXT"],
  ["retiro_motivo", "TEXT"],
  ["referido_original", "TEXT"],
  ["heredada", "INTEGER NOT NULL DEFAULT 0"],
  ["heredada_en", "TEXT"],
];
const colsActuales = db.prepare("PRAGMA table_info(personas)").all().map((c) => c.name);
for (const [col, def] of columnasNuevas) {
  if (!colsActuales.includes(col)) db.exec(`ALTER TABLE personas ADD COLUMN ${col} ${def}`);
}
db.exec(`CREATE INDEX IF NOT EXISTS idx_personas_estado ON personas(estado);`);

// Genero (opcional): 'hombre' | 'mujer' | 'no_binario' | 'otra'. NULL = sin dato.
if (!colsActuales.includes("genero")) db.exec("ALTER TABLE personas ADD COLUMN genero TEXT");

// ---------- Nomina de 3 bonificaciones (rondas de pago) ----------
// rondas_pago: la ronda 1, 2 o 3 (una por quincena). Mientras una ronda esta abierta se puede pagar.
db.exec(`
  CREATE TABLE IF NOT EXISTS rondas_pago (
    numero INTEGER PRIMARY KEY CHECK(numero IN (1,2,3)),
    abierta_en TEXT DEFAULT (datetime('now','localtime')),
    cerrada_en TEXT
  );
`);
// pagos_bonificacion: cada pago de cada lider (1, 2 o 3). Guarda el valor que se pago en ese momento.
db.exec(`
  CREATE TABLE IF NOT EXISTS pagos_bonificacion (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo_lider TEXT NOT NULL,
    ronda INTEGER NOT NULL CHECK(ronda IN (1,2,3)),
    monto INTEGER NOT NULL,
    pagado_en TEXT DEFAULT (datetime('now','localtime')),
    tipo TEXT NOT NULL DEFAULT 'normal' CHECK(tipo IN ('normal','excepcion')),
    motivo TEXT,
    UNIQUE(codigo_lider, ronda),
    FOREIGN KEY (codigo_lider) REFERENCES personas(codigo)
  );
`);
// En que ronda quedo habilitado el lider (cumplio las reglas): desde esa ronda tiene derecho a pago
const colsBono2 = db.prepare("PRAGMA table_info(bonificaciones)").all().map((c) => c.name);
if (!colsBono2.includes("habilitada_ronda")) db.exec("ALTER TABLE bonificaciones ADD COLUMN habilitada_ronda INTEGER");
// Datos anteriores (una sola bonificacion): lo habilitado cuenta desde la ronda 1; lo ya pagado queda como pago de la ronda 1
db.exec("UPDATE bonificaciones SET habilitada_ronda = 1 WHERE habilitada_ronda IS NULL");
db.exec(`
  INSERT OR IGNORE INTO pagos_bonificacion (codigo_lider, ronda, monto, pagado_en, tipo, motivo)
  SELECT codigo_lider, 1, COALESCE(monto, 0), COALESCE(pagada_en, habilitada_en), 'normal', 'Pago anterior al sistema de 3 rondas'
  FROM bonificaciones WHERE estado = 'pagada'
`);

// Registro de acciones sensibles del administrador (quien hizo que y cuando)
db.exec(`
  CREATE TABLE IF NOT EXISTS auditoria (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    creado_en TEXT DEFAULT (datetime('now','localtime')),
    actor TEXT NOT NULL,
    accion TEXT NOT NULL,
    detalle TEXT,
    ip TEXT
  );
`);

// Configuracion del modulo de nomina que el admin cambia desde el panel
db.exec(`CREATE TABLE IF NOT EXISTS nomina_config (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);`);

const PREFIJO = process.env.PREFIJO_CODIGO || "AMIGOS";
const ANCHO = parseInt(process.env.ANCHO_CODIGO || "2", 10);

// Genera el siguiente codigo secuencial: AMIGOS01, AMIGOS02, ... (solo cuenta lideres)
// Usa el MAYOR numero que ya exista (contar filas podia repetir un codigo si se borraba un lider).
function siguienteCodigo() {
  const filas = db.prepare("SELECT codigo FROM personas WHERE codigo IS NOT NULL").all();
  let mayor = 0;
  for (const f of filas) {
    if (!f.codigo.startsWith(PREFIJO)) continue;
    const n = parseInt(f.codigo.slice(PREFIJO.length), 10);
    if (Number.isFinite(n) && n > mayor) mayor = n;
  }
  return PREFIJO + String(mayor + 1).padStart(ANCHO, "0");
}

module.exports = { db, siguienteCodigo };
