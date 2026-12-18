const CACHE='volleyball-pinball-v41';
const CORE=['./','./index.html','./manifest.webmanifest','./icon.png','./assets/characters/lera/idle.png','./assets/characters/lera/run.png','./assets/characters/lera/receive-wide.png','./assets/characters/lera/jump-block.png','./assets/characters/nika/idle.png','./assets/characters/nika/run.png','./assets/characters/nika/receive-wide.png','./assets/characters/nika/jump-block.png','./arena-bg.png','./volleyball.png','./lera-portrait.png','./nika-portrait.png','./assets/pinball/bumper-attack.png','./assets/pinball/bumper-save.png','./assets/pinball/bumper-combo.png','./assets/pinball/flipper.png','./assets/pinball/target.png','./assets/pinball/shooter-rail.png','./assets/pinball/net-hd.png','./assets/pinball/orbit-ramp-hd.png','./assets/pinball/slingshot-hd.png','./assets/pinball/inlane-rails-hd.png','./assets/pinball/plunger-hd.png','./assets/pinball/drain-apron-hd.png','./assets/pinball/cabinet-side-rails-hd.png','./assets/pinball/playfield-markings-hd.png','./assets/pinball/target-bank-hd.png','./assets/pinball/athlete-plinth-hd.png','./assets/pinball/backglass-hud-hd.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)));
  self.skipWaiting();
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('volleyball-pinball-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  // Always ask the network for the app shell first so a deployment cannot
  // leave users on an old HTML file that points at removed hashed bundles.
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('./index.html',copy));}
      return response;
    }).catch(()=>caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
    if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}
    return response;
  })));
});