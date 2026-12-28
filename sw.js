const VERSION="20.0.4",CACHE="pianocasa-v"+VERSION;
const ASSETS=["./","./index.html","./style.css","./app.js","./config.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./offline.html","./offline.js","./offline-store.js","./boot.js","./savings.js","./savings-core.js","./shopping-core.js","./spesa.html","./spesa-v20.0.4.html","./spesa-style.css","./spesa-core.js","./spesa-estimate.js","./spesa-store.js","./spesa-flyers.js","./spesa-cloud.js","./spesa-ui.js","./spesa-siri.html","./spesa-siri-bridge.js","./spesa-entry.js"];
// Cache the exact URLs referenced by this release as well as the legacy URLs.
const versioned=["spesa-style.css","spesa-core.js","spesa-estimate.js","spesa-flyers.js","spesa-ui.js"].map(p=>"./"+p+"?v="+VERSION);
const assetPaths=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).pathname));
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll([...ASSETS,...versioned].map(path=>new Request(new URL(path,self.registration.scope),{cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  // Keep the preceding release until the complete new cache is installed.
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith("pianocasa-")&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const u=new URL(e.request.url),local=u.origin===self.location.origin&&assetPaths.has(u.pathname);
  const library=u.hostname==="www.gstatic.com"&&u.pathname.startsWith("/firebasejs/10.14.1/");
  // Never cache Firebase or third-party price API responses or user data.
  if(!local&&!library)return;
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(e.request.mode==="navigate"){
      // Network first for HTML: a published update must not be hidden by
      // an indefinite cached old page. Keep the app available offline.
      const key=new URL(u.pathname,self.location.origin).href;
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500);
      try{
        const r=await fetch(e.request,{cache:"no-store",signal:controller.signal});
        if(r.ok){try{await cache.put(key,r.clone())}catch{}return r;}
        const old=await cache.match(key);return old||r;
      }catch{
        const old=await cache.match(key);
        return old||await cache.match(new URL("./offline.html",self.registration.scope).href)||Response.error();
      }finally{clearTimeout(timer);}
    }
    const hit=await cache.match(e.request);if(hit)return hit;
    try{const r=await fetch(e.request);if(r.ok)try{await cache.put(e.request,r.clone())}catch{}return r;}catch{return Response.error();}
  })());
});
self.addEventListener("push",e=>{
  let d={};
  try{d=e.data.json()}catch{d={title:"PianoCasa",body:e.data?.text()||"Hai un promemoria"}}
  e.waitUntil(self.registration.showNotification(d.title||"PianoCasa",{
    body:d.body||"Tocca per aprire il menu completo.",
    icon:"./icon-192.png",
    badge:"./icon-192.png",
    data:{url:d.url||"./"}
  }));
});

self.addEventListener("notificationclick",e=>{
  e.notification.close();
  const target=new URL(e.notification.data?.url||"./",self.location.href);
  const date=target.searchParams.get('menu');
  e.waitUntil((async()=>{
    const wins=await clients.matchAll({type:"window",includeUncontrolled:true});
    const appClient=wins.find(c=>c.url.startsWith(self.registration.scope));
    if(appClient){
      await appClient.focus();
      appClient.postMessage({type:'OPEN_MENU',date,url:target.href});
      return;
    }
    return clients.openWindow(target.href);
  })());
});
