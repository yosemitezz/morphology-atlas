// Only resources explicitly saved from this atlas are eligible for offline use.
// Only model binaries may carry a revision. A fresh URL must never receive
// another revision's geometry, even if the anatomical identifiers match.
const library = 'morphology-atlas-study-v14';
const versioned = url => /\.bin(?:\.gz)?$/.test(url.pathname) && /^\?v=[a-z0-9._-]{1,96}$/i.test(url.search);
const allowed = url => url.origin === self.location.origin && (!url.search || versioned(url)) &&
  (url.pathname==='/knowledge.json' || /^\/(?:index|atlas|shoulder|credits)\.html$/.test(url.pathname) ||
   /^\/(?:[\w.-]+\.(?:js|css)|(?:assets|vendor|detail|in-situ|joints|library|ui|volume)\/[\w./-]+\.(?:css|js|json|bin|gz|webp|png|woff2|ttf))$/.test(url.pathname));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));

self.addEventListener('message',event=>{
  const reply=event.ports[0];
  const paths=event.data?.paths;
  if(!reply||!Array.isArray(paths)||paths.length>400)return;
  event.waitUntil(save(paths,reply).catch(()=>reply.postMessage({failed:true})));
});
async function save(paths,reply){
  const cache=await caches.open(library);
  const queue=[...new Set(paths)].map(path=>new URL(path,self.location.origin)).filter(allowed);
  const total=queue.length;
  let done=0;
  async function next(){
    while(queue.length){
      const url=queue.shift();
      const response=await fetch(url,{cache:'force-cache',redirect:'error'});
      if(response.status!==200 || /no-store/i.test(response.headers.get('Cache-Control')||''))throw Error('Unavailable');
      await cache.put(url.href,response);
      reply.postMessage({done:++done,total});
    }
  }
  await Promise.all([next(),next(),next()]);
  reply.postMessage({saved:total});
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('Range'))return;
  const url=new URL(request.url);
  if(request.mode==='navigate'){
    url.search='';
    if(url.pathname==='/')url.pathname='/index.html';
  }
  if(!allowed(url))return;
  event.respondWith((async()=>{
    const offline=()=>caches.match(url.href,{cacheName:library,ignoreVary:true});
    if(!self.navigator.onLine || (versioned(url)&&/^\?v=[a-f0-9]{64}$/i.test(url.search))){
      const saved=await offline();
      if(saved)return saved;
    }
    try{
      const response=await fetch(request);
      if(response.status<500)return response;
      return (await offline())||response;
    }catch{
      return (await offline())||new Response('该资料尚未保存。联网后再打开。',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
    }
  })());
});
