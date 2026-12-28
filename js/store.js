// Estado de la app. En modo edición (solo en este PC, vía servidor.ps1 o archivo local)
// los cambios se guardan en localStorage hasta publicarlos; en GitHub Pages todos ven
// exactamente los datos publicados (js/datos.js), sin edición.
const STORE_KEY = 'comite-aps:v1';
// El editor también se puede activar en el link público, solo en el navegador del administrador,
// abriendo una vez ?editor=<clave> (la clave está en _privado/clave-editor.txt; aquí solo su hash).
// Es una comodidad, no seguridad: publicar exige servidor.ps1 en su PC y su acceso a GitHub.
const EDITOR_KEY = 'comite-aps:editor';
const EDITOR_HASH = '0d61b39d450f6f876d221f11fd3aa5e782f0abfda293e1180f0354750a13437f';
// ?visitante=1 en este PC: la pestaña se ve como la ve un visitante de la página publicada (pide usuario y
// contraseña, sin modo editor); ?visitante=0 vuelve al normal. Sirve para probar los perfiles de usuario.
const COMO_VISITANTE = (() => { try { const p = new URLSearchParams(location.search).get('visitante');
  if (p !== null) sessionStorage.setItem('comite-aps:visitante', p === '1' ? '1' : ''); return sessionStorage.getItem('comite-aps:visitante') === '1'; } catch (e) { return false; } })();
const ES_LOCAL = (location.protocol === 'file:' || ['localhost','127.0.0.1'].includes(location.hostname)) && !COMO_VISITANTE;
function editorActivado(){ try { return localStorage.getItem(EDITOR_KEY) === EDITOR_HASH; } catch (e) { return false; } }
const EDITOR_TOTAL = ES_LOCAL || editorActivado();
// Usuario con perfil "editor por panel" (js/acceso.js): solo edita las vistas de su lista. MODO_EDICION se
// recalcula al cambiar de vista (renderVista); GUARDA_LOCAL deja guardar sus cambios en el navegador.
const SESION_KEY = 'comite-aps:sesion';
// Usuario con fecha límite (x.hasta = 'AAAA-MM-DD'): vale hasta la medianoche de ese día (hora del equipo)
const accVence = x => { if (!x || !x.hasta) return Infinity; const [a, m, d] = x.hasta.split('-').map(Number); return new Date(a, m - 1, d + 1).getTime(); };
const accVigente = x => !!x && Date.now() < accVence(x);
const PANELES_EDICION = (() => { if (EDITOR_TOTAL) return []; try {
  const s = JSON.parse(localStorage.getItem(SESION_KEY) || 'null'), L = (SEED.usuarios && SEED.usuarios.lista) || [];
  const x = s && s.exp > Date.now() && L.find(y => y.u === s.u && y.h === s.h && accVigente(y));
  return x && x.rol === 'panel' ? (x.paneles || []) : []; } catch (e) { return []; } })();
const GUARDA_LOCAL = EDITOR_TOTAL || PANELES_EDICION.length > 0;
// Usuario con acceso solo a algunos paneles (x.solo = ['maes', …], js/acceso.js): null = ve todo el portal.
// La clase acc-solo oculta el buscador general y el Inge Virtual (responden sobre todos los módulos)
const VISTAS_SOLO = (() => { if (EDITOR_TOTAL) return null; try {
  const s = JSON.parse(localStorage.getItem(SESION_KEY) || 'null'), L = (SEED.usuarios && SEED.usuarios.lista) || [];
  const x = s && s.exp > Date.now() && L.find(y => y.u === s.u && y.h === s.h && accVigente(y));
  return x && Array.isArray(x.solo) && x.solo.length ? x.solo : null; } catch (e) { return null; } })();
if (VISTAS_SOLO) document.documentElement.classList.add('acc-solo');
// Sin sesión válida la página se oculta desde ya (js/acceso.js pone luego la pantalla de entrada)
(() => { try { const L = (SEED.usuarios && SEED.usuarios.lista) || [], s = JSON.parse(localStorage.getItem(SESION_KEY) || 'null');
  if (L.length && !EDITOR_TOTAL && !(s && s.exp > Date.now() && L.some(y => y.u === s.u && y.h === s.h && accVigente(y)))) document.documentElement.classList.add('acc-bloqueado'); } catch (e) {} })();
let MODO_EDICION = EDITOR_TOTAL;
// Dónde está servidor.ps1: el mismo sitio si se abrió desde él; si no, el del PC
const API_BASE = ES_LOCAL && location.protocol.startsWith('http') ? '' : 'http://localhost:8080/';
// Publicador en línea (publicador/worker.js en Cloudflare): deja publicar desde CUALQUIER equipo a los usuarios con perfil
// editor / editor por panel (verifica su contraseña y sube solo los módulos de sus paneles). Vacío = solo publica este PC.
const PUBLICADOR_URL = 'https://comite-aps-publicador.luchoacosta9801.workers.dev';
let DB;

// ?editor=<clave> activa el editor en este navegador; ?editor=salir lo desactiva
(function activarEditor(){
  const p = new URLSearchParams(location.search).get('editor');
  if (p === null) return;
  const limpiar = () => location.replace(location.pathname + location.hash);
  if (p === 'salir') { try { localStorage.removeItem(EDITOR_KEY); } catch (e) {} limpiar(); return; }
  if (!window.crypto || !crypto.subtle) return;
  crypto.subtle.digest('SHA-256', new TextEncoder().encode(p)).then(buf => {
    const h = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (h === EDITOR_HASH) { try { localStorage.setItem(EDITOR_KEY, h); } catch (e) {} }
    limpiar();
  });
})();

function clone(o){ return JSON.parse(JSON.stringify(o)); }

// Mezcla de 3 vías (base = de donde partió este navegador, mio = como lo dejó, srv = lo publicado): en objetos, clave por
// clave; en listas de registros con id (o suerte|fecha), registro por registro; si no, gana lo que cambió este navegador
function accMezclar(base, mio, srv){
  const J = v => JSON.stringify(v === undefined ? null : v);
  if (J(mio) === J(base)) return srv;
  if (J(srv) === J(base) || J(srv) === J(mio)) return mio;
  const porClave = L => { if (!Array.isArray(L)) return null; const o = {};
    for (const x of L) { const k = x && typeof x === 'object' && !Array.isArray(x) ? (x.id ? 'i' + x.id : x.s && x.f ? `s${x.s}|${x.f}` : '') : ''; if (!k || o[k]) return null; o[k] = x; } return o; };
  const lb = porClave(base), lm = porClave(mio), ls = porClave(srv);
  if (lb && lm && ls) { const r = []; new Set([...Object.keys(ls), ...Object.keys(lm)]).forEach(k => { const v = accMezclar(lb[k], lm[k], ls[k]); if (v !== undefined) r.push(v); }); return r; }
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  if (!obj(base) || !obj(mio) || !obj(srv)) return mio;
  const r = {};
  new Set([...Object.keys(srv), ...Object.keys(mio)]).forEach(k => { const v = accMezclar(base[k], mio[k], srv[k]); if (v !== undefined) r[k] = v; });
  return r;
}
// Copia vieja de Control de labores que quedó en algunos navegadores (22-23 dic 2026) y pisaba lo publicado: se reconoce por
// labores que allá siguen sin hacer. Se toma lo publicado y solo se rescatan las labores marcadas hechas que falten.
function labCopiaVieja(L){ const R = L && L.reg, no = (k, l) => !R[k] || !R[k][l] || R[k][l].tiene !== 'si';
  return !!R && no('3105-450|2025-11-13', 'rotur') && no('3121-150|2026-10-28', 'rotur') && no('3104-370|2025-11-28', 'rotur') && no('3111-433|2026-10-06', 'fert') && no('3121-210|2026-10-23', 'fert'); }
function labRescatar(mio, pub){
  const r = clone(pub), hechas = new Set();
  Object.entries(r.reg).forEach(([k, x]) => ['rotur', 'rotur2', 'fert'].forEach(l => { if (x[l] && x[l].tiene === 'si') hechas.add(k.split('|')[0] + l); }));
  Object.entries(mio.reg).forEach(([k, x]) => ['rotur', 'rotur2', 'fert'].forEach(l => { if (x[l] && x[l].tiene === 'si' && !hechas.has(k.split('|')[0] + l)) (r.reg[k] = r.reg[k] || {})[l] = x[l]; }));
  return r;
}

function loadDB(){
  if (!GUARDA_LOCAL) { DB = clone(SEED); return; }
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      // Un corte publicado más nuevo reemplaza lo guardado en el navegador
      // (o uno igual/más nuevo: recién publicado desde aquí, mientras Pages termina de actualizar)
      const iso = c => /^\d{4}-\d{2}-\d{2}T/.test(String(c || ''));
      const c0 = d && d.meta && d.meta.corte, c1 = SEED.meta.corte;
      // En este PC datos.js se escribe al publicar: solo vale si el corte es el mismo (con el reloj adelantado, lo
      // viejo parecía más nuevo que lo publicado en línea y al publicar lo devolvía: 22 dic 2026)
      const vigente = c0 === c1 || (!ES_LOCAL && iso(c0) && iso(c1) && c0 > c1);
      if (d && Array.isArray(d.lotes) && vigente) {
        DB = Object.assign(clone(SEED), d);
        try { BASE_MEM = localStorage.getItem(BASE_KEY); BASE_ID = localStorage.getItem(BASE_ID_KEY) || ''; } catch (e) {}
        if (!BASE_MEM || !BASE_ID) guardarBase(SEED);
        return;
      }
      // Llegó una versión publicada más nueva: los módulos del portal que se editaron aquí y no se
      // publicaron (distintos a como estaban al cargarlos) se conservan; el resto se toma de lo publicado.
      if (d && Array.isArray(d.lotes)) {
        DB = clone(SEED);
        let base = {}; try { base = JSON.parse(localStorage.getItem(BASE_KEY) || '{}'); } catch (e) {}
        // La copia y su punto de partida deben ir juntos (mismo BASE_ID). Sin esa marca (versiones hasta la 395) la copia podía ser
        // más vieja que el punto de partida y lo que otros publicaron parecía «borrado aquí»: se toma lo publicado y solo se rescatan labores hechas
        let parejos = c0 === '2026-12-28T14:38:02.734Z'; try { parejos = parejos || !!localStorage.getItem(BASE_ID_KEY); } catch (e) {}
        if (!parejos) {
          const difs = {}; MODULOS_LOCALES.forEach(k => { if (k !== 'maestroSuertes' && k !== 'levante' && d[k] !== undefined && JSON.stringify(d[k]) !== JSON.stringify(SEED[k])) difs[k] = d[k]; });
          try { localStorage.setItem(STORE_KEY + ':rescate', JSON.stringify(difs)); } catch (e) {}
          if (d.labores && d.labores.reg && SEED.labores && SEED.labores.reg) DB.labores = labRescatar(d.labores, SEED.labores);
        }
        const conservados = !parejos ? [] : MODULOS_LOCALES.filter(k => d[k] !== undefined && base[k] !== undefined && JSON.stringify(d[k]) !== base[k] && JSON.stringify(d[k]) !== JSON.stringify(SEED[k]));
        // Se mezclan solo los cambios hechos aquí con lo nuevo publicado (antes se conservaba el módulo entero y tapaba lo de otros)
        conservados.forEach(k => { let v; try { v = k === 'labores' && SEED.labores && labCopiaVieja(d[k]) && !labCopiaVieja(SEED.labores) ? labRescatar(d[k], SEED.labores) : accMezclar(JSON.parse(base[k]), d[k], SEED[k]); } catch (e) { v = d[k]; }
          if (v === undefined || v === null) delete DB[k]; else DB[k] = clone(v); });
        try { localStorage.setItem(STORE_KEY + ':descartado', raw); } catch (e) {}   // copia de seguridad de lo anterior
        // Se guarda ya la copia nueva junto con su punto de partida: si quedaba la vieja, en la siguiente versión lo de otros
        // parecía un cambio de aquí y al publicar se devolvía (28 dic 2026)
        const guardar = () => localStorage.setItem(STORE_KEY, JSON.stringify(DB));
        try { try { guardar(); } catch (e) { localStorage.removeItem(STORE_KEY + ':descartado'); guardar(); } guardarBase(SEED); }
        catch (e) { guardarBase(SEED, true); }
        const quedan = conservados.filter(k => JSON.stringify(DB[k]) !== JSON.stringify(SEED[k]));
        if (quedan.length) setTimeout(() => toast(`⚠ Se conservaron tus cambios sin publicar en: ${quedan.join(', ')} · recuerda 🚀 Publicar`), 1500);
        return;
      }
    }
  } catch (e) { console.warn('No se pudo leer el guardado local', e); }
  DB = clone(SEED);
  guardarBase(SEED);
}
// Módulos del portal que solo se editan a mano (no los trae el Excel semanal) y su copia "tal como se
// cargó", para saber qué se cambió aquí sin publicar
const MODULOS_LOCALES = ['fechasAps', 'estructura', 'protocolos', 'proyectos', 'portada', 'agronomia', 'sim', 'ppto2027', 'freatico', 'lluvias', 'cosechaNF', 'maestroSuertes', 'usuarios', 'labores', 'levante'];
const BASE_KEY = 'comite-aps:base', BASE_ID_KEY = 'comite-aps:base-id';
let BASE_MEM = null, BASE_ID = '';   // punto de partida de ESTA pestaña (otra pestaña puede tener otra versión)
function escribirBase(){
  try { localStorage.removeItem(BASE_ID_KEY); localStorage.setItem(BASE_KEY, BASE_MEM); localStorage.setItem(BASE_ID_KEY, BASE_ID); } catch (e) {}
}
function guardarBase(d, soloMemoria){
  if (!GUARDA_LOCAL) return;
  const b = {}; MODULOS_LOCALES.forEach(k => { b[k] = JSON.stringify(d[k] === undefined ? null : d[k]); });
  BASE_MEM = JSON.stringify(b); BASE_ID = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  if (!soloMemoria) escribirBase();
}

function save(){
  if (!GUARDA_LOCAL) return;
  DB.meta.actualizado = new Date().toISOString();
  try { localStorage.setItem(STORE_KEY, JSON.stringify(DB));
    if (BASE_MEM && localStorage.getItem(BASE_ID_KEY) !== BASE_ID) escribirBase(); }   // la copia y su punto de partida, siempre de la misma pestaña
  catch (e) { toast('⚠ No se pudo guardar en este navegador'); }
  updateSaveDot();
  if (typeof accAutoProgramar === 'function') accAutoProgramar();   // usuarios que publican solos (acceso.js)
}

// ── Publicación (solo desde este PC con servidor.ps1) ──
// Datos comparables, sin las marcas de tiempo
function contenidoDatos(d){ const c = clone(d); delete c.meta.actualizado; delete c.meta.corte; return JSON.stringify(c); }
// En línea (sesión que publica con el publicador) los usuarios y meta no se pueden publicar: no cuentan como pendientes
function hayCambiosSinPublicar(){
  if (typeof accLinea === 'function' && accLinea()) { const sin = d => { const c = clone(d); delete c.usuarios; delete c.meta; return JSON.stringify(c); }; return sin(DB) !== sin(SEED); }
  return contenidoDatos(DB) !== contenidoDatos(SEED); }

// Texto de js/datos.js: un registro por línea para que los cambios se lean fácil en git
function datosJS(d){
  const J = JSON.stringify;
  const lista = (a, sangria = '  ') => '[\n' + a.map(o => sangria + '  ' + J(o)).join(',\n') + '\n' + sangria + ']';
  const meta = Object.assign({}, d.meta); delete meta.actualizado;
  const ant = d.procesoAnterior;
  return `// Datos publicados del Comité APS. Archivo generado por la app ("Publicar para todos");
// cambiar meta.corte hace que los navegadores descarten lo guardado y tomen estos datos.
const SEED = {
  meta: ${J(meta)},
  lotes: ${lista(d.lotes)},
  ruta: ${lista(d.ruta)},
  proceso: ${lista(d.proceso)},
  // RUTA SEMANA PASADA del comité anterior, para la torta comparativa
  procesoAnterior: ${ant ? `{ fecha: ${J(ant.fecha)}, semana: ${J(ant.semana)}, items: ${lista(ant.items, '    ')} }` : 'null'},
  // Contratistas de la ruta de siembra y el predeterminado
  contratistas: ${J(d.contratistas || [...new Set([...CONTRATISTAS_BASE, ...d.ruta.map(r => r.cont).filter(Boolean)])])},
  contratistaDefecto: ${J(d.contratistaDefecto !== undefined ? d.contratistaDefecto : CONTRATISTA_DEFECTO)},
  pptoMensual: { z1: ${J(d.pptoMensual.z1)}, z2: ${J(d.pptoMensual.z2)} },${d.sim ? `
  // Simulador de costos: tarifas, presupuesto por labor y plan de cada suerte en proceso
  sim: ${J(d.sim)},` : ''}${d.estructura ? `
  // Estructura del área (organigrama del portal)
  estructura: ${J(d.estructura)},` : ''}${d.ppto2027 ? `
  // Presupuesto APS 2027: hectáreas por mes y zona, costo por labor
  ppto2027: ${J(d.ppto2027)},` : ''}${d.agronomia ? `
  // Gestión Agronomía: fecha de siembra, variedad y observación por suerte surcada
  agronomia: ${J(d.agronomia)},` : ''}${d.protocolos ? `
  // Protocolos de emergencia (libros de reacción)
  protocolos: ${J(d.protocolos)},` : ''}${d.proyectos ? `
  // Proyectos ejecutados del área
  proyectos: ${J(d.proyectos)},` : ''}${d.maestro ? `
  // Maestro de suertes: fechas de corte y siembra de las suertes del comité (días de lucro)
  maestro: ${J(d.maestro)},` : ''}${d.ppto2026 ? `
  // Presupuesto 2026 por suerte (hoja PPTO 2026 del comité), para "Ver detalle" del presupuesto
  ppto2026: ${J(d.ppto2026)},` : ''}${d.freatico ? `
  // Niveles freáticos: pozos de observación y lecturas por fecha (Excel de Documents\\SIG\\LECTURA NIVEL FREATICO)
  freatico: ${J(d.freatico)},` : ''}${d.lluvias ? `
  // Lluvias diarias por hacienda (para cruzar con los niveles freáticos)
  lluvias: ${J(d.lluvias)},` : ''}${d.cosechaNF ? `
  // Suertes cosechadas para el análisis cosecha vs niveles freáticos
  cosechaNF: ${J(d.cosechaNF)},` : ''}${d.labores ? `
  // Control de labores de levante (programadas y hechas por suerte y corte)
  labores: ${J(d.labores)},` : ''}${d.levante ? `
  // Reporte de labores pendientes de levante (Operaciones Campo, hoja BD)
  levante: ${J(d.levante)},` : ''}${d.maestroSuertes ? `
  // Maestro de suertes (solo datos agronómicos, sin nombres ni datos de negocio)
  maestroSuertes: { archivo: ${J(d.maestroSuertes.archivo)}, fecha: ${J(d.maestroSuertes.fecha)}, cols: ${J(d.maestroSuertes.cols)},
    filas: ${lista(d.maestroSuertes.filas, '    ')} },` : ''}${d.usuarios && d.usuarios.lista && d.usuarios.lista.length ? `
  // Usuarios para entrar a la página (la contraseña va cifrada con sal, nunca en claro)
  usuarios: { lista: ${lista(d.usuarios.lista, '    ')} },` : ''}${d.portada ? `
  // Imagen de la portada del portal (foto del equipo o del área)
  portada: ${J(d.portada)},` : ''}
${d.fechasAps && Object.keys(d.fechasAps).length ? `  // Fecha realizada de cada labor del comité por suerte (panel APS · detalle por labor)
  fechasAps: ${J(d.fechasAps)},
` : ''}  costos: ${lista(d.costos)},
};
`;
}

// Con el publicador en línea otros usuarios publican sin pasar por este PC: antes de publicar desde aquí se trae lo
// publicado ahora (GET /datos) y se mezcla de 3 vías (accMezclar, acceso.js): base = lo que se cargó (SEED), mío = DB,
// srv = lo publicado. Así no se pisan los cambios de Wilmer u otros. Sin publicador o sin internet se publica DB tal cual.
// Una sola vez por navegador (28 dic 2026): lo que loadDB apartó en «:rescate» se compara con las versiones 380-395
// (js/rescate-1228.json); la más parecida es de donde partió, y lo que cambia frente a ella son ediciones sin publicar: se recuperan
async function recuperarRescate(){
  const K = STORE_KEY + ':rescate'; let R; try { R = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return 0; }
  if (!R || !R.labores || !R.labores.reg || !DB.labores || !MODO_EDICION && !PANELES_EDICION.includes('lab')) return 0;
  const J = JSON.stringify, D = await fetch('js/rescate-1228.json').then(r => { if (!r.ok) throw new Error('sin archivo'); return r.json(); });
  const hojas = (x, p, o) => { if (x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length) Object.keys(x).forEach(k => hojas(x[k], p + '\u0001' + k, o)); else if (Array.isArray(x)) x.forEach((v, i) => { o[p + '\u0001' + ((v && (v.id || (v.s && v.f && v.s + v.f))) || i)] = J(v); }); else o[p] = J(x); return o; };
  const sin = l => { const c = clone(l); delete c.cana; return c; }, mio = sin(R.labores), hm = hojas(mio, '', {});
  let mejor = null;
  D.versiones.forEach(v => { const b = clone(D.base);
    v.reg.forEach(([k, x]) => { if (x === null) delete b.reg[k]; else b.reg[k] = x; }); Object.assign(b, v.otros);
    const hb = hojas(b, '', {}), n = [...new Set([...Object.keys(hb), ...Object.keys(hm)])].filter(k => hb[k] !== hm[k]).length;
    if (!mejor || n < mejor.n) mejor = {n, b, v:v.v}; });
  let n = 0;
  if (mejor && mejor.n) { const act = sin(DB.labores), fin = accMezclar(mejor.b, mio, act), ha = hojas(act, '', {}), hf = hojas(fin, '', {});
    n = [...new Set([...Object.keys(ha), ...Object.keys(hf)])].filter(k => ha[k] !== hf[k]).length;
    if (n) { if (DB.labores.cana) fin.cana = DB.labores.cana; DB.labores = fin; save(); renderVista(); renderEstadoEdicion();
      toast(`♻️ Recuperé ${n} datos tuyos de Control de labores que no se habían publicado · revísalos y toca 🚀 Publicar`, 12000); } }
  try { localStorage.setItem(K + '-hecho', localStorage.getItem(K)); localStorage.removeItem(K); } catch (e) { try { localStorage.removeItem(K); } catch (e2) {} }
  return n;
}
setTimeout(() => { if (typeof renderVista === 'function') recuperarRescate().catch(e => console.warn('Rescate', e)); }, 2500);

// Seguro: si lo que se va a publicar deja sin marcar labores que en lo publicado están hechas, pregunta antes
function labDesmarcadas(pub, d){
  const h = L => { const r = new Set(); Object.entries((L && L.reg) || {}).forEach(([k, x]) => ['rotur', 'rotur2', 'fert'].forEach(l => { if (x[l] && x[l].tiene === 'si') r.add(k.split('|')[0] + '|' + l); })); return r; };
  const b = h(d); return [...h(pub)].filter(k => !b.has(k));
}
function confirmarDesmarcadas(pub, d){
  const q = labDesmarcadas(pub, d); if (!q.length) return;
  const n = {rotur:'1ra o única rot.', rotur2:'2da rot.', fert:'fertilización'};
  if (!confirm(`⚠ Al publicar quedarían SIN HACER ${q.length} labores que hoy están publicadas como hechas:\n\n${q.slice(0, 15).map(k => { const [s, l] = k.split('|'); return `• ${s} ${n[l]}`; }).join('\n')}${q.length > 15 ? '\n…' : ''}\n\nSi no las desmarcaste tú, toca Cancelar y recarga la página.\n¿Publicar de todos modos?`))
    throw new Error('Publicación cancelada: no se cambió nada. Recarga la página para ver lo último publicado.');
}
let PUB_ACTUAL = null;   // lo publicado, leído al momento de publicar
async function mezclarConPublicado(d){
  PUB_ACTUAL = null;
  if (!PUBLICADOR_URL || typeof accMezclar !== 'function') return d;
  let r; try { r = await fetch(PUBLICADOR_URL + '/datos', { cache:'no-store' }).then(x => x.json()); } catch (e) { return d; }
  if (!r || !r.ok || !r.contenido) return d;
  let srv; try { srv = new Function(r.contenido + '\n;return SEED;')(); } catch (e) { return d; }
  if (!srv || !srv.meta) return d;
  PUB_ACTUAL = srv;
  if (srv.meta.corte === SEED.meta.corte) return d;   // nadie publicó después de lo que se cargó aquí
  const m = clone(d);
  new Set([...Object.keys(srv), ...Object.keys(d)]).forEach(k => { if (k === 'meta') return;
    const v = accMezclar(SEED[k], d[k], srv[k]); if (v === undefined) delete m[k]; else m[k] = v; });
  return m;
}
// Envía los datos al servidor local, que escribe js/datos.js y ejecuta publicar.ps1
function publicarDatos(mensaje, publicar = true){
  return mezclarConPublicado(clone(DB)).then(d => {
  confirmarDesmarcadas((PUB_ACTUAL || SEED).labores, d.labores);
  // corte nuevo: todos los navegadores lo toman (siempre posterior al anterior, aunque el reloj esté atrasado)
  d.meta.corte = new Date(Math.max(Date.now(), (Date.parse(d.meta.corte) || 0) + 1000, (Date.parse(SEED.meta.corte) || 0) + 1000)).toISOString();
  return fetch(API_BASE + 'api/publicar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Comite': '1' },
    body: JSON.stringify({ contenido: datosJS(d), mensaje, publicar }),
  }).then(r => r.json().catch(() => ({ ok:false, error:'Respuesta no válida del servidor' })))
    .then(res => {
      if (!res.ok) throw new Error(res.error || res.salida || 'No se pudo publicar');
      Object.keys(DB).forEach(k => { if (k !== 'meta' && !(k in d)) delete DB[k]; });
      Object.keys(d).forEach(k => { if (k !== 'meta') DB[k] = d[k]; });   // DB queda = lo publicado (con lo de otros)
      DB.meta.corte = d.meta.corte;
      save(); guardarBase(DB);
      return res;
    });
  });
}
function servidorDisponible(){
  if (location.protocol === 'file:') return Promise.resolve(false);
  return fetch(API_BASE + 'api/estado', { cache:'no-store' }).then(r => r.ok ? r.json() : null).then(j => !!(j && j.edicion)).catch(() => false);
}

function resetDB(){
  DB = clone(SEED);
  save();
}

// Lista de contratistas para la ruta de siembra y cuál sale por defecto
function contratistas(){ return DB.contratistas || [...new Set([...CONTRATISTAS_BASE, ...DB.ruta.map(r => r.cont).filter(Boolean)])]; }
function contratistaDefecto(){ return DB.contratistaDefecto !== undefined ? DB.contratistaDefecto : CONTRATISTA_DEFECTO; }

function hacsActuales(){
  const set = new Set(HACS_BASE);
  DB.lotes.forEach(l => set.add(l.h));
  DB.proceso.forEach(r => set.add(r.hac));
  return [...set];
}

// ── Respaldo JSON ──
function descargar(nombre, blob){
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugSemana(){ return (DB.meta.semana || 'semana').replace(/\s+/g,'-').toLowerCase(); }

function exportarRespaldo(){
  descargar(`comite-aps-${slugSemana()}.json`,
    new Blob([JSON.stringify(DB, null, 2)], {type:'application/json'}));
  toast('✓ Respaldo descargado');
}

function importarRespaldo(file){
  return file.text().then(txt => {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.lotes) || !Array.isArray(d.ruta) || !Array.isArray(d.proceso))
      throw new Error('El archivo no es un respaldo válido del Comité APS.');
    DB = Object.assign(clone(SEED), d);
    DB.meta = Object.assign({}, d.meta, { corte: SEED.meta.corte }); // que no lo descarte loadDB
    save();
  });
}

// ── Excel (SheetJS se carga solo cuando se necesita) ──
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
let xlsxPromise;
function cargarXLSX(){
  if (window.XLSX) return Promise.resolve(window.XLSX);
  xlsxPromise = xlsxPromise || new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = XLSX_URL;
    s.onload = () => res(window.XLSX);
    s.onerror = () => { xlsxPromise = null; rej(new Error('No se pudo cargar el lector de Excel (¿sin internet?).')); };
    document.head.appendChild(s);
  });
  return xlsxPromise;
}

