// Cruce entre tus cuentas (Nu, BBVA) y la tarjeta de crédito BBVA.
// - Las compras con tarjeta cuentan como gasto en el mes de la compra.
// - Los pagos de la tarjeta desde una cuenta no se suman otra vez (cardpay).
// - Plata que pasa de una cuenta tuya a otra no es ingreso ni gasto (internal).
import {category} from './insights.mjs'
const DAY=864e5,own=b=>b==='Nu'||b==='BBVA'
export const CARD='Tarjeta BBVA'
export const PAY='Apple Pay'
// Valor escrito por iOS o por una persona ("$12.500,00", "COP 12,500.00", "12500") a centavos.
export function amountFrom(text){
 let s=String(text||'').replace(/[^\d.,]/g,'')
 if(!s)return null
 const last=Math.max(s.lastIndexOf('.'),s.lastIndexOf(','))
 const decimals=last>=0&&s.length-last-1<=2&&(s.includes('.')&&s.includes(',')||s.length-last-1===2||(s.match(/[.,]/g)||[]).length===1&&s.length-last-1!==3)
 const whole=(decimals?s.slice(0,last):s).replace(/[.,]/g,''),frac=decimals?s.slice(last+1).padEnd(2,'0'):'00'
 const cents=Number(whole||'0')*100+Number(frac)
 return Number.isSafeInteger(cents)&&cents>0&&cents<1e13?cents:null
}
export function combine(data,cards=[],pay=[]){
 const sets=data.map(x=>({...x,rows:x.rows.map(r=>({...r,bank:x.bank}))}))
 const byMonth=new Map()
 for(const c of cards){const m=c.date.slice(0,7);if(!byMonth.has(m))byMonth.set(m,[]);byMonth.get(m).push({...c,bank:CARD,card:true})}
 for(const [month,rows] of byMonth)sets.push({bank:CARD,month,rows,card:true})
 // Compras con Apple Pay: cuentan apenas pasan y se apagan solas cuando el extracto trae el mismo cargo.
 const stated=sets.flatMap(x=>x.rows)
 const payMonths=new Map()
 for(const p of pay){
  const t=Date.parse(p.date),r={date:p.date,label:p.label,amount:p.amount,bank:PAY,pay:true,via:p.card}
  r.covered=stated.some(o=>o.bank!=='Manual'&&Math.abs(o.amount-p.amount)<=100&&Math.abs(Date.parse(o.date)-t)<=3*DAY)
  const m=p.date.slice(0,7);if(!payMonths.has(m))payMonths.set(m,[]);payMonths.get(m).push(r)
 }
 for(const [month,rows] of payMonths)sets.push({bank:PAY,month,rows})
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
