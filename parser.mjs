import {boxes} from './boxes.mjs'
const money=s=>Number(s?.replace(/\D/g,'')||NaN)
export function parse(pages){
const t=pages.join('\n').replace(/[−–]/g,'-'), rows=[]
let start,finish,bank,month
if(/SALDO CIERRE MES ANTERIOR/i.test(t)){
bank='BBVA'
start=money(t.match(/MES ANTERIOR\s+([\d,]+\.\d\d)/i)?.[1])
finish=money(t.match(/SALDO FINAL\s+([\d,]+\.\d\d)/i)?.[1])
let prev=start
for(let [,day,m,y,label,v,b] of t.matchAll(/(\d\d)-(\d\d)-(20\d\d)\s+\d\d-\d\d-\d{4}\s+(.+?)\s+([\d,]+\.\d\d)\s+([\d,]+\.\d\d)/g)){
let amount=money(b)-prev
if(Math.abs(amount)!==money(v))throw Error('Revisa la lectura del saldo BBVA')
prev=money(b);month=y+'-'+m
rows.push({date:month+'-'+day,label,amount})
}
}else{
bank='Nu'
let [,mon,y]=t.match(/\d{1,2}\s*-\s*\d{1,2}\s+([a-z]{3})\s+(20\d\d)/i)||[]
let m='ene feb mar abr may jun jul ago sep oct nov dic'.split(' ').indexOf(mon?.toLowerCase())+1
if(!m)throw Error('Formato sin reconocer')
month=y+'-'+String(m).padStart(2,'0')
start=money(t.match(/inicio del mes\s*\$\s*([\d.]+,\d\d)/i)?.[1])
finish=money(t.match(/final del mes\s*\$\s*([\d.]+,\d\d)/i)?.[1])
let day
for(let [,d,label,extra,sign,v] of pages.slice(1).join(' ').replace(/\s+/g,' ').replace(/−/g,'-').matchAll(/(?:(\d{1,2}) [a-z]{3} (.{1,150}?)|(Impuesto del 4x1000|Rendimiento total de tu cuenta))\s*([+-])\s*\$\s*([\d.]+,\d\d)/gi)){
day=d?.padStart(2,'0')||day
rows.push({date:month+'-'+day,label:label||extra,amount:(sign==='-'?-1:1)*money(v)})
}
}
if(!rows.length||start+rows.reduce((s,r)=>s+r.amount,0)!==finish)throw Error('El saldo no cuadra. Revisa el PDF.')
return {month,bank,start,finish,rows,boxes:bank==='Nu'?boxes(pages[0],finish):undefined}
}

