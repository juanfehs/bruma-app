// Análisis del mes: categorías, presupuestos, hallazgos, pagos recurrentes y exportación.
const rules=[
 ['Impuestos y cargos',/impuesto|4x1000|cuota de manejo|comisi[oó]n|iva\b/i],
 ['Tarjetas',/pago (de )?tarjeta|pago tc|abono tarjeta/i],
 ['Suscripciones',/netflix|spotify|apple\.com|icloud|google|youtube|disney|hbo|max\b|prime video|amazon prime|chatgpt|openai|claude|anthropic|crunchyroll|deezer|xbox|playstation/i],
 ['Mercado',/d1\b|\bara\b|[eé]xito|olimpica|ol[ií]mpica|jumbo|carulla|metro\b|makro|pricesmart|mercado|supermercado|isimo|justo y bueno/i],
 ['Comidas',/rappi|ifood|domicilio|burger|restaurante|caf[eé]|pizza|crepes|frisby|kfc|mcdonald|starbucks|juan valdez|tostao|comida|bar\b|panader/i],
 ['Transporte',/uber|taxi|didi|cabify|indriver|transporte|transmilenio|tullave|metro de|terpel|primax|biomax|texaco|gasolina|peaje|parqueadero|parking/i],
 ['Salud',/farmacia|droguer|cruz verde|farmatodo|cl[ií]nica|m[eé]dic|eps\b|odont|laboratorio/i],
 ['Hogar y servicios',/enel|codensa|vanti|acueducto|epm|claro|movistar|tigo|wom|etb|arriendo|administraci[oó]n/i],
 ['Educación',/universidad|colegio|curso|platzi|coursera|udemy|libr/i],
 ['Transferencias',/env[ií]|transfer|nequi|daviplata|bre-?b|llave|pse\b/i],
 ['Compras',/compra|tienda|oxxo|amazon|mercadolibre|mercado libre|falabella|zara|h&m|adidas|nike|ktronix|alkosto|homecenter/i],
]
export const category=s=>(rules.find(([,r])=>r.test(s))||['Otros'])[0]
export const COLORS={'Comidas':'#ff9f0a','Mercado':'#30d158','Transporte':'#0a84ff','Suscripciones':'#bf5af2','Compras':'#ff375f','Transferencias':'#64d2ff','Tarjetas':'#5e5ce6','Impuestos y cargos':'#ffd60a','Salud':'#ff6482','Hogar y servicios':'#ac8e68','Educación':'#66d4cf','Otros':'#8e8e93'}
// Gastos reales: sin transferencias propias ni pagos de tarjeta, que no son consumo.
// Las compras con tarjeta de crédito siempre son consumo; los movimientos entre tus cuentas nunca.
export const isSpend=r=>r.amount<0&&!r.internal&&!r.cardpay&&!r.covered&&(r.card||!['Transferencias','Tarjetas'].includes(category(r.label)))
// Ingresos reales: sin rendimientos, sin plata que vuelve de un CDT y sin pasar de una cuenta tuya a otra.
export const isIncome=r=>r.amount>0&&!r.internal&&!/rendimiento|\bcdt\b/i.test(r.label)
const key=s=>s.toLowerCase().replace(/\d+/g,'').replace(/[^a-záéíóúñ ]/g,' ').replace(/\s+/g,' ').trim().slice(0,28)
export function recurring(data){
 const seen=new Map()
 for(const x of data)for(const r of x.rows){
  if(!isSpend(r)||(!r.card&&category(r.label)==='Transferencias'))continue
  const k=key(r.label);if(k.length<3)continue
  const g=seen.get(k)||{label:r.label,months:new Map(),days:[]}
  g.months.set(x.month,(g.months.get(x.month)||0)-r.amount);g.days.push(+r.date.slice(-2));seen.set(k,g)
 }
 const out=[]
 for(const g of seen.values()){
  const v=[...g.months.values()];if(v.length<2)continue
  const avg=v.reduce((a,b)=>a+b,0)/v.length
  if(v.every(n=>Math.abs(n-avg)<=avg*0.2))out.push({label:g.label,avg,months:v.length,last:[...g.months.keys()].sort().at(-1),day:g.days.sort((a,b)=>a-b)[g.days.length>>1]})
 }
 return out.sort((a,b)=>b.avg-a.avg).slice(0,8)
}
export function findings({month,rows,prevRows,fmt,today=new Date()}){
 const list=[],spend=rows.filter(isSpend),out=spend.reduce((a,r)=>a-r.amount,0)
 const days=new Date(+month.slice(0,4),+month.slice(5),0).getDate()
 const isNow=today.getFullYear()===+month.slice(0,4)&&today.getMonth()+1===+month.slice(5)
 const elapsed=isNow?today.getDate():days
 if(out>0){
  list.push({icon:'calendar',title:'Gasto diario promedio',value:fmt(Math.round(out/elapsed)),detail:isNow?'Si sigues así cierras el mes en '+fmt(Math.round(out/elapsed*days)):'Durante '+days+' días'})
  const quiet=elapsed-new Set(spend.map(r=>r.date)).size
  if(quiet>0)list.push({icon:'leaf',title:'Días sin gastar',value:String(quiet),detail:'de '+elapsed+' días del mes'})
  const by=new Map();for(const r of spend){const k=key(r.label)||r.label;const g=by.get(k)||{label:r.label,total:0,n:0};g.total-=r.amount;g.n++;by.set(k,g)}
  const top=[...by.values()].sort((a,b)=>b.total-a.total)[0]
  if(top)list.push({icon:'store',title:'Donde más gastaste',value:fmt(top.total),detail:top.label+' · '+top.n+(top.n===1?' compra':' compras')})
  const big=spend.reduce((a,r)=>r.amount<a.amount?r:a)
  list.push({icon:'bolt',title:'Mayor gasto',value:fmt(-big.amount),detail:big.label+' · día '+big.date.slice(-2)})
 }
 const prev=(prevRows||[]).filter(isSpend).reduce((a,r)=>a-r.amount,0)
 if(prev>0&&out>0){
  const d=(out-prev)/prev*100
  list.push({icon:d>0?'up':'down',title:'Frente al mes anterior',value:(d>0?'+':'')+d.toFixed(0)+'%',detail:d>0?'Gastaste '+fmt(out-prev)+' más':'Ahorraste '+fmt(prev-out)+' en gastos',tone:d>0?'bad':'good'})
 }
 const buys=rows.filter(r=>r.card)
 if(buys.length){
  const spent=buys.reduce((a,r)=>a-r.amount,0),paid=rows.filter(r=>r.cardpay).reduce((a,r)=>a-r.amount,0)
  list.push({icon:'card',title:'Tarjeta BBVA',value:fmt(spent),detail:buys.length+(buys.length===1?' compra':' compras')+(paid?' · pagaste '+fmt(paid)+' desde tus cuentas':'')})
 }
 const income=rows.filter(isIncome).reduce((a,r)=>a+r.amount,0)
 if(income>0){const rate=(income-out)/income*100;list.push({icon:'shield',title:'Tasa de ahorro',value:rate.toFixed(0)+'%',detail:'De lo que entró, sin movimientos entre tus cuentas',tone:rate>=20?'good':rate<0?'bad':''})}
 return list
}
// Evolución mensual automática a partir de los extractos: entradas, gasto real y saldo en cuentas.
// Si un banco no tiene extracto un mes, se arrastra su último saldo conocido.
export function trend(data){
 const months=[...new Set(data.map(x=>x.month))].sort(),last={}
 return months.map(month=>{
  const sets=data.filter(x=>x.month===month),rows=sets.flatMap(x=>x.rows)
  for(const x of sets)if(Number.isSafeInteger(x.finish))last[x.bank]=x.finish
  const balances=Object.values(last)
  return {month,
   income:rows.filter(isIncome).reduce((a,r)=>a+r.amount,0),
   spend:rows.filter(isSpend).reduce((a,r)=>a-r.amount,0),
   balance:balances.length?balances.reduce((a,b)=>a+b,0):null}
 })
}
// Cuánto queda para gastar este mes: ingreso típico (o lo que ya entró, si es más) menos la meta de ahorro,
// los pagos fijos que todavía no han llegado y lo que ya gastaste.
export function safeToSpend({sets,today=new Date(),saving=0}){
 const y=today.getFullYear(),m=today.getMonth()+1,month=y+'-'+String(m).padStart(2,'0')
 const past=trend(sets).filter(t=>t.month<month&&t.income>0).slice(-3)
 if(!past.length)return null
 const typical=Math.round(past.reduce((a,t)=>a+t.income,0)/past.length)
 const rows=sets.filter(x=>x.month===month).flatMap(x=>x.rows)
 const received=rows.filter(isIncome).reduce((a,r)=>a+r.amount,0)
 const spent=rows.filter(isSpend).reduce((a,r)=>a-r.amount,0)
 const paid=new Set(rows.filter(isSpend).map(r=>key(r.label)))
 const bills=recurring(sets).filter(r=>r.last<month&&!paid.has(key(r.label))).map(r=>({label:r.label,amount:Math.round(r.avg),day:r.day})).sort((a,b)=>a.day-b.day)
 const pending=bills.reduce((a,b)=>a+b.amount,0),income=Math.max(typical,received)
 const days=new Date(y,m,0).getDate(),remaining=days-today.getDate()+1
 const budget=income-saving-pending,left=budget-spent
 return {month,income,typical,received,saving,pending,bills,spent,left,days,remaining,perDay:left>0?Math.floor(left/remaining):0,used:budget>0?Math.min(1,spent/budget):1}
}
export function csv(rows){
 const q=s=>'"'+String(s).replace(/"/g,'""')+'"'
 // Evita que Excel interprete celdas como fórmulas.
 const safe=s=>/^[=+\-@\t\r]/.test(s)?"'"+s:s
 return '﻿Fecha;Descripción;Categoría;Cuenta;Valor COP\n'+rows.map(r=>[r.date,q(safe(r.label)),category(r.label),r.bank,(r.amount/100).toFixed(2).replace('.',',')].join(';')).join('\n')
}
