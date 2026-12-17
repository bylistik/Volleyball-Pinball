const CACHE='volleyball-pinball-v27';
const CORE=['./','./index.html','./manifest.webmanifest','./icon.svg','./assets/characters/lera/idle.png','./assets/characters/lera/run.png','./assets/characters/lera/receive-wide.png','./assets/characters/lera/jump-block.png','./assets/characters/nika/idle.png','./assets/characters/nika/run.png','./assets/characters/nika/receive-wide.png','./assets/characters/nika/jump-block.png','./arena-bg.svg','./volleyball.svg','./lera-portrait.svg','./nika-portrait.svg','./assets/pinball/bumper-attack.svg','./assets/pinball/bumper-save.svg','./assets/pinball/bumper-combo.svg','./assets/pinball/flipper.svg','./assets/pinball/target.svg','./assets/pinball/shooter-rail.svg','./assets/pinball/net-hd.svg','./assets/pinball/orbit-ramp-hd.svg','./assets/pinball/slingshot-hd.svg','./assets/pinball/inlane-rails-hd.svg','./assets/pinball/plunger-hd.svg','./assets/pinball/drain-apron-hd.svg','./assets/pinball/cabinet-side-rails-hd.svg','./assets/pinball/playfield-markings-hd.svg','./assets/pinball/target-bank-hd.svg','./assets/pinball/athlete-plinth-hd.svg','./assets/pinball/backglass-hud-hd.svg'];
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