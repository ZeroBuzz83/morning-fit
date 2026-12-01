const CACHE='morning-fit-v3.0.0';
const ASSETS=['./','./index.html','./release-3.0.0.html','./style.css','./style.css?v=3.0.0','./app.js','./app.js?v=3.0.0','./config.js','./cloud.js','./cloud.js?v=2.3.0','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('morning-fit-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 const isAsset=ASSETS.some(path=>new URL(path,self.registration.scope).href===url.href);
 if(req.mode!=='navigate'&&!isAsset)return;
 event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   try {
     const fresh=await fetch(req,{cache:'no-cache'});
     if(fresh.ok&&isAsset)await cache.put(req,fresh.clone());
     return fresh;
   }catch{
     return (await cache.match(req))||(req.mode==='navigate'&&await cache.match('./index.html'))||Response.error();
   }
 })());
});
