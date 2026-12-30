// ── 🧪 Evaluaciones de calibración de los equipos de fertilización granulada (30 dic 2026) ──
// Versión digital del Excel «NUEVO FORMATO DE ABONO MARZO 2024»: se llena en pantalla o se carga el Excel (una hoja por evaluación).
// DB.labores.eval = {id: {id, f, s, hac, num, area, ds, vr, enc ('2x1'|'4x1'|'pl'), dosis, form, vel, rpm, trac, impl, vast, pot,
//   rot, acq, cal ('si'|'no'), sur (surcos por pasada), m:[[n1,n2,n3,n4]…] (kg), t:[seg…], lon, dsu, sap, contr, obs}}
// Fórmulas del formato: descarga por surco = total ÷ surcos por pasada; desviación = salida·factor ÷ descarga por surco − 1 (N°2 y N°3 van
// juntas); cumple si la desviación promedio de TODOS los surcos es menor al 12 %; kg/ha = total ÷ (longitud × distancia × surcos ÷ 10.000).
const EV_ENC = {'2x1':{n:'2x1', sur:3, k:[1, 1, 1]}, '4x1':{n:'4x1', sur:2.5, k:[1, 1, 2]}, pl:{n:'Plantilla', sur:2, k:[2, 1, 2]}};
const EV_MAX = 12, EV_SAL = ['N° 1', 'N° 2 + N° 3', 'N° 4'];
let evE = {txt:'', hac:'', enc:'', res:'', ed:null, sucio:false};
const evNum = v => { if (typeof v === 'number') return isFinite(v) ? v : null; const m = /^\s*(-?\d+(?:[.,]\d+)?)/.exec(String(v ?? '')); return m ? +m[1].replace(',', '.') : null; };
const evT = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const evPct = v => v == null || !isFinite(v) ? '—' : `${v > 0 ? '+' : ''}${msN(v, 1)} %`;
const evTodas = () => Object.values((labDatos() || {}).eval || {}).filter(x => x && x.id);
const evNom = e => e.s || (e.num ? `Suerte ${e.num}` : 'Sin suerte');
const evEl = () => { let e = document.getElementById('lab-ev'); if (!e) { e = document.createElement('div'); e.id = 'lab-ev'; document.body.appendChild(e); evEventos(e); } return e; };
const evNueva = () => ({id:'ev' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), f:labHoy(), enc:'2x1', sur:3, sap:3, ds:1.65, dsu:1.65, m:[[null, null, null, null], [null, null, null, null], [null, null, null, null]], t:[30, 30, 30]});

function evCalc(e){
  const E = EV_ENC[e.enc] || EV_ENC['2x1'], sur = +e.sur || E.sur, ha = (+e.lon || 0) * (+e.dsu || 0) * (+e.sap || 0) / 1e4;
  const una = m => { const v = m.map(x => +x || 0), tot = v[0] + v[1] + v[2] + v[3]; if (!tot) return null; const ps = tot / sur;
    return {v, tot, ps, dv:[v[0] * E.k[0], (v[1] + v[2]) * E.k[1], v[3] * E.k[2]].map(x => x * 100 / ps - 100), kg:ha ? tot / ha : null}; };
  const M = (e.m || []).map(una), H = M.filter(Boolean);   // el promedio usa solo los ensayos hechos (2, 3…): no hay que cambiar el divisor
  const pr = H.length ? una([0, 1, 2, 3].map(i => sum(H, x => x.v[i]) / H.length)) : null, dosis = +e.dosis || 0;
  const max = pr ? Math.max(...pr.dv.map(Math.abs)) : null;
  return {M, n:H.length, pr, ha, max, cumple:pr ? max < EV_MAX : null, dif:pr && pr.kg && dosis ? pr.kg / dosis * 100 - 100 : null};
}
const evChip = C => C.cumple == null ? '<span class="ev-ch">Sin datos</span>' : C.cumple ? '<span class="ev-ch si">✓ Cumple</span>' : '<span class="ev-ch no">✕ No cumple</span>';
const evDv = v => v == null ? '—' : `<b class="${Math.abs(v) < EV_MAX ? 'ev-ok' : 'ev-mal'}">${evPct(v)}</b>`;

// Código de la suerte en el maestro a partir de la hacienda y el número («valparaiso» + 350 → 3104-350)
function evCodigo(hac, num){
  const n = evT(num), h = norm(evT(hac)); if (!n || typeof msFilas !== 'function') return null;
  if (/^\d{4}-\d{3}/.test(n)) return labMaestroDe(n);
  const L = msFilas().filter(x => norm(x.hac) === h && String(x.s).split('-')[1] === n.padStart(3, '0'));
  return L.find(x => x.emp === 'RIOP') || L[0] || null;
}

// ── Lista ──
const evOrden = (a, b) => (b.f || '').localeCompare(a.f || '') || msHacN(a.hac).localeCompare(msHacN(b.hac)) || evNom(a).localeCompare(evNom(b));
function evFiltradas(){
  const t = norm(evE.txt);
  return evTodas().filter(e => (!evE.hac || norm(e.hac) === norm(evE.hac)) && (!evE.enc || e.enc === evE.enc) && (!t || norm([e.s, e.num, e.hac, e.vr, e.contr, e.form, e.trac].join(' ')).includes(t)))
    .map(e => ({e, C:evCalc(e)})).filter(x => !evE.res || (evE.res === 'si') === x.C.cumple && x.C.cumple != null).sort((a, b) => evOrden(a.e, b.e));
}
function labEvaluaciones(){
  const el = evEl(); if (evE.ed) return evFicha();
  const T = evTodas(), F = evFiltradas(), ed = MODO_EDICION, op = (v, t, s) => `<option value="${esc(v)}" ${v === s ? 'selected' : ''}>${esc(t)}</option>`;
  const si = F.filter(x => x.C.cumple).length, no = F.filter(x => x.C.cumple === false).length, D = F.filter(x => x.C.dif != null), foco = document.activeElement && document.activeElement.id === 'ev-txt';
  const cuerpo = el.querySelector('.ms-cuerpo'), y = cuerpo ? cuerpo.scrollTop : 0;
  el.innerHTML = `<div class="ms-fondo" data-ev-cerrar><div class="ms-ficha ev-modal" role="dialog" aria-label="Evaluaciones de calibración de abono">
    <div class="ms-fh"><div><b>🧪 Evaluaciones · calibración de equipos de abono</b><small>Fertilización granulada · cumple si la desviación promedio de cada surco es menor al ${EV_MAX} %</small></div><button type="button" class="ms-x" data-ev-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      <div class="ev-bar">${ed ? `<button type="button" class="mbtn" data-ev-nueva>➕ Nueva evaluación</button><label class="mbtn mbtn-ghost" title="El Excel «Nuevo formato de abono»: cada hoja es una evaluación">📥 Cargar Excel<input type="file" id="ev-arch" accept=".xlsx,.xlsm,.xls" hidden></label>` : ''}
        ${F.length ? '<button type="button" class="mbtn mbtn-ghost" data-ev-excel title="Resumen y una hoja por evaluación, con el mismo formato">⬇️ Excel</button><button type="button" class="mbtn mbtn-ghost" data-ev-impr="*">🖨️ Imprimir</button>' : ''}</div>
      ${T.length ? `<div class="ev-bar"><input type="search" id="ev-txt" placeholder="🔎 Suerte, hacienda, contratista…" value="${esc(evE.txt)}">
        <select data-ev-f="hac">${op('', 'Hacienda', evE.hac)}${[...new Set(T.map(e => msHacN(e.hac)).filter(Boolean))].sort().map(h => op(h, h, evE.hac)).join('')}</select>
        <select data-ev-f="enc">${op('', 'Encalle', evE.enc)}${Object.keys(EV_ENC).map(k => op(k, EV_ENC[k].n, evE.enc)).join('')}</select>
        <select data-ev-f="res">${op('', 'Resultado', evE.res)}${op('si', '✓ Cumplen', evE.res)}${op('no', '✕ No cumplen', evE.res)}</select>
        ${evE.txt || evE.hac || evE.enc || evE.res ? '<button type="button" class="mbtn mbtn-ghost" data-ev-limpia>🧹 Borrar filtros</button>' : ''}</div>
      <div class="ab-res ev-res"><div class="ab-k"><small>Evaluaciones</small><b>${F.length}</b></div><div class="ab-k ab-ok"><small>Cumplen</small><b>${si}</b></div><div class="ab-k ${no ? 'ab-falta' : ''}"><small>No cumplen</small><b>${no}</b></div>
        <div class="ab-k"><small>Descarga real vs dosis</small><b>${D.length ? evPct(sum(D, x => x.C.dif) / D.length) : '—'}</b><span>${D.length ? `promedio de ${D.length} con dosis anotada` : 'sin dosis anotada'}</span></div></div>
      <div class="sim-tw"><table class="sim-t ev-t"><thead><tr><th>Fecha</th><th>Suerte</th><th>Hacienda</th><th>Encalle</th><th class="n">Ensayos</th>${EV_SAL.map(s => `<th class="n" title="Desviación promedio de la salida ${s}">Desv. ${s}</th>`).join('')}<th class="n">Dosis<br>(kg/ha)</th><th class="n">Descarga<br>real (kg/ha)</th><th class="n">Diferencia</th><th>Resultado</th><th></th></tr></thead><tbody>
        ${F.map(({e, C}) => `<tr><td>${e.f ? labF(e.f) : '<span class="meta">sin fecha</span>'}</td><td class="b"><a href="#" data-ev-abrir="${esc(e.id)}">${esc(evNom(e))}</a></td><td>${esc(msHacN(e.hac)) || '—'}</td><td>${esc((EV_ENC[e.enc] || {}).n || '')}</td><td class="n">${C.n}</td>${[0, 1, 2].map(i => `<td class="n">${evDv(C.pr && C.pr.dv[i])}</td>`).join('')}<td class="n">${e.dosis ? msN(e.dosis, 0) : '—'}</td><td class="n b">${C.pr && C.pr.kg ? msN(C.pr.kg, 0) : '—'}</td><td class="n">${evPct(C.dif)}</td><td>${evChip(C)}</td>
          <td class="ev-acc"><button type="button" class="mbtn mbtn-ghost" data-ev-abrir="${esc(e.id)}">${ed ? '✏️ Abrir' : '👁 Ver'}</button>${ed ? `<button type="button" class="mbtn mbtn-ghost" data-ev-borrar="${esc(e.id)}" title="Borrar esta evaluación" aria-label="Borrar">🗑</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="13" class="nores">Ninguna evaluación con esos filtros.</td></tr>'}</tbody></table></div>`
      : `<div class="li-vacio">Todavía no hay evaluaciones.${ed ? ' Toca <b>➕ Nueva evaluación</b> o carga el Excel del formato.' : ''}</div>`}
    </div></div></div>`;
  el.querySelector('.ms-cuerpo').scrollTop = y;
  if (foco) { const i = el.querySelector('#ev-txt'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
}

// ── Formato (nueva, editar o ver) ──
function evFicha(){
  const el = evEl(), e = evE.ed, ed = MODO_EDICION, v = x => x == null ? '' : esc(typeof x === 'number' ? String(x).replace('.', ',') : x);
  const inp = (k, t, o = {}) => `<label class="${o.c || ''}">${t}<input type="${o.t || 'text'}" ${o.n ? 'inputmode="decimal"' : ''} data-ev-k="${k}" ${o.n ? 'data-n' : ''} value="${v(e[k])}" ${o.l ? `list="${o.l}"` : ''} placeholder="${esc(o.p || '')}" autocomplete="off"></label>`;
  const sn = (k, t) => `<div class="ev-sn"><span>${t}</span><div class="lab-seg">${[['si', 'Sí'], ['no', 'No']].map(([x, n]) => `<button type="button" class="${e[k] === x ? 'on' : ''}" aria-pressed="${e[k] === x}" data-ev-sn="${k}|${x}">${n}</button>`).join('')}</div></div>`;
  const cuerpo = el.querySelector('.ev-form'), y = cuerpo ? cuerpo.closest('.ms-cuerpo').scrollTop : 0;
  const cod = [...new Map(labSuertes().map(o => [o.x.s, msHacN(o.x.hac)]))].sort();
  el.innerHTML = `<div class="ms-fondo" data-ev-cerrar><div class="ms-ficha ev-modal" role="dialog" aria-label="Evaluación de calibración">
    <div class="ms-fh"><div><b>🧪 Evaluación de calibración · fertilización granulada</b><small id="ev-tit"></small></div><button type="button" class="ms-x" data-ev-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo"><div class="ev-bar ev-fijo"><button type="button" class="mbtn mbtn-ghost" data-ev-volver>← Todas</button>${ed ? '<button type="button" class="mbtn" data-ev-guardar>💾 Guardar</button>' : ''}<button type="button" class="mbtn mbtn-ghost" data-ev-impr="1">🖨️ Imprimir</button><span id="ev-chip"></span></div>
    <fieldset class="ev-form" ${ed ? '' : 'disabled'}>
      <datalist id="ev-dl">${cod.map(([s, h]) => `<option value="${esc(s)}">${esc(h)}</option>`).join('')}</datalist><datalist id="ev-dc">${LAB_CONTR.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <h4>Suerte</h4><div class="ev-g">${inp('f', 'Fecha', {t:'date'})}${inp('s', 'Suerte', {l:'ev-dl', p:'3104-350'})}${inp('hac', 'Hacienda')}${inp('area', 'Área (ha)', {n:1})}${inp('vr', 'Variedad')}${inp('ds', 'Distancia de siembra (m)', {n:1})}${inp('dosis', 'Dosis (kg/ha)', {n:1})}${inp('form', 'Fórmula aplicada', {p:'Urea + KCl'})}${inp('contr', 'Contratista', {l:'ev-dc'})}</div>
      <h4>Operación</h4><div class="ev-g">${inp('vel', 'Velocidad del tractor (km/h)', {n:1})}${inp('rpm', 'RPM de trabajo', {n:1})}${inp('trac', 'Referencia del tractor')}${inp('pot', 'Potencia del tractor (HP)', {n:1})}${inp('impl', 'Tipo de implemento')}${inp('vast', 'Número de vástagos', {n:1})}${sn('rot', 'Roturación')}${sn('acq', 'Tapada de acequias')}</div>
      <p class="ev-nota" id="ev-prev"></p>
      <h4>Calibración</h4><div class="ev-g"><div class="ev-sn"><span>Encalle</span><div class="lab-seg">${Object.keys(EV_ENC).map(k => `<button type="button" class="${e.enc === k ? 'on' : ''}" aria-pressed="${e.enc === k}" data-ev-enc="${k}">${EV_ENC[k].n}</button>`).join('')}</div></div>${inp('sur', 'Surcos por pasada', {n:1})}${sn('cal', '¿Fertilización hizo la calibración?')}</div>
      <div class="ev-g">${inp('lon', 'Longitud del surco (m)', {n:1})}${inp('dsu', 'Distancia entre surcos (m)', {n:1})}${inp('sap', 'Surcos aplicados', {n:1})}<div class="ev-sn"><span>Área de aplicación</span><b id="ev-ha"></b></div></div>
      <div class="sim-tw"><table class="sim-t ev-m"><thead><tr><th>Ensayo</th><th class="n">N° 1 (kg)</th><th class="n">N° 2 (kg)</th><th class="n">N° 3 (kg)</th><th class="n">N° 4 (kg)</th><th class="n">Tiempo (s)</th><th class="n">Total (kg)</th><th class="n">Por surco (kg)</th>${EV_SAL.map(s => `<th class="n">Desv. ${s}</th>`).join('')}<th class="n">kg/ha</th><th></th></tr></thead>
        <tbody>${e.m.map((m, i) => `<tr><td class="b">${i + 1}</td>${[0, 1, 2, 3].map(j => `<td class="n"><input inputmode="decimal" data-ev-m="${i}|${j}" value="${v(m[j])}" aria-label="Ensayo ${i + 1}, salida ${j + 1}"></td>`).join('')}<td class="n"><input inputmode="decimal" data-ev-t="${i}" value="${v((e.t || [])[i])}" aria-label="Ensayo ${i + 1}, tiempo"></td>${'<td class="n"></td>'.repeat(6)}<td>${ed && e.m.length > 1 ? `<button type="button" class="ev-x" data-ev-quita="${i}" title="Quitar este ensayo" aria-label="Quitar ensayo ${i + 1}">✕</button>` : ''}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td>Promedio</td>${'<td class="n"></td>'.repeat(4)}<td></td>${'<td class="n"></td>'.repeat(6)}<td></td></tr></tfoot></table></div>
      ${ed && e.m.length < 10 ? '<button type="button" class="mbtn mbtn-ghost" data-ev-mas>➕ Otro ensayo</button>' : ''}
      <div id="ev-res" class="ab-res"></div>
      <label class="ev-obs">Observaciones<textarea data-ev-k="obs" rows="2">${esc(e.obs || '')}</textarea></label>
    </fieldset></div></div></div>`;
  el.querySelector('.ms-cuerpo').scrollTop = y; evPinta();
}
// Refresca solo los resultados (sin perder el cursor mientras se escribe)
function evPinta(){
  const el = evEl(), e = evE.ed, C = evCalc(e), q1 = s => el.querySelector(s);
  q1('#ev-tit').textContent = [evNom(e), msHacN(e.hac), e.f ? labF(e.f) : 'sin fecha'].filter(Boolean).join(' · ') + (evE.sucio ? ' · sin guardar' : '');
  q1('#ev-chip').innerHTML = evChip(C); q1('#ev-ha').textContent = C.ha ? msN(C.ha, 4) + ' ha' : '—';
  const falta = [e.rot === 'no' ? 'la suerte no está roturada' : '', e.acq === 'no' ? 'las acequias no están tapadas' : ''].filter(Boolean), p = q1('#ev-prev');
  p.textContent = falta.length ? `⚠ Antes de abonar: ${falta.join(' y ')}.` : 'Antes de abonar, la suerte debe estar roturada y con las acequias tapadas.'; p.classList.toggle('mal', !!falta.length);
  const cel = (tr, i0, x) => { const c = tr.cells, h = x ? [msN(x.tot, 2), msN(x.ps, 2), ...x.dv.map(evDv), x.kg ? msN(x.kg, 0) : '—'] : Array(6).fill('—'); h.forEach((t, i) => { c[i0 + i].innerHTML = t; }); };
  [...el.querySelectorAll('.ev-m tbody tr')].forEach((tr, i) => cel(tr, 6, C.M[i]));
  const tf = q1('.ev-m tfoot tr'); [0, 1, 2, 3].forEach(j => { tf.cells[1 + j].textContent = C.pr ? msN(C.pr.v[j], 2) : '—'; }); cel(tf, 6, C.pr);
  q1('#ev-res').innerHTML = !C.pr ? '' : `<div class="ab-k ${C.cumple ? 'ab-ok' : 'ab-falta'}"><small>Desviación por surco</small><b>${C.cumple ? '✓ Cumple' : '✕ No cumple'}</b><span>la mayor es ${msN(C.max, 1)} % · debe ser menor al ${EV_MAX} %</span></div>
    <div class="ab-k"><small>Descarga real</small><b>${C.pr.kg ? msN(C.pr.kg, 0) + ' kg/ha' : '—'}</b><span>${C.pr.kg ? `promedio de ${C.n} ensayo${C.n === 1 ? '' : 's'}` : 'falta longitud, distancia o surcos aplicados'}</span></div>
    <div class="ab-k"><small>Frente a la dosis</small><b>${evPct(C.dif)}</b><span>${e.dosis ? `dosis ${msN(e.dosis, 0)} kg/ha` : 'falta la dosis'}</span></div>`;
}
const evSalir = () => !evE.sucio || confirm('Esta evaluación tiene cambios sin guardar. ¿Salir sin guardarlos?');
function evAbrir(e){ evE.ed = clone(e); evE.ed.m = (evE.ed.m || []).length ? evE.ed.m : [[null, null, null, null]]; evE.ed.t = evE.ed.t || []; evE.sucio = false; evFicha(); }
function evCerrar(){ if (evE.ed && !evSalir()) return; evE.ed = null; evE.sucio = false; const e = document.getElementById('lab-ev'); if (e) e.innerHTML = ''; }
const evLimpia = e => { const r = {}; Object.keys(e).forEach(k => { if (e[k] !== '' && e[k] != null) r[k] = e[k]; }); return r; };
const evPoner = L => modCambio(() => { DB.labores = DB.labores || {}; const E = DB.labores.eval = DB.labores.eval || {}; L.forEach(e => { E[e.id] = evLimpia(e); }); });
function evGuardar(){
  const e = evE.ed; if (!e.s && !e.hac) { toast('⚠ Escribe la suerte o la hacienda'); return; }
  if (!evCalc(e).n) { toast('⚠ Escribe al menos un ensayo (kg de cada salida)'); return; }
  evPoner([e]); evE.ed = null; evE.sucio = false; labEvaluaciones(); toast('✓ Evaluación guardada · falta 🚀 Publicar');
}

// ── Cargar el Excel: una hoja por evaluación. El formato 2x1 empieza una fila más arriba que los otros: se ubica por «Hacienda» ──
function evLeerHoja(ws, nombre){
  const c = (col, f) => { const x = ws[col + f]; return x == null || x.t === 'e' ? null : x.v; };
  const h = [3, 4, 5, 6].find(f => norm(evT(c('C', f))) === 'HACIENDA'); if (!h) return null;
  const o = h - 4, C = (col, f) => c(col, f + o), n = (col, f) => evNum(C(col, f)), x = (col, f) => norm(evT(C(col, f))) === 'X', sn = (a, b, f) => x(a, f) ? 'si' : x(b, f) ? 'no' : '';
  const e = {id:'', f:'', hac:evT(C('D', 4)), num:evT(C('F', 4)), area:n('H', 4), ds:n('K', 4), vr:evT(C('D', 5)), dosis:n('I', 5), form:evT(C('K', 5)), vel:n('D', 7), rpm:n('G', 7), trac:evT(C('K', 7)),
    impl:evT(C('D', 8)), vast:n('G', 8), pot:n('J', 8), rot:sn('D', 'E', 9), acq:sn('J', 'K', 9), cal:sn('H', 'J', 13), sur:n('E', 12), lon:n('E', 42), dsu:n('E', 43), sap:n('E', 44), m:[], t:[]};
  const en = evT(C('F', 5)).toLowerCase().replace(/\s/g, '').replace('×', 'x');
  e.enc = en === '2x1' || en === '4x1' ? en : /^plant/.test(en) ? 'pl' : e.sur === 3 ? '2x1' : e.sur === 2 ? 'pl' : '4x1'; e.sur = e.sur || EV_ENC[e.enc].sur;
  // Dato escrito en la casilla vecina: la referencia del tractor en «Velocidad», y la dosis en «Fórmula»
  if (e.vel == null && evT(C('D', 7)) && !e.trac) e.trac = evT(C('D', 7));
  if (/^\d+([.,]\d+)?$/.test(e.form)) { if (e.dosis == null) e.dosis = evNum(e.form); e.form = ''; }
  const fila = f => ['E', 'F', 'G', 'H'].map(k => n(k, f)), hay = m => m.some(v => v);
  [15, 18, 21].forEach(f => { const m = fila(f); if (hay(m)) { e.m.push(m); e.t.push(n('K', f)); } });
  for (let f = 34; f <= 40; f++) { const m = fila(f); if (hay(m)) { e.m.push(m); e.t.push(n('K', f)); } }
  // Datos que agrega el portal al descargar (el formato original no los trae)
  for (let f = 42; f <= 45; f++) { const k = {FECHA:'f', CONTRATISTA:'contr', OBSERVACIONES:'obs'}[norm(evT(C('H', f)))]; if (k) e[k] = evT(C('I', f)); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.f)) e.f = '';
  if (!e.m.length || (!e.hac && !e.num)) return null;
  const M = evCodigo(e.hac, e.num); if (M) { e.s = M.s; e.hac = M.hac; }
  e.hoja = nombre; return e;
}
// Misma evaluación = misma suerte, encalle y pesadas (el Excel trae hojas repetidas): se deja una y se completan los datos que falten
const evLlave = e => JSON.stringify([norm(e.s || e.hac + e.num), e.enc, e.m.map(m => m.map(v => +v || 0)), +e.lon || 0, e.f || '']);
function evCargar(file){
  cargarXLSX().then(X => file.arrayBuffer().then(b => {
    const wb = X.read(b, {type:'array'}), L = wb.SheetNames.map(n => evLeerHoja(wb.Sheets[n], n)).filter(Boolean);
    if (!L.length) { toast('⚠ Ese Excel no tiene hojas con el formato de evaluación de abono', 5000); return; }
    const sinF = e => evLlave(Object.assign({}, e, {f:''})), ya = new Map(evTodas().map(e => [sinF(e), clone(e)])), cam = new Map(); let nue = 0, rep = 0;
    L.forEach((e, i) => { delete e.hoja; const k = sinF(e), a = ya.get(k);
      if (a) { rep++; let c = false; Object.keys(e).forEach(p => { if (p !== 'id' && (a[p] == null || a[p] === '') && e[p] != null && e[p] !== '') { a[p] = e[p]; c = true; } }); if (c) cam.set(a.id, a); }
      else { e.id = 'ev' + Date.now().toString(36) + i.toString(36) + Math.random().toString(36).slice(2, 5); ya.set(k, e); cam.set(e.id, e); nue++; } });
    if (cam.size) evPoner([...cam.values()]);
    labEvaluaciones(); toast(`✓ ${nue} evaluaciones nuevas${rep ? ` · ${rep} hojas repetidas (no se duplicaron)` : ''}${cam.size ? ' · falta 🚀 Publicar' : ''}`, 6000);
  })).catch(e => toast('⚠ No se pudo leer el Excel: ' + (e.message || e), 5000));
}

// ── Excel: resumen y una hoja por evaluación con el mismo formato (y sus fórmulas); se puede volver a cargar ──
function evHojaX(X, e){
  const C = evCalc(e), E = EV_ENC[e.enc], ws = {}, p = (a, v, f) => { if (v == null || v === '') { if (!f) return; v = 0; } ws[a] = f ? {t:'n', v:isFinite(v) ? v : 0, f} : {t:typeof v === 'number' ? 'n' : 's', v}; };
  const X1 = (k, a, b) => { p(a, e[k] === 'si' ? 'X' : 'Si'); p(b, e[k] === 'no' ? 'X' : 'No'); };
  p('C2', 'Evaluación Calibración Equipos Fertilización Granulada'); p('C3', 'Riopaila Agrícola S.A.');
  p('C4', 'Hacienda'); p('D4', msHacN(e.hac)); p('E4', 'Suerte'); p('F4', e.s || e.num); p('G4', 'Área'); p('H4', e.area); p('I4', 'Distancia Siembra'); p('K4', e.ds);
  p('C5', 'Variedad'); p('D5', e.vr); p('E5', 'Encalle'); p('F5', E.n); p('G5', 'Dosis (Kg/Ha)'); p('I5', e.dosis); p('J5', 'Formula Aplicada'); p('K5', e.form); p('C6', 'Operación');
  p('C7', 'Velocidad del Tractor'); p('D7', e.vel); p('E7', 'RPM del Trabajo'); p('G7', e.rpm); p('H7', 'Referencia Tractor'); p('K7', e.trac);
  p('C8', 'Tipo de Implemento'); p('D8', e.impl); p('E8', 'Número Vástagos'); p('G8', e.vast); p('H8', 'Potencia Tractor'); p('J8', e.pot);
  p('C9', 'Roturación'); X1('rot', 'D9', 'E9'); p('F9', 'Tapada Acequias'); X1('acq', 'J9', 'K9');
  p('C10', 'Cumplimiento: Previo a la Aplicación de Abono la Suerte Debe Estar Roturada y Tapada las Acequias'); p('C11', 'Calibración');
  p('C12', 'No. De Surcos por Pasada Según Encalle'); p('E12', +e.sur || E.sur); p('C13', 'Se Realizó Calibración por Parte del Área de Fertilización'); X1('cal', 'H13', 'J13'); p('C14', 'Muestreo');
  const fk = i => E.k[i] === 2 ? '*2' : '', Q = [15, 18, 21], cab = (f, i) => { p('D' + f, 'Ensayo ' + i); ['N°. 1 (Kg)', 'N°. 2 (Kg)', 'N°. 3 (Kg)', 'N°. 4 (Kg)', 'Descarga Total (Kg)', 'Descarga por Surco (Kg)', 'Tiempo Descarga (Seg)'].forEach((t, j) => p('EFGHIJK'[j] + f, t)); };
  const dv = (f, r, x) => { p('E' + f, x.dv[0], `((E${r}*100${fk(0)})/J${r})-100`); p('F' + f, x.dv[1], `(((F${r}+G${r})*100)/J${r})-100`); p('H' + f, x.dv[2], `((H${r}*100${fk(2)})/J${r})-100`); };
  const hechos = C.M.map((x, i) => x && {x, m:e.m[i], t:(e.t || [])[i]}).filter(Boolean);
  Q.forEach((r, i) => { cab(r - 1, i + 1); p('D' + (r + 1), 'Desviación'); const h = hechos[i]; if (!h) return; ['E', 'F', 'G', 'H'].forEach((k, j) => p(k + r, h.m[j])); p('I' + r, h.x.tot, `SUM(E${r}:H${r})`); p('J' + r, h.x.ps, `I${r}/E12`); p('K' + r, h.t); dv(r + 1, r, h.x); });
  const filas = hechos.map((h, i) => i < 3 ? Q[i] : 31 + i), nH = hechos.length;   // del 4.º ensayo en adelante van en «Medición 4…10», como en el formato
  p('C24', 'Promedio de descargas del surco'); p('C25', 'Desviación por surco'); p('C27', 'Cumple'); p('H27', C.cumple ? 'X' : 'Si'); p('J27', C.cumple === false ? 'X' : 'No'); p('C28', `Cumplimiento : La Desviación por Surco Debe ser Menor al ${EV_MAX}%`);
  if (nH) { ['E', 'F', 'G', 'H'].forEach((k, j) => p(k + 24, C.pr.v[j], `(${filas.map(f => k + f).join('+')})/${nH}`)); p('I24', C.pr.tot, 'SUM(E24:H24)'); p('J24', C.pr.ps, 'I24/E12'); dv(25, 24, C.pr); }
  p('C29', 'Cantidad de Abono en Kg/Ha'); p('D30', 'Descarga'); ['N°. 1 (Kg)', 'N°. 2 (Kg)', 'N°. 3 (Kg)', 'N°. 4 (Kg)', 'Sumatoria (Kg)', 'Descarga (Kg/Ha)'].forEach((t, j) => p('EFGHIJ'[j] + 30, t));
  for (let i = 0; i < 10; i++) { const r = 31 + i, h = hechos[i]; p('D' + r, 'Medición ' + (i + 1)); if (!h) continue; ['E', 'F', 'G', 'H'].forEach((k, j) => i < 3 ? p(k + r, h.x.v[j], k + Q[i]) : p(k + r, h.m[j])); p('I' + r, h.x.tot, `SUM(E${r}:H${r})`); if (h.x.kg) p('J' + r, h.x.kg, `I${r}/E$46`); if (i > 2) p('K' + r, h.t); }
  if (C.pr && C.pr.kg) { p('D41', 'Promedio (Kg/Ha)'); p('J41', C.pr.kg, `AVERAGE(J31:J${30 + nH})`); }
  p('D42', 'Longitud Surco (m)'); p('E42', e.lon); p('D43', 'Distancia entre Surcos (m)'); p('E43', e.dsu); p('D44', 'Surcos Aplicados'); p('E44', e.sap); p('D46', 'Área de Aplicación (Ha)'); p('E46', C.ha, '(E42*E43*E44)/10000');
  p('H42', 'Fecha'); p('I42', e.f); p('H43', 'Contratista'); p('I43', e.contr); p('H44', 'Observaciones'); p('I44', e.obs);
  Object.keys(ws).forEach(a => { if (ws[a].f) ws[a].z = a === 'E46' ? '0.0000' : '0.00'; });
  ws['!ref'] = 'B2:K47'; ws['!cols'] = [2, 2, 28, 24, 14, 16, 14, 18, 20, 22, 24].map(w => ({wch:w})); return ws;
}
function evExcel(){
  cargarXLSX().then(X => { const F = evFiltradas(), wb = X.utils.book_new(), us = new Set(['resumen']), r = v => v == null || !isFinite(v) ? '' : +v.toFixed(2), sn = v => v === 'si' ? 'Sí' : v === 'no' ? 'No' : '';
    const filas = [['Fecha', 'Suerte', 'Hacienda', 'Encalle', 'Variedad', 'Área (ha)', 'Contratista', 'Fórmula aplicada', 'Ensayos', ...EV_SAL.map(s => `Desviación ${s} (%)`), 'Resultado', 'Dosis (kg/ha)', 'Descarga real (kg/ha)', 'Diferencia (%)', 'Roturación', 'Acequias tapadas', 'Observaciones'],
      ...F.map(({e, C}) => [e.f || '', evNom(e), msHacN(e.hac), EV_ENC[e.enc].n, e.vr || '', e.area ?? '', e.contr || '', e.form || '', C.n, ...[0, 1, 2].map(i => C.pr ? r(C.pr.dv[i]) : ''), C.cumple == null ? '' : C.cumple ? 'Cumple' : 'No cumple', e.dosis ?? '', C.pr ? r(C.pr.kg) : '', r(C.dif), sn(e.rot), sn(e.acq), e.obs || ''])];
    const ws = X.utils.aoa_to_sheet(filas); ws['!cols'] = [11, 11, 16, 10, 13, 9, 16, 22, 9, 16, 22, 16, 12, 13, 20, 14, 11, 16, 30].map(w => ({wch:w})); ws['!autofilter'] = {ref:`A1:S${filas.length}`}; X.utils.book_append_sheet(wb, ws, 'Resumen');
    F.forEach(({e}) => { const b = `${evNom(e)} ${msHacN(e.hac)} ${EV_ENC[e.enc].n}`.replace(/[:\\/?*\[\]']/g, ' ').replace(/\s+/g, ' ').trim(); let n = b.slice(0, 31).trim(), i = 2; while (us.has(n.toLowerCase())) { const f = ' ' + i++; n = b.slice(0, 31 - f.length).trim() + f; } us.add(n.toLowerCase()); X.utils.book_append_sheet(wb, evHojaX(X, e), n); });
    X.writeFile(wb, `evaluaciones-abono-${labHoy()}.xlsx`); toast('⬇️ Excel con el resumen y una hoja por evaluación');
  }).catch(e => toast('⚠ No se pudo armar el Excel: ' + (e.message || e), 5000));
}
function evImprimir(L){
  const w = window.open('', '_blank'); if (!w) { toast('⚠ El navegador bloqueó la ventana de impresión'); return; }
  const d = (t, v) => `<div><small>${t}</small>${v == null || v === '' ? '—' : esc(typeof v === 'number' ? msN(v, Number.isInteger(v) ? 0 : 2) : v)}</div>`, sn = v => v === 'si' ? 'Sí' : v === 'no' ? 'No' : '';
  const una = e => { const C = evCalc(e), fila = (t, x, s) => `<tr><td>${t}</td>${x.v.map(v => `<td>${msN(v, 2)}</td>`).join('')}<td>${s ?? ''}</td><td>${msN(x.tot, 2)}</td><td>${msN(x.ps, 2)}</td>${x.dv.map(v => `<td>${evPct(v)}</td>`).join('')}<td>${x.kg ? msN(x.kg, 0) : '—'}</td></tr>`;
    return `<section><h1>Evaluación de calibración · equipos de fertilización granulada</h1><p>Riopaila Agrícola S.A. · ${e.f ? labF(e.f) : 'Sin fecha'}</p>
      <h2>Suerte</h2><div class="g">${d('Suerte', evNom(e))}${d('Hacienda', msHacN(e.hac))}${d('Área (ha)', e.area)}${d('Variedad', e.vr)}${d('Distancia de siembra (m)', e.ds)}${d('Encalle', EV_ENC[e.enc].n)}${d('Dosis (kg/ha)', e.dosis)}${d('Fórmula aplicada', e.form)}${d('Contratista', e.contr)}</div>
      <h2>Operación</h2><div class="g">${d('Velocidad (km/h)', e.vel)}${d('RPM', e.rpm)}${d('Tractor', e.trac)}${d('Potencia (HP)', e.pot)}${d('Implemento', e.impl)}${d('Vástagos', e.vast)}${d('Roturación', sn(e.rot))}${d('Acequias tapadas', sn(e.acq))}${d('Calibró fertilización', sn(e.cal))}</div>
      <h2>Calibración · ${msN(+e.sur || 0, 1)} surcos por pasada</h2><table><thead><tr><th>Ensayo</th><th>N° 1</th><th>N° 2</th><th>N° 3</th><th>N° 4</th><th>Seg</th><th>Total kg</th><th>Por surco</th>${EV_SAL.map(s => `<th>Desv. ${s}</th>`).join('')}<th>kg/ha</th></tr></thead><tbody>${C.M.map((x, i) => x ? fila(i + 1, x, (e.t || [])[i]) : '').join('')}${C.pr ? fila('<b>Promedio</b>', C.pr) : ''}</tbody></table>
      <div class="g">${d('Longitud del surco (m)', e.lon)}${d('Distancia entre surcos (m)', e.dsu)}${d('Surcos aplicados', e.sap)}${d('Área de aplicación (ha)', C.ha ? msN(C.ha, 4) : '')}${d('Diferencia con la dosis', evPct(C.dif))}</div>
      <p class="r ${C.cumple ? 'si' : 'no'}">${C.cumple == null ? 'Sin datos' : C.cumple ? '✓ CUMPLE' : '✕ NO CUMPLE'} <span>la desviación por surco debe ser menor al ${EV_MAX} %</span></p>${e.obs ? `<p><b>Observaciones:</b> ${esc(e.obs)}</p>` : ''}</section>`; };
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Evaluaciones de calibración de abono</title><style>body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f172a;margin:24px;font-size:12px}h1{font-size:18px;margin:0}h2{font-size:13px;margin:14px 0 6px;border-bottom:2px solid #0f766e}p{margin:4px 0}
    .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px 14px}.g small{display:block;color:#64748b}table{width:100%;border-collapse:collapse;margin-bottom:10px}th,td{border:1px solid #cbd5e1;padding:4px 5px;text-align:right}th{background:#f1f5f9}td:first-child,th:first-child{text-align:left}
    .r{font-size:16px;font-weight:800;margin-top:14px}.r span{font-size:12px;font-weight:400;color:#475569}.si{color:#15803d}.no{color:#b91c1c}section{break-after:page}section:last-of-type{break-after:auto}@media print{body{margin:8mm}}</style></head><body>${L.map(una).join('')}<script>setTimeout(() => print(), 300)<\/script></body></html>`);
  w.document.close();
}

function evEventos(el){
  el.addEventListener('click', ev => {
    const t = ev.target, b = s => t.closest(s); let x;
    if (t.matches('.ms-fondo') || b('.ms-x')) { evCerrar(); return; }
    if (b('[data-ev-volver]')) { if (evSalir()) { evE.ed = null; evE.sucio = false; labEvaluaciones(); } return; }
    if ((x = b('[data-ev-abrir]'))) { ev.preventDefault(); const e = evTodas().find(y => y.id === x.dataset.evAbrir); if (e) evAbrir(e); return; }
    if (b('[data-ev-excel]')) { evExcel(); return; }
    if ((x = b('[data-ev-impr]'))) { evImprimir(evE.ed ? [evE.ed] : evFiltradas().map(y => y.e)); return; }
    if (b('[data-ev-limpia]')) { Object.assign(evE, {txt:'', hac:'', enc:'', res:''}); labEvaluaciones(); return; }
    if (!MODO_EDICION) return;
    if (b('[data-ev-nueva]')) { evAbrir(evNueva()); return; }
    if ((x = b('[data-ev-borrar]'))) { const e = evTodas().find(y => y.id === x.dataset.evBorrar); if (e && confirm(`¿Borrar la evaluación de ${evNom(e)} ${msHacN(e.hac)}${e.f ? ' del ' + labF(e.f) : ''}?`)) { modCambio(() => { delete DB.labores.eval[e.id]; }); labEvaluaciones(); } return; }
    if (b('[data-ev-guardar]')) { evGuardar(); return; }
    const e = evE.ed; if (!e) return;
    if ((x = b('[data-ev-sn]'))) { const [k, v] = x.dataset.evSn.split('|'); e[k] = e[k] === v ? '' : v; }
    else if ((x = b('[data-ev-enc]'))) { e.enc = x.dataset.evEnc; e.sur = e.sap = EV_ENC[e.enc].sur; }
    else if (b('[data-ev-mas]')) { e.m.push([null, null, null, null]); e.t[e.m.length - 1] = 30; }
    else if ((x = b('[data-ev-quita]'))) { const i = +x.dataset.evQuita; if (e.m[i].some(v => v) && !confirm(`¿Quitar el ensayo ${i + 1}?`)) return; e.m.splice(i, 1); e.t.splice(i, 1); }
    else return;
    evE.sucio = true; evFicha();
  });
  el.addEventListener('input', ev => {
    const t = ev.target; if (t.id === 'ev-txt') { evE.txt = t.value; labEvaluaciones(); return; }
    const e = evE.ed; if (!e || !MODO_EDICION) return; const D = t.dataset;
    if (D.evM) { const [i, j] = D.evM.split('|'); e.m[i][j] = evNum(t.value); }
    else if (D.evT) e.t[+D.evT] = evNum(t.value);
    else if (D.evK) { e[D.evK] = t.hasAttribute('data-n') ? evNum(t.value) : D.evK === 's' ? t.value.trim() : t.value;
      if (D.evK === 's') { const M = /^\d{4}-\d{3}/.test(e.s) && labMaestroDe(e.s);   // con la suerte se llenan hacienda, área y variedad del maestro
        if (M) { const o = labSuertes().find(y => y.x.s === e.s), P = {hac:msHacN(M.hac), area:(o && +o.x.area) || M.area, vr:(o && o.x.variedad) || M.variedad || M.v}; Object.keys(P).forEach(k => { if (!P[k]) return; e[k] = P[k]; const i = el.querySelector(`[data-ev-k="${k}"]`); if (i) i.value = String(P[k]).replace(k === 'area' ? '.' : '\0', ','); }); } } }
    else return;
    evE.sucio = true; evPinta();
  });
  el.addEventListener('change', ev => { const t = ev.target; if (t.dataset.evF) { evE[t.dataset.evF] = t.value; labEvaluaciones(); } else if (t.id === 'ev-arch' && t.files[0]) { const f = t.files[0]; t.value = ''; evCargar(f); } });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && el.innerHTML) evCerrar(); });
}
