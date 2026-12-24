// Vista Invertir: 3 portafolios simulados con dinero ficticio, el diario del agente y las noticias.
// Es para aprender cómo se mueve el mercado; no es una recomendación de inversión.
import {validMarket} from './validate.mjs'
const $=id=>document.getElementById(id),svgNS='http://www.w3.org/2000/svg'
const money=n=>Math.round(n).toLocaleString('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).replace(/\s/g,'')
const pct=(n,sign=true)=>n==null||!Number.isFinite(n)?'—':(sign&&n>0?'+':'')+(n*100).toFixed(1).replace('.',',')+'%'
const LABEL={eeuu:'EE. UU.',tech:'Tecnología',global:'Internacional',emergentes:'Emergentes',colombia:'Colombia',tasas:'Tasas y bonos',oro:'Oro',dolar:'Dólar'}
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e}
const day=d=>new Date(d+'T12:00').toLocaleDateString('es-CO',{day:'numeric',month:'short'})
let market=null,pick=sessionStorage.brumaPortfolio||'balanceado'
try{const m=JSON.parse(localStorage.getItem('brumaMarket')||'null');if(validMarket(m))market=m}catch{}

export function setMarket(m){
 if(m==null||!validMarket(m))return
 market=m;try{localStorage.brumaMarket=JSON.stringify(m)}catch{}
 draw()
}
function line(values,max,min,W,H,cls){
 const pts=values.map((v,i)=>v==null?null:[i/(values.length-1||1)*W,H-6-(v-min)/(max-min||1)*(H-12)])
 let d='',on=false
 for(const p of pts){if(!p){on=false;continue}d+=(on?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1);on=true}
 const path=document.createElementNS(svgNS,'path');path.setAttribute('d',d);path.setAttribute('class',cls);path.setAttribute('vector-effect','non-scaling-stroke');return path
}
function chart(p){
 const dates=market.dates,base=p.base.slice(-dates.length),agentBy=new Map(p.agent)
 const agent=dates.map(d=>agentBy.get(d)??null)
 const all=[...base,...agent.filter(v=>v!=null),market.startValue],max=Math.max(...all),min=Math.min(...all)
 const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 500 160');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('role','img')
 svg.setAttribute('aria-label','Valor del portafolio '+p.name+' en el último año')
 const zero=line(dates.map(()=>market.startValue),max,min,500,160,'c-zero');svg.append(zero,line(base,max,min,500,160,'c-line'),line(agent,max,min,500,160,'c-agent'))
 return svg
}
function draw(){
 $('investEmpty').hidden=!!market;$('investBody').hidden=!market
 if(!market)return
 if(!market.portfolios.some(p=>p.id===pick))pick=market.portfolios[0].id
 const pickers=market.portfolios.map(p=>{const b=el('button',p.name);b.type='button';b.setAttribute('aria-pressed',p.id===pick);b.onclick=()=>{pick=p.id;sessionStorage.brumaPortfolio=pick;draw()};return b})
 $('pfPick').replaceChildren(...pickers)
 const p=market.portfolios.find(x=>x.id===pick),value=p.base.at(-1),agentNow=p.agent.at(-1)[1]
 $('pfDesc').textContent=p.desc
 $('pfValue').textContent=money(value)
 const ret=value/market.startValue-1
 $('pfRet').textContent=pct(ret)+' en 12 meses con '+money(market.startValue)+' de prueba';$('pfRet').className=ret>=0?'pos':'neg'
 $('pfChart').replaceChildren(chart(p))
 const since=market.dates.indexOf(p.since),baseSince=since>=0?p.base.at(-1)/p.base[since]-1:null,agentSince=p.agent.at(-1)[1]/p.agent[0][1]-1
 $('pfAgent').textContent='Con el agente desde el '+day(p.since)+': '+money(agentNow)+' ('+pct(agentSince)+(baseSince!=null?' vs. '+pct(baseSince)+' sin tocar nada':'')+')'
 const s=p.stats,box=$('pfStats');box.replaceChildren()
 for(const [k,v,help] of [['Rentabilidad',pct(s?.ret),'Último año, en pesos'],['Volatilidad',pct(s?.vol,false),'Cuánto se mueve en un año típico'],['Peor caída',pct(s?.maxDD),'Desde un máximo hasta el fondo'],['Peor día',pct(s?.worst),'La mayor baja en un solo día']]){const d=el('div');d.append(el('small',k),el('b',v),el('span',help));box.append(d)}
 const hold=$('pfHold');hold.replaceChildren()
 const assets=new Map(market.assets.map(a=>[a.t,a]))
 for(const t of Object.keys(p.targets).sort((a,b)=>(p.weights[b]||0)-(p.weights[a]||0))){
  const a=assets.get(t),row=el('div','','cat'),top=el('div','','row'),name=el('span',a?.name||t)
  const sig=a?.signal,chip=el('small',sig?(sig.trend>0?'↑ En tendencia':sig.trend<0?'↓ Débil':'· Neutral'):'',sig?.trend>0?'pos':sig?.trend<0?'neg':'')
  top.append(name,chip)
  const bar=el('div','','bar'),fill=el('i');fill.style.width=Math.round((p.weights[t]||0)*100)+'%';fill.className='fill-invest';bar.append(fill)
  row.append(top,bar,el('div','Hoy '+pct(p.weights[t]||0,false)+' · base '+pct(p.targets[t],false)+' · el agente quiere '+pct(p.want[t]||0,false),'meta'))
  hold.append(row)
 }
 const dec=$('pfDecisions');dec.replaceChildren()
 for(const d of market.decisions.filter(x=>x.p===p.id).slice(0,8)){
  const item=el('div','','decision'),head=el('div','','row')
  head.append(el('b',day(d.d)),el('small',d.trades.length?d.trades.length+(d.trades.length===1?' operación':' operaciones'):'Sin cambios'))
  item.append(head,el('p',d.note))
  for(const t of d.trades){const r=el('div','','row trade');r.append(el('span',(t.side==='compra'?'Compra ':'Vende ')+(assets.get(t.t)?.name||t.t)),el('b',money(t.amount),'money '+(t.side==='compra'?'pos':'neg')));item.append(r,el('small',t.reason,'why'))}
  dec.append(item)
 }
 if(!dec.children.length)dec.append(el('p','El agente decide una vez por día de mercado.','empty-note'))
 $('mkReading').replaceChildren(...market.reading.map(r=>el('li',r)))
 const mood=$('mkMood');mood.replaceChildren()
 for(const [k,v] of Object.entries(market.mood||{})){const c=el('span',LABEL[k]+' '+(v>0.15?'▲':v<-0.15?'▼':'•'),'mood '+(v>0.15?'pos':v<-0.15?'neg':''));mood.append(c)}
 const news=$('mkNews');news.replaceChildren()
 for(const n of market.news.slice(0,14)){
  const a=el(n.link?'a':'div','','news');if(n.link){a.href=n.link;a.target='_blank';a.rel='noopener noreferrer'}
  a.append(el('i','','tone '+(n.tone>0?'pos':n.tone<0?'neg':'')),el('span',n.title),el('small',LABEL[n.theme]+(n.source?' · '+n.source:'')))
  news.append(a)
 }
 const list=$('mkAssets');list.replaceChildren()
 for(const a of market.assets){const r=el('div','','row item'),t=el('span',a.name);t.append(el('small',a.t+' · '+(a.usd?'US$':'$')+a.price.toLocaleString('es-CO',{maximumFractionDigits:2})));const v=el('span','','changes');v.append(el('b',pct(a.d1),a.d1>=0?'pos':'neg'),el('small','1 mes '+pct(a.m1)+' · 1 año '+pct(a.y1)));r.append(t,v);list.append(r)}
 $('mkUpdated').textContent='Precios al cierre del '+day(market.day)+' · dólar $'+Math.round(market.fx).toLocaleString('es-CO')+' · actualizado '+new Date(market.updated).toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'})
}
draw()
