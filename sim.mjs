import {project,needed,dailyRate,impliedRate} from './projection.mjs'
const $=id=>document.getElementById(id)
const money=n=>'$'+Math.round(n).toLocaleString('es-CO')
const cents=n=>'$'+n.toLocaleString('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2})
const when=s=>new Date(s+'T12:00').toLocaleDateString('es-CO',{month:'short',year:'numeric'})
const form=$('params')
const numbers=['initial','monthly','rate','goal','months','withdraw','when','inflation','endRate']
const checks=['first','tax','gmf']
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}}
let latest,baseline,result,values
function setValues(v){
 for(const k of numbers)if(v?.[k]!=null&&$(k))$(k).value=v[k]
 for(const k of checks)if(v?.[k]!=null)$(k).checked=!!v[k]
 update()
}
function current(){
 const v=Object.fromEntries(numbers.map(k=>[k,$(k).value===''?null:Number($(k).value)]))
 for(const k of checks)v[k]=$(k).checked
 v.inflation??=0;v.withdraw??=0;v.when??=1
 return v
}
function chart(r,v){
 const pts=r.points,max=Math.max(1,v.goal*1.02,...pts.map(p=>p.balance)),min=Math.min(0,...pts.map(p=>p.principal))
 const X=i=>8+344*i/v.months,Y=n=>135-123*(n-min)/(max-min)
 const path=k=>pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p[k]).toFixed(1)).join(' ')
 const line=path('balance'),goal=Y(v.goal)
 $('curve').innerHTML='<svg viewBox="0 0 360 148" role="img" aria-label="Saldo proyectado, aportes netos y meta"><defs><linearGradient id="fadeSim" x2="0" y2="1"><stop class="c-stop" stop-opacity=".35"/><stop offset="1" class="c-stop" stop-opacity="0"/></linearGradient></defs>'
  +'<path class="c-grid" d="M8 45H352M8 90H352M8 135H352"/>'
  +(goal>=10?'<path class="c-goal" d="M8 '+goal.toFixed(1)+'H352"/><text class="c-goal-t" x="12" y="'+(goal-4).toFixed(1)+'">Meta</text>':'')
  +'<path d="'+line+'L352 145H8Z" fill="url(#fadeSim)"/><path class="c-line" d="'+line+'"/>'
  +'<path class="c-real" d="'+path('real')+'"/><path class="c-alt" d="'+path('principal')+'"/>'
  +'<line id="scrubLine" class="c-scrub" y1="8" y2="140" visibility="hidden"/><circle id="scrubDot" class="c-dot" r="5" cx="352" cy="'+Y(r.balance).toFixed(1)+'"/></svg>'
 const svg=$('curve').firstChild
 const show=e=>{
  const box=svg.getBoundingClientRect(),x=(e.clientX-box.left)/box.width*360
  const i=Math.max(0,Math.min(v.months,Math.round((x-8)/344*v.months))),p=pts[i]
  svg.querySelector('#scrubLine').setAttribute('x1',X(i));svg.querySelector('#scrubLine').setAttribute('x2',X(i));svg.querySelector('#scrubLine').setAttribute('visibility','visible')
  svg.querySelector('#scrubDot').setAttribute('cx',X(i));svg.querySelector('#scrubDot').setAttribute('cy',Y(p.balance))
  $('scrub').textContent=(i?when(p.date):'Hoy')+' · Saldo '+money(p.balance)+' · Intereses '+money(p.interest)+(v.inflation?' · Hoy valdría '+money(p.real):'')
 }
 const hide=()=>{svg.querySelector('#scrubLine').setAttribute('visibility','hidden');svg.querySelector('#scrubDot').setAttribute('cx',352);svg.querySelector('#scrubDot').setAttribute('cy',Y(r.balance));$('scrub').textContent=''}
 svg.addEventListener('pointermove',show);svg.addEventListener('pointerdown',show);svg.addEventListener('pointerleave',hide)
}
function update(){
 const v=current()
 $('when').max=v.months
 if(v.when>v.months){$('when').value=v.months;v.when=v.months}
 $('when').disabled=!v.withdraw
 $('duration').textContent=v.months+(v.months===1?' mes':' meses')
 if(!form.checkValidity()){$('simerror').textContent='Revisa los campos marcados antes de continuar.';$('projection').hidden=true;return}
 let r;try{r=project(v)}catch(e){$('simerror').textContent=e.message;$('projection').hidden=true;return}
 $('projection').hidden=false;$('simerror').textContent=''
 result=r;values=v
 $('final').textContent=money(r.balance)
 $('gains').textContent='+'+money(r.interest)
 $('invested').textContent=money(r.principal)
 $('daily').textContent=cents(r.day)
 $('enddaily').textContent=money(r.endDay)
 $('gross').textContent=money(r.gross)
 $('withheld').textContent=r.withheld?'−'+money(r.withheld):'$0'
 $('realValue').textContent=money(r.real)
 $('endDate').textContent=when(r.end)
 const need=needed(v)
 $('target').textContent=r.hit===0?'Meta alcanzada desde hoy':r.hit?'Alcanzas tu meta en '+when(r.hitDate)+' · mes '+r.hit:'Faltan '+money(v.goal-r.balance)+' para tu meta'
 $('need').textContent=r.hit===0?'':need===0?'Sin aportes llegas a la meta con los intereses.':'Para llegar a la meta en '+v.months+' meses necesitas aportar '+money(need)+' al mes.'
 $('retire').textContent=v.withdraw?'Retiro al cierre del mes '+v.when+' · '+money(r.taken)+(r.taken<v.withdraw?' (saldo disponible)':'')+(r.fees?' · 4x1000 '+money(r.fees):''):''
 $('comp').textContent=baseline?('Frente al escenario guardado · '+(r.balance>=baseline.balance?'+':'−')+money(Math.abs(r.balance-baseline.balance))+' en saldo · '+(r.interest>=baseline.interest?'+':'−')+money(Math.abs(r.interest-baseline.interest))+' en intereses'):''
 chart(r,v)
 $('yearend').textContent=when(r.end)
 $('schedule').replaceChildren(...r.points.slice(1).map(p=>{
  const tr=document.createElement('tr')
  for(const s of [when(p.date),money(p.monthInterest),money(p.balance)]){const td=document.createElement('td');td.textContent=s;tr.append(td)}
  return tr
 }))
 for(const b of document.querySelectorAll('[data-term]'))b.setAttribute('aria-pressed',Number(b.dataset.term)===v.months)
 for(const b of document.querySelectorAll('[data-rate]'))b.setAttribute('aria-pressed',Number(b.dataset.rate)===v.rate)
 localStorage.brumaPlan=JSON.stringify(v)
 restartTicker()
}
// Contador en vivo: lo que el saldo actual gana segundo a segundo con abono diario.
let ticker,born
function restartTicker(){
 clearInterval(ticker)
 if(!result||!values)return
 const perSecond=values.initial*dailyRate(values.rate)/86400
 $('perHour').textContent=cents(perSecond*3600)+' por hora'
 born=performance.now()
 const paint=()=>{$('live').textContent=cents(perSecond*(performance.now()-born)/1000)}
 paint()
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&perSecond>0)ticker=setInterval(()=>{if(!document.hidden&&document.body.dataset.page==='sim')paint()},1000)
}
export function syncNu(nu){
 latest=nu
 $('useNu').hidden=!nu
 if(nu)$('useNu').textContent='Usar saldo de cajitas de '+nu.month+' · '+money(nu.boxes.total/100)
 const implied=nu?.boxes?impliedRate(nu.boxes.total,nu.boxes.earned??0,new Date(+nu.month.slice(0,4),+nu.month.slice(5),0).getDate()):null
 const chip=$('impliedRate')
 chip.hidden=!(implied>0&&implied<40)
 if(!chip.hidden){chip.dataset.rate=implied.toFixed(2);chip.textContent='Mi extracto ≈ '+implied.toFixed(2).replace('.',',')+'%'}
}
// Savings goal from the encrypted panel. Applied once per new value, so it can still be adjusted here.
export function usePlan(p){
 const key=JSON.stringify(p)
 if(localStorage.brumaPlanSynced===key)return
 localStorage.brumaPlanSynced=key
 for(const k of ['monthly','goal'])if(p?.[k]!=null&&$(k))$(k).value=p[k]
 update()
}
$('useNu').onclick=()=>{if(latest){$('initial').value=(latest.boxes.total/100).toFixed(2);update()}}
form.oninput=update;form.onsubmit=e=>e.preventDefault()
for(const b of document.querySelectorAll('[data-term]'))b.onclick=()=>{$('months').value=b.dataset.term;update()}
for(const b of document.querySelectorAll('[data-rate]'))b.onclick=()=>{$('rate').value=b.dataset.rate;update()}
$('compare').onclick=()=>{if(!form.reportValidity()||!result)return;baseline={balance:result.balance,interest:result.interest};$('compare').textContent='Actualizar referencia';$('comp').textContent='Referencia guardada · '+money(baseline.balance)+'. Cambia un valor para comparar.'}
$('resetSim').onclick=()=>{baseline=null;form.reset();$('compare').textContent='Comparar escenarios';update()}
setValues(read('brumaPlan'))
function page(name){
 document.body.dataset.page=name
 for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-current',b.dataset.tab===name?'page':'false')
 $('heading').textContent=$('barTitle').textContent=({home:'Tu panorama',savings:'Mis cajitas',sim:'Simulador',invest:'Invertir',moves:'Actividad'})[name]
 sessionStorage.brumaPage=name
 window.scrollTo(0,0)
}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>page(b.dataset.tab)
$('launch').onclick=()=>page('sim')
page(['home','savings','sim','invest','moves'].includes(sessionStorage.brumaPage)?sessionStorage.brumaPage:'home')
const mini=document.createElement('button')
mini.id='quickResult';mini.hidden=true;mini.onclick=()=>$('projection').scrollIntoView({block:'start',behavior:'smooth'})
document.body.append(mini)
const refreshMini=()=>{
 mini.hidden=document.body.dataset.page!=='sim'||$('projection').hidden||$('projection').getBoundingClientRect().bottom>15
 mini.textContent='Intereses '+$('gains').textContent+'   ·   Saldo '+$('final').textContent+' ↑'
}
window.addEventListener('scroll',refreshMini,{passive:true})
form.addEventListener('input',refreshMini)
new MutationObserver(refreshMini).observe($('final'),{childList:true})
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',refreshMini))
