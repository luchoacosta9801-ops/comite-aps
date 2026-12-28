// Acceso con usuario y contraseña (puerta de entrada). Los usuarios se publican en datos.js con la contraseña
// cifrada (SHA-256 con sal propia por usuario); nunca se guarda la contraseña. Perfiles: 'ver' y 'editor'
// (editor activa el modo editor en ese navegador, como el enlace ?editor=). Es una puerta, no una bóveda: los datos
// siguen en el repositorio público de GitHub. En este PC (localhost) y con el editor activado no se pide clave.
// DB.usuarios = {lista:[{u, nombre, rol, sal, h, creado, paneles?, hasta?, auto?}]} · auto = true: sus cambios se publican solos (accAuto…) · hasta = 'AAAA-MM-DD': el acceso vence a la
// medianoche de ese día y quien lo tenga abierto queda por fuera (accVence/accVigente están en store.js)
// SESION_KEY está en store.js
const SESION_DIAS = 30;

async function accHash(sal, u, clave){
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${sal}|${String(u).trim().toLowerCase()}|${clave}`));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const accSal = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
// Usuarios publicados (los que valen para entrar) y los de este navegador (los que se están editando)
const accPublicados = () => (typeof SEED !== 'undefined' && SEED.usuarios && SEED.usuarios.lista) || [];
const accLista = () => (DB.usuarios && DB.usuarios.lista) || [];
function accSesion(){
  try { const s = JSON.parse(localStorage.getItem(SESION_KEY) || 'null'); if (!s || s.exp < Date.now()) return null;
    const u = accPublicados().find(x => x.u === s.u && x.h === s.h); return u && accVigente(u) ? {...u} : null; } catch (e) { return null; }
}
// ¿Hay que pedir clave? Solo si ya hay usuarios publicados, no es este PC y no hay editor activado
const accPuertaActiva = () => accPublicados().length > 0 && !ES_LOCAL && !editorActivado();

function accPantalla(){
  const d = document.createElement('div');
  d.className = 'acc-puerta'; d.id = 'acc-puerta';
  d.innerHTML = `<form class="acc-caja" id="acc-form" autocomplete="on">
    <img src="img/logo-riopaila.png" alt="Riopaila Agrícola" class="acc-logo">
    <h1>Ingeniería Agrícola y Operaciones Campo</h1><p>Riopaila Agrícola S.A.</p>
    <label>Usuario<input id="acc-u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
    <label>Contraseña<span class="acc-clave"><input id="acc-c" name="password" type="password" autocomplete="current-password" required><button type="button" id="acc-ver" title="Mostrar u ocultar">👁</button></span></label>
    <div class="acc-err" id="acc-err" hidden></div>
    <button type="submit" class="acc-entrar">Entrar</button>
    <small>¿No tienes usuario? Pídeselo al administrador del área de Ingeniería Agrícola y Operaciones Campo.<br>Al entrar se registra el tipo de equipo y la hora, para que el administrador vea los dispositivos abiertos.</small>
  </form>`;
  document.body.appendChild(d);
  document.documentElement.classList.add('acc-bloqueado');
  const f = d.querySelector('#acc-form'), err = d.querySelector('#acc-err');
  d.querySelector('#acc-ver').onclick = () => { const c = q('acc-c'); c.type = c.type === 'password' ? 'text' : 'password'; };
  f.onsubmit = async e => {
    e.preventDefault(); err.hidden = true;
    const u = q('acc-u').value.trim().toLowerCase(), c = q('acc-c').value;
    const x = accPublicados().find(y => y.u === u);
    if (!x || await accHash(x.sal, u, c) !== x.h) { err.textContent = 'Usuario o contraseña incorrectos'; err.hidden = false; q('acc-c').select(); return; }
    if (!accVigente(x)) { err.textContent = 'Este usuario ya no está habilitado'; err.hidden = false; return; }
    const bt = f.querySelector('.acc-entrar'); bt.disabled = true; bt.textContent = 'Entrando…';
    const reg = await accSesEntrar(u, c);   // anota este dispositivo (si el publicador no responde, entra igual)
    try { localStorage.setItem(SESION_KEY, JSON.stringify(Object.assign({u, h:x.h, exp:Date.now() + SESION_DIAS * 864e5}, reg ? {id:reg} : {sinReg:Date.now()}))); if (x.rol === 'editor') localStorage.setItem(EDITOR_KEY, EDITOR_HASH); } catch (e2) {}
    if (x.rol === 'editor' || x.rol === 'panel') accClaveRecordar(u, c);
    location.reload();
  };
  try { const av = sessionStorage.getItem(SES_AVISO); if (av) { err.textContent = av; err.hidden = false; sessionStorage.removeItem(SES_AVISO); } } catch (e) {}
  setTimeout(() => q('acc-u').focus(), 50);
}
// ── Dispositivos abiertos (publicador/worker.js, rutas /sesion/…): cada navegador que entra recibe un id al azar que se
// guarda en la sesión; cada minuto pregunta si el administrador lo cerró. Sin publicador o sin KV todo sigue igual.
const SES_AVISO = 'comite-aps:aviso-sesion', SES_CADA = 60000, SES_MARCA = 10 * 60000;
const accSesCruda = () => { try { return JSON.parse(localStorage.getItem(SESION_KEY) || 'null'); } catch (e) { return null; } };
async function accSesPedir(que, cuerpo, ms = 8000){
  if (!PUBLICADOR_URL) return null;
  const ab = new AbortController(), t = setTimeout(() => ab.abort(), ms);
  try { const r = await fetch(`${PUBLICADOR_URL}/sesion/${que}`, Object.assign({cache:'no-store', signal:ab.signal}, cuerpo ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(cuerpo), keepalive:true} : {}));
    return Object.assign({codigo:r.status}, await r.json()); } catch (e) { return null; } finally { clearTimeout(t); }
}
async function accSesEntrar(u, clave){
  const g = accSesCruda(), j = await accSesPedir('entrar', {u, clave, antes:g && g.u === u ? g.id : undefined, app:matchMedia('(display-mode: standalone)').matches});
  return j && j.ok ? j.id : null;
}
function accSalir(aviso){
  const g = accSesCruda();
  if (typeof aviso === 'string') { try { sessionStorage.setItem(SES_AVISO, aviso); } catch (e) {} }
  else if (g && g.id) accSesPedir('salir', {u:g.u, id:g.id});
  try { localStorage.removeItem(SESION_KEY); localStorage.removeItem(EDITOR_KEY); localStorage.removeItem(PUB_KEY); } catch (e) {} location.reload(); }


// Paneles que se pueden dar a un "editor por panel" y los datos (módulos de DB) que toca cada uno
const ACC_PANELES = [
  {v:'agro', t:'🌱 Gestión Agronomía', m:['agronomia']},
  {v:'maes', t:'📚 Maestro de suertes', m:['maestroSuertes']},
  {v:'freat', t:'💧 Niveles freáticos', m:['freatico', 'lluvias']},
  {v:'nfcos', t:'🌾 Cosecha vs niveles', m:['cosechaNF']},
  {v:'ppto', t:'📅 Presupuesto 2027', m:['ppto2027']},
  {v:'proy', t:'🏗️ Proyectos', m:['proyectos']},
  {v:'proto', t:'🚨 Protocolos', m:['protocolos']},
  {v:'estructura', t:'👥 Estructura', m:['estructura']},
  {v:'simulador', t:'💰 Simulador', m:['sim']},
  {v:'lab', t:'🚜 Control labores campo', m:['labores', 'levante']},
];
const ROLES = {ver:'👁 Ver', panel:'🧩 Editor por panel', editor:'✏️ Editor (todo)'};
const accRolOpts = r => Object.entries(ROLES).map(([k, t]) => `<option value="${k}" ${r === k ? 'selected' : ''}>${t}</option>`).join('');
// Módulos que puede cambiar un usuario: los de sus paneles (o todos si es editor)
// El editor (todo) manda cualquier parte de los datos (también lo importado del Excel: suertes, ruta, proceso…) menos usuarios y meta
const accModulos = x => x.rol === 'editor' ? [...new Set([...Object.keys(SEED), ...Object.keys(DB || {})])].filter(k => k !== 'usuarios' && k !== 'meta') : ACC_PANELES.filter(p => (x.paneles || []).includes(p.v)).flatMap(p => p.m);

// ── Enviar cambios (usuarios que editan desde otro equipo): solo este PC publica, así que los cambios se
// mandan en un archivo al administrador, que los recibe en 🔐 Usuarios y accesos y publica ──
function accPendientes(x){ return accModulos(x).filter(k => JSON.stringify(DB[k] === undefined ? null : DB[k]) !== JSON.stringify(SEED[k] === undefined ? null : SEED[k])); }
async function accEnviar(x){
  const ks = accPendientes(x);
  if (!ks.length) { accAvisoEnvio('No encontré cambios tuyos por enviar: lo que tienes ya es igual a lo publicado (o tus cambios son de paneles que no tienes asignados).', true); return; }
  const hoy = new Date(), modulos = {}; ks.forEach(k => { modulos[k] = DB[k] === undefined ? null : DB[k]; });
  const nombre = `cambios-${x.u}-${hoy.toISOString().slice(0, 10)}.json`;
  const txt = JSON.stringify({tipo:'comite-aps-cambios', u:x.u, nombre:x.nombre, fecha:hoy.toISOString(), base:SEED.meta.corte, modulos});
  const f = new File([txt], nombre, {type:'application/json'});
  // En celular se comparte (WhatsApp, correo…); en computador se descarga directo (el panel de compartir de Windows confundía)
  const movil = matchMedia('(pointer: coarse)').matches;
  try { if (movil && navigator.canShare && navigator.canShare({files:[f]})) { await navigator.share({files:[f], title:'Cambios Ingeniería Agrícola', text:`Cambios de ${x.nombre}`}); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  accAvisoEnvio(`✓ Se descargó <b>${esc(nombre)}</b> en tu carpeta <b>Descargas</b>. Envíaselo al administrador por correo o Teams (adjunta ese archivo). Tus cambios siguen en este navegador.`);
}
// Resultado del envío, visible dentro de la ventana de publicar (y como aviso)
function accAvisoEnvio(html, malo){
  const cajas = document.querySelectorAll('.pub-otro');
  cajas.forEach(c => { let r = c.querySelector('.pub-otro-res'); if (!r) { r = document.createElement('div'); r.className = 'pub-otro-res'; c.appendChild(r); }
    r.innerHTML = html; r.style.cssText = `margin-top:8px;font-weight:600;color:${malo ? 'var(--red,#c0392b)' : 'var(--green,#00875a)'}`; });
  const u = cajas[cajas.length - 1]; if (u) u.querySelector('.pub-otro-res').scrollIntoView({block:'nearest', behavior:'smooth'});
  toast(html.replace(/<[^>]+>/g, ''));
}

// ── Publicar en línea (PUBLICADOR_URL, publicador/worker.js): el usuario publica él mismo desde cualquier equipo ──
// Sesión que publica en línea: link público, publicador configurado y perfil editor / editor por panel
function accLinea(){ if (ES_LOCAL || !PUBLICADOR_URL) return null; const s = accSesion(); return s && (s.rol === 'editor' || s.rol === 'panel') ? s : null; }
// Contraseña para publicar en línea: el publicador (Cloudflare) la exige para saber quién publica. Se recuerda en este
// navegador (al entrar o al publicar la primera vez) para no pedirla cada vez; se borra al cerrar sesión o si falla.
const PUB_KEY = 'comite-aps:pub';
const accClaveGuardada = () => { try { const g = JSON.parse(localStorage.getItem(PUB_KEY) || 'null'), s = JSON.parse(localStorage.getItem(SESION_KEY) || 'null'); return g && s && g.u === s.u ? g.c : ''; } catch (e) { return ''; } };
const accClaveRecordar = (u, c) => { try { if (c) localStorage.setItem(PUB_KEY, JSON.stringify({u, c})); else localStorage.removeItem(PUB_KEY); } catch (e) {} };
let accClaveMem = accClaveGuardada();
function accClaveCambiar(){ const f = q('pub-clave-fila'), c = q('pub-clave'); if (f) f.hidden = false; if (c) { c.value = ''; c.focus(); } }
// Mezcla de 3 vías: base = como estaba al cargar la página, mio = como lo dejó este usuario, srv = lo publicado ahora
// (puede traer cambios de otro usuario). En objetos se mezcla clave por clave: gana lo que cambió este usuario y se
// conserva lo que cambiaron otros (p. ej. labores de suertes distintas). En listas, si las cambió este usuario, gana la suya.
// accMezclar está en store.js (también se usa al cargar)
async function accPublicarLinea(s, clave, mensaje, intento = 0, auto = false){
  const ks = accPendientes(s); if (!ks.length) throw new Error('No tienes cambios por publicar');
  const jr = r => r.json().catch(() => ({ ok:false, error:'Respuesta no válida del publicador' }));
  const r0 = await fetch(PUBLICADOR_URL + '/datos', { cache:'no-store' }).then(jr);
  if (!r0.ok) throw new Error(r0.error || 'No se pudo leer lo publicado');
  const srv = new Function(r0.contenido + '\n;return SEED;')();
  const modulos = {}, enviado = {}; ks.forEach(k => { enviado[k] = DB[k] === undefined ? undefined : clone(DB[k]); const v = accMezclar(SEED[k], enviado[k], srv[k]); modulos[k] = v === undefined ? null : v; });
  if (auto && modulos.labores && labDesmarcadas(srv.labores, modulos.labores).length) throw Object.assign(new Error('Hay labores desmarcadas'), {desmarca:true});
  if (modulos.labores) confirmarDesmarcadas(srv.labores, modulos.labores);
  const r = await fetch(PUBLICADOR_URL + '/publicar', { method:'POST', headers:{ 'Content-Type':'application/json' },
    body: JSON.stringify({ u:s.u, clave, mensaje, sha:r0.sha, modulos }) });
  const j = await jr(r);
  if (r.status === 409 && j.conflicto && intento < 3) return accPublicarLinea(s, clave, mensaje, intento + 1, auto);
  if (!j.ok) { const e = new Error(j.error || 'No se pudo publicar'); e.codigo = r.status; throw e; }
  // Queda igual a lo publicado (sin «●» mientras Pages se actualiza), más lo que se haya editado mientras subía (sigue pendiente)
  ks.forEach(k => { const pub = modulos[k] === null ? undefined : modulos[k], v = accMezclar(enviado[k], DB[k], pub);
    if (pub === undefined) delete SEED[k]; else SEED[k] = clone(pub);
    if (v === undefined) delete DB[k]; else DB[k] = clone(v); });
  save(); guardarBase(SEED);   // ya está publicado: si no se anota, en la siguiente versión lo creería pendiente y pisaría lo de otros
  return j;
}
// Sesión vencida en un equipo con el editor activo: antes buscaba servidor.ps1 en ese equipo y no dejaba publicar (28 dic 2026)
function renderPublicarEntrar(){
  setHeader('🚀', 'Publicar para todos', 'Entra con tu usuario para publicar desde este equipo');
  modalBody.innerHTML = `<div class="note" style="margin-top:0">🔑 <b>Tu sesión se venció en este equipo.</b> Escribe tu usuario y contraseña (los mismos de siempre) y sigues publicando. <b>Tus cambios no se pierden.</b></div>
    <form id="pub-ent" autocomplete="on" style="margin-top:12px"><div class="mrow"><div><label class="mlabel" for="pub-u">Usuario</label><input class="minput" id="pub-u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc((accSesCruda() || {}).u || '')}"></div></div>
    <div class="mrow"><div><label class="mlabel" for="pub-c">Contraseña</label><input class="minput" id="pub-c" name="password" type="password" autocomplete="current-password"></div></div><button type="submit" hidden></button></form>
    <div id="pub-res"></div>
    <div style="margin-top:10px"><small>¿Es el PC del administrador? <a href="#" onclick="renderPublicar(true);return false">Publicar con el servidor de este PC</a></small></div>`;
  modalFooter.innerHTML = '<button class="mbtn" onclick="closeModal()">Cerrar</button><button class="mbtn mbtn-primary" id="pub-ent-btn" type="submit" form="pub-ent">Entrar y publicar</button>';
  q('pub-ent').onsubmit = async e => { e.preventDefault();
    const u = q('pub-u').value.trim().toLowerCase(), c = q('pub-c').value, btn = q('pub-ent-btn'), mal = t => { q('pub-res').innerHTML = `<div class="err">${t}</div>`; btn.disabled = false; btn.textContent = 'Entrar y publicar'; };
    if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Entrando…';
    const x = accPublicados().find(y => y.u === u);
    if (!x || await accHash(x.sal, u, c) !== x.h) return mal('Usuario o contraseña incorrectos');
    if (!accVigente(x)) return mal('Este usuario ya no está habilitado. Pídele acceso al administrador.');
    if (x.rol !== 'editor' && x.rol !== 'panel') return mal('Este usuario solo puede ver: no tiene permiso para publicar.');
    const reg = await accSesEntrar(u, c);
    try { localStorage.setItem(SESION_KEY, JSON.stringify(Object.assign({u, h:x.h, exp:Date.now() + SESION_DIAS * 864e5}, reg ? {id:reg} : {sinReg:Date.now()}))); } catch (e2) {}
    accClaveMem = c; accClaveRecordar(u, c);
    const s = accLinea(); if (!s) return mal('No se pudo guardar la sesión en este navegador (¿modo incógnito?).');
    renderPublicarLinea(s);
  };
  setTimeout(() => { const a = q('pub-u'); if (a) (a.value ? q('pub-c') : a).focus(); }, 50);
}
// ── Publicación automática (usuario con auto:true, casilla «Publica solo» en 🔐 Usuarios) ──
// Tras AUTO_QUIETO sin cambios sube lo pendiente, con AUTO_MIN entre una y otra (GitHub Pages admite unas 10 por hora);
// al salir de la página o bloquear el celular lo intenta de una vez. Lo que falle queda guardado y se reintenta.
const AUTO_QUIETO = 60000, AUTO_MIN = 6 * 60000;
const accA = {t:null, sube:false, ult:0, fallos:0, pausa:false, aviso:false};
function accAutoProgramar(ms = AUTO_QUIETO){
  const s = accLinea(); if (!s || !s.auto || accA.sube || accA.pausa) return;
  clearTimeout(accA.t); accA.t = setTimeout(accAutoPublicar, Math.max(ms, accA.ult + AUTO_MIN - Date.now()));
}
async function accAutoPublicar(saliendo){
  const s = accLinea(); if (!s || !s.auto || accA.sube || accA.pausa || !accPendientes(s).length) return false;
  if (saliendo === true ? Date.now() - accA.ult < 60000 : q('modal-overlay').style.display === 'flex') { accAutoProgramar(30000); return false; }
  if (!accClaveMem) { if (!accA.aviso) { accA.aviso = true; toast('🔑 Toca 🚀 Publicar y escribe tu contraseña una vez: después se publica solo', 12000); } return false; }
  accA.sube = true; clearTimeout(accA.t); let sigue = 0;
  try {
    await accPublicarLinea(s, accClaveMem, `Cambios de ${(s.nombre || s.u).split(' ')[0]} (automático)`, 0, true);
    accA.ult = Date.now(); accA.fallos = 0; accSesRenovar(s); toast('✓ Tus cambios se publicaron solos para todos', 4000);
    if (accPendientes(s).length) sigue = AUTO_QUIETO;
  } catch (e) {
    if (e.desmarca) { accA.pausa = true; toast('⚠ Desmarcaste labores que ya estaban hechas: por seguridad toca 🚀 Publicar para confirmarlo', 15000); }
    else if (e.codigo === 401) { accClaveMem = ''; accClaveRecordar(s.u, ''); toast('🔑 Tu contraseña cambió: toca 🚀 Publicar y escríbela de nuevo', 15000); }
    else { sigue = Math.min(10, ++accA.fallos * 2) * 60000; if (accA.fallos === 2) toast('⚠ Aún no se han podido publicar tus cambios (¿sin internet?). Siguen guardados y se reintenta solo', 9000); }
  } finally { accA.sube = false; }
  if (sigue) accAutoProgramar(sigue);
  renderEstadoEdicion(); return !sigue;
}
// Quien publica no se queda sin sesión: se renueva
function accSesRenovar(s){ try { const g = accSesCruda(); if (g && g.u === s.u) { g.exp = Date.now() + SESION_DIAS * 864e5; localStorage.setItem(SESION_KEY, JSON.stringify(g)); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.hidden) accAutoPublicar(true); else accAutoProgramar(15000); });
window.addEventListener('online', () => accAutoProgramar(5000));
setTimeout(() => { accAutoProgramar(15000);
  // Sesión vencida con cambios sin publicar: se pide entrar de una vez, sin esperar a que toque el botón
  if (!ES_LOCAL && PUBLICADOR_URL && editorActivado() && !accSesion() && accSesCruda() && hayCambiosSinPublicar()) openModal('publicar'); }, 6000);
const accNomModulo = k => (ACC_PANELES.find(p => p.m.includes(k)) || { t:k }).t;
function renderPublicarLinea(s){
  const ks = accPendientes(s), volver = '<button class="mbtn" onclick="closeModal()">Cerrar</button>';
  setHeader('🚀', 'Publicar para todos', 'Tus cambios quedan en la página que ven todos');
  if (!ks.length) { modalBody.innerHTML = '<div class="note" style="margin-top:0">✓ No tienes cambios pendientes: la página publicada ya muestra lo que tienes.</div>'; modalFooter.innerHTML = volver; return; }
  modalBody.innerHTML = `<div class="note" style="margin-top:0">Vas a publicar tus cambios en:<br>• ${[...new Set(ks.map(accNomModulo))].join('<br>• ')}
      <br><small>Si otra persona publicó entretanto, sus cambios se conservan: solo se reemplaza lo que tú editaste.</small></div>
    <div class="mrow" style="margin-top:12px"><div><label class="mlabel">Descripción del cambio</label>
      <input class="minput" id="pub-msg" value="Cambios de ${esc((s.nombre || s.u).split(' ')[0])}"></div></div>
    <div class="mrow" id="pub-clave-fila" ${accClaveMem ? "hidden" : ""}><div><label class="mlabel">Tu contraseña (solo esta vez: queda guardada en este navegador)</label>
      <input class="minput" id="pub-clave" type="password" autocomplete="current-password"></div></div>
    <div id="pub-res"></div>
    <div style="margin-top:10px"><small>¿Sin internet o no funciona? <a href="#" onclick="accEnviar(accSesion());return false">📤 Enviar el archivo al administrador</a>${accClaveMem ? ' · <a href="#" onclick="accClaveCambiar();return false">Cambiar la contraseña guardada</a>' : ''}</small></div>`;
  modalFooter.innerHTML = `${volver}<button class="mbtn mbtn-primary" id="pub-btn" onclick="confirmarPublicarLinea()">🚀 Publicar ahora</button>`;
  const c = q('pub-clave'); c.value = accClaveMem;
  c.addEventListener('keydown', e => { if (e.key === 'Enter') confirmarPublicarLinea(); });
  setTimeout(() => { if (!c.value) c.focus(); }, 50);
}
function confirmarPublicarLinea(){
  const s = accLinea(), btn = q('pub-btn'), res = q('pub-res'), clave = q('pub-clave').value;
  if (!s || btn.disabled) return;
  if (!clave) { res.innerHTML = '<div class="err">Escribe tu contraseña.</div>'; q('pub-clave').focus(); return; }
  btn.disabled = true; btn.textContent = 'Publicando…';
  res.innerHTML = '<div class="note">Subiendo tus cambios… (unos segundos)</div>';
  accPublicarLinea(s, clave, q('pub-msg').value.trim() || 'Actualizar datos').then(j => {
    accClaveMem = clave; accClaveRecordar(s.u, clave);
    accSesRenovar(s); accA.pausa = false; accA.ult = Date.now();
    res.innerHTML = `<div class="note" style="border-color:rgba(0,135,90,.3);background:rgba(0,135,90,.06)">✓ Publicado (versión ${esc(String(j.version))}). En 1–2 minutos todos lo ven; las pestañas abiertas se actualizan solas.</div>`;
    btn.textContent = '✓ Publicado'; toast('✓ Publicado para todos');
    if (typeof renderEstadoEdicion === 'function') renderEstadoEdicion();
  }).catch(e => {
    if (e.codigo === 401) { accClaveMem = ''; accClaveRecordar(s.u, ''); const fila = q('pub-clave-fila'); if (fila) fila.hidden = false; }
    res.innerHTML = e instanceof TypeError
      ? '<div class="err">No pude conectarme al publicador (¿sin internet?). Tus cambios siguen guardados en este navegador; vuelve a intentar, o usa 📤 Enviar el archivo al administrador.</div>'
      : `<div class="err" style="white-space:pre-wrap">No se pudo publicar: ${esc(e.message)}</div>`;
    btn.disabled = false; btn.textContent = '🚀 Reintentar';
    if (e.codigo === 401) q('pub-clave').select();
  });
}

// Al cargar: si hace falta, se tapa todo con la pantalla de entrada; si hay sesión, botones de salir y enviar cambios
(function accIniciar(){
  if (!window.crypto || !crypto.subtle) return;
  // Sesión de un usuario vencido: se borra (y el editor que activó) y se avisa en la pantalla de entrada
  let vencido = null;
  try { const g = JSON.parse(localStorage.getItem(SESION_KEY) || 'null'), x = g && accPublicados().find(y => y.u === g.u && y.h === g.h);
    if (x && !accVigente(x)) { vencido = x; localStorage.removeItem(SESION_KEY); if (x.rol === 'editor') localStorage.removeItem(EDITOR_KEY); } } catch (e) {}
  if (vencido && vencido.rol === 'editor' && !ES_LOCAL) { location.reload(); return; }
  const s = accSesion();
  if (accPuertaActiva() && !s) { accPantalla(); if (vencido) { q('acc-err').textContent = 'Tu acceso venció. Pídele uno nuevo al administrador.'; q('acc-err').hidden = false; } return; }
  // Si el usuario tiene fecha límite, al llegar la medianoche se cierra la sesión aunque la página esté abierta
  // (se revisa cada 30 s y al volver a la pestaña, por si el equipo estuvo suspendido)
  if (s && s.hasta && !ES_LOCAL) {
    const revisar = () => { if (Date.now() >= accVence(s)) location.reload(); };
    setInterval(revisar, 30000); document.addEventListener('visibilitychange', revisar);
  }
  const ref = q('btn-inicio');
  if (s || (accPublicados().length && editorActivado() && !ES_LOCAL)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'fbtn-inicio acc-salir'; b.title = 'Cerrar sesión en este navegador';
    b.textContent = `🔒 ${s ? (s.nombre || s.u).split(' ')[0] : 'Salir'}`; b.onclick = () => { if (confirm('¿Cerrar la sesión en este navegador?')) accSalir(); };
    if (ref) ref.insertAdjacentElement('afterend', b);
  }
  if (s && !ES_LOCAL && (s.rol === 'panel' || s.rol === 'editor')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'fbtn-inicio acc-enviar'; b.id = 'acc-enviar'; b.hidden = true;
    const linea = !!accLinea(), txt = linea ? '🚀 Publicar' : '📤 Enviar cambios';
    b.textContent = txt; b.title = linea ? 'Publica tus cambios para que todos los vean' : 'Manda tus cambios al administrador para que los publique';
    b.onclick = () => linea ? openModal('publicar') : accEnviar(s);
    if (ref) ref.insertAdjacentElement('afterend', b);
    const base = renderEstadoEdicion;
    renderEstadoEdicion = function(){ base(); const n = accPendientes(s).length; b.hidden = !n; b.textContent = `${txt}${n ? ' ●' : ''}`;
      // el aviso «hay cambios sin publicar» solo si hay algo que este usuario pueda publicar (no avisa por usuarios/meta u otros paneles)
      if (!n) { const av = q('nota-act') && q('nota-act').querySelector('span'); if (av) av.previousSibling && av.previousSibling.nodeType === 3 && av.previousSibling.textContent.endsWith(' · ') ? (av.previousSibling.textContent = av.previousSibling.textContent.slice(0, -3), av.remove()) : av.remove(); }
      const p = q('btn-publicar'); if (linea && p) p.hidden = true; };   // en línea publica este botón (solo sus paneles)
    renderEstadoEdicion();
  }
})();

// Vigila la sesión de este navegador: la registra si entró antes de que existiera este control y sale si la cerraron
(function accVigilar(){
  if (ES_LOCAL || !PUBLICADOR_URL || !accSesion()) return;
  let marca = 0, ultimo = 0, ocupado = false;
  const revisar = async () => {
    const g = accSesCruda(); if (!g) { location.reload(); return; }   // otra pestaña de este navegador cerró la sesión
    if (document.hidden || ocupado || Date.now() - ultimo < SES_CADA / 2) return;
    ocupado = true; ultimo = Date.now();
    try {
      if (!g.id) {
        if (g.sinReg && Date.now() - g.sinReg < 864e5) return;   // al entrar no respondió el publicador: no se vuelve a pedir en un día
        const est = await accSesPedir('estado'); if (!est || !est.ok) return;
        const c = accClaveGuardada(), id = c ? await accSesEntrar(g.u, c) : null, h = accSesCruda();
        if (id && h && h.u === g.u) localStorage.setItem(SESION_KEY, JSON.stringify(Object.assign(h, {id})));
        else if (!c) accSalir('Por seguridad, entra otra vez con tu usuario y contraseña (solo esta vez).');
        return;
      }
      const m = Date.now() - marca > SES_MARCA, j = await accSesPedir('latido', {u:g.u, id:g.id, marca:m});
      if (!j || !j.ok) return;
      if (m) marca = Date.now();
      const h = accSesCruda();
      if (j.cerrada && h && h.id === g.id) accSalir('El administrador cerró la sesión en este dispositivo. Puedes entrar otra vez con tu usuario y contraseña.');
    } finally { ocupado = false; }
  };
  revisar(); setInterval(revisar, SES_CADA); document.addEventListener('visibilitychange', revisar);
})();

// Administrador: recibe el archivo de cambios de un usuario y lo aplica (solo en los paneles que tiene)
async function accRecibir(file){
  let d; try { d = JSON.parse(await file.text()); } catch (e) { toast('⚠ El archivo no se pudo leer'); return; }
  if (!d || d.tipo !== 'comite-aps-cambios' || !d.modulos) { toast('⚠ Ese archivo no es de cambios de la página'); return; }
  const x = accLista().find(y => y.u === d.u);
  if (!x || x.rol === 'ver') { toast(`⚠ El usuario ${d.u || '?'} no existe o no puede editar`); return; }
  const permitidos = accModulos(x), ks = Object.keys(d.modulos).filter(k => permitidos.includes(k)), fuera = Object.keys(d.modulos).filter(k => !permitidos.includes(k));
  if (!ks.length) { toast('⚠ El archivo no trae cambios de los paneles de ese usuario'); return; }
  const nom = k => (ACC_PANELES.find(p => p.m.includes(k)) || {t:k}).t;
  const viejo = d.base && SEED.meta.corte && d.base < SEED.meta.corte;
  if (!confirm(`Cambios de ${x.nombre} (${new Date(d.fecha).toLocaleString('es-CO')}):\n\n• ${[...new Set(ks.map(nom))].join('\n• ')}${fuera.length ? `\n\n(Se ignoran ${fuera.length} partes que no son de sus paneles)` : ''}${viejo ? '\n\n⚠ Los hizo sobre una versión anterior de la página: lo que se publicó después en esos paneles quedará reemplazado.' : ''}\n\nEsos paneles quedarán como los dejó ${x.nombre.split(' ')[0]}. ¿Aplicar? Luego revisa y dale 🚀 Publicar.`)) return;
  modCambio(() => ks.forEach(k => { if (d.modulos[k] === null) delete DB[k]; else DB[k] = d.modulos[k]; }));
  toast('✓ Cambios aplicados · revisa y dale 🚀 Publicar');
}

// ── Dispositivos abiertos en 🔐 Usuarios y accesos: bajo cada usuario, dónde tiene abierta la página ──
// Para verlos hace falta la contraseña del administrador: en línea es la guardada; en localhost se pide y dura hasta cerrar la pestaña
const DISP_KEY = 'comite-aps:disp', dispE = {L:null, t:0, error:'', cargando:false};
const dispCred = () => { try { const s = ES_LOCAL ? null : accSesion(); if (s && accClaveMem) return {u:s.u, clave:accClaveMem}; return JSON.parse(sessionStorage.getItem(DISP_KEY) || 'null'); } catch (e) { return null; } };
const dispMio = () => { const g = ES_LOCAL ? null : accSesCruda(); return g && g.id || ''; };
const dispAdmin = () => (accPublicados().find(x => x.rol === 'editor') || {}).u || '';
function dispHace(t){ const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 13 ? '🟢 abierto ahora' : m < 60 ? `visto hace ${m} min` : m < 1440 ? `visto hace ${Math.round(m / 60)} h` : `visto hace ${Math.round(m / 1440)} ${Math.round(m / 1440) === 1 ? 'día' : 'días'}`; }
async function dispCargar(){
  const c = dispCred(); if (!c || dispE.cargando) return;
  dispE.cargando = true; dispPintar();
  const j = await accSesPedir('lista', c, 15000); dispE.cargando = false; dispE.t = Date.now();
  if (j && j.ok) { dispE.L = j.sesiones.sort((a, b) => b.v - a.v); dispE.error = ''; }
  else { dispE.L = null;
    dispE.error = !j ? 'No pude conectarme al publicador. Revisa el internet y toca 🔄 Actualizar.' : j.codigo === 404 || j.codigo === 501 ? 'Falta activar el control de dispositivos en Cloudflare (se hace una sola vez; pasos en publicador/LEAME.md).' : j.error || 'No se pudo consultar.';
    if (j && j.codigo === 401) { try { sessionStorage.removeItem(DISP_KEY); } catch (e) {} } }
  dispPintar();
}
const dispDe = u => (dispE.L || []).filter(s => s.u === u);
function dispBarraHTML(){
  const otros = (dispE.L || []).filter(s => s.u !== dispAdmin() && s.id !== dispMio());
  return `<b>📱 Dispositivos abiertos</b> ${dispCred() ? `${dispE.L ? `<span class="meta">${dispE.L.length} en total</span>` : ''}
      <button type="button" class="plegar-todo" data-disp-act ${dispE.cargando ? 'disabled' : ''}>${dispE.cargando ? 'Consultando…' : '🔄 Actualizar'}</button>
      ${otros.length ? `<button type="button" class="plegar-todo disp-x" data-disp-todos title="No cierra los tuyos">⏏ Cerrar los de todos los demás (${otros.length})</button>` : ''}`
    : `<form id="disp-form"><input type="text" name="username" value="${esc(dispAdmin())}" autocomplete="username" hidden><input type="password" id="disp-clave" placeholder="Tu contraseña de la página" autocomplete="current-password" required> <button type="submit" class="plegar-todo">👁 Ver dispositivos</button></form>`}
    ${dispE.error ? `<div class="disp-err">⚠ ${esc(dispE.error)}</div>` : ''}`;
}
function dispFilaHTML(u){
  if (!dispE.L) return '';
  const S = dispDe(u), mio = dispMio(), cerr = S.filter(s => s.id !== mio);
  if (!S.length) return '<span class="meta">📱 Sin dispositivos abiertos</span>';
  return S.map(s => `<span class="disp-i"><b>${esc(s.d || 'Equipo')}</b> <span class="meta" title="Última vez: ${esc(new Date(s.v).toLocaleString('es-CO'))}">${dispHace(s.v)} · entró ${esc(new Date(s.c).toLocaleDateString('es-CO', {day:'numeric', month:'short'}))}</span>
      ${s.id === mio ? '<b class="disp-mio">este equipo</b>' : `<button type="button" class="disp-x" data-disp-cerrar="${esc(s.id)}">✕ Cerrar</button>`}</span>`).join('')
    + (cerr.length > 1 ? `<button type="button" class="plegar-todo disp-x" data-disp-usu="${esc(u)}">⏏ Cerrar ${cerr.length === S.length ? 'todos' : 'los demás'}</button>` : '');
}
function dispPintar(){
  const b = q('disp-barra'); if (!b) return;
  if (!(b.contains(document.activeElement) && document.activeElement.id === 'disp-clave')) b.innerHTML = dispBarraHTML();
  document.querySelectorAll('[data-disp-fila]').forEach(td => { td.innerHTML = dispFilaHTML(td.dataset.dispFila); td.parentElement.hidden = !dispE.L; });
}
async function dispCerrar(S, texto){
  const c = dispCred(); S = S.filter(s => s.id !== dispMio()); if (!c || !S.length || !confirm(texto)) return;
  let n = 0;
  for (let i = 0; i < S.length; i += 20) { const j = await accSesPedir('cerrar', Object.assign({cerrar:S.slice(i, i + 20).map(s => ({u:s.u, id:s.id}))}, c), 20000);
    if (!j || !j.ok) { toast(`⚠ ${j && j.error || 'No pude conectarme al publicador'}`); break; }
    n += j.cerradas.length; dispE.L = (dispE.L || []).filter(s => !j.cerradas.includes(s.id)); }
  dispPintar(); if (n) toast(`✓ ${n === 1 ? 'Dispositivo cerrado' : n + ' dispositivos cerrados'} · sale en 1 o 2 minutos`);
}
q('usuarios').addEventListener('submit', e => { if (e.target.id !== 'disp-form') return; e.preventDefault();
  const i = q('disp-clave'); try { sessionStorage.setItem(DISP_KEY, JSON.stringify({u:dispAdmin(), clave:i.value})); } catch (e2) {} i.blur(); dispCargar(); });
q('usuarios').addEventListener('click', e => {
  if (e.target.closest('[data-disp-act]')) return dispCargar();
  const nom = u => (accLista().find(x => x.u === u) || {nombre:u}).nombre, fin = '\n\nPodrá volver a entrar con su contraseña. Para que no entre más, cámbiale la clave o quítale el acceso y publica.';
  const a = e.target.closest('[data-disp-cerrar]'), b = e.target.closest('[data-disp-usu]');
  if (a) { const s = dispE.L.find(x => x.id === a.dataset.dispCerrar); if (s) dispCerrar([s], `¿Cerrar la página de ${nom(s.u)} en ${s.d}?${fin}`); return; }
  if (b) { const S = dispDe(b.dataset.dispUsu).filter(s => s.id !== dispMio()); dispCerrar(S, `¿Cerrar ${S.length} dispositivos de ${nom(b.dataset.dispUsu)}?${fin}`); return; }
  if (e.target.closest('[data-disp-todos]')) { const S = dispE.L.filter(s => s.u !== dispAdmin()); dispCerrar(S, `¿Cerrar ${S.length === 1 ? '1 dispositivo' : S.length + ' dispositivos'} de los demás usuarios? Los tuyos siguen abiertos.\n\nCada persona tendrá que volver a entrar con su contraseña.`); }
});

// ── Administración de usuarios (solo editor): #usuarios, vista 'usu' ──
const accE = {nuevo:null};
const accPanelesHTML = (x, attr) => `<div class="acc-paneles">${ACC_PANELES.map(p => `<label><input type="checkbox" ${attr} value="${p.v}" ${(x.paneles || []).includes(p.v) ? 'checked' : ''}>${p.t}</label>`).join('')}</div>`;
// Paneles que puede VER un usuario (x.solo); sin marcar ninguno ve todo el portal. Cada panel incluye sus subpáginas
// (Dashboard → detalle del presupuesto 2026; Niveles freáticos → cosecha vs niveles). El control está en portal.js (irA)
const ACC_VER = [
  {v:'aps', t:'📊 Dashboard Comité APS'}, {v:'simulador', t:'💰 Simulador'}, {v:'lab', t:'🚜 Control labores campo'}, {v:'maes', t:'📚 Maestro de suertes'},
  {v:'freat', t:'💧 Niveles freáticos'}, {v:'ppto', t:'📅 Presupuesto 2027'}, {v:'agro', t:'🌱 Gestión Agronomía'},
  {v:'proy', t:'🏗️ Proyectos'}, {v:'proto', t:'🚨 Protocolos'}, {v:'estructura', t:'👥 Estructura'},
];
const accVerTxt = x => x.solo && x.solo.length ? `Solo ${x.solo.length === 1 ? (ACC_VER.find(p => p.v === x.solo[0]) || {t:x.solo[0]}).t : x.solo.length + ' paneles'}` : 'Todo el portal';
const accVerHTML = (x, attr) => `<div class="acc-paneles">${ACC_VER.map(p => `<label><input type="checkbox" ${attr} value="${p.v}" ${(x.solo || []).includes(p.v) ? 'checked' : ''}>${p.t}</label>`).join('')}</div>`;
function renderUsuarios(){
  const cont = q('usuarios');
  if (!EDITOR_TOTAL) { cont.innerHTML = '<div class="nores">Solo el administrador puede ver esta sección.</div>'; return; }
  const L = accLista(), pub = accPublicados(), clave = x => [x.u, x.h, x.rol, (x.paneles || []).join(), x.hasta || '', (x.solo || []).join(), x.auto ? 'a' : ''].join('|'), pubK = new Set(pub.map(clave));
  const nr = (q('an-r') || {}).value || 'ver';
  cont.innerHTML = `
    <div class="mod-top"><div><div class="sim-tit">🔐 Usuarios y accesos</div>
      <div class="sim-subt">${pub.length ? `La página pide usuario y contraseña (${pub.length} usuarios publicados).` : 'Aún no hay usuarios publicados: la página está abierta para todos. Al publicar el primer usuario empieza a pedir clave.'}</div></div>
      <label class="mbtn mbtn-ghost pt-file" title="Archivo .json que te mandó un usuario con el botón 📤 Enviar cambios">📥 Recibir cambios de un usuario<input type="file" id="acc-recibir" accept=".json,application/json" hidden></label></div>
    ${accLinea() ? `<div class="acc-aviso acc-aviso-pc">🖥️ <b>Los usuarios se publican solo desde el PC del administrador</b> (http://localhost:8080 con el servidor prendido). Lo que crees o cambies aquí queda solo en este navegador: para que valga, hazlo en el PC y dale 🚀 Publicar allá.</div>` : ''}
    <div class="acc-aviso">ℹ️ Es una <b>puerta de entrada</b>: evita que cualquiera con el enlace vea la página, pero los datos siguen en el repositorio público de GitHub. Las contraseñas no se guardan, solo una huella cifrada. Después de crear, cambiar o quitar usuarios, dale <b>🚀 Publicar</b>.<br>
      <b>Perfiles:</b> 👁 Ver = solo mirar · 🧩 Editor por panel = edita solo los paneles marcados · ✏️ Editor = edita todo. Con <b>Paneles que puede ver</b> limitas a qué partes entra (por ejemplo, alguien externo solo al Maestro de suertes): no ve la portada, el buscador general ni el Inge Virtual. Solo este PC publica: quien edita desde otro equipo usa <b>📤 Enviar cambios</b> y tú los recibes aquí con <b>📥 Recibir cambios</b>.</div>
    <div class="sim-card abierta"><div class="sim-card-h" style="cursor:default"><b>Nuevo usuario</b></div>
      <form class="acc-nuevo" id="acc-nuevo">
        <label>Usuario<input id="an-u" placeholder="ej. jperez" autocapitalize="none" spellcheck="false" required pattern="[a-zA-Z0-9._-]{3,30}" title="3 a 30 letras, números, punto, guion"></label>
        <label>Nombre<input id="an-n" placeholder="Nombre de la persona" required></label>
        <label>Perfil<select id="an-r">${accRolOpts(nr)}</select></label>
        <label title="Déjalo vacío si no vence. El acceso deja de servir a la medianoche de ese día.">Válido hasta (opcional)<input type="date" id="an-h"></label>
        <label>Contraseña<span class="acc-clave"><input id="an-c" required minlength="6"><button type="button" id="an-gen" title="Generar una contraseña">🎲</button></span></label>
        <div class="acc-np" id="an-pan" ${nr === 'panel' ? '' : 'hidden'}><b>Paneles que puede editar</b>${accPanelesHTML({}, 'data-an-pan')}</div>
        <div class="acc-np"><b>Paneles que puede ver</b> <span class="meta">· sin marcar ninguno ve todo el portal; si marcas uno, entra directo a ese panel (sirve para personas externas)</span>${accVerHTML({}, 'data-an-ver')}</div>
        <button type="submit" class="mbtn">➕ Crear usuario</button>
      </form>
      ${accE.nuevo ? `<div class="acc-creado">✓ Usuario <b>${esc(accE.nuevo.u)}</b> listo. Envíale estos datos (la contraseña no se vuelve a mostrar):<br><code>Página: https://luchoacosta9801-ops.github.io/comite-aps/ · Usuario: ${esc(accE.nuevo.u)} · Contraseña: ${esc(accE.nuevo.c)}</code> <button type="button" class="plegar-todo" data-acc-copiar>📋 Copiar</button></div>` : ''}</div>
    <div class="sim-card abierta"><div class="sim-card-h" style="cursor:default"><b>Usuarios</b> <span class="meta">· ${L.length}</span></div>
      <div class="disp-barra" id="disp-barra">${dispBarraHTML()}</div>
      <div class="sim-tw"><table class="sim-t"><thead><tr><th>Usuario</th><th>Nombre</th><th>Perfil</th><th>Puede ver</th><th title="El acceso deja de servir a la medianoche de ese día; vacío = no vence">Válido hasta</th><th>Estado</th><th></th></tr></thead>
      <tbody>${L.map(x => `<tr><td class="b" style="font-family:var(--mono)">${esc(x.u)}</td><td>${esc(x.nombre)}</td>
        <td><select data-acc-rol="${esc(x.u)}">${accRolOpts(x.rol)}</select>${x.rol === 'panel' ? accPanelesHTML(x, `data-acc-pan="${esc(x.u)}"`) : ''}${x.rol === 'ver' ? '' : `<br><label style="white-space:nowrap;font-size:12px" title="Lo que edite desde su celular o PC se publica solo, sin tocar 🚀 Publicar"><input type="checkbox" data-acc-auto="${esc(x.u)}" ${x.auto ? 'checked' : ''}> 🚀 Publica solo</label>`}</td>
        <td><details class="acc-ver"><summary>${esc(accVerTxt(x))}</summary>${accVerHTML(x, `data-acc-ver="${esc(x.u)}"`)}</details></td>
        <td><input type="date" data-acc-hasta="${esc(x.u)}" value="${esc(x.hasta || '')}">${x.hasta && !accVigente(x) ? '<br><b style="color:#b91c1c">⛔ vencido</b>' : ''}</td>
        <td>${pubK.has(clave(x)) ? '<span class="meta">publicado</span>' : (accLinea() ? '<b style="color:#b45309" title="Los usuarios se publican solo desde el PC del administrador (localhost:8080)">sin publicar · solo desde el PC</b>' : '<b style="color:#b45309">sin publicar</b>')}</td>
        <td style="white-space:nowrap"><button type="button" class="plegar-todo" data-acc-clave="${esc(x.u)}" title="Poner una contraseña nueva">🔑 Nueva clave</button> <button type="button" class="plegar-todo" data-acc-borrar="${esc(x.u)}" title="Quitar el acceso">🗑</button></td></tr>
        <tr class="disp-fila" ${dispE.L ? '' : 'hidden'}><td colspan="7" data-disp-fila="${esc(x.u)}">${dispFilaHTML(x.u)}</td></tr>`).join('') || '<tr><td colspan="7" class="nores">Aún no hay usuarios.</td></tr>'}</tbody></table></div></div>`;
  if (dispCred() && Date.now() - dispE.t > 60000) dispCargar();
}
const accClaveAzar = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(10))].map(b => a[b % a.length]).join(''); };
function accGuardar(fn){ modCambio(() => { DB.usuarios = DB.usuarios || {lista:[]}; fn(DB.usuarios.lista); if (!DB.usuarios.lista.length) delete DB.usuarios; }); }
q('usuarios').addEventListener('submit', async e => {
  if (e.target.id !== 'acc-nuevo') return; e.preventDefault();
  const u = q('an-u').value.trim().toLowerCase(), nombre = q('an-n').value.trim(), rol = q('an-r').value, c = q('an-c').value;
  const paneles = [...document.querySelectorAll('[data-an-pan]:checked')].map(i => i.value);
  const hasta = q('an-h').value;
  const solo = [...document.querySelectorAll('[data-an-ver]:checked')].map(i => i.value);
  if (accLista().some(x => x.u === u)) { toast('⚠ Ese usuario ya existe'); return; }
  if (rol === 'panel' && !paneles.length) { toast('⚠ Marca al menos un panel que pueda editar'); return; }
  const sal = accSal(), h = await accHash(sal, u, c);
  accE.nuevo = {u, c};
  accGuardar(L => L.push(Object.assign({u, nombre, rol, sal, h, creado:new Date().toISOString().slice(0, 10)}, rol === 'panel' ? {paneles} : {}, hasta ? {hasta} : {}, solo.length ? {solo} : {})));
  toast(`✓ Usuario ${u} creado · recuerda 🚀 Publicar`);
});
q('usuarios').addEventListener('click', async e => {
  const t = e.target;
  if (t.id === 'an-gen') { q('an-c').value = accClaveAzar(); return; }
  if (t.closest('[data-acc-copiar]') && accE.nuevo) { const txt = `Página: https://luchoacosta9801-ops.github.io/comite-aps/\nUsuario: ${accE.nuevo.u}\nContraseña: ${accE.nuevo.c}`; try { await navigator.clipboard.writeText(txt); toast('📋 Copiado'); } catch (e2) { toast('No se pudo copiar'); } return; }
  const b = t.closest('[data-acc-borrar]');
  if (b) { const u = b.dataset.accBorrar; if (confirm(`¿Quitar el acceso a ${u}?`)) { accE.nuevo = null; accGuardar(L => L.splice(L.findIndex(x => x.u === u), 1)); } return; }
  const k = t.closest('[data-acc-clave]');
  if (k) { const u = k.dataset.accClave, c = prompt(`Contraseña nueva para ${u} (mínimo 6 caracteres):`, accClaveAzar()); if (!c || c.length < 6) return;
    const sal = accSal(), h = await accHash(sal, u, c); accE.nuevo = {u, c}; accGuardar(L => { const x = L.find(y => y.u === u); x.sal = sal; x.h = h; }); toast(`🔑 Clave de ${u} cambiada · recuerda 🚀 Publicar`); }
});
q('usuarios').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'an-r') { q('an-pan').hidden = t.value !== 'panel'; return; }
  if (t.id === 'acc-recibir') { if (t.files[0]) accRecibir(t.files[0]); t.value = ''; return; }
  const s = t.closest('[data-acc-rol]');
  if (s) { accGuardar(L => { const x = L.find(y => y.u === s.dataset.accRol); x.rol = s.value; if (x.rol === 'panel') x.paneles = x.paneles || []; else delete x.paneles; if (x.rol === 'ver') delete x.auto; }); return; }
  const au = t.closest('[data-acc-auto]');
  if (au) { accGuardar(L => { const x = L.find(y => y.u === au.dataset.accAuto); if (au.checked) x.auto = true; else delete x.auto; }); return; }
  const hh = t.closest('[data-acc-hasta]');
  if (hh) { accGuardar(L => { const x = L.find(y => y.u === hh.dataset.accHasta); if (hh.value) x.hasta = hh.value; else delete x.hasta; }); return; }
  const vv = t.closest('[data-acc-ver]');
  if (vv) { const u = vv.dataset.accVer, v = [...document.querySelectorAll(`[data-acc-ver="${CSS.escape(u)}"]:checked`)].map(i => i.value);
    accGuardar(L => { const x = L.find(y => y.u === u); if (v.length) x.solo = v; else delete x.solo; }); return; }
  const p = t.closest('[data-acc-pan]');
  if (p) { const u = p.dataset.accPan, v = [...document.querySelectorAll(`[data-acc-pan="${CSS.escape(u)}"]:checked`)].map(i => i.value);
    accGuardar(L => { L.find(y => y.u === u).paneles = v; }); }
});
// El portal se dibujó antes de cargar este archivo: se redibuja para mostrar la tarjeta y la vista de usuarios
if (['usu', 'portal'].includes(vistaActual)) renderVista();

// Saludo del encabezado según la hora y quién entró. En el PC de Luis (localhost) o con su enlace de editor no hay sesión: es él
function saludoHdr(){
  const e = document.getElementById('hdr-saludo'); if (!e) return;
  const s = accSesion(), h = new Date().getHours(), n = s ? String(s.nombre || s.u).trim().split(/\s+/)[0] : MODO_EDICION ? 'Luis' : '';
  e.textContent = `👋 ${h >= 5 && h < 12 ? 'Buen día' : h >= 12 && h < 18 ? 'Buenas tardes' : 'Buenas noches'}${n ? ', ' + n : ''}`;
}
saludoHdr(); setInterval(saludoHdr, 60000);
