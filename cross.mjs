// Cruce entre tus cuentas (Nu, BBVA) y la tarjeta de crédito BBVA.
// - Las compras con tarjeta cuentan como gasto en el mes de la compra.
// - Los pagos de la tarjeta desde una cuenta no se suman otra vez (cardpay).
// - Plata que pasa de una cuenta tuya a otra no es ingreso ni gasto (internal).
import {category} from './insights.mjs'
const DAY=864e5,own=b=>b==='Nu'||b==='BBVA'
export const CARD='Tarjeta BBVA'
export function combine(data,cards=[]){
 const sets=data.map(x=>({...x,rows:x.rows.map(r=>({...r,bank:x.bank}))}))
 const byMonth=new Map()
 for(const c of cards){const m=c.date.slice(0,7);if(!byMonth.has(m))byMonth.set(m,[]);byMonth.get(m).push({...c,bank:CARD,card:true})}
 for(const [month,rows] of byMonth)sets.push({bank:CARD,month,rows,card:true})
 const acct=sets.filter(x=>own(x.bank)).flatMap(x=>x.rows)
 if(cards.length)for(const r of acct)if(r.amount<0&&category(r.label)==='Tarjetas')r.cardpay=true
 // Mismo valor, signo contrario, bancos distintos y máximo 3 días de diferencia.
 const ins=acct.filter(r=>r.amount>0),outs=acct.filter(r=>r.amount<0&&!r.cardpay)
 for(const a of ins){
  const t=Date.parse(a.date),b=outs.find(o=>!o.internal&&o.bank!==a.bank&&o.amount===-a.amount&&Math.abs(Date.parse(o.date)-t)<=3*DAY)
  if(b)a.internal=b.internal=true
 }
 return sets
}
// Resumen de la tarjeta en un mes: compras, pagos hechos desde tus cuentas y la diferencia.
export function cardMonth(rows){
 const buys=rows.filter(r=>r.card),spent=buys.reduce((a,r)=>a-r.amount,0)
 const paid=rows.filter(r=>r.cardpay).reduce((a,r)=>a-r.amount,0)
 return {count:buys.length,spent,paid,gap:spent-paid}
}
