// OrbitControls receives the original events. Keep tiny displacements out of
// its move handler until we know the user intends to turn the specimen.
export function bindSpecimen(canvas, { tap, dragStart, dragEnd, press, cancel, bypass = () => false }) {
  const contacts = new Map();
  let phase = 'idle';
  let dragging = false;
  function crosses(e, contact) {
    const outside = point => Math.hypot(point.clientX - contact.x, point.clientY - contact.y) > contact.radius;
    return outside(e) || e.getCoalescedEvents?.().some(outside);
  }
  function startDrag() {
    phase = contacts.size > 1 ? 'multi' : 'drag';
    if (dragging) return;
    dragging = true;
    cancel?.();
    dragStart?.();
  }
  canvas.addEventListener('pointerdown', e => {
    if (bypass() || contacts.has(e.pointerId)) return;
    contacts.set(e.pointerId, {
      x: e.clientX, y: e.clientY, radius: e.pointerType === 'touch' ? 9 : e.pointerType === 'pen' ? 5 : 4,
      type: e.pointerType
    });
    if (!canvas.hasPointerCapture(e.pointerId) && e.isTrusted) canvas.setPointerCapture(e.pointerId);
    press?.();
    if (contacts.size === 1 && e.button === 0 && e.isPrimary) phase = 'pending';
    else startDrag();
  });
  canvas.addEventListener('pointermove', e => {
    const contact = contacts.get(e.pointerId);
    if (!contact || phase !== 'pending') return;
    if (crosses(e, contact)) startDrag();
    else e.stopImmediatePropagation();
  }, true);
  function end(e) {
    const contact = contacts.get(e.pointerId);
    if (!contact) return;
    const picked = phase === 'pending' && e.type === 'pointerup' && e.button === 0 && !crosses(e, contact);
    contacts.delete(e.pointerId);
    if (!picked) cancel?.();
    if (contacts.size) {
      // A pinch can turn into a one-finger rotation, never into a new tap.
      phase = 'drag';
      return;
    }
    phase = 'idle';
    if (dragging) dragEnd?.();
    dragging = false;
    if (picked) tap(e);
  }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', e => {
    if (!contacts.has(e.pointerId)) return;
    // A different surface took capture. End the matching OrbitControls gesture too.
    canvas.dispatchEvent(new PointerEvent('pointercancel', e));
  });
  function abort() {
    for (const [pointerId, contact] of contacts) {
      canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId, pointerType: contact.type }));
    }
  }
  window.addEventListener('blur', abort);
  return () => window.removeEventListener('blur', abort);
}

// Analytic critical damping. Momentum lives on the camera, not on a particular
// destination, so consecutive view requests share the instantaneous velocity.
export function spring(value, target, velocity, seconds) {
  const omega = 24;
  const delta = value - target;
  const slope = velocity + omega * delta;
  const decay = Math.exp(-omega * seconds);
  return [target + (delta + slope * seconds) * decay, (velocity - omega * slope * seconds) * decay];
}

export function tapFeedback() {
  if (typeof navigator.vibrate !== 'function') return;
  try {
    if (localStorage.getItem('atlas-haptics') === 'on') navigator.vibrate(9);
  } catch { /* Optional device and storage capabilities. */ }
}

// The view orbits the existing point of interest. No animation loop is active
// while paused, and direct inspection always takes priority.
export function orbitButtons(parent,camera,controls,invalidate,beforeTurn=()=>true){
  if(!parent)return {dispose(){},tick(){}};
  const box=document.createElement('div');
  box.className='orbit-pad';box.role='group';box.ariaLabel='旋转控制';
  const ac=new AbortController(),signal=ac.signal;
  const watch=(node,type,fn)=>node.addEventListener(type,fn,{capture:true,passive:true,signal});
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let playing=false,last=0,pending=0;
  const offset=camera.position.clone();
  function button(id,label,path){
    const btn=document.createElement('button');btn.type='button';btn.className='orbit-'+id;
    btn.title=label;btn.ariaLabel=label;
    btn.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true">'+path+'</svg>';
    box.append(btn);
    return btn;
  }
  const arrow='<path d="M3.4 11.6c0-3.2 3.9-5.4 8.6-5.4s8.6 2.3 8.6 5.5-3.9 5.6-8.6 5.6c-2.6 0-5-.7-6.7-1.8M6 6.5l-2.8 5.2L8.7 10"/>';
  const left=button('left','向左转动 15°',arrow);
  const play=button('play','环绕观察','<path d="M6 5.7a9 9 0 1 1-2.7 8.6M5.7 1.9v4.5H1.4"/><path class="go" d="M10.5 8.2v7.6l5.6-3.8z" stroke-width="1" fill="currentColor"/><path class="hold" d="M10.2 9v6m3.6-6v6" stroke-width="2.3"/>');
  const right=button('right','向右转动 15°',arrow);
  if(parent.classList.contains('top-tools'))parent.querySelector('#fullscreen').after(box);
  else parent.prepend(box);
  function set(on){
    if(on&&!beforeTurn())return;
    playing=on;last=0;
    play.setAttribute('aria-pressed',String(on));
    play.title=play.ariaLabel=on?'暂停环绕':'环绕观察';
    if(on)invalidate();
  }
  set(false);
  const stop=()=>{pending=0;if(playing)set(false)};
  function step(dir){
    if(!beforeTurn())return;
    if(playing)set(false);
    pending+=dir*Math.PI/12;invalidate();
  }
  play.onclick=()=>set(!playing);
  left.onclick=()=>step(-1);right.onclick=()=>step(1);
  watch(document,'pointerdown',e=>{if(!box.contains(e.target)&&!e.target.closest('.language-switch'))stop()});
  watch(document,'keydown',e=>{if(!box.contains(e.target)||e.key==='Escape')stop()});
  watch(document,'visibilitychange',stop);watch(window,'pagehide',stop);
  watch(controls.domElement,'wheel',stop);watch(window,'blur',stop);
  const visible=new IntersectionObserver(entries=>{if(!entries.at(-1).isIntersecting)stop()});
  visible.observe(controls.domElement);
  return {
    tick(time){
      if(!playing&&!pending)return;
      if(!box.isConnected||document.hidden||!beforeTurn()){stop();return}
      const dt=last?Math.min(.05,Math.max(0,(time-last)/1000)):1/60;
      last=time;
      const portion=media.matches?1:1-Math.exp(-dt*23);
      const delta=playing?dt*.33:Math.abs(pending)<.0008?pending:pending*portion;
      if(!playing)pending-=delta;
      offset.copy(camera.position).sub(controls.target).applyAxisAngle(camera.up,delta);
      camera.position.copy(controls.target).add(offset);
      controls.update();if(playing||pending)invalidate();
    },
    dispose(){stop();ac.abort();visible.disconnect();box.remove()}
  };
}
