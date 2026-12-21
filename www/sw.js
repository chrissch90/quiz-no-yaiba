/* Quiz no Yaiba – Offline-Speicher. Bei jeder neuen Version VERSION erhöhen. */
const VERSION='2.1.8';
const CACHE='qny-'+VERSION;
const FILES=['./','index.html','style.css','adventure.css','v3-bridge.css','online.css','moon-transition.css','app.js','online.js','online-config.js','moon-transition.js','questions.js','questions-castle.js','sound.js','manifest.webmanifest','assets/icon.jpg','assets/path.jpg','assets/night.jpg','assets/mist.jpg','assets/flame.jpg','assets/moon.jpg','assets/moon-temple.png','assets/intro/poster.jpg','assets/audio/moonlit-wisteria.mp3','assets/audio/trial-by-mind.mp3','assets/icons/icon-192.png','assets/icons/favicon-32.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('qny-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
/* Zuerst aus dem Netz (damit Updates sofort ankommen), ohne Netz aus dem Speicher. */
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  /* GitHub Pages lässt Dateien 10 Min. im Browser-Zwischenspeicher – darum immer beim Server nachfragen */
  const net=r.headers.has('range')?fetch(r):fetch(r.url,{cache:'no-cache',credentials:'same-origin'});
  e.respondWith(net.then(res=>{if(res.ok&&!r.headers.has('range')){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));
});
