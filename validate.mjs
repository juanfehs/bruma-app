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
export function validPack(p){
 return !!p&&typeof p==='object'&&Array.isArray(p.data)&&p.data.length<=600&&p.data.every(validStatement)&&validCards(p.cards??[])&&(p.errors==null||Array.isArray(p.errors)&&p.errors.length<=500&&p.errors.every(e=>typeof e==='string'))
}
// Mensajes externos: siempre texto plano y acotado.
export const notes=p=>(p?.errors||[]).slice(0,50).map(e=>String(e).slice(0,240))
