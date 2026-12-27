/* Offline-Betrieb: erst das Netz, damit neue Fassungen sofort ankommen; ohne Netz die zuletzt geladene Fassung */
const NAME='deckfinder-__FASSUNG__', DATEIEN=__DATEIEN__;
addEventListener('install',e=>{ e.waitUntil(caches.open(NAME).then(c=>c.addAll(DATEIEN)).then(()=>skipWaiting())); });
addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('deckfinder-')&&x!==NAME).map(x=>caches.delete(x)))).then(()=>clients.claim())); });
addEventListener('fetch',e=>{ const r=e.request; if(r.method!=='GET'||new URL(r.url).origin!==location.origin) return;
  e.respondWith(fetch(r).then(a=>{ if(a.ok&&a.type==='basic'){ const k=a.clone(); e.waitUntil(caches.open(NAME).then(c=>c.put(r,k))); } return a; }).catch(()=>caches.match(r,{ignoreSearch:true}).then(a=>a||(r.mode==='navigate'?caches.match('./'):Response.error())))); });
