// Motor de simulación de Cajitas Nu Colombia.
// Nu abona los rendimientos todos los días: el interés de hoy empieza a generar interés mañana.
// Por eso la simulación avanza día a día por el calendario real, no mes a mes.
export const UVT_2026=52374            // Resolución DIAN 000238 de 2025
export const RETENTION=0.07            // Retención sobre rendimientos financieros
export const RETENTION_UVT=0.055       // Umbral diario de interés antes de retener
export const GMF=0.004                 // 4x1000 sobre retiros de cuentas no exentas
const DAY=86400000
const utc=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)}
export const iso=t=>new Date(t).toISOString().slice(0,10)
export function addMonths(t,n){
 const d=new Date(t),y=d.getUTCFullYear(),m=d.getUTCMonth()+n,day=d.getUTCDate()
 const last=new Date(Date.UTC(y,m+1,0)).getUTCDate()
 return Date.UTC(y,m,Math.min(day,last))
}
// Tasa diaria equivalente a una efectiva anual con año de 365 días.
export const dailyRate=ea=>Math.expm1(Math.log1p(ea/100)/365)
// Tasa E.A. aproximada a partir de lo que Nu reportó en un mes del extracto.
export function impliedRate(total,earned,days=30){
 if(!(total>earned&&earned>0))return null
 return (Math.pow(1+earned/(total-earned),365/days)-1)*100
}
const today=()=>iso(Date.now()-new Date().getTimezoneOffset()*60000)
export function project({initial,monthly,rate,months,goal,withdraw=0,when=1,first=false,start=today(),tax=false,uvt=UVT_2026,inflation=0,endRate=null,gmf=false}){
 const nums=[initial,monthly,rate,months,goal,withdraw,when,uvt,inflation]
 if(!nums.every(n=>Number.isFinite(n)&&n>=0)||months<1||months>120||rate>100||inflation>100||!Number.isInteger(months)||!/^\d{4}-\d\d-\d\d$/.test(start))throw Error('Revisa los valores')
 if(endRate!=null&&!(Number.isFinite(endRate)&&endRate>=0&&endRate<=100))throw Error('Revisa la tasa final')
 const t0=utc(start),tEnd=addMonths(t0,months),total=Math.round((tEnd-t0)/DAY)
 const threshold=tax?RETENTION_UVT*uvt:Infinity
 const rateAt=day=>endRate==null?rate:rate+(endRate-rate)*day/Math.max(1,total-1)
 let balance=initial,principal=initial,gross=0,withheld=0,fees=0,taken=0,hit=balance>=goal?0:null,hitDate=hit===0?start:null,day=0
 const points=[{month:0,date:start,balance,principal,interest:0,gross:0,withheld:0,real:balance,monthInterest:0}]
 for(let m=1;m<=months;m++){
  const end=addMonths(t0,m)
  let monthInterest=0
  if(first){balance+=monthly;principal+=monthly}
  for(let t=addMonths(t0,m-1);t<end;t+=DAY,day++){
   const i=balance*dailyRate(rateAt(day))
   const r=i>threshold?i*RETENTION:0
   balance+=i-r;gross+=i;withheld+=r;monthInterest+=i-r
  }
  if(!first){balance+=monthly;principal+=monthly}
  if(m===when&&withdraw>0){
   const fee=gmf?GMF:0
   taken=Math.min(withdraw,balance/(1+fee))
   balance-=taken*(1+fee);fees+=taken*fee;principal-=Math.min(principal,taken)
  }
  if(hit===null&&balance>=goal){hit=m;hitDate=iso(end)}
  points.push({month:m,date:iso(end),balance,principal,interest:balance-principal,gross,withheld,monthInterest,real:balance/Math.pow(1+inflation/100,day/365)})
 }
 const last=points.at(-1)
 return {points,balance,principal,interest:balance-principal,gross,withheld,fees,hit,hitDate,taken,days:total,
  day:initial*dailyRate(rate),endDay:balance*dailyRate(endRate??rate),real:last.real,end:last.date}
}
// Aporte mensual mínimo para llegar a la meta en el plazo elegido (búsqueda binaria).
export function needed(v){
 const base={...v,monthly:0}
 if(project(base).balance>=v.goal)return 0
 let lo=0,hi=Math.max(v.goal,1)
 for(let k=0;k<60&&hi-lo>1;k++){const mid=(lo+hi)/2;project({...base,monthly:mid}).balance>=v.goal?hi=mid:lo=mid}
 return Math.ceil(hi/1000)*1000
}
