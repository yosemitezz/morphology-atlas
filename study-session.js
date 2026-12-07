// Keep offline downloads user-initiated. Large model packs are never fetched
// solely for caching while a learner is rotating or answering a question.
export function setupOffline(){
  const button=document.getElementById('saveOffline');
  if(!button)return;
  if(!('serviceWorker' in navigator)||!window.isSecureContext){
    document.getElementById('offlineStatus').textContent='此浏览器不支持保存网页供离线使用。电脑本机版可通过图谱启动器离线打开。';
    return;
  }
  button.hidden=false;
  button.onclick=async()=>{
    if(button.disabled)return;
    const status=document.getElementById('offlineStatus');
    button.disabled=true;
    status.textContent='准备保存…';
    let port,timeout;
    try{
      if(!document.getElementById('loadStatus')?.hidden&&!document.getElementById('modelStatus')?.hidden){
        status.textContent='请等标本显示后再保存。';return;
      }
      const worker=new URL('study-offline.js',location.href);
      const current=await navigator.serviceWorker.getRegistration();
      if(current?.active&&current.active.scriptURL!==worker.href)throw Error('Different scope');
      const registration=await navigator.serviceWorker.register(worker);
      const channel=new MessageChannel();
      port=channel.port1;
      await new Promise((resolve,reject)=>{
        function watchdog(){clearTimeout(timeout);timeout=setTimeout(reject,30000);}
        watchdog();
        port.onmessage=({data})=>{
          watchdog();
          if(data.failed)reject();
          else if(data.saved)resolve();
          else status.textContent='正在保存 '+data.done+' / '+data.total;
        };
        const paths=performance.getEntriesByType('resource').map(r=>new URL(r.name))
          .filter(url=>url.origin===location.origin&&(!url.search||
            (/\.bin(?:\.gz)?$/.test(url.pathname)&&/^\?v=[a-z0-9._-]{1,96}$/i.test(url.search))))
          .map(url=>url.pathname+url.search);
        paths.push(location.pathname,'/credits.html','/index.html','/shoulder-home.css','/shoulder-home.js',
          '/shoulder-brand.css','/liquid-atlas.css','/liquid-atlas.js','/liquid-engine.js','/liquid-physics.js',
          '/atlas-edition.css','/atlas-lang.js','/atlas-en.js',
          ...['upper-limb','knee','chest','head'].map(k=>'/assets/shoulder/home/plate-'+k+'.webp'));
        navigator.serviceWorker.ready.then(reg=>{
          if(reg.scope!==registration.scope||reg.active?.scriptURL!==worker.href){reject();return;}
          reg.active.postMessage({paths},[channel.port2]);
        }).catch(reject);
      });
      status.textContent='已在此浏览器保存本页和已加载的标本。离线时用原网址打开。';
    }catch{
      status.textContent='未能完整保存。请检查网络和浏览器存储空间后重试。';
    }finally{
      port?.close();clearTimeout(timeout);button.disabled=false;
    }
  };
}
const resumeKey = 'atlas:last-stop:2';
export function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
export function writeLocal(key, value) {
  try { localStorage.setItem(key,JSON.stringify(value));return true; }
  catch { return false; }
}

// Reload and history traversal belong to this tab. Only the explicit Continue
// link on the home page imports another visit's snapshot.
export function studySession(kind, capture) {
  const url=new URL(location.href);
  const explicit=url.searchParams.get('continue');
  let stored=explicit ? readLocal(resumeKey,null) : history.state?.atlasVisit;
  if(!explicit && performance.getEntriesByType('navigation')[0]?.type==='reload'){
    // The browser may have captured history.state before pagehide ran.
    try {
      const last=JSON.parse(sessionStorage.getItem('atlas:reload'));
      if(last?.href===location.href&&last.visit.kind===kind&&(!stored||stored.id===last.visit.id))stored=last.visit;
    }catch{}
  }
  const saved=stored?.kind===kind && stored.version===2 &&
    (!explicit || stored.id===explicit) ? stored.state : null;
  if(explicit){
    url.searchParams.delete('continue');
    history.replaceState(null,'',url);
  }
  let timer, ready=false;
  const id=(saved && stored.id) || crypto.randomUUID?.() || Date.now().toString(36);
  function flush(){
    clearTimeout(timer);
    if(!ready)return;
    const entry=capture();
    if(!entry)return;
    const visit={...entry,kind,id,version:2};
    writeLocal(resumeKey,visit);
    try{sessionStorage.setItem('atlas:reload',JSON.stringify({href:location.href,visit}));}catch{}
    try { history.replaceState({...history.state,atlasVisit:visit},''); } catch {}
  }
  function queue(){
    if(!ready)return;
    clearTimeout(timer);
    timer=setTimeout(flush,480);
  }
  for(const type of ['change','click','pointerup','wheel','keydown','scroll']){
    document.addEventListener(type,queue,{capture:true,passive:true});
  }
  addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  return {saved,queue,flush,start(){ready=true;flush();},suspend(){ready=false;clearTimeout(timer);}};
}

export function resumeLink(link){
  const show=()=>{
    const visit=readLocal(resumeKey,null);
    link.hidden=true;
    if(visit?.version!==2 || !['map','lesson','practice','atlas'].includes(visit.kind) ||
        typeof visit.label!=='string'||typeof visit.id!=='string')return;
    const destination=new URL(visit.kind==='atlas'?'atlas.html':'shoulder.html',location.href);
    if(visit.kind==='practice'||visit.kind==='map')destination.searchParams.set('view',visit.kind);
    destination.searchParams.set('continue',visit.id);
    link.href=destination.href;
    link.textContent='继续学习 · '+visit.label;
    link.hidden=false;
  };
  show();addEventListener('pageshow',show);
  addEventListener('storage',e=>{if(e.key===resumeKey)show();});
}

export function restoreScroll(container, top) {
  if(!container||!Number.isFinite(top))return;
  requestAnimationFrame(()=>{container.scrollTop=top;});
}

