// ── 📽️ Presentación (30 dic 2026): diapositivas del Comité APS y del Control de labores, con los datos y filtros del momento ──
// Se ven en pantalla (los textos y las tablas se pueden corregir ahí mismo) y se descargan en PowerPoint con gráficos y tablas
// nativos, editables. Cada diapositiva es {els:[…], off} con medidas en pulgadas (11,81 × 7,5); prHojaHtml la dibuja y prPptx la exporta,
// las dos desde el mismo modelo. Elementos: txt (texto), caja, logo, tabla y graf ('barras' apiladas horizontales | 'columnas').
const PR_URL = 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js', PR_SRI = 'sha384-Cck14aA9cifjYolcnjebXRfWGkz5ltHMBiG4px/j8GS+xQcb7OhNQWZYyWjQ+UwQ';
// Formato de «Junta Agosto 2026 campo Riopaila diques.pptx»: fondo blanco, Tahoma, título rojo en mayúsculas con sombra, subtítulo negro en
// cursiva, logo horizontal arriba a la derecha y tablas en Calibri como las de su cronograma (azules, filas alternas, rótulos crema)
const PR_C = {tinta:'000000', gris:'44546A', rojo:'C00000', portada:'B90B09', azul:'1F4E79', medio:'2E75B6', naranja:'C55A11', sin:'A5A5A5', linea:'8EA9DB', alterna:'EDF3FA', crema:'FFF2CC'};
const PR_LAB = [PR_C.azul, PR_C.naranja, PR_C.medio], PR_W = 11.811, PR_FT = 'Tahoma', PR_LOGO = 'img/logo-riopaila-horizontal.png';
let prE = null, prLib = null;
const prCargar = () => window.PptxGenJS ? Promise.resolve(window.PptxGenJS) : (prLib = prLib || new Promise((ok, mal) => { const s = document.createElement('script'); s.src = PR_URL; s.integrity = PR_SRI; s.crossOrigin = 'anonymous';
  s.onload = () => ok(window.PptxGenJS); s.onerror = () => { prLib = null; s.remove(); mal(new Error('sin internet para armar el PowerPoint')); }; document.head.appendChild(s); }));
const prTxt = (x, y, w, h, txt, o = {}) => ({t:'txt', x, y, w, h, txt:String(txt), fs:14, c:PR_C.tinta, al:'left', va:'middle', ...o});
const prCaja = (x, y, w, h, c, o = {}) => ({t:'caja', x, y, w, h, c, ...o});
const prHa = (v, d = 1) => `${msN(v, d)} ha`;
const prFecha = f => fechaLarga(f).replace(/^(\d+) (\p{L}+) (\d{4})$/u, (_, d, m, a) => `${d} de ${m.toLowerCase()} de ${a}`);
const prS = (n, u = 'suerte') => `${msN(n)} ${u}${n === 1 ? '' : 's'}`;

// Diapositiva: tema (rojo, mayúsculas), conclusión (negra, cursiva), una línea de detalle y el logo
const prLogo = () => ({t:'logo', x:9.84, y:.36, w:1.51, h:.33});
const prHoja = (tema, tit, sub, els) => ({els:[prTxt(.41, .28, 9.2, .36, tema.toUpperCase(), {fs:18.7, b:1, c:PR_C.rojo, som:1}), prTxt(.41, .66, 9.2, .36, tit, {fs:tit.length > 66 ? 14 : 16, b:1, i:1, som:1}), prTxt(.41, 1.12, 10.99, .32, sub, {fs:12, c:PR_C.gris}), prLogo(), ...els]});
const prPortada = (tit, sub, linea, filtro) => ({portada:1, els:[prLogo(), prTxt(.8, 2.85, 10.2, .7, tit, {fs:32, b:1, c:PR_C.portada, al:'center', som:1}), prTxt(.8, 3.6, 10.2, .45, sub, {fs:18.7, b:1, i:1, al:'center', som:1}),
  prTxt(.8, 4.3, 10.2, .35, linea, {fs:14, al:'center'}), prTxt(.8, 4.68, 10.2, .35, filtro, {fs:12, c:PR_C.gris, al:'center'}), prTxt(.8, 6.75, 10.2, .35, 'Luis Acosta · Coordinador de Ingeniería', {fs:12, al:'center'})]});
// Cifras en una fila: [{n, v, s}]
const prCifras = (L, y = 1.85) => { const g = .15, w = (10.99 - g * (L.length - 1)) / L.length;
  return L.flatMap((k, i) => { const x = .41 + i * (w + g); return [prTxt(x, y, w, .32, k.n, {fs:L.length > 4 ? 12 : 14, b:1, al:'center'}), prTxt(x, y + .36, w, .55, k.v, {fs:24.8, b:1, c:PR_C.rojo, al:'center', som:1}), prTxt(x, y + .96, w, .4, k.s || '', {fs:11, al:'center'})]; }); };
// Rótulo crema, como los pies de foto del formato
const prRotulo = (x, y, w, txt) => [prCaja(x, y, w, .4, PR_C.crema), prTxt(x, y, w, .4, txt, {fs:14, b:1, al:'center'})];
// Tabla: cols [{n, w (proporción), al}], filas [[…]]; tot = la última fila es el total
const prTabla = (x, y, w, cols, filas, o = {}) => { const s = sum(cols, c => c.w); return {t:'tabla', x, y, w, cols:cols.map(c => ({...c, w:c.w * w / s})), filas:filas.map((f, i) => f.map(v => v == null || v === '' ? o.tot && i === filas.length - 1 ? '' : '—' : String(v))), rh:.34, fs:12, ...o}; };
const prGraf = (tipo, x, y, w, h, cats, series, o = {}) => ({t:'graf', tipo, x, y, w, h, cats, series, ...o});
// Listado largo: se parte en varias diapositivas
function prListado(tema, tit, sub, cols, filas, por = 13){
  const con = cols.map((_, k) => filas.some(f => f[k] != null && f[k] !== '' && f[k] !== 'Sin definir')); cols = cols.filter((_, k) => con[k]); filas = filas.map(f => f.filter((_, k) => con[k]));   // sin columnas vacías
  const n = Math.max(1, Math.ceil(filas.length / por)); return Array.from({length:n}, (_, i) => prHoja(tema, tit + (n > 1 ? ` (${i + 1} de ${n})` : ''), sub, [prTabla(.41, 1.85, 10.99, cols, filas.slice(i * por, (i + 1) * por))])); }

// ── Comité APS (usa los filtros del tablero) ──
function prAps(){
  const D = filtered(); if (!D.length) throw new Error('ningún lote cumple los filtros');
  const S = D.filter(l => l.e === 'SEMBRADA'), P = D.filter(l => l.e !== 'SEMBRADA'), ha = L => sum(L, l => l.a), tot = ha(D), se = ha(S), pe = tot - se, PA = pptoAlMes();
  const pct = (a, b) => b ? `${msN(a / b * 100, 1)} %` : '—', hoy = prFecha(DB.meta.fechaFija || hoyTexto());
  const nomH = h => HAC_LABEL[h] || msHacN(h), nomL = l => ({DESCEPADA:'Descepada', TOPOGRAFIA:'Topografía', NIVELACION:'Nivelación', SUBSUELO:'Subsuelo', RASTRA:'Rastroarada', RASTROARADA:'Rastroarada', PULIDA:'Pulida', SURCADA:'Surcada'})[l] || msHacN(l), cont = c => c && c !== '?' ? c : 'Sin definir';
  const sinF = Object.values(F).every(v => v === 'all');
  const R = [prPortada('Comité APS', 'Avance de labores, renovación y siembra', hoy, sinF ? '' : textoFiltros())];
  const dP = P.length ? Math.round(sum(P, dl) / P.length) : null;
  // Resumen
  const zona = z => { const L = D.filter(l => l.z === z), s = ha(L.filter(l => l.e === 'SEMBRADA')), a = ha(L); return [`Zona ${z}`, msN(L.length), msN(a, 1), msN(s, 1), msN(a - s, 1), pct(s, a)]; };
  R.push(prHoja('Renovación y siembra', `Van sembradas ${prHa(se)}, el ${pct(se, tot)} del área APS`, `Quedan ${prHa(pe)} por sembrar en ${prS(P.length, 'lote')}`, [
    ...prCifras([{n:'Área APS', v:prHa(tot), s:prS(D.length, 'lote')}, {n:'Sembradas', v:prHa(se), s:`${pct(se, tot)} del área APS`, c:PR_C.azul}, {n:'Pendientes', v:prHa(pe), s:prS(P.length, 'lote') + ' por sembrar', c:PR_C.rojo},
      sinF ? {n:'Frente al presupuesto', v:pct(se, PA.ha), s:`de ${msN(PA.ha, 1)} ha a ${PA.nom}`} : {n:'Caña / arroz sembrados', v:`${msN(ha(S.filter(l => l.c === 'CAÑA')))} / ${msN(ha(S.filter(l => l.c === 'ARROZ')))}`, s:'hectáreas'}, {n:'Días de lucro', v:dP == null ? '—' : msN(dP), s:'promedio de pendientes'}]),
    prTabla(.41, 3.95, 10.99, [{n:'Zona', w:2}, {n:'Lotes', w:1, al:'right'}, {n:'Área (ha)', w:1.4, al:'right'}, {n:'Sembrada (ha)', w:1.4, al:'right'}, {n:'Pendiente (ha)', w:1.4, al:'right'}, {n:'Avance', w:1.2, al:'right'}],
      [zona(1), zona(2), ['Total', msN(D.length), msN(tot, 1), msN(se, 1), msN(pe, 1), pct(se, tot)]], {tot:1, fs:14, rh:.45})]));
  // Avance por hacienda
  const H = [...new Set(D.map(l => l.h))].map(h => { const L = D.filter(l => l.h === h), s = ha(L.filter(l => l.e === 'SEMBRADA')); return {h, s, p:ha(L) - s, a:ha(L)}; }).sort((a, b) => b.a - a.a), hp = [...H].sort((a, b) => b.p - a.p)[0];
  if (H.length) R.push(prHoja('Avance por hacienda', hp.p > .05 ? H.length > 1 ? `${nomH(hp.h)} es la hacienda con más área por sembrar: ${prHa(hp.p)}` : `${nomH(hp.h)} tiene ${prHa(hp.p)} por sembrar` : H.length > 1 ? 'Todas las haciendas están sembradas' : `${nomH(hp.h)} ya está sembrada`, 'Hectáreas sembradas y pendientes por hacienda · al lado del nombre, el avance',
    [prGraf('barras', .41, 1.75, 10.99, 5.1, H.map(x => `${nomH(x.h)} · ${msN(x.s / x.a * 100)} %`), [{n:'Sembrada', v:H.map(x => x.s), c:PR_C.azul}, {n:'Pendiente', v:H.map(x => x.p), c:PR_C.rojo}])]));
  // Labores en proceso
  const Q = procesoFiltrado(), po = porcionesLabor(porLabor(Q)), qh = sum(Q, r => r.area), C = comparativoLabores(), ma = [...po].sort((a, b) => b.area - a.area)[0];
  if (Q.length) {
    const fil = C ? C.filas : po.map(p => ({lab:p.lab, a0:0, n0:0, a1:p.area, n1:p.n}));
    R.push(prHoja('Labores en proceso', `${prS(Q.length)} en proceso: ${nomL(ma.lab).toLowerCase()} es la labor con más área, ${prHa(ma.area)}`, `${prHa(qh)} en proceso${C ? ' · comparado con el informe anterior' : ''}`, [
      prGraf('columnas', .41, 1.75, 6.25, 5.1, fil.map(f => nomL(f.lab)), [...(C ? [{n:'Informe anterior', v:fil.map(f => f.a0), c:PR_C.sin}] : []), {n:'Actual', v:fil.map(f => f.a1), c:PR_C.azul}]),
      prTabla(6.9, 1.95, 4.5, [{n:'Labor', w:1.45}, ...(C ? [{n:'Antes (ha)', w:1.2, al:'right'}] : []), {n:'Actual (ha)', w:1.2, al:'right'}, {n:'Suertes', w:1.2, al:'right'}],
        [...fil.map(f => [nomL(f.lab), ...(C ? [msN(f.a0, 1)] : []), msN(f.a1, 1), msN(f.n1)]), ['Total', ...(C ? [msN(C.tot0, 1)] : []), msN(qh, 1), msN(Q.length)]], {tot:1, rh:.42, fs:13})]));
    const FA = DB.fechasAps || {}, ult = s => { const e = Object.entries(FA[s] || {}).filter(([, v]) => v).sort((a, b) => b[1].localeCompare(a[1]))[0]; return e ? `${nomL(e[0])} · ${labF(e[1])}` : ''; }, or = l => { const i = ORDEN_LAB.indexOf(l); return i < 0 ? 99 : i; }, hayF = Q.some(r => ult(r.sue));
    R.push(...prListado('Suertes en proceso', 'En qué labor va cada suerte', `${prS(Q.length)} en proceso · ${prHa(qh)}`, [{n:'Suerte', w:1.1}, {n:'Hacienda', w:1.4}, {n:'Zona', w:.6, al:'right'}, {n:'Área (ha)', w:.9, al:'right'}, {n:'Labor actual', w:1.3}, {n:'Contratista', w:1.3}, {n:'Observación', w:3.2}, ...(hayF ? [{n:'Última terminada', w:2}] : [])],
      [...Q].sort((a, b) => or(a.labor) - or(b.labor) || b.area - a.area).map(r => [r.sue, nomH(r.hac), r.z, msN(r.area, 2), nomL(r.labor), cont(r.cont), prCorta(prFrase(r.obs), 48), ...(hayF ? [ult(r.sue)] : [])])));
  }
  // Ruta de siembra y pendientes
  const U = DB.ruta.filter(r => !fueraDeFiltro(r.h, zonaDe(r.h)));
  if (U.length) R.push(...prListado('Ruta de siembra', `La ruta de siembra vigente suma ${prHa(sum(U, r => r.a))}`, prS(U.length), [{n:'Orden', w:.6, al:'right'}, {n:'Suerte', w:1.1}, {n:'Hacienda', w:1.4}, {n:'Área (ha)', w:.9, al:'right'}, {n:'Días de lucro', w:1, al:'right'}, {n:'Variedad', w:1.3}, {n:'Semillero', w:1.3}, {n:'Contratista', w:1.3}],
    U.map((r, i) => [i + 1, r.s, nomH(r.h), msN(r.a, 2), msN(r.d), r.variedad, r.semillero, cont(r.cont)])));
  if (P.length) { const O = [...P].sort((a, b) => dl(b) - dl(a)), lab = new Map(DB.proceso.map(r => [r.sue, r.labor]));
    R.push(...prListado('Lotes por sembrar', `${prS(P.length, 'lote')} por sembrar: el más atrasado lleva ${msN(dl(O[0]))} días de lucro`, 'De mayor a menor días de lucro (desde el corte hasta hoy)', [{n:'Suerte', w:1.1}, {n:'Hacienda', w:1.5}, {n:'Zona', w:.6, al:'right'}, {n:'Área (ha)', w:1, al:'right'}, {n:'Cultivo', w:1}, {n:'Días de lucro', w:1.1, al:'right'}, {n:'Labor actual', w:1.5}, {n:'En presupuesto', w:1.2}],
      O.map(l => [l.s, nomH(l.h), l.z, msN(l.a, 2), msHacN(l.c), msN(dl(l)), lab.has(l.s) ? nomL(lab.get(l.s)) : '', pp(l) === 'SI' ? 'Sí' : 'No']))); }
  return {nom:'Comité APS', arch:`presentacion-comite-aps-${labHoy()}`, pie:'Comité APS', L:R};
}
const prCorta = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
const prFrase = t => { const s = String(t || '').trim(); return s && s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s; };

// ── Control de labores (usa los filtros de zona, hacienda y búsqueda del panel) ──
function prLabores(){
  const D = labIndDatos(); if (!D.A.length) throw new Error('ninguna suerte cumple los filtros');
  const Ab = D.A.filter(o => !o.cierre), areaT = sum(Ab, o => +o.x.area || 0);
  const filtro = [labE.zona ? `Zona ${labE.zona}` : '', labE.hac ? msHacN(labE.hac) : '', labE.txt ? `«${labE.txt}»` : ''].filter(Boolean).join(' · ') || 'Todas las suertes del control', col = L => PR_LAB[LAB_LABORES.indexOf(L)] || PR_C.sin;
  const V = D.por.map(d => { const E = D.A.map(o => [o, labEstado(o, d.Lb).e]), tot = d.hecha + d.pend + d.sin, z = v => sum(E.filter(([o, e]) => labPorHacer(e) && String(o.x.zona) === v), ([o]) => +labHa(o, d.Lb) || 0);
    return {...d, tot, pct:tot ? d.hecha / tot * 100 : 0, ven:E.filter(([, e]) => e === 'vencida' || e === 'atrasada').length, pro:E.filter(([, e]) => e === 'programada' || e === 'atrasada').length, z1:z('1'), z2:z('2')}; });
  const R = [prPortada('Control de labores de campo', 'Roturación y fertilización de socas', prFecha(hoyTexto()), filtro === 'Todas las suertes del control' ? '' : filtro)], min = [...V].sort((a, b) => a.pct - b.pct)[0], may = [...V].sort((a, b) => b.pend - a.pend)[0];
  R.push(prHoja('Avance de labores', `${may.Lb.n} tiene el mayor pendiente: ${prHa(may.pend, 0)}`, `${prS(Ab.length)} en proceso · ${prHa(areaT)}. Lo realizado incluye las suertes cerradas`, [
    ...prCifras(V.map(d => ({n:`${d.Lb.n} · avance`, v:`${msN(d.pct)} %`, s:`${prHa(d.hecha, 0)} realizadas · ${prHa(d.pend, 0)} pendientes`}))),
    prTabla(.41, 3.95, 10.99, [{n:'Labor', w:1.7}, {n:'Realizada (ha)', w:1.3, al:'right'}, {n:'Pendiente (ha)', w:1.3, al:'right'}, {n:'Suertes pendientes', w:1.4, al:'right'}, {n:'Vencidas', w:1, al:'right'}, {n:'Programadas', w:1.45, al:'right'}, {n:'Pend. zona 1 (ha)', w:1.3, al:'right'}, {n:'Pend. zona 2 (ha)', w:1.3, al:'right'}],
      V.map(d => [d.Lb.n, msN(d.hecha, 1), msN(d.pend, 1), msN(d.nP), msN(d.ven), msN(d.pro), msN(d.z1, 1), msN(d.z2, 1)]), {fs:13, rh:.45}),
    prTxt(.41, 6.1, 10.99, .5, 'Vencida: ya pasó el número de días después de la cosecha en que debía hacerse la labor.', {fs:12, c:PR_C.gris})]));
  R.push(prHoja('Avance por labor', `${min.Lb.n} es la labor con menor avance: ${msN(min.pct)} %`, 'Hectáreas por labor', [prGraf('barras', .41, 1.75, 10.99, 4.6, V.map(d => `${d.Lb.n} · ${msN(d.pct)} %`), [{n:'Realizada', v:V.map(d => d.hecha), c:PR_C.azul}, {n:'Pendiente', v:V.map(d => d.pend), c:PR_C.rojo}, ...(V.some(d => d.sin > .05) ? [{n:'Sin dato', v:V.map(d => d.sin), c:PR_C.sin}] : [])])]));
  // Pendiente por hacienda
  const H = Object.entries(D.hac).map(([h, z]) => ({h, z, t:sum(Object.values(z), v => v)})).filter(x => x.t > .05).sort((a, b) => b.t - a.t), sL = (G) => LAB_LABORES.map(Lb => ({n:Lb.n, v:G.map(x => x.z[Lb.k] || 0), c:col(Lb)}));
  if (H.length) { const G = H.slice(0, 14); R.push(prHoja('Pendiente por hacienda', H.length > 1 ? `${msHacN(G[0].h)} es la hacienda con más labores pendientes` : `${msHacN(G[0].h)} suma ${prHa(G[0].t)} de labores pendientes`, `Hectáreas pendientes sumando las labores que faltan${H.length > 14 ? ` · las 14 haciendas con más área, de ${H.length}` : ''}`, [prGraf('barras', .41, 1.75, 10.99, 5.1, G.map(x => `${msHacN(x.h)} · ${msN(x.t)} ha`), sL(G))])); }
  // Listas para trabajar (las mismas de los botones «Listas para…»)
  const F0 = LAB_LABORES.find(L => L.k === 'fert'), lf = Ab.filter(LAB_LIS.rotok.pend), lr = Ab.filter(LAB_LIS.rotar.pend), dd = (a, b) => b.dd - a.dd, sig = o => LAB_LABORES.find(L => LAB_ROT.includes(L.k) && labPorHacer(labEstado(o, L).e));
  if (lf.length || lr.length) { const mini = (x, L, f, cab) => prTabla(x, 2.45, 5.4, [{n:'Suerte', w:1.1}, {n:'Hacienda', w:1.5}, {n:cab, w:1.4}, {n:'Área (ha)', w:.9, al:'right'}, {n:'Días', w:.6, al:'right'}], [...L].sort(dd).slice(0, 11).map(f), {});
    R.push(prHoja('Listas para trabajar', `Hay ${prS(lr.length)} ${lr.length === 1 ? 'lista' : 'listas'} para roturar y ${lf.length ? msN(lf.length) : 'ninguna'} para fertilizar`, `Las que llevan más días después de la cosecha${Math.max(lr.length, lf.length) > 11 ? ' (hasta 11 de cada lista)' : ''}`, [
      ...prRotulo(.41, 1.85, 5.4, `Para roturar · ${prHa(sum(lr, o => +o.x.area || 0))}`), ...prRotulo(6, 1.85, 5.4, `Para fertilizar · ${prHa(sum(lf, o => +o.x.area || 0))}`),
      ...(lr.length ? [mini(.41, lr, o => [o.x.s, msHacN(o.x.hac), labUnica(o) === 'si' ? 'Única' : (sig(o) || {}).c || '', msN(o.x.area, 2), msN(o.dd)], 'Sigue')] : []), ...(lf.length ? [mini(6, lf, o => [o.x.s, msHacN(o.x.hac), o.x.variedad, msN(labHa(o, F0), 2), msN(o.dd)], 'Variedad')] : [])])); }
  // Tardías
  if (D.crit.length) { const TT = D.tarde; R.push(prHoja('Labores tardías', `${prS(D.crit.length)} ${D.crit.length === 1 ? 'pasa' : 'pasan'} de ${LAB_TARDE} días después de la cosecha con labores pendientes`, 'Las más atrasadas y lo que les falta', [
      ...prCifras(TT.map(d => ({n:`${d.Lb.n} tardía`, v:prHa(d.t), s:`${prS(d.nt)} · ${prHa(d.a, 0)} aún a tiempo`}))),
      prTabla(.41, 3.6, 10.99, [{n:'Suerte', w:1.1}, {n:'Hacienda', w:1.5}, {n:'Zona', w:.6, al:'right'}, {n:'Área (ha)', w:.9, al:'right'}, {n:'Días después de cosecha', w:1.6, al:'right'}, {n:'Le falta', w:3.6}], D.crit.slice(0, 8).map(({o, P}) => [o.x.s, msHacN(o.x.hac), o.x.zona, msN(o.x.area, 2), msN(o.dd), P.map(L => L.n).join(', ')]))])); }
  // Contratistas
  const cs = [...LAB_CONTR, 'Otros'].map(n => ({n, v:V.map(d => d.contr[n] || 0)})).map(x => ({...x, t:sum(x.v)})).filter(x => x.t > .05).sort((a, b) => b.t - a.t), sa = sum(V, d => d.contr['Sin anotar'] || 0);
  if (cs.length) R.push(prHoja('Área por contratista', `${cs[0].n} es el contratista con más área realizada: ${prHa(cs[0].t, 0)}`, `Hectáreas realizadas, sumando las labores${sa > .5 ? ` · hay otras ${prHa(sa, 0)} sin contratista anotado` : ''}`, [prGraf('barras', .41, 1.75, 10.99, 5, cs.map(x => `${x.n} · ${msN(x.t)} ha`), V.map((d, i) => ({n:d.Lb.n, v:cs.map(x => x.v[i]), c:col(d.Lb)})))]));
  // Programación de la semana
  const w = labPgSemana(), ks = new Set(D.A.map(o => o.key)), sinF = filtro === 'Todas las suertes del control', PG = (labProg()[w] || []).filter(r => sinF || ks.has(r.key)), hr = L => sum(L, r => +r.ha || 0);
  if (PG.length) { const m = new Map(); PG.forEach(r => { const c = r.contr || 'Sin asignar', s = r.lab === 'fert' ? 'Fertilización' : 'Roturación', k = c + '|' + s; if (!m.has(k)) m.set(k, {c, s, L:[]}); m.get(k).L.push(r); });
    const G = [...m.values()].sort((a, b) => labPgOrdenContr(a.c) - labPgOrdenContr(b.c) || a.c.localeCompare(b.c) || b.s.localeCompare(a.s)), fila = (c, s, L) => { const ok = L.filter(r => r.ok); return [c, s, msN(L.length), msN(hr(L), 1), msN(hr(ok), 1), msN(hr(L) - hr(ok), 1), `${msN(hr(L) ? hr(ok) / hr(L) * 100 : 0)} %`]; };
    R.push(...prProg(`La programación de la semana suma ${prHa(hr(PG))} y va en ${msN(hr(PG) ? hr(PG.filter(r => r.ok)) / hr(PG) * 100 : 0)} %`, `Semana del ${labF(w)} al ${labF(labMas(w, 6))} · ${msN(PG.length)} labores programadas`, G.map(g => fila(g.c, g.s, g.L)), fila('Total', '', PG))); }
  return {nom:'Control de labores', arch:`presentacion-control-labores-${labHoy()}`, pie:'Control de labores de campo', L:R};
}
function prProg(tit, sub, filas, tot){
  const cols = [{n:'Contratista', w:2.2}, {n:'Labor', w:1.5}, {n:'Labores', w:.9, al:'right'}, {n:'Programada (ha)', w:1.3, al:'right'}, {n:'Realizada (ha)', w:1.3, al:'right'}, {n:'Pendiente (ha)', w:1.3, al:'right'}, {n:'Avance', w:.9, al:'right'}];
  return [prHoja('Programación semanal', tit, sub, [prTabla(.41, 1.85, 10.99, cols, [...filas.slice(0, 11), tot], {tot:1, fs:13, rh:.38})])];
}

// ── Vista en pantalla ──
const prPx = v => (v * 100).toFixed(1) + 'px', prPt = v => (v * 100 / 72).toFixed(1) + 'px';
const prPos = e => `left:${prPx(e.x)};top:${prPx(e.y)};width:${prPx(e.w)};height:${prPx(e.h)}`;
const prUmbral = (e) => { const T = e.cats.map((_, i) => sum(e.series, s => s.v[i])); return Math.max(1, Math.ceil(Math.max(...T, 1) * .05)); };   // en barras muy cortas no cabe el número
function prGrafHtml(e){
  const ley = `<div class="pr-ley">${e.series.map(s => `<span><i style="background:#${s.c}"></i>${esc(s.n)}</span>`).join('')}</div>`;
  if (e.tipo === 'barras') { const mx = Math.max(...e.cats.map((_, i) => sum(e.series, s => s.v[i])), 1), um = prUmbral(e);
    return `<div class="pr-g" style="${prPos(e)}">${ley}<div class="pr-hb">${e.cats.map((c, i) => `<div><span>${esc(c)}</span><b>${e.series.map(s => `<i style="width:${s.v[i] / mx * 100}%;background:#${s.c}">${s.v[i] >= um ? msN(s.v[i]) : ''}</i>`).join('')}</b></div>`).join('')}</div></div>`; }
  const mx = Math.max(...e.series.flatMap(s => s.v), 1);
  return `<div class="pr-g" style="${prPos(e)}">${ley}<div class="pr-co">${e.cats.map((c, i) => `<div><b>${e.series.map(s => `<i style="height:${s.v[i] / mx * 88}%;background:#${s.c}"><u>${s.v[i] >= .5 ? msN(s.v[i]) : ''}</u></i>`).join('')}</b><span>${esc(c)}</span></div>`).join('')}</div></div>`;
}
function prElHtml(e, i, j){
  const ed = `contenteditable="plaintext-only" spellcheck="false" data-pr="${i}|${j}`;
  if (e.t === 'caja') return `<div class="pr-el" style="${prPos(e)};background:#${e.c};border-radius:${prPx(e.r || 0)}"></div>`;
  if (e.t === 'logo') return `<img class="pr-el" src="${PR_LOGO}" alt="" style="${prPos(e)}">`;
  if (e.t === 'graf') return prGrafHtml(e);
  if (e.t === 'tabla') return `<table class="pr-tb${e.tot ? ' tot' : ''}" style="left:${prPx(e.x)};top:${prPx(e.y)};width:${prPx(e.w)};font-size:${prPt(e.fs)}"><thead><tr>${e.cols.map(c => `<th style="width:${prPx(c.w)};height:${prPx(e.rh)};">${esc(c.n.toUpperCase())}</th>`).join('')}</tr></thead><tbody>${e.filas.map((f, r) => `<tr>${f.map((v, k) => `<td style="height:${prPx(e.rh)};text-align:${e.cols[k].al ? 'center' : 'left'}" ${ed}|${r}|${k}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return `<div class="pr-el pr-tx${e.som ? ' som' : ''}" style="${prPos(e)};font-size:${prPt(e.fs)};color:#${e.c};font-weight:${e.b ? 700 : 400};font-style:${e.i ? 'italic' : 'normal'};text-align:${e.al}"><div ${ed}">${esc(e.txt)}</div></div>`;
}
const prNum = i => prE.L.slice(0, i + 1).filter(s => !s.off).length;
const prHojaHtml = (s, i) => `<div class="pr-h${s.off ? ' off' : ''}">${s.els.map((e, j) => prElHtml(e, i, j)).join('')}${s.portada ? '' : `<div class="pr-pied"><span>${s.off ? '' : prNum(i)}</span></div>`}</div>`;
function prDibuja(){
  const el = document.getElementById('pr-vista'), c = el.querySelector('.pr-lista'), y = c ? c.scrollTop : 0, n = prE.L.filter(s => !s.off).length;
  el.innerHTML = `<div class="pr-barra"><div><b>📽️ Presentación · ${esc(prE.nom)}</b><small>${n} diapositivas · toca un texto o una casilla para corregirlo</small></div>
      <button type="button" class="pr-b" data-pr-ver title="Verla a pantalla completa (flechas para avanzar, Esc para salir)">▶ Presentar</button><button type="button" class="pr-b" data-pr-otra title="Vuelve a armarla con los datos de ahora; se pierden las correcciones">↺ Rehacer</button>
      <button type="button" class="pr-b pr-ok" data-pr-baja title="PowerPoint con textos, tablas y gráficos editables">⬇️ Descargar PowerPoint</button><button type="button" class="pr-b" data-pr-cierra aria-label="Cerrar" title="Cerrar (Esc)">✕</button></div>
    <div class="pr-lista">${prE.L.map((s, i) => `<section class="pr-s" data-i="${i}"><div class="pr-st"><span>Diapositiva ${i + 1}</span><button type="button" data-pr-off="${i}">${s.off ? '➕ Incluir' : '🗑 Quitar'}</button></div><div class="pr-m">${prHojaHtml(s, i)}</div></section>`).join('')}</div>`;
  el.querySelector('.pr-lista').scrollTop = y; prEscala();
}
function prEscala(){
  const el = document.getElementById('pr-vista'); if (!el || !prE) return;
  const lleno = prE.ver != null; el.querySelectorAll('.pr-m').forEach(m => { const k = lleno ? Math.min(innerWidth / 1181.1, innerHeight / 750) : m.clientWidth / 1181.1; m.style.setProperty('--k', k); });
}
function prVer(i){   // pantalla completa: i = diapositiva, null = salir
  const el = document.getElementById('pr-vista'); prE.ver = i; el.classList.toggle('pr-full', i != null);
  el.querySelectorAll('.pr-s').forEach(s => s.classList.toggle('act', +s.dataset.i === i)); prEscala();
  if (i == null && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
const prPaso = d => { let i = prE.ver + d; while (prE.L[i] && prE.L[i].off) i += d; if (prE.L[i]) prVer(i); };
function prCerrar(){
  if (prE && prE.sucio && !confirm('Hiciste correcciones que no has descargado. ¿Cerrar la presentación y perderlas?')) return;
  prE = null; const e = document.getElementById('pr-vista'); if (e) e.remove(); document.body.classList.remove('pr-on');
}
function presentacion(cual){
  try { prE = {...(cual === 'lab' ? prLabores() : prAps()), cual, ver:null, sucio:false}; } catch (e) { console.error(e); toast('⚠ No se pudo armar la presentación: ' + (e.message || e), 5000); return; }
  let el = document.getElementById('pr-vista'); if (!el) { el = document.createElement('div'); el.id = 'pr-vista'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Presentación'); document.body.appendChild(el); prEventos(el); }
  document.body.classList.add('pr-on'); prDibuja(); el.querySelector('.pr-lista').scrollTop = 0; prCargar().catch(() => {});   // la librería se va trayendo mientras se revisa
}
function prEventos(el){
  el.addEventListener('click', ev => { const b = s => ev.target.closest(s); let x;
    if (prE.ver != null) { prPaso(ev.clientX < innerWidth / 3 ? -1 : 1); return; }
    if (b('[data-pr-cierra]')) prCerrar();
    else if (b('[data-pr-baja]')) prBajar(b('[data-pr-baja]'));
    else if (b('[data-pr-otra]')) { if (!prE.sucio || confirm('Se vuelve a armar con los datos de ahora y se pierden tus correcciones. ¿Seguir?')) presentacion(prE.cual); }
    else if (b('[data-pr-ver]')) { const i = prE.L.findIndex(s => !s.off); if (i < 0) return; if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); prVer(i); }
    else if ((x = b('[data-pr-off]'))) { const s = prE.L[+x.dataset.prOff]; s.off = !s.off; prDibuja(); } });
  el.addEventListener('input', ev => { const d = ev.target.dataset.pr; if (!d) return; const [i, j, r, k] = d.split('|').map(Number), e = prE.L[i].els[j], t = ev.target.innerText.replace(/\n$/, ''); if (e.t === 'tabla') e.filas[r][k] = t; else e.txt = t; prE.sucio = true; });
  el.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset.pr && ev.target.tagName === 'TD') { ev.preventDefault(); ev.target.blur(); } });
}
document.addEventListener('keydown', ev => { if (!prE) return;
  if (ev.key === 'Escape') { ev.stopImmediatePropagation(); if (prE.ver != null) prVer(null); else if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur(); else prCerrar(); return; }
  if (prE.ver == null) return; if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(ev.key)) { ev.preventDefault(); prPaso(1); } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(ev.key)) { ev.preventDefault(); prPaso(-1); } }, true);
document.addEventListener('fullscreenchange', () => { if (!prE) return; if (!document.fullscreenElement && prE.ver != null) prVer(null); else setTimeout(prEscala, 60); });
addEventListener('resize', prEscala);

// ── PowerPoint ──
async function prPptx(){
  const P = await prCargar(), X = new P(), FT = PR_FT; X.defineLayout({name:'JUNTA', width:PR_W, height:7.5}); X.layout = 'JUNTA'; X.title = `${prE.nom} · Riopaila Agrícola`; X.author = 'Ingeniería Agrícola · Riopaila Agrícola'; X.company = 'Riopaila Agrícola S.A.'; X.lang = 'es-CO'; X.theme = {headFontFace:FT, bodyFontFace:FT};
  const logo = await fetch(PR_LOGO).then(r => r.blob()).then(b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }));
  prE.L.filter(s => !s.off).forEach(s => { const h = X.addSlide();
    s.els.forEach(e => { const p = {x:e.x, y:e.y, w:e.w, h:e.h};
      if (e.t === 'caja') h.addShape(e.r ? 'roundRect' : 'rect', {...p, fill:{color:e.c}, line:{color:e.c, width:0}, ...(e.r ? {rectRadius:e.r} : {})});
      else if (e.t === 'logo') h.addImage({data:logo, ...p, altText:'Riopaila Agrícola'});
      else if (e.t === 'txt') { if (e.txt.trim()) h.addText(e.txt, {...p, fontFace:FT, fontSize:e.fs, bold:!!e.b, italic:!!e.i, color:e.c, ...(e.som ? {shadow:{type:'outer', color:'000000', opacity:.43, blur:3, offset:3, angle:45}} : {}), align:e.al, valign:e.va, margin:0, lang:'es-CO'}); }
      else if (e.t === 'tabla') { const lin = {type:'solid', pt:.5, color:PR_C.linea}, ult = e.filas.length - 1;
        const cel = (v, k, o) => ({text:v, options:{align:e.cols[k].al ? 'center' : 'left', valign:'middle', border:[lin, lin, lin, lin], ...o}});
        h.addTable([e.cols.map((c, k) => cel(c.n.toUpperCase(), k, {align:'center', bold:true, color:'FFFFFF', fill:{color:PR_C.azul}})), ...e.filas.map((f, r) => f.map((v, k) => cel(v, k, e.tot && r === ult ? {bold:true, color:'FFFFFF', fill:{color:PR_C.medio}} : {fill:{color:r % 2 ? PR_C.alterna : 'FFFFFF'}})))],
          {x:e.x, y:e.y, w:e.w, colW:e.cols.map(c => c.w), rowH:e.rh, fontFace:'Calibri', fontSize:e.fs, color:PR_C.tinta, margin:[2, 7, 2, 7]}); }
      else if (e.t === 'graf') { const bar = e.tipo === 'barras', u = prUmbral(e);
        h.addChart(X.charts.BAR, e.series.map(q => ({name:q.n, labels:e.cats, values:q.v.map(v => +(+v).toFixed(2))})), {...p, barDir:bar ? 'bar' : 'col', barGrouping:bar ? 'stacked' : 'clustered', barGapWidthPct:bar ? 45 : 60, chartColors:e.series.map(q => q.c),
          catAxisOrientation:bar ? 'maxMin' : 'minMax', catAxisLabelFontFace:FT, catAxisLabelFontSize:11, catAxisLabelColor:PR_C.tinta, catAxisLineShow:false, catGridLine:{style:'none'}, valAxisHidden:true, valAxisLineShow:false, valAxisMinVal:0, valGridLine:{style:'none'},
          showLegend:true, legendPos:'t', legendFontFace:FT, legendFontSize:11, legendColor:PR_C.tinta, showValue:true, dataLabelFontFace:FT, dataLabelFontSize:10, dataLabelColor:bar ? 'FFFFFF' : PR_C.tinta, dataLabelPosition:bar ? 'ctr' : 'outEnd', dataLabelFormatCode:`[>=999.5]0"."000;[>=${bar ? Math.min(u, 999) : .5}]0;`}); } });
    if (!s.portada) { h.slideNumber = {x:10.8, y:7.05, w:.6, h:.28, fontFace:FT, fontSize:10, color:PR_C.gris, align:'right'}; } });
  return X;
}
async function prBajar(b){
  if (!prE.L.some(s => !s.off)) { toast('⚠ Deja al menos una diapositiva'); return; }
  b.disabled = true; b.textContent = '⏳ Armando…';
  try { const X = await prPptx(); await X.writeFile({fileName:prE.arch + '.pptx'}); prE.sucio = false; toast('⬇️ Presentación descargada: ábrela en PowerPoint para editarla', 4000); }
  catch (e) { console.error(e); toast('⚠ No se pudo armar el PowerPoint: ' + (e.message || e), 5000); }
  b.disabled = false; b.textContent = '⬇️ Descargar PowerPoint';
}
q('btn-presenta').addEventListener('click', () => presentacion('aps'));
document.addEventListener('click', ev => { if (ev.target.closest('[data-lab-pres]')) presentacion('lab'); });
