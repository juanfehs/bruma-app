// Validación compartida entre el navegador, el PC y el sitio privado.
// Todo dato que llegue de un archivo, de la red o del almacenamiento pasa por aquí antes de usarse.
const MONTH=/^20\d\d-(0[1-9]|1[012])$/, DAY=/^20\d\d-\d\d-\d\d$/, ID=/^[a-f0-9]{64}$/
const text=(s,max=200)=>typeof s==='string'&&s.length<=max
const cents=n=>Number.isSafeInteger(n)&&Math.abs(n)<1e15
export function validStatement(x){
 if(!x||typeof x!=='object'||!['Nu','BBVA'].includes(x.bank)||!MONTH.test(x.month)||!ID.test(x.id))return false
 if(!cents(x.start)||!cents(x.finish)||!Array.isArray(x.rows)||!x.rows.length||x.rows.length>5000)return false
 // BBVA corta el extracto a fin de mes y puede incluir el último día del mes anterior.
 const from=Date.parse(x.month+'-01')-10*864e5,to=from+52*864e5
 if(!x.rows.every(r=>r&&text(r.label,300)&&cents(r.amount)&&DAY.test(r.date)&&Date.parse(r.date)>=from&&Date.parse(r.date)<to))return false
 if(x.start+x.rows.reduce((a,r)=>a+r.amount,0)!==x.finish)return false
 if(x.boxes!=null&&!(Number.isSafeInteger(x.boxes.total)&&x.boxes.total>=0&&x.boxes.total<=x.finish&&(x.boxes.earned==null||Number.isSafeInteger(x.boxes.earned))))return false
 return true
}
export function validCards(list){
 return Array.isArray(list)&&list.length<=20000&&list.every(c=>c&&DAY.test(c.date)&&text(c.label)&&cents(c.amount))
}
export function validPay(list){
 return Array.isArray(list)&&list.length<=3000&&list.every(p=>p&&/^[a-f0-9]{32}$/.test(p.id)&&DAY.test(p.date)&&text(p.label,100)&&p.label&&cents(p.amount)&&p.amount<0&&text(p.card??'',40))
}
// Resumen del agente de mercado: solo números y textos acotados; los enlaces deben ser https.
const num=n=>typeof n==='number'&&Number.isFinite(n)
export function validMarket(m){
 if(!m||typeof m!=='object'||!DAY.test(m.day)||!num(m.startValue)||typeof m.updated!=='string'||!DAY.test(m.start)||!num(m.fx)||!Array.isArray(m.dates)||m.dates.length>800||!m.dates.every(d=>DAY.test(d)))return false
 if(!Array.isArray(m.assets)||m.assets.length>30||!m.assets.every(a=>a&&text(a.t,20)&&text(a.name,80)&&num(a.price)&&a.signal&&num(a.signal.score)))return false
 if(!Array.isArray(m.portfolios)||m.portfolios.length>6||!m.portfolios.every(p=>p&&text(p.id,30)&&text(p.name,40)&&text(p.desc,300)&&Array.isArray(p.base)&&p.base.length<=800&&p.base.every(num)&&Array.isArray(p.agent)&&p.agent.length<=800&&p.agent.every(x=>Array.isArray(x)&&DAY.test(x[0])&&num(x[1]))&&DAY.test(p.since)&&p.agent.length>0&&p.targets&&typeof p.targets==='object'&&p.weights&&typeof p.weights==='object'&&p.want&&typeof p.want==='object'))return false
 if(!Array.isArray(m.decisions)||m.decisions.length>240||!m.decisions.every(d=>d&&DAY.test(d.d)&&text(d.p,30)&&text(d.note,300)&&Array.isArray(d.trades)&&d.trades.every(t=>t&&text(t.t,20)&&['compra','vende'].includes(t.side)&&num(t.amount)&&text(t.reason,200))))return false
 if(!Array.isArray(m.news)||m.news.length>60||!m.news.every(n=>n&&text(n.title,240)&&text(n.source??'',80)&&text(n.theme,20)&&(n.link===''||text(n.link,700)&&/^https:\/\//.test(n.link))&&[-1,0,1].includes(n.tone)))return false
 return Array.isArray(m.reading)&&m.reading.length<=6&&m.reading.every(s=>text(s,400))
}
// Savings goal in whole pesos (not cents): {monthly, goal}. Comes only from the encrypted panel.
export const validPlan=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>k==='monthly'||k==='goal')&&['monthly','goal'].every(k=>x[k]==null||Number.isSafeInteger(x[k])&&x[k]>=0&&x[k]<1e12)
export function validPack(p){
 return !!p&&typeof p==='object'&&Array.isArray(p.data)&&p.data.length<=600&&p.data.every(validStatement)&&validCards(p.cards??[])&&(p.pay==null||validPay(p.pay))&&(p.market==null||validMarket(p.market))&&(p.plan==null||validPlan(p.plan))&&(p.errors==null||Array.isArray(p.errors)&&p.errors.length<=500&&p.errors.every(e=>typeof e==='string'))
}
// Mensajes externos: siempre texto plano y acotado.
export const notes=p=>(p?.errors||[]).slice(0,50).map(e=>String(e).slice(0,240))
