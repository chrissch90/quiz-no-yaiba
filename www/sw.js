/* Quiz no Yaiba – Offline-Speicher. Bei jeder neuen Version VERSION erhöhen. */
const VERSION='1.0.0';
const CACHE='qny-'+VERSION;
const FILES=['./','index.html','style.css','app.js','questions.js','sound.js','manifest.webmanifest','assets/moon-temple.png','assets/audio/dojo-v2.mp3','assets/audio/battle-v2.mp3','assets/icons/icon-192.png','assets/icons/favicon-32.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('qny-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
/* Zuerst aus dem Netz (damit Updates sofort ankommen), ohne Netz aus dem Speicher. */
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r).then(res=>{if(res.ok&&!r.headers.has('range')){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));
});
