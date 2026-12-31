// Nouveau nom à chaque publication pour mettre à jour le lot hors ligne en une fois.
const prefix='trait-shell-'+self.registration.scope+'-';
const cacheName=prefix+'26';
const root=new URL(self.registration.scope);
const files=[
  'index.html','manifest.webmanifest','interface.js?v=26','install.js?v=26','app.js?v=26','style.css?v=26',
  'icons/trait-180.png','icons/trait-192.png','icons/trait-512.png',
  'lora-latin-wght-normal.woff2','inter-latin-wght-normal.woff2',
  'engine/pieces.ttf','engine/chess.js','fsrs/fsrs.js','carnet.bin',
  ...['review','practice','sync','brilliance','tactics','coach','progression','repertoire','history','insights','pawns','pawn-ui','journal','journal-ui'].map(name=>name+'.js?v=26'),
  ...['w','b'].flatMap(side=>[...'rnbqkp'].map(piece=>'pieces/'+side+piece+'.svg')),
  'engine/stockfish-17.1-lite-single-03e3232.js','engine/stockfish-17.1-lite-single-03e3232.wasm'
];
const assets=new Set(files.map(path=>new URL(path,root).href));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})));
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET') return;
  const url=new URL(request.url);
  if(url.origin!==root.origin) return;
  if(request.mode==='navigate' && [root.pathname,root.pathname+'index.html'].includes(url.pathname)) {
    event.respondWith((async()=>{
      try {
        const response=await fetch(request,{cache:'no-cache'});
        if(response.ok) return response;
      } catch { /* Carnet consultable sans réseau. */ }
      return (await caches.open(cacheName)).match(new URL('index.html',root));
    })());
  } else if(assets.has(url.href)) {
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName);
      return await cache.match(request) || fetch(request);
    })());
  }
});
