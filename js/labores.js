// Control de labores de levante (#labores, vista 'lab', se abre desde el dashboard del Comité APS).
// Base actual (16 nov 2026): hoja «Hoja1 (2)» del libro «Maestro Suertes y labores pendientes 2026 ….xlsx»
// (Documents\OPERACIONES CAMPO - LEVANTE): una fila por suerte pendiente de levante, sacada del maestro, con
// SUERTE, ZONA, Zona Agroecologica, USO, FECHA DE SIEMBRA, FECHA DE ULTIMO CORTE, Dias, NUMERO DE CORTE, VARIEDAD,
// AREA NETA HA y a la derecha 1ra (roturación), 2da (roturación) y abono (fertilización) con s = la tiene (hecha),
// n = no la tiene (pendiente), vacía = el Excel no lo dice; «parcial (ha)» opcional. La fecha de referencia es la
// más reciente entre siembra y último corte (las plantillas cuentan desde la siembra). Se marca con sn:1 en cada fila.
// En la ficha de cada suerte (📝) se responde: ¿tiene roturación? ¿única? (subsolador / triple) o 1ra y 2da con
// contratista e implemento; ¿tiene fertilización? ¿con quién? ¿qué producto o mezcla? Lo que se responde en la
// ficha manda sobre el Excel. Se guarda en DB.labores.reg[clave][labor] junto a p (programada) y r (hecha):
//   rotur: {tiene, unica, impl, contr}, rotur2: {tiene, impl, contr}, fert: {tiene, contr, prod, dosis}, nota: {obs}
// Formato anterior (sigue funcionando): el reporte de labores pendientes de Operaciones Campo · Levante (labores_pendientes_AAAA-MM-DD.xlsx, hoja BD,
// en Documents\OPERACIONES CAMPO - LEVANTE): una fila por suerte cosechada (o por corte parcial) con el área pendiente
// de 1ra labor (roturación), 2da labor y fertilización: columnas H, K y N: área > 0 = pendiente; 0 o vacía = hecha.
// Se cruza con el maestro de suertes (hacienda, variedad, número de corte) y se suman las suertes que el maestro da
// por cosechadas en los últimos N días y que el reporte aún no trae. Despaje y reencalle son alertas por días
// después del corte (no vienen en el reporte; si ya se roturó, se dan por hechas).
// Datos: DB.levante {archivo, fecha (del reporte), filas:[{s, z, za, a, f (corte), r1, r2, fe, tipo, i1, c1, i2, c2, cf}]}
//        DB.labores {params:{dias, despaje:[d0,d1], …}, reg:{'suerte|corte': {labor:{p, r}}}}  (p = programada, r = hecha)
// Las fechas de corte del reporte se calculan con la columna Días (desde la fecha del reporte), porque la columna
// Fecha Inicio viene mezclada: texto dd/mm/aaaa y fechas que Excel volteó (día por mes).

const LAB_LABORES = [
  // Despaje y reencalle (alertas por días después del corte) se quitaron el 16 nov 2026 a pedido de Luis
  // Colores: primeros puestos de la paleta categórica validada (azul, naranja, aguamarina) para que se distingan en los gráficos
  {k:'rotur',     n:'1ra roturación', c:'1ra rot.', ico:'🚜', tipo:'prog',   col:'#2a78d6', bd:'r1'},
  {k:'rotur2',    n:'2da roturación', c:'2da rot.', ico:'🚜', tipo:'prog',   col:'#eb6834', bd:'r2'},
  {k:'fert',      n:'Fertilización',  c:'Fertiliz.', ico:'🌱', tipo:'prog',   col:'#1baf7a', bd:'fe'},
];
// Contratistas de levante (16 nov 2026); «Otro» deja escribir uno que falte
// «Propio» = labor hecha con maquinaria y personal propios (24 nov 2026)
const LAB_CONTR = ['Bienes y Maquinaria', 'Riocas', 'Camaro', 'Galvil', 'Agromorales', 'Propio'];
// Ventanas por defecto (días después del corte); el editor las cambia en «Parámetros»
const LAB_DEF = {dias:60, despaje:[0, 10], reencalle:[5, 15], rotur:[15, 30], rotur2:[30, 50], fert:[25, 45]};
const LAB_EST = {
  hecha:      {n:'Realizada',  col:'#15803d', bg:'#dcfce7'},
  programada: {n:'Programada', col:'#1d4ed8', bg:'#dbeafe'},
  atrasada:   {n:'Atrasada',   col:'#c2410c', bg:'#ffedd5'},
  pendiente:  {n:'Pendiente',  col:'#b91c1c', bg:'#fee2e2'},
  vencida:    {n:'Pendiente',  col:'#b91c1c', bg:'#fee2e2'},   // se muestra como «Pendiente» (pedido de Luis); el globo dice hace cuánto venció
  proxima:    {n:'Pendiente',  col:'#b91c1c', bg:'#fee2e2'},   // aún no empieza su ventana; se muestra como «Pendiente» (pedido de Luis)
  sindato:    {n:'Sin dato',   col:'#6b7280', bg:'#f3f4f6'},
  noaplica:   {n:'No aplica',  col:'#94a3b8', bg:'#f8fafc'},
};
const labE = {cos:'', lis:[], edad:'', desp:'', ferti:'', zona:'', hac:'', txt:'', labor:'', estado:'', orden:'corte', progFecha:'', fuente:'', ficha:null, sucio:false};
const LAB_IMPL = ['Convencional', 'Subesca', 'Triple'];   // implementos de roturación (1ra, 2da y programación; «Otro…» para escribir)
const LAB_IMPL_UNICA = ['Subesca', 'Triple'];              // la roturación única es con subesca o triple
// Área realizada de una labor: total = área del maestro; parcial = la escrita en la ficha, o la «parcial (ha)» del Excel
const labHaReal = (o, x) => x && x.at === 'parcial' ? (+x.ha || +o.x.par || +o.x.area || 0) : (+o.x.area || 0);
// Reparto del área realizada entre contratistas: x.rep = [{c, ha}] (varios contratistas en la misma suerte y labor).
// x.contr queda con el primero y at/ha con la suma, para que el resto del panel siga funcionando igual
const labRep = x => (x && Array.isArray(x.rep) ? x.rep : []).filter(p => p && (p.c || +p.ha));
const labContrTxt = x => { const R = labRep(x); return R.length ? R.map(p => `${p.c || 'Sin contratista'}${+p.ha ? ' ' + msN(+p.ha, 2) + ' ha' : ''}${p.i || p.pr ? ' con ' + (p.i || p.pr) : ''}${p.f ? ` (${labF(p.f)})` : ''}`).join(' + ') : (x && x.contr) || ''; };

function labDatos(){
  if (DB.labores === undefined && typeof SEED !== 'undefined' && SEED.labores) DB.labores = clone(SEED.labores);
  return DB.labores || {params:{}, reg:{}};
}
function labReporte(){
  if (DB.levante === undefined && typeof SEED !== 'undefined' && SEED.levante) DB.levante = clone(SEED.levante);
  return DB.levante || null;
}
const labPar = () => Object.assign({}, LAB_DEF, labDatos().params || {});
const labISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Fecha corta para el control de labores: «16 nov», sin año; el año solo aparece si no es el actual («16 dic 25»)
const labF = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return '—'; return `${+m[3]} ${frMes[+m[2] - 1]}${+m[1] === new Date().getFullYear() ? '' : ' ' + m[1].slice(2)}`; };
const labHoy = () => labISO(new Date());
const labDias = (a, b) => Math.round((Date.parse(b + 'T00:00:00') - Date.parse(a + 'T00:00:00')) / 864e5);
const labMenos = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() - n); return labISO(d); };
const labLunes = iso => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return labISO(d); };

// ── 🌾 Caña ingresada: Excel diario de báscula (Documents\OPERACIONES CAMPO - LEVANTE\Caña ingresada, hoja SUERTES) ──
// Se guarda solo lo agronómico: suerte, inicio y fin de cosecha, estado (T terminada / I en cosecha), área, corte,
// hacienda y número de zona. Fin = columna «FECHA TERMINA» (BB); si viene con un año menor (p. ej. 2025, error del
// archivo) se le pone el año del inicio. DB.labores.cana = {archivo, mod, filas:[{s, f, ini, est, a, nc, hac, z}]}
const labCana = () => ((labDatos().cana || {}).filas || []);
const labCanaTit = c => `Caña ingresada (báscula): ${c.est === 'I' ? 'en cosecha' : 'cosecha terminada'} · inicio ${labF(c.ini)} · ${c.est === 'I' ? 'termina aprox.' : 'terminó'} ${labF(c.f)}`;
function labCanaLeer(X, buf, archivo){
  const wb = X.read(buf, {type:'array'});
  for (const n of wb.SheetNames) {
    const F = X.utils.sheet_to_json(wb.Sheets[n], {header:1, raw:true, defval:''});
    const iH = F.slice(0, 20).findIndex(r => r.some(c => /^FECHA TERMINA/.test(norm(c))) && r.some(c => /UBICACION TECNICA/.test(norm(c))));
    if (iH < 0) continue;
    const H = F[iH].map(c => norm(c)), col = re => H.findIndex(h => re.test(h));
    const C = {s:col(/UBICACION TECNICA/), t:col(/^T$/), a:col(/^AREA$/), nc:col(/^CTE$/), hac:col(/^HACIENDA$/), z:col(/^ZONA$/), ini:col(/^FECHA INICIO/), fin:col(/^FECHA TERMINA/)};
    const num = v => v === '' || v == null || isNaN(+String(v).replace(',', '.')) ? undefined : +String(v).replace(',', '.');
    const filas = [];
    F.slice(iH + 1).forEach(r => { const s = frCodSuerte(r[C.s]); if (!s) return;
      const ini = labFechaXL(r[C.ini]); let f = labFechaXL(r[C.fin]) || ini; if (!f) return;
      if (ini && f < ini) { const y = +ini.slice(0, 4); f = `${y}${f.slice(4)}`; if (f < ini) f = `${y + 1}${f.slice(4)}`; if (labDias(ini, f) > 60) f = ini; }   // año mal en el archivo (2025 → 2026); si termina antes de empezar (aún en cosecha), queda la de inicio
      const zm = /Z\s*(\d+)/i.exec(String(r[C.z] || '')), o = {s, f, ini:ini || undefined, est:String(r[C.t] || '').trim().toUpperCase() === 'I' ? 'I' : 'T',
        a:num(r[C.a]), nc:num(r[C.nc]), hac:String(r[C.hac] || '').trim() || undefined, z:zm ? +zm[1] : undefined};
      Object.keys(o).forEach(k => o[k] === undefined && delete o[k]);
      const j = filas.findIndex(x => x.s === s); if (j >= 0) { if (filas[j].f < f) filas[j] = o; } else filas.push(o); });
    if (!filas.length) throw new Error(`La hoja ${n} no trae suertes`);
    return {archivo, hoja:n, filas};
  }
  throw new Error('No encontré la hoja de caña ingresada (con «Ubicación Tecnica» y «FECHA TERMINA»)');
}
function labCanaAplicar(R, auto){
  const antes = new Set(labSuertes().map(o => o.x.s));
  modCambio(() => { const D = DB.labores = DB.labores || {params:{}, reg:{}}; D.cana = R; });
  const nuevas = labSuertes().filter(o => o.fuente === 'cana' && !antes.has(o.x.s)).length, act = labSuertes().filter(o => o.cana && o.fuente !== 'cana' && o.fk).length;
  toast(`🌾 Caña ingresada (${R.archivo}): ${R.filas.length} suertes · ${nuevas} nuevas en proceso${act ? ` · ${act} con la fecha de cosecha actualizada` : ''} · recuerda 🚀 Publicar`, auto ? 6000 : 8000);
}
let labCanaTrayendo = false;
function labCanaDesdeServidor(auto){
  if (labCanaTrayendo) return; const H = {cache:'no-store', headers:{'X-Comite':'1'}}, C0 = labDatos().cana || {};
  const traer = () => { labCanaTrayendo = true;
    return fetch(API_BASE + 'api/cana', H).then(r => { if (!r.ok) return r.json().then(j => { throw new Error(j.error || 'No se pudo traer'); });
      const nom = decodeURIComponent(r.headers.get('X-Archivo') || 'caña.xlsx'), fh = (r.headers.get('X-Fecha') || '').slice(0, 19);
      return Promise.all([cargarXLSX(), r.arrayBuffer()]).then(([X, buf]) => labCanaAplicar(Object.assign(labCanaLeer(X, buf, nom), {mod:fh}), auto)); })
      .finally(() => { labCanaTrayendo = false; }); };
  if (!auto) return traer().catch(e => toast('⚠ Caña ingresada: ' + (e.message === 'Failed to fetch' ? 'el servidor de este PC no responde' : e.message || e)));
  fetch(API_BASE + 'api/cana?info=1', H).then(r => r.ok ? r.json() : null).then(info => {
    if (!info || !info.ok) return;
    if (C0.archivo === info.archivo && C0.mod && C0.mod >= String(info.fecha).slice(0, 19)) return;
    return traer();
  }).catch(e => { if (ES_LOCAL) toast('⚠ No se pudo actualizar la caña ingresada: ' + (e.message || e) + ' · toca 🔄', 8000); });
}

// Suertes del control: las del reporte (cada corte) + las cosechadas según el maestro que el reporte no trae
// conQuitadas: también las «quitadas del control» (reg[key].quitar.f): no se les van a hacer labores y no cuentan en nada
function labSuertes(conQuitadas){
  if (typeof msFilas !== 'function') return [];
  const P = labPar(), hoy = labHoy(), R = labDatos().reg || {}, B = labReporte();
  const ms = msFilas().filter(x => x.emp === 'RIOP'), porCod = {};
  ms.forEach(x => { const o = porCod[x.s]; if (!o || (/^CAÑA$/i.test(x.uso || '') && !/^CAÑA$/i.test(o.uso || ''))) porCod[x.s] = x; });
  const out = [], CA = labCana();
  if (B) B.filas.forEach((f, i) => { const m = porCod[f.s] || {};
    out.push({x:{s:f.s, hac:m.hac || '', zona:f.z ?? m.zona, area:f.a, variedad:m.variedad || f.v, nCorte:m.nCorte ?? f.nc, ultCorte:f.f, zonaAgro:f.za || m.zonaAgro, tipo:f.tipo,
      desdeSiembra:!!(f.fs && f.f === f.fs && f.fs !== f.fc), par:f.par}, bd:f, fuente:'reporte', i}); });
  // Suertes agregadas a mano o desde otro Excel (DB.labores.extra): no se borran al recargar el Excel principal;
  // se ocultan solas cuando el Excel ya trae esa suerte con un corte de la misma fecha (±10 días) o posterior
  const enExcel = (s, f) => B && B.filas.some(g => g.s === s && labDias(f, g.f) >= -10);
  const EX = (labDatos().extra || []).filter(f => !enExcel(f.s, f.f));
  EX.forEach((f, i) => { const m = porCod[f.s] || {};
    out.push({x:{s:f.s, hac:m.hac || f.hac || '', zona:f.z ?? m.zona, area:f.a ?? m.area, variedad:f.v || m.variedad, nCorte:f.nc ?? m.nCorte, ultCorte:f.f, zonaAgro:f.za || m.zonaAgro, par:f.par},
      bd:Object.assign({}, f, {sn:1}), fuente:'manual', i:5e5 + i}); });
  // 🌾 Caña ingresada (DB.labores.cana, Excel diario de báscula): la fecha en que terminó la cosecha (col. BB) actualiza
  // los días después de cosecha de la suerte que ya está en el control (misma cosecha: ±20 días; la clave de sus
  // registros no cambia), y las que no están entran como suertes en proceso (fuente 'cana', clave suerte|fecha inicio)
  // Misma cosecha: ±20 días, o ±20 días corrido un año (suertes agregadas con la fecha del corte anterior del maestro o con el año mal)
  const misma = (a, b) => [0, 365, -365].some(k => Math.abs(labDias(a, b) - k) <= 20);
  // Fecha vieja (más de 200 días) en una suerte del Excel o agregada a mano, y el maestro trae un corte más reciente
  // (de los últimos 200 días): es la cosecha actual con la fecha del corte anterior → se toma la del maestro (la clave no cambia)
  out.forEach(o => { const m = porCod[o.x.s]; if (!m || !m.ultCorte || m.ultCorte <= o.x.ultCorte) return;
    const dm = labDias(m.ultCorte, hoy); if (labDias(o.x.ultCorte, hoy) > 200 && dm >= 0 && dm <= 200) { o.fk = o.x.ultCorte; o.x.ultCorte = m.ultCorte; o.msFix = true; } });
  // El Excel de caña trae «Z5» en todas las suertes: la zona sale del maestro (la suerte o, si es nueva, su hacienda: 4 primeros
  // dígitos). La Luisa, Gertrudis y Lagunas Bengala (3124 a 3126) no están en el maestro: son Zona 1 (Luis, 22 dic 2026)
  const zonaHac = {'3124':'1', '3125':'1', '3126':'1'}; ms.forEach(x => { const h = String(x.s).slice(0, 4); if (x.zona != null && !zonaHac[h]) zonaHac[h] = x.zona; });
  CA.forEach(c => { const o = out.find(y => y.x.s === c.s && (misma(y.x.ultCorte, c.f) || (c.ini && misma(y.x.ultCorte, c.ini))));
    if (o) { if (o.x.ultCorte !== c.f) { o.fk = o.fk || o.x.ultCorte; o.x.ultCorte = c.f; } o.cana = c; return; }
    if (out.some(y => y.x.s === c.s && labDias(c.f, y.x.ultCorte) > 20)) return;   // el control ya trae una cosecha posterior
    const m = porCod[c.s] || {};
    out.push({x:{s:c.s, hac:m.hac || c.hac || '', zona:m.zona ?? zonaHac[c.s.slice(0, 4)] ?? (c.z === 5 ? undefined : c.z), area:c.a ?? m.area, variedad:m.variedad, nCorte:m.nCorte ?? c.nc, ultCorte:c.f, zonaAgro:m.zonaAgro},
      bd:null, fuente:'cana', i:9e5, cana:c, fk:c.ini && c.ini !== c.f ? c.ini : undefined}); });
  const renov = new Set((DB.lotes || []).map(l => l.s + '|' + norm(l.h)));
  ms.filter(x => x.ultCorte && x.estado !== 'PROCESO' && /^(CAÑA|SEMILLA)$/i.test(x.uso || '') && !renov.has(x.s + '|' + norm(x.hac)))
    .forEach(x => { const dd = labDias(x.ultCorte, hoy); if (dd < 0 || dd > P.dias) return;
      // Ya está en el reporte si trae esa suerte con un corte de la misma fecha o posterior (±10 días)
      if (enExcel(x.s, x.ultCorte) || EX.some(f => f.s === x.s && labDias(x.ultCorte, f.f) >= -10) || out.some(y => y.x.s === x.s && labDias(x.ultCorte, y.x.ultCorte) >= -10)) return;
      out.push({x:{s:x.s, hac:x.hac, zona:x.zona, area:x.area, variedad:x.variedad, nCorte:x.nCorte, ultCorte:x.ultCorte, zonaAgro:x.zonaAgro}, bd:null, fuente:'maestro', i:1e6}); });
  // Bengala: el Excel de caña trae La Luisa, Gertrudis y Lagunas también con código propio (3125, 3124, 3126 · «… BENGALA») y son
  // las mismas suertes de 3106/3107, 3102 y 3233 (Luis, 28 dic 2026). Si coinciden hacienda, número, área y cosecha (±20 días) con
  // una que ya está en el control, queda solo la de la hacienda (con sus registros) y toma la fecha de cosecha de la caña
  // También las que la caña trae con un código que no está en el maestro (3106-410 y 3106-412 son 3107-410 y 3107-412)
  const nHac = h => String(h || '').replace(/\s*BENGALA\s*$/i, '').trim().toUpperCase(), fuera = new Set();
  out.filter(b => b.fuente === 'cana' && (/BENGALA\s*$/i.test(b.x.hac) || (ms.length && !porCod[b.x.s]))).forEach(b => { const a = +b.x.area || 0;
    const o = out.find(y => y !== b && porCod[y.x.s] && !/BENGALA\s*$/i.test(y.x.hac) && y.x.s.slice(4) === b.x.s.slice(4) && nHac(y.x.hac) === nHac(b.x.hac)
      && Math.abs((+y.x.area || 0) - a) <= Math.max(0.1, a * 0.03) && Math.abs(labDias(y.x.ultCorte, b.x.ultCorte)) <= 20);
    // Si todavía no está en el control, pasa al código que tiene en el maestro (misma hacienda, número y área) y sigue siendo una sola
    if (!o) { const M = [...new Map(ms.filter(m => m.s !== b.x.s && m.s.slice(4) === b.x.s.slice(4) && nHac(m.hac) === nHac(b.x.hac) && Math.abs((+m.area || 0) - a) <= Math.max(0.1, a * 0.03)).map(m => [m.s, m])).values()];
      if (M.length !== 1) return; const m = porCod[M[0].s] || M[0], v = b.x.s;
      b.bengala = v; b.kb = [`${v}|${b.fk || b.x.ultCorte}`, `${v}|${b.x.ultCorte}`];
      Object.assign(b.x, {s:m.s, hac:m.hac, zona:m.zona ?? b.x.zona, area:m.area ?? b.x.area, variedad:m.variedad || b.x.variedad, nCorte:m.nCorte ?? b.x.nCorte, zonaAgro:m.zonaAgro || b.x.zonaAgro}); return; }
    fuera.add(b); o.bengala = b.x.s; o.kb = [`${b.x.s}|${b.fk || b.x.ultCorte}`, `${b.x.s}|${b.x.ultCorte}`];
    if (!o.cana) { o.cana = b.cana; if (o.x.ultCorte !== b.x.ultCorte) { o.fk = o.fk || o.x.ultCorte; o.x.ultCorte = b.x.ultCorte; } } });
  // Clave de los registros: suerte|fecha con que entró al control (fk si la fecha se actualizó con la caña ingresada);
  // si la suerte venía de la caña ingresada (clave suerte|inicio de cosecha) y ya tiene registros, se siguen usando
  return out.filter(o => !fuera.has(o)).map(o => { const k1 = `${o.x.s}|${o.fk || o.x.ultCorte}`, k2 = o.cana && o.cana.ini ? `${o.x.s}|${o.cana.ini}` : '', k3 = `${o.x.s}|${o.x.ultCorte}`;
      const key = R[k1] ? k1 : k2 && R[k2] ? k2 : R[k3] ? k3 : (o.kb || []).find(k => R[k]) || k1, d = labDias(o.x.ultCorte, hoy);
      return Object.assign(o, {dd:Math.max(0, d), enCosecha:d < 0, key}); })
    .map(o => Object.assign(o, {reg:R[o.key] || {}}))
    .map(o => Object.assign(o, {cierre:labCierre(o), quitada:(o.reg.quitar && o.reg.quitar.f) ? o.reg.quitar : null}))
    .filter(o => conQuitadas || !o.quitada);
}
// ── Cierre de la suerte: ya no suma en el área «en proceso» ──
// Se cierra sola cuando todas las labores están realizadas (o no aplican) en el 100 % del área, con la fertilización
// (la última labor) hecha. También se cierra a mano (reg.cierre.c = fecha), p. ej. si quedó parcial y no se va a
// completar, y se reabre con 🔓 (reg.cierre.abierta = '1' evita que se vuelva a cerrar sola).
const labTodoHecho = o => LAB_LABORES.every(Lb => { const e = labEstado(o, Lb).e; return e === 'hecha' || e === 'noaplica'; });
const labCompleta = o => labTodoHecho(o) && labEstado(o, LAB_LABORES.find(L => L.k === 'fert')).e === 'hecha'
  && LAB_LABORES.every(Lb => { const x = o.reg[Lb.k] || {}; return labEstado(o, Lb).e !== 'hecha' || x.at !== 'parcial' || labHaReal(o, x) >= (+o.x.area || 0) - 0.005; })
  && !o.x.par;   // el Excel la marca «parcial (ha)»: no se cierra sola, alguien confirma con 🔒 Cerrar que quedó toda el área
function labCierre(o){
  const c = o.reg.cierre || {};
  if (c.c) return {auto:false, f:c.c, t:`Cerrada a mano el ${labF(c.c)}`};
  if (c.abierta) return null;
  return labCompleta(o) ? {auto:true, t:'Cerrada sola: todas las labores realizadas en el 100 % del área'} : null;
}
function labCerrarSet(key, que){
  if (que === 'cerrar') { labSet(key, 'cierre', 'abierta', ''); labSet(key, 'cierre', 'c', labHoy()); return; }
  labSet(key, 'cierre', 'c', '');
  const o = labSuertes().find(y => y.key === key); if (o && labCompleta(o)) labSet(key, 'cierre', 'abierta', '1');
}
// Estado de una labor en una suerte. Orden: hecha a mano → hecha según el reporte (0) → no aplica (casilla vacía) →
// programada (o atrasada si ya pasó la fecha) → por días después del corte: próxima / pendiente / vencida
// Lo que dice el Excel de una labor: 'hecha' | 'pend' | 'sindato' | null (la suerte no viene en el Excel)
function labBD(o, L){
  if (!o.bd || !L.bd) return null;
  const v = o.bd[L.bd];
  if (o.bd.sn) { const b = v === 's' ? 'hecha' : v === 'n' ? 'pend' : 'sindato';
    // 2da roturación sin dato pero la 1ra no está hecha: obviamente falta
    return b === 'sindato' && L.k === 'rotur2' && o.bd.r1 === 'n' && (o.reg.rotur || {}).tiene !== 'si' ? 'pend' : b; }
  return v > 0 ? 'pend' : 'hecha';   // reporte anterior: 0 o casilla vacía = hecha
}
// Cómo se hizo (o se hará): implemento, contratista, producto y dosis escritos en la ficha
const labComo = r => [r.impl, r.contr || labRep(r).length ? `con ${labContrTxt(r)}` : '', r.prod, r.dosis].filter(Boolean).map(t => ' · ' + t).join('');
// Tipo de roturación: 'si' = única (subesca o triple), 'no' = 1ra y 2da, 'nr' = no se rotura (plantilla).
// Lo escrito en la ficha manda; si no hay nada y la suerte va en el corte 1 (plantilla), por defecto no se rotura.
const labPlantilla = o => +o.x.nCorte === 1;
// Plantilla (corte 1): por defecto «no se rotura», salvo que la 1ra ya esté realizada (en la ficha o según el Excel):
// entonces sí se rotura y la 2da queda pendiente
const labUnica = o => { const r1 = o.reg.rotur || {}; if (r1.unica) return r1.unica;
  return labPlantilla(o) && !(r1.r || r1.tiene === 'si' || (r1.tiene !== 'no' && labBD(o, LAB_LABORES.find(x => x.k === 'rotur')) === 'hecha')) ? 'nr' : ''; };
function labEstado(o, L){
  const P = labPar(), [d0, d1] = P[L.k], r = o.reg[L.k] || {}, hoy = labHoy(), b = labBD(o, L);
  const v = o.bd && L.bd && !o.bd.sn ? o.bd[L.bd] : undefined, como = labComo(r), un = labUnica(o);
  if (r.r) return {e:'hecha', t:`Hecha ${labF(r.r)}${como}`};
  if (r.tiene === 'si') return {e:'hecha', t:`Hecha${como}`};
  if ((L.k === 'rotur' || L.k === 'rotur2') && un === 'nr') return {e:'noaplica', n:'No se rotura', t:`No se rotura${labPlantilla(o) ? ' · plantilla (corte 1)' : ''}`};
  if (L.k === 'rotur2' && un === 'si') { const r1 = o.reg.rotur || {}; return {e:'noaplica', t:`Única roturación${r1.impl ? ' · ' + r1.impl : ''}`}; }
  if (r.tiene !== 'no' && b === 'hecha') return {e:'hecha', t:o.fuente === 'manual' ? 'Hecha (marcada al agregar la suerte)' : o.bd.sn ? 'Hecha según el Excel (S)' : 'Hecha según el reporte'};
  if (L.tipo === 'alerta' && o.dd > P.dias) return {e:'noaplica', t:`Corte de hace más de ${P.dias} días: sin seguimiento`};
  if (L.tipo === 'alerta' && labEstado(o, LAB_LABORES.find(x => x.k === 'rotur')).e === 'hecha') return {e:'hecha', t:'Se da por hecha: ya se roturó'};
  const pend = v > 0 ? ` · ${msN(v, 2)} ha pendientes` : '';
  if (r.p) return r.p < hoy ? {e:'atrasada', t:`Programada ${labF(r.p)} · atrasada ${labDias(r.p, hoy)} d${pend}${como}`} : {e:'programada', t:`Programada ${labF(r.p)}${pend}${como}`};
  if (r.tiene !== 'no' && b === 'sindato') return {e:'sindato', t:`El Excel no dice si tiene ${L.n.toLowerCase()} · ${o.dd} d desde ${o.x.desdeSiembra ? 'la siembra' : 'el corte'}`};
  if (o.dd < d0) return {e:'proxima', t:`Empieza en ${d0 - o.dd} d${pend}`};
  if (o.dd <= d1) return {e:'pendiente', t:`Quedan ${d1 - o.dd} d${pend}`};
  return {e:'vencida', t:`Vencida hace ${o.dd - d1} d${pend}`};
}
// Oportunidad de una labor realizada: días después de cosecha al ejecutarla (fecha realizada − fecha de corte) contra el fin de
// su ventana (Parámetros). Oportuna si se hizo dentro de la ventana (o antes); tardía si después. null si no tiene fecha.
function labOport(o, L){
  const r = o.reg[L.k] || {}; if (!r.r || !o.x.ultCorte) return null;
  const d = labDias(o.x.ultCorte, r.r), fin = labPar()[L.k][1];
  return {d, fin, tarde:d > fin, n:d > fin ? 'Tardía' : 'Oportuna'};
}
// Condición del suelo al hacer la labor (evaluación): x.suelo = 'friable' | 'humedo'
const LAB_SUELO = [['friable', 'Friable'], ['humedo', 'Húmedo']];
const labSueloN = v => (LAB_SUELO.find(([k]) => k === v) || [, ''])[1];
// Promedio de días después de cosecha sin las suertes con fecha de corte anterior a LAB_PROM_DESDE (en el maestro quedaron con
// corte de 2025 y sus días salen muy altos: dañarían el promedio). items: [{d, c}] (días y fecha de corte)
const LAB_PROM_DESDE = '2026-01-01';
// Fecha de corte de referencia para el promedio: la más antigua entre la del control y la del maestro (si el maestro
// trae corte de 2025, la suerte agregada a mano no cuenta aunque tenga otra fecha, p. ej. 3102-090). Solo en las
// agregadas a mano: en las del Excel el maestro puede traer el corte anterior y la fecha buena es la del control
function labCorteRef(o){
  if (o.cana || o.msFix) return o.x.ultCorte;   // fecha de la báscula: es la buena
  let m = null; try { if (o.fuente === 'manual' && typeof msFilas === 'function') { const F = msFilas(); if (labCorteRef.F !== F) { labCorteRef.F = F; labCorteRef.m = new Map(F.filter(x => x.emp === 'RIOP').map(x => [x.s, x.ultCorte])); } m = labCorteRef.m.get(o.x.s); } } catch (e) {}
  return [o.x.ultCorte, m].filter(Boolean).sort()[0] || '';
}
function labProm(items){
  const ok = items.filter(i => i.d != null && i.c && i.c >= LAB_PROM_DESDE);
  return {p:ok.length ? sum(ok, i => i.d) / ok.length : null, n:ok.length, fuera:items.filter(i => i.d != null && !(i.c && i.c >= LAB_PROM_DESDE)).length};
}
const labPromTxt = (m, que) => m.p == null ? '' : `${msN(m.p, 0)} d`;
const labPromT = (m, que) => m.p == null ? `Sin suertes ${que} para promediar` : `Promedio de días después de cosecha ${que}: ${msN(m.p, 1)} días (${m.n} suertes)${m.fuera ? ` · no cuenta ${m.fuera} con corte de 2025 (en el control o en el maestro)` : ''}`;
const labUrgente = e => e === 'pendiente' || e === 'vencida' || e === 'atrasada';
// Por hacer: todo lo que no está hecho ni «no aplica» (incluye próximas y programadas); así cuadra con el reporte
// «Sin dato» (el Excel no dice s ni n) va aparte: no se cuenta como pendiente hasta que se confirme en la ficha
const labPorHacer = e => e !== 'hecha' && e !== 'noaplica' && e !== 'sindato';
// Área que falta de una labor: la del reporte si la trae, si no el área de la suerte
const labHa = (o, L) => o.bd && L.bd && o.bd[L.bd] > 0 ? o.bd[L.bd] : (o.x.area || 0);
// Suertes de la lista a las que se les puede aplicar en bloque: programar (sin hacer ni programar) o marcar como
// hechas (sin hacer y con la ventana ya empezada o programada)
const labBloque = (A, Lb, campo) => A.filter(o => { const r = o.reg[Lb.k] || {}, e = labEstado(o, Lb).e; return e !== 'hecha' && e !== 'noaplica' && (campo === 'p' ? !r.p : e !== 'proxima'); });

// Filtros de la tabla: labE.labor (una labor o todas) y labE.estado: pend (pendientes) / venc (vencidas o atrasadas) /
// prog (programadas) / hecha / '' (todas). Con una labor elegida se mira solo esa; con todas, basta que alguna cumpla
// (y para «hecha», que todas lo estén)
// «Tardías»: pendientes con más de LAB_TARDE días después de cosecha (el dato llega tarde para roturar o fertilizar)
const LAB_TARDE = 60;
const LAB_ESTADOS = [['pend', 'Pendientes'], ['tarde', `Tardías (pendientes con más de ${LAB_TARDE} días)`], ['venc', 'Vencidas o atrasadas'], ['prog', 'Programadas'], ['sindato', 'Sin dato en el Excel'], ['hecha', 'Realizadas'], ['', 'Todas']];
const labCumple = (e, est, o) => est === 'tarde' ? labPorHacer(e) && !!o && o.dd > LAB_TARDE : est === 'pend' ? labPorHacer(e) : est === 'sindato' ? e === 'sindato' : est === 'venc' ? (e === 'vencida' || e === 'atrasada')
  : est === 'prog' ? (e === 'programada' || e === 'atrasada') : est === 'hecha' ? (e === 'hecha' || e === 'noaplica') : true;
// Implementos anotados en una labor de roturación: el de la ficha (tentativo o el que se usó) y los de cada parte del reparto
const LAB_ROT = ['rotur', 'rotur2'];
const labImpls = (o, L) => { const x = o.reg[L.k] || {}; return [...new Set([x.impl, ...labRep(x).map(p => p.i)].filter(Boolean))]; };
// Sin implemento anotado, se toma el que corresponde por labor: 1ra roturación = Convencional (Subesca si es roturación
// única), 2da roturación = Triple. Así el filtro sirve aunque la suerte no esté en la programación
const labImplDef = (o, L) => L.k === 'rotur2' ? 'Triple' : L.k === 'rotur' ? ((o.reg.rotur || {}).unica === 'si' ? 'Subesca' : 'Convencional') : '';
const labImplsEf = (o, L) => { const I = labImpls(o, L); return I.length ? I : [labImplDef(o, L)].filter(Boolean); };
const labImplCumple = (o, L, im) => im === '__sin' ? !labImpls(o, L).length : labImplsEf(o, L).includes(im);
// Botones de labor: cada labor y además «rot» (toda la roturación junta: 1ra, 2da y única) y «unica» (la roturación de
// las suertes con roturación única). «rotur» (1ra roturación) deja por fuera las de roturación única.
const LAB_SEL_EXTRA = {rot:{n:'Roturación', ico:'🚜', col:'#1e40af'}, unica:{n:'Única roturación', ico:'🚜', col:'#7c3aed'}};
const labSelLb = (v = labE.labor) => LAB_LABORES.find(L => L.k === (v === 'unica' ? 'rotur' : v)) || null;   // labor concreta (null en «Todas» y «Roturación»)
const labSelPasa = (o, v = labE.labor) => v === 'unica' ? labUnica(o) === 'si' : v === 'rotur' ? labUnica(o) !== 'si' : true;
const labSelLabs = (v = labE.labor) => v === 'rot' ? LAB_LABORES.filter(L => LAB_ROT.includes(L.k)) : LAB_LABORES;
// 🍂 Despaje: cada suerte en proceso se marca despajada o no (reg[key].desp = {s:'si', f}); filtro labE.desp ('si' / 'no')
const labDespajada = o => ((o.reg.desp || {}).s === 'si');
// Suertes que se están cosechando ahora (Excel de caña ingresada: termina después de hoy o estado I)
const labEnCos = o => !!(o.enCosecha || (o.cana && o.cana.est === 'I'));
// Filtro de arriba: '' = cosechadas + en cosecha · 'cos' = solo cosechadas · 'enc' = solo en cosecha (afecta todo el panel)
// 'sin7' = cosechadas hace 7 días o más que todavía no tienen ninguna labor realizada
const labSinLabor7 = o => !labEnCos(o) && o.dd >= 7 && !LAB_LABORES.some(L => labEstado(o, L).e === 'hecha');
// 'rotok' = ya cosechadas y con la roturación completa (1ra y 2da, o la única, hechas; las que no se roturan cuentan como listas).
// Así la fertilización pendiente es solo la que ya se puede hacer. Una cerrada sin fertilizar no cuenta como pendiente.
const LAB_FERT = LAB_LABORES.find(L => L.k === 'fert');
const labFertPend = o => labPorHacer(labEstado(o, LAB_FERT).e);
const labRotOk = o => !labEnCos(o) && labRotInfo(o).comp && !(o.cierre && labFertPend(o));
// 'rotar' = completamente cosechadas (las que aún se cosechan no); una cerrada sin roturar no cuenta como pendiente
const labRotPend = o => LAB_LABORES.some(L => L.k !== 'fert' && labPorHacer(labEstado(o, L).e));
// y despajadas (28 dic 2026): marcadas en 🍂 Despaje, o con la 1ra ya hecha (si se roturó, ya estaba despajada)
const labDespLista = o => labDespajada(o) || !labRotPend(o) || labEstado(o, LAB_LABORES.find(L => L.k === 'rotur')).e === 'hecha';
const labParaRot = o => !labEnCos(o) && !(o.cierre && labRotPend(o)) && labDespLista(o);
const labFaltaDesp = o => !o.cierre && !labEnCos(o) && labRotPend(o) && !labDespLista(o);   // cosechadas por roturar que esperan despaje
// Botones «Listas para…»: solo recortan sus labores (las demás siguen con todas las suertes)
const LAB_COS_LAB = {rotok:['fert'], rotar:['rot', 'rotur', 'rotur2', 'unica']};
// Se pueden prender los dos a la vez (labE.lis = ['rotok', 'rotar']) y junto con «Solo cosechadas» o «+7 días» (labE.cos).
const LAB_LIS = {rotok:{pasa:labRotOk, pend:o => labRotOk(o) && labFertPend(o)}, rotar:{pasa:labParaRot, pend:o => labParaRot(o) && labRotPend(o)}};
// ¿La labor k queda por fuera de los «Listas para…» prendidos? («Todas» solo cabe con los dos)
const labCosAjena = k => !!labE.lis.length && (k ? !labE.lis.some(l => LAB_COS_LAB[l].includes(k)) : labE.lis.length < 2);
const labCosBase = o => !labE.cos || (labE.cos === 'enc' ? labEnCos(o) : labE.cos === 'sin7' ? labSinLabor7(o) : !labEnCos(o));
// v = labor que se mira: cada «Listas para…» recorta la suya; en «Todas», las listas para una cosa o la otra
const labCosPasa = (o, v = labE.labor) => labCosBase(o) && (!labE.lis.length || (v ? labE.lis.every(l => !LAB_COS_LAB[l].includes(v) || LAB_LIS[l].pasa(o)) : labE.lis.some(l => LAB_LIS[l].pend(o))));
// Edad = días después de cosecha (los extremos cuentan en el rango)
const LAB_EDADES = [['0-30', '0 a 30 días', 0, 30], ['0-40', '0 a 40 días', 0, 40], ['30-45', '30 a 45 días', 30, 45], ['45-60', '45 a 60 días', 45, 60], ['60+', `Más de ${LAB_TARDE} días (tardías)`, LAB_TARDE + 1, 1e9]];
const labEdadPasa = o => { const r = LAB_EDADES.find(x => x[0] === labE.edad); return !r || (o.dd >= r[2] && o.dd <= r[3]); };
const LAB_FILTROS = ['txt', 'zona', 'hac', 'edad', 'desp', 'ferti', 'impl', 'fuente'];   // los que quita «🧹 Borrar filtros»
// 💧 Fertirrío (29 dic 2026): cada suerte se marca si tiene o no (reg[key].ferti = {s:'si'|'no', f}); sin marcar = 'sd'. Solo informa: no cambia la fertilización
const labFerti = o => (o.reg.ferti || {}).s || 'sd';
// Filtros de despaje y de fertirrío
const labDespPasa = o => (!labE.desp || (labE.desp === 'si' ? labDespajada(o) : !labDespajada(o))) && (!labE.ferti || labFerti(o) === labE.ferti);
function labFiltradas(T){
  const t = norm(labE.txt), Lb = labSelLb(), est = labE.estado, cer = est === 'cerrada';
  if (est === 'quitada') return T.filter(o => (!labE.zona || String(o.x.zona) === labE.zona) && (!labE.hac || o.x.hac === labE.hac) && (!t || norm(`${o.x.s} ${o.x.hac}`).includes(t)));
  // Filtro de implemento (labE.impl): solo cuenta en roturación; con una labor elegida mira esa, con todas basta una
  // roturación que cumpla a la vez el estado y el implemento (ej. «Pendientes» + «Subesca» = lo que falta por subesca)
  const im = labE.impl && (!Lb || LAB_ROT.includes(Lb.k)) ? labE.impl : '';
  return T.filter(o => (cer ? !!o.cierre : !o.cierre) && labSelPasa(o) && labDespPasa(o) && labEdadPasa(o) && labCosPasa(o) && (!labE.zona || String(o.x.zona) === labE.zona) && (!labE.hac || o.x.hac === labE.hac) && (!labE.fuente || o.fuente === labE.fuente)
    && (!t || norm(`${o.x.s} ${o.x.hac} ${o.x.variedad || ''} ${o.x.zonaAgro || ''} ${o.bengala || ''}`).includes(t))
    && (() => {
      if (im) { const ok = L => labImplCumple(o, L, im) && (!est || cer || labCumple(labEstado(o, L).e, est, o));
        return Lb ? ok(Lb) : LAB_LABORES.filter(L => LAB_ROT.includes(L.k)).some(ok); }
      if (!est || cer) return true;
      if (Lb) return labCumple(labEstado(o, Lb).e, est, o);
      const E = labSelLabs().map(L => labEstado(o, L).e); return est === 'hecha' ? E.every(e => labCumple(e, est, o)) : E.some(e => labCumple(e, est, o)); })());
}

// La tabla se desplaza por dentro (.sim-tw): al redibujar (marcar, cerrar la ficha…) se vuelve al mismo punto; solo
// se sube al principio si cambian los filtros
let labScrollSig = '';
function renderLabores(){
  const cont = q('labores'); if (!cont) return;
  const tw0 = cont.querySelector('#lab-tabla .sim-tw'), sc0 = tw0 ? [tw0.scrollTop, tw0.scrollLeft] : null, wy0 = window.scrollY;
  const sig = JSON.stringify([labE.cos, labE.lis, labE.edad, labE.zona, labE.hac, labE.txt, labE.labor, labE.estado, labE.orden, labE.fuente, labE.impl, labE.desp, labE.ferti]), mismo = sig === labScrollSig; labScrollSig = sig;
  labRenderTabla(cont);
  const tw1 = cont.querySelector('#lab-tabla .sim-tw'); if (tw1 && sc0 && mismo) { tw1.scrollTop = sc0[0]; tw1.scrollLeft = sc0[1]; }
  if (mismo && Math.abs(window.scrollY - wy0) > 2) window.scrollTo(0, wy0);
  labSelBarra();
}
function labRenderTabla(cont){
  const B = labReporte(), ed = MODO_EDICION;
  if (typeof maestroSuertes !== 'function' || (!maestroSuertes() && !B)) { cont.innerHTML = `<div class="nores">Carga el reporte de labores pendientes de levante o el 📚 Maestro de suertes.${ed ? labCargaHTML() : ''}</div>`; return; }
  // «🚫 Quitadas»: la tabla muestra las quitadas del control (no entran en T: ni conteos ni indicadores)
  const TQ = labSuertes(true).filter(o => o.quitada), verQ = labE.estado === 'quitada';
  const T0 = labSuertes(), P = labPar(), T = T0.filter(o => labCosPasa(o)), L = labFiltradas(verQ ? TQ : T), hoy = labHoy(), M = maestroSuertes();
  // Selector de arriba: cosechadas + en cosecha / solo cosechadas / solo en cosecha (con suertes y área en proceso de cada una)
  const enProc = A => A.filter(o => !o.cierre), cosCue = (f, h) => { const A = enProc(T0.filter(f)); return `${A.length} · ${msN(sum(A, h || (o => o.x.area || 0)), 0)} ha`; };
  const cosSel = `<div class="lab-cos" title="Suertes del control según la cosecha (Excel de caña ingresada). Cambia todo el panel: recuadros, botones y tabla.">${[['', '🌾 Cosechadas + en cosecha', o => true], ['cos', '✅ Solo cosechadas', o => !labEnCos(o)], ['enc', '🚛 Solo en cosecha', labEnCos], ['sin7', '⏳ Cosechadas +7 días sin ninguna labor', labSinLabor7], ['rotok', '🌱 Listas para fertilizar', o => (labE.cos === 'enc' || labCosBase(o)) && LAB_LIS.rotok.pend(o), o => labHa(o, LAB_FERT)], ['rotar', '🚜 Listas para roturar', o => (labE.cos === 'enc' || labCosBase(o)) && LAB_LIS.rotar.pend(o)]].map(([v, t, f, h]) => `<button type="button" class="${(LAB_COS_LAB[v] ? labE.lis.includes(v) : v ? labE.cos === v : !labE.cos && !labE.lis.length) ? 'on' : ''}" data-lab-cos="${v}"${v === 'rotok' ? ' title="Fertilización pendiente solo de las suertes con la roturación completa: 1ra y 2da hechas, la única hecha, o las que no se roturan"' : v === 'rotar' ? ' title="Suertes completamente cosechadas y despajadas que tienen pendiente alguna roturación (1ra, 2da o única). Si la 1ra ya está hecha se toma como despajada. Las que esperan despaje se cuentan aparte"' : ''}>${t} <small>${cosCue(f, h)}${v === 'rotar' ? (n => n ? ` · 🍂 ${n} sin despajar` : '')(T0.filter(o => (labE.cos === 'enc' || labCosBase(o)) && labFaltaDesp(o)).length) : ''}</small></button>`).join('')}<button type="button" class="lab-cos-x" data-lab-cos="" ${labE.cos || labE.lis.length ? '' : 'disabled'} title="Quitar de una todos los botones prendidos de esta fila">✕ Borrar</button></div>`;
  const ha = A => sum(A, o => o.x.area || 0), haL = (A, Lb) => sum(A, o => labHa(o, Lb));
  const hacs = [...new Set(T.map(o => o.x.hac).filter(Boolean))].sort();
  const opt = (v, t, s) => `<option value="${esc(v)}" ${s === v ? 'selected' : ''}>${esc(t)}</option>`;
  const nRep = T.filter(o => o.fuente === 'reporte').length, nMs = T.length - nRep;
  // KPI por labor
  // «Listas para fertilizar / roturar» solo recortan sus labores: los demás recuadros siguen con todas las suertes
  const kpi = LAB_LABORES.map(Lb => { const T = T0.filter(o => labCosPasa(o, Lb.k)), E = T.map(o => labEstado(o, Lb).e), cuenta = e => T.filter((o, i) => E[i] === e);
    const urg = T.filter((o, i) => labPorHacer(E[i])), ven = T.filter((o, i) => E[i] === 'vencida' || E[i] === 'atrasada');
    // Recuadro compacto: ha pendientes, barra realizadas / pendientes / sin dato y una línea corta (el detalle va en el globo)
    // Las que no aplican (plantillas que no se roturan, 2da de una roturación única) no cuentan en la barra
    const n0 = cuenta('noaplica').length, hech = cuenta('hecha').length, sin = cuenta('sindato').length, tot = (T.length - n0) || 1, pct = n => (n / tot * 100).toFixed(1);
    const haR = sum(cuenta('hecha'), o => labHaReal(o, o.reg[Lb.k]));   // hectáreas realizadas (total o parcial anotada)
    // Promedio de días después de cosecha: pendientes (a hoy) y realizadas (al ejecutar), sin las de corte 2025
    const mP = labProm(urg.map(o => ({d:o.dd, c:labCorteRef(o)}))), mR = labProm(cuenta('hecha').map(o => { const op = labOport(o, Lb); return {d:op ? op.d : null, c:labCorteRef(o)}; }));
    return `<button type="button" class="lab-mini ${labE.labor === Lb.k ? 'on' : ''}" style="--c:${Lb.col}" data-lab-labor="${Lb.k}" data-lab-ir
      title="${esc(`${Lb.n} (${P[Lb.k][0]}–${P[Lb.k][1]} días después del corte): ${urg.length} pendientes (${ven.length} vencidas) · ${cuenta('programada').length} programadas · ${hech} realizadas · ${sin} sin dato en el Excel${n0 ? ` · ${n0} no aplica (${Lb.k === 'rotur' ? 'plantillas que no se roturan' : 'plantillas o roturación única'})` : ''}. Toca para ver todas las suertes.`)}">
      <span class="lab-mini-t">${Lb.ico} <span class="lab-lg">${Lb.n}</span><span class="lab-ct">${Lb.c}</span></span>
      <span class="lab-mini-v"><b>${msN(haL(urg, Lb), 0)} ha</b> pendientes</span>
      <span class="lab-mini-prom" title="${esc(labPromT(mP, 'de las pendientes (a hoy)') + '\n' + labPromT(mR, 'al ejecutar (realizadas)'))}">⏱ Prom. días: <b>${labPromTxt(mP) || '—'}</b> pend. · <b>${labPromTxt(mR) || '—'}</b> al ejecutar</span>
      <span class="lab-mini-bar"><i style="width:${pct(hech)}%;background:#16a34a"></i><i style="width:${pct(urg.length)}%;background:#dc2626"></i><i style="width:${pct(sin)}%;background:#cbd5e1"></i></span>
      <span class="lab-mini-s"><span class="ok">${msN(haR, 0)} ha realizadas</span> <span class="lab-st">(${hech} suertes)</span> · <span class="pe">${urg.length} suertes pendientes</span>${sin ? ` · ${sin} sin dato` : ''}${n0 ? ` · <span class="lab-st">${n0} no ${Lb.k === 'rotur' ? 'se roturan' : 'aplica'}</span>` : ''}</span></button>`; }).join('');
  // Programa semanal de roturación y fertilización (fechas programadas, de esta semana en adelante)
  const PROG = LAB_LABORES.filter(Lb => Lb.tipo === 'prog'), sem = {};
  T.forEach(o => PROG.forEach(Lb => { const r = o.reg[Lb.k] || {}, e = labEstado(o, Lb).e; if (!r.p || e === 'hecha' || e === 'noaplica') return;
    const w = r.p < hoy ? 'atrasadas' : labLunes(r.p); const s = sem[w] = sem[w] || {}; const z = s[Lb.k] = s[Lb.k] || {n:0, a:0}; z.n++; z.a += labHa(o, Lb); }));
  const semanas = Object.keys(sem).sort((a, b) => a === 'atrasadas' ? -1 : b === 'atrasadas' ? 1 : a < b ? -1 : 1);
  // Tabla
  // Las de corte 2025 (en el control o, si son agregadas, en el maestro) inflan los días después de cosecha: van de últimas y en azul
  const viejaC = o => labCorteRef(o) < LAB_PROM_DESDE;
  const ord = [...L].sort((a, b) => (labE.orden === 'corte' || labE.orden === 'nuevas' ? viejaC(a) - viejaC(b) : 0) || (labE.orden === 'excel' ? (a.i ?? 1e6) - (b.i ?? 1e6) || b.dd - a.dd : labE.orden === 'hac' ? (a.x.hac + a.x.s).localeCompare(b.x.hac + b.x.s) : labE.orden === 'area' ? (b.x.area || 0) - (a.x.area || 0) : labE.orden === 'nuevas' ? a.dd - b.dd : b.dd - a.dd));
  const trA = o => `<tr data-lab-key="${esc(o.key)}" class="${viejaC(o) ? 'lab-vieja' : ''}${labSel.has(o.key) ? ' lab-sel' : ''}"${viejaC(o) ? ' title="Fecha de corte de 2025 (en el maestro): sus días después de cosecha salen muy altos, no cuentan en el promedio y van al final de la lista"' : ''}>`;
  const chip = s => { const E = LAB_EST[s.e]; return `<span class="lab-chip" style="color:${E.col};background:${E.bg}" title="${esc(s.t)}">${s.n || E.n}</span>`; };
  // Realizada parcial: debajo del estado van las hectáreas hechas (la columna Área sigue con el área de la suerte)
  const chipHa = (o, Lb) => { const s = labEstado(o, Lb), x = o.reg[Lb.k] || {};
    // Pendiente que ya pasó su ventana de días (Parámetros): debajo, en pequeño, «atrasada»
    return chip(s) + (s.e === 'vencida' ? `<small class="lab-atr" title="${esc(s.t)}">atrasada</small>` : '') + (s.e === 'hecha' && x.at === 'parcial' ? `<small class="lab-parc" title="Realizada parcial: ${msN(labHaReal(o, x), 2)} de ${msN(o.x.area, 2)} ha">${msN(labHaReal(o, x), 2)} ha</small>` : ''); };
  // En modo editor, cada labor lleva dos botones: Programada y Realizada (el activo va pintado; ninguno = pendiente,
  // con borde rojo). Tocar el activo lo quita. Fuera del modo editor se ve solo el estado.
  const dosBot = (o, Lb, conFechas) => { const s = labEstado(o, Lb), e = s.e, k = esc(o.key), r = o.reg[Lb.k] || {};
    if (!ed || e === 'noaplica') return chip(s);
    const prog = e === 'programada' || e === 'atrasada', hecha = e === 'hecha', tono = hecha ? 'r' : prog ? 'p' : 'x';
    return `<span class="lab-2b lab-2b-${tono}" title="${esc(s.t)}"><button type="button" class="${prog ? 'on' : ''}" data-lab-m="${k}|${Lb.k}|p">Programada</button><button type="button" class="${hecha ? 'on' : ''}" data-lab-m="${k}|${Lb.k}|r">Ejecutada</button></span>${conFechas && (r.p || r.r) ? `<small class="lab-t">${r.r ? `Hecha ${labF(r.r)}` : `Prog. ${labF(r.p)}`}</small>` : ''}`; };
  // Columnas: lo que trae el Excel (1ra, 2da roturación y fertilización)
  const LAB_COLS = LAB_LABORES;
  const LbSel = labSelLb();   // en «Única» es la roturación (rotur) de esas suertes; en «Todas» y «Roturación», null
  // Última columna: ficha 📝 y, en modo editor, «Enviar» a la programación semanal (✓ si ya está en la semana elegida)
  const semPg = labPgSemana(), enSem = new Set((labProg()[semPg] || []).map(r => r.key + '|' + r.lab));
  const fichaBtn = o => { const yaEn = LAB_LABORES.some(Lb => enSem.has(o.key + '|' + Lb.k) && (!LbSel || Lb === LbSel));
    const cz = !ed ? '' : o.cierre ? `<button type="button" class="lab-cz" data-lab-cierre="${esc(o.key)}|abrir" title="${esc(o.cierre.t)} · tocar para reabrir (vuelve a sumar en proceso)">🔓 Reabrir</button>`
      : labTodoHecho(o) ? `<button type="button" class="lab-cz" data-lab-cierre="${esc(o.key)}|cerrar" title="${o.x.par ? `Las labores están realizadas, pero el Excel marca esta suerte como parcial (${msN(o.x.par, 2)} ha): revisa que esté toda el área y ciérrala` : 'Las labores están realizadas pero alguna es parcial: ciérrala si ya no se va a completar'} (deja de sumar en el área en proceso)">🔒 Cerrar</button>`
      : `<button type="button" class="lab-cz lab-cz-pe" data-lab-cierre="${esc(o.key)}|cerrar" title="Cerrar aunque tenga labores pendientes (por ejemplo, si ya no se van a hacer): deja de sumar en el área en proceso">🔒 Cerrar</button>`;
    if (o.quitada) return `<td class="lab-acc-fila"><small class="lab-t" title="Retirada del control el ${labF(o.quitada.f)}">🚫 ${esc(o.quitada.m || 'Retirada')} · ${labF(o.quitada.f)}</small>${ed ? `<button type="button" class="lab-cz" data-lab-devolver="${esc(o.key)}" title="Vuelve al control de labores (con lo que tenía anotado)">↩ Devolver</button>` : ''}</td>`;
    const qt = ed ? `<button type="button" class="lab-qt" data-lab-quitar="${esc(o.key)}" title="Retirar del control: no se le van a hacer labores (no cuenta en pendientes, cerradas ni indicadores; se puede devolver)">🚫</button>` : '';
    return `<td class="lab-acc-fila">${cz}${qt}<button type="button" class="plegar-todo lab-fbtn" data-lab-ficha="${esc(o.key)}" title="Ficha de labores: roturación y fertilización (con quién, implemento, producto)">📝</button>${ed ? `<button type="button" class="lab-env${yaEn ? ' ya' : ''}" data-lab-env="${esc(o.key)}" title="${yaEn ? `Ya está en la programación de la semana del ${labF(semPg)} (tócalo para enviar otra labor)` : `Enviar a la programación de la semana del ${labF(semPg)}`}">${yaEn ? '✓ Enviada' : '📤 Enviar'}</button>` : ''}</td>`; };
  const despCel = o => { const si = labDespajada(o), f = (o.reg.desp || {}).f;
    return `<td class="lab-despc">${ed && !o.quitada ? `<button type="button" class="lab-desp ${si ? 'on' : ''}" data-lab-desp="${esc(o.key)}" title="${si ? `Despajada${f ? ' (marcada el ' + labF(f) + ')' : ''} · tocar para quitar` : 'Sin despajar · tocar para marcar despajada'}">${si ? '🍂 Despajada' : 'Sin despajar'}</button>` : si ? `<span class="lab-desp on" title="Despajada${f ? ' · ' + labF(f) : ''}">🍂 Despajada</span>` : '<span class="lab-desp">Sin despajar</span>'}${conFerti ? fertiBtn(o) : ''}</td>`; };
  // Botón de fertirrío debajo del de despaje: con Fertilización elegida (o con su filtro puesto). Cada toque pasa: sin marcar → Con → Sin → sin marcar
  const conFerti = !!labE.ferti || !!(LbSel && LbSel.k === 'fert');
  const fertiBtn = o => { const v = labFerti(o), f = (o.reg.ferti || {}).f, txt = {si:'💧 Con fertirrío', no:'Sin fertirrío', sd:'💧 ¿Fertirrío?'}[v], cu = f ? ` (marcado el ${labF(f)})` : '';
    if (!ed || o.quitada) return v === 'sd' ? '' : `<span class="lab-ft ft-${v}" title="${esc(txt + cu)}">${txt}</span>`;
    const tit = {sd:'Sin marcar · toca para marcar que SÍ tiene fertirrío', si:`Tiene fertirrío${cu} · toca para marcar que NO tiene`, no:`No tiene fertirrío${cu} · toca para dejarla sin marcar`}[v];
    return `<button type="button" class="lab-ft ft-${v}" title="${esc(tit)}" data-lab-ferti="${esc(o.key)}|${v === 'sd' ? 'si' : 'no'}">${txt}</button>`; };
  const datos = o => `<td class="b lab-cod"><a href="#" data-lab-ficha="${esc(o.key)}" title="Abrir la ficha de labores${o.bengala ? ` · en el Excel de caña sale como ${esc(o.bengala)}` : ''}">${esc(o.x.s)}</a>${o.cana ? ` <small class="lab-fu lab-fu-cana" title="${esc(labCanaTit(o.cana))}">${o.enCosecha || o.cana.est === 'I' ? '🌾 en cosecha' : '🌾 cosechada'}</small>` : ''}${o.fuente === 'maestro' ? ' <small class="lab-fu" title="Cosechada según el maestro; aún no está en el Excel de labores pendientes">maestro</small>' : o.fuente === 'manual' ? ' <small class="lab-fu lab-fu-man" title="Agregada a mano o desde otro Excel; aún no está en el Excel de labores pendientes">agregada</small>' : ''}${o.cierre ? ` <small class="lab-fu lab-fu-cer" title="${esc(o.cierre.t)} · no suma en el área en proceso">🔒 cerrada</small>` : ''}</td>
    <td>${esc(msHacN(o.x.hac)) || '<span class="meta">—</span>'}</td><td>${esc(o.x.zona ?? '')}</td><td>${esc(o.x.zonaAgro || '')}</td><td class="n">${msN(o.x.area, 2)}${o.x.par ? `<small class="lab-t" title="Parcial (ha) según el Excel">parcial ${msN(o.x.par, 2)}</small>` : ''}</td>
    <td>${esc(o.x.variedad || '—')}</td><td class="n">${o.x.nCorte != null ? msN(o.x.nCorte) : esc(o.x.tipo || '')}</td><td>${labF(o.x.ultCorte)}${o.x.desdeSiembra ? '<small class="lab-t">siembra</small>' : ''}</td><td class="n">${o.dd}</td>${despCel(o)}`;
  const mL = labProm(ord.map(o => ({d:o.dd, c:labCorteRef(o)})));
  const cabDatos = `<th>Suerte</th><th>Hacienda</th><th title="Zona">Z</th><th title="Zona agroecológica">Z. agro</th><th class="n">Área</th><th>Variedad</th><th class="n">Corte</th><th>Cosechada</th><th class="n lab-th2" title="${esc('Días después de cosecha: desde el corte (o la siembra) hasta hoy. ' + labPromT(mL, 'de la lista'))}">Días después<br>de cosecha${mL.p != null ? `<small class="lab-th-prom">prom. ${msN(mL.p, 0)}</small>` : ''}</th><th title="¿La suerte ya está despajada? (se marca con el botón; filtro «Despaje» arriba)">Despaje${conFerti ? '<small class="lab-th-ft" title="¿La suerte tiene fertirrío? Cada toque cambia: con · sin · sin marcar">y fertirrío</small>' : ''}</th>`;
  // Una labor elegida: una fila por suerte con su estado y, en modo editor, las fechas para programar o marcar hecha
  // Labores previas: con Fertilización elegida, en qué va la roturación (1ra / 2da / única / no se rotura); con 2da, la 1ra
  const prevCol = LbSel && (LbSel.k === 'fert' || LbSel.k === 'rotur2') ? (LbSel.k === 'fert' ? 'Roturación' : '1ra roturación') : '';
  const prevTxt = o => { const L = k => LAB_LABORES.find(x => x.k === k), ch = (t, ok, tit) => `<span class="lab-prev ${ok === true ? 'ok' : ok === false ? 'pe' : 'na'}" title="${esc(tit || t)}">${esc(t)}</span>`;
    const est = k => labEstado(o, L(k)), hecha = s => s.e === 'hecha', un = labUnica(o), i1 = (o.reg.rotur || {}).impl || '';
    if (LbSel.k === 'rotur2') { const s1 = est('rotur'); return hecha(s1) ? ch('1ra ✓', true, s1.t) : un === 'si' ? ch('Única', null) : ch('1ra pendiente', false, s1.t); }
    if (un === 'nr') return ch('No se rotura', null, est('rotur').t);
    if (un === 'si') { const s1 = est('rotur'); return hecha(s1) ? ch(`Única ✓${i1 ? ' · ' + i1 : ''}`, true, s1.t) : ch('Única pendiente', false, s1.t); }
    const s1 = est('rotur'), s2 = est('rotur2');
    return `${hecha(s1) ? ch('1ra ✓', true, s1.t) : ch('1ra pendiente', false, s1.t)} ${hecha(s1) ? (hecha(s2) ? ch('2da ✓', true, s2.t) : s2.e === 'noaplica' ? '' : ch('2da pendiente', false, s2.t)) : ''}`; };
  const filaLabor = (o, Lb) => { const s = labEstado(o, Lb), r = o.reg[Lb.k] || {}, k = esc(o.key), cerrada = s.e === 'noaplica' || (s.e === 'hecha' && !r.r);
    return `${trA(o)}${datos(o)}${Lb.bd ? `<td class="n b">${labPorHacer(s.e) ? msN(labHa(o, Lb), 2) : '<span class="meta">—</span>'}</td>` : ''}${prevCol ? `<td class="lab-prevc">${prevTxt(o)}</td>` : ''}<td>${chipHa(o, Lb)}</td>
      ${ed ? `<td class="lab-hecha">${dosBot(o, Lb, true)}</td>` : ''}${fichaBtn(o)}</tr>`; };
  const tabla = LbSel
    ? `<table class="sim-t lab-tab${conFerti ? ' lab-con-ft' : ''}"><thead><tr>${cabDatos}${LbSel.bd ? '<th class="n" title="Hectáreas pendientes">Pend. ha</th>' : ''}${prevCol ? `<th title="Cómo va la labor anterior en cada suerte">${prevCol}</th>` : ''}<th title="Pasa el mouse sobre el estado para ver el detalle">Estado</th>${ed ? '<th title="Marca la labor como programada o realizada (con la fecha de hoy; otras fechas en la ficha 📝)">Marcar</th>' : ''}<th></th></tr></thead>
      <tbody>${ord.map(o => filaLabor(o, LbSel)).join('') || `<tr><td colspan="17" class="nores">Ninguna suerte con esos filtros.</td></tr>`}</tbody>
      ${ord.length ? `<tfoot><tr><td colspan="4">Total · ${ord.length} suertes</td><td class="n b">${msN(ha(ord), 2)}</td><td colspan="5"></td>${LbSel.bd ? `<td class="n b">${msN(sum(ord.filter(o => labPorHacer(labEstado(o, LbSel).e)), o => labHa(o, LbSel)), 2)}</td>` : ''}<td colspan="${(ed ? 3 : 2) + (prevCol ? 1 : 0)}"></td></tr></tfoot>` : ''}</table>`
    : `<table class="sim-t lab-tab${conFerti ? ' lab-con-ft' : ''}"><thead><tr>${cabDatos}${LAB_COLS.map(Lb => `<th title="${Lb.n}: ${P[Lb.k][0]}–${P[Lb.k][1]} días después del corte">${Lb.ico} ${Lb.c || Lb.n}</th>`).join('')}<th></th></tr></thead>
      <tbody>${ord.map(o => `${trA(o)}${datos(o)}${LAB_COLS.map(Lb => `<td>${chipHa(o, Lb)}</td>`).join('')}${fichaBtn(o)}</tr>`).join('') || `<tr><td colspan="${11 + LAB_LABORES.length}" class="nores">Ninguna suerte con esos filtros.</td></tr>`}</tbody>
      ${ord.length ? `<tfoot><tr><td colspan="4">Total · ${ord.length} suertes</td><td class="n b">${msN(ha(ord), 2)}</td><td colspan="${6 + LAB_LABORES.length}"></td></tr></tfoot>` : ''}</table>`;
  // Selector de labor (cuántas suertes pendientes tiene cada una con los demás filtros)
  // Botones: Todas · Roturación (toda junta) · 1ra · 2da · Única · Fertilización
  // Cada filtro prendido lleva su ✕; edN = cuántas suertes quedarían con esa edad (con los demás filtros)
  const fx = (k, h) => `<span class="lab-fx lab-fx-${k}">${h}${labE[k] ? `<button type="button" data-lab-limpia="${k}" title="Quitar este filtro" aria-label="Quitar este filtro">✕</button>` : ''}</span>`;
  const edN = v => { const g = labE.edad; labE.edad = v; const n = labFiltradas(verQ ? TQ : T).length; labE.edad = g; return n; };
  const ftN = v => { const g = labE.ferti; labE.ferti = v; const n = labFiltradas(verQ ? TQ : T).length; labE.ferti = g; return n; };
  const pendDe = v => T0.filter(o => labCosPasa(o, v) && !o.cierre && labDespPasa(o) && labEdadPasa(o) && (!labE.zona || String(o.x.zona) === labE.zona) && (!labE.hac || o.x.hac === labE.hac) && labSelPasa(o, v)
    && (labSelLb(v) ? labPorHacer(labEstado(o, labSelLb(v)).e) : labSelLabs(v).some(L => labPorHacer(labEstado(o, L).e)))).length;
  const BOT = [['rot', LAB_SEL_EXTRA.rot], ['rotur', null], ['rotur2', null], ['unica', LAB_SEL_EXTRA.unica], ['fert', null]].map(([v, x]) => { const L = x || LAB_LABORES.find(y => y.k === v); return {v, n:L.n, ico:L.ico, col:L.col}; });
  const selector = `<div class="lab-seg"><button type="button" class="${!labE.labor ? 'on' : ''}" data-lab-labor="">Todas</button>${BOT.map(b => `<button type="button" class="${labE.labor === b.v ? 'on' : ''}${b.v === 'rot' ? ' lab-seg-rot' : ''}" style="--c:${b.col}" data-lab-labor="${b.v}" title="${pendDe(b.v)} suertes pendientes${b.v === 'rot' ? ' de alguna roturación (1ra, 2da o única)' : b.v === 'rotur' ? ' (sin las de roturación única)' : ''}">${b.ico} ${b.n}</button>`).join('')}</div>`;
  // Botones de estado con su cuenta (con los demás filtros): todas / realizadas / pendientes / vencidas / sin dato
  const baseT = T.filter(o => labSelPasa(o) && labDespPasa(o) && labEdadPasa(o) && (!labE.zona || String(o.x.zona) === labE.zona) && (!labE.hac || o.x.hac === labE.hac) && (!labE.fuente || o.fuente === labE.fuente)), base = baseT.filter(o => !o.cierre);
  const nEst = v => v === 'quitada' ? TQ.filter(o => (!labE.zona || String(o.x.zona) === labE.zona) && (!labE.hac || o.x.hac === labE.hac)).length : v === 'cerrada' ? baseT.length - base.length : !v ? base.length : base.filter(o => LbSel ? labCumple(labEstado(o, LbSel).e, v, o) : (() => { const E = labSelLabs().map(Lb => labEstado(o, Lb).e); return v === 'hecha' ? E.every(e => labCumple(e, v, o)) : E.some(e => labCumple(e, v, o)); })()).length;
  const estBtns = `<div class="lab-pills">${[['', 'Todas'], ['hecha', 'Realizadas'], ['pend', 'Pendientes'], ['tarde', `Tardías +${LAB_TARDE} d`], ['sindato', 'Sin dato'], ['cerrada', '🔒 Cerradas'], ['quitada', '🚫 Retiradas']].filter(([v]) => (v !== 'sindato' && v !== 'cerrada' && v !== 'quitada') || nEst(v) || labE.estado === v).map(([v, t]) =>
    `<button type="button" class="${labE.estado === v ? 'on' : ''} est-${v || 'todas'}" data-lab-est="${v}">${t} <b>${nEst(v)}</b></button>`).join('')}</div>`;
  // Indicador rápido (a la derecha de los filtros): con una labor elegida, dona de avance + hectáreas pendientes y
  // realizadas; con «Todas», el área filtrada en grande y lo pendiente por labor (mismo tamaño, para que nada se mueva al cambiar de labor). Usa zona, hacienda y origen (incluye las cerradas en lo realizado)
  const flashDe = Lb => { const E = baseT.map(o => labEstado(o, Lb).e), de = f => baseT.filter((o, i) => f(E[i]));
    const H = de(e => e === 'hecha'), Pn = de(labPorHacer), S = de(e => e === 'sindato');
    const hr = sum(H, o => labHaReal(o, o.reg[Lb.k])), hp = sum(Pn, o => labHa(o, Lb)), hs = sum(S, o => +o.x.area || 0), tot = hr + hp + hs;
    return {Lb, H, Pn, S, hr, hp, hs, pct:tot ? hr / tot * 100 : 0, v:de(e => e === 'vencida' || e === 'atrasada').length, pr:de(e => e === 'programada' || e === 'atrasada').length}; };
  const dondeF = [labE.zona ? `Zona ${labE.zona}` : '', labE.hac ? msHacN(labE.hac) : ''].filter(Boolean).join(' · ');
  const flash = (() => {
    if (LbSel) { const f = flashDe(LbSel);
      return `<div class="lab-flash" style="--c:${LbSel.col}" title="${esc(`${LbSel.n}${dondeF ? ' · ' + dondeF : ''}: ${msN(f.hr, 1)} ha realizadas (${f.H.length} suertes, incluye las cerradas) y ${msN(f.hp, 1)} ha pendientes (${f.Pn.length} suertes)`)}">
        <div class="lx-dona" style="--p:${f.pct.toFixed(1)}"><span><b>${msN(f.pct, 0)}%</b><small>avance</small></span></div>
        <div class="lx-nums"><div class="lx-t">${LbSel.ico} ${LbSel.n}${dondeF ? ` <small>· ${esc(dondeF)}</small>` : ''}</div>
          <button type="button" class="lx-n lx-pe" data-lab-est="pend" title="Ver las suertes pendientes"><span>Pendiente</span><b>${msN(f.hp, 1)} ha</b><small>${f.Pn.length} suertes${f.v ? ` · ${f.v} vencidas` : ''}</small></button>
          <div class="lx-n lx-ok"><span>Realizado</span><b>${msN(f.hr, 1)} ha</b><small>${f.H.length} suertes</small></div>
          <div class="lx-pie">${f.pr} programadas${f.S.length ? ` · ${f.S.length} sin dato (${msN(f.hs, 1)} ha)` : ''}</div></div></div>`; }
    // «Roturación» (1ra + 2da juntas, la única cuenta como 1ra): suma las hectáreas de las dos pasadas
    if (labE.labor === 'rot') { const F = labSelLabs('rot').map(flashDe), S = k => sum(F, f => f[k]), n = k => sum(F, f => f[k].length);
      const hr = S('hr'), hp = S('hp'), hs = S('hs'), pct = hr + hp + hs ? hr / (hr + hp + hs) * 100 : 0, v = S('v'), pr = S('pr'), col = LAB_SEL_EXTRA.rot.col;
      const det = F.map(f => `${f.Lb.c}: ${msN(f.hp, 1)} ha pend. · ${msN(f.hr, 1)} ha realiz.`).join(' · ');
      return `<div class="lab-flash" style="--c:${col}" title="${esc(`Roturación (1ra + 2da)${dondeF ? ' · ' + dondeF : ''}: ${msN(hr, 1)} ha realizadas y ${msN(hp, 1)} ha pendientes, sumando las dos pasadas (incluye las cerradas en lo realizado).\n${det}`)}">
        <div class="lx-dona" style="--p:${pct.toFixed(1)}"><span><b>${msN(pct, 0)}%</b><small>avance</small></span></div>
        <div class="lx-nums"><div class="lx-t">🚜 Roturación <small>· 1ra + 2da${dondeF ? ' · ' + esc(dondeF) : ''}</small></div>
          <button type="button" class="lx-n lx-pe" data-lab-est="pend" title="Ver las suertes pendientes"><span>Pendiente</span><b>${msN(hp, 1)} ha</b><small>${n('Pn')} pasadas${v ? ` · ${v} vencidas` : ''}</small></button>
          <div class="lx-n lx-ok"><span>Realizado</span><b>${msN(hr, 1)} ha</b><small>${n('H')} pasadas</small></div>
          <div class="lx-pie">${F.map(f => `${f.Lb.c} ${msN(f.hp, 0)} ha pend.`).join(' · ')}${pr ? ` · ${pr} programadas` : ''}</div></div></div>`; }
    // Con «Todas»: área en grande de las suertes que muestra la tabla con TODOS los filtros, y lo pendiente de cada labor en ellas
    // (28 dic 2026). Con «Listas para…» prendidas, cada labor cuenta solo las de su lista, igual que los recuadros de arriba
    const act = [labE.zona ? `Zona ${labE.zona}` : '', labE.hac ? msHacN(labE.hac) : '', labE.desp ? (labE.desp === 'si' ? '🍂 Despajadas' : 'Sin despajar') : '', labE.ferti ? ({si:'💧 Con fertirrío', no:'Sin fertirrío', sd:'Fertirrío sin marcar'})[labE.ferti] : '',
      labE.edad ? (LAB_EDADES.find(x => x[0] === labE.edad) || [])[1] : '', labE.impl ? `🔧 ${labE.impl}` : '', labE.fuente ? 'Origen' : '', labE.txt ? `«${labE.txt}»` : '', labE.estado === 'hecha' ? 'Realizadas' : labE.estado === 'pend' ? 'Pendientes' : labE.estado === 'tarde' ? `Tardías +${LAB_TARDE} d` : labE.estado === 'sindato' ? 'Sin dato' : '', labE.lis.length === 2 ? 'Listas fert. y rot.' : labE.lis[0] === 'rotok' ? 'Listas para fertilizar' : labE.lis[0] === 'rotar' ? 'Listas para roturar' : '', {cos:'Solo cosechadas', enc:'En cosecha', sin7:'+7 días sin labor'}[labE.cos] || ''].filter(Boolean).join(' · ');
    const fuera = labE.estado === 'cerrada' ? 'cerradas' : verQ ? 'retiradas' : '';
    return `<div class="lab-flash lx-area${act ? ' on' : ''}" style="--c:#0f766e" title="Suma de las suertes que muestra la tabla con los filtros de abajo">
      <div class="la-tot"><span>${act ? 'Área filtrada' : 'Área total'}</span><b>${msN(ha(L), 1)}<small> ha</small></b><em>${L.length} suertes ${fuera || 'en proceso'}</em>${act ? `<i title="${esc(act)}">${esc(act)}</i>` : ''}</div>
      ${fuera ? '' : `<div class="la-pend"><span>Pendiente en estas suertes</span>${LAB_LABORES.map(Lb => { const A = L.filter(o => labCosPasa(o, Lb.k) && labPorHacer(labEstado(o, Lb).e));
        return `<button type="button" data-lab-labor="${Lb.k}" style="--c:${Lb.col}" title="Ver ${esc(Lb.n)}">${Lb.ico} ${Lb.c || Lb.n}<b>${msN(sum(A, o => labHa(o, Lb)), 1)} ha</b><small>${A.length} st</small></button>`; }).join('')}</div>`}</div>`; })();
  // De dónde salen los datos: solo en el globo del título (para no llenar la página de texto)
  const origen = !B ? 'Sin Excel de labores pendientes cargado'
    : `${B.sn ? 'Excel' : 'Reporte'} ${B.archivo}${B.hoja ? ` · hoja ${B.hoja}` : ''} (${labF(B.fecha)}): ${nRep} suertes${nMs ? ` + ${nMs} cosechadas según el maestro que el Excel aún no trae` : ''} · ${msN(ha(T), 1)} ha`;
  cont.innerHTML = `
    <div class="lab-top"><div class="sim-tit" title="${esc(origen)}">🚜 Control labores campo${B ? '' : ' <small class="lab-aviso">sin Excel cargado</small>'}${B && B.mod ? `<small class="lab-ver" title="Hora en que se guardó el Excel que muestra el panel">Excel guardado ${labHoraTxt(B.mod)}</small>` : ''}${(labDatos().cana || {}).archivo ? `<small class="lab-ver" title="Último Excel de caña ingresada (báscula) que está usando el panel">🌾 ${esc(labDatos().cana.archivo.replace(/\.xls\w*$/i, ''))}</small>` : ''}</div>
      <div class="lab-acc">${ed ? `<label class="lab-ico" title="Cargar Excel de labores pendientes o de caña ingresada · o un Excel descargado con ⬇️ para restaurar el panel">📂<input type="file" id="lab-archivo" accept=".xlsx,.xls,.xlsm" hidden></label>
        <button type="button" class="lab-ico" data-lab-servidor title="Traer de la carpeta OPERACIONES CAMPO - LEVANTE el último Excel de labores pendientes y el último de caña ingresada">🔄</button>
        <button type="button" class="lab-add-btn" data-lab-add title="Agregar una suerte (por ejemplo, una cosechada hace poco) a mano o desde un Excel">➕ Suerte</button>` : ''}
        <button type="button" class="lab-ico" data-lab-excel title="Descargar en Excel toda la información (suertes, fechas, áreas, contratistas, programación) · sirve de respaldo: con 📂 se vuelve a cargar">⬇️</button></div></div>
    ${cosSel}
    <div class="lab-minis">${kpi}</div>
    <div hidden><!-- reemplazado por 📅 Programación semanal (17 nov 2026) -->
      <div class="sim-card abierta"><div class="sim-card-h" style="cursor:default"><b>📅 Programa de roturación y fertilización</b> <span class="meta">· por semana</span></div>
        <div class="sim-tw"><table class="sim-t"><thead><tr><th>Semana</th>${PROG.map(Lb => `<th class="n">${Lb.ico} ${Lb.n}</th>`).join('')}</tr></thead><tbody>
        ${semanas.map(w => { const s = sem[w], c = k => s[k] ? `${s[k].n} st · <b>${msN(s[k].a, 1)} ha</b>` : '<span class="meta">—</span>';
          return `<tr${w === 'atrasadas' ? ' style="background:#fff7ed"' : ''}><td>${w === 'atrasadas' ? '<b style="color:#c2410c">Atrasadas</b>' : `Semana del ${labF(w)}`}</td>${PROG.map(Lb => `<td class="n">${c(Lb.k)}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${PROG.length + 1}" class="nores">Aún no hay labores programadas.</td></tr>`}</tbody></table></div></div>
    </div>
    <div class="sim-card abierta" id="lab-tabla">
      <div class="lab-barra"><div class="lab-barra-izq">${selector}<div class="lab-estados">${estBtns}</div><span class="lab-cuenta">${ed && LbSel ? '<span class="lab-ley2"><i style="background:#d03b3b"></i>Pendiente <i style="background:#2a78d6"></i>Programada <i style="background:#0ca30c"></i>Ejecutada</span>' : ''}<span title="${esc(`Suertes que muestra la tabla con estos filtros y su área total (no solo lo pendiente).
En total hay ${T.length}: ${nRep} del Excel de labores pendientes${T.filter(o => o.fuente === 'maestro').length ? `, ${T.filter(o => o.fuente === 'maestro').length} cosechadas según el maestro que el Excel aún no trae` : ''}${T.filter(o => o.fuente === 'manual').length ? `, ${T.filter(o => o.fuente === 'manual').length} agregadas a mano` : ''}.${T.some(o => o.cierre) ? `
Cerradas (no suman en proceso): ${T.filter(o => o.cierre).length} suertes · ${msN(ha(T.filter(o => o.cierre)), 1)} ha. Se ven con el botón «🔒 Cerradas».` : ''}`)}">${L.length} suertes ${labE.estado === 'cerrada' ? 'cerradas' : 'en proceso'} · ${msN(ha(L), 1)} ha de área</span></span></div>${flash}</div>
      <div class="lab-filtros">
        ${fx('txt', `<input id="lab-txt" class="pr-buscar" placeholder="🔎 Buscar suerte, hacienda o variedad…" value="${esc(labE.txt)}">`)}
        ${fx('zona', `<select id="lab-zona" class="${labE.zona ? 'on' : ''}">${opt('', 'Zona', labE.zona)}${opt('1', 'Zona 1', labE.zona)}${opt('2', 'Zona 2', labE.zona)}</select>`)}
        ${fx('hac', `<select id="lab-hac" class="${labE.hac ? 'on' : ''}">${opt('', 'Hacienda', labE.hac)}${hacs.map(h => opt(h, msHacN(h), labE.hac)).join('')}</select>`)}
        ${fx('edad', `<select id="lab-edad" class="${labE.edad ? 'on' : ''}" title="Edad: días después de cosecha">${opt('', 'Edad (todas)', labE.edad)}${LAB_EDADES.map(([v, t]) => opt(v, `${t} (${edN(v)})`, labE.edad)).join('')}</select>`)}
        ${fx('desp', `<select id="lab-desp" class="${labE.desp ? 'on' : ''}" title="Despaje: ver solo las despajadas o las que faltan por despajar">${opt('', 'Despaje (todas)', labE.desp || '')}${opt('si', `🍂 Despajadas (${T.filter(o => !o.cierre && labDespajada(o)).length})`, labE.desp || '')}${opt('no', `Sin despajar (${T.filter(o => !o.cierre && !labDespajada(o)).length})`, labE.desp || '')}</select>`)}
        ${fx('ferti', `<select id="lab-ferti" class="${labE.ferti ? 'on' : ''}" title="Fertirrío: cuáles suertes tienen, cuáles no y cuáles faltan por marcar">${opt('', 'Fertirrío (todas)', labE.ferti)}${opt('si', `💧 Con fertirrío (${ftN('si')})`, labE.ferti)}${opt('no', `Sin fertirrío (${ftN('no')})`, labE.ferti)}${opt('sd', `Sin marcar (${ftN('sd')})`, labE.ferti)}</select>`)}
        ${!LbSel || LAB_ROT.includes(LbSel.k) ? (() => { const otros = [...new Set(T.flatMap(o => LAB_LABORES.filter(L => LAB_ROT.includes(L.k)).flatMap(L => labImpls(o, L))))].filter(v => !LAB_IMPL.includes(v)).sort();
          return fx('impl', `<select id="lab-impl" title="Implemento de roturación: el anotado en la ficha o, si no hay, el de la labor (1ra = Convencional, 2da = Triple, única = Subesca)" class="${labE.impl ? 'on' : ''}">${opt('', 'Implemento', labE.impl || '')}${[...LAB_IMPL, ...otros].map(v => opt(v, v, labE.impl || '')).join('')}${opt('__sin', 'Sin implemento anotado', labE.impl || '')}</select>`); })() : ''}
        <button type="button" class="lab-limpiar" data-lab-limpia="*" ${LAB_FILTROS.some(k => labE[k]) ? '' : 'disabled'} title="Quita todos los filtros de esta fila (búsqueda, zona, hacienda, edad, despaje, fertirrío e implemento)">🧹 Borrar filtros</button>
        <select id="lab-orden" title="Orden">${opt('corte', 'Días después de cosecha: mayor a menor', labE.orden)}${opt('nuevas', 'Días después de cosecha: menor a mayor', labE.orden)}${opt('excel', 'Orden del Excel', labE.orden)}${opt('hac', 'Por hacienda', labE.orden)}${opt('area', 'Por área', labE.orden)}</select>
        <button type="button" class="lab-ind-btn" data-lab-ind title="Gráficos de lo que muestra la tabla (con estos filtros)">📊 Indicadores</button>
        <button type="button" class="lab-ind-btn lab-rm-btn" data-lab-rm title="Qué suertes deben quedar fertilizadas este mes (más de ${LAB_RUTA_DIAS} días después de cosecha) y cuáles van para el siguiente (0 a ${LAB_RUTA_DIAS})">🗓️ Ruta por mes</button>
        <button type="button" class="lab-ind-btn lab-rp-btn" data-lab-rp title="Todo lo realizado y lo pendiente por labor, con fechas y si fue oportuna o tardía (con Excel)">📋 Realizado y pendiente</button>
        <button type="button" class="lab-ind-btn lab-ab-btn" data-lab-ab title="Para cuántas hectáreas y días alcanzan los bultos de abono disponibles, repartidos por zona según el área pendiente de fertilizar">🌱 Abono</button>
        <button type="button" class="lab-ind-btn lab-ev-btn" data-lab-ev title="Calibración de los equipos de fertilización granulada: desviación por surco y kg/ha descargados">🧪 Evaluaciones</button>
        <button type="button" class="lab-ind-btn lab-pr-btn" data-lab-pres title="Presentación de cómo van las labores (con los filtros de zona, hacienda y búsqueda): se abre aquí y se descarga en PowerPoint para editarla">📽️ Presentación</button>
        <button type="button" class="lab-pg-btn" data-lab-pg title="Suertes enviadas a la programación de la semana: labor, contratista, área y día">📅 Programación semanal <b>${(labProg()[semPg] || []).length}</b></button></div>
      ${ed ? `<details class="lab-prog"><summary>⚡ En bloque <span class="meta">· programar o marcar las suertes de la tabla</span></summary>
        <div>Fecha <input type="date" id="lab-pf" value="${esc(labE.progFecha || hoy)}"> <span class="meta">Programar:</span>
          ${PROG.filter(Lb => !LbSel || Lb === LbSel).map(Lb => { const n = labBloque(L, Lb, 'p').length; return `<button type="button" class="plegar-todo" data-lab-bloque="${Lb.k}|p" ${n ? '' : 'disabled'}>${Lb.ico} ${Lb.n} (${n})</button>`; }).join('') || '<span class="meta">—</span>'}
          <span class="meta">Marcar como hechas:</span>
          ${LAB_LABORES.filter(Lb => !LbSel || Lb === LbSel).map(Lb => { const n = labBloque(L, Lb, 'r').length; return `<button type="button" class="plegar-todo" data-lab-bloque="${Lb.k}|r" ${n ? '' : 'disabled'}>✓ ${Lb.n} (${n})</button>`; }).join('')}</div></details>` : ''}
      <div class="sim-tw" style="max-height:640px">${tabla}</div></div>
    ${ed ? `<div class="sim-card"><div class="sim-card-h"><b>⚙️ Parámetros</b> <span class="meta">· ventanas en días después del corte</span></div><div class="sim-card-b lab-par">
      <label>Del maestro, cosechadas en los últimos<input type="number" min="15" max="365" data-lab-par="dias" value="${P.dias}"> días</label>
      ${LAB_LABORES.map(Lb => `<label>${Lb.ico} ${Lb.n}: del día<input type="number" min="0" max="365" data-lab-par="${Lb.k}|0" value="${P[Lb.k][0]}">al<input type="number" min="0" max="365" data-lab-par="${Lb.k}|1" value="${P[Lb.k][1]}"></label>`).join('')}
      <button type="button" class="plegar-todo" data-lab-par-def>↺ Valores por defecto</button>
      ${B ? '<button type="button" class="plegar-todo" data-lab-quitar title="Quitar el Excel cargado (quedan solo las cosechadas según el maestro)">✕ Quitar Excel</button>' : ''}</div></div>` : ''}`;
  if (labE.ficha) labFicha(labE.ficha);
  if (ed && !labRevisado) { labRevisado = true; labDesdeServidor(true); labCanaDesdeServidor(true); }
}
const labCargaHTML = () => `<div class="lab-carga"><span>📥 Labores pendientes (Excel «Maestro Suertes y labores pendientes», hoja <b>Hoja1 (2)</b>):</span>
  <label class="plegar-todo pt-file">📂 Cargar Excel…<input type="file" id="lab-archivo" accept=".xlsx,.xls,.xlsm" hidden></label>
  <button type="button" class="plegar-todo" data-lab-servidor title="El más reciente de Documents\\OPERACIONES CAMPO - LEVANTE">🔄 Traer el último de la carpeta</button>
  ${labReporte() ? '<button type="button" class="plegar-todo" data-lab-quitar title="Quitar el Excel cargado (quedan solo las cosechadas según el maestro)">✕ Quitar Excel</button>' : ''}</div>`;

// ── Lectura del Excel ──
// Busca la hoja: primero «Hoja1 (2)» (labores pendientes del maestro: SUERTE + 1ra + 2da + abono), luego BD (reporte
// anterior). El libro del maestro pesa varios MB: se lee solo el encabezado de cada hoja candidata y después la elegida.
const labEsSN = r => r.some(c => norm(c) === 'SUERTE') && r.some(c => /^1RA\b/.test(norm(c))) && r.some(c => /^(ABONO|FERTILIZ)/.test(norm(c))) && !r.some(c => /AREA TOTAL/.test(norm(c)));
const labEsBD = r => r.some(c => norm(c) === 'SUERTE') && r.some(c => /AREA TOTAL/.test(norm(c)));
function labLeerReporte(X, buf, archivo, fechaArchivo){
  const nombres = X.read(buf, {type:'array', bookSheets:true}).SheetNames;
  const pri = n => /^hoja\s*1\s*\(2\)$/i.test(n.trim()) ? 0 : /^bd$/i.test(n.trim()) ? 1 : /\(\d+\)|pend|labor|bd|base/i.test(n) ? 2 : /^hoja/i.test(n) ? 3 : /maestro|^td |semanas/i.test(n) ? 9 : 5;
  for (const n of [...nombres].sort((a, b) => pri(a) - pri(b))) {
    const h = X.read(buf, {type:'array', sheets:n, sheetRows:12}).Sheets[n]; if (!h) continue;
    const F0 = X.utils.sheet_to_json(h, {header:1, raw:true, defval:''});
    const sn = F0.findIndex(labEsSN), bd = F0.findIndex(labEsBD);
    if (sn < 0 && bd < 0) continue;
    const F = X.utils.sheet_to_json(X.read(buf, {type:'array', sheets:n}).Sheets[n], {header:1, raw:true, defval:''});
    return sn >= 0 ? labLeerSN(F, sn, n, archivo, fechaArchivo) : labLeerBD(F, bd, archivo, fechaArchivo);
  }
  throw new Error('No encontré la hoja de labores pendientes (Hoja1 (2) con SUERTE, 1ra, 2da y abono, o la hoja BD)');
}
// Fecha de Excel (número de serie, dd/mm/aaaa o AAAA-MM-DD) → AAAA-MM-DD
function labFechaXL(v){
  if (typeof v === 'number' && v > 20000) return labISO(new Date(Math.round((v - 25569) * 864e5) + new Date().getTimezoneOffset() * 6e4));
  const s = String(v ?? '').trim(); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}
// Hoja1 (2): una fila por suerte con s/n en 1ra, 2da y abono
function labLeerSN(F, iH, hoja, archivo, fechaArchivo){
  const H = F[iH].map(c => norm(c)), col = re => H.findIndex(h => re.test(h));
  const C = {s:col(/^SUERTE$/), z:col(/^ZONA$/), za:col(/^ZONA AGRO/), uso:col(/^USO/), fs:col(/SIEMBRA/), fc:col(/ULTIMO CORTE|ULT CORTE|FECHA (DE )?CORTE/),
    nc:col(/NUMERO DE CORTE|^N CORTE|^CORTE$/), v:col(/^VARIEDAD/), a:col(/^AREA/), r1:col(/^1RA\b/), r2:col(/^2DA\b/), fe:col(/^(ABONO|FERTILIZ)/), par:col(/^PARCIAL/)};
  // Fecha del archivo: la del nombre (… 6-11-2026.xlsx o AAAA-MM-DD) o la de la última modificación
  const m1 = /(\d{4})-(\d{2})-(\d{2})/.exec(archivo || ''), m2 = /(\d{1,2})-(\d{1,2})-(\d{4})/.exec(archivo || '');
  const fRep = m1 ? m1[0] : m2 ? `${m2[3]}-${m2[2].padStart(2, '0')}-${m2[1].padStart(2, '0')}` : (fechaArchivo || labHoy()).slice(0, 10);
  const num = v => v === '' || v == null ? null : isNaN(+String(v).replace(',', '.')) ? null : +String(v).replace(',', '.');
  const SN = v => { const t = norm(v); return t === 'S' || t === 'SI' || t === 'X' ? 's' : t === 'N' || t === 'NO' ? 'n' : undefined; };
  const filas = [], vistas = new Set();
  F.slice(iH + 1).forEach(r => { const s = frCodSuerte(r[C.s]); if (!s) return;
    const fs = C.fs >= 0 ? labFechaXL(r[C.fs]) : null, fc = C.fc >= 0 ? labFechaXL(r[C.fc]) : null;
    const f = [fs, fc].filter(Boolean).sort().pop(); if (!f) return;
    if (vistas.has(s + '|' + f)) return; vistas.add(s + '|' + f);
    const t = i => { if (i < 0) return undefined; const v = String(r[i] ?? '').trim(); return v && !/^total\b/i.test(v) ? v : undefined; };
    const o = {s, sn:1, z:num(r[C.z]) ?? undefined, za:t(C.za), uso:t(C.uso), a:num(r[C.a]) || 0, f, fs:fs || undefined, fc:fc || undefined,
      nc:C.nc >= 0 ? num(r[C.nc]) ?? undefined : undefined, v:t(C.v), r1:C.r1 >= 0 ? SN(r[C.r1]) : undefined, r2:C.r2 >= 0 ? SN(r[C.r2]) : undefined,
      fe:C.fe >= 0 ? SN(r[C.fe]) : undefined, par:C.par >= 0 ? num(r[C.par]) || undefined : undefined};
    Object.keys(o).forEach(k => o[k] === undefined && delete o[k]);
    filas.push(o); });
  if (!filas.length) throw new Error(`La hoja ${hoja} no trae suertes`);
  return {archivo, hoja, fecha:fRep, sn:1, filas};
}
// Reporte anterior (labores_pendientes_AAAA-MM-DD.xlsx, hoja BD)
function labLeerBD(F, iH, archivo, fechaArchivo){
  const H = F[iH].map(c => norm(c)), col = re => H.findIndex(h => re.test(h));
  const C = {z:col(/^ZONA$/), za:col(/ZONA.?AGRO/), s:col(/^SUERTE$/), a:col(/AREA.?TOTAL/), f:col(/FECHA/), d:col(/^DIAS$/),
    r1:col(/^1RA LABOR.*AREA/), i1:col(/^1RA LABOR.*IMPLEMENTO/), c1:col(/^1RA LABOR.*CONTRATISTA/),
    r2:col(/^2DA LABOR.*AREA/), i2:col(/^2DA LABOR.*IMPLEMENTO/), c2:col(/^2DA LABOR.*CONTRATISTA/),
    fe:col(/FERTILIZ.*AREA/), cf:col(/FERTILIZ.*CONTRATISTA/), t:col(/TIPO/)};
  // Si los encabezados cambian, las áreas están en H (1ra roturación), K (2da roturación) y N (fertilización)
  if (C.r1 < 0) C.r1 = 7; if (C.r2 < 0) C.r2 = 10; if (C.fe < 0) C.fe = 13;
  if (C.s < 0 || C.d < 0 && C.f < 0) throw new Error('Faltan las columnas Suerte y Días (o Fecha Inicio)');
  // Fecha del reporte: la del nombre del archivo (labores_pendientes_2026-11-05) o la del archivo
  const mf = /(\d{4})-(\d{2})-(\d{2})/.exec(archivo || ''), fRep = mf ? mf[0] : (fechaArchivo || labHoy()).slice(0, 10);
  const num = v => v === '' || v == null ? null : isNaN(+String(v).replace(',', '.')) ? null : +String(v).replace(',', '.');
  const fechaDe = (dias, v) => { if (dias != null) return labMenos(fRep, dias);
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(v).trim()); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (typeof v === 'number' && v > 30000) return labISO(new Date(Math.round((v - 25569) * 864e5) + new Date().getTimezoneOffset() * 6e4)); return null; };
  const filas = [];
  F.slice(iH + 1).forEach(r => { const s = frCodSuerte(r[C.s]); if (!s) return;
    const dias = C.d >= 0 ? num(r[C.d]) : null, f = fechaDe(dias, C.f >= 0 ? r[C.f] : ''); if (!f) return;
    const t = i => { if (i < 0) return undefined; const v = String(r[i] ?? '').trim(); return v && v !== '0' ? v : undefined; };
    const o = {s, z:num(r[C.z]) ?? undefined, za:t(C.za), a:num(r[C.a]) || 0, f, r1:C.r1 >= 0 ? num(r[C.r1]) : null, r2:C.r2 >= 0 ? num(r[C.r2]) : null, fe:C.fe >= 0 ? num(r[C.fe]) : null,
      tipo:t(C.t), i1:t(C.i1), c1:t(C.c1), i2:t(C.i2), c2:t(C.c2), cf:t(C.cf)};
    Object.keys(o).forEach(k => o[k] === undefined && delete o[k]);
    filas.push(o); });
  if (!filas.length) throw new Error('La hoja BD no trae suertes');
  return {archivo, fecha:fRep, filas};
}
function labAplicar(R){
  modCambio(() => { DB.levante = R; });
  if (R.sn) { const c = (k, v) => R.filas.filter(f => f[k] === v).length;
    toast(`🚜 ${R.filas.length} suertes de ${R.hoja} · pendientes (n): 1ra roturación ${c('r1', 'n')} · 2da ${c('r2', 'n')} · fertilización ${c('fe', 'n')} · recuerda 🚀 Publicar`); return; }
  const pend = k => sum(R.filas, f => f[k] > 0 ? f[k] : 0);
  toast(`🚜 Reporte cargado: ${R.filas.length} cortes · pendiente 1ra ${msN(pend('r1'), 1)} ha · 2da ${msN(pend('r2'), 1)} ha · fertilización ${msN(pend('fe'), 1)} ha · recuerda 🚀 Publicar`);
}
// Hora local del archivo (AAAA-MM-DDTHH:MM:SS): se guarda en DB.levante.mod para saber si el Excel de la carpeta cambió
// «16 nov 2026, 9:09 p. m.» a partir de AAAA-MM-DDTHH:MM
const labHoraTxt = iso => { const h = +String(iso).slice(11, 13), m = String(iso).slice(14, 16); return `${labF(iso)}${m ? `, ${h % 12 || 12}:${m} ${h < 12 ? 'a. m.' : 'p. m.'}` : ''}`; };
const labHoraISO = d => `${labISO(d)}T${[d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')}`;
function labCargarArchivo(file){
  if (!file) return; toast(`⏳ Leyendo ${file.name}…`);
  Promise.all([cargarXLSX(), file.arrayBuffer()]).then(([X, buf]) => {
    // ¿Es un Excel descargado con ⬇️ (trae la hoja «Respaldo»)? Entonces se restaura el panel completo
    let R = null; try { R = labLeerRespaldo(X, X.read(buf, {type:'array', sheets:['Respaldo']})); } catch (e) { R = null; }
    if (R) { labRestaurar(R, file.name); return; }
    const mod = labHoraISO(new Date(file.lastModified)); let rep;
    // ¿Es el Excel diario de caña ingresada (báscula)? También se carga por aquí
    try { rep = labLeerReporte(X, buf, file.name, mod.slice(0, 10)); }
    catch (e) { let C = null; try { C = labCanaLeer(X, buf, file.name); } catch (e2) { throw new Error('Este Excel no es ni el de labores pendientes (hoja «Hoja1 (2)» o «BD») ni el de caña ingresada (hoja «SUERTES»)'); }
      labCanaAplicar(Object.assign(C, {mod})); return; }
    labAplicar(Object.assign(rep, {mod})); }).catch(e => toast('⚠ ' + (e.message || e)));
}
// auto = true: solo pregunta la hora del Excel de la carpeta y lo trae si es otro archivo o se guardó después del cargado
// (al abrir el panel en modo editor, al recargar la página y al volver a la pestaña); sin avisos si el servidor no está
let labRevisado = false, labTrayendo = false;
function labDesdeServidor(auto){
  if (labTrayendo) return; const H = {cache:'no-store', headers:{'X-Comite':'1'}};
  const traer = () => { labTrayendo = true; const antes = labReporte();
    return fetch(API_BASE + 'api/levante', H).then(r => { if (!r.ok) return r.json().then(j => { throw new Error(j.error || 'No se pudo traer'); });
      const nom = decodeURIComponent(r.headers.get('X-Archivo') || 'reporte.xlsx'), fh = r.headers.get('X-Fecha') || '';
      return Promise.all([cargarXLSX(), r.arrayBuffer()]).then(([X, buf]) => {
        // Mismo archivo y misma hora de guardado: los cambios hechos en Excel aún no se han guardado
        if (!auto && antes && antes.archivo === nom && antes.mod === fh.slice(0, 19)) {
          toast(`ℹ️ El Excel de la carpeta no ha cambiado: sigue guardado el ${labHoraTxt(antes.mod)} · Si hiciste cambios, guárdalo en Excel (Ctrl+G) y vuelve a tocar 🔄`, 9000); return; }
        labAplicar(Object.assign(labLeerReporte(X, buf, nom, fh.slice(0, 10)), {mod:fh.slice(0, 19)})); }); })
      .finally(() => { labTrayendo = false; }); };
  if (!auto) { toast('⏳ Buscando el último Excel de labores pendientes…');
    return traer().catch(e => toast('⚠ ' + (e.message === 'Failed to fetch' ? 'El servidor de este PC no responde' : e.message || e))); }
  fetch(API_BASE + 'api/levante?info=1', H).then(r => r.ok ? r.json() : null).then(info => {
    if (!info || !info.ok) return; const B = labReporte();
    if (B && B.archivo === info.archivo && B.mod && B.mod >= String(info.fecha).slice(0, 19)) return;
    toast(`🔄 El Excel ${info.archivo} cambió (guardado ${labF(info.fecha)} ${String(info.fecha).slice(11, 16)}): actualizando…`);
    return traer();
  }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && vistaActual === 'lab' && MODO_EDICION) { labDesdeServidor(true); labCanaDesdeServidor(true); } });

// Cambios (solo en modo editor): fechas por suerte y labor, programación en bloque y parámetros
// 🚫 Quitar una suerte del control (desde la tabla o la ficha)
function labQuitarCtrl(key){
  if (!MODO_EDICION) return; const s = key.split('|')[0];
  const m = prompt(`¿Retirar la suerte ${s} del control de labores?\n\nNo cuenta en pendientes, cerradas ni indicadores, y sale de la programación pendiente. Se puede devolver desde «🚫 Retiradas».\n\nMotivo (opcional):`, 'No se le van a hacer labores');
  if (m === null) return;
  if (labE.ficha === key) { labFichaEl().innerHTML = ''; labE.ficha = null; labE.sucio = false; }
  modCambio(() => { labSet(key, 'quitar', 'f', labHoy()); labSet(key, 'quitar', 'm', m.trim() || 'No se le van a hacer labores');
    const P = (DB.labores || {}).prog || {}; Object.keys(P).forEach(w => { P[w] = P[w].filter(r => r.key !== key || r.ok); if (!P[w].length) delete P[w]; }); });
  toast(`🚫 ${s} retirada del control · recuerda 🚀 Publicar`);
}
function labSet(key, k, campo, valor){
  const D = DB.labores = DB.labores || {params:{}, reg:{}}; D.reg = D.reg || {};
  const r = D.reg[key] = D.reg[key] || {}, x = r[k] = r[k] || {};
  if (valor) x[campo] = valor; else delete x[campo];
  if (campo === 'tiene' && valor === 'no') delete x.r;            // si no la tiene, no puede estar hecha
  if (campo === 'tiene' && valor === 'si' && x.p && !x.r) { x.r = x.p; delete x.p; }   // la programada pasa a hecha
  // 1ra roturación realizada con Convencional (o sin implemento): la 2da queda pendiente con Triple si no tiene implemento
  if (k === 'rotur' && (campo === 'r' || campo === 'tiene' || campo === 'impl') && (x.r || x.tiene === 'si') && x.unica !== 'si' && (!x.impl || x.impl === 'Convencional')) {
    const x2 = r.rotur2 = r.rotur2 || {}; if (!x2.impl && !x2.r) x2.impl = 'Triple'; }
  if (!Object.keys(x).length) delete r[k]; if (!Object.keys(r).length) delete D.reg[key];
  labLimpiar(D);
}
function labPoner(key, k, campo, valor){ modCambio(() => labSet(key, k, campo, valor)); }
// Botones Programada / Realizada de la tabla. Programada: pone la fecha de hoy como programada (quita «realizada»).
// Realizada: la da por hecha hoy (si estaba programada, toma esa fecha). Tocar el que ya está activo lo quita;
// si estaba realizada según el Excel (S), queda como «no la tiene» (pendiente).
function labMarcar(key, k, que){
  const o = labSuertes().find(y => y.key === key); if (!o) return;
  const L = LAB_LABORES.find(x => x.k === k), e = labEstado(o, L).e, hoy = labHoy(), r = o.reg[k] || {};
  modCambio(() => {
    if (que === 'p') {
      if (e === 'programada' || e === 'atrasada') { labSet(key, k, 'p', ''); return; }
      labSet(key, k, 'r', ''); if (r.tiene === 'si') labSet(key, k, 'tiene', '');
      if (labEstado(Object.assign({}, o, {reg:(DB.labores.reg || {})[key] || {}}), L).e === 'hecha') labSet(key, k, 'tiene', 'no');
      labSet(key, k, 'p', hoy);
    } else {
      if (e === 'hecha') { labSet(key, k, 'r', ''); labSet(key, k, 'tiene', '');
        if (labEstado(Object.assign({}, o, {reg:(DB.labores.reg || {})[key] || {}}), L).e === 'hecha') labSet(key, k, 'tiene', 'no'); return; }
      labSet(key, k, 'tiene', 'si'); const x = ((DB.labores.reg || {})[key] || {})[k] || {}; if (!x.r) labSet(key, k, 'r', hoy);
    }
  });
}

// ── Selección de varias suertes (Ctrl+clic / Shift+clic, como en Excel) ──
// Con la selección: la ficha 📝 anota lo mismo en todas; Programada / Ejecutada y 📤 Enviar se aplican a todas
const labSel = new Set(); let labSelUlt = null;
function labSelClic(tr, rango){
  const key = tr.dataset.labKey;
  if (rango && labSelUlt) { const filas = [...tr.closest('tbody').querySelectorAll('tr[data-lab-key]')], i0 = filas.findIndex(f => f.dataset.labKey === labSelUlt), i1 = filas.indexOf(tr);
    if (i0 >= 0) filas.slice(Math.min(i0, i1), Math.max(i0, i1) + 1).forEach(f => labSel.add(f.dataset.labKey)); else labSel.add(key); }
  else if (labSel.has(key)) labSel.delete(key); else labSel.add(key);
  labSelUlt = key;
  document.querySelectorAll('#labores tr[data-lab-key]').forEach(f => f.classList.toggle('lab-sel', labSel.has(f.dataset.labKey)));
  labSelBarra();
}
function labSelLimpiar(){ labSel.clear(); labSelUlt = null; document.querySelectorAll('#labores tr.lab-sel').forEach(f => f.classList.remove('lab-sel')); labSelBarra(); }
function labSelBarra(){
  let b = document.getElementById('lab-selbar');
  if (!b) { b = document.createElement('div'); b.id = 'lab-selbar'; document.body.appendChild(b);
    b.addEventListener('click', e => { const t = e.target;
      if (t.closest('[data-sel-x]')) { labSelLimpiar(); return; }
      if (t.closest('[data-sel-ficha]')) { const vivas = new Set(labSuertes().map(o => o.key)), K = [...labSel].filter(k => vivas.has(k)); if (!K.length) return;
        labE.multi = K; labFicha(K[0]); return; }
      if (t.closest('[data-sel-env]')) { const Ls = labSelLb(); [...labSel].forEach(k => labEnviar(k, Ls ? Ls.k : null)); } }); }
  // La selección vale solo en modo editor y para suertes que siguen en el control
  if (!MODO_EDICION || !labSel.size || location.hash !== '#labores') { b.innerHTML = ''; return; }
  const T = labSuertes().filter(o => labSel.has(o.key)), ha = sum(T, o => +o.x.area || 0);
  b.innerHTML = `<div class="lab-selbar"><b>✓ ${labSel.size} suerte${labSel.size === 1 ? '' : 's'} seleccionada${labSel.size === 1 ? '' : 's'}</b> <span>${msN(ha, 2)} ha</span>
    <button type="button" data-sel-ficha title="Abre la ficha: lo que anotes (contratista, implemento, producto, fechas…) queda igual en todas">📝 Ficha para todas</button>
    <button type="button" data-sel-env title="Envía todas a la programación semanal">📤 Enviar todas</button>
    <button type="button" class="x" data-sel-x title="Quitar la selección (Esc)">✕</button>
    <small>Ctrl+clic agrega o quita · Shift+clic selecciona un rango · Programada / Ejecutada en una seleccionada se aplica a todas</small></div>`;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !labE.ficha && labSel.size && !document.querySelector('#lab-pg .ms-fondo')) labSelLimpiar(); });
window.addEventListener('hashchange', () => labSelBarra());

// ── Ficha de labores de una suerte (📝): roturación y fertilización ──
// Se dibuja en su propio contenedor (fuera de #labores) para que no se cierre al guardar; la tabla se redibuja al cerrar.
const labFichaEl = () => { let el = document.getElementById('lab-ficha'); if (!el) { el = document.createElement('div'); el.id = 'lab-ficha'; document.body.appendChild(el); } return el; };
// Valores ya escritos en todas las fichas (para sugerir contratistas, implementos y productos)
function labSugerencias(campo){
  const S = new Set(campo === 'impl' ? LAB_IMPL : []);
  Object.values(labDatos().reg || {}).forEach(r => Object.values(r).forEach(x => x && x[campo] && S.add(x[campo])));
  return [...S].sort((a, b) => a.localeCompare(b));
}
function labFicha(key){
  const el = labFichaEl(), o = labSuertes().find(y => y.key === key);
  if (!o) { el.innerHTML = ''; labE.ficha = null; return; }
  const cuerpo0 = el.querySelector('.ms-cuerpo'), sc = labE.ficha === key && cuerpo0 ? cuerpo0.scrollTop : 0;   // altura donde se estaba editando
  if (labE.ficha !== key) labE.otro = {};   // «Otro contratista» abierto, por labor, solo mientras se edita esta ficha
  labE.ficha = key;
  const ed = MODO_EDICION, dis = ed ? '' : 'disabled', R = o.reg, rot = R.rotur || {}, rot2 = R.rotur2 || {}, fer = R.fert || {}, nota = R.nota || {};
  const L = k => LAB_LABORES.find(x => x.k === k);
  const exc = k => { if (!o.bd) return '<span class="lf-ex">No viene en el Excel</span>';
    const b = o.bd.sn ? ({s:'hecha', n:'pend'})[o.bd[L(k).bd]] || 'sindato' : labBD(o, L(k));   // lo que dice la casilla, tal cual
    return `<span class="lf-ex ${b}">Excel: ${b === 'hecha' ? 'S (la tiene)' : b === 'pend' ? 'N (no la tiene)' : 'sin dato'}</span>`; };
  const seg = (k, campo, val, ops) => `<span class="lf-seg">${ops.map(([v, t]) => `<button type="button" ${dis} class="${val === v ? 'on' : ''}" data-lf="${k}|${campo}|${v}" title="${val === v ? 'Tocar otra vez para quitar la respuesta' : ''}">${t}</button>`).join('')}</span>`;
  const SINO = [['si', 'Sí'], ['no', 'No']];
  const txt = (k, campo, val, ph, lista) => `<input type="text" ${dis} data-lft="${k}|${campo}" value="${esc(val || '')}" placeholder="${ph}"${lista ? ` list="lf-dl-${lista}"` : ''}>`;
  // Fecha: si ya la tiene es la fecha en que se hizo (r); si no, la fecha programada (p)
  const fecha = (k, x) => x.tiene === 'si' || x.r ? `<label>Fecha en que se hizo<input type="date" ${dis} data-lft="${k}|r" value="${esc(x.r || '')}">${(() => { const op = labOport(o, L(k)); return op ? `<small class="lf-op ${op.tarde ? 'tarde' : 'ok'}" title="Ventana de ${L(k).n.toLowerCase()}: hasta el día ${op.fin} después del corte (Parámetros)">${op.tarde ? '⏰' : '✓'} ${op.n} · a los ${op.d} días</small>` : ''; })()}</label>`
    : `<label>Fecha programada<input type="date" ${dis} data-lft="${k}|p" value="${esc(x.p || '')}"></label>`;
  // Evaluación de la condición del suelo en la labor: Friable / Húmedo (tocar otra vez para quitar)
  const suelo = (k, x) => `<div class="lf-q lf-suelo">Condición del suelo ${seg(k, 'suelo', x.suelo, [['friable', '🟫 Friable'], ['humedo', '💧 Húmedo']])}</div>`;
  const estado = k => { const s = labEstado(o, L(k)), E = LAB_EST[s.e]; return `<span class="lab-chip" style="color:${E.col};background:${E.bg}" title="${esc(s.t)}">${s.n || E.n}</span>`; };
  // Contratista: lista fija (LAB_CONTR) + «Otro…» que abre un campo para escribirlo
  // Con reparto por contratista, el contratista y el área se anotan en el bloque «Reparto por contratista»
  const conRep = x => (x.tiene === 'si' || !!x.r) && Array.isArray(x.rep);
  const multi = labE.multi && labE.multi.length > 1 ? labE.multi : null;
  const rep = (k, x) => { if (multi || !(x.tiene === 'si' || x.r)) return '';
    if (!Array.isArray(x.rep)) return ed ? `<div class="lf-rep-add"><button type="button" class="plegar-todo" data-lfr-ini="${k}">👥 La hicieron varios contratistas: repartir el área</button></div>` : '';
    const R = x.rep, tot = sum(R, p => +p.ha || 0), ar = +o.x.area || 0;
    // Implemento (roturación) o producto (fertilización) de cada parte: los parciales suelen hacerse con implementos distintos
    const impRep = (i, p) => k === 'fert' ? `<input type="text" class="lf-rep-im" ${dis} data-lfr="${k}|${i}|pr" value="${esc(p.pr || '')}" placeholder="Producto o mezcla" list="lf-dl-prod" title="Producto o mezcla que se aplicó en esta parte">`
      : `<select class="lf-rep-im" ${dis} data-lfr="${k}|${i}|i" title="Implemento con que se hizo esta parte"><option value="">— Implemento —</option>${[...LAB_IMPL, ...(p.i && !LAB_IMPL.includes(p.i) ? [p.i] : [])].map(n => `<option ${p.i === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__otro">Otro…</option></select>`;
    const sel = (i, c) => `<select ${dis} data-lfr="${k}|${i}|c"><option value="">— Contratista —</option>${[...LAB_CONTR, ...(c && !LAB_CONTR.includes(c) ? [c] : [])].map(n => `<option ${c === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__otro">Otro…</option></select>`;
    return `<div class="lf-rep"><div class="lf-rep-t">👥 Reparto por contratista <small>${msN(tot, 2)} de ${msN(ar, 2)} ha${tot > 0 && tot < ar - 0.005 ? ' · parcial' : tot > ar + 0.005 ? ' · ⚠ pasa el área de la suerte' : ''}</small></div>
      ${R.map((p, i) => `<div class="lf-rep-f">${sel(i, p.c)}<span class="lf-ha"><input type="number" inputmode="decimal" step="0.01" min="0" ${dis} data-lfr="${k}|${i}|ha" value="${esc(p.ha ?? '')}" placeholder="0,00"> ha</span><input type="date" class="lf-rep-fe" ${dis} data-lfr="${k}|${i}|f" value="${esc(p.f || '')}" title="Fecha en que este contratista hizo su parte">${impRep(i, p)}${ed ? `<button type="button" class="lf-rep-x" data-lfr-x="${k}|${i}" title="Quitar este contratista">🗑</button>` : ''}</div>`).join('')}
      ${ed ? `<button type="button" class="plegar-todo" data-lfr-add="${k}">➕ Otro contratista</button>` : ''}</div>`; };
  const contr = (k, x, etiqueta) => { if (conRep(x)) return ''; const otro = (labE.otro || {})[k] || !!(x.contr && !LAB_CONTR.includes(x.contr));
    return `<label>${etiqueta || 'Contratista'}<select ${dis} data-lfc="${k}"><option value="">— Elegir —</option>${LAB_CONTR.map(c => `<option ${x.contr === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__otro" ${otro ? 'selected' : ''}>Otro…</option></select>
      ${otro ? txt(k, 'contr', LAB_CONTR.includes(x.contr) ? '' : x.contr, 'Escribe el contratista', 'contr') : ''}</label>`; };
  // Área realizada (cuando ya la tiene): total = área del maestro; parcial = escribirla (trae la «parcial (ha)» del Excel)
  // Sin hacer todavía: área a programar (pat/pha) · total = toda la suerte; parcial = las hectáreas que se van a hacer
  const area = (k, x) => conRep(x) ? '' : !(x.tiene === 'si' || x.r) ? (x.tiene === 'no' || x.p || x.pat ? `<div class="lf-q lf-area">Área a programar ${seg(k, 'pat', x.pat || 'total', [['total', `Total · ${msN(o.x.area, 2)} ha`], ['parcial', 'Parcial']])}
    ${x.pat === 'parcial' ? `<span class="lf-ha"><input type="number" inputmode="decimal" step="0.01" min="0" ${dis} data-lft="${k}|pha" value="${esc(x.pha ?? '')}" placeholder="0,00"> ha</span>` : ''}</div>` : '')
    : `<div class="lf-q lf-area">Área realizada ${seg(k, 'at', x.at || 'total', [['total', `Total · ${msN(o.x.area, 2)} ha`], ['parcial', 'Parcial']])}
    ${x.at === 'parcial' ? `<span class="lf-ha"><input type="number" inputmode="decimal" step="0.01" min="0" ${dis} data-lft="${k}|ha" value="${esc(x.ha ?? o.x.par ?? '')}" placeholder="0,00"> ha</span>${o.x.par ? `<small class="meta">parcial del Excel: ${msN(o.x.par, 2)} ha</small>` : ''}` : ''}</div>`;
  // Implemento: lista (Convencional, Subesca, Triple) + «Otro…» que abre un campo para escribirlo
  const implSel = (k, x) => { const otro = (labE.otro || {})[k + ':impl'] || !!(x.impl && !LAB_IMPL.includes(x.impl));
    return `<label>Implemento<select ${dis} data-lfi="${k}"><option value="">— Elegir —</option>${LAB_IMPL.map(c => `<option ${x.impl === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__otro" ${otro ? 'selected' : ''}>Otro…</option></select>
      ${otro ? txt(k, 'impl', LAB_IMPL.includes(x.impl) ? '' : x.impl, 'Escribe el implemento', 'impl') : ''}</label>`; };
  const pase = (k, x, titulo, conTiene) => `<div class="lf-pase"><div class="lf-pt"><b>${titulo}</b> ${estado(k)}${conTiene ? ` ${exc(k)}` : ''}</div>
    ${conTiene ? `<div class="lf-q">¿Tiene ${titulo.toLowerCase()}? ${seg(k, 'tiene', x.tiene, SINO)}</div>` : ''}
    ${area(k, k === 'rotur' ? rot : x)}${suelo(k, x)}
    <div class="lf-campos">${contr(k, x)}${implSel(k, x)}${fecha(k, x)}</div>${rep(k, x)}</div>`;
  let cuerpoRot = ''; const unica = labUnica(o);
  if (unica === 'nr') cuerpoRot = `<div class="la-info la-auto">🌱 ${labPlantilla(o) ? 'Plantilla (corte 1): ' : ''}<b>no se rotura</b>; la 1ra y la 2da roturación quedan como «no aplica». Si sí se va a roturar, elige «Sí» o «No» arriba.</div>`;
  else if (unica === 'si') cuerpoRot = `<div class="lf-pase"><div class="lf-pt"><b>Roturación única</b> ${estado('rotur')}</div>
      <div class="lf-q">Implemento ${seg('rotur', 'impl', LAB_IMPL_UNICA.includes(rot.impl) ? rot.impl : '', LAB_IMPL_UNICA.map(i => [i, i]))}</div>
      ${area('rotur', rot)}${suelo('rotur', rot)}
      <div class="lf-campos">${contr('rotur', rot)}${fecha('rotur', rot)}</div>${rep('rotur', rot)}</div>`;
  else if (unica === 'no') cuerpoRot = pase('rotur', rot, '1ra roturación', false) + pase('rotur2', rot2, '2da roturación', true);
  else cuerpoRot = `<div class="meta lf-ayuda">Responde si es <b>única roturación</b> (subesca o triple) o si lleva <b>1ra y 2da</b> roturación, para anotar contratista, implemento, área y fecha.</div>`;
  const dl = c => `<datalist id="lf-dl-${c}">${labSugerencias(c).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
  el.innerHTML = `<div class="ms-fondo lf-fondo" data-lf-cerrar><div class="ms-ficha lf-ficha" role="dialog" aria-label="Ficha de labores de la suerte ${esc(o.x.s)}">
    <div class="ms-fh"><span class="ms-cod">${esc(o.x.s)}</span><div><b>${esc(msHacN(o.x.hac) || 'Suerte ' + o.x.s)}</b><small>Zona ${esc(o.x.zona ?? '—')} · ${msN(o.x.area, 2)} ha · ${esc(o.x.variedad || '—')}${o.x.nCorte != null ? ` · corte ${msN(o.x.nCorte)}` : ''} · ${o.x.desdeSiembra ? 'sembrada' : 'cosechada'} ${labF(o.x.ultCorte)} (hace ${o.dd} d)${o.x.par ? ` · parcial ${msN(o.x.par, 2)} ha` : ''}</small></div>
      <button type="button" class="ms-x" data-lf-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      ${ed ? '' : '<div class="meta lf-ayuda">Solo lectura: para anotar, entra en modo editor.</div>'}
      ${multi ? `<div class="lf-multi">✏️ <b>Lo que anotes aquí se aplica a las ${multi.length} suertes seleccionadas:</b> ${multi.map(k => esc(k.split('|')[0])).join(' · ')}<small>Se ven los datos de ${esc(o.x.s)}; cada cambio se copia igual a todas.</small></div>` : ''}
      <div class="lf-sec" style="--c:#2a78d6"><div class="lf-h">🚜 Roturación ${estado('rotur')} ${exc('rotur')}</div>
        <div class="lf-q">¿Única roturación? ${seg('rotur', 'unica', unica, [['si', 'Sí (subesca o triple)'], ['no', 'No (1ra y 2da)'], ['nr', 'No se rotura']])}</div>
        ${unica === 'si' || unica === 'no' ? `<div class="lf-q">¿Tiene ${unica === 'si' ? 'la roturación' : 'la 1ra roturación'}? ${seg('rotur', 'tiene', rot.tiene, SINO)}</div>` : ''}
        ${cuerpoRot}</div>
      <div class="lf-sec" style="--c:#1baf7a"><div class="lf-h">🌱 Fertilización ${estado('fert')} ${exc('fert')}</div>
        <div class="lf-q">¿Tiene fertilización? ${seg('fert', 'tiene', fer.tiene, SINO)}</div>
        ${area('fert', fer)}${suelo('fert', fer)}
        <div class="lf-campos">${contr('fert', fer, '¿Con quién?')}
          <label>Producto o mezcla${txt('fert', 'prod', fer.prod, 'Ej.: urea + KCl', 'prod')}</label>
          <label>Dosis${txt('fert', 'dosis', fer.dosis, 'Ej.: 6 bultos/ha')}</label>${fecha('fert', fer)}</div>${rep('fert', fer)}</div>
      <div class="lf-sec" style="--c:#64748b"><div class="lf-h">📝 Observaciones</div>
        <textarea ${dis} data-lft="nota|obs" rows="2" placeholder="Notas de la suerte">${esc(nota.obs || '')}</textarea></div>
      ${multi ? '' : (() => { const ci = o.cierre, comp = labTodoHecho(o);
        return `<div class="lf-sec" style="--c:#475569"><div class="lf-h">🔒 Cierre de la suerte <span class="lab-chip" style="${ci ? 'color:#334155;background:#e2e8f0' : 'color:#b45309;background:#fef3c7'}">${ci ? 'Cerrada' : 'En proceso'}</span></div>
          <div class="meta lf-ayuda">${ci ? `${esc(ci.t)}. Ya no suma en el área en proceso.` : comp ? (o.x.par && LAB_LABORES.every(Lb => (o.reg[Lb.k] || {}).at !== 'parcial') ? `Las labores están realizadas, pero el Excel marca esta suerte como <b>parcial (${msN(o.x.par, 2)} ha)</b>. Revisa que la fertilización cubra toda el área y ciérrala.` : 'Las labores están realizadas, pero alguna es parcial. Si ya no se va a completar, ciérrala.') : 'Se cierra sola cuando la 1ra y 2da roturación y la fertilización estén realizadas en el 100 % del área.'}</div>
          ${ed ? `<button type="button" class="plegar-todo" data-lf-cierre="${ci ? 'abrir' : 'cerrar'}">${ci ? '🔓 Reabrir (vuelve a sumar en proceso)' : '🔒 Cerrar suerte ya'}</button> <button type="button" class="plegar-todo" data-lf-quitarctrl title="No se le van a hacer labores: sale del control sin contarla como cerrada">🚫 Retirar del control</button>` : ''}</div>`; })()}
      <div class="meta lf-ayuda">Lo que respondas aquí manda sobre el Excel. ${ed ? 'Se guarda solo; recuerda 🚀 Publicar.' : ''}</div>
      ${ed && !multi && o.fuente === 'manual' ? `<div class="lf-quitar"><button type="button" class="plegar-todo" data-lf-quitar="${esc(o.x.s)}|${esc(o.x.ultCorte)}">🗑 Quitar esta suerte agregada</button></div>` : ''}
    </div></div>${dl('contr')}${dl('impl')}${dl('prod')}</div>`;
  // Al redibujar por un cambio, se vuelve a la misma altura de la ficha (antes saltaba al comienzo)
  if (sc) { const c = el.querySelector('.ms-cuerpo'); if (c) c.scrollTop = sc; }
}
function labFichaCerrar(){ labFichaEl().innerHTML = ''; labE.ficha = null; labE.multi = null; if (labE.sucio) { labE.sucio = false; renderVista(); } }
// Guarda un dato de la ficha sin redibujar la página (se redibuja al cerrar)
function labFichaGuardar(k, campo, valor, redibujar){
  if (!MODO_EDICION || !labE.ficha) return;
  (labE.multi || [labE.ficha]).forEach(key => labSet(key, k, campo, valor)); save(); renderEstadoEdicion(); labE.sucio = true;
  if (redibujar) labFicha(labE.ficha);
}
// Guarda el reparto por contratista: con 2 o más filas queda x.rep (contr = el primero, at/ha = la suma);
// con una sola fila vuelve a ser un contratista normal (parcial si sus ha son menos que el área de la suerte)
const labRepDe = k => (((labSuertes().find(y => y.key === labE.ficha) || {reg:{}}).reg[k] || {}).rep || []);
function labRepGuardar(k, R){
  if (!MODO_EDICION || !labE.ficha) return;
  const key = labE.ficha, o = labSuertes().find(y => y.key === key); if (!o) return;
  const ar = +o.x.area || 0, ponerArea = h => { if (h > 0 && h < ar - 0.005) { labSet(key, k, 'at', 'parcial'); labSet(key, k, 'ha', String(+h.toFixed(2))); } else { labSet(key, k, 'at', ''); labSet(key, k, 'ha', ''); } };
  if (R.length <= 1) { const p = R[0] || {}; labSet(key, k, 'rep', ''); labSet(key, k, 'contr', p.c || ''); ponerArea(+p.ha || 0); if (p.f) labSet(key, k, 'r', p.f); }
  else { labSet(key, k, 'rep', R.map(p => Object.assign({c:p.c || '', ha:p.ha ?? ''}, p.f ? {f:p.f} : {}, p.i ? {i:p.i} : {}, p.pr ? {pr:p.pr} : {}))); labSet(key, k, 'contr', (R.find(p => p.c) || {}).c || ''); ponerArea(sum(R, p => +p.ha || 0));
    // Con fechas por contratista, la labor queda realizada en la última (la que la completa): con esa se mide si fue oportuna
    const ult = R.map(p => p.f).filter(Boolean).sort().pop(); if (ult) labSet(key, k, 'r', ult); }
  save(); renderEstadoEdicion(); labE.sucio = true; labFicha(key);
}
labFichaEl().addEventListener('click', e => {
  const t = e.target;
  if (t.matches('[data-lf-cerrar]') || t.closest('.ms-x')) { labFichaCerrar(); return; }
  if (t.closest('[data-lf-quitarctrl]') && labE.ficha) { labQuitarCtrl(labE.ficha); return; }
  const qx = t.closest('[data-lf-quitar]');
  if (qx) { const [s, f] = qx.dataset.lfQuitar.split('|'); if (!confirm(`¿Quitar la suerte ${s} (corte ${labF(f)}) que se agregó? Lo anotado en su ficha también se borra.`)) return;
    labFichaEl().innerHTML = ''; labE.ficha = null; labE.sucio = false;
    modCambio(() => { const D = DB.labores; D.extra = (D.extra || []).filter(x => !(x.s === s && x.f === f)); if (!D.extra.length) delete D.extra; if (D.reg) delete D.reg[`${s}|${f}`]; });
    toast(`🗑 Se quitó la suerte ${s} · recuerda 🚀 Publicar`); return; }
  const cz = t.closest('[data-lf-cierre]');
  if (cz && MODO_EDICION && labE.ficha) { const key = labE.ficha, o = cz.dataset.lfCierre === 'cerrar' && labSuertes().find(y => y.key === key);
    const faltan = o ? LAB_LABORES.filter(L => labPorHacer(labEstado(o, L).e) || labEstado(o, L).e === 'sindato').map(L => L.n) : [];
    if (faltan.length && !confirm(`Esta suerte todavía tiene pendiente: ${faltan.join(', ')}.

¿Cerrarla de todos modos? Deja de sumar en el área en proceso (se puede reabrir con 🔓).`)) return; labCerrarSet(key, cz.dataset.lfCierre); save(); renderEstadoEdicion(); labE.sucio = true; labFicha(key);
    toast(cz.dataset.lfCierre === 'cerrar' ? '🔒 Suerte cerrada: ya no suma en proceso · recuerda 🚀 Publicar' : '🔓 Suerte reabierta · recuerda 🚀 Publicar'); return; }
  // Reparto por contratista: empezar, agregar y quitar filas
  const ri = t.closest('[data-lfr-ini]');
  if (ri) { const k = ri.dataset.lfrIni, o = labSuertes().find(y => y.key === labE.ficha), x = (o && o.reg[k]) || {};
    labRepGuardar(k, [Object.assign({c:x.contr || '', ha:o ? String(+(+labHaReal(o, x)).toFixed(2)) : ''}, x.r ? {f:x.r} : {}), {c:'', ha:''}]); return; }
  const ra = t.closest('[data-lfr-add]'); if (ra) { labRepGuardar(ra.dataset.lfrAdd, [...labRepDe(ra.dataset.lfrAdd), {c:'', ha:''}]); return; }
  const rx = t.closest('[data-lfr-x]'); if (rx) { const [k, i] = rx.dataset.lfrX.split('|'); labRepGuardar(k, labRepDe(k).filter((p, j) => j !== +i)); return; }
  const b = t.closest('[data-lf]'); if (!b) return;
  const [k, campo, v] = b.dataset.lf.split('|'), actual = ((labSuertes().find(y => y.key === labE.ficha) || {reg:{}}).reg[k] || {})[campo];
  labFichaGuardar(k, campo, actual === v ? '' : v, true);
});
labFichaEl().addEventListener('change', e => {
  const c = e.target.dataset.lfc;
  if (c) { labE.otro = labE.otro || {}; const v = e.target.value;
    if (v === '__otro') { labE.otro[c] = true; const x = ((labSuertes().find(y => y.key === labE.ficha) || {reg:{}}).reg[c] || {}); if (LAB_CONTR.includes(x.contr)) labFichaGuardar(c, 'contr', '', false); labFicha(labE.ficha); }
    else { labE.otro[c] = false; labFichaGuardar(c, 'contr', v, true); }
    return; }
  const im = e.target.dataset.lfi;
  if (im) { labE.otro = labE.otro || {}; const v = e.target.value, ko = im + ':impl';
    if (v === '__otro') { labE.otro[ko] = true; const x = ((labSuertes().find(y => y.key === labE.ficha) || {reg:{}}).reg[im] || {}); if (LAB_IMPL.includes(x.impl)) labFichaGuardar(im, 'impl', '', false); labFicha(labE.ficha); }
    else { labE.otro[ko] = false; labFichaGuardar(im, 'impl', v, true); }
    return; }
  const rf = e.target.dataset.lfr;
  if (rf) { const [k, i, campo] = rf.split('|'), R = labRepDe(k).map(p => Object.assign({}, p)); let v = e.target.value.trim();
    if (campo === 'c' && v === '__otro') v = (prompt('Nombre del contratista') || '').trim();
    if (campo === 'i' && v === '__otro') v = (prompt('Nombre del implemento') || '').trim();
    if (campo === 'ha') v = v.replace(',', '.');
    R[+i] = Object.assign(R[+i] || {}, {[campo]:v}); labRepGuardar(k, R); return; }
  const d = e.target.dataset.lft; if (!d) return; const [k, campo] = d.split('|'); labFichaGuardar(k, campo, e.target.value.trim(), e.target.type === 'date'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && labE.ficha) labFichaCerrar(); });
// Se borran los registros de cortes de hace más de 400 días que ya no están en el control, para no crecer sin fin
function labLimpiar(D){
  const vivas = new Set(labSuertes().map(o => o.key));
  Object.keys(D.reg).forEach(k => { if (!vivas.has(k) && labDias(k.split('|')[1], labHoy()) > 400) delete D.reg[k]; });
}
q('labores').addEventListener('click', e => {
  const t = e.target;
  // Selección como en Excel: Ctrl+clic agrega o quita una suerte; Shift+clic, todas las de en medio
  const trS = t.closest('tr[data-lab-key]');
  if (trS && MODO_EDICION && (e.ctrlKey || e.metaKey || e.shiftKey) && !t.closest('input,select,textarea')) { e.preventDefault(); labSelClic(trS, e.shiftKey); return; }
  const ir = t.closest('[data-ir]'); if (ir) { irA(ir.dataset.ir); return; }
  const cs = t.closest('[data-lab-cos]'); if (cs) { const v = cs.dataset.labCos;
    // «Listas para…» abre su labor en Pendientes; al salir de ese botón se vuelve a «Todas»
    // Los dos «Listas para…» se prenden y apagan por separado; con ambos se ve «Todas» (la unión)
    const antes = labE.lis.length;
    if (LAB_COS_LAB[v]) { labE.lis = labE.lis.includes(v) ? labE.lis.filter(l => l !== v) : [...labE.lis, v]; if (labE.cos === 'enc') labE.cos = ''; }
    else { labE.cos = labE.cos === v ? '' : v; if (!v || v === 'enc') labE.lis = []; }
    if (LAB_COS_LAB[v] || (antes && !labE.lis.length)) { const uno = labE.lis.length === 1; labE.labor = uno ? LAB_COS_LAB[labE.lis[0]][0] : ''; labE.estado = uno ? 'pend' : ''; }
    renderLabores(); return; }
  const li = t.closest('[data-lab-limpia]'); if (li) { const k = li.dataset.labLimpia; (k === '*' ? LAB_FILTROS : [k]).forEach(x => { labE[x] = ''; }); renderLabores(); return; }
  const fi = t.closest('[data-lab-ficha]'); if (fi) { e.preventDefault(); labFicha(fi.dataset.labFicha); return; }
  if (t.closest('[data-lab-ind]')) { labIndicadores(); return; }
  if (t.closest('[data-lab-rp]')) { labRealizado(); return; }
  if (t.closest('[data-lab-rm]')) { labRutaMes(); return; }
  if (t.closest('[data-lab-ab]')) { labAbono(); return; }
  if (t.closest('[data-lab-ev]')) { labEvaluaciones(); return; }
  if (t.closest('[data-lab-pg]')) { labProgramacion(); return; }
  const env = t.closest('[data-lab-env]'); if (env) { const Ls = labSelLb(), k0 = env.dataset.labEnv;
    (labSel.size > 1 && labSel.has(k0) ? [...labSel] : [k0]).forEach(k => labEnviar(k, Ls ? Ls.k : null)); return; }
  // 🚫 Quitar del control (no se le van a hacer labores): sale de la tabla, conteos, indicadores y de la programación
  // pendiente; queda en «🚫 Quitadas» con fecha y motivo, y ↩ Devolver la regresa con todo lo que tenía anotado
  const qt = t.closest('[data-lab-quitar]');
  if (qt) { labQuitarCtrl(qt.dataset.labQuitar); return; }
  const dv = t.closest('[data-lab-devolver]');
  if (dv && MODO_EDICION) { const key = dv.dataset.labDevolver; modCambio(() => { labSet(key, 'quitar', 'f', ''); labSet(key, 'quitar', 'm', ''); });
    toast(`↩ ${key.split('|')[0]} volvió al control · recuerda 🚀 Publicar`); return; }
  const fti = t.closest('[data-lab-ferti]');   // 💧 Fertirrío: sin marcar → con → sin → sin marcar
  if (fti && MODO_EDICION) { const p = fti.dataset.labFerti.lastIndexOf('|'), key = fti.dataset.labFerti.slice(0, p), v = fti.dataset.labFerti.slice(p + 1), o = labSuertes().find(y => y.key === key), n = o && labFerti(o) === v ? '' : v;
    modCambio(() => { labSet(key, 'ferti', 's', n); labSet(key, 'ferti', 'f', n ? labHoy() : ''); }); return; }
  const dsp = t.closest('[data-lab-desp]');
  if (dsp && MODO_EDICION) { const key = dsp.dataset.labDesp, o = labSuertes().find(y => y.key === key), si = o && labDespajada(o);
    modCambio(() => { labSet(key, 'desp', 's', si ? '' : 'si'); labSet(key, 'desp', 'f', si ? '' : labHoy()); }); return; }
  const cz = t.closest('[data-lab-cierre]');
  if (cz) { const [s, f, que] = cz.dataset.labCierre.split('|'), o = que === 'cerrar' && labSuertes().find(y => y.key === `${s}|${f}`);
    const faltan = o ? LAB_LABORES.filter(L => labPorHacer(labEstado(o, L).e) || labEstado(o, L).e === 'sindato').map(L => L.n) : [];
    if (faltan.length && !confirm(`La suerte ${s} todavía tiene pendiente: ${faltan.join(', ')}.

¿Cerrarla de todos modos? Deja de sumar en el área en proceso (se puede reabrir con 🔓).`)) return;
    modCambio(() => labCerrarSet(`${s}|${f}`, que));
    toast(que === 'cerrar' ? `🔒 ${s} cerrada: ya no suma en proceso · recuerda 🚀 Publicar` : `🔓 ${s} reabierta · recuerda 🚀 Publicar`); return; }
  const mk = t.closest('[data-lab-m]'); if (mk) { const [s, f, k, que] = mk.dataset.labM.split('|'), key = `${s}|${f}`;
    // En una suerte seleccionada, Programada / Ejecutada se aplica a todas las seleccionadas
    if (labSel.size > 1 && labSel.has(key)) { const Lb = LAB_LABORES.find(x => x.k === k), act = o => { const e2 = labEstado(o, Lb).e; return que === 'p' ? e2 === 'programada' || e2 === 'atrasada' : e2 === 'hecha'; };
      const T = labSuertes(), o0 = T.find(y => y.key === key), a0 = o0 && act(o0);
      const A = T.filter(o => labSel.has(o.key) && labEstado(o, Lb).e !== 'noaplica' && act(o) === a0);
      A.forEach(o => labMarcar(o.key, k, que));
      toast(`✓ ${Lb.n}: ${a0 ? 'se quitó' : que === 'p' ? 'programada' : 'ejecutada'} en ${A.length} suertes seleccionadas · recuerda 🚀 Publicar`); return; }
    labMarcar(key, k, que); return; }
  if (t.closest('[data-lab-add]')) { labE.add = null; labAgregar(); return; }
  if (t.closest('[data-lab-excel]')) { labExcel(); return; }
  if (t.closest('[data-lab-servidor]')) { Promise.resolve(labDesdeServidor()).then(() => setTimeout(() => labCanaDesdeServidor(), 2500)); return; }   // uno después del otro: así se leen los dos avisos
  if (t.closest('[data-lab-quitar]')) { if (confirm('¿Quitar el Excel de labores pendientes? Quedan solo las suertes cosechadas según el maestro (lo anotado en las fichas no se borra).')) modCambio(() => { delete DB.levante; }); return; }
  const lb = t.closest('[data-lab-labor]');
  const es = t.closest('[data-lab-est]'); if (es) { labE.estado = es.dataset.labEst; renderLabores(); return; }
  // Al pasar a una labor que no es de «Listas para…», se sale de ese filtro
  if (lb && labCosAjena(lb.dataset.labLabor)) { labE.lis = []; if (!lb.dataset.labLabor) labE.estado = ''; }
  if (lb) { labE.labor = lb.dataset.labLabor; if (lb.hasAttribute('data-lab-ir')) labE.estado = labE.lis.length ? 'pend' : ''; renderLabores(); if (lb.hasAttribute('data-lab-ir')) q('lab-tabla').scrollIntoView({block:'start', behavior:'smooth'}); return; }
  const h = t.closest('[data-lab-hoy]'); if (h) { labPoner(h.dataset.labHoy, h.dataset.labk, 'r', labHoy()); return; }
  const b = t.closest('[data-lab-bloque]');
  if (b) { const [k, campo] = b.dataset.labBloque.split('|'), Lb = LAB_LABORES.find(x => x.k === k), fe = (q('lab-pf') || {}).value; if (!fe) { toast('⚠ Elige la fecha'); return; }
    const A = labBloque(labFiltradas(labSuertes()), Lb, campo), que = campo === 'p' ? `¿Programar ${Lb.n.toLowerCase()} para el ${labF(fe)}` : `¿Marcar ${Lb.n.toLowerCase()} como hecha el ${labF(fe)}`;
    if (!A.length || !confirm(`${que} en ${A.length} suertes (${msN(sum(A, o => labHa(o, Lb)), 1)} ha)?`)) return;
    labE.progFecha = fe;
    modCambio(() => { const D = DB.labores = DB.labores || {params:{}, reg:{}}; D.reg = D.reg || {}; A.forEach(o => { const r = D.reg[o.key] = D.reg[o.key] || {}; (r[k] = r[k] || {})[campo] = fe; }); });
    toast(`✓ ${A.length} suertes ${campo === 'p' ? 'programadas' : 'marcadas como hechas'} · recuerda 🚀 Publicar`); return; }
  if (t.closest('[data-lab-par-def]')) { modCambio(() => { if (DB.labores) delete DB.labores.params; }); return; }
});
q('labores').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'lab-archivo') { labCargarArchivo(t.files[0]); t.value = ''; return; }
  if (t.dataset.lab) { labPoner(t.dataset.lab, t.dataset.labk, t.dataset.labc, t.value); return; }
  const pa = t.dataset.labPar;
  if (pa) { const v = Math.max(0, Math.round(+t.value || 0)); modCambio(() => { const D = DB.labores = DB.labores || {params:{}, reg:{}}; const P = D.params = Object.assign({}, labPar(), D.params || {});
    if (pa === 'dias') P.dias = Math.max(15, v); else { const [k, i] = pa.split('|'); P[k] = [...P[k]]; P[k][+i] = v; if (P[k][0] > P[k][1]) P[k] = [P[k][1], P[k][0]]; } }); return; }
  if (t.id === 'lab-pf') { labE.progFecha = t.value; return; }
  const k = {'lab-zona':'zona', 'lab-hac':'hac', 'lab-impl':'impl', 'lab-estado':'estado', 'lab-orden':'orden', 'lab-fuente':'fuente', 'lab-desp':'desp', 'lab-ferti':'ferti', 'lab-edad':'edad'}[t.id]; if (k) { labE[k] = t.value; renderLabores(); }
});
let labEspera = 0;
q('labores').addEventListener('input', e => { if (e.target.id === 'lab-txt') { labE.txt = e.target.value; clearTimeout(labEspera); labEspera = setTimeout(() => redibujarConservando('lab-txt', renderLabores), 250); } });
q('labores').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.lab-kpi[data-lab-labor]')) { e.preventDefault(); e.target.click(); } });

// ⬇️ Excel del Control de labores: TODA la información del panel (sirve de respaldo si la página falla).
// Hojas: «Labores» (todas las suertes, una fila por suerte con cada labor: estado, fechas, total/parcial, ha realizadas,
// contratistas, implemento, producto…), «Contratistas» (una fila por suerte · labor · contratista con sus ha),
// «Programación semanal» (todas las semanas), «Tabla filtrada» (si hay filtros activos), «Parámetros» y «Respaldo»
// (los datos tal cual, en JSON; con 📂 se cargan de nuevo y el panel queda exactamente como estaba: labRestaurar).
const LAB_RESPALDO = 'comite-aps-labores-respaldo';
function labExcel(){
  cargarXLSX().then(XLSX => {
    const T = labSuertes(), Lf = labFiltradas(T), wb = XLSX.utils.book_new(), P = labPar(), D = labDatos(), B = labReporte(), sn = !!(B && B.sn);
    const hojaX = (filas, anchos) => { const ws = XLSX.utils.aoa_to_sheet(filas); if (anchos) ws['!cols'] = anchos.map(w => ({wch:w})); if (filas.length > 1) ws['!autofilter'] = {ref:XLSX.utils.encode_range({s:{r:0, c:0}, e:{r:filas.length - 1, c:filas[0].length - 1}})}; return ws; };
    const sino = v => v === 'si' ? 'Sí' : v === 'no' ? 'No' : '';
    const n2 = v => v === '' || v == null || isNaN(+v) ? '' : +(+v).toFixed(2);
    const origen = o => o.fuente === 'reporte' ? (sn ? 'Excel labores pendientes' : 'Reporte de levante') : o.fuente === 'manual' ? 'Agregada a mano' : o.fuente === 'cana' ? 'Caña ingresada (báscula)' : 'Maestro (cosechada, aún no en el Excel)';
    // ── Labores: una fila por suerte ──
    const cab = ['Suerte', 'Hacienda', 'Zona', 'Zona agroecológica', 'Área (ha)', 'Parcial según Excel (ha)', 'Variedad', 'Corte', 'Fecha de corte (o siembra)', '¿Desde siembra?', 'Días desde el corte', 'Origen', 'Cierre'];
    LAB_LABORES.forEach(Lb => cab.push(`${Lb.n} · estado (${P[Lb.k][0]}–${P[Lb.k][1]} d)`, `${Lb.n} · ¿tiene?`, ...(Lb.bd ? [sn ? `${Lb.n} · Excel (S/N)` : `${Lb.n} · ha pendientes (reporte)`] : []),
      `${Lb.n} · ha pendientes`, `${Lb.n} · programada (fecha)`, `${Lb.n} · área a programar`, `${Lb.n} · ha a programar`, `${Lb.n} · realizada (fecha)`, `${Lb.n} · días después de cosecha al ejecutar`, `${Lb.n} · oportunidad (ventana ${P[Lb.k][0]}–${P[Lb.k][1]} d)`, `${Lb.n} · condición del suelo`, `${Lb.n} · total / parcial`, `${Lb.n} · ha realizadas`,
      `${Lb.n} · contratista(s)`, ...(Lb.k === 'fert' ? [`${Lb.n} · producto o mezcla`, `${Lb.n} · dosis`] : [`${Lb.n} · implemento`]), `${Lb.n} · observación`));
    cab.push('¿Única roturación?', 'Observaciones de la suerte', '¿Fertirrío?');
    const filaSuerte = o => {
      const f = [o.x.s, msHacN(o.x.hac) || '', o.x.zona ?? '', o.x.zonaAgro || '', n2(o.x.area), n2(o.x.par), o.x.variedad || '', o.x.nCorte ?? (o.x.tipo || ''), o.x.ultCorte || '', o.x.desdeSiembra ? 'Sí' : '', o.dd, origen(o), o.cierre ? (o.cierre.auto ? 'Cerrada (100 % realizada)' : `Cerrada a mano ${o.cierre.f}`) : 'En proceso'];
      LAB_LABORES.forEach(Lb => { const r = o.reg[Lb.k] || {}, est = labEstado(o, Lb).e, hecha = est === 'hecha';
        f.push(LAB_EST[est].n, sino(r.tiene));
        if (Lb.bd) f.push(o.bd ? (sn ? String(o.bd[Lb.bd] || '').toUpperCase() : o.bd[Lb.bd] ?? '') : '');
        f.push(labPorHacer(est) ? n2(labHa(o, Lb)) : '', r.p || '', r.pat === 'parcial' ? 'Parcial' : r.p ? 'Total' : '', r.pat === 'parcial' ? n2(r.pha) : '', r.r || '', ...(op => [op ? op.d : '', op ? op.n : '', labSueloN(r.suelo)])(labOport(o, Lb)),
          hecha ? (r.at === 'parcial' ? 'Parcial' : 'Total') : '', hecha ? n2(labHaReal(o, r)) : '', labContrTxt(r),
          ...(Lb.k === 'fert' ? [r.prod || '', r.dosis || ''] : [r.impl || '']), r.obs || ''); });
      f.push(sino((o.reg.rotur || {}).unica), (o.reg.nota || {}).obs || '', sino(labFerti(o)));
      return f; };
    const anchoS = [10, 14, 6, 10, 9, 9, 12, 7, 12, 8, 8, 18, 20, ...LAB_LABORES.flatMap(Lb => [14, 8, ...(Lb.bd ? [10] : []), 10, 12, 10, 10, 12, 10, 14, 12, 10, 10, 26, ...(Lb.k === 'fert' ? [18, 10] : [14]), 20]), 10, 30, 10];
    XLSX.utils.book_append_sheet(wb, hojaX([cab, ...T.map(filaSuerte)], anchoS), 'Labores');
    // ── Contratistas: una fila por suerte · labor · contratista ──
    const fc = [['Suerte', 'Hacienda', 'Zona', 'Labor', 'Estado', 'Fecha realizada', 'Contratista', 'Hectáreas', 'Total / parcial', 'Implemento o producto']];
    T.forEach(o => LAB_LABORES.forEach(Lb => { const r = o.reg[Lb.k] || {}, est = labEstado(o, Lb).e, R = labRep(r);
      if (!R.length && !r.contr) return;
      const base = [o.x.s, msHacN(o.x.hac) || '', o.x.zona ?? '', Lb.n, LAB_EST[est].n, r.r || ''], que = Lb.k === 'fert' ? (r.prod || '') : (r.impl || '');
      if (R.length) R.forEach(p => fc.push([...base.slice(0, 5), p.f || r.r || '', p.c || 'Sin contratista', n2(p.ha), R.length > 1 ? 'Reparto' : (r.at === 'parcial' ? 'Parcial' : 'Total'), que]));
      else fc.push([...base, r.contr, est === 'hecha' ? n2(labHaReal(o, r)) : n2(o.x.area), est === 'hecha' ? (r.at === 'parcial' ? 'Parcial' : 'Total') : 'Asignado (sin realizar)', que]); }));
    XLSX.utils.book_append_sheet(wb, hojaX(fc, [10, 14, 6, 16, 12, 12, 24, 10, 16, 20]), 'Contratistas');
    // ── Programación semanal: todas las semanas ──
    const porKey = new Map(T.map(o => [o.key, o])), PG = labProg();
    const fp = [['Semana (lunes)', 'Suerte', 'Hacienda', 'Zona', 'Labor', 'Día', 'Contratista', 'Implemento', 'Producto o mezcla', 'Total / parcial', 'Área (ha)', 'Estado', 'Observación']];
    Object.keys(PG).sort().forEach(w => (PG[w] || []).forEach(r => { const o = porKey.get(r.key), Lb = LAB_LABORES.find(L => L.k === r.lab) || {n:r.lab || ''};
      fp.push([w, r.s || (o && o.x.s) || '', msHacN(o ? o.x.hac : r.hac) || '', (o ? o.x.zona : r.z) ?? '', Lb.n, r.dia || '', r.contr || '', labPgImpl(r, o), r.prod || '',
        r.pa ? 'Parcial' : 'Total', n2(+r.ha || (o ? o.x.area : '')), r.ok ? 'Realizada' : 'Pendiente', r.obs || '']); }));
    XLSX.utils.book_append_sheet(wb, hojaX(fp, [12, 10, 14, 6, 16, 11, 22, 14, 18, 12, 9, 11, 30]), 'Programación semanal');
    // ── Tabla filtrada (solo si hay filtros activos) ──
    if (Lf.length !== T.length) XLSX.utils.book_append_sheet(wb, hojaX([cab, ...Lf.map(filaSuerte)], anchoS), 'Tabla filtrada');
    // ── Parámetros y origen ──
    const fpar = [['Dato', 'Valor'], ['Descargado', new Date().toLocaleString('es-CO')], ['Por', FIRMA],
      ['Excel de labores pendientes', B ? `${B.archivo || ''}${B.hoja ? ` · hoja ${B.hoja}` : ''}` : 'Sin Excel cargado'], ['Fecha del Excel', B ? B.fecha || '' : ''], ['Excel guardado', B && B.mod ? B.mod : ''],
      ['Suertes en total', T.length], ['Del Excel', T.filter(o => o.fuente === 'reporte').length], ['Cosechadas según el maestro', T.filter(o => o.fuente === 'maestro').length], ['Agregadas a mano', T.filter(o => o.fuente === 'manual').length],
      ['Área total (ha)', n2(sum(T, o => +o.x.area || 0))], ['En proceso', `${T.filter(o => !o.cierre).length} suertes · ${n2(sum(T.filter(o => !o.cierre), o => +o.x.area || 0))} ha`],
      ['Cerradas', `${T.filter(o => o.cierre).length} suertes · ${n2(sum(T.filter(o => o.cierre), o => +o.x.area || 0))} ha`], ['Del maestro, cosechadas en los últimos (días)', P.dias],
      ...LAB_LABORES.map(Lb => [`${Lb.n}: ventana (días después del corte)`, `${P[Lb.k][0]} a ${P[Lb.k][1]}`]),
      ['Tardía', `Pendiente con más de ${LAB_TARDE} días desde el corte`],
      ['Restaurar', 'Si la página falla: en Control labores toca 📂 y carga este mismo archivo; la hoja «Respaldo» deja el panel exactamente como estaba.']];
    XLSX.utils.book_append_sheet(wb, hojaX(fpar, [44, 70]), 'Parámetros');
    // ── Respaldo (JSON en trozos de 30.000 caracteres: una celda de Excel admite hasta 32.767) ──
    const trozos = s => { const a = []; for (let i = 0; i < s.length; i += 30000) a.push(s.slice(i, i + 30000)); return a; };
    const fr = [['Módulo', 'Trozo', 'Datos (JSON) · no modificar esta hoja'], [LAB_RESPALDO, 0, JSON.stringify({version:1, fecha:new Date().toISOString(), modulos:['labores', 'levante']})]];
    [['labores', D], ['levante', B]].forEach(([k, v]) => trozos(JSON.stringify(v === undefined ? null : v)).forEach((t, i) => fr.push([k, i + 1, t])));
    XLSX.utils.book_append_sheet(wb, hojaX(fr, [12, 6, 80]), 'Respaldo');
    XLSX.writeFile(wb, `control-labores-${labHoy()}.xlsx`);
    toast('⬇️ Excel con toda la información del Control de labores (incluye la hoja «Respaldo» para restaurar)');
  }).catch(e => toast('⚠ No se pudo armar el Excel: ' + (e.message || e)));
}
// Lee la hoja «Respaldo» de un Excel descargado con ⬇️; null si el libro no la trae
function labLeerRespaldo(X, wb){
  const ws = wb.Sheets['Respaldo']; if (!ws) return null;
  const F = X.utils.sheet_to_json(ws, {header:1, raw:true, defval:''});
  if (!F[1] || F[1][0] !== LAB_RESPALDO) return null;
  const meta = JSON.parse(F[1][2] || '{}'), partes = {};
  F.slice(2).forEach(r => { if (!r[0]) return; (partes[r[0]] = partes[r[0]] || [])[+r[1]] = String(r[2]); });
  const datos = {}; Object.keys(partes).forEach(k => { datos[k] = JSON.parse(partes[k].join('')); });
  return {meta, datos};
}
function labRestaurar(R, nombre){
  const D = R.datos, nReg = D.labores && D.labores.reg ? Object.keys(D.labores.reg).length : 0;
  if (!D.labores || typeof D.labores !== 'object') { toast('⚠ El respaldo no trae los datos de labores'); return; }
  if (!confirm(`Restaurar el Control de labores desde «${nombre}» (descargado el ${new Date(R.meta.fecha).toLocaleString('es-CO')}):\n\n• ${nReg} suertes con registro de labores (fechas, contratistas, áreas…)\n• Programación semanal${D.levante ? `\n• Excel de labores pendientes: ${D.levante.archivo || ''}` : ''}\n\nLo que hay ahora en el panel queda reemplazado por lo del archivo. ¿Restaurar? Luego revisa y dale 🚀 Publicar.`)) return;
  modCambio(() => { DB.labores = D.labores; if (D.levante) DB.levante = D.levante; });
  toast('✓ Control de labores restaurado desde el Excel · revisa y dale 🚀 Publicar');
}

// ── ➕ Agregar suertes (modo editor): a mano (con los datos del maestro) o desde otro Excel ──
// Se guardan en DB.labores.extra [{s, f (fecha de corte), a, par, r1, r2, fe ('s'|'n'), hac, z, za, v, nc}] y se publican
// con el módulo «labores». No se pierden al recargar el Excel principal; cuando ese Excel ya trae la suerte, se ocultan.
function labMaestroDe(s){
  if (typeof msFilas !== 'function') return null;
  const L = msFilas().filter(x => x.s === s); return L.find(x => x.emp === 'RIOP' && /^CAÑA$/i.test(x.uso || '')) || L.find(x => x.emp === 'RIOP') || L[0] || null;
}
const labEnControl = (s, f) => labSuertes().find(o => o.x.s === s && Math.abs(labDias(o.x.ultCorte, f)) <= 10);
function labAgregarExtra(filas){
  const D = DB.labores = DB.labores || {params:{}, reg:{}}; D.extra = D.extra || [];
  filas.forEach(f => { Object.keys(f).forEach(k => (f[k] === undefined || f[k] === '' || f[k] === null) && delete f[k]); D.extra.push(f); });
}
function labAgregar(){
  const el = (() => { let e = document.getElementById('lab-add'); if (!e) { e = document.createElement('div'); e.id = 'lab-add'; document.body.appendChild(e); labAgregarEventos(e); } return e; })();
  const A = labE.add = labE.add || {r1:'n', r2:'n', fe:'n'}, s = frCodSuerte(A.s), m = s ? labMaestroDe(s) : null;
  const ya = s && A.f ? labEnControl(s, A.f) : null;
  const codigos = typeof msFilas === 'function' ? [...new Set(msFilas().filter(x => x.emp === 'RIOP').map(x => x.s))].sort() : [];
  const sn = (k, n) => `<div class="lf-q">¿Tiene ${n}? <span class="lf-seg">${[['s', 'Sí'], ['n', 'No']].map(([v, t]) => `<button type="button" class="${A[k] === v ? 'on' : ''}" data-la-sn="${k}|${v}">${t}</button>`).join('')}</span></div>`;
  el.innerHTML = `<div class="ms-fondo" data-la-cerrar><div class="ms-ficha lf-ficha" role="dialog" aria-label="Agregar suerte">
    <div class="ms-fh"><div><b>➕ Agregar suerte</b><small>Por ejemplo, una cosechada hace poco que el Excel aún no trae</small></div><button type="button" class="ms-x" data-la-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      <div class="lf-sec" style="--c:#2a78d6"><div class="lf-h">✍️ A mano</div>
        <div class="lf-campos"><label>Suerte<input type="text" inputmode="numeric" data-la="s" list="la-dl" value="${esc(A.s || '')}" placeholder="Ej.: 3501-120"></label>
          <label>Fecha de corte<input type="date" data-la="f" value="${esc(A.f || '')}" max="${labHoy()}"></label>
          <label>Área (ha)<input type="number" inputmode="decimal" step="0.01" min="0" data-la="a" value="${esc(A.a ?? '')}"></label>
          <label>Parcial (ha) · opcional<input type="number" inputmode="decimal" step="0.01" min="0" data-la="par" value="${esc(A.par ?? '')}"></label></div>
        ${s ? `<div class="la-info">${m ? `📚 <b>${esc(msHacN(m.hac))}</b> · Zona ${esc(m.zona ?? '—')} · ${msN(m.area, 2)} ha · ${esc(m.variedad || '—')}${m.nCorte != null ? ` · corte ${msN(m.nCorte)}` : ''}${m.ultCorte ? ` · último corte en el maestro: ${labF(m.ultCorte)}` : ''}` : '⚠ Esa suerte no está en el maestro: escribe el área a mano.'}</div>` : A.s ? '<div class="la-info la-mal">Escribe el código completo: sector y suerte, por ejemplo 3501-120.</div>' : ''}
        ${ya ? `<div class="la-info la-mal">Esa suerte ya está en el control (corte ${labF(ya.x.ultCorte)}). Ábrela en la tabla para anotar sus labores.</div>` : ''}
        ${A.auto ? `<div class="la-info la-auto">✓ Del maestro: fecha de corte <b>${labF(A.f)}</b> y área <b>${msN(A.a, 2)} ha</b> (puedes cambiarlas)${A.plantilla ? ' · <b>corte 1 (plantilla): no se rotura</b>' : ''}</div>` : ''}
        <div class="lf-q">¿Roturación única? <span class="lf-seg">${[['si', 'Sí (subesca o triple)'], ['no', 'No (1ra y 2da)'], ['nr', 'No se rotura']].map(([v, t]) => `<button type="button" class="${A.unica === v ? 'on' : ''}" data-la-sn="unica|${v}">${t}</button>`).join('')}</span></div>
        ${A.unica === 'si' ? sn('r1', 'la roturación') : A.unica === 'no' ? sn('r1', '1ra roturación') + sn('r2', '2da roturación') : ''}${sn('fe', 'fertilización')}
        <button type="button" class="lab-ind-btn la-ok" data-la-ok ${s && A.f && !ya ? '' : 'disabled'}>➕ Agregar suerte</button></div>
      <div class="lf-sec" style="--c:#1baf7a"><div class="lf-h">📂 Desde un Excel</div>
        <p class="meta lf-ayuda">Agrega las suertes de otro Excel que aún no están en el control (no reemplaza el Excel principal). Debe tener la columna <b>SUERTE</b> y la <b>FECHA DE ULTIMO CORTE</b> (o de siembra); si trae <b>1ra</b>, <b>2da</b> y <b>abono</b> con S/N, también se toman.</p>
        <label class="plegar-todo pt-file">📂 Elegir Excel…<input type="file" data-la-xl accept=".xlsx,.xls,.xlsm" hidden></label></div>
    </div></div><datalist id="la-dl">${codigos.map(c => `<option value="${c}">`).join('')}</datalist></div>`;
}
// Trae del maestro la fecha del último corte (o de siembra si es más reciente) y el área de la suerte escrita
function labLaLeer(A, foco){
  const s = frCodSuerte(A.s); A.leida = s || null;
  if (s) { A.s = s; const m = labMaestroDe(s);
    if (m) { A.a = m.area != null ? +(+m.area).toFixed(2) : ''; A.f = [m.ultCorte, m.siembra].filter(Boolean).sort().pop() || A.f || ''; A.auto = !!(A.f || A.a);
      A.plantilla = +m.nCorte === 1; A.unica = A.plantilla ? 'nr' : A.unica === 'nr' ? '' : A.unica; }   // corte 1 = plantilla: no se rotura
    else { A.auto = false; } }
  labAgregar();
  if (foco) { const i = document.querySelector('#lab-add [data-la="f"]'); if (i) i.focus(); }
}
function labAgregarCerrar(){ const e = document.getElementById('lab-add'); if (e) e.innerHTML = ''; labE.add = null; }
function labAgregarEventos(e){
  e.addEventListener('click', ev => { const t = ev.target;
    if (t.matches('[data-la-cerrar]') || t.closest('.ms-x')) { labAgregarCerrar(); return; }
    const b = t.closest('[data-la-sn]'); if (b) { const [k, v] = b.dataset.laSn.split('|'); labE.add[k] = v; labAgregar(); return; }
    if (t.closest('[data-la-ok]')) { const A = labE.add, s = frCodSuerte(A.s), m = s ? labMaestroDe(s) || {} : {};
      const a = +String(A.a ?? '').replace(',', '.') || +m.area || 0;
      if (!s || !A.f) { toast('⚠ Falta la suerte o la fecha de corte'); return; }
      if (!a) { toast('⚠ Escribe el área de la suerte'); return; }
      if (labEnControl(s, A.f)) { toast('⚠ Esa suerte ya está en el control'); return; }
      const par = +String(A.par ?? '').replace(',', '.') || undefined;
      modCambio(() => { labAgregarExtra([{s, f:A.f, a, par, r1:A.unica === 'nr' ? undefined : A.r1, r2:A.unica === 'si' || A.unica === 'nr' ? undefined : A.r2, fe:A.fe, hac:m.hac, z:m.zona, za:m.zonaAgro, v:m.variedad, nc:m.nCorte}]);
        if (A.unica) labSet(`${s}|${A.f}`, 'rotur', 'unica', A.unica); });   // única = sí: la 2da roturación no aplica
      labAgregarCerrar(); toast(`➕ Suerte ${s} agregada · recuerda 🚀 Publicar`); labFicha(`${s}|${A.f}`); } });
  e.addEventListener('change', ev => { const t = ev.target;
    if (t.dataset.laXl !== undefined && t.files && t.files[0]) { labAgregarDeExcel(t.files[0]); t.value = ''; return; }
    const k = t.dataset.la; if (!k) return; const A = labE.add; A[k] = t.value.trim();
    if (k === 's') { labLaLeer(A); return; }
    if (k === 'f' || k === 'a') A.auto = false;
    labAgregar(); });
  // Al escribir el código completo (7 cifras) se lee solo del maestro: fecha del último corte y área
  e.addEventListener('input', ev => { const t = ev.target; if (t.dataset.la !== 's') return; const A = labE.add; A.s = t.value.trim();
    if (frCodSuerte(A.s) && frCodSuerte(A.s) !== A.leida) labLaLeer(A, true); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && e.innerHTML) labAgregarCerrar(); });
}
// Lee cualquier Excel con SUERTE + fecha (usa el lector de la hoja de labores; si no la encuentra, busca la fila SUERTE en cada hoja)
function labLeerLista(X, buf, nombre){
  try { return labLeerReporte(X, buf, nombre, labHoy()); } catch (e) {}
  for (const n of X.read(buf, {type:'array', bookSheets:true}).SheetNames) {
    const F = X.utils.sheet_to_json(X.read(buf, {type:'array', sheets:n}).Sheets[n], {header:1, raw:true, defval:''});
    const iH = F.slice(0, 30).findIndex(r => r.some(c => norm(c) === 'SUERTE'));
    if (iH >= 0) try { return labLeerSN(F, iH, n, nombre, labHoy()); } catch (e) {}
  }
  throw new Error('No encontré una hoja con la columna SUERTE y la fecha de corte');
}
function labAgregarDeExcel(file){
  toast(`⏳ Leyendo ${file.name}…`);
  Promise.all([cargarXLSX(), file.arrayBuffer()]).then(([X, buf]) => {
    const R = labLeerLista(X, buf, file.name), nuevas = [], vistas = new Set();
    let ya = 0;
    R.filas.forEach(f => { const k = f.s + '|' + f.f; if (vistas.has(k)) return; vistas.add(k);
      if (labEnControl(f.s, f.f)) { ya++; return; }
      const m = labMaestroDe(f.s) || {}, sn = v => R.sn ? v : v > 0 ? 'n' : v === 0 ? 's' : undefined;
      nuevas.push({s:f.s, f:f.f, a:f.a || m.area, par:f.par, r1:sn(f.r1), r2:sn(f.r2), fe:sn(f.fe), hac:m.hac, z:f.z ?? m.zona, za:f.za || m.zonaAgro, v:m.variedad || f.v, nc:m.nCorte ?? f.nc}); });
    if (!nuevas.length) { toast(`ℹ️ Ese Excel no trae suertes nuevas (${ya} ya están en el control)`, 6000); return; }
    if (!confirm(`¿Agregar ${nuevas.length} suertes nuevas de ${file.name}?${ya ? ` (${ya} ya estaban en el control y no se tocan)` : ''}`)) return;
    modCambio(() => labAgregarExtra(nuevas)); labAgregarCerrar();
    toast(`➕ ${nuevas.length} suertes agregadas desde ${file.name} · recuerda 🚀 Publicar`, 6000);
  }).catch(err => toast('⚠ ' + (err.message || err), 6000));
}

// ── 📅 Programación semanal (17 nov 2026) ──
// Desde la tabla, «📤 Enviar» pasa la suerte (con la labor elegida, o la primera pendiente) a la semana que se está viendo.
// En la lista se asigna día, labor, contratista, implemento o producto, área y observación, y se marca «Ejecutada».
// Datos: DB.labores.prog {'AAAA-MM-DD' (lunes): [{id, key, s, hac, z, lab, dia, contr, impl, prod, ha, obs, ok}]}
// Se mantiene en sincronía con la ficha: el día queda como fecha programada (p), contratista / implemento / producto
// se copian a la ficha y «Ejecutada» deja la labor realizada en esa fecha (con el área parcial si es menor).
const labProg = () => labDatos().prog || {};
const labPgSemana = () => labE.sem || labLunes(labHoy());
const labMas = (iso, n) => labMenos(iso, -n);
function labEnviar(key, labK){
  const o = labSuertes().find(y => y.key === key); if (!o) return;
  const Lb = LAB_LABORES.find(L => L.k === labK) || LAB_LABORES.find(L => labPorHacer(labEstado(o, L).e)) || LAB_LABORES[0];
  const w = labPgSemana(), L = labProg()[w] || [];
  if (L.some(r => r.key === key && r.lab === Lb.k)) {
    // Ya enviada con esa labor: si hay otra labor pendiente, se envía esa; si no, se avisa
    const otra = !labK && LAB_LABORES.find(X => X !== Lb && labPorHacer(labEstado(o, X).e) && !L.some(r => r.key === key && r.lab === X.k));
    if (otra) return labEnviar(key, otra.k);
    toast(`ℹ️ ${o.x.s} ya está en la programación de la semana del ${labF(w)} (${Lb.n})`, 4000); return; }
  modCambio(() => { const D = DB.labores = DB.labores || {params:{}, reg:{}}; D.prog = D.prog || {};
    // Lo tentativo anotado en la ficha (contratista, implemento, producto y fecha programada de esa semana) viene por defecto
    const x = o.reg[Lb.k] || {}, fila = {id:Date.now().toString(36) + Math.random().toString(36).slice(2, 5), key, s:o.x.s, hac:o.x.hac, z:o.x.zona, lab:Lb.k, ha:+(+labHa(o, Lb)).toFixed(2)};
    if (x.contr) fila.contr = x.contr; if (x.impl && Lb.k !== 'fert') fila.impl = x.impl; if (x.prod && Lb.k === 'fert') fila.prod = x.prod;
    if (x.p && x.p >= w && x.p <= labMas(w, 6)) fila.dia = x.p;
    if (x.pat === 'parcial') { fila.pa = 1; if (+x.pha > 0) fila.ha = +(+x.pha).toFixed(2); }   // parcial anotado en la ficha
    (D.prog[w] = D.prog[w] || []).push(fila); });
  toast(`📤 ${o.x.s} → programación de la semana del ${labF(w)} · ${Lb.n}`, 3500);
}
const LAB_PG_SEC = [{k:'rot', n:'Roturación', ico:'🚜', labs:['rotur', 'rotur2'], col:'#2a78d6'}, {k:'fert', n:'Fertilización', ico:'🌱', labs:['fert'], col:'#1baf7a'}];
// Botones de sección: además de Roturación y Fertilización, la 1ra y la 2da por aparte (28 dic 2026)
const LAB_PG_FIL = [LAB_PG_SEC[0], {k:'rotur', n:'1ra roturación', ico:'🚜', labs:['rotur'], col:'#2a78d6'}, {k:'rotur2', n:'2da roturación', ico:'🚜', labs:['rotur2'], col:'#eb6834'}, LAB_PG_SEC[1]];
const labPgSecDe = k => LAB_PG_FIL.find(S => S.k === k);
const labPgOrdenContr = c => c === 'Sin asignar' ? 99 : LAB_CONTR.includes(c) ? LAB_CONTR.indexOf(c) : 50;
// Filtros de la lista (también para Excel e impresión): sección, contratista, hacienda, zona, día, estado y texto
// (suerte, hacienda, contratista, implemento, producto u observación). sinSec = sin el de sección (para contar las pestañas)
const labPgHacZona = r => { const o = labPgPorKey().get(r.key); return {hac:(o ? o.x.hac : r.hac) || '', z:o ? o.x.zona : r.z}; };
let labPgMapa = null;
const labPgPorKey = () => labPgMapa || (labPgMapa = new Map(labSuertes().map(o => [o.key, o])));   // se rehace en cada dibujo (labPgMapa = null)
// Roturación de la suerte (1ra y 2da) para la programación: completa si las dos están hechas o no aplican
function labRotInfo(o){
  if (!o) return null;
  const E = LAB_LABORES.filter(L => L.k !== 'fert').map(L => ({L, s:labEstado(o, L)})), ok = s => s.e === 'hecha' || s.e === 'noaplica';
  return {comp:E.every(x => ok(x.s)), E};
}
let labPgRotMapa = null;
const labPgRot = r => { if (!labPgRotMapa) labPgRotMapa = new Map(labSuertes().map(o => [o.key, o])); return labRotInfo(labPgRotMapa.get(r.key)); };
// Días después de cosecha (hoy) e implemento de roturación en la programación (con «Fertilización» el implemento no se tiene en cuenta)
const LAB_PG_EDADES = [['0-30', '0 a 30 días', 0, 30], ['31-45', '31 a 45 días', 31, 45], ['46-60', '46 a 60 días', 46, 60], ['30+', 'Más de 30 días', 31, 1e9], ['45+', 'Más de 45 días', 46, 1e9], ['60+', 'Más de 60 días', 61, 1e9]];
const labPgEdadOk = r => { const e = LAB_PG_EDADES.find(x => x[0] === labE.pgEdad); if (!e) return true; const o = labPgPorKey().get(r.key); return !!o && o.dd >= e[2] && o.dd <= e[3]; };
// Implemento de una fila: el elegido o, si se olvidó ponerlo, el estándar de la labor (1ra Convencional, 2da Triple, única Subesca)
const labPgImpl = (r, o) => r.lab === 'fert' ? '' : r.impl || labImplDef(o || labPgPorKey().get(r.key) || {reg:{}}, {k:r.lab});
const labPgImplOk = r => !labE.pgImpl || labE.pgSec === 'fert' || (r.lab !== 'fert' && labPgImpl(r) === labE.pgImpl);
const labPgFiltrar = (F, sinSec) => { const t = norm(labE.pgTxt || '');
  return F.filter(r => { const hz = labPgHacZona(r);
    return (sinSec || !labE.pgSec || labPgSecDe(labE.pgSec).labs.includes(r.lab)) && (!labE.pgContr || (r.contr || 'Sin asignar') === labE.pgContr)
      && (!labE.pgHac || hz.hac === labE.pgHac) && (!labE.pgZona || String(hz.z) === labE.pgZona)
      && (!labE.pgDia || (labE.pgDia === 'sin' ? !r.dia : r.dia === labE.pgDia)) && (!labE.pgOk || (labE.pgOk === 'ok' ? !!r.ok : !r.ok))
      && (!labE.pgRot || (() => { const ri = labPgRot(r); return ri && (labE.pgRot === 'si' ? ri.comp : !ri.comp); })())
      && labPgEdadOk(r) && labPgImplOk(r)
      && (!t || norm(`${r.s} ${hz.hac} ${r.contr || ''} ${labPgImpl(r)} ${r.prod || ''} ${r.obs || ''}`).includes(t)); }); };
const labPgHayFiltro = () => !!(labE.pgContr || labE.pgHac || labE.pgZona || labE.pgDia || labE.pgOk || labE.pgRot || (labE.pgImpl && labE.pgSec !== 'fert') || labE.pgEdad || labE.pgTxt);
// Grupos: sección (roturación / fertilización) → contratista (lista fija primero, otros, «Sin asignar» al final) → filas de
// más a menos días después de cosecha (29 dic 2026), o en el orden de ruta puesto a mano (r.ord, 1..n dentro de sección + contratista; las que llegan después van al final)
const labPgDd = r => { const o = labPgPorKey().get(r.key); return o ? o.dd : -1; };   // días después de cosecha, a hoy
const labPgCmp = (a, b) => (a.ord || 1e9) - (b.ord || 1e9) || labPgDd(b) - labPgDd(a) || (a.dia || '9').localeCompare(b.dia || '9') || a.lab.localeCompare(b.lab);
const labPgHermanas = (L, r) => { const S = LAB_PG_SEC.find(x => x.labs.includes(r.lab)) || LAB_PG_SEC[0]; return L.filter(x => S.labs.includes(x.lab) && (x.contr || '') === (r.contr || '')).sort(labPgCmp); };
// Pasa la fila id antes o después de la fila ref (las filas ocultas por un filtro conservan su lugar)
function labPgMover(id, ref, despues){
  if (!MODO_EDICION || id === ref) return;
  const L = labProg()[labPgSemana()] || [], r = L.find(x => x.id === id), q = L.find(x => x.id === ref); if (!r || !q) return;
  const H = labPgHermanas(L, r); if (!H.includes(q)) return;
  const N = H.filter(x => x !== r); N.splice(N.indexOf(q) + (despues ? 1 : 0), 0, r);
  if (N.every((x, i) => x === H[i])) return;
  N.forEach((x, i) => { x.ord = i + 1; }); save(); renderEstadoEdicion(); labE.sucio = true; labProgramacion();
}
function labPgGrupos(F){
  const f1 = labPgSecDe(labE.pgSec), secs = f1 && !LAB_PG_SEC.includes(f1) ? [f1] : LAB_PG_SEC;
  return secs.map(S => { const R = F.filter(r => S.labs.includes(r.lab)), m = {};
    R.forEach(r => (m[r.contr || 'Sin asignar'] = m[r.contr || 'Sin asignar'] || []).push(r));
    return {S, R, contrs:Object.keys(m).sort((a, b) => labPgOrdenContr(a) - labPgOrdenContr(b) || a.localeCompare(b))
      .map(c => ({c, filas:m[c].slice().sort(labPgCmp)}))}; }).filter(g => g.R.length);
}
function labProgramacion(){
  const el = (() => { let e = document.getElementById('lab-pg'); if (!e) { e = document.createElement('div'); e.id = 'lab-pg'; document.body.appendChild(e); labPgEventos(e); } return e; })();
  labPgMapa = null; labPgRotMapa = null;
  const c0 = el.querySelector('.ms-cuerpo'), y0 = c0 ? c0.scrollTop : 0, t0 = el.querySelector('.pg-tw'), x0 = t0 ? t0.scrollLeft : 0;   // al redibujar no se pierde el lugar
  const ed = MODO_EDICION, dis = ed ? '' : 'disabled', w = labPgSemana(), dom = labMas(w, 6), F = labProg()[w] || [];
  const T = labSuertes(), porKey = new Map(T.map(o => [o.key, o]));
  // Filas enviadas antes: si les falta contratista, implemento o producto y la ficha ya los tiene (tentativos), se traen
  let lleno = false;
  F.forEach(r => { const o = porKey.get(r.key), x = o ? o.reg[r.lab] || {} : {};
    if (!r.contr && x.contr) { r.contr = x.contr; lleno = true; }
    if (r.lab !== 'fert' && !r.impl && x.impl) { r.impl = x.impl; lleno = true; }
    if (r.lab === 'fert' && !r.prod && x.prod) { r.prod = x.prod; lleno = true; }
    if (!r.pa && !r.ok && x.pat === 'parcial') { r.pa = 1; if (+x.pha > 0) r.ha = +(+x.pha).toFixed(2); lleno = true; } });
  if (lleno && ed) { save(); renderEstadoEdicion(); }
  const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const opt = (v, t, s) => `<option value="${esc(v)}" ${s === v ? 'selected' : ''}>${esc(t)}</option>`;
  const contrSel = r => { const otro = r.contr && !LAB_CONTR.includes(r.contr);
    return `<select ${dis} data-pg="${r.id}|contr">${opt('', '— Contratista —', r.contr || '')}${LAB_CONTR.map(c => opt(c, c, r.contr)).join('')}${opt('__otro', 'Otro…', otro || (labE.pgOtro || {})[r.id] ? '__otro' : '')}</select>${otro || (labE.pgOtro || {})[r.id] ? `<input type="text" ${dis} data-pg="${r.id}|contrTxt" value="${esc(otro ? r.contr : '')}" placeholder="Escribe el contratista" list="lf-dl-contr">` : ''}`; };
  // En fertilización: ¿la suerte ya tiene la roturación completa (1ra y 2da)?
  const rotBadge = o => { const ri = labRotInfo(o); if (!ri) return '';
    const det = ri.E.map(x => `${x.L.c} ${x.s.e === 'hecha' ? '✓' : x.s.e === 'noaplica' ? '—' : '✗'}`).join(' · '), tit = ri.E.map(x => `${x.L.n}: ${x.s.t || LAB_EST[x.s.e]?.n || x.s.e}`).join('\n');
    return `<span class="pg-rot ${ri.comp ? 'si' : 'no'}" title="${esc(tit)}">🚜 ${ri.comp ? 'Roturación completa' : 'Falta roturación'}<em>${esc(det)}</em></span>`; };
  const fila = (r, i) => { const o = porKey.get(r.key), Lb = LAB_LABORES.find(L => L.k === r.lab) || LAB_LABORES[0], area = o ? o.x.area : null;
    const queCampo = r.lab === 'fert' ? `<input type="text" ${dis} data-pg="${r.id}|prod" value="${esc(r.prod || '')}" placeholder="Producto o mezcla" list="lf-dl-prod">`
      : `<select ${dis} data-pg="${r.id}|impl"${r.impl ? '' : ' title="Implemento estándar de la labor · puedes cambiarlo"'}>${LAB_IMPL.map(x => opt(x, x, labPgImpl(r, o))).join('')}${r.impl && !LAB_IMPL.includes(r.impl) ? opt(r.impl, r.impl, r.impl) : ''}</select>`;
    return `<tr class="${r.ok ? 'pg-ok' : ''}" style="--c:${Lb.col}" data-pg-fila="${r.id}">
      <td class="pg-n">${ed ? `<input type="checkbox" class="pg-ck" data-pg-ck="${r.id}" title="Seleccionar para cambiar varias a la vez (también Ctrl+clic o Shift+clic en la fila)" aria-label="Seleccionar ${esc(r.s)}"><button type="button" class="pg-mv" data-pg-mv="${r.id}" title="Arrástrala hacia arriba o hacia abajo para ordenar la ruta (o usa las flechas ↑ ↓ del teclado)" aria-label="Mover ${esc(r.s)} en la ruta">⠿</button>` : ''}<span>${i + 1}</span></td>
      <td class="pg-s"><b>${esc(r.s)}</b><small>${esc(msHacN(o ? o.x.hac : r.hac) || '')}${(o ? o.x.zona : r.z) != null ? ` · Z${esc(o ? o.x.zona : r.z)}` : ''}${area ? ` · ${msN(area, 2)} ha` : ''}${o ? ` · ${o.dd} d` : ''}</small>${r.lab === 'fert' ? rotBadge(o) : ''}</td>
      <td data-l="Labor"><select ${dis} data-pg="${r.id}|lab" class="pg-lab">${LAB_LABORES.map(L => opt(L.k, `${L.ico} ${L.n}`, r.lab)).join('')}</select></td>
      <td data-l="Día"><select ${dis} data-pg="${r.id}|dia">${opt('', '— Día —', r.dia || '')}${DIAS.map((d, j) => { const f = labMas(w, j); return opt(f, `${d} ${+f.slice(8)}`, r.dia); }).join('')}</select></td>
      <td class="pg-c" data-l="Contratista">${contrSel(r)}</td>
      <td data-l="${r.lab === 'fert' ? 'Producto o mezcla' : 'Implemento'}">${queCampo}</td>
      <td data-l="Área (ha)" class="pg-area"><span class="lf-seg pg-tp" style="--c:${Lb.col}"><button type="button" ${dis} class="${r.pa ? '' : 'on'}" data-pg-pa="${r.id}|0" title="Toda la suerte${area ? ` · ${msN(area, 2)} ha` : ''}">Total</button><button type="button" ${dis} class="${r.pa ? 'on' : ''}" data-pg-pa="${r.id}|1" title="Solo una parte: escribe las hectáreas">Parcial</button></span>
        ${r.pa ? `<input type="number" inputmode="decimal" step="0.01" min="0" ${dis} data-pg="${r.id}|ha" value="${esc(r.ha ?? '')}" class="pg-ha" placeholder="ha">` : `<small class="pg-hat">${msN(+r.ha || area || 0, 2)} ha</small>`}</td>
      <td data-l="Observación"><input type="text" ${dis} data-pg="${r.id}|obs" value="${esc(r.obs || '')}" placeholder="Observación"></td>
      <td class="pg-bot">${ed ? `<button type="button" class="pg-ej ${r.ok ? 'on' : ''}" data-pg-ok="${r.id}" title="${r.ok ? 'Realizada · tócalo para volver a pendiente' : 'Pendiente · tócalo cuando se haga (queda realizada en la ficha)'}">${r.ok ? '✓ Realizada' : 'Pendiente'}</button><button type="button" class="pg-x" data-pg-x="${r.id}" title="Quitar de la programación">🗑</button>` : (r.ok ? '<span class="lab-chip" style="color:#15803d;background:#dcfce7">Realizada</span>' : '<span class="lab-chip" style="color:#b91c1c;background:#fee2e2">Pendiente</span>')}</td></tr>`; };
  // Separada en Roturación (1ra y 2da) y Fertilización y, dentro de cada una, por contratista, con sus totales.
  // Filtros: labE.pgSec ('' | 'rot' | 'fert') y labE.pgContr (un contratista o todos)
  const Fv = labPgFiltrar(F), G = labPgGrupos(Fv), suma = R => sum(R, r => +r.ha || 0), sumOk = R => sum(R.filter(r => r.ok), r => +r.ha || 0);
  const resumen = R => `${R.length} suerte${R.length === 1 ? '' : 's'} · <b>${msN(suma(R), 1)} ha</b>${sumOk(R) ? ` · <em>${msN(sumOk(R), 1)} ha realizadas</em>` : ''}`;
  const filas = G.map(g => `<tr class="pg-g1" style="--c:${g.S.col}"><td colspan="9">${g.S.ico} <b>${g.S.n}</b> <span>${resumen(g.R)}</span></td></tr>`
    + g.contrs.map(c => `<tr class="pg-g2" style="--c:${g.S.col}"><td colspan="9">${ed ? '<input type="checkbox" class="pg-ck" data-pg-ckg title="Seleccionar todas las de este contratista" aria-label="Seleccionar todas las de este contratista"> ' : ''}👷 <b>${esc(c.c)}</b> <span>${resumen(c.filas)}</span>${ed && c.filas.some(r => r.ord) ? ` <button type="button" class="pg-ordia" data-pg-ordia="${c.filas[0].id}" title="Borra el orden puesto a mano de este contratista y las deja de más a menos días después de cosecha">↺ Ordenar por días de cosecha</button>` : ''}</td></tr>${c.filas.map(fila).join('')}`).join('')).join('');
  const contrsSemana = [...new Set(F.map(r => r.contr || 'Sin asignar'))].sort((a, b) => labPgOrdenContr(a) - labPgOrdenContr(b) || a.localeCompare(b));
  const Fs = labPgFiltrar(F, true), cuentaSec = k => Fs.filter(r => !k || labPgSecDe(k).labs.includes(r.lab)).length;
  const hacsSemana = [...new Set(F.map(r => labPgHacZona(r).hac).filter(Boolean))].sort();
  const zonasSemana = [...new Set(F.map(r => labPgHacZona(r).z).filter(z => z != null).map(String))].sort();
  // Cuántas quedarían con cada opción, según los demás filtros
  const cuantas = (campo, v) => { const g = labE[campo]; labE[campo] = v; const k = labPgFiltrar(F).length; labE[campo] = g; return k; };
  const implsSemana = [...LAB_IMPL, ...new Set(F.filter(r => r.lab !== 'fert' && r.impl && !LAB_IMPL.includes(r.impl)).map(r => r.impl))];
  if (labE.pgImpl && !implsSemana.includes(labE.pgImpl)) implsSemana.push(labE.pgImpl);
  const filtros = F.length ? `<div class="pg-filtros"><span class="lab-pills">${[['', 'Todo'], ...LAB_PG_FIL.map(S => [S.k, `${S.ico} ${S.n}`])].map(([v, t]) => `<button type="button" class="${(labE.pgSec || '') === v ? 'on' : ''}" data-pg-sec="${v}">${t} <b>${cuentaSec(v)}</b></button>`).join('')}</span>
      <select data-pg-f="pgContr" title="Contratista">${opt('', 'Todos los contratistas', labE.pgContr || '')}${contrsSemana.map(c => opt(c, c, labE.pgContr || '')).join('')}</select>
      <select data-pg-f="pgHac" title="Hacienda">${opt('', 'Todas las haciendas', labE.pgHac || '')}${hacsSemana.map(h => opt(h, msHacN(h), labE.pgHac || '')).join('')}</select>
      <select data-pg-f="pgZona" title="Zona">${opt('', 'Todas las zonas', labE.pgZona || '')}${zonasSemana.map(z => opt(z, 'Zona ' + z, labE.pgZona || '')).join('')}</select>
      <select data-pg-f="pgDia" title="Día">${opt('', 'Todos los días', labE.pgDia || '')}${DIAS.map((d, j) => { const f = labMas(w, j); return opt(f, `${d} ${+f.slice(8)}`, labE.pgDia || ''); }).join('')}${opt('sin', 'Sin día', labE.pgDia || '')}</select>
      <select data-pg-f="pgOk" title="Estado">${opt('', 'Pendientes y realizadas', labE.pgOk || '')}${opt('pend', 'Solo pendientes', labE.pgOk || '')}${opt('ok', 'Solo realizadas', labE.pgOk || '')}</select>
      ${labE.pgSec !== 'fert' ? `<select data-pg-f="pgImpl" title="Implemento de la roturación" class="${labE.pgImpl ? 'on' : ''}">${opt('', 'Todos los implementos', labE.pgImpl || '')}${implsSemana.map(x => opt(x, `${x} (${cuantas('pgImpl', x)})`, labE.pgImpl || '')).join('')}</select>` : ''}
      <select data-pg-f="pgEdad" title="Días después de cosecha, a hoy" class="${labE.pgEdad ? 'on' : ''}">${opt('', 'Días después de cosecha', labE.pgEdad || '')}${LAB_PG_EDADES.map(([v, t]) => opt(v, `${t} (${cuantas('pgEdad', v)})`, labE.pgEdad || '')).join('')}</select>
      ${Fs.some(r => r.lab === 'fert') ? `<select data-pg-f="pgRot" title="Roturación de la suerte (1ra y 2da)" class="${labE.pgRot ? 'on' : ''}">${opt('', 'Roturación: todas', labE.pgRot || '')}${opt('si', `🚜 Roturación completa (${Fs.filter(r => r.lab === 'fert' && (labPgRot(r) || {}).comp).length})`, labE.pgRot || '')}${opt('no', `Falta roturación (${Fs.filter(r => r.lab === 'fert' && labPgRot(r) && !labPgRot(r).comp).length})`, labE.pgRot || '')}</select>` : ''}
      <input type="search" id="pg-txt" class="pg-buscar" placeholder="Buscar suerte, hacienda, contratista…" value="${esc(labE.pgTxt || '')}">
      ${labPgHayFiltro() ? '<button type="button" class="plegar-todo" data-pg-limpiar>✕ Quitar filtros</button>' : ''}
      ${Fv.length !== F.length ? `<span class="meta">Mostrando ${Fv.length} de ${F.length} · ${msN(suma(Fv), 1)} ha</span>` : ''}</div>` : '';
  const haTot = sum(F, r => +r.ha || 0), haOk = sum(F.filter(r => r.ok), r => +r.ha || 0);
  el.innerHTML = `<div class="ms-fondo" data-pg-cerrar><div class="ms-ficha pg-modal" role="dialog" aria-label="Programación semanal">
    <div class="ms-fh"><div><b>📅 Programación semanal</b><small>Semana del ${labF(w)} al ${labF(dom)} · ${F.length} suertes · ${msN(haTot, 1)} ha${haOk ? ` · ${msN(haOk, 1)} ha realizadas (${msN(haOk / (haTot || 1) * 100, 0)}%)` : ''}</small></div><button type="button" class="ms-x" data-pg-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      <div class="pg-barra"><span class="pg-sem"><button type="button" data-pg-sem="-7" title="Semana anterior">◀</button><b>Semana del ${labF(w)}</b><button type="button" data-pg-sem="7" title="Semana siguiente">▶</button>${w !== labLunes(labHoy()) ? '<button type="button" data-pg-sem="hoy">Esta semana</button>' : ''}</span>
        <span class="pg-acc"><button type="button" class="plegar-todo" data-pg-xl ${F.length ? '' : 'disabled'}>⬇️ Excel</button><button type="button" class="plegar-todo" data-pg-imp ${F.length ? '' : 'disabled'}>🖨 Imprimir</button></span></div>
      ${filtros}
      ${F.length ? (Fv.length ? `<div class="pg-tw"><table class="pg-t"><thead><tr><th>${ed ? '<input type="checkbox" class="pg-ck" data-pg-ckg="*" title="Seleccionar todas las que se ven" aria-label="Seleccionar todas las que se ven"> ' : ''}#</th><th>Suerte</th><th>Labor</th><th>Día</th><th>Contratista</th><th>Implemento / producto</th><th>Área (ha)</th><th>Observación</th><th></th></tr></thead><tbody>${filas}</tbody></table></div>` : '<div class="li-vacio">Nada con ese filtro.</div>')
        : `<div class="li-vacio">No hay suertes en esta semana.${ed ? ' En la tabla, toca <b>📤 Enviar</b> en cada suerte que vaya a trabajarse (con una labor elegida arriba se envía esa labor).' : ''}</div>`}
      ${ed ? '<p class="meta lf-ayuda">Para cambiar varias a la vez, márcalas con la casilla (o <b>Ctrl+clic</b> / <b>Shift+clic</b>) y usa la barra de abajo. Para ordenar la ruta, arrastra <b>⠿</b> hacia arriba o hacia abajo dentro del mismo contratista; si no la mueves, van primero las que tienen más días después de cosecha. El día queda como fecha programada de la labor; contratista, implemento y producto se copian a la ficha 📝; «Pendiente» → «Realizada» la deja hecha en la ficha. Recuerda 🚀 Publicar.</p>' : ''}
    </div><div id="pg-selb"></div></div><datalist id="lf-dl-contr">${labSugerencias('contr').filter(c => !LAB_CONTR.includes(c)).map(v => `<option value="${esc(v)}">`).join('')}</datalist><datalist id="lf-dl-prod">${labSugerencias('prod').map(v => `<option value="${esc(v)}">`).join('')}</datalist></div>`;
  const c1 = el.querySelector('.ms-cuerpo'), t1 = el.querySelector('.pg-tw'); if (c1 && y0) c1.scrollTop = y0; if (t1 && x0) t1.scrollLeft = x0;
  const ven = new Set(Fv.map(r => r.id)); [...labPgSel].forEach(i => { if (!ven.has(i)) labPgSel.delete(i); }); labPgSelPinta();
}
// ── Selección de varias suertes en la programación (29 dic 2026): casilla, Ctrl+clic o Shift+clic, como en la tabla principal ──
// Abajo sale una barra para poner lo mismo en todas; cambiar contratista, día, implemento, producto o el estado en una
// seleccionada también se aplica a todas. Solo cuentan las que se ven con los filtros puestos (labProgramacion saca las demás).
const labPgSel = new Set(); let labPgSelUlt = null;
const labPgFilasTr = () => [...document.querySelectorAll('#lab-pg tr[data-pg-fila]')];
function labPgSelTocar(id, rango){
  const ids = labPgFilasTr().map(t => t.dataset.pgFila), a = ids.indexOf(labPgSelUlt), b = ids.indexOf(id);
  if (rango && a >= 0) ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(i => labPgSel.add(i)); else if (labPgSel.has(id)) labPgSel.delete(id); else labPgSel.add(id);
  labPgSelUlt = id; labPgSelPinta();
}
function labPgSelPinta(){
  const F = labPgFilasTr(), todas = L => L.length > 0 && L.every(t => labPgSel.has(t.dataset.pgFila));
  F.forEach(t => { const si = labPgSel.has(t.dataset.pgFila), c = t.querySelector('[data-pg-ck]'); t.classList.toggle('pg-sel', si); if (c) c.checked = si; });
  document.querySelectorAll('#lab-pg [data-pg-ckg]').forEach(c => { const G = labPgGrupoTr(c); c.checked = todas(G); c.indeterminate = !c.checked && G.some(t => labPgSel.has(t.dataset.pgFila)); });
  const b = document.getElementById('pg-selb'); if (!b) return;
  const w = labPgSemana(), S = (labProg()[w] || []).filter(r => labPgSel.has(r.id)); if (!MODO_EDICION || !S.length) { b.innerHTML = ''; return; }
  const op = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`, contrs = [...new Set([...LAB_CONTR, ...labSugerencias('contr'), ...(labProg()[w] || []).map(r => r.contr).filter(Boolean)])], nR = S.filter(r => r.lab !== 'fert').length, nF = S.length - nR;
  b.innerHTML = `<div class="pg-selbar"><b>✓ ${S.length} seleccionada${S.length === 1 ? '' : 's'}</b><span>${msN(sum(S, r => +r.ha || 0), 2)} ha</span>
    <select data-pg-todas="contr" title="Contratista para todas las seleccionadas">${op('', '👷 Contratista…')}${contrs.map(c => op(c, c)).join('')}${op('__otro', 'Otro…')}${op('__no', 'Quitar contratista')}</select>
    <select data-pg-todas="dia" title="Día para todas las seleccionadas">${op('', '📅 Día…')}${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d, j) => { const f = labMas(w, j); return op(f, `${d} ${+f.slice(8)}`); }).join('')}${op('__no', 'Sin día')}</select>
    ${nR ? `<select data-pg-todas="impl" title="Implemento para las de roturación seleccionadas">${op('', `🚜 Implemento…${nF ? ` (${nR})` : ''}`)}${LAB_IMPL.map(c => op(c, c)).join('')}</select>` : ''}
    ${nF ? `<input type="text" data-pg-todas="prod" list="lf-dl-prod" placeholder="🌱 Producto o mezcla…${nR ? ` (${nF})` : ''}" title="Producto para las de fertilización seleccionadas: escríbelo y pulsa Enter">` : ''}
    <button type="button" data-pg-okt="1" title="Marca realizadas todas las seleccionadas">✓ Realizada</button><button type="button" data-pg-okt="0" title="Deja pendientes todas las seleccionadas">Pendiente</button>
    <button type="button" class="x" data-pg-selx title="Quitar la selección (Esc)">✕</button></div>`;
}
// Filas de un grupo (contratista) según su casilla de encabezado; la del encabezado de la tabla son todas
function labPgGrupoTr(c){ if (c.dataset.pgCkg === '*') return labPgFilasTr(); const G = []; for (let v = c.closest('tr').nextElementSibling; v && v.dataset.pgFila; v = v.nextElementSibling) G.push(v); return G; }
function labPgVarias(campo, valor){
  if (!MODO_EDICION) return;
  const S = (labProg()[labPgSemana()] || []).filter(r => labPgSel.has(r.id) && (campo === 'impl' ? r.lab !== 'fert' : campo === 'prod' ? r.lab === 'fert' : true)); if (!S.length) return;
  S.forEach(r => { if (labE.pgOtro) labE.pgOtro[r.id] = false; labPgPoner(r.id, campo, valor, false, true); });
  save(); renderEstadoEdicion(); labE.sucio = true; labProgramacion();
  const que = {contr:'Contratista', dia:'Día', impl:'Implemento', prod:'Producto'}[campo];
  toast(`✓ ${que}: ${valor === '' ? 'quitado' : campo === 'dia' ? labF(valor) : valor} en ${S.length} suerte${S.length === 1 ? '' : 's'} · recuerda 🚀 Publicar`);
}
function labPgOkVarias(si){
  const S = (labProg()[labPgSemana()] || []).filter(r => labPgSel.has(r.id) && !!r.ok !== si); if (!MODO_EDICION) return;
  if (!S.length) { toast(`ℹ️ Las seleccionadas ya están ${si ? 'realizadas' : 'pendientes'}`); return; }
  if (S.length > 1 && !confirm(si ? `¿Marcar ${S.length} suertes como realizadas?` : `¿Dejar pendientes ${S.length} suertes? Se borra su fecha de realizada en la ficha.`)) return;
  S.forEach(r => { if (si) r.ok = true; else delete r.ok; labPgEjecutar(r, si); });
  save(); renderEstadoEdicion(); labE.sucio = true; labProgramacion(); toast(`✓ ${S.length} suerte${S.length === 1 ? '' : 's'} ${si ? 'realizada' : 'pendiente'}${S.length === 1 ? '' : 's'} · recuerda 🚀 Publicar`);
}
function labPgCerrar(){ labPgSel.clear(); labPgSelUlt = null; const e = document.getElementById('lab-pg'); if (e) e.innerHTML = ''; labE.pgOtro = {}; if (labE.sucio) { labE.sucio = false; renderVista(); } }
// Cambia un dato de una fila y lo pasa a la ficha (sin redibujar toda la página; se redibuja al cerrar)
function labPgPoner(id, campo, valor, redibujar, lote){   // lote = varias a la vez: guarda y redibuja labPgVarias
  if (!MODO_EDICION) return;
  const w = labPgSemana(), L = (DB.labores.prog || {})[w] || [], r = L.find(x => x.id === id); if (!r) return;
  const viejo = Object.assign({}, r);
  if (campo === 'contrTxt') campo = 'contr';
  if (campo === 'ha') valor = valor === '' ? '' : +String(valor).replace(',', '.');
  if (valor === '' || valor == null) delete r[campo]; else r[campo] = valor;
  const k = r.lab, key = r.key;
  if (campo === 'contr' || (campo === 'lab' && (k === 'fert') !== (viejo.lab === 'fert'))) delete r.ord;   // pasa a otro grupo: entra al final de esa ruta
  if (campo === 'lab') {   // cambió la labor: la fecha programada y lo copiado pasan a la nueva labor
    const v = ((DB.labores.reg || {})[key] || {})[viejo.lab] || {}; if (viejo.dia && v.p === viejo.dia) labSet(key, viejo.lab, 'p', '');
    delete r.impl; delete r.prod; const o = labSuertes().find(y => y.key === key), Lb = LAB_LABORES.find(L => L.k === k); if (o && Lb) r.ha = +(+labHa(o, Lb)).toFixed(2);
    if (r.dia && !r.ok) labSet(key, k, 'p', r.dia); if (r.contr) labSet(key, k, 'contr', r.contr); redibujar = true; }
  if (campo === 'dia' && !r.ok) { const v = ((DB.labores.reg || {})[key] || {})[k] || {}; if (r.dia) labSet(key, k, 'p', r.dia); else if (v.p === viejo.dia) labSet(key, k, 'p', ''); }
  if (campo === 'contr' || campo === 'impl' || campo === 'prod') labSet(key, k, campo, r[campo] || '');
  if (campo === 'ha' && r.pa) labSet(key, k, 'pha', r.ha === undefined ? '' : String(r.ha));
  if (r.ok && campo === 'ha') labPgEjecutar(r, true);
  if (lote) return;
  save(); renderEstadoEdicion(); labE.sucio = true;
  if (redibujar) labProgramacion();
}
// Ejecutada: realizada en la ficha con la fecha del día programado (o hoy) y el área (parcial si es menor que la de la suerte)
function labPgEjecutar(r, si){
  const key = r.key, k = r.lab, o = labSuertes().find(y => y.key === key);
  if (si) { labSet(key, k, 'tiene', 'si'); labSet(key, k, 'r', r.dia || labHoy());
    if (labRep(((DB.labores.reg || {})[key] || {})[k]).length) return;   // ya repartida entre contratistas en la ficha: no se pisa
    const area = o ? +o.x.area || 0 : 0;
    if (+r.ha > 0 && area && +r.ha < area - 0.005) { labSet(key, k, 'at', 'parcial'); labSet(key, k, 'ha', String(r.ha)); } else { labSet(key, k, 'at', ''); labSet(key, k, 'ha', ''); }
    if (r.contr) labSet(key, k, 'contr', r.contr);
    if (k !== 'fert' && !(((DB.labores.reg || {})[key] || {})[k] || {}).impl) labSet(key, k, 'impl', labPgImpl(r, o)); }   // se olvidó el implemento: queda el estándar
  else { labSet(key, k, 'tiene', ''); labSet(key, k, 'r', ''); labSet(key, k, 'at', ''); labSet(key, k, 'ha', ''); if (r.dia) labSet(key, k, 'p', r.dia); }
}
function labPgEventos(e){
  e.addEventListener('click', ev => { const t = ev.target;
    if (t.matches('[data-pg-cerrar]') || t.closest('.ms-x')) { labPgCerrar(); return; }
    const s = t.closest('[data-pg-sem]'); if (s) { const v = s.dataset.pgSem; labE.sem = v === 'hoy' ? labLunes(labHoy()) : labMas(labPgSemana(), +v); labE.pgOtro = {}; labE.pgDia = ''; labE.sucio = true; labProgramacion(); return; }
    const sc = t.closest('[data-pg-sec]'); if (sc) { labE.pgSec = sc.dataset.pgSec; labProgramacion(); return; }
    if (t.closest('[data-pg-limpiar]')) { ['pgContr', 'pgHac', 'pgZona', 'pgDia', 'pgOk', 'pgRot', 'pgImpl', 'pgEdad', 'pgTxt'].forEach(k => { labE[k] = ''; }); labProgramacion(); return; }
    if (t.closest('[data-pg-xl]')) { labPgExcel(); return; }
    if (t.closest('[data-pg-imp]')) { labPgImprimir(); return; }
    if (!MODO_EDICION) return;
    // Selección de varias
    if (t.closest('[data-pg-selx]')) { labPgSel.clear(); labPgSelPinta(); return; }
    const okt = t.closest('[data-pg-okt]'); if (okt) { labPgOkVarias(okt.dataset.pgOkt === '1'); return; }
    const cg = t.closest('[data-pg-ckg]'); if (cg) { const G = labPgGrupoTr(cg), si = !G.every(x => labPgSel.has(x.dataset.pgFila)); G.forEach(x => { if (si) labPgSel.add(x.dataset.pgFila); else labPgSel.delete(x.dataset.pgFila); }); setTimeout(labPgSelPinta, 0); return; }
    const ck = t.closest('[data-pg-ck]'); if (ck) { labPgSelTocar(ck.dataset.pgCk, ev.shiftKey); setTimeout(labPgSelPinta, 0); return; }
    const fs = (ev.ctrlKey || ev.metaKey || ev.shiftKey) && t.closest('tr[data-pg-fila]'); if (fs) { ev.preventDefault(); labPgSelTocar(fs.dataset.pgFila, ev.shiftKey); return; }
    const od = t.closest('[data-pg-ordia]');
    if (od) { const L = labProg()[labPgSemana()] || [], r = L.find(x => x.id === od.dataset.pgOrdia); if (!r) return;
      labPgHermanas(L, r).forEach(x => { delete x.ord; }); save(); renderEstadoEdicion(); labE.sucio = true; labProgramacion(); return; }
    // Área Total / Parcial: total = toda la suerte; parcial = escribir las hectáreas (pasa a la ficha como área a programar)
    const pa = t.closest('[data-pg-pa]');
    if (pa) { const [id, v] = pa.dataset.pgPa.split('|'), L = labProg()[labPgSemana()] || [], r = L.find(x => x.id === id); if (!r || !!r.pa === (v === '1')) return;
      const o = labSuertes().find(y => y.key === r.key), Lb = LAB_LABORES.find(X => X.k === r.lab) || LAB_LABORES[0];
      if (v === '1') { r.pa = 1; labSet(r.key, r.lab, 'pat', 'parcial'); }
      else { delete r.pa; if (o) r.ha = +(+labHa(o, Lb)).toFixed(2); labSet(r.key, r.lab, 'pat', ''); labSet(r.key, r.lab, 'pha', ''); }
      if (r.ok) labPgEjecutar(r, true);
      save(); renderEstadoEdicion(); labE.sucio = true; labProgramacion();
      if (v === '1') { const i = document.querySelector(`#lab-pg [data-pg="${id}|ha"]`); if (i) { i.focus(); i.select(); } }
      return; }
    const ok = t.closest('[data-pg-ok]');
    if (ok) { const L = labProg()[labPgSemana()] || [], r = L.find(x => x.id === ok.dataset.pgOk); if (!r) return;
      if (labPgSel.size > 1 && labPgSel.has(r.id)) { labPgOkVarias(!r.ok); return; }
      r.ok = !r.ok; if (!r.ok) delete r.ok; labPgEjecutar(r, !!r.ok); save(); renderEstadoEdicion(); labE.sucio = true; labProgramacion(); return; }
    const x = t.closest('[data-pg-x]');
    if (x) { const w = labPgSemana(), L = DB.labores.prog[w] || [], r = L.find(y => y.id === x.dataset.pgX); if (!r || !confirm(`¿Quitar ${r.s} de la programación de esta semana?`)) return;
      if (r.ok) labPgEjecutar(r, false);
      const v = ((DB.labores.reg || {})[r.key] || {})[r.lab] || {}; if (r.dia && v.p === r.dia) labSet(r.key, r.lab, 'p', '');
      DB.labores.prog[w] = L.filter(y => y !== r); if (!DB.labores.prog[w].length) delete DB.labores.prog[w]; if (!Object.keys(DB.labores.prog).length) delete DB.labores.prog;
      save(); renderEstadoEdicion(); labE.sucio = true; labProgramacion(); } });
  e.addEventListener('change', ev => { const pf = ev.target.dataset.pgF; if (pf) { labE[pf] = ev.target.value; labProgramacion(); return; }
    const tv = ev.target.dataset.pgTodas;
    if (tv) { let v = ev.target.value.trim(); if (!v) return; if (v === '__no') v = ''; else if (v === '__otro') { v = (prompt('Nombre del contratista para las seleccionadas:') || '').trim(); if (!v) { ev.target.value = ''; return; } } labPgVarias(tv, v); return; }
    const d = ev.target.dataset.pg; if (!d) return; const [id, campo] = d.split('|'), v = ev.target.value.trim();
    if (campo === 'contr' && v === '__otro') { labE.pgOtro = labE.pgOtro || {}; labE.pgOtro[id] = true; labPgPoner(id, 'contr', '', true); return; }
    if (campo === 'contr') { (labE.pgOtro || {})[id] = false; }
    if (labPgSel.size > 1 && labPgSel.has(id) && ['contr', 'contrTxt', 'dia', 'impl', 'prod'].includes(campo)) { labPgVarias(campo === 'contrTxt' ? 'contr' : campo, v); return; }
    labPgPoner(id, campo, v, campo === 'contr' || campo === 'dia'); });
  // Buscador: se redibuja al dejar de escribir y se devuelve el cursor al campo
  let espera = 0;
  e.addEventListener('input', ev => { if (ev.target.id !== 'pg-txt') return; labE.pgTxt = ev.target.value; clearTimeout(espera);
    espera = setTimeout(() => { const pos = ev.target.selectionStart; labProgramacion(); const i = document.getElementById('pg-txt'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } }, 300); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && e.innerHTML) { if (labPgSel.size) { labPgSel.clear(); labPgSelPinta(); } else labPgCerrar(); } });
  e.addEventListener('mousedown', ev => { if (MODO_EDICION && (ev.ctrlKey || ev.metaKey || ev.shiftKey) && ev.target.closest('tr[data-pg-fila]')) ev.preventDefault(); });   // Ctrl / Shift + clic selecciona: no abre listas ni marca texto
  // ⠿ Ordenar la ruta: con el teclado (↑ ↓) o arrastrando (ratón y dedo; con ratón también desde el código de la suerte)
  const vecina = (tr, d) => { const v = d < 0 ? tr.previousElementSibling : tr.nextElementSibling; return v && v.dataset.pgFila ? v : null; };
  e.addEventListener('keydown', ev => { const b = ev.target.closest('[data-pg-mv]'), d = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0; if (!b || !d) return; ev.preventDefault();
    const v = vecina(b.closest('tr'), d); if (!v) return; const id = b.dataset.pgMv; labPgMover(id, v.dataset.pgFila, d > 0);
    const n = e.querySelector(`[data-pg-mv="${id}"]`); if (n) { n.focus({preventScroll:true}); n.scrollIntoView({block:'nearest'}); } });
  e.addEventListener('pointerdown', ev => { if (!MODO_EDICION || ev.button || !ev.isPrimary || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    if (!ev.target.closest('[data-pg-mv]') && !(ev.pointerType === 'mouse' && ev.target.closest('.pg-s'))) return;
    const tr = ev.target.closest('tr[data-pg-fila]'), caja = e.querySelector('.ms-cuerpo'); if (!tr || !caja) return;
    if (ev.pointerType === 'mouse') ev.preventDefault();
    const pid = ev.pointerId, G = [tr]; for (let v = tr; (v = vecina(v, -1));) G.unshift(v); for (let v = tr; (v = vecina(v, 1));) G.push(v);
    const y0 = ev.clientY, s0 = caja.scrollTop; let y = y0, activo = false, dest = null, reloj = 0;
    const marca = () => { G.forEach(x => x.classList.remove('pg-antes', 'pg-desp')); if (dest) dest.tr.classList.add(dest.d ? 'pg-desp' : 'pg-antes'); };
    const pinta = () => { tr.style.transform = `translateY(${y - y0 + caja.scrollTop - s0}px)`; dest = null;
      const O = G.filter(x => x !== tr), i = O.findIndex(x => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2; });
      if (O.length) dest = i < 0 ? {tr:O[O.length - 1], d:true} : {tr:O[i], d:false}; marca(); };
    const rueda = () => { const r = caja.getBoundingClientRect(), v = y < r.top + 60 ? y - r.top - 60 : y > r.bottom - 60 ? y - r.bottom + 60 : 0; if (v) { caja.scrollTop += Math.max(-18, Math.min(18, v / 3)); pinta(); } };
    const mueve = m => { if (m.pointerId !== pid) return; y = m.clientY;
      if (!activo) { if (Math.abs(y - y0) < 5) return; activo = true; tr.classList.add('pg-mueve'); e.classList.add('pg-arr'); reloj = setInterval(rueda, 16); }
      m.preventDefault(); pinta(); };
    const fin = (m, si) => { if (m.pointerId !== undefined && m.pointerId !== pid) return; clearInterval(reloj);
      document.removeEventListener('pointermove', mueve); document.removeEventListener('pointerup', suelta); document.removeEventListener('pointercancel', corta); window.removeEventListener('keydown', esc1, true);
      if (!activo) return; const D = dest; dest = null; marca(); tr.style.transform = ''; tr.classList.remove('pg-mueve'); e.classList.remove('pg-arr');
      const traga = c => { c.stopPropagation(); c.preventDefault(); }; window.addEventListener('click', traga, true); setTimeout(() => window.removeEventListener('click', traga, true), 0);   // soltar por fuera no cierra la ventana
      if (si && D && tr.isConnected) labPgMover(tr.dataset.pgFila, D.tr.dataset.pgFila, D.d); };
    const suelta = m => fin(m, true), corta = m => fin(m, false), esc1 = k => { if (k.key === 'Escape' && activo) { k.stopImmediatePropagation(); fin(k, false); } };
    document.addEventListener('pointermove', mueve, {passive:false}); document.addEventListener('pointerup', suelta); document.addEventListener('pointercancel', corta); window.addEventListener('keydown', esc1, true); });
}
// Filas de la semana con lo que muestra la lista (mismos filtros), agrupadas como en pantalla: sección → contratista → día
function labPgFilas(){
  labPgMapa = null;
  const w = labPgSemana(), porKey = new Map(labSuertes().map(o => [o.key, o]));
  const info = r => { const o = porKey.get(r.key), Lb = LAB_LABORES.find(L => L.k === r.lab) || {};
    return {r, o, Lb, hac:msHacN(o ? o.x.hac : r.hac) || '', zona:o ? o.x.zona : r.z, dia:r.dia ? `${['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][new Date(r.dia + 'T00:00:00').getDay()]} ${labF(r.dia)}` : ''}; };
  return labPgGrupos(labPgFiltrar(labProg()[w] || [])).map(g => ({S:g.S, R:g.R, contrs:g.contrs.map(c => ({c:c.c, filas:c.filas.map(info)}))}));
}
const labPgFiltroTxt = () => [labE.pgSec ? labPgSecDe(labE.pgSec).n : '', labE.pgContr || '', labE.pgHac ? msHacN(labE.pgHac) : '', labE.pgZona ? 'Zona ' + labE.pgZona : '',
  labE.pgDia ? (labE.pgDia === 'sin' ? 'Sin día' : labF(labE.pgDia)) : '', labE.pgOk ? (labE.pgOk === 'ok' ? 'Realizadas' : 'Pendientes') : '',
  labE.pgImpl && labE.pgSec !== 'fert' ? labE.pgImpl : '', labE.pgEdad ? (LAB_PG_EDADES.find(x => x[0] === labE.pgEdad) || [])[1] + ' después de cosecha' : '',
  labE.pgRot ? (labE.pgRot === 'si' ? 'Roturación completa' : 'Falta roturación') : '', labE.pgTxt ? `«${labE.pgTxt}»` : ''].filter(Boolean).join(' · ');
// Una hoja por contratista y labor (Riocas Roturación, Riocas Fertilización, Agromorales Roturación…) y al final el Resumen
function labPgExcel(){
  cargarXLSX().then(XLSX => { const w = labPgSemana(), G = labPgFilas(), ha = R => +sum(R, x => +x.r.ha || 0).toFixed(2), wb = XLSX.utils.book_new(), usados = new Set();
    const sem = `Semana del ${labF(w)} al ${labF(labMas(w, 6))}${labPgFiltroTxt() ? ' · ' + labPgFiltroTxt() : ''}`;
    const nombre = (c, l) => { const lim = s => s.replace(/[:\\/?*\[\]']/g, ' ').replace(/\s+/g, ' ').trim(); let n = '', i = 1;   // Excel: máximo 31 letras y sin repetir
      do { const f = ' ' + lim(l) + (i > 1 ? ' ' + i : ''); n = lim(c).slice(0, 31 - f.length).trim() + f; n = n.trim(); i++; } while (usados.has(n.toLowerCase())); usados.add(n.toLowerCase()); return n; };
    const H = G.flatMap(g => g.contrs.map(c => ({S:g.S, c:c.c, filas:c.filas}))).sort((a, b) => labPgOrdenContr(a.c) - labPgOrdenContr(b.c) || a.c.localeCompare(b.c));   // sort estable: roturación antes que fertilización
    const res = [['Programación semanal · Resumen'], [sem], [], ['Contratista', 'Labor', 'Suertes', 'Área (ha)', 'Realizada (ha)', 'Pendiente (ha)']];
    H.forEach(h => { const ok = ha(h.filas.filter(f => f.r.ok)), tot = ha(h.filas), fert = h.S.k === 'fert';
      const filas = [[`Programación semanal · ${h.c} · ${h.S.n}`], [sem], [`${h.filas.length} suertes · ${msN(tot, 2)} ha`], [],
        ['Orden', 'Día', 'Suerte', 'Hacienda', 'Zona', 'Labor', fert ? 'Producto o mezcla' : 'Implemento', 'Área (ha)', 'Total / parcial', 'Estado', 'Observación'],
        ...h.filas.map((f, i) => [i + 1, f.dia, f.r.s, f.hac, +f.zona || (f.zona ?? ''), f.Lb.n || f.r.lab, fert ? (f.r.prod || '') : labPgImpl(f.r, f.o), +(+f.r.ha || 0).toFixed(2), f.r.pa ? 'Parcial' : 'Total', f.r.ok ? 'Realizada' : 'Pendiente', f.r.obs || '']),
        ['', '', '', '', '', '', 'Total', tot]];
      XLSX.utils.book_append_sheet(wb, hoja(XLSX, filas, [7, 12, 12, 16, 6, 16, 22, 10, 14, 12, 34]), nombre(h.c, h.S.n));
      res.push([h.c, h.S.n, h.filas.length, tot, ok, +(tot - ok).toFixed(2)]); });
    if (!H.length) { toast('ℹ️ No hay suertes con ese filtro para descargar'); return; }
    const T = G.flatMap(g => g.contrs.flatMap(c => c.filas)), okT = ha(T.filter(f => f.r.ok));
    res.push(['Total', '', T.length, ha(T), okT, +(ha(T) - okT).toFixed(2)]);
    XLSX.utils.book_append_sheet(wb, hoja(XLSX, res, [24, 18, 9, 11, 14, 14]), nombre('Resumen', ''));
    XLSX.writeFile(wb, `programacion-labores-${w}.xlsx`); });
}
function labPgImprimir(){
  const w = labPgSemana(), G = labPgFilas(), v = window.open('', '_blank'); if (!v) { toast('⚠ El navegador bloqueó la ventana de impresión'); return; }
  const ha = R => msN(sum(R, x => +(x.r || x).ha || 0), 1), nT = sum(G, g => g.R.length);
  v.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Programación semanal ${w}</title><style>
    body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f172a;margin:24px}h1{font-size:20px;margin:0}p{margin:4px 0 14px;color:#475569;font-size:13px}
    h2{font-size:16px;margin:18px 0 6px;padding:6px 10px;border-left:5px solid var(--c);background:#f8fafc}h2 span,h3 span{font-weight:500;color:#475569;font-size:12.5px}
    h3{font-size:13px;margin:10px 0 4px}table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:6px}th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left}th{background:#f1f5f9}td.n{text-align:right}
    .firma{margin-top:28px;font-size:12px;color:#475569}@media print{body{margin:10mm}h2{break-after:avoid}table{break-inside:auto}}</style></head><body>
    <h1>📅 Programación semanal · Control labores campo</h1><p>Riopaila Agrícola S.A. · Semana del ${labF(w)} al ${labF(labMas(w, 6))}${labPgFiltroTxt() ? ' · ' + esc(labPgFiltroTxt()) : ''} · ${nT} suertes · ${ha(G.flatMap(g => g.R))} ha</p>
    ${G.map(g => `<h2 style="--c:${g.S.col}">${g.S.ico} ${g.S.n} <span>· ${g.R.length} suertes · ${ha(g.R)} ha</span></h2>
      ${g.contrs.map(c => `<h3>👷 ${esc(c.c)} <span>· ${c.filas.length} suertes · ${ha(c.filas)} ha</span></h3>
        <table><thead><tr><th>#</th><th>Día</th><th>Suerte</th><th>Hacienda</th><th>Labor</th><th>${g.S.k === 'fert' ? 'Producto o mezcla' : 'Implemento'}</th><th>Área (ha)</th><th>Estado</th><th>Observación</th></tr></thead><tbody>
        ${c.filas.map((f, i) => `<tr><td class="n">${i + 1}</td><td>${esc(f.dia)}</td><td><b>${esc(f.r.s)}</b></td><td>${esc(f.hac)}</td><td>${esc(f.Lb.n || f.r.lab)}</td><td>${esc(f.r.lab === 'fert' ? f.r.prod || '' : labPgImpl(f.r, f.o))}</td><td class="n">${msN(f.r.ha, 2)}${f.r.pa ? ' <small>parcial</small>' : ''}</td><td>${f.r.ok ? 'Realizada' : 'Pendiente'}</td><td>${esc(f.r.obs || '')}</td></tr>`).join('')}</tbody></table>`).join('')}`).join('')}
    <div class="firma">Elaborado por: Luis Acosta · Especialista de Ingeniería Agrícola y Operaciones Campo</div>
    <script>setTimeout(() => print(), 300)<\/script></body></html>`);
  v.document.close();
}

// ── 📊 Indicadores: gráficos de las suertes de la tabla (con los filtros de zona, hacienda y búsqueda) ──
// Colores: estados con la paleta de estado (verde realizada, rojo pendiente, gris sin dato); contratistas y labores con
// los puestos de la paleta categórica validada, siempre en el mismo orden (el color sigue al contratista, no a su puesto).
const LAB_IND_EST = [['hecha', 'Realizada', '#0ca30c'], ['pend', 'Pendiente', '#d03b3b'], ['sin', 'Sin dato', '#a3aab5']];
const LAB_CAT = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300'];
const LAB_GRIS = '#64748b', LAB_SIN = '#cbd5e1';
const labColorContr = n => n === 'Sin anotar' ? LAB_SIN : LAB_CONTR.includes(n) ? LAB_CAT[LAB_CONTR.indexOf(n)] : LAB_GRIS;
function labIndDatos(){
  const t = norm(labE.txt);
  const A = labSuertes().filter(o => (!labE.zona || String(o.x.zona) === labE.zona) && (!labE.hac || o.x.hac === labE.hac)
    && (!t || norm(`${o.x.s} ${o.x.hac} ${o.x.variedad || ''} ${o.x.zonaAgro || ''} ${o.bengala || ''}`).includes(t)));
  const suma = (m, k, v) => { m[k] = (m[k] || 0) + v; };
  const impl = {}, prod = {}, hac = {};
  const por = LAB_LABORES.map(Lb => { const d = {Lb, hecha:0, pend:0, sin:0, nH:0, nP:0, nS:0, contr:{}};
    A.forEach(o => { const e = labEstado(o, Lb).e, x = o.reg[Lb.k] || {};
      if (e === 'hecha') { const h = labHaReal(o, x); d.hecha += h; d.nH++;
        const nc = c => !c ? 'Sin anotar' : LAB_CONTR.includes(c) ? c : 'Otros', R = labRep(x);
        if (R.length) R.forEach(p => suma(d.contr, nc(p.c), +p.ha || 0)); else suma(d.contr, nc(x.contr), h);
        if (Lb.k !== 'fert') suma(impl, x.impl || 'Sin anotar', h); else suma(prod, x.prod || 'Sin anotar', h); }
      else if (e === 'sindato') { d.sin += o.x.area || 0; d.nS++; }
      else if (labPorHacer(e)) { const h = labHa(o, Lb); d.pend += h; d.nP++; const z = hac[o.x.hac || '—'] = hac[o.x.hac || '—'] || {}; suma(z, Lb.k, h); } });
    return d; });
  // Pendientes tardías (más de LAB_TARDE días después de cosecha) vs a tiempo, por labor (1ra, 2da roturación y fertilización);
  // por hacienda (ha tardías de cada labor) y suertes más críticas (más días después de cosecha, con lo que les falta)
  const hacT = {}, crit = [];
  const tarde = LAB_LABORES.map(Lb => { const d = {G:{n:Lb.n, ico:Lb.ico}, Lb, t:0, nt:0, a:0, na:0};
    A.forEach(o => { if (!labPorHacer(labEstado(o, Lb).e)) return; const h = +labHa(o, Lb) || 0;
      if (o.dd > LAB_TARDE) { d.t += h; d.nt++; const z = hacT[o.x.hac || '—'] = hacT[o.x.hac || '—'] || {}; suma(z, Lb.k, h); } else { d.a += h; d.na++; } });
    return d; });
  A.forEach(o => { if (o.dd <= LAB_TARDE) return; const P = LAB_LABORES.filter(Lb => labPorHacer(labEstado(o, Lb).e)); if (P.length) crit.push({o, P}); });
  crit.sort((a, b) => b.o.dd - a.o.dd || b.P.length - a.P.length);
  return {A, por, impl, prod, hac, tarde, hacT, crit};
}
// Dona en SVG: items [{n, v, c}]; cada pedazo con su globo
function labDona(items, centro, sub){
  const R = 40, C = 2 * Math.PI * R, I = items.filter(i => i.v > 0), tot = sum(I, i => i.v) || 1, gap = I.length > 1 ? 1.6 : 0;
  let off = 0;
  const segs = I.map(i => { const len = i.v / tot * C, s = `<circle r="${R}" cx="50" cy="50" fill="none" stroke="${i.c}" stroke-width="15" stroke-dasharray="${Math.max(len - gap, 0.01)} ${C}" stroke-dashoffset="${-off}" data-tip="${esc(`${i.n}: ${msN(i.v, 1)} ha · ${msN(i.v / tot * 100, 0)}%`)}"/>`; off += len; return s; }).join('');
  return `<svg viewBox="0 0 100 100" class="li-dona" role="img" aria-label="${esc(sub)}"><g transform="rotate(-90 50 50)"><circle r="${R}" cx="50" cy="50" fill="none" stroke="#f1f5f9" stroke-width="15"/>${segs}</g>
    <text x="50" y="50" text-anchor="middle" class="li-dona-v">${centro}</text><text x="50" y="62" text-anchor="middle" class="li-dona-s">${esc(sub)}</text></svg>`;
}
const labLeyenda = items => `<div class="li-ley">${items.map(i => `<span><i style="background:${i.c}"></i>${esc(i.n)}${i.v != null ? ` <b>${msN(i.v, 1)} ha</b>` : ''}</span>`).join('')}</div>`;
// Barra horizontal apilada: segmentos [{n, v, c}], largo proporcional a max
const labBarra = (segs, max, etiqueta) => { const tot = sum(segs, s => s.v);
  return `<div class="li-fila"><span class="li-fila-n" title="${esc(etiqueta)}">${esc(etiqueta)}</span><div class="li-pista"><div class="li-hbar" style="width:${max ? tot / max * 100 : 0}%">${segs.filter(s => s.v > 0).map(s =>
    `<i style="flex:${s.v};background:${s.c}" data-tip="${esc(`${etiqueta} · ${s.n}: ${msN(s.v, 1)} ha (${msN(s.v / tot * 100, 0)}%)`)}"></i>`).join('')}</div></div><span class="li-fila-v">${msN(tot, 1)}</span></div>`; };
function labIndicadores(){
  const el = (() => { let e = document.getElementById('lab-ind'); if (!e) { e = document.createElement('div'); e.id = 'lab-ind'; document.body.appendChild(e); labIndEventos(e); } return e; })();
  const D = labIndDatos(), Ab = D.A.filter(o => !o.cierre), haT = sum(Ab, o => o.x.area || 0), Cz = D.A.filter(o => o.cierre);
  const filtros = [labE.zona ? `Zona ${labE.zona}` : '', labE.hac ? msHacN(labE.hac) : '', labE.txt ? `«${labE.txt}»` : ''].filter(Boolean).join(' · ') || 'Todas las suertes';
  // Recuadros: % del área realizada por labor
  const tiles = D.por.map(d => { const tot = d.hecha + d.pend + d.sin, p = tot ? d.hecha / tot * 100 : 0;
    return `<div class="li-tile" style="--c:${d.Lb.col}"><span class="li-tile-t">${d.Lb.ico} ${d.Lb.n}</span><b>${msN(p, 0)}%</b><small>${msN(d.hecha, 1)} de ${msN(tot, 1)} ha realizadas</small></div>`; }).join('');
  // 1. Área por labor: realizada / pendiente / sin dato
  const maxL = Math.max(...D.por.map(d => d.hecha + d.pend + d.sin), 0);
  const g1 = D.por.map(d => labBarra(LAB_IND_EST.map(([k, n, c]) => ({n, v:d[k], c})), maxL, d.Lb.n)).join('');
  // 2. Participación por contratista (ha realizadas), una dona por labor
  // Las donas muestran solo lo anotado en las fichas; lo realizado sin anotar va en una nota debajo
  const nota = v => v > 0.005 ? `<div class="li-nota">+ ${msN(v, 1)} ha realizadas sin anotar en la ficha</div>` : '';
  const nombresC = [...LAB_CONTR, 'Otros'];
  const g2 = D.por.map(d => { const I = nombresC.map(n => ({n, v:d.contr[n] || 0, c:labColorContr(n)})), an = sum(I, i => i.v);
    return `<div class="li-dona-c"><div class="li-sub">${d.Lb.ico} ${d.Lb.n}</div>${an ? labDona(I, msN(an, 1), 'ha anotadas') : `<div class="li-vacio">${d.hecha ? 'Sin contratistas anotados' : 'Sin labores realizadas'}</div>`}${nota(d.contr['Sin anotar'] || 0)}</div>`; }).join('');
  const usadosC = nombresC.filter(n => D.por.some(d => d.contr[n]));
  // 3. Implemento (roturaciones realizadas) y 4. productos de fertilización (orden por hectáreas; Subesca y Triple con color fijo)
  const lista = (M, color) => Object.entries(M).filter(([n]) => n !== 'Sin anotar').sort((a, b) => b[1] - a[1]).map(([n, v], i) => ({n, v, c:color(n, i)}));
  const Im = lista(D.impl, (n, i) => LAB_IMPL.includes(n) ? LAB_CAT[LAB_IMPL.indexOf(n)] : LAB_GRIS), Pr = lista(D.prod, (n, i) => LAB_CAT[i] || LAB_GRIS);
  const donaL = (I, M, vacio) => I.length ? `<div class="li-dona-l">${labDona(I, msN(sum(I, i => i.v), 1), 'ha anotadas')}${labLeyenda(I)}</div>${nota(M['Sin anotar'] || 0)}` : `<div class="li-vacio">${vacio}</div>${nota(M['Sin anotar'] || 0)}`;
  // 5. Pendiente por hacienda (apilado por labor)
  const H = Object.entries(D.hac).map(([h, z]) => ({h, z, t:sum(Object.values(z), v => v)})).sort((a, b) => b.t - a.t), maxH = H.length ? H[0].t : 0;
  const g5 = H.slice(0, 14).map(r => labBarra(LAB_LABORES.map(Lb => ({n:Lb.n, v:r.z[Lb.k] || 0, c:Lb.col})), maxH, msHacN(r.h) || r.h)).join('');
  // 6. Tortas de pendientes tardías (+60 días después de cosecha) vs a tiempo, por roturación y fertilización
  const LAB_TD = [['t', `Tardías +${LAB_TARDE} d`, '#d03b3b'], ['a', `A tiempo (≤ ${LAB_TARDE} d)`, '#eda100']];
  const g6 = D.tarde.map(d => { const tot = d.t + d.a, I = LAB_TD.map(([k, n, c]) => ({n, v:d[k], c}));
    return `<div class="li-dona-c"><div class="li-sub">${d.G.ico} ${d.G.n}</div>${tot ? labDona(I, `${msN(d.t / tot * 100, 0)}%`, 'tardías') + `<div class="li-td"><b>${d.nt} suertes · ${msN(d.t, 1)} ha</b> tardías<br><span>${d.na} suertes · ${msN(d.a, 1)} ha a tiempo</span></div>` : '<div class="li-vacio">Nada pendiente ✓</div>'}</div>`; }).join('');
  // 7. Tardías por hacienda (barras apiladas por labor) y 8. suertes más críticas
  const HT = Object.entries(D.hacT).map(([h, z]) => ({h, z, t:sum(Object.values(z), v => v)})).sort((a, b) => b.t - a.t), maxHT = HT.length ? HT[0].t : 0;
  const g7 = HT.map(r => labBarra(LAB_LABORES.map(Lb => ({n:Lb.n, v:r.z[Lb.k] || 0, c:Lb.col})), maxHT, msHacN(r.h) || r.h)).join('');
  const g8 = D.crit.length ? `<div class="li-crit-w"><table class="li-crit"><thead><tr><th>#</th><th>Suerte</th><th>Hacienda</th><th class="n">Área (ha)</th><th class="n">Días después de cosecha</th><th>Le falta</th></tr></thead><tbody>${D.crit.slice(0, 15).map(({o, P}, i) => `<tr><td class="li-n">${i + 1}</td><td><b>${esc(o.x.s)}</b></td><td>${esc(msHacN(o.x.hac) || '')}</td><td class="n">${msN(o.x.area, 2)}</td><td class="n li-dias">${o.dd}</td><td>${LAB_LABORES.map(Lb => `<span class="li-tag${P.includes(Lb) ? '' : ' li-tag-no'}" style="--c:${Lb.col}">${Lb.ico} ${esc(Lb.c || Lb.n)}</span>`).join(' ')}</td></tr>`).join('')}</tbody></table></div>${D.crit.length > 15 ? `<div class="li-nota">… y ${D.crit.length - 15} suertes tardías más: en la tabla usa el botón «Tardías +${LAB_TARDE} d»</div>` : ''}` : '<div class="li-vacio">Ninguna suerte tardía ✓</div>';
  const tarjeta = (tit, sub, cuerpo, ancho) => `<section class="li-card${ancho ? ' li-ancha' : ''}"><h3>${tit}</h3>${sub ? `<p class="li-p">${sub}</p>` : ''}${cuerpo}</section>`;
  el.innerHTML = `<div class="ms-fondo li-fondo" data-li-cerrar><div class="ms-ficha li-modal" role="dialog" aria-label="Indicadores del control de labores">
    <div class="ms-fh"><div><b>📊 Indicadores · Control labores campo</b><small>${esc(filtros)} · ${Ab.length} suertes en proceso · ${msN(haT, 1)} ha${Cz.length ? ` · ${Cz.length} cerradas (${msN(sum(Cz, o => o.x.area || 0), 1)} ha)` : ''}</small></div><button type="button" class="ms-x" data-li-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      <div class="li-tiles">${tiles}</div>
      <div class="li-grid">
        ${tarjeta('Área realizada vs pendiente por labor', 'Hectáreas · pasa el mouse (o toca) cada color para ver el detalle', `${labLeyenda(LAB_IND_EST.map(([, n, c]) => ({n, c})))}${g1}`, true)}
        ${tarjeta(`Pendientes tardías (más de ${LAB_TARDE} días después de cosecha)`, `Del área pendiente de cada labor, cuánta ya pasó de ${LAB_TARDE} días desde el corte: el dato llega tarde para roturar o fertilizar`, `${labLeyenda(LAB_TD.map(([, n, c]) => ({n, c})))}<div class="li-donas">${g6}</div>`, true)}
        ${tarjeta('Tardías por hacienda', `Hectáreas pendientes con más de ${LAB_TARDE} días después de cosecha, por labor · pasa el mouse por cada color`, HT.length ? `${labLeyenda(LAB_LABORES.map(Lb => ({n:Lb.n, c:Lb.col})))}${g7}` : '<div class="li-vacio">Ninguna hacienda con labores tardías ✓</div>', true)}
        ${tarjeta('Suertes más críticas', `Las suertes tardías con más días después de cosecha y lo que les falta (1ra, 2da roturación o fertilización)${D.crit.length ? ` · ${D.crit.length} en total` : ''}`, g8, true)}
        ${tarjeta('Participación por contratista', 'Hectáreas realizadas por contratista en cada labor (lo anotado en la ficha 📝)', `${usadosC.length ? labLeyenda(usadosC.map(n => ({n, c:labColorContr(n)}))) : ''}<div class="li-donas">${g2}</div>`, true)}
        ${tarjeta('Implemento en roturación', 'Hectáreas de roturación realizadas (1ra y 2da) por implemento', donaL(Im, D.impl, 'Aún no hay implementos anotados'))}
        ${tarjeta('Productos de fertilización', 'Hectáreas fertilizadas por producto o mezcla', donaL(Pr, D.prod, 'Aún no hay productos anotados'))}
        ${tarjeta('Área pendiente por hacienda', `Hectáreas pendientes por labor${H.length > 14 ? ` · las 14 haciendas con más área (de ${H.length})` : ''}`, H.length ? `${labLeyenda(LAB_LABORES.map(Lb => ({n:Lb.n, c:Lb.col})))}${g5}` : '<div class="li-vacio">Nada pendiente ✓</div>', true)}
      </div>
      <div class="li-tip" hidden></div>
    </div></div></div>`;
}
function labIndCerrar(){ const e = document.getElementById('lab-ind'); if (e) e.innerHTML = ''; }
// Globo de los gráficos: con el mouse sigue el puntero; en el celular aparece al tocar
function labIndEventos(e){
  const tip = () => e.querySelector('.li-tip');
  const mostrar = ev => { const m = ev.target.closest && ev.target.closest('[data-tip]'), T = tip(); if (!T) return;
    if (!m) { T.hidden = true; return; }
    T.textContent = m.dataset.tip; T.hidden = false;
    const w = T.offsetWidth, x = Math.min(ev.clientX + 12, innerWidth - w - 8), y = ev.clientY - T.offsetHeight - 10;
    T.style.left = Math.max(8, x) + 'px'; T.style.top = (y < 8 ? ev.clientY + 16 : y) + 'px'; };
  e.addEventListener('pointermove', mostrar); e.addEventListener('pointerdown', mostrar);
  e.addEventListener('pointerleave', () => { const T = tip(); if (T) T.hidden = true; });
  e.addEventListener('click', ev => { if (ev.target.matches('[data-li-cerrar]') || ev.target.closest('.ms-x')) labIndCerrar(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && e.innerHTML) labIndCerrar(); });
}

// ── 📋 Realizado y pendiente: cada labor de cada suerte (también las cerradas) con su fecha, los días después de cosecha al
// ejecutarla y si fue oportuna o tardía (fin de la ventana de ⚙️ Parámetros). Pendientes: a tiempo o vencidas según los
// días después de cosecha de hoy. Filtros propios (labE.rp) y descarga a Excel de lo filtrado.
const LAB_RP_OP = {ok:{hecha:'Oportuna', pend:'A tiempo'}, tarde:{hecha:'Tardía', pend:'Vencida'}, sf:{hecha:'Sin fecha', pend:'—'}};
const labRpDef = () => ({lab:'', est:'', op:'', hac:'', z:'', desde:'', hasta:'', txt:''});
// Labor del filtro: una labor, 'rot' (toda la roturación), 'unica' (roturación de las suertes con única) o 'rotur1' (1ra sin las de única; 'rotur' a secas = toda la 1ra, como en los recuadros)
const labRpLab = (x, v) => !v || (v === 'rot' ? LAB_ROT.includes(x.L.k) : v === 'unica' ? x.L.k === 'rotur' && labUnica(x.o) === 'si' : v === 'rotur1' ? x.L.k === 'rotur' && labUnica(x.o) !== 'si' : x.L.k === v);
function labRpFilas(){
  const P = labPar(), out = [];
  labSuertes().forEach(o => LAB_LABORES.forEach(L => { const e = labEstado(o, L).e, r = o.reg[L.k] || {}, fin = P[L.k][1];
    const comun = {o, L, fin, suelo:labSueloN(r.suelo), contr:labContrTxt(r), como:L.k === 'fert' ? [r.prod, r.dosis ? 'dosis ' + r.dosis : ''].filter(Boolean).join(' · ') : (r.impl || '')};
    if (e === 'hecha') { const op = labOport(o, L); out.push(Object.assign(comun, {est:'hecha', f:r.r || '', d:op ? op.d : null, op:op ? (op.tarde ? 'tarde' : 'ok') : 'sf', ha:labHaReal(o, r), parcial:r.at === 'parcial'})); }
    else if (labPorHacer(e)) out.push(Object.assign(comun, {est:'pend', f:r.p || '', d:o.dd, op:o.dd > fin ? 'tarde' : 'ok', ha:labHa(o, L)})); }));
  return out;
}
function labRpFiltradas(F){
  const f = labE.rp;
  const t = norm(f.txt || '');
  return F.filter(x => labRpLab(x, f.lab) && (!t || norm(`${x.o.x.s} ${x.o.x.hac} ${x.contr || ''} ${x.como || ''} ${x.L.n}`).includes(t)) && (!f.est || x.est === f.est) && (!f.op || x.op === f.op) && (!f.hac || x.o.x.hac === f.hac) && (!f.z || String(x.o.x.zona) === f.z)
    && (!f.desde || (x.est === 'hecha' && x.f >= f.desde)) && (!f.hasta || (x.est === 'hecha' && x.f && x.f <= f.hasta)))
    .sort((a, b) => (labCorteRef(a.o) < LAB_PROM_DESDE) - (labCorteRef(b.o) < LAB_PROM_DESDE) || (b.d ?? -1e9) - (a.d ?? -1e9) || a.o.x.s.localeCompare(b.o.x.s));   // días después de cosecha de mayor a menor; las de corte 2025 al final   // días después de cosecha de mayor a menor
}
const labRpEl = () => { let e = document.getElementById('lab-rp'); if (!e) { e = document.createElement('div'); e.id = 'lab-rp'; document.body.appendChild(e); labRpEventos(e); } return e; };
function labRealizado(){
  labE.rp = labE.rp || labRpDef();
  const el = labRpEl(), F = labRpFilas(), f = labE.rp, A = labRpFiltradas(F);
  const base = F.filter(x => (!f.hac || x.o.x.hac === f.hac) && (!f.z || String(x.o.x.zona) === f.z));
  const s = a => sum(a, x => x.ha);
  const tiles = LAB_LABORES.map(L => { const R = base.filter(x => x.L === L), H = R.filter(x => x.est === 'hecha'), Pn = R.filter(x => x.est === 'pend');
    const b = (est, op, txt, arr, cls) => `<button type="button" class="rp-b rp-${cls}${f.lab === L.k && f.est === est && f.op === op ? ' on' : ''}" data-rp-set="${L.k}|${est}|${op}" title="Ver en la tabla"><b>${arr.length}</b> ${txt}<small>${msN(s(arr), 1)} ha</small></button>`;
    const mR = labProm(H.map(x => ({d:x.d, c:labCorteRef(x.o)}))), mP = labProm(Pn.map(x => ({d:x.d, c:labCorteRef(x.o)})));
    return `<div class="rp-tile" style="--c:${L.col}"><div class="rp-tt">${L.ico} ${L.n}</div>
      <div class="rp-prom" title="${esc(labPromT(mR, 'al ejecutar (realizadas)') + '\n' + labPromT(mP, 'de las pendientes (a hoy)'))}">⏱ Prom. días después de cosecha: <b>${labPromTxt(mR) || '—'}</b> al ejecutar · <b>${labPromTxt(mP) || '—'}</b> pendientes</div>
      <div class="rp-g"><span class="rp-gl">Realizadas</span>${b('hecha', 'ok', 'oportunas', H.filter(x => x.op === 'ok'), 'ok')}${b('hecha', 'tarde', 'tardías', H.filter(x => x.op === 'tarde'), 'ta')}</div>
      <div class="rp-g"><span class="rp-gl">Pendientes</span>${b('pend', 'ok', 'a tiempo', Pn.filter(x => x.op === 'ok'), 'at')}${b('pend', 'tarde', 'vencidas', Pn.filter(x => x.op === 'tarde'), 've')}</div></div>`; }).join('');
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${sel === v ? 'selected' : ''}>${esc(t)}</option>`;
  const hacs = [...new Set(F.map(x => x.o.x.hac).filter(Boolean))].sort();
  const fila = x => `<tr${labCorteRef(x.o) < LAB_PROM_DESDE ? ' class="lab-vieja" title="Fecha de corte de 2025 (en el maestro): no cuenta en el promedio"' : ''}><td class="b">${esc(x.o.x.s)}${x.o.cierre ? (MODO_EDICION ? ` <button type="button" class="rp-abrir" data-rp-abrir="${esc(x.o.key)}" title="${esc(x.o.cierre.t)} · tocar para reabrir la suerte (vuelve a sumar en proceso)">🔒 Reabrir</button>` : ` <span title="${esc(x.o.cierre.t)}">🔒</span>`) : ''}</td><td>${esc(msHacN(x.o.x.hac))}</td><td>${esc(x.o.x.zona ?? '')}</td>
    <td><span class="rp-lab" style="--c:${x.L.col}">${x.L.ico} ${esc(x.L.c)}</span></td><td>${x.est === 'hecha' ? '<span class="rp-e ok">Realizada</span>' : '<span class="rp-e pe">Pendiente</span>'}</td>
    <td>${labF(x.o.x.ultCorte)}</td><td>${x.est === 'hecha' ? labF(x.f) : x.f ? `<span class="meta">prog.</span> ${labF(x.f)}` : '—'}</td><td class="n">${x.d ?? '—'}</td>
    <td><span class="rp-op ${x.op}" title="Ventana hasta el día ${x.fin}">${LAB_RP_OP[x.op][x.est]}</span></td><td>${esc(x.suelo)}</td><td>${esc(x.contr)}</td><td>${esc(x.como)}</td><td class="n">${msN(x.ha, 2)}${x.parcial ? ' <small class="meta">parcial</small>' : ''}</td></tr>`;
  const hayF = Object.keys(f).some(k => f[k]);
  el.innerHTML = `<div class="ms-fondo li-fondo" data-rp-cerrar><div class="ms-ficha li-modal rp-modal" role="dialog" aria-label="Realizado y pendiente">
    <div class="ms-fh"><div><b>📋 Realizado y pendiente · Control labores campo</b><small>Cada labor de cada suerte (también las cerradas): fecha, días después de cosecha al ejecutarla y si fue oportuna o tardía según la ventana de ⚙️ Parámetros</small></div><button type="button" class="ms-x" data-rp-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      <div class="rp-tiles">${tiles}</div>
      <div class="rp-fil">
        <input type="search" id="rp-txt" class="rp-buscar" placeholder="Buscar suerte, hacienda, contratista, implemento…" value="${esc(f.txt || '')}">
        <select data-rp-f="lab">${opt('', 'Todas las labores', f.lab)}${opt('rot', '🚜 Roturación (toda)', f.lab)}${opt('rotur1', '1ra roturación', f.lab)}${f.lab === 'rotur' ? opt('rotur', '1ra roturación (con única)', f.lab) : ''}${opt('rotur2', '2da roturación', f.lab)}${opt('unica', 'Única roturación', f.lab)}${opt('fert', '🌱 Fertilización', f.lab)}</select>
        <select data-rp-f="est">${opt('', 'Realizadas y pendientes', f.est)}${opt('hecha', 'Solo realizadas', f.est)}${opt('pend', 'Solo pendientes', f.est)}</select>
        <select data-rp-f="op">${opt('', 'Oportunas y tardías', f.op)}${opt('ok', 'Oportunas / a tiempo', f.op)}${opt('tarde', 'Tardías / vencidas', f.op)}${opt('sf', 'Realizadas sin fecha', f.op)}</select>
        <select data-rp-f="hac">${opt('', 'Todas las haciendas', f.hac)}${hacs.map(h => opt(h, msHacN(h), f.hac)).join('')}</select>
        <select data-rp-f="z">${opt('', 'Zona', f.z)}${opt('1', 'Zona 1', f.z)}${opt('2', 'Zona 2', f.z)}</select>
        <label class="rp-fe" title="Solo realizadas en ese rango de fechas">Realizadas del <input type="date" data-rp-f="desde" value="${esc(f.desde)}"> al <input type="date" data-rp-f="hasta" value="${esc(f.hasta)}"></label>
        ${hayF ? '<button type="button" class="plegar-todo" data-rp-limpiar>✕ Limpiar</button>' : ''}
        <button type="button" class="lab-ind-btn" data-rp-excel title="Descargar en Excel lo que muestra la tabla">⬇️ Excel</button></div>
      <div class="rp-res"><b>${A.length}</b> labores · <b>${msN(s(A), 1)} ha</b>${A.length ? ` · ${A.filter(x => x.est === 'hecha').length} realizadas, ${A.filter(x => x.est === 'pend').length} pendientes` : ''}</div>
      <div class="rp-tw"><table class="sim-t rp-t"><thead><tr><th>Suerte</th><th>Hacienda</th><th>Z</th><th>Labor</th><th>Estado</th><th>Corte</th><th title="Fecha en que se hizo (o la programada si está pendiente)">Fecha</th><th class="n" title="Días después de cosecha al ejecutarla (realizadas) o a hoy (pendientes)">Días</th><th>Oportunidad</th><th>Suelo</th><th>Contratista</th><th>Implemento / producto</th><th class="n">Ha</th></tr></thead>
        <tbody>${A.map(fila).join('') || '<tr><td colspan="13" class="nores">Nada con esos filtros.</td></tr>'}</tbody></table></div>
    </div></div></div>`;
}
function labRpCerrar(){ const e = document.getElementById('lab-rp'); if (e) e.innerHTML = ''; }
function labRpExcel(){
  cargarXLSX().then(X => {
    const A = labRpFiltradas(labRpFilas()), f = labE.rp || labRpDef();
    const filas = [['Suerte', 'Hacienda', 'Zona', 'Labor', 'Estado', 'Fecha de corte', 'Fecha realizada', 'Fecha programada', 'Días después de cosecha (al ejecutar o a hoy)', 'Ventana hasta (días)', 'Oportunidad', 'Condición del suelo', 'Contratista(s)', 'Implemento / producto', 'Hectáreas', 'Total / parcial', 'Suerte cerrada'],
      ...A.map(x => [x.o.x.s, msHacN(x.o.x.hac), x.o.x.zona ?? '', x.L.n, x.est === 'hecha' ? 'Realizada' : 'Pendiente', x.o.x.ultCorte || '', x.est === 'hecha' ? x.f : '', x.est === 'pend' ? x.f : '',
        x.d ?? '', x.fin, LAB_RP_OP[x.op][x.est], x.suelo, x.contr, x.como, +(+x.ha).toFixed(2), x.est === 'hecha' ? (x.parcial ? 'Parcial' : 'Total') : '', x.o.cierre ? 'Sí' : ''])];
    const ws = X.utils.aoa_to_sheet(filas); ws['!cols'] = [10, 14, 6, 16, 11, 12, 12, 12, 12, 10, 11, 12, 26, 20, 10, 10, 9].map(w => ({wch:w}));
    if (filas.length > 1) ws['!autofilter'] = {ref:X.utils.encode_range({s:{r:0, c:0}, e:{r:filas.length - 1, c:filas[0].length - 1}})};
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Realizado y pendiente');
    const desc = [['Filtro', 'Valor'], ['Labor', (LAB_LABORES.find(L => L.k === f.lab) || {n:'Todas'}).n], ['Estado', {hecha:'Solo realizadas', pend:'Solo pendientes'}[f.est] || 'Realizadas y pendientes'],
      ['Oportunidad', {ok:'Oportunas / a tiempo', tarde:'Tardías / vencidas', sf:'Realizadas sin fecha'}[f.op] || 'Todas'], ['Hacienda', f.hac ? msHacN(f.hac) : 'Todas'], ['Zona', f.z || 'Todas'],
      ['Realizadas desde', f.desde || ''], ['Realizadas hasta', f.hasta || ''], ['Labores', A.length], ['Hectáreas', +sum(A, x => +x.ha || 0).toFixed(2)],
      ['Criterio', 'Oportuna: realizada hasta el fin de la ventana de la labor (días después del corte, ⚙️ Parámetros); tardía: después. Pendiente vencida: hoy ya pasó el fin de la ventana.'], ['Descargado', new Date().toLocaleString('es-CO')]];
    const w2 = X.utils.aoa_to_sheet(desc); w2['!cols'] = [{wch:18}, {wch:90}]; X.utils.book_append_sheet(wb, w2, 'Filtros');
    X.writeFile(wb, `labores-realizado-pendiente-${labHoy()}.xlsx`);
    toast(`⬇️ Excel con ${A.length} labores`);
  }).catch(e => toast('⚠ No se pudo armar el Excel: ' + (e.message || e)));
}
function labRpEventos(e){
  e.addEventListener('click', ev => { const t = ev.target;
    if (t.matches('[data-rp-cerrar]') || t.closest('.ms-x')) { labRpCerrar(); return; }
    const b = t.closest('[data-rp-set]');
    if (b) { const [lab, est, op] = b.dataset.rpSet.split('|'), f = labE.rp; if (f.lab === lab && f.est === est && f.op === op) Object.assign(f, {lab:'', est:'', op:''}); else Object.assign(f, {lab, est, op}); labRealizado(); return; }
    if (t.closest('[data-rp-limpiar]')) { labE.rp = labRpDef(); labRealizado(); return; }
    if (t.closest('[data-rp-excel]')) { labRpExcel(); return; }
    const ab = t.closest('[data-rp-abrir]');
    if (ab && MODO_EDICION) { const key = ab.dataset.rpAbrir, s = key.split('|')[0];
      if (!confirm(`¿Reabrir la suerte ${s}? Vuelve a quedar en proceso (suma en el área en proceso) y se le pueden marcar o corregir labores.`)) return;
      modCambio(() => labCerrarSet(key, 'abrir')); toast(`🔓 Suerte ${s} reabierta · recuerda 🚀 Publicar`); labRealizado(); } });
  e.addEventListener('change', ev => { const k = ev.target.dataset.rpF; if (!k) return; labE.rp[k] = ev.target.value; labRealizado(); });
  let espera = 0;   // buscador: se redibuja al dejar de escribir y vuelve el cursor al campo
  e.addEventListener('input', ev => { if (ev.target.id !== 'rp-txt') return; labE.rp.txt = ev.target.value; clearTimeout(espera);
    espera = setTimeout(() => { const pos = ev.target.selectionStart; labRealizado(); const i = document.getElementById('rp-txt'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } }, 300); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && e.innerHTML) labRpCerrar(); });
}

// ── 🗓️ Ruta por mes: qué suertes deben quedar con la fertilización terminada este mes y cuáles pasan al siguiente ──
// Este mes: más de LAB_RUTA_DIAS días después de cosecha; mes siguiente: de 0 a LAB_RUTA_DIAS (también las que se están cosechando).
// Solo suertes en proceso con la fertilización pendiente. Las que tienen corte de 2025 (fecha por corregir) van aparte: su edad no es real.
const LAB_RUTA_DIAS = 45;
const LAB_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const labRmDef = () => ({mes:'', hac:'', z:'', est:'', txt:''});
function labRmMeses(){
  const h = labHoy(), y = +h.slice(0, 4), m = +h.slice(5, 7) - 1, n = (m + 1) % 12, y2 = m === 11 ? y + 1 : y, cap = t => t[0].toUpperCase() + t.slice(1);
  return [{k:'a', n:`${cap(LAB_MESES[m])} ${y}`, d:`más de ${LAB_RUTA_DIAS} días después de cosecha`, col:'#c2410c', ico:'🔥'},
    {k:'b', n:`${cap(LAB_MESES[n])} ${y2}`, d:`de 0 a ${LAB_RUTA_DIAS} días después de cosecha`, col:'#1d4ed8', ico:'🌱'},
    {k:'x', n:'Fecha de corte por corregir', d:'tienen corte de 2025, por eso su edad no es real', col:'#64748b', ico:'⚠️'}];
}
function labRmFilas(){
  return labSuertes().filter(o => !o.cierre && labFertPend(o)).map(o => { const x = o.reg.fert || {}, comp = labRotInfo(o).comp, enc = labEnCos(o);
    return {o, k:!enc && (labCorteRef(o) < LAB_PROM_DESDE || o.dd > 200) ? 'x' : o.dd > LAB_RUTA_DIAS ? 'a' : 'b', ha:+labHa(o, LAB_FERT) || 0, enc, lista:comp && !enc, contr:x.contr || '', prog:x.p || ''}; })
    .sort((a, b) => b.o.dd - a.o.dd || a.o.x.s.localeCompare(b.o.x.s));
}
const labRmSinMes = F => { const f = labE.rm, t = norm(f.txt || ''); return F.filter(x => (!f.hac || x.o.x.hac === f.hac) && (!f.z || String(x.o.x.zona) === f.z)
  && (!f.est || (f.est === 'lista' ? x.lista : f.est === 'enc' ? x.enc : f.est === 'prog' ? !!x.prog : !x.lista && !x.enc))
  && (!t || norm(`${x.o.x.s} ${msHacN(x.o.x.hac)} ${x.contr}`).includes(t))); };
const labRmZonas = F => [...new Set(['1', '2', ...F.map(x => String(x.o.x.zona ?? ''))])].sort((a, b) => !a - !b || a.localeCompare(b));   // también las que no son 1 o 2 (caña ingresada trae Z5)
const labRmHa = A => sum(A, x => x.ha);
const labRmEst = (x, L) => { const s = labEstado(x.o, L), E = LAB_EST[s.e]; return {t:s.n || E.n, tit:s.t, col:E.col, bg:E.bg, atr:s.e === 'vencida'}; };
const labRmEl = () => { let e = document.getElementById('lab-rm'); if (!e) { e = document.createElement('div'); e.id = 'lab-rm'; document.body.appendChild(e); labRmEventos(e); } return e; };
function labRutaMes(){
  labE.rm = labE.rm || labRmDef();
  const el = labRmEl(), f = labE.rm, F = labRmFilas(), B = labRmSinMes(F), M = labRmMeses().filter(m => m.k !== 'x' || F.some(x => x.k === 'x'));
  const sc = el.querySelector('.rp-tw') ? el.querySelector('.rp-tw').scrollTop : 0;
  const u = A => `<b>${A.length}</b> · ${msN(labRmHa(A), 1)} ha`;
  const tiles = M.map(m => { const A = B.filter(x => x.k === m.k), li = A.filter(x => x.lista), en = A.filter(x => x.enc), fa = A.filter(x => !x.lista && !x.enc), z = labRmZonas(A).map(n => [n ? 'Zona ' + n : 'Sin zona', A.filter(x => String(x.o.x.zona ?? '') === n)]);
    return `<button type="button" class="rm-tile${f.mes === m.k ? ' on' : ''}" style="--c:${m.col}" data-rm-mes="${m.k}" title="Ver solo estas suertes en la tabla">
      <span class="rm-t">${m.ico} ${m.n}</span><small>${m.d}</small>
      <span class="rm-v"><b>${msN(labRmHa(A), 1)} ha</b> por fertilizar · ${A.length} suertes</span>
      <span class="rm-l"><i>✅ Listas para fertilizar</i><span>${u(li)}</span></span>
      <span class="rm-l"><i>🚜 Les falta roturación</i><span>${u(fa)}</span></span>
      ${en.length ? `<span class="rm-l"><i>🌾 Se están cosechando</i><span>${u(en)}</span></span>` : ''}
      ${z.map(([n, Z], i) => `<span class="rm-l${i ? '' : ' rm-z'}"><i>${n}</i><span>${u(Z)}</span></span>`).join('')}</button>`; }).join('');
  const opt = (v, t, s) => `<option value="${esc(v)}" ${s === v ? 'selected' : ''}>${esc(t)}</option>`, hacs = [...new Set(F.map(x => x.o.x.hac).filter(Boolean))].sort();
  const chip = (x, L) => { const s = labRmEst(x, L); return `<td><span class="lab-chip" style="color:${s.col};background:${s.bg}" title="${esc(s.tit || '')}">${esc(s.t)}</span>${s.atr ? '<small class="lab-atr">atrasada</small>' : ''}</td>`; };
  let n = 0;
  const cuerpo = M.filter(m => !f.mes || f.mes === m.k).map(m => { const A = B.filter(x => x.k === m.k); if (!A.length) return '';
    return `<tr class="rm-g" style="--c:${m.col}"><td colspan="11">${m.ico} <b>${m.n}</b> <span>${A.length} suertes · <b>${msN(labRmHa(A), 1)} ha</b> · ${m.d}</span></td></tr>`
      + A.map(x => `<tr><td class="n">${++n}</td><td class="b">${esc(x.o.x.s)}</td><td>${esc(msHacN(x.o.x.hac))}</td><td>${esc(x.o.x.zona ?? '')}</td><td class="n">${msN(x.ha, 2)}</td><td>${x.enc ? '🌾 en cosecha' : labF(x.o.x.ultCorte)}</td><td class="n b">${x.o.dd}</td>${LAB_LABORES.map(L => chip(x, L)).join('')}<td>${esc(x.contr) || '<span class="meta">—</span>'}${x.prog ? `<small class="lab-t">prog. ${labF(x.prog)}</small>` : ''}</td></tr>`).join(''); }).join('');
  const V = B.filter(x => !f.mes || x.k === f.mes);
  el.innerHTML = `<div class="ms-fondo li-fondo" data-rm-cerrar><div class="ms-ficha li-modal rp-modal" role="dialog" aria-label="Ruta por mes">
    <div class="ms-fh"><div><b>🗓️ Ruta por mes · Fertilización</b><small>Suertes que deben quedar con la fertilización terminada en cada mes, según los días después de cosecha a hoy (${labF(labHoy())})</small></div><button type="button" class="ms-x" data-rm-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      <div class="rm-tiles">${tiles}</div>
      <div class="rp-fil">
        <input type="search" id="rm-txt" class="rp-buscar" placeholder="Buscar suerte, hacienda o contratista…" value="${esc(f.txt)}">
        <select data-rm-f="mes">${opt('', 'Todos los meses', f.mes)}${M.map(m => opt(m.k, m.n, f.mes)).join('')}</select>
        <select data-rm-f="hac">${opt('', 'Todas las haciendas', f.hac)}${hacs.map(h => opt(h, msHacN(h), f.hac)).join('')}</select>
        <select data-rm-f="z">${opt('', 'Zona', f.z)}${labRmZonas(F).filter(Boolean).map(z => opt(z, 'Zona ' + z, f.z)).join('')}</select>
        <select data-rm-f="est">${opt('', 'Listas y por roturar', f.est)}${opt('lista', '✅ Listas para fertilizar', f.est)}${opt('falta', '🚜 Les falta roturación', f.est)}${opt('enc', '🌾 Se están cosechando', f.est)}${opt('prog', '📅 Con fecha programada', f.est)}</select>
        <button type="button" class="lab-limpiar" data-rm-limpiar ${Object.values(f).some(Boolean) ? '' : 'disabled'}>🧹 Borrar filtros</button>
        <button type="button" class="lab-ind-btn" data-rm-excel title="Descargar en Excel lo que muestra la tabla">⬇️ Excel</button>
        <button type="button" class="lab-ind-btn lab-rp-btn" data-rm-imp title="Imprimir o guardar en PDF">🖨 Imprimir</button></div>
      <div class="rp-res"><b>${V.length}</b> suertes · <b>${msN(labRmHa(V), 1)} ha</b> por fertilizar</div>
      <div class="rp-tw"><table class="sim-t rp-t"><thead><tr><th class="n">#</th><th>Suerte</th><th>Hacienda</th><th>Z</th><th class="n">Ha</th><th>Cosechada</th><th class="n" title="Días después de cosecha a hoy">Días</th>${LAB_LABORES.map(L => `<th>${L.ico} ${L.c}</th>`).join('')}<th>Contratista fertiliz.</th></tr></thead>
        <tbody>${cuerpo || '<tr><td colspan="11" class="nores">Nada con esos filtros.</td></tr>'}</tbody></table></div>
      <p class="meta lf-ayuda">Solo suertes en proceso con la fertilización pendiente. La lista se mueve con los días: cuando una suerte pasa de ${LAB_RUTA_DIAS} días, sube al mes actual.${F.some(x => x.k === 'x') ? ' Las de «Fecha de corte por corregir» se acomodan solas al traer el último maestro (📚 Maestro de suertes).' : ''}</p>
    </div></div></div>`;
  if (sc) el.querySelector('.rp-tw').scrollTop = sc;
}
function labRmCerrar(){ const e = document.getElementById('lab-rm'); if (e) e.innerHTML = ''; }
const labRmFalta = x => x.enc ? 'Se está cosechando' : x.lista ? 'Lista para fertilizar' : 'Falta roturación';
function labRmFiltroTxt(){ const f = labE.rm; return [f.z ? 'Zona ' + f.z : '', f.hac ? msHacN(f.hac) : '', {lista:'Listas para fertilizar', falta:'Les falta roturación', enc:'Se están cosechando', prog:'Con fecha programada'}[f.est] || '', f.txt ? `«${f.txt}»` : ''].filter(Boolean).join(' · '); }
const labRmGrupos = () => { const f = labE.rm, B = labRmSinMes(labRmFilas()); return labRmMeses().filter(m => !f.mes || f.mes === m.k).map(m => ({m, A:B.filter(x => x.k === m.k)})).filter(g => g.A.length); };
function labRmExcel(){
  const G = labRmGrupos(); if (!G.length) { toast('No hay suertes con esos filtros'); return; }
  cargarXLSX().then(X => { const wb = X.utils.book_new(), r2 = v => +(+v).toFixed(2), zs = labRmZonas(G.flatMap(g => g.A)), z = A => zs.map(n => r2(labRmHa(A.filter(x => String(x.o.x.zona ?? '') === n))));
    const res = [['Ruta por mes · Fertilización', ''], ['Fecha', labHoy()], ['Filtros', labRmFiltroTxt() || 'Ninguno'], [],
      ['Mes', 'Criterio', 'Suertes', 'Ha por fertilizar', 'Ha listas para fertilizar', 'Ha con roturación pendiente', 'Ha cosechándose', ...zs.map(n => n ? 'Ha Zona ' + n : 'Ha sin zona')],
      ...G.map(({m, A}) => [m.n, m.d, A.length, r2(labRmHa(A)), r2(labRmHa(A.filter(x => x.lista))), r2(labRmHa(A.filter(x => !x.lista && !x.enc))), r2(labRmHa(A.filter(x => x.enc))), ...z(A)])];
    const w0 = X.utils.aoa_to_sheet(res); w0['!cols'] = [28, 44, 9, 16, 22, 24, 16, 11, 11].map(w => ({wch:w})); X.utils.book_append_sheet(wb, w0, 'Resumen');
    G.forEach(({m, A}) => { const filas = [['Suerte', 'Hacienda', 'Zona', 'Ha por fertilizar', 'Variedad', 'Cosechada', 'Días después de cosecha', ...LAB_LABORES.map(L => L.n), 'Situación', 'Contratista fertilización', 'Fertilización programada'],
        ...A.map(x => [x.o.x.s, msHacN(x.o.x.hac), x.o.x.zona ?? '', r2(x.ha), x.o.x.variedad || '', x.enc ? 'En cosecha' : x.o.x.ultCorte || '', x.o.dd, ...LAB_LABORES.map(L => { const s = labRmEst(x, L); return s.t + (s.atr ? ' (atrasada)' : ''); }), labRmFalta(x), x.contr, x.prog])];
      const ws = X.utils.aoa_to_sheet(filas); ws['!cols'] = [10, 16, 6, 14, 14, 12, 12, 20, 20, 20, 22, 24, 14].map(w => ({wch:w}));
      ws['!autofilter'] = {ref:X.utils.encode_range({s:{r:0, c:0}, e:{r:filas.length - 1, c:filas[0].length - 1}})}; X.utils.book_append_sheet(wb, ws, m.n.slice(0, 31)); });
    X.writeFile(wb, `ruta-por-mes-${labHoy()}.xlsx`); toast('⬇️ Excel de la ruta por mes');
  }).catch(e => toast('⚠ No se pudo armar el Excel: ' + (e.message || e)));
}
function labRmImprimirHTML(){
  const G = labRmGrupos(), ft = labRmFiltroTxt();
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Ruta por mes ${labHoy()}</title><style>
    body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f172a;margin:24px}h1{font-size:20px;margin:0}p{margin:4px 0 14px;color:#475569;font-size:13px}
    h2{font-size:16px;margin:18px 0 6px;padding:6px 10px;border-left:5px solid var(--c);background:#f8fafc}h2 span{font-weight:500;color:#475569;font-size:12.5px}
    table{width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:6px}th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#f1f5f9}td.n{text-align:right}tr{break-inside:avoid}
    .firma{margin-top:28px;font-size:12px;color:#475569}@media print{body{margin:10mm}h2{break-after:avoid}}</style></head><body>
    <h1>🗓️ Ruta por mes · Fertilización</h1><p>Riopaila Agrícola S.A. · Control labores campo · ${labF(labHoy())}${ft ? ' · ' + esc(ft) : ''}</p>
    ${G.map(({m, A}) => `<h2 style="--c:${m.col}">${m.ico} ${m.n} <span>· ${A.length} suertes · ${msN(labRmHa(A), 1)} ha por fertilizar (${msN(labRmHa(A.filter(x => x.lista)), 1)} listas) · ${m.d}</span></h2>
      <table><thead><tr><th>#</th><th>Suerte</th><th>Hacienda</th><th>Z</th><th>Ha</th><th>Cosechada</th><th>Días</th>${LAB_LABORES.map(L => `<th>${L.n}</th>`).join('')}<th>Contratista</th></tr></thead><tbody>
      ${A.map((x, i) => `<tr><td class="n">${i + 1}</td><td><b>${esc(x.o.x.s)}</b></td><td>${esc(msHacN(x.o.x.hac))}</td><td>${esc(x.o.x.zona ?? '')}</td><td class="n">${msN(x.ha, 2)}</td><td>${x.enc ? 'En cosecha' : labF(x.o.x.ultCorte)}</td><td class="n">${x.o.dd}</td>${LAB_LABORES.map(L => { const s = labRmEst(x, L); return `<td>${esc(s.t)}${s.atr ? ' <small>(atrasada)</small>' : ''}</td>`; }).join('')}<td>${esc(x.contr)}</td></tr>`).join('')}</tbody></table>`).join('')}
    <div class="firma">Elaborado por: Luis Acosta · Especialista de Ingeniería Agrícola y Operaciones Campo</div>
    <script>setTimeout(() => print(), 300)<\/script></body></html>`;
}
function labRmImprimir(){
  if (!labRmGrupos().length) { toast('No hay suertes con esos filtros'); return; }
  const v = window.open('', '_blank'); if (!v) { toast('⚠ El navegador bloqueó la ventana de impresión'); return; }
  v.document.write(labRmImprimirHTML()); v.document.close();
}
function labRmEventos(e){
  e.addEventListener('click', ev => { const t = ev.target;
    if (t.matches('[data-rm-cerrar]') || t.closest('.ms-x')) { labRmCerrar(); return; }
    const m = t.closest('[data-rm-mes]'); if (m) { labE.rm.mes = labE.rm.mes === m.dataset.rmMes ? '' : m.dataset.rmMes; labRutaMes(); return; }
    if (t.closest('[data-rm-limpiar]')) { labE.rm = labRmDef(); labRutaMes(); return; }
    if (t.closest('[data-rm-excel]')) { labRmExcel(); return; }
    if (t.closest('[data-rm-imp]')) labRmImprimir(); });
  e.addEventListener('change', ev => { const k = ev.target.dataset.rmF; if (!k) return; labE.rm[k] = ev.target.value; labRutaMes(); });
  let espera = 0;
  e.addEventListener('input', ev => { if (ev.target.id !== 'rm-txt') return; labE.rm.txt = ev.target.value; clearTimeout(espera);
    espera = setTimeout(() => { if (!e.innerHTML) return; const pos = ev.target.selectionStart; labRutaMes(); const i = document.getElementById('rm-txt'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } }, 300); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && e.innerHTML) labRmCerrar(); });
}

// Resumen para el Inge Virtual y la tarjeta del portal
function labResumen(){
  const T = labSuertes(), A = T.filter(o => !o.cierre), C = T.filter(o => o.cierre);
  return {n:A.length, ha:sum(A, o => o.x.area || 0), nCer:C.length, haCer:sum(C, o => o.x.area || 0), L:LAB_LABORES.map(Lb => { const E = T.map(o => labEstado(o, Lb).e);
    const de = f => T.filter((o, i) => f(E[i]));
    const urg = de(labPorHacer);
    return {Lb, urg, haUrg:sum(urg, o => labHa(o, Lb)), ven:de(e => e === 'vencida' || e === 'atrasada'), prog:de(e => e === 'programada'), hecha:de(e => e === 'hecha'), sin:de(e => e === 'sindato')}; })};
}

// ── 🌱 Abono: cuánto alcanza el stock de bultos para la fertilización pendiente ──
// Área pendiente de fertilización (suertes abiertas) por zona; los bultos disponibles se reparten en proporción al área
// pendiente de cada zona; a «dosis» bultos/ha dan las hectáreas que se cubren, y a «rend» ha/día (de domingo a domingo,
// todos los días) los días de trabajo y la fecha en que se acaba el abono. Datos: DB.labores.abono {b, dosis, rend, ini}
// (lo guarda el editor y se publica; sin modo editor se calcula solo en pantalla)
const LAB_ABONO_DEF = {b:0, dosis:8, rend:16};
const labAbonoPar = () => Object.assign({}, LAB_ABONO_DEF, (DB.labores || {}).abono || {}, labE.abono || {});
const labAbonoEl = () => { let e = document.getElementById('lab-ab'); if (!e) { e = document.createElement('div'); e.id = 'lab-ab'; document.body.appendChild(e); labAbonoEventos(e); } return e; };
function labAbonoCalc(){
  const P = labAbonoPar(), F = LAB_LABORES.find(L => L.k === 'fert'), ini = P.ini || labHoy();
  const pend = labSuertes().filter(o => !o.cierre && labPorHacer(labEstado(o, F).e));
  const Z = {}; pend.forEach(o => { const z = o.x.zona != null && o.x.zona !== '' ? String(o.x.zona) : '—'; const g = Z[z] = Z[z] || {z, n:0, ha:0}; g.n++; g.ha += +labHa(o, F) || 0; });
  const zonas = Object.values(Z).sort((a, b) => a.z.localeCompare(b.z)), haT = sum(zonas, g => g.ha), b = Math.max(0, +P.b || 0), dosis = +P.dosis || 8, rend = +P.rend || 16;
  zonas.forEach(g => { g.pct = haT ? g.ha / haT : 0; g.bultos = b * g.pct; g.nec = g.ha * dosis; g.haCub = Math.min(g.ha, g.bultos / dosis); g.falta = Math.max(0, g.nec - g.bultos); g.dias = g.haCub / rend; });
  const haCub = Math.min(haT, b / dosis), nec = haT * dosis, dias = Math.ceil(haCub / rend - 1e-9), fin = dias ? labMas(ini, dias - 1) : null;
  const diasTodo = Math.ceil(haT / rend - 1e-9);
  return {P, ini, dosis, rend, b, zonas, haT, n:pend.length, haCub, nec, falta:Math.max(0, nec - b), sobra:Math.max(0, b - nec), dias, fin, diasTodo, finTodo:diasTodo ? labMas(ini, diasTodo - 1) : null};
}
function labAbono(){
  const el = labAbonoEl(), C = labAbonoCalc(), ed = MODO_EDICION;
  const n0 = v => msN(v, 0), n1 = v => msN(v, 1), pct = v => msN(v * 100, 1) + ' %';
  const filas = C.zonas.map(g => `<tr><td class="b">${g.z === '—' ? 'Sin zona' : 'Zona ' + esc(g.z)}</td><td class="n">${g.n}</td><td class="n">${n1(g.ha)}</td><td class="n">${pct(g.pct)}</td>
    <td class="n b">${n0(g.bultos)}</td><td class="n">${n1(g.haCub)}</td><td class="n">${n0(g.nec)}</td><td class="n">${g.falta > 0.5 ? `<b style="color:#b91c1c">${n0(g.falta)}</b>` : '<span style="color:#15803d">—</span>'}</td><td class="n">${msN(g.dias, 1)}</td></tr>`).join('');
  el.innerHTML = `<div class="ms-fondo" data-ab-cerrar><div class="ms-ficha ab-modal" role="dialog" aria-label="Abono para la fertilización pendiente">
    <div class="ms-fh"><div><b>🌱 Abono para la fertilización pendiente</b><small>${C.n} suertes pendientes de fertilizar · ${n1(C.haT)} ha · los bultos se reparten en proporción al área pendiente de cada zona</small></div><button type="button" class="ms-x" data-ab-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      <div class="ab-in">
        <label class="ab-grande">Bultos disponibles<input type="number" inputmode="numeric" min="0" step="1" data-ab="b" value="${C.b || ''}" placeholder="Ej. 1000"></label>
        <label>Dosis<span><input type="number" inputmode="decimal" min="0.5" step="0.5" data-ab="dosis" value="${C.dosis}"> bultos/ha</span></label>
        <label>Rendimiento<span><input type="number" inputmode="decimal" min="1" step="1" data-ab="rend" value="${C.rend}"> ha/día</span></label>
        <label>Desde<input type="date" data-ab="ini" value="${esc(C.ini)}"></label>
      </div>
      ${C.b ? `<div class="ab-res">
        <div class="ab-k"><small>El abono alcanza para</small><b>${n1(C.haCub)} ha</b><span>${C.haT ? pct(C.haCub / C.haT) : '—'} del área pendiente</span></div>
        <div class="ab-k"><small>Días de trabajo (domingo a domingo)</small><b>${C.dias} día${C.dias === 1 ? '' : 's'}</b><span>a ${n0(C.rend)} ha/día</span></div>
        <div class="ab-k"><small>Se termina el abono el</small><b>${C.fin ? labF(C.fin) : '—'}</b><span>empezando el ${labF(C.ini)}</span></div>
        <div class="ab-k ${C.falta > 0.5 ? 'ab-falta' : 'ab-ok'}"><small>${C.falta > 0.5 ? 'Faltan para toda el área' : 'Alcanza para toda el área'}</small><b>${C.falta > 0.5 ? n0(C.falta) + ' bultos' : (C.sobra > 0.5 ? 'Sobran ' + n0(C.sobra) : '✓')}</b><span>se necesitan ${n0(C.nec)} bultos</span></div>
      </div>` : `<div class="li-vacio">Escribe cuántos <b>bultos</b> hay disponibles: se reparten por zona según el área pendiente, y te digo para cuántas hectáreas y cuántos días alcanzan.</div>`}
      <div class="sim-tw"><table class="sim-t ab-t"><thead><tr><th>Zona</th><th class="n">Suertes</th><th class="n">Área pendiente (ha)</th><th class="n">% del área</th><th class="n">Bultos asignados</th><th class="n">Ha que cubre</th><th class="n">Bultos necesarios</th><th class="n">Faltan</th><th class="n">Días</th></tr></thead>
        <tbody>${filas || '<tr><td colspan="9" class="nores">No hay fertilización pendiente.</td></tr>'}</tbody>
        ${C.zonas.length ? `<tfoot><tr><td>Total</td><td class="n">${C.n}</td><td class="n">${n1(C.haT)}</td><td class="n">100 %</td><td class="n">${n0(C.b)}</td><td class="n">${n1(C.haCub)}</td><td class="n">${n0(C.nec)}</td><td class="n">${C.falta > 0.5 ? n0(C.falta) : '—'}</td><td class="n">${msN(C.haCub / C.rend, 1)}</td></tr></tfoot>` : ''}</table></div>
      <p class="meta lf-ayuda">Toda el área pendiente (${n1(C.haT)} ha) a ${n0(C.rend)} ha/día son <b>${C.diasTodo} días</b>${C.finTodo ? ` (terminaría el ${labF(C.finTodo)})` : ''}. Los días por zona suman el total si se trabaja con el mismo equipo una zona tras otra.
        ${ed ? 'Los bultos, la dosis y el rendimiento quedan guardados en la página (recuerda 🚀 Publicar).' : 'Puedes probar otros valores: solo se calculan en tu pantalla.'}</p>
    </div></div></div>`;
}
function labAbonoCerrar(){ const e = document.getElementById('lab-ab'); if (e) e.innerHTML = ''; }
function labAbonoEventos(e){
  e.addEventListener('click', ev => { if (ev.target.matches('[data-ab-cerrar]') || ev.target.closest('.ms-x')) labAbonoCerrar(); });
  e.addEventListener('change', ev => { const k = ev.target.dataset.ab; if (!k) return; let v = ev.target.value.trim();
    if (k !== 'ini') v = v === '' ? '' : +v.replace(',', '.');
    if (MODO_EDICION) { const D = DB.labores = DB.labores || {params:{}, reg:{}}; const A = D.abono = D.abono || {};
      if (v === '' || (k === 'ini' && v === labHoy())) delete A[k]; else A[k] = v; if (!Object.keys(A).length) delete D.abono; save(); renderEstadoEdicion(); }
    else { labE.abono = labE.abono || {}; labE.abono[k] = v; }
    labAbono(); const i = e.querySelector(`[data-ab="${k}"]`); if (i && k === 'b') { i.focus(); try { i.select(); } catch (x) {} } });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && e.innerHTML) labAbonoCerrar(); });
}

// El portal se dibujó antes de cargar este archivo: se redibuja para mostrar la tarjeta y la vista de labores
if (['lab', 'portal'].includes(vistaActual)) renderVista();
