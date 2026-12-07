(() => {
  const dialog = document.getElementById('searchDialog');
  const field = document.getElementById('portalSearch');
  const showSearch = () => {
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
    const image = 'assets/shoulder/home/' + active.dataset.plate + '.webp';
    if (preview.getAttribute('src') !== image) preview.src = image;
    preview.alt = active.dataset.caption;
    caption.textContent = active.dataset.caption;
    link.href = active.querySelector('a').href;
    link.setAttribute('aria-label','打开' + active.dataset.caption + '模型');
    if (remember) history.replaceState(null,'','#' + active.id);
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
