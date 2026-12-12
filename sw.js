'use strict';
const prefix='personal-plan-pwa:'+self.registration.scope+':';
const version=prefix+'1.0.0';
const assets=['./','./index.html','./style.css','./engine.js','./graphics.js','./app.js','./manifest.webmanifest','./exercises.json','./conditions.json','./foods.json','./meals.json','./icon-192.png','./icon-512.png','./maskable-512.png','./apple-180.png','./sw.js'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version);
 try{await cache.add(new Request(new URL('./pictures.json',self.registration.scope),{cache:'reload'}))}catch{}
 await cache.addAll(assets.map(url=>new Request(new URL(url,self.registration.scope),{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const versions=await caches.keys();
 await Promise.all(versions.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 event.respondWith((async()=>{
  const cache=await caches.open(version),file=await cache.match(req,{ignoreSearch:true});
  if(file)return file;
  if(req.mode==='navigate')return await cache.match('./index.html')||fetch(req);
  return fetch(req)
 })())
});
