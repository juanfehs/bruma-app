// Lets Bruma open offline. build-site.mjs replaces VERSION on every publish.
// El panel cifrado (panel.bin) nunca pasa por la caché: siempre se pide a la red.
const VERSION='bcccd653e71a',CACHE='bruma-'+VERSION
const SHELL=['./','index.html','styles.css','app.mjs','sim.mjs','insights.mjs','projection.mjs','validate.mjs','boxes.mjs','personal.mjs','parser.mjs','cross.mjs','invest.mjs','manifest.webmanifest','icon.png']
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))})
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('bruma-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))})
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||url.origin!==location.origin||url.pathname.endsWith('/panel.bin')||url.pathname.endsWith('.json'))return
 // Red primero para la app (así llegan las mejoras), caché si no hay conexión.
 e.respondWith(fetch(e.request).then(r=>{
  if(r.ok&&r.type==='basic'){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
  return r
 }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('index.html'):Response.error()))))
})
