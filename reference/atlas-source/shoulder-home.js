import {resumeLink} from './study-session.js';
resumeLink(document.getElementById('continueStudy'));
(() => {
  const dialog = document.getElementById('searchDialog');
  const field = document.getElementById('portalSearch');
  const picks={
    upper:[['三角肌','Deltoid'],['肩胛骨','Scapula'],['腋神经','Axillary nerve'],['肱动脉','Brachial artery']],
    lower:[['股骨','Femur'],['髌骨','Patella'],['胫骨','Tibia'],['坐骨神经','Sciatic nerve']],
    head:[['下颌骨','Mandible'],['颞骨','Temporal bone'],['额骨','Frontal bone'],['枕骨','Occipital bone']],
    trunk:[['胸骨','Sternum'],['肋骨','Rib'],['膈肌','Diaphragm'],['主动脉','Aorta']]
  };
  const choices=dialog.querySelector('.quick-picks>div');
  function fillPicks(){
    const id=document.querySelector('.body-tabs [aria-selected=true]')?.dataset.region;
    choices.replaceChildren(...(picks[id]||picks.upper).map(([zh,en])=>{
      const b=document.createElement('button');b.type='button';b.translate=false;
      b.textContent=document.documentElement.lang==='en'?en:zh;
      b.onclick=()=>{field.value=b.textContent;field.form.requestSubmit()};return b;
    }));
  }
  addEventListener('atlas:language',()=>{if(dialog.open)fillPicks()});
  const showSearch = () => {
    fillPicks();
    if (!dialog.open) dialog.showModal();
    field.focus();
  };
  document.getElementById('openSearch').addEventListener('click', showSearch);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dialog.open) {
      event.preventDefault();
      dialog.close();
    } else if (event.key === '/' && !dialog.open && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      showSearch();
    }
  }, true);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  document.getElementById('searchForm').addEventListener('submit', event => {
    field.value = field.value.trim();
    if (!field.value) {
      event.preventDefault();
      field.focus();
    }
  });

  const preview = document.getElementById('preview');
  const link = document.getElementById('previewLink');
  const caption = document.getElementById('caption');
  const nav = document.querySelector('.body-tabs');
  const tabs = [...nav.querySelectorAll('[data-region]')];
  const panes = [...document.querySelectorAll('.body-panes > section')];
  const deepLinks = {shoulder:'upper', thorax:'trunk', abdomen:'trunk', pelvis:'trunk'};
  nav.setAttribute('role','tablist');
  function showRegion(id, remember=false) {
    const active = panes.find(p => p.id === (deepLinks[id] || id)) || document.getElementById('upper');
    for (const tab of tabs) {
      const selected = tab.dataset.region === active.id;
      tab.setAttribute('role','tab');
      tab.setAttribute('aria-selected',String(selected));
      tab.setAttribute('aria-controls',tab.dataset.region);
      tab.tabIndex = selected ? 0 : -1;
    }
    for (const pane of panes) {
      pane.hidden = pane !== active;
      pane.setAttribute('role','tabpanel');
    }
    const image = 'assets/shoulder/home/plate-' + active.dataset.plate + '.webp';
    link.dataset.region=active.id;
    document.querySelector('.plate-number').textContent=String(panes.indexOf(active)+1).padStart(2,'0');
    if(preview.getAttribute('src')!==image) {
      const next=new Image();next.src=image;
      const show=()=>{
        if(link.dataset.region!==active.id)return;
        preview.src=image;
        if(matchMedia('(prefers-reduced-motion:no-preference)').matches){
          preview.animate([{opacity:.1,clipPath:'inset(0 0 0 17%)',transform:'translateX(12px)'},{opacity:1,clipPath:'inset(0)',transform:'translateX(0)'}],{duration:390,easing:'cubic-bezier(.18,.78,.22,1)'});
        }
      };
      next.decode().then(show,show);
    }
    preview.alt = active.dataset.caption;
    caption.textContent = active.dataset.caption;
    link.href = active.querySelector('a').href;
    link.setAttribute('aria-label','打开' + active.dataset.caption + '模型');
    if (remember) {
      history.replaceState(null,'','#' + active.id);
      if(matchMedia('(prefers-reduced-motion:no-preference)').matches){
        [...active.children].forEach((e,i)=>e.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:230,delay:i*21,fill:'backwards',easing:'ease-out'}));
      }
    }
  }
  tabs.forEach((tab,i) => {
    tab.onclick = e => { if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return; e.preventDefault(); showRegion(tab.dataset.region,true); };
    tab.onkeydown = e => {
      let next;
      if(e.key==='ArrowRight')next=(i+1)%tabs.length;
      else if(e.key==='ArrowLeft')next=(i+tabs.length-1)%tabs.length;
      else if(e.key==='Home')next=0;
      else if(e.key==='End')next=tabs.length-1;
      else return;
      e.preventDefault(); showRegion(tabs[next].dataset.region,true); tabs[next].focus();
    };
  });
  const fromURL = () => showRegion(location.hash.slice(1));
  fromURL();
  addEventListener('hashchange',fromURL);
})();
