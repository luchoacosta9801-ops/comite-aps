// Render del dashboard, filtros, buscador y encabezado.
const F = {zona:'all',hac:'all',cult:'all',est:'all',ppto:'all',dias:'all'};

function sum(arr,fn){return arr.reduce((s,x)=>s+(fn?fn(x):x),0)}
function q(id){return document.getElementById(id)}
function esc(t){return String(t ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function f2(n){return (+n||0).toFixed(2)}
function money(n){return '$'+Math.round(n||0).toLocaleString('en-US')}
// Redibuja un módulo dejando intacto el campo de texto en el que se escribe: si se crea uno nuevo, el celular
// pierde el teclado que se estaba usando (de números vuelve a letras) y el cursor
function redibujarConservando(id,fn){const viejo=q(id);fn();const nuevo=q(id);if(viejo&&nuevo&&nuevo!==viejo)nuevo.replaceWith(viejo);if(viejo&&document.activeElement!==viejo)viejo.focus({preventScroll:true});}

let tt;
function toast(msg,ms){const t=q('toast');t.textContent=msg;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),ms||2200);}
function updateSaveDot(){
  const d=q('save-dot'); if(!d) return;
  const t=DB.meta.actualizado?new Date(DB.meta.actualizado):null;
  d.textContent=t?`Guardado ${t.toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}`:'Datos iniciales';
}

function filtered(){
  return DB.lotes.filter(l=>{
    if(F.zona!=='all'&&l.z!=F.zona)return false;
    if(F.hac!=='all'&&l.h!==F.hac)return false;
    if(F.cult!=='all'&&l.c!==F.cult)return false;
    if(F.est!=='all'&&l.e!==F.est)return false;
    if(F.ppto!=='all'&&pp(l)!==F.ppto)return false;
    const d=dl(l);
    if(F.dias==='critico'&&d>=100)return false;
    if(F.dias==='alerta'&&(d<100||d>=200))return false;
    if(F.dias==='normal'&&d<200)return false;
    return true;
  });
}
// Días de lucro según el maestro de suertes (DB.maestro.lotes "HACIENDA|suerte" → [corte, siembra]):
// sembradas = siembra − corte; pendientes = hoy − corte. Sin dato válido en el maestro queda el del comité.
function dlMaestro(l){
  const m=((DB.maestro&&DB.maestro.lotes)||{})[l.h+'|'+l.s];if(!m)return null;
  const c=Date.parse(m[0]);if(isNaN(c))return null;
  if(l.e==='SEMBRADA'){const s=Date.parse(m[1]);return !isNaN(s)&&s>=c?Math.round((s-c)/864e5):null;}
  return Math.max(0,Math.floor((Date.now()-c)/864e5));
}
function dl(l){const v=dlMaestro(l);return v==null?l.d:v;}
// ¿Está en el presupuesto 2026? Manda la lista de la hoja "PPTO 2026"; sin ella, la columna PPTO del comité
let pptoSet=null,pptoRef=null;
function pp(l){
  const P=DB.ppto2026&&DB.ppto2026.suertes;if(!P||!P.length)return l.p;
  if(pptoRef!==P){pptoRef=P;pptoSet=new Set(P.map(x=>x.s));}
  return pptoSet.has(l.s)?'SI':'NO';
}
function avC(v){return v>=.85?'var(--green)':v>=.6?'var(--amber)':'var(--red)'}
function cCls(v){return v>=.85?'cg':v>=.6?'ca':'cr'}
function avChip(v){return`<span class="chip ${cCls(v)}">${(v*100).toFixed(0)}%</span>`}
function dc(d){return d<100?'var(--red)':d<200?'var(--amber)':'var(--dim)'}
// Filtros de zona/hacienda aplicados a registros de ruta/proceso
function fueraDeFiltro(hac,z){return (F.zona!=='all'&&z!=F.zona)||(F.hac!=='all'&&hac!==F.hac)}

// Fecha del encabezado: la de hoy (se actualiza sola) salvo que se fije a mano (📌)
function hoyTexto(){const d=new Date();return`${d.getDate()} ${MES_CORTO[d.getMonth()]} ${d.getFullYear()}`;}
function renderFechaChip(){
  const fija=DB.meta.fechaFija,chip=q('chip-fecha');
  chip.textContent=fija?`📌 ${fija}`:hoyTexto();
  chip.title=fija?'Fecha fijada a mano'+(MODO_EDICION?' · clic para cambiarla o dejarla automática':'')
                 :'Fecha de hoy'+(MODO_EDICION?' · clic para fijar otra':'');
}
// Nota con la fecha y hora de la última publicación de los datos
function renderNotaActualizacion(){
  const c=SEED.meta.corte,d=/^\d{4}-\d{2}-\d{2}T/.test(String(c||''))?new Date(c):null;
  const cuando=d?d.toLocaleString('es-CO',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):SEED.meta.fecha;
  const pend=MODO_EDICION&&hayCambiosSinPublicar();
  q('nota-act').innerHTML=`Última actualización: <b>${esc(cuando)}</b>${pend?' · <span style="color:var(--amber)">hay cambios sin publicar</span>':''}`;
}
// "Indicadores generales": fecha de hoy y su semana (o la fecha fijada a mano 📌)
function renderSlbl(){
  const d=new Date(),fija=DB.meta.fechaFija;
  const sem=fija?DB.meta.semana:'Semana '+semanaISO(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())));
  q('slbl').innerHTML=`Indicadores generales · ${esc(fechaLarga(fija||hoyTexto()))} · ${esc(sem)}<span class="slbl-arrow">▼</span>`;
}
setInterval(()=>{renderFechaChip();renderSlbl();},60*1000);   // al pasar la medianoche cambian solas

function renderMeta(){
  const {fecha,semana}=DB.meta;
  renderFechaChip();
  q('chip-sem').textContent=semana;
  renderSlbl();
  document.querySelectorAll('.sem-tag').forEach(t=>t.textContent=semana.replace(/semana/i,'SEM.'));
  q('footer').innerHTML=`Comité APS · Riopaila Agrícola · Datos al ${esc(fecha)} · ${esc(semana)} · Fuentes: PANEL CONTROL · COMITE APS · RESUMEN · PPTO 2026`+
    `<div class="footer-firma">Elaborado por: <b>Luis Acosta</b> · Especialista de Ingeniería Agrícola y Operaciones Campo</div>`;
  updateSaveDot();
}

function renderHacSelect(){
  const sel=q('sel-hac'),cur=F.hac;
  sel.innerHTML='<option value="all">Todas</option>'+
    hacsActuales().map(h=>`<option value="${esc(h)}">${esc(HAC_LABEL[h]||h)}</option>`).join('');
  sel.value=hacsActuales().includes(cur)?cur:'all';
  F.hac=sel.value;
  sel.className='fsel'+(sel.value!=='all'?' on':'');
}

// Celular: los filtros se abren con el botón "⚙️ Filtros", que muestra cuántos hay activos
function contarFiltros(){
  const n=Object.values(F).filter(v=>v!=='all').length;
  q('filtros-n').textContent=n?` (${n})`:'';
  q('btn-filtros').classList.toggle('on',n>0);
}
q('btn-filtros').addEventListener('click',()=>{
  const abierto=q('ffiltros').classList.toggle('abierto');
  q('btn-filtros').setAttribute('aria-expanded',abierto);
});

function render(){
  contarFiltros();
  const data=filtered(),PA=pptoAlMes(),PPTO_TOTAL=PA.ha;
  const sembL=data.filter(l=>l.e==='SEMBRADA'),pendL=data.filter(l=>l.e!=='SEMBRADA');
  const tot=sum(data,l=>l.a),semb=sum(sembL,l=>l.a);
  const pend=tot-semb,av=tot>0?semb/tot:0,aC=avC(av);
  const dias=data.length?Math.round(sum(data,dl)/data.length):0;
  const psiL=data.filter(l=>pp(l)==='SI'),pnoL=data.filter(l=>pp(l)==='NO');
  const psi=sum(psiL,l=>l.a),pno=sum(pnoL,l=>l.a);

  // KPIs
  const avPpto=PPTO_TOTAL>0?semb/PPTO_TOTAL:0,avPptoC=avC(avPpto);
  q('k-lotes').textContent=data.length;q('k-area').textContent=f2(tot);
  q('k-semb').textContent=f2(semb);q('k-pend').textContent=f2(pend);
  q('k-pend-s').textContent=`${pendL.length} lotes por sembrar`;
  q('k-av').textContent=(avPpto*100).toFixed(1)+'%';q('k-av').style.color=avPptoC;
  q('k-av-s').textContent=`${f2(semb)} / ${f2(PPTO_TOTAL)} ha ppto${PA.nom?" a "+PA.nom:""}`;
  // Dos datos: promedio de todas las suertes y de las pendientes (corte del maestro → hoy, porque aún no se siembran)
  const diasP=pendL.length?Math.round(sum(pendL,dl)/pendL.length):null;
  q('k-dias').innerHTML=`<span class="kd2"><span>${dias}<small>todas · ${data.length}</small></span>${diasP!=null?`<span style="color:var(--amber)">${diasP}<small>pendientes · ${pendL.length}</small></span>`:''}</span>`;
  const nM=data.filter(l=>dlMaestro(l)!=null).length,dCom=data.length?Math.round(sum(data,l=>l.d)/data.length):0;
  q('k-dias-s').innerHTML=nM?`según maestro${DB.maestro&&DB.maestro.fecha?` <span title="${esc(DB.maestro.nombre)}">(${esc(DB.maestro.fecha)})</span>`:''} · pendientes: corte → hoy · comité: ${dCom}`:'promedio filtrado (comité)';
  // Caña/Arroz: solo área sembrada
  const canaS=sum(sembL.filter(l=>l.c==='CAÑA'),l=>l.a),arrozS=sum(sembL.filter(l=>l.c==='ARROZ'),l=>l.a);
  q('k-cult').innerHTML=`${canaS.toFixed(0)} <span style="color:var(--cyan)">/${arrozS.toFixed(0)}</span>`;
  q('k-ppto').innerHTML=`${psi.toFixed(0)} <span style="color:var(--red)">/${pno.toFixed(0)}</span>`;
  q('k-semb-s').textContent=tot>0?`${(av*100).toFixed(1)}% del área APS`:'—';
  q('k-semb-b').style.width=(av*100)+'%';q('k-semb-b').style.background=aC;
  q('k-av-b').style.width=Math.min(avPpto*100,100)+'%';q('k-av-b').style.background=avPptoC;
  q('results-pill').textContent=`${data.length} lotes · ${f2(tot)} ha`;

  // Zonas
  function zs(arr){
    const a=sum(arr,l=>l.a),c=sum(arr.filter(l=>l.c==='CAÑA'),l=>l.a),r=sum(arr.filter(l=>l.c==='ARROZ'),l=>l.a);
    const s=sum(arr.filter(l=>l.e==='SEMBRADA'),l=>l.a),p=a-s,v=a>0?s/a:0;return{a,c,r,s,p,v,n:arr.length};
  }
  const z1s=zs(data.filter(l=>l.z===1)),z2s=zs(data.filter(l=>l.z===2)),zts=zs(data);
  const zRow=(lbl,s,cls='')=>`<tr class="${cls}"><td>${lbl}</td><td>${f2(s.c)}</td><td>${f2(s.r)}</td><td>${f2(s.s)}</td><td>${f2(s.p)}</td><td>${f2(s.a)}</td><td>${avChip(s.v)}</td></tr>`;
  q('zona-tbody').innerHTML=zRow('<span class="chip cg">Zona 1</span>',z1s)+zRow('<span class="chip ca">Zona 2</span>',z2s)+zRow('TOTAL',zts,'tot');

  // Donut: solo sembradas
  const circ=2*Math.PI*44,cp=semb>0?canaS/semb:0;
  q('d-cana').setAttribute('stroke-dasharray',`${cp*circ} ${(1-cp)*circ}`);
  q('d-arroz').setAttribute('stroke-dasharray',`${(1-cp)*circ} ${cp*circ}`);q('d-arroz').setAttribute('stroke-dashoffset',String(69-cp*circ));
  q('d-pct').textContent=semb>0?(cp*100).toFixed(1)+'%':'—';
  q('leg-c').textContent=`${f2(canaS)} ha · ${sembL.filter(l=>l.c==='CAÑA').length} lotes sembrados`;
  q('leg-a').textContent=`${f2(arrozS)} ha · ${sembL.filter(l=>l.c==='ARROZ').length} lotes sembrados`;

  const zCard=(lbl,s,acl,mb)=>{const bC=avC(s.v);return`<div class="zcard ${s.a===0?'dim':''}" style="border-color:${acl};${mb?'margin-bottom:11px':''}">
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <div class="znum" style="color:${bC}">${(s.v*100).toFixed(1)}%</div><span class="chip ${cCls(s.v)}">${lbl}</span>
      </div>
      <div class="zha">${f2(s.a)} ha · ${s.n} lotes · pend. ${f2(s.p)} ha</div>
      <div class="bt"><div class="bf" style="width:${s.v*100}%;background:${bC}"></div></div>
    </div>`;};
  q('zona-cards').innerHTML=zCard('Zona 1',z1s,'rgba(0,135,90,.3)',true)+zCard('Zona 2',z2s,'rgba(180,83,9,.3)',false);

  // Haciendas
  const aH=new Set(data.map(l=>l.h));let hHTML='';
  hacsActuales().forEach(hn=>{
    const hd=data.filter(l=>l.h===hn);
    if(!hd.length&&F.hac==='all')return;
    const ha=sum(hd,l=>l.a),hs=sum(hd.filter(l=>l.e==='SEMBRADA'),l=>l.a),hav=ha>0?hs/ha:0;
    const dim=F.hac!=='all'&&!aH.has(hn)?'dim':'';
    hHTML+=`<div class="hac ${dim}"><div class="hn">${esc(hn)}</div><div class="hb"><div class="bt"><div class="bf" style="width:${hav*100}%;background:${avC(hav)}"></div></div></div><div class="hr"><div class="hha">${f2(ha)} ha</div><div class="hp">${avChip(hav)}</div></div></div>`;
  });
  hHTML+=`<div class="hac" style="border-top:2px solid rgba(0,119,170,.2);margin-top:3px"><div class="hn" style="color:var(--cyan);font-weight:800">TOTAL</div><div class="hb"><div class="bt"><div class="bf" style="width:${av*100}%;background:${aC}"></div></div></div><div class="hr"><div class="hha" style="color:var(--cyan)">${f2(tot)} ha</div><div class="hp">${avChip(av)}</div></div></div>`;
  q('hac-list').innerHTML=hHTML;

  // Tabla lotes (con su propio filtro Todas / Sembradas / Pendientes)
  // y buscador de texto: cada palabra debe aparecer en suerte, hacienda, zona, cultivo, estado o ppto
  const normBus=t=>String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,'');
  const pal=normBus(textoTabla).replace(/ppto\s+(si|no)\b/g,'ppto_$1').split(/\s+/).filter(Boolean);
  const dataTxt=pal.length?data.filter(l=>{const s=normBus(`${l.s} ${l.h} z${l.z} ${l.c} ${l.e} ppto_${pp(l)}`);return pal.every(p=>s.includes(p));}):data;
  const lotesTabla=estadoTabla==='all'?dataTxt:dataTxt.filter(l=>l.e===estadoTabla);
  document.querySelectorAll('#lotes-est button').forEach(b=>{
    const n=b.dataset.e==='all'?dataTxt.length:dataTxt.filter(l=>l.e===b.dataset.e).length;
    b.textContent=`${{all:'Todas',SEMBRADA:'Sembradas',PENDIENTE:'Pendientes'}[b.dataset.e]} (${n})`;
    b.classList.toggle('on',b.dataset.e===estadoTabla);
  });
  q('nores').hidden=lotesTabla.length>0;
  q('nores').textContent=pal.length?`Ningún lote coincide con «${textoTabla.trim()}».`:'Sin lotes para los filtros seleccionados.';
  q('lotes-tbody').innerHTML=lotesTabla.map(l=>{
    const zC=l.z===1?'var(--green)':'var(--amber)',cC=l.c==='CAÑA'?'var(--green)':'var(--cyan)';
    return`<tr data-sue="${esc(l.s)}"><td style="font-family:var(--mono);font-size:10px;color:var(--cyan)">${esc(l.s)}</td><td style="text-align:left;color:var(--dim)">${esc(l.h)}</td><td style="color:${zC};font-weight:700">${l.z}</td><td>${f2(l.a)}</td><td style="color:${cC}">${l.c}</td>${(()=>{const m=dlMaestro(l),d=m==null?l.d:m;return`<td style="color:${dc(d)};font-weight:600;font-family:var(--mono)" title="${m==null?'Dato del comité (el maestro no trae fechas válidas)':`Maestro: ${l.e==='SEMBRADA'?'corte → siembra':'corte → hoy'} · comité: ${l.d}`}">${d}${m==null?'<sup style="color:var(--muted)">c</sup>':''}</td>`;})()}<td><span class="chip ${l.e==='SEMBRADA'?'cg':'ca'}" style="font-size:8.5px">${l.e}</span></td><td><span class="chip ${pp(l)==='SI'?'cg':'cr'}" style="font-size:8.5px" title="${pp(l)!==l.p?`Según la hoja PPTO 2026 (el comité decía ${l.p})`:'Presupuesto 2026'}">${pp(l)}</span></td></tr>`;
  }).join('');
  q('lotes-tag').textContent=pal.length?`${lotesTabla.length} de ${data.length} lotes`:`${lotesTabla.length} lotes`;q('lotes-tot').innerHTML=`Total <b>${f2(sum(lotesTabla,l=>l.a))} ha</b>`;

  renderRuta();
  renderLabores();
  renderVariedades(data,tot);

  q('psi-ha').textContent=f2(psi);q('pno-ha').textContent=f2(pno);
  q('psi-l').textContent=`ha · ${psiL.length} lotes`;q('pno-l').textContent=`ha · ${pnoL.length} lotes`;
  q('dias-avg').textContent=dias+' días';
  const crit=data.filter(l=>dl(l)<100).length,alt=data.filter(l=>dl(l)>=100&&dl(l)<200).length,norm=data.filter(l=>dl(l)>=200).length,td2=data.length||1;
  q('dias-dist').innerHTML=[['Crítico <100',crit,'var(--red)'],['Alerta 100–200',alt,'var(--amber)'],['Normal >200',norm,'var(--green)']].map(([l,n,c])=>`<div style="display:flex;align-items:center;gap:9px"><div style="width:92px;font-size:9.5px;color:${c}">${l}</div><div style="flex:1"><div class="bt"><div class="bf" style="width:${(n/td2*100)}%;background:${c}"></div></div></div><div style="font-size:9.5px;font-family:var(--mono);color:${c};width:46px;text-align:right">${n} L</div></div>`).join('');

  if(q('acc-body').classList.contains('open'))buildLaborPanels();
}

let estadoTabla='all',textoTabla='';
q('lotes-txt').addEventListener('input',e=>{textoTabla=e.target.value;render();});
q('lotes-est').addEventListener('click',e=>{
  e.stopPropagation();   // no plegar el cuadro al elegir
  const b=e.target.closest('button');if(!b)return;
  estadoTabla=b.dataset.e;render();
});

function renderRuta(){
  let rHTML='',rTot=0;
  DB.ruta.forEach((r,i)=>{
    const dim=fueraDeFiltro(r.h,zonaDe(r.h))?'dim':'';
    if(!dim)rTot+=r.a;
    const dC=r.d<100?'var(--red)':r.d<200?'var(--amber)':'var(--green)';
    const tag=(v,st)=>v?`<span style="font-size:8.5px;border-radius:4px;padding:1px 6px;${st}">${v}</span>`:'';
    rHTML+=`<div class="ri ${dim}">
      <div class="rnum">${i+1}</div>
      <div class="rif">
        <div class="rhac">${esc(r.h)} <span style="font-family:var(--mono);font-size:9.5px;color:var(--cyan)">${esc(r.s)}</span></div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px">
          ${tag(r.variedad&&'🌱 '+esc(r.variedad),'background:rgba(0,135,90,.1);color:var(--green);font-weight:600')}
          ${tag(r.semillero&&'📍 '+esc(r.semillero),'background:rgba(0,119,170,.1);color:var(--cyan)')}
          ${tag(r.bandereo&&'🚩 '+esc(r.bandereo)+' m','background:rgba(180,83,9,.1);color:var(--amber)')}
          ${tag(r.cont&&'👤 '+esc(r.cont),'background:var(--card2);color:var(--dim);border:1px solid var(--bdr)')}
        </div>
      </div>
      <div class="rrr"><div class="rha">${f2(r.a)} ha</div><div class="rdias" style="color:${dC}">${r.d} días lucro</div></div>
    </div>`;
  });
  q('ruta-list').innerHTML=rHTML||'<div class="nores">No hay suertes en la ruta</div>';
  q('ruta-tot').textContent=f2(rTot)+' ha';
}

// Suertes en proceso filtradas por zona/hacienda, agrupadas por su única labor
function procesoFiltrado(){return DB.proceso.filter(r=>!fueraDeFiltro(r.hac,r.z))}
function porLabor(arr){
  const m={};arr.forEach(r=>{(m[r.labor]=m[r.labor]||[]).push(r)});return m;
}

function renderLabores(){
  const arr=procesoFiltrado(),tot=sum(arr,r=>r.area);
  const m=porLabor(arr);
  q('lab-n').textContent=`${arr.length} lotes pendientes`;
  q('lab-ha').textContent=f2(tot)+' ha';
  q('acc-tag').textContent=`${arr.length} suertes · ${f2(tot)} ha`;
  const orden=l=>{const i=ORDEN_LAB.indexOf(l);return i<0?99:i;};
  const rows=Object.entries(m).map(([n,it])=>[n,sum(it,r=>r.area),it.length]).sort((a,b)=>orden(a[0])-orden(b[0]));
  q('lab-list').innerHTML=rows.length?rows.map(([n,a,l])=>`<div class="li"><div class="ln">${esc(n)}</div><div class="lb"><div class="bt"><div class="bf" style="width:${tot?a/tot*100:0}%;background:var(--green)"></div></div></div><div class="lv">${f2(a)} ha</div><div class="ll">${l}L</div></div>`).join(''):'<div class="nores">Sin suertes en proceso</div>';
}

function renderVariedades(data,tot){
  const vm={};data.forEach(l=>{vm[l.v]=(vm[l.v]||0)+l.a;});
  const vs=Object.entries(vm).sort((a,b)=>b[1]-a[1]),tv=tot||1;
  q('var-list').innerHTML=vs.length?vs.map(([v,a],i)=>{const p=a/tv,c=VCLRS[i%VCLRS.length];return`<div class="vrow"><div class="vdot" style="background:${c}"></div><div class="vname">${esc(v)}</div><div class="vb"><div class="bt"><div class="bf" style="width:${p*100}%;background:${c}"></div></div></div><div class="vha">${f2(a)}</div><div class="vpct">${(p*100).toFixed(1)}%</div></div>`;}).join(''):'<div class="nores">Sin datos</div>';
}

function renderPPTO(){
  const {z1,z2}=DB.pptoMensual,zt=z1.map((v,i)=>v+(z2[i]||0));
  const tots=[z1,z2,zt].map(a=>sum(a));
  let h='<div class="mh">Zona</div>'+MESES.map(m=>`<div class="mh">${m}</div>`).join('')+'<div class="mh mt">TOTAL</div>';
  [{l:'ZONA 1',d:z1,c:'var(--green)'},{l:'ZONA 2',d:z2,c:'var(--amber)'},{l:'TOTAL',d:zt,c:'var(--cyan)'}].forEach((row,ri)=>{
    h+=`<div class="mc ml" style="color:${row.c}">${row.l}</div>`;
    h+=row.d.map(v=>`<div class="mc ${v>0?'mv':''} ${v>80?'mh2':''}" style="${v>0?'color:'+row.c:''}">${v===0?'—':f2(v)}</div>`).join('');
    h+=`<div class="mc mt">${f2(tots[ri])}</div>`;
  });
  q('mg').innerHTML=h;
  q('mg-foot').innerHTML=`Total 2026: <span style="color:var(--cyan);font-weight:700">${f2(tots[2])} ha</span> · Zona 1: <span style="color:var(--green)">${f2(tots[0])} ha</span> · Zona 2: <span style="color:var(--amber)">${f2(tots[1])} ha</span>`;
}

function renderCostos(){
  const c=DB.costos,real=sum(c,x=>x.real),total=sum(c,x=>x.total);
  const pptoRef=c.find(x=>x.ppto)?.ppto||0;
  const fila=(x)=>`<div class="cr2"><div class="cl">${esc(x.concepto)}</div><div class="cvs"><div class="creal">${money(x.real)}</div><div class="cppto">${x.ppto?'vs '+money(x.ppto):'—'}</div><div class="ctot">${money(x.total)}</div></div></div>`;
  q('costos').innerHTML=`<div style="display:grid;grid-template-columns:1fr auto auto auto;gap:4px;margin-bottom:11px;font-size:8.5px;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;font-weight:700;padding-bottom:7px;border-bottom:2px solid var(--bdr)"><div>Concepto</div><div>$/ha Real</div><div>$/ha Ppto</div><div>Total $</div></div>`+
    c.map(fila).join('')+
    `<div class="cr2" style="border-top:2px solid rgba(0,119,170,.2);margin-top:3px;padding-top:9px"><div class="cl" style="color:var(--cyan);font-weight:800">TOTAL</div><div class="cvs"><div class="creal" style="color:var(--cyan)">${money(real)}</div><div class="cppto">${pptoRef?'vs '+money(pptoRef):'—'}</div><div class="ctot" style="color:var(--cyan);font-weight:700">${money(total)}</div></div></div>`+
    (pptoRef?`<div style="margin-top:12px;padding:8px 11px;background:rgba(0,135,90,.05);border:1px solid rgba(0,135,90,.2);border-radius:7px;font-size:9.5px;color:var(--dim)">${real<=pptoRef?'Ahorro':'Sobrecosto'} vs ppto: <span style="color:${real<=pptoRef?'var(--green)':'var(--red)'};font-weight:700;font-family:var(--mono)">${real<=pptoRef?'+':'-'}${money(Math.abs(pptoRef-real))}/ha</span> &nbsp;·&nbsp; Ejecución: <span style="color:var(--amber);font-weight:700">${(real/pptoRef*100).toFixed(1)}%</span> del ppto</div>`:'');
}

// ── Panel plegable de labores ──
let laborActiva=null;
function buildLaborPanels(){
  const m=porLabor(procesoFiltrado()),orden=l=>{const i=ORDEN_LAB.indexOf(l);return i<0?99:i;},labs=Object.keys(m).sort((a,b)=>orden(a)-orden(b));
  if(!labs.includes(laborActiva))laborActiva=labs[0]||null;
  q('labor-tabs').innerHTML=labs.map(lab=>{
    const it=m[lab],a=sum(it,x=>x.area),clr=LABOR_COLORS[lab]||'#0077aa';
    return`<div class="ltab ${lab===laborActiva?'active':''}" data-lab="${esc(lab)}"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${clr};margin-right:6px;vertical-align:middle"></span>${esc(lab)} <span style="font-size:9px;opacity:.65;font-weight:400">(${f2(a)} ha · ${it.length} suerte${it.length>1?'s':''})</span></div>`;
  }).join('');
  q('labor-panels').innerHTML=labs.length?labs.map(lab=>{
    const it=m[lab],a=sum(it,x=>x.area),clr=LABOR_COLORS[lab]||'#0077aa',hacs=[...new Set(it.map(x=>x.hac))];
    const rows=it.map(r=>`<tr>
        <td style="text-align:left;color:var(--dim)">${esc(r.hac)}</td>
        <td style="font-family:var(--mono);font-size:10px;color:${clr};text-align:left">${esc(r.sue)}</td>
        <td style="color:${r.z===1?'var(--green)':'var(--amber)'};font-weight:700">${r.z}</td>
        <td>${f2(r.area)}</td>
        <td style="font-family:var(--mono);color:${r.dias<200?'var(--amber)':'var(--dim)'}">${r.dias}</td>
        <td style="color:var(--dim);font-size:10px;text-align:left">${esc(r.cont)}</td>
        <td style="text-align:left">${MODO_EDICION?celdaEditable(r,'obs','Escribir observación…','var(--amber)')
          :r.obs?`<span style="font-size:9px;color:var(--amber)">${esc(r.obs)}</span>`:'<span style="color:var(--muted);font-size:9px">—</span>'}</td>
        <td style="text-align:left">${celdaFechaAps(r)}</td>
        <td style="text-align:left">${MODO_EDICION?celdaEditable(r,'variedad','Escribir variedad…','var(--violet)')
          :r.variedad?`<span style="font-size:9px;color:var(--violet)">${esc(r.variedad)}</span>`:'<span style="color:var(--muted);font-size:9px">—</span>'}</td>
      </tr>`).join('');
    return`<div class="lpanel ${lab===laborActiva?'active':''}" data-lab="${esc(lab)}">
      <div class="lsummary">
        <div class="lscard"><div class="lscard-lbl">Área total</div><div class="lscard-val" style="color:${clr}">${f2(a)}</div><div class="lscard-sub">ha en ${esc(lab.toLowerCase())}</div></div>
        <div class="lscard"><div class="lscard-lbl">Suertes</div><div class="lscard-val" style="color:${clr}">${it.length}</div><div class="lscard-sub">lotes en esta labor</div></div>
        <div class="lscard"><div class="lscard-lbl">Haciendas</div><div class="lscard-val" style="color:${clr}">${hacs.length}</div><div class="lscard-sub">${esc(hacs.join(' · '))}</div></div>
      </div>
      <div class="ltbl-wrap"><table>
        <thead><tr><th style="text-align:left">Hacienda</th><th style="text-align:left">Suerte</th><th>Z</th><th>Área (ha)</th><th>Días lucro</th><th style="text-align:left">Contratista</th><th style="text-align:left">Observación</th><th style="text-align:left" title="Fecha en que se terminó esta labor en la suerte (debajo, las fechas de las otras labores ya anotadas)">Fecha realizada</th><th style="text-align:left">Variedad</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </div>`;
  }).join(''):'<div class="nores">Sin suertes en proceso para los filtros seleccionados.</div>';
  drawLaborPie(m);
  renderComparativo();
}

// Porciones por labor, en un orden fijo para que las tortas se puedan comparar
function porcionesLabor(m){
  const orden=l=>{const i=ORDEN_LAB.indexOf(l);return i<0?99:i;};
  return Object.entries(m).map(([lab,it])=>({lab,area:sum(it,x=>x.area),n:it.length,clr:LABOR_COLORS[lab]||'#999'}))
    .sort((a,b)=>orden(a.lab)-orden(b.lab));
}

function drawLaborPie(m){
  const entries=porcionesLabor(m);
  const slices=dibujarTorta(q('pie-labor'),entries);
  q('pie-legend').innerHTML=slices.map(s=>`<div style="display:flex;align-items:center;gap:7px;cursor:pointer" data-lab="${esc(s.lab)}">
      <div style="width:10px;height:10px;border-radius:2px;background:${s.clr};flex-shrink:0"></div>
      <div style="flex:1;font-size:9.5px;font-weight:600;color:var(--text)">${esc(s.lab)}</div>
      <div style="font-size:9.5px;font-family:var(--mono);color:var(--dim)">${f2(s.area)} ha</div>
      <div style="font-size:9px;color:var(--muted);width:32px;text-align:right">${(s.pct*100).toFixed(1)}%</div>
    </div>`).join('')+(slices.length?`<div class="pie-tot"><b>TOTAL</b><span>${f2(sum(slices,s=>s.area))} ha</span><i>100%</i></div>`:'');
}

// Dibuja una torta de anillo en el <svg> y devuelve las porciones con su %
function dibujarTorta(svg,entries){
  const cx=80,cy=80,r=62,ri=32;
  const total=sum(entries,e=>e.area);
  if(!total){svg.innerHTML=`<circle cx="${cx}" cy="${cy}" r="${(r+ri)/2}" fill="none" stroke="#e2eaf3" stroke-width="${r-ri}"/><text x="${cx}" y="${cy+3}" text-anchor="middle" font-size="9" fill="var(--muted)" font-family="Inter">Sin labores</text>`;return[];}
  let a0=-Math.PI/2;
  const slices=entries.map(e=>{const ang=e.area/total*2*Math.PI,s={...e,a0,a1:a0+ang,pct:e.area/total};a0+=ang;return s;});
  const P=(ang,rad)=>[cx+rad*Math.cos(ang),cy+rad*Math.sin(ang)];
  const arc=s=>{
    // Un solo segmento de 360° no se puede dibujar como arco: se parte en dos
    const a1=s.pct>=.9999?s.a1-0.0001:s.a1;
    const [x1,y1]=P(s.a0,r),[x2,y2]=P(a1,r),[xi1,yi1]=P(s.a0,ri),[xi2,yi2]=P(a1,ri),lg=a1-s.a0>Math.PI?1:0;
    return`M${x1},${y1} A${r},${r} 0 ${lg},1 ${x2},${y2} L${xi2},${yi2} A${ri},${ri} 0 ${lg},0 ${xi1},${yi1} Z`;
  };
  svg.innerHTML=slices.map(s=>{
    const mid=(s.a0+s.a1)/2,[lx,ly]=P(mid,(r+ri)/2);
    return`<path d="${arc(s)}" fill="${s.clr}" stroke="#fff" stroke-width="2" style="cursor:pointer" data-lab="${esc(s.lab)}"><title>${esc(s.lab)}: ${f2(s.area)} ha (${(s.pct*100).toFixed(1)}%)</title></path>`+
      (s.pct>.1?`<text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" font-size="9" font-weight="700" fill="#fff" font-family="Inter" pointer-events="none">${(s.pct*100).toFixed(0)}%</text>`:'');
  }).join('')+
  `<text x="${cx}" y="${cy-6}" text-anchor="middle" font-size="10" font-weight="800" fill="var(--text)" font-family="JetBrains Mono">${total.toFixed(1)}</text>
   <text x="${cx}" y="${cy+8}" text-anchor="middle" font-size="8" fill="var(--muted)" font-family="Inter">ha total</text>`;
  return slices;
}

// ── Comparativo semana anterior vs actual (mismos filtros de zona/hacienda) ──
function comparativoLabores(){
  const ant=DB.procesoAnterior;
  if(!ant||!Array.isArray(ant.items))return null;
  const m0=porLabor(ant.items.filter(r=>!fueraDeFiltro(r.hac,r.z))),m1=porLabor(procesoFiltrado());
  const p0=porcionesLabor(m0),p1=porcionesLabor(m1);
  const labs=[...new Set([...p0,...p1].map(p=>p.lab))].sort((a,b)=>{const o=l=>{const i=ORDEN_LAB.indexOf(l);return i<0?99:i;};return o(a)-o(b);});
  const filas=labs.map(lab=>{const a=p0.find(p=>p.lab===lab),b=p1.find(p=>p.lab===lab);
    return{lab,a0:a?a.area:0,n0:a?a.n:0,a1:b?b.area:0,n1:b?b.n:0};});
  // Suertes que salieron del proceso (ya no están esta semana) y las que entraron
  const s0=new Set(ant.items.map(r=>r.sue)),s1=new Set(DB.proceso.map(r=>r.sue));
  return{antes:{semana:ant.semana,fecha:ant.fecha},ahora:{semana:DB.meta.semana,fecha:DB.meta.fecha},
    p0,p1,filas,tot0:sum(p0,p=>p.area),tot1:sum(p1,p=>p.area),
    salieron:ant.items.filter(r=>!s1.has(r.sue)&&!fueraDeFiltro(r.hac,r.z)),
    entraron:DB.proceso.filter(r=>!s0.has(r.sue)&&!fueraDeFiltro(r.hac,r.z))};
}

function renderComparativo(){
  const c=comparativoLabores();
  q('comp-labores').hidden=!c;
  if(!c)return;
  const semCorta=s=>esc(String(s).replace(/semana/i,'Sem.'));
  q('comp-sem-0').innerHTML=`Semana anterior · ${semCorta(c.antes.semana)}<small>${esc(c.antes.fecha)}</small>`;
  q('comp-sem-1').innerHTML=`Semana actual · ${semCorta(c.ahora.semana)}<small>${esc(c.ahora.fecha)}</small>`;
  dibujarTorta(q('pie-ant'),c.p0);dibujarTorta(q('pie-act'),c.p1);
  const d=(x)=>{const v=+x.toFixed(2);return v===0?'<span style="color:var(--muted)">0.00</span>':`<span class="${v>0?'delta-up':'delta-down'}">${v>0?'+':''}${f2(v)}</span>`;};
  q('comp-thead').innerHTML=`<tr><th>Labor</th><th>${semCorta(c.antes.semana)} (ha)</th><th>${semCorta(c.ahora.semana)} (ha)</th><th>Diferencia</th><th>Suertes</th></tr>`;
  q('comp-tbody').innerHTML=c.filas.map(f=>`<tr>
      <td><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${LABOR_COLORS[f.lab]||'#999'};margin-right:6px"></span>${esc(f.lab)}</td>
      <td>${f2(f.a0)}</td><td>${f2(f.a1)}</td><td>${d(f.a1-f.a0)}</td><td>${f.n0} → ${f.n1}</td></tr>`).join('')+
    `<tr class="tot"><td>TOTAL</td><td>${f2(c.tot0)}</td><td>${f2(c.tot1)}</td><td>${d(c.tot1-c.tot0)}</td><td>${sum(c.filas,f=>f.n0)} → ${sum(c.filas,f=>f.n1)}</td></tr>`;
  const lista=a=>a.map(r=>`<b>${esc(r.sue)}</b> ${esc(r.hac)} (${esc(r.labor)}, ${f2(r.area)} ha)`).join(', ');
  q('comp-nota').innerHTML=[
    c.salieron.length?`✅ Salieron del proceso: ${lista(c.salieron)}`:'',
    c.entraron.length?`➕ Entraron al proceso: ${lista(c.entraron)}`:'',
  ].filter(Boolean).join('<br>')||'Mismas suertes en proceso que la semana anterior.';
}

// En modo editor, Observación y Variedad se escriben directo en la tabla de labores
// Fecha realizada de cada labor del comité por suerte: DB.fechasAps = {'3111-131': {'DESCEPADA':'2026-12-10', …}}
// (aparte de DB.proceso, que se reemplaza cada semana al cargar la ruta: así no se pierde el historial)
const fechaApsTxt=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');return m?`${+m[3]} ${MES_CORTO[+m[2]-1]}${+m[1]===new Date().getFullYear()?'':' '+m[1].slice(2)}`:'';};
function celdaFechaAps(r){
  const F=(DB.fechasAps||{})[r.sue]||{},lab=r.labor||'',f=F[lab]||'';
  const otras=Object.entries(F).filter(([k,v])=>k!==lab&&v).sort((a,b)=>a[1]<b[1]?-1:1).map(([k,v])=>`${k.charAt(0)+k.slice(1).toLowerCase()} ${fechaApsTxt(v)}`).join(' · ');
  const hist=otras?`<small class="aps-fhist" title="Otras labores ya hechas en esta suerte">${esc(otras)}</small>`:'';
  if(MODO_EDICION)return`<input type="date" class="aps-fecha ${f?'on':''}" data-sue="${esc(r.sue)}" data-lab="${esc(lab)}" value="${esc(f)}" title="Fecha en que se terminó la ${esc(lab.toLowerCase())} en ${esc(r.sue)}">${hist}`;
  return(f?`<span class="aps-fok">✓ ${fechaApsTxt(f)}</span>`:'<span style="color:var(--muted);font-size:9px">—</span>')+hist;
}
function celdaEditable(r,campo,ph,color){
  return`<input class="celda-edit" data-i="${DB.proceso.indexOf(r)}" data-campo="${campo}" value="${esc(r[campo]||'')}" placeholder="${ph}" style="color:${color}">`;
}
q('labor-panels').addEventListener('change',e=>{
  const inp=e.target.closest('.celda-edit');if(!inp)return;
  const r=DB.proceso[+inp.dataset.i];if(!r)return;
  const v=inp.value.trim().toUpperCase();
  r[inp.dataset.campo]=v||null;inp.value=v;
  save();renderEstadoEdicion();
  toast(`✓ ${inp.dataset.campo==='obs'?'Observación':'Variedad'} de ${r.sue} guardada`);
});
q('labor-panels').addEventListener('change',e=>{
  const inp=e.target.closest('.aps-fecha');if(!inp||!MODO_EDICION)return;
  const s=inp.dataset.sue,lab=inp.dataset.lab,v=inp.value;
  if(v&&v<'2020-01-01')return;   // el año se está escribiendo todavía
  if(!apsFechaPoner(s,lab,v))buildLaborPanels();
});
q('labor-panels').addEventListener('keydown',e=>{if(e.target.closest('.celda-edit')&&e.key==='Enter')e.target.blur();});

function switchTab(lab){
  laborActiva=lab;
  document.querySelectorAll('#labor-tabs .ltab,#labor-panels .lpanel').forEach(el=>el.classList.toggle('active',el.dataset.lab===lab));
}
q('acc-labores').addEventListener('click',e=>{
  const t=e.target.closest('[data-lab]');
  if(t){switchTab(t.dataset.lab);return;}
  if(!e.target.closest('#acc-btn'))return;
  const open=q('acc-body').classList.toggle('open');
  q('acc-arrow').classList.toggle('open',open);q('acc-btn').classList.toggle('open',open);
  q('acc-hint').textContent=open?'Clic para contraer':'Clic para expandir';
  if(open)buildLaborPanels();
});

// ── Filtros ──
const SELS={zona:'sel-zona',hac:'sel-hac',cult:'sel-cult',est:'sel-est',ppto:'sel-ppto',dias:'sel-dias'};
Object.entries(SELS).forEach(([key,id])=>{
  const el=q(id);
  el.addEventListener('change',()=>{
    F[key]=el.value;
    el.className='fsel'+(el.value!=='all'?' on':'');
    render();
    if(el.value!=='all')toast(el.options[el.selectedIndex].text);
  });
});
q('btn-reset').addEventListener('click',()=>{
  Object.keys(F).forEach(k=>F[k]='all');estadoTabla='all';
  Object.values(SELS).forEach(id=>{q(id).value='all';q(id).className='fsel';});
  busInput.value='';busResults.classList.remove('show');
  render();toast('Filtros limpiados ✓');
});

// ── Fecha y semana editables ──
function editableChip(id,campo){
  q(id).addEventListener('click',function handler(){
    if(campo==='fechaFija'){editarFechaChip();return;}
    const chip=q(id),cur=DB.meta[campo];
    const input=document.createElement('input');
    input.value=cur;input.className='hchip';
    input.style.cssText='border:1px solid rgba(0,119,170,.5);outline:none;width:110px;text-align:center;font-family:var(--sans);background:#fff;color:var(--text)';
    chip.hidden=true;chip.after(input);input.focus();input.select();
    let done=false;
    const fin=ok=>{if(done)return;done=true;
      const v=input.value.trim();input.remove();chip.hidden=false;
      if(ok&&v&&v!==cur){DB.meta[campo]=v;save();renderMeta();toast(`${campo==='fecha'?'Fecha':'Semana'} actualizada: ${v}`);}
    };
    input.addEventListener('blur',()=>fin(true));
    input.addEventListener('keydown',e=>{if(e.key==='Enter')fin(true);if(e.key==='Escape')fin(false);});
  });
}
// Fecha del encabezado: escribir una fecha la fija; dejar vacío la vuelve automática (hoy)
function editarFechaChip(){
  const chip=q('chip-fecha'),cur=DB.meta.fechaFija||'';
  const input=document.createElement('input');
  input.value=cur||hoyTexto();input.className='hchip';input.placeholder='Vacío = hoy';
  input.title='Escribe una fecha para fijarla, o bórrala para mostrar siempre la de hoy';
  input.style.cssText='border:1px solid rgba(0,119,170,.5);outline:none;width:120px;text-align:center;font-family:var(--sans);background:#fff;color:var(--text)';
  chip.hidden=true;chip.after(input);input.focus();input.select();
  let done=false;
  const fin=ok=>{if(done)return;done=true;
    const v=input.value.trim();input.remove();chip.hidden=false;
    if(!ok)return;
    const nueva=(!v||v===hoyTexto())?null:v;
    if(nueva===(DB.meta.fechaFija||null))return;
    if(nueva)DB.meta.fechaFija=nueva;else delete DB.meta.fechaFija;
    save();renderAll();
    toast(nueva?`📌 Fecha fijada: ${nueva}`:'Fecha automática: se muestra el día de hoy');
  };
  input.addEventListener('blur',()=>fin(true));
  input.addEventListener('keydown',e=>{if(e.key==='Enter')fin(true);if(e.key==='Escape')fin(false);});
}
if(MODO_EDICION){
  editableChip('chip-fecha','fechaFija');
  editableChip('chip-sem','semana');
}else{
  // Vista publicada: solo lectura
  ['chip-fecha','chip-sem'].forEach(id=>{q(id).style.cursor='default';q(id).removeAttribute('title');});
}

q('btn-excel').addEventListener('click',()=>exportarExcel());   // definida en exportar.js

// ── Cuadros plegables (el estado se recuerda en cada navegador) ──
const PLEG_KEY='comite-aps:plegados';
let plegados={};
try{plegados=JSON.parse(localStorage.getItem(PLEG_KEY))||{};}catch(e){}
function guardarPlegados(){try{localStorage.setItem(PLEG_KEY,JSON.stringify(plegados));}catch(e){}}
function paneles(){return[...document.querySelectorAll('.main .panel')];}
function clavePanel(p){return p.querySelector('.pht').textContent.trim();}
function plegarPanel(p,cerrar){
  p.classList.toggle('cerrado',cerrar);
  const b=p.querySelector('.pleg');if(b)b.title=cerrar?'Mostrar':'Ocultar';
  plegados[clavePanel(p)]=cerrar;
}
function plegarKpis(cerrar){q('slbl').closest('section').classList.toggle('kpis-cerrado',cerrar);plegados.__kpis=cerrar;}
function accAbierto(){return q('acc-body').classList.contains('open');}
function abrirAcc(abrir){if(accAbierto()!==abrir)q('acc-btn').click();}
function actualizarBotonTodo(){
  const algunoAbierto=paneles().some(p=>!p.classList.contains('cerrado'))||!plegados.__kpis;
  q('btn-plegar-todo').textContent=algunoAbierto?'⊟ Contraer todo':'⊞ Expandir todo';
}
function initPlegables(){
  paneles().forEach(p=>{
    const ph=p.querySelector('.ph');
    const b=document.createElement('button');b.className='pleg';b.type='button';b.textContent='▼';b.setAttribute('aria-label','Mostrar u ocultar');
    ph.appendChild(b);
    ph.addEventListener('click',()=>{plegarPanel(p,!p.classList.contains('cerrado'));guardarPlegados();actualizarBotonTodo();});
    if(plegados[clavePanel(p)])plegarPanel(p,true);
  });
  q('slbl').addEventListener('click',()=>{plegarKpis(!plegados.__kpis);guardarPlegados();actualizarBotonTodo();});
  if(plegados.__kpis)plegarKpis(true);
  q('btn-plegar-todo').addEventListener('click',()=>{
    const cerrar=q('btn-plegar-todo').textContent.includes('Contraer');
    paneles().forEach(p=>plegarPanel(p,cerrar));plegarKpis(cerrar);
    if(cerrar)abrirAcc(false);
    guardarPlegados();actualizarBotonTodo();
  });
  actualizarBotonTodo();
}

// ── Buscador ──
const busInput=q('buscador'),busResults=q('search-results');
function hl(text,s){
  text=esc(text);if(!s)return text;
  const re=new RegExp(`(${esc(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')})`,'gi');
  return text.replace(re,'<mark class="sr-highlight">$1</mark>');
}
busInput.addEventListener('input',()=>{
  const s=busInput.value.trim(),sl=s.toLowerCase();
  if(!s){busResults.classList.remove('show');return;}
  const fuente=[
    ...DB.lotes.map(l=>({sue:l.s,hac:l.h,zona:l.z,area:l.a,est:l.e,fuente:'COMITÉ APS'})),
    ...DB.proceso.map(r=>({sue:r.sue,hac:r.hac,zona:r.z,area:r.area,est:r.labor,fuente:'EN PROCESO'})),
  ];
  const hits=fuente.filter(x=>x.sue.toLowerCase().includes(sl)||x.hac.toLowerCase().includes(sl)).slice(0,10);
  if(!hits.length){busResults.innerHTML=`<div class="sr-empty">Sin resultados para "<b>${esc(s)}</b>"</div>`;busResults.classList.add('show');return;}
  busResults.innerHTML=`<div class="sr-header">${hits.length} resultado${hits.length!==1?'s':''}</div>`+hits.map(x=>`
    <div class="sr-item" data-sue="${esc(x.sue)}" data-hac="${esc(x.hac)}">
      <div class="sr-sue">${hl(x.sue,s)}</div><div class="sr-hac">${hl(x.hac,s)}</div>
      <div class="sr-area">${f2(x.area)} ha</div>
      <div class="sr-chips">
        <span class="chip ${x.zona===1?'cg':'ca'}" style="font-size:8px">Z${x.zona}</span>
        <span class="chip ${x.est==='SEMBRADA'?'cg':x.fuente==='EN PROCESO'?'ca':'cr'}" style="font-size:8px">${esc(x.est)}</span>
        <span class="chip ${x.fuente==='EN PROCESO'?'ca':'cc'}" style="font-size:8px">${x.fuente}</span>
      </div>
    </div>`).join('');
  busResults.classList.add('show');
});
busResults.addEventListener('click',e=>{
  const it=e.target.closest('.sr-item');if(!it)return;
  const {sue,hac}=it.dataset;
  F.hac=hac;q('sel-hac').value=hac;q('sel-hac').className='fsel on';
  busInput.value=sue;busResults.classList.remove('show');
  estadoTabla='all';
  render();
  const pl=q('lotes-tbody').closest('.panel');
  if(pl.classList.contains('cerrado')){plegarPanel(pl,false);guardarPlegados();actualizarBotonTodo();}
  const row=[...q('lotes-tbody').querySelectorAll('tr')].find(r=>r.dataset.sue===sue);
  if(row){row.scrollIntoView({behavior:'smooth',block:'center'});row.style.background='#fff3cd';setTimeout(()=>row.style.background='',1800);}
  toast(`Suerte ${sue} · ${hac}`);
});
document.addEventListener('click',e=>{if(!busInput.contains(e.target)&&!busResults.contains(e.target))busResults.classList.remove('show');});
busInput.addEventListener('keydown',e=>{if(e.key==='Escape'){busResults.classList.remove('show');busInput.blur();}});

// ── Modo edición (solo en este PC) ──
// "Gestionar datos" solo existe aquí; "Publicar" aparece cuando hay cambios sin publicar
// y la app corre con servidor.ps1 (es quien escribe js/datos.js y sube a GitHub).
let SERVIDOR=false;
function renderEstadoEdicion(){
  renderNotaActualizacion();
  if(!MODO_EDICION)return;
  const pend=hayCambiosSinPublicar();
  q('btn-gestionar').textContent='✏️ Editar'+(pend?' ●':'');
  q('btn-gestionar').title=pend?'Hay cambios sin publicar':'';
  const pub=q('btn-publicar');if(pub)pub.hidden=!(SERVIDOR&&pend);
}
function crearBotonPublicar(){
  const b=document.createElement('button');
  b.className='fbtn-publicar';b.id='btn-publicar';b.hidden=true;b.textContent='🚀 Publicar';b.title='Publicar para todos';
  b.addEventListener('click',()=>openModal('publicar'));
  q('btn-gestionar').after(b);
}
if(MODO_EDICION){
  q('btn-gestionar').hidden=false;
  if(ES_LOCAL){
    servidorDisponible().then(ok=>{SERVIDOR=ok;if(ok)crearBotonPublicar();renderEstadoEdicion();});
  }else{
    // Editor activado en el link público: el servidor del PC se busca al publicar
    SERVIDOR=true;crearBotonPublicar();
  }
}

// Redibuja todo tras cualquier cambio de datos
function renderAll(){renderMeta();renderHacSelect();renderPPTO();renderCostos();render();renderEstadoEdicion();
  if(document.body.classList.contains('modo-sim')&&typeof renderSimulador==='function')renderSimulador();}

loadDB();
renderAll();
initPlegables();
// "Suertes en proceso" abre expandido siempre, para que no se pase por alto (se puede cerrar)
if(!accAbierto())q('acc-btn').click();

// ── Actualización automática ──
// Si se publicó una versión más nueva (version.json), recarga la página sola.
// Revisa cada 5 min y al volver a la pestaña; si hay una ventana de edición abierta, espera.
const APP_VERSION=document.querySelector('meta[name="app-version"]')?.content;
let recargaPendiente=null,recargaEsperas=0;
function recargarSiSePuede(nueva){
  if(q('modal-overlay').style.display==='flex'){recargaPendiente=nueva;return;}
  // Alguien está escribiendo en una casilla: se espera (máximo 5 min) para no borrarle lo que lleva
  const f=document.activeElement;
  if(MODO_EDICION&&!document.hidden&&f&&f.matches('textarea,input:not([type=checkbox]):not([type=radio])')&&recargaEsperas<15){recargaEsperas++;setTimeout(()=>recargarSiSePuede(nueva),20000);return;}
  // Un solo intento por versión, para no entrar en bucle si algo sirve la página vieja
  try{if(sessionStorage.getItem('comite-aps:recarga')===nueva)return;sessionStorage.setItem('comite-aps:recarga',nueva);}catch(e){}
  toast('Actualizando a la última versión…');
  // URL distinta por versión: ninguna caché puede devolver la página anterior
  setTimeout(()=>location.replace(location.pathname+'?v='+encodeURIComponent(nueva)+location.hash),800);
}
function revisarVersion(){
  if(!APP_VERSION||!location.protocol.startsWith('http'))return;
  fetch('version.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{
    if(v&&v.version&&String(v.version)!==APP_VERSION)recargarSiSePuede(String(v.version));
  }).catch(()=>{});
}
setInterval(revisarVersion,5*60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)revisarVersion();});
new MutationObserver(()=>{if(recargaPendiente&&q('modal-overlay').style.display!=='flex')recargarSiSePuede(recargaPendiente);})
  .observe(q('modal-overlay'),{attributes:true,attributeFilter:['style']});
revisarVersion();

// La barra de filtros queda pegada justo debajo del encabezado (su alto cambia con la firma y el ancho)
function ajustarBarra(){document.querySelector('.fbar').style.top=document.querySelector('.hdr').offsetHeight+'px';}
window.addEventListener('resize',ajustarBarra);
ajustarBarra();

// ── Pasar la semana actual a "semana anterior" (solo editor) ──
// Útil cuando no hay Excel nuevo o las labores no avanzaron: la torta actual queda como anterior
// y la actual pasa a la semana de hoy con las mismas suertes (se pueden editar o importar encima).
if(MODO_EDICION){
  q('btn-rotar').hidden=false;
  q('btn-rotar').addEventListener('click',e=>{
    e.stopPropagation();
    const d=new Date(),hoy=hoyTexto();
    const semHoy='Semana '+semanaISO(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())));
    const mismaSemana=DB.meta.semana===semHoy;
    if(!confirm(`¿Pasar ${DB.meta.semana} (${DB.meta.fecha}) a "semana anterior"?\n\nLa semana actual quedará como ${semHoy} (${hoy}) con las mismas ${DB.proceso.length} suertes en proceso.`+
      (mismaSemana?`\n\nOjo: los datos ya están en ${semHoy}; la anterior y la actual quedarían como la misma semana.`:'')))return;
    DB.procesoAnterior={fecha:DB.meta.fecha,semana:DB.meta.semana,items:clone(DB.proceso)};
    DB.meta.fecha=hoy;DB.meta.semana=semHoy;
    save();renderAll();
    toast(`✓ ${DB.procesoAnterior.semana} pasó a semana anterior · recuerda 🚀 Publicar`);
  });
}

// ── 📅 Fechas de labores: historial de cuándo se terminó cada labor en cada suerte (DB.fechasAps) ──
// Trae todas las suertes del comité, las que están en proceso y las que ya salieron pero tienen fechas. En modo editor se escriben aquí mismo.
const apfDef=()=>({ver:'act',mes:'',hac:'',z:'',lab:'',txt:''});
let apfE=null;
const apfNom=l=>l==='RASTRA'?'Rastra':l==='NIVELACION'?'Nivelación':l==='TOPOGRAFIA'?'Topografía':l.charAt(0)+l.slice(1).toLowerCase();
const apfDias=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const apfMesTxt=m=>`${MES_CORTO[+m.slice(5)-1]} ${m.slice(0,4)}`;
const apfHoy=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
// Guarda (o borra) una fecha; la usan la tabla del panel y este informe. Devuelve false si la fecha no sirve
function apsFechaPoner(s,lab,v){
  if(v&&v>apfHoy()){toast('⚠ Esa fecha todavía no ha llegado: aquí van las labores ya realizadas');return false;}
  const F=DB.fechasAps=DB.fechasAps||{},x=F[s]=F[s]||{};
  if(v)x[lab]=v;else delete x[lab];if(!Object.keys(x).length)delete F[s];if(!Object.keys(F).length)delete DB.fechasAps;
  save();renderEstadoEdicion();if(q('acc-body').classList.contains('open'))buildLaborPanels();
  toast(v?`✓ ${apfNom(lab)} de ${s} realizada el ${fechaApsTxt(v)} · recuerda 🚀 Publicar`:`Fecha de ${apfNom(lab).toLowerCase()} de ${s} borrada`);
  return true;
}
function apfFilas(){
  const m=new Map(),F=DB.fechasAps||{},ant=(DB.procesoAnterior&&DB.procesoAnterior.items)||[];
  // Una suerte con caña y arroz sale dos veces en lotes: aquí es una sola fila, pendiente si alguno lo está
  DB.lotes.forEach(l=>{const o=m.get(l.s);if(o){if(l.e!=='SEMBRADA')o.e=l.e;return;}m.set(l.s,{s:l.s,h:l.h,z:l.z,a:+l.a||0,e:l.e});});
  DB.proceso.forEach(r=>{const o=m.get(r.sue)||{s:r.sue,h:r.hac,z:r.z,a:+r.area||0,e:'PENDIENTE'};o.lab=r.labor;o.obs=r.obs||'';m.set(r.sue,o);});
  Object.keys(F).forEach(s=>{if(m.has(s))return;const r=ant.find(x=>x.sue===s);m.set(s,{s,h:r?r.hac:'',z:r?r.z:'',a:r?+r.area||0:0,e:'YA NO ESTÁ'});});
  return[...m.values()].map(o=>{const f=F[o.s]||{},v=Object.values(f).filter(Boolean).sort();
    return{...o,f,n:v.length,ini:v[0]||'',fin:v[v.length-1]||''};})
    .sort((a,b)=>(b.lab?1:0)-(a.lab?1:0)||(b.fin>a.fin?1:b.fin<a.fin?-1:0)||a.s.localeCompare(b.s));
}
const apfLabs=T=>ORDEN_LAB.filter(l=>['DESCEPADA','NIVELACION','SUBSUELO','RASTRA','PULIDA','SURCADA'].includes(l)||T.some(o=>o.f[l]||o.lab===l));
const apfEnMes=(v,m)=>!!v&&(!m||v.slice(0,7)===m);
function apfFiltra(T){
  const f=apfE,pal=norm(f.txt||'').split(/\s+/).filter(Boolean);
  return T.filter(o=>(f.ver==='todas'||(f.ver==='con'?o.n:f.ver==='act'?o.lab||o.n:o.lab&&!o.f[o.lab]))&&(!f.hac||o.h===f.hac)&&(!f.z||String(o.z)===f.z)
    &&(!f.mes&&!f.lab||(f.lab?apfEnMes(o.f[f.lab],f.mes):Object.values(o.f).some(v=>apfEnMes(v,f.mes))))
    &&pal.every(p=>norm(`${o.s} ${o.h} ${o.obs||''}`).includes(p)));
}
const apfRes=(V,l)=>{const A=V.filter(o=>apfEnMes(o.f[l],apfE.mes)),u=A.map(o=>o.f[l]).sort().pop();return{n:A.length,ha:sum(A,o=>o.a),u:u||''};};
function apsFechasInforme(){
  apfE=apfE||apfDef();
  let el=document.getElementById('aps-fi');
  if(!el){el=document.createElement('div');el.id='aps-fi';document.body.appendChild(el);apfEventos(el);}
  const f=apfE,T=apfFilas(),L=apfLabs(T),V=apfFiltra(T),tw=el.querySelector('.rp-tw'),sc=tw?[tw.scrollTop,tw.scrollLeft]:null;
  const opt=(v,t,s)=>`<option value="${esc(v)}" ${s===v?'selected':''}>${esc(t)}</option>`;
  const hacs=[...new Set(T.map(o=>o.h).filter(Boolean))].sort(),meses=[...new Set(T.flatMap(o=>Object.values(o.f)).filter(Boolean).map(v=>v.slice(0,7)))].sort().reverse();
  const sinF=T.filter(o=>o.lab&&!o.f[o.lab]).length,hoy=apfHoy();
  const tiles=L.map(l=>{const r=apfRes(V,l);return`<button type="button" class="apf-tile${f.lab===l?' on':''}" style="--c:${LABOR_COLORS[l]||'#0077aa'}" data-apf-lab="${l}" title="Ver solo las suertes con esta labor realizada">
    <b>${apfNom(l)}</b><span>${f2(r.ha)} ha</span><small>${r.n} suerte${r.n===1?'':'s'}${r.u?` · última ${fechaApsTxt(r.u)}`:''}</small></button>`;}).join('');
  const celda=(o,l)=>{const v=o.f[l]||'',act=o.lab===l;
    return`<td class="${act?'apf-act':''}">${MODO_EDICION?`<input type="date" class="aps-fecha ${v?'on':''}" data-apf-s="${esc(o.s)}" data-apf-l="${l}" value="${esc(v)}" min="2020-01-01" max="${hoy}" title="${apfNom(l)} de ${esc(o.s)}">`
      :v?`<span class="aps-fok">✓ ${fechaApsTxt(v)}</span>`:act?'':'<span class="meta">—</span>'}${act&&!v?'<small class="apf-ahora">en esta labor</small>':''}</td>`;};
  el.innerHTML=`<div class="ms-fondo li-fondo" data-apf-cerrar><div class="ms-ficha li-modal rp-modal" role="dialog" aria-label="Fechas de labores">
    <div class="ms-fh"><div><b>📅 Fechas de labores · Comité APS</b><small>Historial de cuándo se terminó cada labor en cada suerte. No se borra al cambiar de semana.</small></div><button type="button" class="ms-x" data-apf-cerrar title="Cerrar (Esc)">✕</button></div>
    <div class="ms-cuerpo">
      <div class="apf-tiles">${tiles}</div>
      <div class="rp-fil">
        <input type="search" id="apf-txt" class="rp-buscar" placeholder="Buscar suerte o hacienda…" value="${esc(f.txt)}">
        <select data-apf-f="ver">${opt('act','En proceso y con fechas',f.ver)}${opt('con','Solo con fechas',f.ver)}${opt('sin',`En proceso sin fecha (${sinF})`,f.ver)}${opt('todas','Todas las suertes',f.ver)}</select>
        <select data-apf-f="mes">${opt('','Todos los meses',f.mes)}${meses.map(m=>opt(m,apfMesTxt(m),f.mes)).join('')}</select>
        <select data-apf-f="hac">${opt('','Todas las haciendas',f.hac)}${hacs.map(h=>opt(h,HAC_LABEL[h]||h,f.hac)).join('')}</select>
        <select data-apf-f="z">${opt('','Zona',f.z)}${opt('1','Zona 1',f.z)}${opt('2','Zona 2',f.z)}</select>
        <button type="button" class="lab-limpiar" data-apf-limpiar>🧹 Borrar filtros</button>
        <button type="button" class="lab-ind-btn" data-apf-excel>⬇️ Excel</button>
        <button type="button" class="lab-ind-btn lab-rp-btn" data-apf-imp title="Imprimir o guardar en PDF">🖨 Imprimir</button></div>
      <div class="rp-res"><b>${V.length}</b> suertes · <b>${f2(sum(V,o=>o.a))} ha</b></div>
      <div class="rp-tw"><table class="sim-t rp-t"><thead><tr><th>Suerte</th><th>Hacienda</th><th>Z</th><th class="n">Ha</th>${L.map(l=>`<th>${apfNom(l)}</th>`).join('')}<th class="n" title="Días entre la primera y la última labor con fecha">Duración</th></tr></thead>
        <tbody>${V.map(o=>`<tr><td class="b">${esc(o.s)}</td><td>${esc(HAC_LABEL[o.h]||msHacN(o.h))}</td><td>${esc(o.z)}</td><td class="n">${f2(o.a)}</td>${L.map(l=>celda(o,l)).join('')}<td class="n">${o.n>1?`${apfDias(o.ini,o.fin)} d`:'<span class="meta">—</span>'}</td></tr>`).join('')||`<tr><td colspan="${L.length+5}" class="nores">Nada con esos filtros.</td></tr>`}</tbody></table></div>
      <p class="meta lf-ayuda">${MODO_EDICION?'Escriba la fecha en la casilla de cada labor; queda guardada al escogerla. Para que los demás la vean, toque 🚀 Publicar.':'Las fechas las anota quien edita el Dashboard del Comité APS.'} Duración: días entre la primera y la última labor con fecha.</p>
    </div></div></div>`;
  if(sc){const t=el.querySelector('.rp-tw');t.scrollTop=sc[0];t.scrollLeft=sc[1];}
}
function apfCerrar(){const e=document.getElementById('aps-fi');if(e)e.innerHTML='';}
function apfFiltroTxt(){const f=apfE;return[{con:'Solo con fechas',sin:'En proceso sin fecha',todas:'Todas las suertes'}[f.ver]||'En proceso y con fechas',f.lab?apfNom(f.lab):'',f.mes?apfMesTxt(f.mes):'',f.hac?HAC_LABEL[f.hac]||f.hac:'',f.z?'Zona '+f.z:'',f.txt?`«${f.txt}»`:''].filter(Boolean).join(' · ');}
function apfExcel(){
  const T=apfFilas(),L=apfLabs(T),V=apfFiltra(T);if(!V.length){toast('No hay suertes con esos filtros');return;}
  cargarXLSX().then(X=>{
    const wb=X.utils.book_new(),r2=v=>+(+v).toFixed(2),hoja=(n,A,w,filtro)=>{const ws=X.utils.aoa_to_sheet(A);ws['!cols']=w.map(c=>({wch:c}));
      if(filtro)ws['!autofilter']={ref:X.utils.encode_range({s:{r:0,c:0},e:{r:A.length-1,c:A[0].length-1}})};X.utils.book_append_sheet(wb,ws,n);};
    hoja('Fechas por suerte',[['Suerte','Hacienda','Zona','Ha','Estado','Labor actual',...L.map(apfNom),'Duración (días)'],
      ...V.map(o=>[o.s,o.h,o.z,r2(o.a),o.e,o.lab?apfNom(o.lab):'',...L.map(l=>o.f[l]||''),o.n>1?apfDias(o.ini,o.fin):''])],[10,16,6,8,12,14,...L.map(()=>12),14],true);
    const D=V.flatMap(o=>L.filter(l=>apfEnMes(o.f[l],apfE.mes)&&(!apfE.lab||apfE.lab===l)).map(l=>[o.f[l],apfNom(l),o.s,o.h,o.z,r2(o.a)])).sort((a,b)=>a[0]<b[0]?-1:1);
    hoja('Detalle por fecha',[['Fecha realizada','Labor','Suerte','Hacienda','Zona','Ha'],...D],[15,14,10,16,6,8],true);
    hoja('Resumen',[['Fechas de labores · Comité APS'],['Fecha',apfHoy()],['Filtros',apfFiltroTxt()],[],['Labor','Suertes','Ha realizadas','Última fecha'],
      ...L.map(l=>{const r=apfRes(V,l);return[apfNom(l),r.n,r2(r.ha),r.u];})],[30,24,14,14]);
    X.writeFile(wb,`fechas-labores-aps-${apfHoy()}.xlsx`);toast('⬇️ Excel de fechas de labores');
  }).catch(e=>toast('⚠ No se pudo armar el Excel: '+(e.message||e)));
}
function apfImprimirHTML(){
  const T=apfFilas(),L=apfLabs(T),V=apfFiltra(T);
  return`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Fechas de labores APS ${apfHoy()}</title><style>
    @page{size:landscape}body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f172a;margin:24px}h1{font-size:20px;margin:0}p{margin:4px 0 14px;color:#475569;font-size:13px}
    table{width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:16px}th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}th{background:#f1f5f9}.n{text-align:right}tr{break-inside:avoid}.firma{margin-top:20px;font-size:12px;color:#475569}</style></head><body>
    <h1>📅 Fechas de labores · Comité APS</h1><p>Riopaila Agrícola S.A. · ${fechaApsTxt(apfHoy())} · ${esc(apfFiltroTxt())} · ${V.length} suertes · ${f2(sum(V,o=>o.a))} ha</p>
    <table><thead><tr><th>Labor</th><th class="n">Suertes</th><th class="n">Ha realizadas</th><th>Última fecha</th></tr></thead><tbody>${L.map(l=>{const r=apfRes(V,l);return`<tr><td>${apfNom(l)}</td><td class="n">${r.n}</td><td class="n">${f2(r.ha)}</td><td>${fechaApsTxt(r.u)}</td></tr>`;}).join('')}</tbody></table>
    <table><thead><tr><th>Suerte</th><th>Hacienda</th><th>Z</th><th class="n">Ha</th>${L.map(l=>`<th>${apfNom(l)}</th>`).join('')}<th class="n">Duración</th></tr></thead><tbody>
    ${V.map(o=>`<tr><td><b>${esc(o.s)}</b></td><td>${esc(o.h)}</td><td>${esc(o.z)}</td><td class="n">${f2(o.a)}</td>${L.map(l=>`<td>${o.f[l]?fechaApsTxt(o.f[l]):o.lab===l?'<i>en esta labor</i>':''}</td>`).join('')}<td class="n">${o.n>1?apfDias(o.ini,o.fin)+' d':''}</td></tr>`).join('')}</tbody></table>
    <div class="firma">Elaborado por: Luis Acosta · Especialista de Ingeniería Agrícola y Operaciones Campo</div>
    <script>setTimeout(()=>print(),300)<\/script></body></html>`;
}
function apfEventos(el){
  el.addEventListener('click',ev=>{const t=ev.target;
    if(t.matches('[data-apf-cerrar]')||t.closest('.ms-x')){apfCerrar();return;}
    const b=t.closest('[data-apf-lab]');if(b){apfE.lab=apfE.lab===b.dataset.apfLab?'':b.dataset.apfLab;apsFechasInforme();return;}
    if(t.closest('[data-apf-limpiar]')){apfE=apfDef();apsFechasInforme();return;}
    if(t.closest('[data-apf-excel]')){apfExcel();return;}
    if(t.closest('[data-apf-imp]')){if(!apfFiltra(apfFilas()).length){toast('No hay suertes con esos filtros');return;}
      const v=window.open('','_blank');if(!v){toast('⚠ El navegador bloqueó la ventana de impresión');return;}v.document.write(apfImprimirHTML());v.document.close();}});
  el.addEventListener('change',ev=>{const i=ev.target,k=i.dataset.apfF;if(k){apfE[k]=i.value;apsFechasInforme();return;}
    if(!i.dataset.apfS||!MODO_EDICION)return;
    if(i.value&&i.value<'2020-01-01')return;   // el año se está escribiendo todavía
    apsFechaPoner(i.dataset.apfS,i.dataset.apfL,i.value);apsFechasInforme();});
  let espera=0;
  el.addEventListener('input',ev=>{if(ev.target.id!=='apf-txt')return;apfE.txt=ev.target.value;clearTimeout(espera);
    espera=setTimeout(()=>{if(!el.innerHTML)return;const pos=ev.target.selectionStart;apsFechasInforme();const i=q('apf-txt');if(i){i.focus();try{i.setSelectionRange(pos,pos);}catch(x){}}},300);});
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&el.innerHTML)apfCerrar();});
}
q('btn-fechas-aps').addEventListener('click',apsFechasInforme);
