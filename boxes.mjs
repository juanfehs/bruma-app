export function boxes(t,finish){
 const section=t.split(/Dinero en tus cajitas/i)[1]?.split(/Resumen de tus movimientos|Tu dinero a final del mes/i)[0]
 if(!section)return
 const read=s=>s?Number(s.replace(/\D/g,'')):null
 const total=read(section.match(/\$\s*([\d.]+,\d\d)/)?.[1])
 const earned=read(section.match(/Rendimientos[^$]{0,80}\+\$\s*([\d.]+,\d\d)/i)?.[1])
 if(total==null||total>finish)return
 const cash=read(t.match(/Dinero en tu Cuenta Nu\s*\$\s*([\d.]+,\d\d)/i)?.[1])
 if(cash!=null&&total+cash!==finish)return
 return {total,earned}
}
export function showBoxes(nu,fmt,el,demo){
 const panel=document.getElementById('boxes')
 panel.replaceChildren();panel.hidden=!nu||demo
 if(panel.hidden)return
 const key='cajitas-'+nu.month, info=nu.boxes
 const monthly=(()=>{try{const v=JSON.parse(localStorage.getItem('brumaPlan')||'{}')?.monthly;return Number.isSafeInteger(v)&&v>0?v*100:0}catch{return 0}})()
 panel.append(el('h2','Cajitas Nu'),el('p',monthly?'Meta mensual de ahorro · '+fmt(monthly):'Define tu aporte mensual en Simular.'))
 if(!info){panel.append(el('p','Sin desglose disponible. Importa de nuevo el archivo actualizado.'));return}
 const row=(k,v)=>{let r=el('div',k,'row item');r.append(el('b',v,'money'));panel.append(r)}
 row('Total en cajitas',fmt(info.total))
 if(info.earned!=null)row('Rendimientos del mes',fmt(info.earned))
 let saved;try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{saved={}}
 if(saved.locked!=null&&saved.locked<=info.total){
 row('Ahorro protegido',fmt(saved.locked))
 row('Cajita flexible',fmt(info.total-saved.locked))
 }
 if(saved.paid!=null){
 row('Aporte confirmado',fmt(saved.paid))
 let bar=el('div','','bar'),fill=el('i','')
 if(monthly){
 fill.style.width=Math.min(100,saved.paid/monthly*100)+'%';fill.style.background='#a2e6cd';bar.append(fill)
 panel.append(bar,el('p',saved.paid>=monthly?'Meta cumplida':'Faltan '+fmt(monthly-saved.paid)))
 }
 }
 const details=el('details',''),form=el('form','')
 details.append(el('summary','Separar cajitas o confirmar el aporte'))
 form.append(el('p','Nu informa el total combinado. Ingresa solo lo que conozcas al cierre del mes. Mover dinero entre cajitas no es un gasto.'))
 for(const [k,label] of [['locked','Saldo del ahorro protegido'],['paid','Aporte del mes al ahorro protegido']]){
 const l=el('label',label+' (COP)'),i=el('input','')
 i.type='number';i.step='0.01';i.min=0;i.name=k;i.placeholder='Sin confirmar'
 if(k==='locked')i.max=info.total/100
 if(saved[k]!=null)i.value=saved[k]/100
 l.append(i);form.append(l)
 }
 const b=el('button','Guardar','primary');form.append(b)
 form.onsubmit=e=>{e.preventDefault();let o={}
 for(let [k,v] of new FormData(form))if(v!=='')o[k]=Math.round(Number(v)*100)
 localStorage.setItem(key,JSON.stringify(o));window.dispatchEvent(new Event('bruma-saved'))}
 details.append(form);panel.append(details)
}

