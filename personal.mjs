export function personal({month,sets,data,cards,el,fmt,demo}){
 const panel=document.getElementById('personal')
 panel.replaceChildren();panel.hidden=demo
 if(demo)return
 const row=(label,n)=>{const r=el('div',label,'row item');r.append(el('b',fmt(n),'money'));panel.append(r)}
 const sum=xs=>xs.reduce((n,r)=>n+r.amount,0)
 const nu=data.filter(x=>x.bank==='Nu'&&x.month.startsWith(month.slice(0,4))&&x.month<=month).sort((a,b)=>a.month.localeCompare(b.month))
 const missing=['Nu','BBVA'].filter(b=>!sets.some(x=>x.bank===b))
 panel.append(el('h2','Tu ahorro'))
 if(missing.length)panel.append(el('p','Falta la cuenta '+missing.join(' y ')+' este mes. El flujo es parcial.'))
 const goal=(()=>{try{return JSON.parse(localStorage.getItem('brumaPlan')||'{}')?.goal}catch{return null}})()
 if(Number.isSafeInteger(goal)&&goal>0)row('Meta anual',goal*100)
 let paid=0,confirmed=0
 for(const s of nu){const x=(()=>{try{return JSON.parse(localStorage.getItem('cajitas-'+s.month)||'{}')||{}}catch{return {}}})();if(x.paid!=null){paid+=x.paid;confirmed++}}
 if(confirmed)row('Aportes confirmados · '+confirmed+' meses',paid)
 else panel.append(el('p','Confirma los aportes en Cajitas Nu para medir el avance anual.'))
 const withYield=nu.filter(x=>x.boxes?.earned!=null)
 if(withYield.length)row('Rendimientos de cajitas · '+withYield.length+' meses',withYield.reduce((a,x)=>a+x.boxes.earned,0))
 const charges=cards.filter(c=>c.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date))
 if(!charges.length)return
 panel.append(el('h2','Tarjeta BBVA'),el('p','Compras por fecha. Ya suman en tu gasto del mes y los pagos de la tarjeta desde tus cuentas no se cuentan dos veces. El último corte puede cubrir solo parte del mes.'))
 row('Cargos detectados',-sum(charges))
 const ride=charges.filter(c=>/didi|uber|cabify/i.test(c.label))
 if(ride.length)row('Transporte · '+ride.length+' cargos',-sum(ride))
 const details=el('details','');details.append(el('summary','Ver '+charges.length+' cargos'))
 for(const c of charges){let r=el('div',c.date.slice(8)+' · '+c.label,'row item');r.append(el('b',fmt(-c.amount),'money'));details.append(r)}
 panel.append(details)
}
