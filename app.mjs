import {syncNu,usePlan} from './sim.mjs'
import {category,COLORS,isSpend,findings,recurring,csv,trend,safeToSpend} from './insights.mjs'
import {personal} from './personal.mjs'
import {combine,CARD,PAY,amountFrom} from './cross.mjs'
import {setMarket} from './invest.mjs'
import {validStatement,validCards,validPack,validPay,notes} from './validate.mjs'
// El almacenamiento local puede estar dañado o alterado: se valida al leer.
const stored=(k,ok,fallback)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return ok(v)?v:fallback}catch{return fallback}}
let cards=stored('brumaCards',validCards,[]),pay=stored('brumaPay',validPay,[])
import {showBoxes} from './boxes.mjs'
import {parse} from './parser.mjs'
const $=id=>document.getElementById(id), fmt=n=>(n/100).toLocaleString('es-CO',{style:'currency',currency:'COP',minimumFractionDigits:0,maximumFractionDigits:Math.abs(n)<100000?2:0}).replace(/\s/g,'')
const validLocal=x=>x?.bank==='Manual'?/^20\d\d-\d\d$/.test(x.month)&&Array.isArray(x.rows)&&x.rows.length===1&&typeof x.rows[0].label==='string'&&Number.isSafeInteger(x.rows[0].amount)&&/^\d{4}-\d\d-\d\d$/.test(x.rows[0].date):validStatement(x)
let data=stored('bruma',Array.isArray,[]).filter(validLocal), demo=false, view=[]
const svgNS='http://www.w3.org/2000/svg'
function el(tag,str,cls=''){let e=document.createElement(tag);e.textContent=str;e.className=cls;return e}
const icons={calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',leaf:'<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19 13 11"/>',store:'<path d="M4 9h16l-1-5H5Z M5 9v11h14V9 M10 20v-5h4v5"/>',bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',up:'<path d="M7 17 17 7M9 7h8v8"/>',down:'<path d="M7 7l10 10M17 9v8H9"/>',card:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>',shield:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z"/><path d="m9 12 2 2 4-4"/>'}
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch{return d}}
const plan=()=>read('brumaPlan',{})
let budgets=read('brumaBudgets',{})
if(!budgets||typeof budgets!=='object'||Array.isArray(budgets))budgets={}
const initials=s=>s.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g,' ').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'·'
function save(){
localStorage.bruma=JSON.stringify(data);render()
}
function clearDemo(){if(demo){data=[];demo=false;$('status').textContent=''}}
let kind='all'
function rings({month,inc,out,spendOut}){
 const p=plan(),monthGoal=Math.round((p.monthly||0)*100),yearGoal=Math.round((p.goal||0)*100)
 const confirmed=read('cajitas-'+month,{})?.paid
 const saved=confirmed??Math.max(0,inc-out)
 const nu=data.filter(x=>x.bank==='Nu'&&x.boxes&&x.month<=month).sort((a,b)=>b.month.localeCompare(a.month))[0]
 const budgetTotal=Object.values(budgets).reduce((a,b)=>a+b,0)
 const spent=Object.keys(budgets).reduce((a,c)=>a+(cats[c]||0),0)
 const items=[
  {color:'var(--tint)',label:!monthGoal?'Define tu aporte mensual en Simular':confirmed!=null?'Aporte del mes':'Flujo neto del mes',value:saved,goal:monthGoal||Infinity},
  {color:'var(--blue)',label:!yearGoal?'Define tu meta en Simular':nu?'Cajitas hacia tu meta':'Meta de ahorro',value:nu?.boxes.total??0,goal:yearGoal||Infinity},
  budgetTotal?{color:'var(--warn)',label:'Presupuesto usado',value:spent,goal:budgetTotal}:{color:'var(--purple)',label:prevOut?'Gasto frente al mes anterior':'Gasto real del mes',value:spendOut,goal:prevOut||spendOut||1},
 ]
 const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 132 132');svg.setAttribute('role','img');svg.setAttribute('aria-label','Anillos de progreso')
 const legend=el('div','','legend')
 items.forEach((it,i)=>{
  const r=56-i*16,c=2*Math.PI*r,pct=Math.max(0,it.value/it.goal)
  for(const cls of ['ring-bg','ring']){
   const k=document.createElementNS(svgNS,'circle');k.setAttribute('cx',66);k.setAttribute('cy',66);k.setAttribute('r',r);k.setAttribute('class',cls);k.setAttribute('stroke',it.color.startsWith('var')?getComputedStyle(document.body).getPropertyValue(it.color.slice(4,-1)).trim():it.color)
   k.setAttribute('transform','rotate(-90 66 66)')
   if(cls==='ring'){k.setAttribute('stroke-dasharray',c);k.setAttribute('stroke-dashoffset',c);requestAnimationFrame(()=>requestAnimationFrame(()=>k.setAttribute('stroke-dashoffset',c*(1-Math.min(pct,1)))))}
   svg.append(k)
  }
  const d=el('div',''),s=el('small',''),dot=el('i','');dot.style.background=svg.lastChild.getAttribute('stroke');s.append(dot,it.label)
  d.append(s,el('b',fmt(it.value)+' · '+Math.round(pct*100)+'%','money'+(pct>1&&i===2&&budgetTotal?' over':'')))
  legend.append(d)
 })
 $('rings').replaceChildren(svg,legend)
}
let cats={},prevOut=0
// Cuánto queda para gastar hoy: siempre del mes en curso, no del mes que estés mirando.
function safe(){
 const s=safeToSpend({sets:view,saving:Math.round((plan().monthly||0)*100)})
 $('safeCard').hidden=!s
 if(!s)return
 const over=s.left<0
 $('safeTitle').textContent=over?'Te pasaste este mes':'Te quedan para gastar en '+new Date(s.month+'-15T12:00').toLocaleDateString('es-CO',{month:'long'})
 $('safeLeft').textContent=fmt(Math.abs(s.left));$('safeLeft').classList.toggle('neg',over)
 $('safeDays').textContent=s.remaining+(s.remaining===1?' día':' días')
 $('safePerDay').textContent=over?'Para cumplir tu meta de ahorro, frena los gastos variables o ajusta la meta.':'Unos '+fmt(s.perDay)+' por día hasta fin de mes.'
 $('safePerDay').className=over?'neg':''
 $('safeBar').style.width=Math.round(s.used*100)+'%';$('safeBar').className=over||s.used>0.9?'hot':''
 const rows=$('safeRows');rows.replaceChildren()
 const line=(label,n,sub,cls='')=>{const r=el('div','','row item'),t=el('span',label);if(sub)t.append(el('small',sub));r.append(t,el('b',n,'money '+cls));rows.append(r)}
 line('Ingreso del mes',fmt(s.income),s.received>s.typical?'Ya entró':'Promedio de tus últimos meses','pos')
 line('Meta de ahorro','−'+fmt(s.saving))
 if(s.pending)line('Pagos fijos por llegar','−'+fmt(s.pending),s.bills.slice(0,3).map(b=>b.label+' (día '+b.day+')').join(', ')+(s.bills.length>3?'…':''))
 line('Ya gastaste','−'+fmt(s.spent))
}
const monthName=m=>new Date(m+'-15T12:00').toLocaleDateString('es-CO',{month:'short'}).replace('.','')
// Evolución de los últimos 6 meses, calculada sola a partir de los extractos.
function evolution(month){
 const all=trend(view),i=all.findIndex(t=>t.month===month),list=all.slice(Math.max(0,i-5),i+1)
 $('trendCard').hidden=list.length<2
 if(list.length<2)return
 const cur=list.at(-1),prev=list.at(-2)
 $('worth').textContent=cur.balance==null?'—':fmt(cur.balance)
 const delta=cur.balance!=null&&prev.balance!=null?cur.balance-prev.balance:null
 $('trendDelta').hidden=delta==null
 if(delta!=null)$('trendDelta').textContent=(delta>=0?'+':'')+fmt(delta)+' vs '+monthName(prev.month)
 const spends=list.map(t=>t.spend)
 $('trendAvg').textContent='Promedio '+fmt(Math.round(spends.reduce((a,b)=>a+b,0)/spends.length))+'/mes'
 const W=320,H=130,base=110,slot=W/list.length,max=Math.max(1,...list.flatMap(t=>[t.income,t.spend]))
 const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','Entradas y gasto por mes')
 const add=(parent,tag,attrs)=>{const n=document.createElementNS(svgNS,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);parent.append(n);return n}
 list.forEach((t,j)=>{
  const g=add(svg,'g',{class:'t-grp'+(t.month===month?' sel':'')}),x=j*slot+slot/2,bw=Math.min(16,slot/3.2)
  add(g,'rect',{class:'t-in',x:x-bw-1,y:base-t.income/max*(base-8),width:bw,height:Math.max(1,t.income/max*(base-8)),rx:3})
  add(g,'rect',{class:'t-out',x:x+1,y:base-t.spend/max*(base-8),width:bw,height:Math.max(1,t.spend/max*(base-8)),rx:3})
  add(g,'text',{class:'t-lbl',x,y:H-4,'text-anchor':'middle'}).textContent=monthName(t.month)
  add(g,'title',{}).textContent=monthName(t.month)+': entró '+fmt(t.income)+', gastaste '+fmt(t.spend)
  add(g,'rect',{x:j*slot,y:0,width:slot,height:H,fill:'transparent'})
  g.onclick=()=>{$('period').value=t.month;render(t.month)}
 })
 $('trend').replaceChildren(svg)
}
function donut(total){
 const entries=Object.entries(cats).sort((a,b)=>b[1]-a[1]),svg=document.createElementNS(svgNS,'svg')
 svg.setAttribute('viewBox','0 0 180 180');svg.setAttribute('role','img');svg.setAttribute('aria-label','Gastos por categoría')
 let acc=0;const R=72,C=2*Math.PI*R
 for(const [k,v] of entries){
  const c=document.createElementNS(svgNS,'circle'),len=C*v/total
  for(const [a,b] of [['cx',90],['cy',90],['r',R],['fill','none'],['stroke',COLORS[k]],['stroke-width',20],['stroke-dasharray',Math.max(0,len-2)+' '+C],['stroke-dashoffset',-acc],['transform','rotate(-90 90 90)']])c.setAttribute(a,b)
  acc+=len;svg.append(c)
 }
 const t=(y,cls,s)=>{const x=document.createElementNS(svgNS,'text');x.setAttribute('x',90);x.setAttribute('y',y);x.setAttribute('text-anchor','middle');x.setAttribute('class',cls);x.textContent=s;svg.append(x)}
 t(94,'donut-total',fmt(total).replace(/\s/g,''));t(112,'donut-sub','gastado')
 $('donut').replaceChildren(entries.length?svg:el('p','Sin gastos este mes','empty-note'))
}
function render(month=$('period').value){
syncNu(demo?null:data.filter(x=>x.bank==="Nu"&&x.boxes).sort((a,b)=>b.month.localeCompare(a.month))[0])
view=combine(data,demo?[]:cards,demo?[]:pay)
const months=[...new Set(view.filter(x=>x.bank!==CARD).map(x=>x.month))].sort().reverse()
$('period').replaceChildren(...months.map(m=>new Option(new Date(m+'-15T12:00').toLocaleDateString('es-CO',{month:'short',year:'numeric'}).replace('.','').replace(/^./,c=>c.toUpperCase()),m)))
if(months.includes(month))$('period').value=month
$('period').hidden=$('dashboard').hidden=!data.length;$('empty').hidden=!!data.length
$('manage').replaceChildren()
data.forEach((x,i)=>{if(x.fromFolder)return
let b=el('button','Quitar '+x.bank+' '+x.month+' · '+(x.bank==='Manual'?x.rows[0].label:x.rows.length+' movimientos'))
b.onclick=()=>{if(demo){clearDemo();render()}else if(confirm('¿Quitar este registro del navegador?')){data.splice(i,1);save()}}
$('manage').append(b)
})
$('savingsEmpty').hidden=!!data.length
if(!data.length)return
month=$('period').value
const rowsOf=m=>view.filter(x=>x.month===m).flatMap(x=>x.rows).sort((a,b)=>b.date.localeCompare(a.date))
const sets=data.filter(x=>x.month===month),rows=rowsOf(month),prev=months[months.indexOf(month)+1],prevRows=prev?rowsOf(prev):[]
$('sources').textContent=[...new Set(view.filter(x=>x.month===month).map(x=>x.bank==='Tarjeta BBVA'?'Tarjeta':x.bank))].join(' · ')
showBoxes(sets.find(x=>x.bank==='Nu'),fmt,el,demo)
personal({month,sets,data,cards,el,fmt,demo})
$("savingsEmpty").hidden=!$("boxes").hidden||!$("personal").hidden
let inc=0,out=0,days=new Date(+month.slice(0,4),+month.slice(5),0).getDate(),values=Array(days+1).fill(0)
cats={};let spendOut=0
for(const r of rows){
 if(r.internal||r.cardpay||r.covered)continue
 values[r.date.startsWith(month)?+r.date.slice(-2):0]+=r.amount
 if(r.amount>0)inc+=r.amount;else out-=r.amount
 if(isSpend(r)){const c=category(r.label);cats[c]=(cats[c]||0)-r.amount;spendOut-=r.amount}
}
prevOut=prevRows.filter(isSpend).reduce((a,r)=>a-r.amount,0)
// Movimientos agrupados por día, como en Wallet
const q=$('filter').value.toLowerCase().trim()
const shown=rows.filter(r=>(kind==='all'||(kind==='card'?r.card||r.cardpay:(kind==='in')===(r.amount>0)))&&(!q||r.label.toLowerCase().includes(q)||category(r.label).toLowerCase().includes(q)))
const list=$('list');list.replaceChildren()
let day=''
for(const r of shown){
 if(r.date!==day){day=r.date;list.append(el('div',new Date(day+'T12:00').toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'short'}),'day'))}
 const possible=r.bank==='Manual'&&rows.some(a=>a.bank!=='Manual'&&a.date===r.date&&a.amount===r.amount)
 const c=r.amount>0?'Entrada':category(r.label),line=el('div','','item'),who=el('div','','who'),av=el('span',initials(r.label),'avatar'),txt=el('span',r.label)
 av.style.background=r.amount>0?'var(--pos)':COLORS[c]||COLORS.Otros
 const sub=el('small',c+' · '+r.bank+(r.via?' · '+r.via:''));if(possible)sub.append(' · ',el('span','Posible duplicado','dup'))
 if(r.internal)sub.append(' · ',el('span','Entre tus cuentas','tag'))
 if(r.cardpay)sub.append(' · ',el('span','Pago de tarjeta: no suma','tag'))
 if(r.covered)sub.append(' · ',el('span','Ya está en el extracto','tag'))
 txt.append(sub);who.append(av,txt)
 line.append(who,el('b',(r.amount>0?'+':'')+fmt(r.amount),'money '+(r.amount>0?'pos':'')));list.append(line)
}
if(!shown.length)list.append(el('p','Sin movimientos con este filtro','empty-note'))
$('count').textContent=shown.length+' movimientos'
$('net').textContent=fmt(inc-out);$('plus').textContent=fmt(inc);$('minus').textContent=fmt(out)
$('last').textContent=days
for(let i=1;i<=days;i++)values[i]+=values[i-1]
let min=Math.min(0,...values),max=Math.max(0,...values),y=v=>140-128*(v-min)/(max-min||1)
let path=values.map((v,i)=>(i?'L':'M')+(i*500/days).toFixed(1)+' '+y(v).toFixed(1)).join(' ')
$('plot').innerHTML='<svg viewBox="0 0 500 150" preserveAspectRatio="none" role="img" aria-label="Flujo acumulado del mes"><defs><linearGradient id="fade" x2="0" y2="1"><stop class="c-stop" stop-opacity=".35"/><stop offset="1" class="c-stop" stop-opacity="0"/></linearGradient></defs><path class="c-zero" d="M0 '+y(0).toFixed(1)+'H500" vector-effect="non-scaling-stroke"/><path fill="url(#fade)" d="'+path+'L500 150H0Z"/><path class="c-line" d="'+path+'" vector-effect="non-scaling-stroke"/></svg>'
rings({month,inc,out,spendOut})
evolution(month)
safe()
donut(spendOut)
const catList=$('cats');catList.replaceChildren()
for(const [k,v] of Object.entries(cats).sort((a,b)=>b[1]-a[1])){
 const box=el('div','','cat'),row=el('div','','row'),name=el('span',''),dot=el('i','','dot'),limit=budgets[k]
 dot.style.background=COLORS[k];name.append(dot,k);row.append(name,el('small',fmt(v),'money'))
 const bar=el('div','','bar'),fill=el('i','');fill.style.width=Math.min(100,v/(limit||spendOut)*100)+'%';fill.style.background=limit&&v>limit?'var(--neg)':COLORS[k];bar.append(fill)
 box.append(row,bar)
 if(limit)box.append(el('div',v>limit?'Te pasaste por '+fmt(v-limit):'Quedan '+fmt(limit-v)+' de '+fmt(limit),'meta'+(v>limit?' over':'')))
 else box.append(el('div',Math.round(v/spendOut*100)+'% de tus gastos','meta'))
 catList.append(box)
}
const moved=rows.filter(r=>r.amount<0&&!isSpend(r)&&!r.internal&&!r.cardpay).reduce((a,r)=>a-r.amount,0)
if(moved){const box=el('div','','cat'),row=el('div','','row'),name=el('span',''),dot=el('i','','dot');dot.style.background=COLORS.Transferencias;name.append(dot,'Transferencias a terceros');row.append(name,el('small',fmt(moved),'money'));box.append(row,el('div','No cuenta como gasto','meta'));catList.append(box)}
const ins=$('insights');ins.replaceChildren()
for(const f of findings({month,rows,prevRows,fmt})){
 const card=el('div','','insight '+(f.tone||'')),ico=el('span','','ico');ico.innerHTML='<svg viewBox="0 0 24 24">'+icons[f.icon]+'</svg>'
 card.append(ico,el('strong',f.title),el('b',f.value,'money'),el('span',f.detail));ins.append(card)
}
const rec=$('recurring');rec.replaceChildren()
const found=recurring(view)
for(const r of found){const line=el('div','','item'),who=el('div','','who'),av=el('span',initials(r.label),'avatar'),t=el('span',r.label);av.style.background=COLORS[category(r.label)]||COLORS.Otros;t.append(el('small','Cerca del día '+r.day+' · '+r.months+' meses'));who.append(av,t);line.append(who,el('b',fmt(Math.round(r.avg))+'/mes','money'));rec.append(line)}
if(!found.length)rec.append(el('p','Aún no hay pagos que se repitan cada mes.','empty-note'))
// Sugerencias rápidas al registrar un gasto
const top=[...new Set(data.flatMap(x=>x.rows).filter(isSpend).map(r=>r.label.trim()).filter(s=>s.length<28))].slice(0,8)
$('quickCats').replaceChildren(...top.map(s=>{const b=el('button',s);b.type='button';b.onclick=()=>{$('shop').value=s;$('cost').focus()};return b}))
}
$('period').onchange=$('filter').oninput=()=>render()
for(const b of document.querySelectorAll('[data-kind]'))b.onclick=()=>{kind=b.dataset.kind;for(const o of document.querySelectorAll('[data-kind]'))o.setAttribute('aria-pressed',o===b);render()}
$('export').onclick=()=>{
 const m=$('period').value,rows=view.filter(x=>x.month===m).flatMap(x=>x.rows).sort((a,b)=>a.date.localeCompare(b.date))
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));a.download='bruma-'+m+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
$('editBudgets').onclick=()=>{
 const f=$('budgetFields');f.replaceChildren()
 for(const k of Object.keys(COLORS).filter(k=>!['Transferencias','Tarjetas'].includes(k))){
  const l=el('label',k,'field'),i=el('input','');i.type='number';i.min=0;i.step=1000;i.inputMode='numeric';i.placeholder='Sin límite';i.name=k;if(budgets[k])i.value=budgets[k]/100;l.append(i);f.append(l)
 }
 $('budgets').showModal()
}
$('budgetCancel').onclick=()=>$('budgets').close()
$('budgetForm').onsubmit=e=>{e.preventDefault();budgets={};for(const [k,v] of new FormData(e.target))if(Number(v)>0&&Number(v)<1e12)budgets[k]=Math.round(Number(v)*100);localStorage.brumaBudgets=JSON.stringify(budgets);$('budgets').close();render()}
const demoRows=(m,f)=>[['Nómina',5200000],['Rappi',-68000],['D1',-142000],['Uber',-23000],['Netflix',-38900],['Spotify',-17900],['Enel',-96000],['Tostao',-14500],['Transferencia a Nequi',-500000],['Pago de tarjeta',-850000],['Éxito',-210000],['Didi',-18000],['Cruz Verde',-46000],['Rendimiento total de tu cuenta',61000],['Restaurante',-120000]].map(([label,v],i)=>({date:m+'-'+String(1+i*2).padStart(2,'0'),label,amount:Math.round(v*f)*100}))
$('demo').onclick=()=>{
demo=true;$('status').textContent='Datos de ejemplo · Toca aquí para salir'
data=['2026-11','2026-10','2026-09','2026-08'].map((m,i)=>({month:m,bank:'Ejemplo',rows:demoRows(m,[1,1.08,0.94,1.12][i]),finish:[912000000,868000000,795000000,760000000][i]}));render('2026-11')}
$('status').onclick=()=>{if(demo){clearDemo();render()}}
$('add').onclick=()=>{$('date').value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);$('modal').showModal()}
$('cancel').onclick=()=>$('modal').close()
for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d)d.close()})
$('entry').onsubmit=e=>{e.preventDefault();clearDemo();let date=$('date').value,month=date.slice(0,7);data.push({id:crypto.randomUUID(),bank:'Manual',month,rows:[{date,label:$('shop').value.trim(),amount:-Math.round(100*Number($('cost').value))}]});save();render(month);$('modal').close();e.target.reset()}
// Barra superior translúcida al desplazar y modo privado
new IntersectionObserver(([e])=>$('bar').classList.toggle('solid',!e.isIntersecting),{rootMargin:'-60px 0px 0px 0px'}).observe(document.querySelector('.title'))
const setPrivate=on=>{document.body.classList.toggle('private',on);$('privacy').setAttribute('aria-pressed',on);localStorage.brumaPrivate=on?'1':''}
setPrivate(localStorage.brumaPrivate==='1')
$('privacy').onclick=()=>setPrivate(!document.body.classList.contains('private'))
// Tesseract pesa varios MB: solo se carga cuando un PDF escaneado lo necesita.
let ocr
function ocrLibrary(){
return ocr??=new Promise((ok,fail)=>{const s=document.createElement('script');s.src='lib/tesseract.min.js';s.onload=ok;s.onerror=()=>{ocr=null;fail(Error('No se pudo cargar el lector de imágenes'))};document.head.append(s)})
}
async function pdf(bytes,width=1900){
const lib=await import('./lib/pdf.mjs')
lib.GlobalWorkerOptions.workerSrc=new URL('./lib/pdf.worker.mjs',location.href).href
const task=lib.getDocument({data:bytes.slice(),isEvalSupported:false})
let w,pages=[]
try{
let d=await task.promise
for(let n=1;n<=d.numPages;n++){
let p=await d.getPage(n),s=(await p.getTextContent()).items.map(i=>i.str).join(' ').replace(/\s+/g,' ')
if(!s.trim()){
$('status').textContent='Leyendo imagen '+n+' de '+d.numPages+'…'
await ocrLibrary()
let base=new URL('./lib/',location.href).href
w??=await Tesseract.createWorker('spa',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1)})
let viewport=p.getViewport({scale:width/p.getViewport({scale:1}).width}),c=document.createElement('canvas')
c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height)
await p.render({canvasContext:c.getContext('2d'),viewport}).promise
s=(await w.recognize(c)).data.text;c.width=c.height=0
}pages.push(s)}
try{return parse(pages)}catch(e){if(!w||width===2200)throw e;await w.terminate();w=null;return pdf(bytes,width===1900?1650:2200)}
}finally{await w?.terminate();await task.destroy()}
}
$('files').onchange=async e=>{
clearDemo();let log=[],input=e.target;input.disabled=true
for(let file of input.files)try{
$('status').textContent='Leyendo '+file.name+'…'
let pack
if(file.size>60000000){log.push(file.name+' · Archivo demasiado grande');continue}
if(/\.json$/i.test(file.name)){pack=JSON.parse(await file.text());if(!validPack(pack))throw Error('Archivo de Bruma no válido')}
else{
let bytes=new Uint8Array(await file.arrayBuffer()),id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
if(data.some(x=>x.id===id)){log.push('Este PDF ya está guardado.');continue}
pack={data:[{id,...await pdf(bytes)}]}}
if(pack.cards)saveCards(pack.cards)
for(let x of pack.data){
if(!validStatement(x))throw Error('Datos sin validar')
const old=data.find(a=>a.id===x.id)
if(old&&x.boxes&&!old.boxes){old.boxes=x.boxes;save();log.push(x.month+' · Cajitas actualizadas');continue}
if(data.some(a=>a.id===x.id||a.bank===x.bank&&a.month===x.month)){log.push(x.bank+' '+x.month+' ya existe.');continue}
data.push(x);try{save()}catch(err){data.pop();throw err}
log.push(x.bank+' · '+x.month+' · '+x.rows.length+' movimientos verificados')
}
log.push(...notes(pack))
}catch(err){log.push(file.name+' · '+err.message)}
input.value='';input.disabled=false;$('status').textContent=log.join('\n');render('')}
render()
function shortcut(){if(location.hash.startsWith('#gasto?')){
let q=new URLSearchParams(location.hash.slice(7));history.replaceState(null,'',location.pathname)
$('add').click();$('shop').value=(q.get('comercio')||'').slice(0,100)
const v=amountFrom(q.get('valor'));$('cost').value=v?v/100:''
}


}
shortcut();window.addEventListener('hashchange',shortcut)
// Device copy: what only lives in this browser (manual records, budgets, plan, confirmed cajitas),
// to move it to another address or phone. Keys, Face ID and panel data are never included.
const DEVICE=k=>k==='bruma'||k==='brumaBudgets'||k==='brumaPlan'||k==='brumaPrivate'||/^cajitas-20\d\d-\d\d$/.test(k)
$('deviceExport').onclick=()=>{
 const items={}
 for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(DEVICE(k))items[k]=localStorage.getItem(k)}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({bruma:'device',v:1,items})],{type:'application/json'}));a.download='bruma-dispositivo.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('deviceImport').onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f||f.size>8e6)return
 try{
  const j=JSON.parse(await f.text())
  if(j?.bruma!=='device'||!j.items||typeof j.items!=='object')throw Error()
  // Never mix the example data into what gets saved.
  if(demo){demo=false;$('status').textContent='';data=stored('bruma',Array.isArray,[]).filter(validLocal)}
  let n=0
  for(const [k,v] of Object.entries(j.items)){
   if(!DEVICE(k)||typeof v!=='string')continue
   if(k==='brumaPrivate'){if(v==='1'||v===''){localStorage.brumaPrivate=v;n++}continue}
   let val;try{val=JSON.parse(v)}catch{continue}
   if(k==='bruma'){
    if(!Array.isArray(val))continue
    const have=new Set(data.map(x=>JSON.stringify(x)))
    for(const x of val.filter(validLocal))if(!have.has(JSON.stringify(x))){data.push(x);n++}
    continue
   }
   if(!val||typeof val!=='object'||Array.isArray(val))continue
   localStorage.setItem(k,v);n++
  }
  save();$('status').textContent='Copia importada · '+n+' elementos. Vuelve a abrir Bruma para ver todo.'
 }catch{$('status').textContent='Ese archivo no es una copia de Bruma.'}
}
function saveCards(list){
 if(!validCards(list))throw Error('Tarjeta inválida')
 localStorage.brumaCards=JSON.stringify(list);cards=list
}
window.addEventListener('bruma-saved',()=>render())
// Hosted version (Cloudflare Pages): the panel is public but encrypted with AES-256-GCM.
// La clave llega una sola vez por el enlace de vinculación (#k=…, el fragmento nunca viaja al servidor)
// y queda solo en este dispositivo.
const hosted=await fetch('panel.bin',{method:'HEAD',cache:'no-store'}).then(r=>r.ok,()=>false)
if(hosted){
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})
 const b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
 const toB64=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
 const keyOk=s=>{try{return /^[A-Za-z0-9_\-+/]{43}=?$/.test(s)&&b64(s).length===32}catch{return false}}
 // La clave vive en memoria. Con Face ID activo no se guarda en el navegador: la entrega la llave de acceso
 // (passkey) del llavero de iCloud, que también funciona en la app guardada en la pantalla de inicio.
 const face=()=>localStorage.brumaFace==='1'
 let memKey=!face()&&keyOk(localStorage.brumaKey||'')?localStorage.brumaKey:null,hiddenAt=0
 const canFace=!!window.PublicKeyCredential&&!!navigator.credentials
 const setKey=k=>{memKey=k;if(!face())localStorage.brumaKey=k}
 const takeLink=()=>{
  const link=new URLSearchParams(location.hash.slice(1)).get('k')
  if(!link)return false
  history.replaceState(null,'',location.pathname+location.search)
  if(keyOk(link)){setKey(link);$('status').textContent='Dispositivo vinculado.';return true}
  $('status').textContent='El enlace de vinculación no es válido.';return false
 }
 takeLink()
 window.addEventListener('hashchange',()=>{if(takeLink()){showLock();refreshSite()}})
 let busy=false,stamp=''
 const locked=()=>!memKey
 const showLock=()=>{
  $('unlock').hidden=!locked()
  $('unlockTitle').textContent=face()?'Bruma está bloqueada':'Desbloquea Bruma'
  $('faceUnlock').hidden=!canFace
  $('forget').hidden=locked();$('faceOff').hidden=!face()||locked()
  $('faceSetup').hidden=locked()||face()||!canFace||sessionStorage.brumaFaceLater==='1'
 }
 $('unlockForm').onsubmit=e=>{e.preventDefault();const v=$('unlockKey').value.trim().replace(/^.*#k=/,'');if(!keyOk(v)){$('unlockError').textContent='Esa clave no es válida.';return}$('unlockError').textContent='';setKey(v);$('unlockKey').value='';showLock();refreshSite()}
 $('faceUnlock').onclick=async()=>{
  $('unlockError').textContent=''
  try{
   const cred=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,userVerification:'required',timeout:60000}})
   const handle=cred?.response?.userHandle
   if(!handle||handle.byteLength!==32)throw Error('sin clave')
   localStorage.brumaFace='1';localStorage.removeItem('brumaKey');memKey=toB64(handle);showLock();refreshSite()
  }catch(e){$('unlockError').textContent=e.name==='NotAllowedError'?'Se canceló Face ID o no hay una llave de Bruma en este iPhone. Actívala primero desde Safari.':'No se pudo usar Face ID en este dispositivo.'}
 }
 $('faceEnable').onclick=async()=>{
  if(!memKey)return
  try{
   await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{id:location.hostname,name:'Bruma'},
    user:{id:b64(memKey),name:'Bruma · finanzas',displayName:'Bruma'},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{residentKey:'required',requireResidentKey:true,userVerification:'required'},timeout:60000,attestation:'none'}})
   localStorage.brumaFace='1';localStorage.removeItem('brumaKey')
   $('status').textContent='Face ID activado. Abre Bruma desde la pantalla de inicio y toca Desbloquear con Face ID.'
   showLock()
  }catch(e){$('status').textContent=e.name==='NotAllowedError'?'Se canceló la activación de Face ID.':'Este dispositivo no permitió crear la llave de acceso.'}
 }
 $('faceLater').onclick=()=>{sessionStorage.brumaFaceLater='1';showLock()}
 $('faceOff').onclick=()=>{if(confirm('¿Desactivar Face ID? La clave quedará guardada en este navegador.')){localStorage.brumaFace='';localStorage.brumaKey=memKey;showLock()}}
 $('forget').onclick=()=>{if(confirm('¿Olvidar la clave y borrar los datos de este dispositivo? La llave de Face ID se borra desde Ajustes → Contraseñas.')){localStorage.clear();location.reload()}}
 // Con Face ID, Bruma se vuelve a bloquear si pasas más de 3 minutos fuera de la app.
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();else if(face()&&hiddenAt&&Date.now()-hiddenAt>180000){memKey=null;showLock()}})
 showLock()
 async function refreshSite(){
 if(busy||demo||document.hidden||locked())return
 busy=true
 try{
 const res=await fetch('panel.bin',{cache:'no-store'})
 if(res.status===404){$('status').textContent='Esperando la primera actualización desde tu correo.';return}
 if(!res.ok)throw Error('red')
 const buf=new Uint8Array(await res.arrayBuffer())
 if(buf.length<29||buf.length>8e6)throw Error('formato')
 const key=await crypto.subtle.importKey('raw',b64(memKey),'AES-GCM',false,['decrypt'])
 let pack
 try{pack=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},key,buf.slice(12))))}
 catch{$('status').textContent='La clave de este dispositivo no abre el panel. Vuelve a vincularlo.';memKey=null;localStorage.removeItem('brumaKey');localStorage.brumaFace='';showLock();return}
 if(!validPack(pack)||typeof pack.updated!=='string')throw Error('formato')
 if(pack.updated===stamp)return
 saveCards(pack.cards)
 if(pack.pay){pay=pack.pay;try{localStorage.brumaPay=JSON.stringify(pay)}catch{}}
 if(pack.market)setMarket(pack.market)
 if(pack.plan)usePlan(pack.plan)
 const known=new Set(data.map(x=>x.id)),fresh=!data.length?[]:pack.data.filter(x=>!known.has(x.id))
 const keys=new Set(pack.data.map(x=>x.bank+x.month))
 data=data.filter(x=>!keys.has(x.bank+x.month)).concat(pack.data)
 const month=$('period').value
 save();render(stamp?month:'');stamp=pack.updated
 $('status').textContent='GitHub · '+new Date(stamp).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'})+(notes(pack).length?' · '+notes(pack).length+' por revisar':'')+(fresh.length?' · Nuevo: '+fresh.map(x=>x.bank+' '+monthName(x.month)).join(', '):'')
 }catch{$('status').textContent=navigator.onLine?'No se pudo leer el panel. Se muestra la última copia.':'Sin conexión. Se muestra la última copia guardada.';stamp=''}
 finally{busy=false}
 }
 refreshSite();setInterval(refreshSite,300000)
 window.addEventListener('online',refreshSite)
 document.addEventListener('visibilitychange',refreshSite)
}

$('toSim').onclick=()=>document.querySelector('[data-tab=sim]').click()
