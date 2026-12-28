// 💰 Costos reales por suerte (28 dic 2026): Costos de Levante, Costos de APS y costo real dentro del simulador.
// Salen de dos Excel de este PC, que el servidor local entrega y NUNCA se suben a GitHub ni se guardan en DB:
//  · Documents\LIQUIDACIONES\Reporte planilla\*.xlsx (hoja RESULTADOS): una fila por recurso de cada planilla
//  · Documents\LIQUIDACIONES\REPORTE … PROGRAMACION ….xlsm (hoja Labores): columna A = APS / LEV, columna B = código de actividad
// Solo cuentan los códigos marcados en la columna A. Lo leído se guarda resumido en IndexedDB de este navegador.
const costE = {vista:'', sim:'aps', orden:'tot', asc:false, lev:'proc', aps:'comite', vs:'semb', por:'', arroz:'', pp:'', anio:'', zona:'', txt:'', ver:new Set(), tRot:null, tFert:null};
let COSTOS = null, costEstado = '', costTrabajo = null;
const COST_FERT = c => /^(515|517|591)$/.test(c);
// APS: códigos 100 a 199 = adecuación; de 200 en adelante = preparación (Luis, 28 dic 2026)
const COST_ADE = c => +c < 200;
const costHay = () => ES_LOCAL && location.protocol.startsWith('http');

// ── Guardado en este navegador (IndexedDB) ──
function costDB(modo, fn){
  return new Promise((ok, mal) => { const a = indexedDB.open('comite-aps-costos', 1);
    a.onupgradeneeded = () => a.result.createObjectStore('arch');
    a.onerror = () => mal(a.error);
    a.onsuccess = () => { const t = a.result.transaction('arch', modo), r = fn(t.objectStore('arch')); t.oncomplete = () => { a.result.close(); ok(r && r.result); }; t.onerror = () => { a.result.close(); mal(t.error); }; }; });
}
// ── Lectura de los Excel en segundo plano (Worker), para no trabar la página ──
const COST_WORKER = `importScripts('${XLSX_URL}');
const filasDe = (buf, hoja) => { const wb = XLSX.read(buf, {type:'array', sheets:hoja, dense:true, cellHTML:false, cellFormula:false, cellText:false, cellStyles:false});
  const n = wb.SheetNames.find(x => x.trim().toLowerCase() === hoja.toLowerCase()); return n && wb.Sheets[n] ? XLSX.utils.sheet_to_json(wb.Sheets[n], {header:1, raw:true, defval:null}) : null; };
const nm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').trim().toUpperCase();
const fecha = v => { if (typeof v === 'number') return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10); const m = /^(\\d{4}-\\d{2}-\\d{2})/.exec(String(v || '')); return m ? m[1] : ''; };
onmessage = e => { try { const {tipo, buf} = e.data;
  if (tipo === 'mapa') { const F = filasDe(buf, 'Labores'); if (!F) throw new Error('El Excel de programación no tiene la hoja «Labores»');
    const M = {}; F.forEach(r => { const t = nm(r[0]), c = String(r[1] == null ? '' : r[1]).trim(); if (!/^\\d+$/.test(c)) return; const k = /^APS/.test(t) ? 'aps' : /^LEV/.test(t) ? 'lev' : ''; if (k && !M[c]) M[c] = {t:k, n:String(r[2] || '').trim()}; });
    postMessage({ok:true, r:M}); return; }
  const F = filasDe(buf, 'RESULTADOS'); if (!F) throw new Error('El reporte de planillas no tiene la hoja «RESULTADOS»');
  const H = F[0].map(nm), col = n => { const i = H.indexOf(n); if (i < 0) throw new Error('Al reporte de planillas le falta la columna «' + n + '»'); return i; };
  const C = {p:col('PLANILLA'), s:col('TERRENO'), c:col('ACTIVIDAD'), d:col('DESC. ACTIVIDAD'), r:col('DESC. RECURSO'), q:col('CANT. REALIZADA PLANILLA'), u:col('UNIDAD'), v:col('SUBTOTAL'), f:col('FECHA CONFIRMACION')};
  const G = new Map(), D = {}, P = new Set(); let hasta = '';
  for (let i = 1; i < F.length; i++) { const r = F[i]; if (r[C.p] == null) continue; P.add(r[C.p]); const f = fecha(r[C.f]); if (f > hasta) hasta = f;
    const v = +r[C.v] || 0, c = String(r[C.c]).trim(); if (!v) continue; if (!D[c]) D[c] = String(r[C.d] || '').trim();
    const t = String(r[C.s] == null ? '' : r[C.s]).trim(), m = /^(\\d{4}-\\d{3})([A-Z]?)$/i.exec(t), s = m ? m[1] : '', az = m && m[2] ? 1 : 0;
    const ha = nm(r[C.u]) === 'HA' && (c !== '591' || /^ABONO/.test(nm(r[C.r]))) ? +r[C.q] || 0 : 0;
    const k = [r[C.p], s || t, az, c].join('|'), g = G.get(k); if (g) { g[4] += v; g[5] += ha; } else G.set(k, [r[C.p], s, az, c, v, ha, f]); }
  postMessage({ok:true, r:{filas:[...G.values()], desc:D, planillas:[...P], hasta}});
} catch (x) { postMessage({ok:false, error:x.message || String(x)}); } };`;
function costLeer(tipo, buf){
  return new Promise((ok, mal) => { const u = URL.createObjectURL(new Blob([COST_WORKER], {type:'text/javascript'})), w = new Worker(u), fin = () => { w.terminate(); URL.revokeObjectURL(u); };
    w.onmessage = e => { fin(); e.data.ok ? ok(e.data.r) : mal(new Error(e.data.error)); };
    w.onerror = () => { fin(); mal(new Error('No se pudo leer el Excel (¿sin internet para cargar el lector?)')); };
    w.postMessage({tipo, buf}, [buf]); });
}
// Trae lo que cambió en la carpeta (cada archivo se lee una sola vez mientras no lo vuelvan a guardar)
function costCargar(aviso){
  if (!costHay()) return Promise.resolve(null);
  if (costTrabajo) return costTrabajo;
  const H = {cache:'no-store', headers:{'X-Comite':'1'}};
  costTrabajo = (async () => {
    await costPptoCargar();
    const r = await fetch(API_BASE + 'api/planillas?info=1', H);
    if (r.status === 404 && !/json/.test(r.headers.get('Content-Type') || '')) throw new Error('El servidor de este PC todavía es el anterior: hay que reiniciarlo para que lea los costos');
    const I = await r.json(); if (!I.ok) throw new Error(I.error || 'No se pudo leer la carpeta');
    const firma = JSON.stringify([I.archivos, I.codigos]);
    if (COSTOS && COSTOS.firma === firma) { if (aviso) toast(`ℹ️ Los costos ya están al día: planillas confirmadas hasta el ${labF(COSTOS.hasta)}`, 5000); return COSTOS; }
    const traer = async (tipo, a) => { const k = `${tipo}|${a.archivo}|${a.fecha}|2`; let d = await costDB('readonly', s => s.get(k)).catch(() => null);
      if (!d) { costEstado = `⏳ Leyendo ${a.archivo}… (unos segundos)`; costPintarEstado();
        const x = await fetch(`${API_BASE}api/planillas?${tipo === 'mapa' ? 'codigos=1' : 'archivo=' + encodeURIComponent(a.archivo)}`, H); if (!x.ok) throw new Error((await x.json().catch(() => ({}))).error || `No se pudo abrir ${a.archivo}`);
        d = await costLeer(tipo, await x.arrayBuffer()); await costDB('readwrite', s => s.put(d, k)).catch(() => {}); }
      return [k, d]; };
    if (!I.codigos) throw new Error('No encontré el Excel REPORTE DE PROGRAMACION en Documentos › LIQUIDACIONES (hoja Labores, columnas A y B)');
    const pares = await Promise.all([traer('mapa', I.codigos), ...I.archivos.map(a => traer('plan', a))]), mapa = pares[0][1];
    if (!Object.keys(mapa).length) throw new Error(`En la hoja «Labores» de ${I.codigos.archivo} no hay códigos marcados con APS o LEV en la columna A. Si los acabas de escribir, guarda el Excel`);
    // Si dos reportes traen la misma planilla vale la del archivo más nuevo (el servidor los manda del más nuevo al más viejo)
    const vistas = new Set(), regs = [], desc = {}, sin = {}; let hasta = '', sinSuerte = {aps:0, lev:0};
    pares.slice(1).forEach(([, d]) => { if (d.hasta > hasta) hasta = d.hasta; Object.assign(desc, Object.assign({}, d.desc, desc));
      d.filas.forEach(([p, s, az, c, v, ha, f]) => { if (vistas.has(p)) return; const m = mapa[c];
        if (!m) { if (s) sin[c] = (sin[c] || 0) + v; return; }
        if (!s) { sinSuerte[m.t] += v; return; } regs.push({s, az:!!az, c, v, ha, f, t:m.t}); });
      d.planillas.forEach(p => vistas.add(p)); });
    const porS = {}; regs.forEach(x => (porS[x.s] = porS[x.s] || []).push(x));
    costDB('readwrite', s => { const q = s.getAllKeys(); q.onsuccess = () => q.result.filter(k => !pares.some(p => p[0] === k)).forEach(k => s.delete(k)); }).catch(() => {});
    COSTOS = {firma, mapa, desc, regs, porS, hasta, sinSuerte, sin, archivos:I.archivos, codigos:I.codigos, anios:[...new Set(regs.map(x => x.f.slice(0, 4)))].sort().reverse()};
    if (aviso) toast(`✓ Costos actualizados: planillas confirmadas hasta el ${labF(hasta)}`, 6000);
    return COSTOS;
  })().then(x => { costEstado = ''; return x; }, e => { costEstado = '⚠ ' + (e.message === 'Failed to fetch' ? 'El servidor de este PC no responde' : e.message || e); if (aviso) toast(costEstado, 9000); return null; })
    .finally(() => { costTrabajo = null; if (vistaActual === 'simulador') renderSimulador(); });
  return costTrabajo;
}
const costNom = c => costCap((COSTOS.mapa[c] || {}).n || COSTOS.desc[c] || '');
const costCap = t => { t = String(t || '').trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
const costM = n => moneyM(Math.round(n || 0));

// ── Levante: a cada suerte del control solo se le suma lo confirmado después de su última cosecha ──
function costLevante(){
  const L = labSuertes(), porS = {};
  L.forEach(o => (porS[o.x.s] = porS[o.x.s] || []).push(o));
  let usado = 0; const out = L.map(o => {
    const ini = o.x.ultCorte, sig = porS[o.x.s].map(y => y.x.ultCorte).filter(f => f > ini).sort()[0] || '9999';
    const R = (COSTOS.porS[o.x.s] || []).filter(x => x.t === 'lev' && x.f > ini && x.f <= sig), a = +o.x.area || 0;
    const fert = sum(R.filter(x => COST_FERT(x.c)), x => x.v), tot = sum(R, x => x.v); usado += tot;
    const hecho = k => labEstado(o, LAB_LABORES.find(l => l.k === k)).e === 'hecha', nRot = ['rotur', 'rotur2'].filter(hecho).length;
    return {o, s:o.x.s, hac:msHacN(o.x.hac || ''), z:String(o.x.zona ?? ''), a, R, rot:tot - fert, fert, tot, ha:a ? tot / a : 0, dd:o.enCosecha ? -1 : o.dd, f:ini, nRot,
      faltaRot:nRot > 0 && !(tot - fert), faltaFert:hecho('fert') && !fert}; });
  return {L:out, usado, total:sum(COSTOS.regs.filter(x => x.t === 'lev'), x => x.v)};
}
// ── APS: suertes del comité (en proceso o sembradas) y otras que tengan costos con códigos de APS ──
function costAPS(todo){   // todo = sin el filtro de año
  const M = {}, add = (s, d) => { if (!s) return; const x = M[s] = M[s] || {s, hac:'', z:'', a:0, est:''}; Object.keys(d).forEach(k => { if (d[k] && !x[k]) x[k] = d[k]; }); };
  DB.proceso.forEach(r => add(r.sue, {hac:r.hac, z:String(r.z ?? ''), a:+r.area || 0, est:'proc'}));
  DB.lotes.forEach(l => add(l.s, {hac:l.h, z:String(l.z ?? ''), a:+l.a || 0, est:l.e === 'SEMBRADA' ? 'semb' : 'pend'}));
  const reg = COSTOS.regs.filter(x => x.t === 'aps' && (todo || !costE.anio || x.f.startsWith(costE.anio))), R = {}; reg.forEach(x => (R[x.s] = R[x.s] || []).push(x));
  const ms = {}; (typeof maestroSuertes === 'function' && maestroSuertes() ? msFilas() : []).forEach(x => { if (!ms[x.s]) ms[x.s] = x; });
  Object.keys(R).forEach(s => { const m = ms[s] || {}; if (!M[s]) add(s, {hac:m.hac, z:String(m.zona ?? ''), a:+m.area || 0, est:'otra'}); });
  return Object.values(M).map(x => { const r = R[x.s] || [], tot = sum(r, y => y.v), arr = sum(r.filter(y => y.az), y => y.v), ade = sum(r.filter(y => COST_ADE(y.c)), y => y.v), pre = tot - ade;
    return Object.assign(x, {hac:msHacN(x.hac), R:r, tot, arr, ade, pre, adeHa:x.a ? ade / x.a : 0, preHa:x.a ? pre / x.a : 0, ha:x.a ? tot / x.a : 0, f:r.reduce((a, y) => y.f > a ? y.f : a, '')}); });
}
const COST_EST = {proc:'🔄 En proceso', semb:'✅ Sembrada', pend:'⏳ Pendiente', otra:'Fuera del comité'};

// ── ⚖️ Real vs presupuesto 2026 (APS) ──
// Presupuesto $/ha de adecuación y de preparación por hacienda (4 primeros dígitos): hoja TARIFAS del Excel del comité, en
// _privado/ppto-aps-2026.json (solo este PC). La otra opción es el presupuesto general del simulador (DB.sim.ppto).
let COST_PPTO = null;
function costPptoCargar(){
  if (COST_PPTO) return Promise.resolve();
  return fetch('_privado/ppto-aps-2026.json', {cache:'no-store'}).then(r => r.ok ? r.json() : null).then(j => { if (j && j.sectores) COST_PPTO = j; }).catch(() => {});
}
function costPptoSim(){
  const adec = new Set(((DB.sim && DB.sim.labores) || []).filter(l => l.adec).map(l => l.ppto)), v = f => sum(((DB.sim && DB.sim.ppto) || []).filter(f), l => (+l.cant || 0) * (+l.costo || 0));
  return [v(l => adec.has(l.labor)), v(l => !adec.has(l.labor))];
}
const costPptoDe = s => costE.pp === 'sim' || !COST_PPTO ? costPptoSim() : COST_PPTO.sectores[s.slice(0, 4)] || [0, 0];
// Cada grupo se compara solo si la suerte ya tiene costo en ese grupo: un $0 no es un ahorro, es una labor sin planilla
function costVs(){
  return costAPS(true).filter(x => x.est !== 'otra' && x.a).map(x => { const R = costE.arroz === 'con' ? x.R : x.R.filter(y => !y.az), p = costPptoDe(x.s), o = {s:x.s, hac:x.hac, z:x.z, a:x.a, est:x.est, R, arr:x.arr, n:1};
    ['ade', 'pre'].forEach((k, i) => { const v = sum(R.filter(y => COST_ADE(y.c) === (k === 'ade')), y => y.v), ok = v > 0 && p[i] > 0; o[k + 'R'] = ok ? v : 0; o[k + 'P'] = ok ? p[i] * x.a : 0; o[k + 'A'] = ok ? x.a : 0; o[k + 'Sin'] = v > 0 && !p[i] ? v : 0; });
    return o; });
}
const costVsCalc = o => { o.tR = o.adeR + o.preR; o.tP = o.adeP + o.preP; o.dif = o.tP - o.tR; o.pc = o.tP ? o.tR / o.tP * 100 : 0;
  ['ade', 'pre'].forEach(k => { o[k + 'Rh'] = o[k + 'A'] ? o[k + 'R'] / o[k + 'A'] : 0; o[k + 'Ph'] = o[k + 'A'] ? o[k + 'P'] / o[k + 'A'] : 0; o[k + 'D'] = o[k + 'Ph'] - o[k + 'Rh']; }); return o; };
const costVsSuma = L => costVsCalc(L.reduce((m, x) => { ['adeR', 'adeP', 'adeA', 'adeSin', 'preR', 'preP', 'preA', 'preSin', 'a'].forEach(k => m[k] = (m[k] || 0) + x[k]); return m; }, {n:L.length}));
function costVsFilas(){
  const L = costFiltrar(costVs().filter(x => costE.vs === 'comite' || x.est === costE.vs)).filter(x => x.tR || x.adeR || x.preR || x.adeSin || x.preSin), G = {};
  const V = L.filter(x => x.adeR || x.preR).map(costVsCalc); if (costE.por !== 'hac') return {L, V};
  V.forEach(x => (G[x.s.slice(0, 4)] = G[x.s.slice(0, 4)] || []).push(x));
  return {L, V:Object.entries(G).map(([c, g]) => Object.assign(costVsSuma(g), {s:c, hac:g[0].hac, z:g[0].z, est:'', R:[]}))};
}
// Labores de preparación del presupuesto (marcadas APS) que no aparecen ni una vez en las planillas: el real queda incompleto
const costPrepFalta = () => ['209', '210', '219', '230', '240'].filter(c => COSTOS.mapa[c] && !COSTOS.regs.some(x => x.c === c));
const costDif = (d, h) => !d ? '—' : `<span class="${d >= 0 ? 'cost-ok' : 'cost-mal'}">${d >= 0 ? '▼' : '▲'} ${h ? money(Math.abs(Math.round(d))) : costM(Math.abs(d))}</span>`;
function costVistaVs(){
  const {L, V} = costVsFilas(), T = costVsSuma(L), T0 = costFiltrar(costVs()), n = e => T0.filter(x => x.est === e).length, mal = V.filter(x => x.dif < 0).length, sin = L.filter(x => x.adeSin || x.preSin);
  const kp = (t, k) => costKpi(t, T[k + 'A'] ? `${money(Math.round(T[k + 'Rh']))}<small>/ha</small>` : '—', T[k + 'A'] ? `Presupuesto <b>${money(Math.round(T[k + 'Ph']))}/ha</b> · ${costDif(T[k + 'D'], 1)}/ha · ${msN(T[k + 'A'], 1)} ha` : 'sin costos', T[k + 'D'] < 0 ? 'cost-kmal' : 'ok');
  const falta = costPrepFalta(), comp = L.filter(x => ['209', '210', '219'].every(c => x.R.some(y => y.c === c))).length;
  const hac = costE.por === 'hac', arr = sum(T0.filter(x => costE.vs === 'comite' || x.est === costE.vs), x => x.arr);
  return `<div class="sim-kpis">
      ${costKpi(T.dif >= 0 ? 'Por debajo del presupuesto' : 'Por encima del presupuesto', T.tP ? costM(Math.abs(T.dif)) : '—', T.tP ? `Real ${costM(T.tR)} de ${costM(T.tP)} · <b>${msN(T.pc)} %</b>` : 'sin costos', T.dif < 0 ? 'cost-kmal' : 'ok')}
      ${kp('🚧 Adecuación', 'ade')}
      ${kp('🌱 Preparación', 'pre')}
      ${costKpi(hac ? 'Haciendas pasadas' : 'Suertes pasadas', `${mal} de ${V.length}`, 'cuestan más que su presupuesto')}
    </div>
    ${costBarra(costChips('vs', [['semb', `✅ Sembradas (${n('semb')})`], ['proc', `🔄 En proceso (${n('proc')})`], ['comite', 'Todas']]) + costChips('por', [['', 'Por suerte'], ['hac', 'Por hacienda']]) + costChips('arroz', [['', 'Solo caña'], ['con', 'Caña + arroz']])
      + `<label class="fchip"><span>Presupuesto</span><select class="fsel" data-cost-sel="pp">${COST_PPTO ? `<option value="">2026 por hacienda</option>` : ''}<option value="sim" ${costE.pp === 'sim' || !COST_PPTO ? 'selected' : ''}>General del simulador (${money(Math.round(sum(costPptoSim(), x => x)))}/ha)</option></select></label>`)}
    ${falta.length ? `<div class="cost-aviso">⚠️ <b>Todavía no lo leas como ahorro:</b> ${falta.map(c => `${esc(costNom(c).toLowerCase())} (${c})`).join(' y ')} no ${falta.length > 1 ? 'aparecen' : 'aparece'} en ninguna planilla, y el presupuesto de preparación sí ${falta.length > 1 ? 'las' : 'la'} incluye. Además, solo <b>${comp} de ${L.length}</b> suertes tienen descepada, subsuelo y rastra en las planillas.</div>` : ''}
    ${costE.vs !== 'semb' ? '<div class="cost-aviso">🔄 Las suertes en proceso todavía no terminan: ir por debajo del presupuesto no quiere decir que haya ahorro.</div>' : ''}
    ${sin.length ? `<div class="cost-aviso">Sin presupuesto para comparar: ${sin.map(x => esc(x.s)).join(', ')}.</div>` : ''}
    <div class="sim-tw cost-tw"><table class="sim-t cost-t"><thead><tr>${costTh('s', hac ? 'Código' : 'Suerte')}${costTh('hac', 'Hacienda')}${costTh('a', 'Área', 1)}${costTh('adeRh', 'Adec. real/ha', 1)}${costTh('adePh', 'Ppto/ha', 1)}${costTh('adeD', 'Diferencia', 1)}${costTh('preRh', 'Prep. real/ha', 1)}${costTh('prePh', 'Ppto/ha', 1)}${costTh('preD', 'Diferencia', 1)}${costTh('tR', 'Real total', 1)}${costTh('dif', 'Dif. total', 1)}${costTh('pc', 'Real / ppto', 1)}</tr></thead>
    <tbody>${costOrdenar(V).map(x => { const k = 'v' + x.s, ab = !hac && costE.ver.has(k), c = g => `<td class="n cost-${g}">${x[g + 'A'] ? money(Math.round(x[g + 'Rh'])) : '—'}</td><td class="n cost-${g}">${x[g + 'A'] ? money(Math.round(x[g + 'Ph'])) : '—'}</td><td class="n cost-${g}">${x[g + 'A'] ? costDif(x[g + 'D'], 1) : '—'}</td>`;
      return `<tr class="${hac ? '' : 'cost-fila'}" ${hac ? '' : `data-cost-ver="${esc(k)}"`}><td class="b">${hac ? '' : ab ? '▾ ' : '▸ '}${esc(x.s)}</td><td>${esc(x.hac)}${hac ? ` · ${x.n} ste` : x.est === 'proc' ? ' 🔄' : ''}</td><td class="n">${msN(x.a, 2)}</td>${c('ade')}${c('pre')}<td class="n b">${costM(x.tR)}</td><td class="n b">${costDif(x.dif)}</td><td class="n"><span class="cost-pc ${x.pc > 100 ? 'mal' : ''}"><i style="width:${Math.min(100, x.pc)}%"></i></span> ${msN(x.pc)} %</td></tr>${ab ? `<tr><td colspan="12">${costDetalle(x.R, x.a)}</td></tr>` : ''}`; }).join('')}</tbody>
    <tfoot><tr><td colspan="2">Total · ${L.length} suertes</td><td class="n">${msN(T.a, 1)}</td>${['ade', 'pre'].map(g => `<td class="n">${T[g + 'A'] ? money(Math.round(T[g + 'Rh'])) : '—'}</td><td class="n">${T[g + 'A'] ? money(Math.round(T[g + 'Ph'])) : '—'}</td><td class="n">${costDif(T[g + 'D'], 1)}</td>`).join('')}<td class="n">${costM(T.tR)}</td><td class="n">${costDif(T.dif)}</td><td class="n">${T.tP ? msN(T.pc) + ' %' : '—'}</td></tr></tfoot></table></div>
    <div class="cost-nota"><span class="cost-ok">▼ verde</span> = por debajo del presupuesto · <span class="cost-mal">▲ rojo</span> = por encima.<br>Adecuación y preparación se comparan <b>solo en las suertes que ya tienen costo de ese grupo</b>; un «—» no cuenta como ahorro. ${costE.arroz === 'con' ? 'Incluye lo cargado al arroz, que el presupuesto no contempla.' : `No incluye ${costM(arr)} cargados al arroz.`} Suma las planillas de ${COSTOS.anios.join(' y ')}. ${costE.pp === 'sim' || !COST_PPTO ? 'Presupuesto: el general del simulador; en adecuación solo trae la nivelación.' : `Presupuesto: ${esc(COST_PPTO.fuente)}.`}</div>`;
}

// ── Pantallas ──
const costPintarEstado = () => { const e = q('cost-estado'); if (e) { e.innerHTML = esc(costEstado); e.hidden = !costEstado; } };
const costFiltrar = L => { const t = norm(costE.txt); return L.filter(x => (!costE.zona || x.z === costE.zona) && (!t || norm(`${x.s} ${x.hac}`).includes(t))); };
const costOrdenar = L => { const k = costE.orden, d = costE.asc ? 1 : -1; return [...L].sort((a, b) => { const x = a[k], y = b[k]; return (typeof x === 'string' ? String(x).localeCompare(String(y)) : (x || 0) - (y || 0)) * d || a.s.localeCompare(b.s); }); };
const costTh = (k, t, n) => `<th class="${n ? 'n' : ''}"><button type="button" class="cost-th" data-cost-ord="${k}">${t}${costE.orden === k ? (costE.asc ? ' ▲' : ' ▼') : ''}</button></th>`;
const costKpi = (l, v, s, c = '') => `<div class="sim-kpi ${c}"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
const costChips = (campo, O) => `<div class="cost-chips">${O.map(([v, t]) => `<button type="button" class="${costE[campo] === v ? 'on' : ''}" data-cost-set="${campo}|${v}">${t}</button>`).join('')}</div>`;
// Detalle de una suerte: por actividad y luego cada planilla confirmada
function costDetalle(R, a){
  if (!R.length) return '<div class="cost-det"><span class="meta">Sin costos en las planillas todavía.</span></div>';
  const A = {}; R.forEach(x => { const k = x.c + (x.az ? 'A' : ''), g = A[k] = A[k] || {c:x.c, az:x.az, v:0, F:{}}; g.v += x.v; g.F[x.f] = (g.F[x.f] || 0) + x.v; });
  const L = Object.values(A).sort((x, y) => y.v - x.v), filas = B => B.map(g =>
    `<tr><td>${esc(g.c)}</td><td class="lab">${esc(costNom(g.c))}${g.az ? ' <span class="cost-arroz">🌾 arroz</span>' : ''}</td><td>${Object.entries(g.F).sort().map(([f, v]) => `${labF(f)}: ${costM(v)}`).join(' · ')}</td><td class="n b">${money(Math.round(g.v))}</td><td class="n">${a ? money(Math.round(g.v / a)) : '—'}</td></tr>`).join('');
  // Las de APS van en dos grupos con su subtotal: adecuación y preparación
  const grupo = (t, B) => { const v = sum(B, g => g.v); return `<tr class="cost-gr"><td colspan="3">${t}</td><td class="n">${money(Math.round(v))}</td><td class="n">${a ? money(Math.round(v / a)) : '—'}</td></tr>${B.length ? filas(B) : '<tr><td colspan="5" class="meta">Sin costos en las planillas</td></tr>'}`; };
  const cuerpo = R[0].t === 'aps' ? grupo('🚧 Adecuación', L.filter(g => COST_ADE(g.c))) + grupo('🌱 Preparación', L.filter(g => !COST_ADE(g.c))) : filas(L);
  return `<div class="cost-det"><table class="sim-t"><thead><tr><th>Código</th><th>Actividad</th><th>Fecha de la planilla y valor</th><th class="n">Total</th><th class="n">$/ha</th></tr></thead><tbody>${cuerpo}</tbody></table></div>`;
}
function costBarra(extra){
  return `<div class="cost-bar">${extra}<label class="fchip"><span>Zona</span><select class="fsel" data-cost-sel="zona">${[['', 'Todas'], ['1', 'Zona 1'], ['2', 'Zona 2']].map(([v, t]) => `<option value="${v}" ${costE.zona === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <input id="cost-txt" type="search" placeholder="Buscar suerte o hacienda…" value="${esc(costE.txt)}"></div>`;
}
function costVistaLev(){
  const D = costLevante(), G = {proc:D.L.filter(x => !x.o.cierre), cer:D.L.filter(x => x.o.cierre), todas:D.L}, V = costFiltrar(G[costE.lev]), C = V.filter(x => x.tot > 0);
  const t = sum(V, x => x.tot), rot = sum(V, x => x.rot), fe = sum(V, x => x.fert), aC = sum(C, x => x.a), sc = V.filter(x => x.faltaRot || x.faltaFert), otros = D.total - D.usado;
  return `<div class="sim-kpis">
      ${costKpi('Costo total', costM(t), `${C.length} de ${V.length} suertes ya tienen costo`)}
      ${costKpi('Vamos por hectárea', aC ? money(Math.round(t / aC)) : '—', `sobre ${msN(aC, 1)} ha de las suertes con costo`, 'ok')}
      ${costKpi('Roturación', costM(rot), t ? `${msN(rot / t * 100)} % del total` : '—')}
      ${costKpi('Fertilización', costM(fe), t ? `${msN(fe / t * 100)} % del total · sin el fertilizante` : 'sin el fertilizante')}
    </div>
    ${costBarra(costChips('lev', [['proc', `🔄 En proceso (${G.proc.length})`], ['cer', `🔒 Cerradas (${G.cer.length})`], ['todas', `Todas (${G.todas.length})`]]))}
    ${sc.length ? `<div class="cost-aviso">⏳ <b>${sc.length} suertes</b> tienen labores marcadas como hechas en el control, pero <b>sin costo</b> en las planillas con los códigos de Levante (marcadas con ⏳). Puede que la planilla no se haya confirmado o que se cargara a otra suerte o a otro código.</div>` : ''}
    <div class="sim-tw cost-tw"><table class="sim-t cost-t"><thead><tr>${costTh('s', 'Suerte')}${costTh('hac', 'Hacienda')}${costTh('z', 'Zona')}${costTh('a', 'Área', 1)}${costTh('dd', 'Días desde cosecha', 1)}${costTh('rot', 'Roturación', 1)}${costTh('fert', 'Fertilización', 1)}${costTh('tot', 'Total', 1)}${costTh('ha', '$/ha', 1)}</tr></thead>
    <tbody>${costOrdenar(V).map(x => { const k = 'l' + x.o.key, ab = costE.ver.has(k), y = '<span title="Marcada como hecha, pero sin costo en las planillas">⏳</span>';
      return `<tr class="cost-fila" data-cost-ver="${esc(k)}"><td class="b">${ab ? '▾' : '▸'} ${esc(x.s)}</td><td>${esc(x.hac)}</td><td>${esc(x.z || '—')}</td><td class="n">${msN(x.a, 2)}</td><td class="n">${x.dd < 0 ? 'en cosecha' : msN(x.dd)}</td><td class="n">${x.rot ? costM(x.rot) : x.faltaRot ? y : '—'}</td><td class="n">${x.fert ? costM(x.fert) : x.faltaFert ? y : '—'}</td><td class="n b">${x.tot ? costM(x.tot) : '—'}</td><td class="n b">${x.tot ? money(Math.round(x.ha)) : '—'}</td></tr>${ab ? `<tr><td colspan="9">${costDetalle(x.R, x.a)}</td></tr>` : ''}`; }).join('')}</tbody>
    <tfoot><tr><td colspan="3">Total · ${V.length} suertes</td><td class="n">${msN(sum(V, x => x.a), 1)}</td><td></td><td class="n">${costM(rot)}</td><td class="n">${costM(fe)}</td><td class="n">${costM(t)}</td><td class="n">${aC ? money(Math.round(t / aC)) : '—'}</td></tr></tfoot></table></div>
    <div class="cost-nota">A cada suerte se le suma solo lo confirmado <b>después de su última cosecha</b>. Otros ${costM(otros)} con códigos de Levante son de cortes anteriores o de suertes que no están en el control.</div>`;
}
function costVistaAps(){
  const T = costAPS(), G = {comite:T.filter(x => x.est !== 'otra'), proc:T.filter(x => x.est === 'proc'), semb:T.filter(x => x.est === 'semb'), otra:T.filter(x => x.est === 'otra')}, V = costFiltrar(G[costE.aps]), C = V.filter(x => x.tot > 0);
  const t = sum(V, x => x.tot), aC = sum(C, x => x.a), arr = sum(V, x => x.arr), ade = sum(V, x => x.ade), pre = sum(V, x => x.pre), cA = V.filter(x => x.ade > 0).length, cP = V.filter(x => x.pre > 0).length, pHa = v => aC ? money(Math.round(v / aC)) : '—', pc = v => t ? `${msN(v / t * 100)} %` : '—';
  return `<div class="sim-kpis">
      ${costKpi('Costo total', costM(t), `${C.length} de ${V.length} suertes con costo${costE.anio ? ` en ${costE.anio}` : ''}${arr ? ` · ${costM(arr)} en arroz` : ''}`)}
      ${costKpi('Costo por hectárea', aC ? money(Math.round(t / aC)) : '—', `sobre ${msN(aC, 1)} ha de las suertes con costo`, 'ok')}
      ${costKpi('🚧 Adecuación', costM(ade), `<b>${pHa(ade)}/ha</b> · ${pc(ade)} del total · ${cA} suertes`)}
      ${costKpi('🌱 Preparación', costM(pre), `<b>${pHa(pre)}/ha</b> · ${pc(pre)} del total · ${cP} suertes`)}
    </div>
    ${costBarra(costChips('aps', [['comite', `Comité APS (${G.comite.length})`], ['proc', `🔄 En proceso (${G.proc.length})`], ['semb', `✅ Sembradas (${G.semb.length})`], ['otra', `Fuera del comité (${G.otra.length})`]])
      + `<label class="fchip"><span>Año</span><select class="fsel" data-cost-sel="anio"><option value="">Todo</option>${COSTOS.anios.map(a => `<option ${costE.anio === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>`)}
    <div class="sim-tw cost-tw"><table class="sim-t cost-t"><thead><tr>${costTh('s', 'Suerte')}${costTh('hac', 'Hacienda')}${costTh('z', 'Zona')}${costTh('est', 'Estado')}${costTh('a', 'Área', 1)}${costTh('f', 'Última planilla', 1)}${costTh('ade', 'Adecuación', 1)}${costTh('adeHa', 'Adec. $/ha', 1)}${costTh('pre', 'Preparación', 1)}${costTh('preHa', 'Prep. $/ha', 1)}${costTh('tot', 'Total', 1)}${costTh('ha', 'Total $/ha', 1)}</tr></thead>
    <tbody>${costOrdenar(V).map(x => { const k = 'a' + x.s, ab = costE.ver.has(k);
      return `<tr class="cost-fila" data-cost-ver="${esc(k)}"><td class="b">${ab ? '▾' : '▸'} ${esc(x.s)}</td><td>${esc(x.hac || '—')}</td><td>${esc(x.z || '—')}</td><td>${COST_EST[x.est]}${x.arr ? ' <span class="cost-arroz">🌾 arroz</span>' : ''}</td><td class="n">${x.a ? msN(x.a, 2) : '—'}</td><td class="n">${x.f ? labF(x.f) : '—'}</td>${['ade', 'pre'].map(k => `<td class="n cost-${k}">${x[k] ? costM(x[k]) : '—'}</td><td class="n cost-${k}">${x[k] && x.a ? money(Math.round(x[k + 'Ha'])) : '—'}</td>`).join('')}<td class="n b">${x.tot ? costM(x.tot) : '—'}</td><td class="n b">${x.tot && x.a ? money(Math.round(x.ha)) : '—'}</td></tr>${ab ? `<tr><td colspan="12">${costDetalle(x.R, x.a)}</td></tr>` : ''}`; }).join('')}</tbody>
    <tfoot><tr><td colspan="4">Total · ${V.length} suertes</td><td class="n">${msN(sum(V, x => x.a), 1)}</td><td></td><td class="n">${costM(ade)}</td><td class="n">${pHa(ade)}</td><td class="n">${costM(pre)}</td><td class="n">${pHa(pre)}</td><td class="n">${costM(t)}</td><td class="n">${pHa(t)}</td></tr></tfoot></table></div>
    <div class="cost-nota"><b>Adecuación</b> = códigos 100 a 199 · <b>Preparación</b> = códigos de 200 en adelante. Los promedios por hectárea usan la misma área (las suertes con costo), así que adecuación + preparación = total.<br>Suma todo lo que hay en los reportes de la carpeta (${COSTOS.anios.join(' y ')}); con <b>Año</b> ves uno solo.${COSTOS.sinSuerte.aps ? ` Otros ${costM(COSTOS.sinSuerte.aps)} con códigos de APS vienen sin suerte en el reporte.` : ''}</div>`;
}
// ── Simulador de Levante: costo real + lo que falta, estimado con el valor promedio pagado por hectárea ──
function costPromedios(){
  const y = COSTOS.anios[0], p = f => { const R = COSTOS.regs.filter(x => x.t === 'lev' && x.f.startsWith(y) && f(x.c)), h = sum(R, x => x.ha); return h ? Math.round(sum(R, x => x.v) / h) : 0; };
  return {rot:p(c => !COST_FERT(c)), fert:p(COST_FERT)};
}
function costSimLev(){
  const P = costPromedios(), tR = costE.tRot ?? P.rot, tF = costE.tFert ?? P.fert, pend = (o, k) => labPorHacer(labEstado(o, LAB_LABORES.find(l => l.k === k)).e);
  const V = costFiltrar(costLevante().L.filter(x => !x.o.cierre)).map(x => { const nR = ['rotur', 'rotur2'].filter(k => pend(x.o, k)).length, nF = pend(x.o, 'fert') ? 1 : 0;
    const llegar = ((x.faltaRot ? x.nRot * tR : 0) + (x.faltaFert ? tF : 0)) * x.a, hacer = (nR * tR + nF * tF) * x.a, pro = x.tot + llegar + hacer; return Object.assign(x, {nR, nF, llegar, hacer, pro, proHa:x.a ? pro / x.a : 0}); });
  const s = k => sum(V, x => x[k]), a = s('a'), faltan = x => [x.nR ? `${x.nR} rot.` : '', x.nF ? 'fert.' : ''].filter(Boolean).join(' + ') || '✓ nada';
  return `<div class="sim-kpis">
      ${costKpi('Costo proyectado', costM(s('pro')), `${V.length} suertes en proceso · ${msN(a, 1)} ha`)}
      ${costKpi('Real en planillas', costM(s('tot')), s('llegar') ? `+ ${costM(s('llegar'))} hecho sin costo en planillas (estimado)` : 'lo ya confirmado')}
      ${costKpi('Por hacer (estimado)', costM(s('hacer')), 'labores pendientes × valor por hectárea')}
      ${costKpi('Proyectado por hectárea', a ? money(Math.round(s('pro') / a)) : '—', 'al terminar todas las labores', 'ok')}
    </div>
    ${costBarra(`<label class="cost-tar">Roturación $/ha por pase <input type="number" min="0" step="1000" data-cost-num="tRot" value="${tR}"></label><label class="cost-tar">Fertilización $/ha <input type="number" min="0" step="1000" data-cost-num="tFert" value="${tF}"></label>${costE.tRot != null || costE.tFert != null ? '<button type="button" class="plegar-todo" data-cost-prom>↺ Usar promedios</button>' : ''}`)}
    <div class="sim-tw cost-tw"><table class="sim-t cost-t"><thead><tr>${costTh('s', 'Suerte')}${costTh('hac', 'Hacienda')}${costTh('a', 'Área', 1)}<th>Falta</th>${costTh('tot', 'Real', 1)}${costTh('llegar', 'Hecho sin costo', 1)}${costTh('hacer', 'Por hacer', 1)}${costTh('pro', 'Proyectado', 1)}${costTh('proHa', '$/ha', 1)}</tr></thead>
    <tbody>${costOrdenar(V).map(x => { const k = 'l' + x.o.key, ab = costE.ver.has(k);
      return `<tr class="cost-fila" data-cost-ver="${esc(k)}"><td class="b">${ab ? '▾' : '▸'} ${esc(x.s)}</td><td>${esc(x.hac)}</td><td class="n">${msN(x.a, 2)}</td><td>${faltan(x)}</td><td class="n">${x.tot ? costM(x.tot) : '—'}</td><td class="n">${x.llegar ? costM(x.llegar) : '—'}</td><td class="n">${x.hacer ? costM(x.hacer) : '—'}</td><td class="n b">${costM(x.pro)}</td><td class="n b">${money(Math.round(x.proHa))}</td></tr>${ab ? `<tr><td colspan="9">${costDetalle(x.R, x.a)}</td></tr>` : ''}`; }).join('')}</tbody></table></div>
    <div class="cost-nota">Los valores por hectárea son el promedio pagado en ${COSTOS.anios[0]} según las planillas; escríbelos distintos para simular. <b>Hecho sin costo</b> = labores marcadas como hechas que no salen en las planillas; se estiman con el mismo valor. No incluye el valor del fertilizante.</div>`;
}
// Costo real dentro de cada tarjeta del simulador de APS
function costSimAps(){
  const R = {}; COSTOS.regs.forEach(x => { if (x.t === 'aps') (R[x.s] = R[x.s] || []).push(x); });
  document.querySelectorAll('#sim-suertes [data-card]').forEach(c => { const s = c.dataset.card, r = R[s] || [], t = sum(r, x => x.v), p = DB.proceso.find(x => x.sue === s), a = p ? +p.area || 0 : 0;
    const m = c.querySelector('.sim-mini'); if (m) m.insertAdjacentHTML('beforeend', `<span class="cost-real">${t ? `Real ${costM(t)}` : 'Sin costo real'}</span>`);
    const k = c.querySelector('.sim-card-k'); if (k) k.insertAdjacentHTML('beforeend', `<div><span>Real planillas</span><b>${t ? costM(t) : '—'}</b></div>`);
    if (c.classList.contains('abierta')) c.insertAdjacentHTML('beforeend', `<div class="cost-sub">💵 <b>Costo real en planillas</b>${t ? ` · ${costM(t)}${a ? ` · ${money(Math.round(t / a))}/ha` : ''}` : ''}</div>${costDetalle(r, a)}`); });
}
function costExcelVs(){
  const {V} = costVsFilas(), r = n => Math.round(n || 0), A = [[costE.por === 'hac' ? 'Código' : 'Suerte', 'Hacienda', 'Área (ha)', ...['Adecuación', 'Preparación'].flatMap(t => [`${t} real $/ha`, `${t} ppto $/ha`, `${t} ppto - real $/ha`]), 'Real total $', 'Ppto total $', 'Ppto - real $', 'Real / ppto %'],
    ...costOrdenar(V).map(x => [x.s, x.hac, x.a, ...['ade', 'pre'].flatMap(k => x[k + 'A'] ? [r(x[k + 'Rh']), r(x[k + 'Ph']), r(x[k + 'D'])] : ['', '', '']), r(x.tR), r(x.tP), r(x.dif), Math.round(x.pc * 10) / 10])];
  cargarXLSX().then(X => { const wb = X.utils.book_new(), h = X.utils.aoa_to_sheet(A); h['!cols'] = A[0].map(t => ({wch:Math.max(12, t.length + 2)})); X.utils.book_append_sheet(wb, h, 'REAL VS PPTO'); X.writeFile(wb, `costos-real-vs-presupuesto-${labHoy()}.xlsx`); }).catch(e => toast('⚠ ' + (e.message || e)));
}
function costExcel(){
  if (costE.vista === 'vs') return costExcelVs();
  const lev = costE.vista === 'lev', V = costOrdenar(costFiltrar(lev ? costLevante().L.filter(x => costE.lev === 'todas' || (costE.lev === 'cer') === !!x.o.cierre) : costAPS().filter(x => costE.aps === 'comite' ? x.est !== 'otra' : x.est === costE.aps)));
  const r = n => Math.round(n || 0), A = lev ? [['Suerte', 'Hacienda', 'Zona', 'Área (ha)', 'Fecha cosecha', 'Roturación $', 'Fertilización $', 'Total $', '$/ha'], ...V.map(x => [x.s, x.hac, x.z, x.a, x.f, r(x.rot), r(x.fert), r(x.tot), r(x.ha)])]
    : [['Suerte', 'Hacienda', 'Zona', 'Estado', 'Área (ha)', 'Adecuación $', 'Adecuación $/ha', 'Preparación $', 'Preparación $/ha', 'Total $', 'Total $/ha', 'De eso arroz $'], ...V.map(x => [x.s, x.hac, x.z, COST_EST[x.est].replace(/^[^\wÀ-ÿ]+/, ''), x.a, r(x.ade), r(x.adeHa), r(x.pre), r(x.preHa), r(x.tot), r(x.ha), r(x.arr)])];
  const D = [['Suerte', 'Grupo', 'Código', 'Actividad', 'Cultivo', 'Fecha planilla', 'Valor $'], ...V.flatMap(x => x.R.map(y => [x.s, lev ? (COST_FERT(y.c) ? 'Fertilización' : 'Roturación') : COST_ADE(y.c) ? 'Adecuación' : 'Preparación', +y.c, costNom(y.c), y.az ? 'Arroz' : 'Caña', y.f, r(y.v)]))];
  cargarXLSX().then(X => { const wb = X.utils.book_new(); [[lev ? 'COSTOS LEVANTE' : 'COSTOS APS', A], ['DETALLE', D]].forEach(([n, F]) => { const h = X.utils.aoa_to_sheet(F); h['!cols'] = F[0].map((_, i) => ({wch:Math.min(40, Math.max(...F.slice(0, 200).map(f => String(f[i] ?? '').length)) + 2)})); X.utils.book_append_sheet(wb, h, n); });
    X.writeFile(wb, `costos-${lev ? 'levante' : 'aps'}-${labHoy()}.xlsx`); }).catch(e => toast('⚠ ' + (e.message || e)));
}

// ── Entrada: tres botones (simulador, costos de Levante, costos de APS). En la página publicada solo está el simulador ──
const renderSimuladorAps = renderSimulador;
renderSimulador = function(){
  const nav = q('cost-nav'), cu = q('cost-cuerpo'), si = q('sim-cuerpo');
  if (!costHay() || typeof labSuertes !== 'function') { nav.innerHTML = ''; cu.innerHTML = ''; si.hidden = false; renderSimuladorAps(); return; }
  const v = costE.vista, B = [['sim', '🧮', 'Simulador', 'Proyecta cuánto costará cada suerte en proceso, de APS o de Levante'], ['lev', '🚜', 'Costos de Levante', 'Lo que ha costado cada suerte desde su cosecha, y cómo vamos por hectárea'], ['aps', '🌱', 'Costos de APS', 'Lo imputado a cada suerte de APS, en proceso o ya sembrada'], ['vs', '⚖️', 'Real vs presupuesto', 'Cuánto va cada suerte de APS frente al presupuesto 2026 por hectárea']];
  nav.innerHTML = (v ? `<div class="cost-tabs"><button type="button" data-cost-v="">‹ Costos</button>${B.map(([k, i, t]) => `<button type="button" class="${v === k ? 'on' : ''}" data-cost-v="${k}">${i} ${t}</button>`).join('')}</div>`
      : `<div class="sim-tit cost-h">💰 Costos por suerte</div><div class="cost-hub">${B.map(([k, i, t, d]) => `<button type="button" class="cost-card c-${k}" data-cost-v="${k}"><span class="i">${i}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div>`)
    + `<div class="cost-info">${COSTOS ? `Planillas confirmadas hasta el <b>${labF(COSTOS.hasta)}</b> · códigos de ${esc(COSTOS.codigos.archivo.replace(/\.xls\w*$/i, ''))} · 🔒 solo se ven en este PC` : ''}
      <span class="cost-acc">${v && v !== 'sim' ? '<button type="button" class="plegar-todo" data-cost-excel>⬇️ Excel</button>' : ''}<button type="button" class="plegar-todo" data-cost-act title="Leer de nuevo la carpeta LIQUIDACIONES">🔄 Actualizar costos</button></span></div>
      <div class="cost-aviso" id="cost-estado" ${costEstado ? '' : 'hidden'}>${esc(costEstado)}</div>
      ${v === 'sim' ? costChips('sim', [['aps', `🌱 APS (${DB.proceso.length})`], ['lev', `🚜 Levante (${labSuertes().filter(o => !o.cierre).length})`]]) : ''}`;
  const aps = v === 'sim' && costE.sim === 'aps'; si.hidden = !aps;
  if (aps) { cu.innerHTML = ''; renderSimuladorAps(); if (COSTOS) costSimAps(); }
  else if (!v) cu.innerHTML = '';
  else if (!COSTOS) cu.innerHTML = costEstado.startsWith('⚠') ? '' : '<div class="nores">⏳ Leyendo los costos…</div>';
  else { const w = cu.querySelector('.cost-tw'), y = w && cu.dataset.v === v + costE.sim ? w.scrollTop : 0;
    redibujarConservandoCosto(() => { cu.innerHTML = v === 'lev' ? costVistaLev() : v === 'aps' ? costVistaAps() : v === 'vs' ? costVistaVs() : costSimLev(); }); cu.dataset.v = v + costE.sim; const n = cu.querySelector('.cost-tw'); if (n) n.scrollTop = y; }
};
const redibujarConservandoCosto = fn => { if (document.activeElement && document.activeElement.id === 'cost-txt') redibujarConservando('cost-txt', fn); else fn(); };
// Al entrar desde otra parte del portal se ven primero los tres botones, y se revisa si el Excel cambió
const _irACostos = irA;
irA = function(v, o){ if (v === 'simulador' && vistaActual !== 'simulador') costE.vista = ''; _irACostos(v, o); if (vistaActual === 'simulador') costCargar(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && vistaActual === 'simulador') costCargar(); });
if (vistaActual === 'simulador') { renderSimulador(); costCargar(); }

q('simulador').addEventListener('click', e => {
  const b = e.target.closest('[data-cost-v],[data-cost-set],[data-cost-ord],[data-cost-act],[data-cost-excel],[data-cost-prom],[data-cost-ver]'); if (!b) return; const d = b.dataset;
  if (d.costV !== undefined) { costE.vista = d.costV; costE.orden = d.costV === 'vs' ? 'dif' : 'tot'; costE.asc = d.costV === 'vs'; costE.txt = ''; costE.zona = ''; window.scrollTo(0, 0); }
  else if (d.costSet) { const [k, v] = d.costSet.split('|'); costE[k] = v; }
  else if (d.costOrd) { if (costE.orden === d.costOrd) costE.asc = !costE.asc; else { costE.orden = d.costOrd; costE.asc = /^(s|hac|z|est)$/.test(d.costOrd); } }
  else if (d.costAct !== undefined) { toast('⏳ Revisando la carpeta de liquidaciones…'); costCargar(true); return; }
  else if (d.costExcel !== undefined) { costExcel(); return; }
  else if (d.costProm !== undefined) { costE.tRot = costE.tFert = null; }
  else if (d.costVer) { if (e.target.closest('.cost-det')) return; costE.ver.has(d.costVer) ? costE.ver.delete(d.costVer) : costE.ver.add(d.costVer); }
  renderSimulador();
});
q('simulador').addEventListener('change', e => { const d = e.target.dataset;
  if (d.costSel) { costE[d.costSel] = e.target.value; renderSimulador(); }
  else if (d.costNum) { costE[d.costNum] = e.target.value === '' ? null : Math.max(0, +e.target.value || 0); renderSimulador(); } });
q('simulador').addEventListener('input', e => { if (e.target.id === 'cost-txt') { costE.txt = e.target.value; renderSimulador(); } });
