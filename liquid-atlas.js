// Atlas adapter for the unmodified Liquid Glass UI engine and its pressedLens model.
// Native controls own input, keyboard, focus, value, hit tests and accessible names.
// Only a few small, non-interactive optical surfaces are added to each page.
import { getGlassEngine, SPRINGS, stepSpring } from './liquid-engine.js';
import { pressedLens } from './liquid-physics.js';

const $=q=>document.querySelector(q);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const flat=matchMedia('(forced-colors: active), (prefers-reduced-transparency: reduce), print');
const fine=matchMedia('(hover: hover) and (pointer: fine)');
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const wave=x=>({x,v:0});
const mounts=new Map();
let engine,keyboard=false,dragging=false;
const pointers=new Set();

// Swatches are sampled by the shader. No image of a learner's notes or WebGL
// specimen is ever copied. The only image source is the home page preview.
const swatches={
  action:['#c0f2ff','#82c9f0','#b1eff7'],
  primary:['#1b6296','#003d71','#036588'],
  ice:['#fbfdff','#dbedff','#f2ffff'],
  cool:['#f3fbff','#c0dded','#e4f4ff'],
  tab:['#406b8f','#254867','#467396'],
  dark:['#264862','#112b46','#2c495e'],
  light:['#eef4ff','#d4e1f4','#f7faff'],
  selected:['#246e9b','#165177','#267da0']
};
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
function lacquer(ctx,w,h,stops) {
  const g=ctx.createLinearGradient(.08*w,-.1*h,.82*w,h*1.22);
  g.addColorStop(0,stops[0]);g.addColorStop(.64,stops[1]);g.addColorStop(1,stops[2]);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const band=ctx.createLinearGradient(0,0,w*.4,h*1.85);
  for(const [p,c] of [[0,'#ffffff35'],[.26,'#ffffff0a'],[.42,'#ffffff1d'],[.5,'#ffffff05'],[1,'#ffffff00']])band.addColorStop(p,c);
  ctx.fillStyle=band;ctx.fillRect(0,0,w,h);
}
function rail(ctx,x,y,w,h,color){
  ctx.beginPath();ctx.roundRect(x,y,Math.max(0,w),h,h/2);ctx.fillStyle=color;ctx.fill();
}
function surface(host,kind) {
  if(!host||mounts.has(host))return;
  const slider=kind==='range',toggle=kind==='toggle',tabs=kind==='tabs',loupe=kind==='loupe',action=kind==='action';
  const ice=!!host.closest('.atlas-home,.atlas-reference');
  const input=slider?host.querySelector('input'):null;
  const trigger=toggle?host.closest('button'):loupe?$('#previewLink'):host;
  const pic=loupe?$('#preview'):null;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return;
  // Until the first visible draw, avoid a 300 x 150 intrinsic canvas spilling beyond a small control.
  canvas.width=canvas.height=1;
  canvas.className='lg-optics';canvas.setAttribute('aria-hidden','true');
  if(getComputedStyle(host).position==='static')host.classList.add('lg-local');
  host.classList.add('lg-surface');
  if(host.id==='labels')host.prepend(canvas);else host.append(canvas);
  let w=0,h=0,visible=false,dead=false,pressed=false,over=false,force=true;
  let target=0,extent=0,toX=0,toY=0,filled=0,level=0;
  let picBox,anchor,paintKey='',colorSet,background;
  const x=wave(0),y=wave(0),size=wave(0),swellX=wave(0),swellY=wave(0),press=wave(0),bud=wave(0);
  const refresh=(measure=false)=>{
    if(dead)return;
    if(measure)measureHost();
    view.dirty=true;engine.wake();
  };
  function measureHost(){
    const box=host.getBoundingClientRect(),width=host.offsetWidth,height=host.offsetHeight;
    if(!width||!height){w=0;return;}
    force ||= !w || width!==w || height!==h;
    w=width;h=height;anchor=box;
    const light=ice||document.documentElement.dataset.theme==='light'&&!$('#viewport');
    const accent=host.id==='labels'&&host.getAttribute('aria-pressed')==='true';
    const palette=ice&&action?'primary':ice&&tabs?'ice':kind==='cool'?'cool':kind==='action'||kind==='advance'?'action':light?'light':tabs?'tab':accent?'selected':'dark';
    colorSet=swatches[palette];background=rgb(light?'#f5f7fc':kind==='cool'?'#e5e8ef':'#12162d');
    if(tabs){
      const selected=host.querySelector('[aria-selected=true],[aria-pressed=true]');
      if(!selected)return;
      extent=selected.offsetWidth;
      target=selected.offsetLeft+extent/2+host.clientLeft;
    }else if(slider){
      level=clamp((Number(input.value)-Number(input.min))/(Number(input.max)-Number(input.min)||1));
      target=12+level*(w-24);filled=target;
      host.style.setProperty('--level',target+'px');
    }else if(toggle){
      target=trigger.getAttribute('aria-pressed')==='true'?w-12:12;
    }else if(loupe){
      const r=pic.getBoundingClientRect();
      picBox={x:r.left,y:r.top,w:r.width,h:r.height};
      anchor={left:r.left+host.offsetLeft,top:r.top+host.offsetTop};
      if(!over)toX=toY=0;
    }
    if(force||keyboard||reduced.matches||slider){
      x.x=target;x.v=0;size.x=extent;size.v=0;
      if(force&&loupe)toX=toY=y.x=y.v=0;
    }
    force=false;
    paintKey='';
  }
  const view={
    canvas,ctx,dirty:true,visible:false,button:action||kind==='advance'||kind==='search',
    choices:false,
    drawn(){if(!canvas.dataset.painted){canvas.dataset.painted='1';host.classList.add('lg-live');}},
    lost(){dead=true;host.classList.remove('lg-live');host.style.removeProperty('transform');host.style.removeProperty('--loupe-icon');},
    step(dt,still){
      if(dead||!w||!view.visible)return false;
      let moving=false;
      function advance(s,t,params) {
        if(still){s.x=t;s.v=0;return;}
        if(s.x===t&&!s.v)return;
        // A trailing oscillation far smaller than a device pixel cannot be
        // distinguished on these controls. End it before spending more frames.
        const tolerance=(s===swellX||s===swellY) ? .013 : s===press ? .004 : .002;
        if(Math.abs(s.x-t)<tolerance && Math.abs(s.v)<tolerance*14){
          s.x=t;s.v=0;view.dirty=true;return;
        }
        if(stepSpring(s,t,params,dt))moving=true;
        else view.dirty=true; // Draw the final position even when the spring just settled.
      }
      if(tabs||toggle){
        advance(x,target,SPRINGS.slide);advance(size,extent,SPRINGS.slide);
      }
      if(loupe){
        advance(x,over?toX:0,over?SPRINGS.drag:SPRINGS.slide);
        advance(y,over?toY:0,over?SPRINGS.drag:SPRINGS.slide);
        advance(bud,over?1:0,SPRINGS.slide);
        if(moving||view.dirty){
          host.style.transform='translate3d('+x.x.toFixed(2)+'px,'+y.x.toFixed(2)+'px,0)';
          host.style.setProperty('--loupe-icon',String(1-clamp(bud.x*3)));
        }
      }else{
        if(!toggle&&!slider&&!tabs){
          advance(swellX,over?1:0,SPRINGS.hoverX);
          advance(swellY,over?1:0,SPRINGS.hoverY);
        }
        if(action)advance(bud,over&&!pressed?1:0,over&&!pressed?SPRINGS.budOut:SPRINGS.budIn);
        const crossing=(tabs||toggle)&&Math.abs(target-x.x)>1;
        advance(press,pressed||crossing?1:0,SPRINGS.press);
      }
      return moving;
    },
    lens(){
      if(!w||!h||dead)return null;
      const p=clamp(press.x),fx=clamp(swellX.x,-.08,1.4),fy=clamp(swellY.x,-.08,1.4);
      const pad=tabs?0:loupe?58:slider?12:toggle?6:10;
      const width=w+pad*2,height=h+pad*2,unit=h/120;
      const isButton=kind==='cool'||kind==='search'||kind==='advance'||action||kind==='label';
      let hx=w/2+(isButton?fx*1.8-p*1.3:0),hy=h/2+(isButton?fy*2.1-p*1.8:0);
      let cx=width/2,cy=height/2,bodyX=0,droplet;
      let tint=rgb(colorSet[1]),strength=.77,bevel=49,zoom=1.025,bend=6.5,frost=.20;
      let shine=.48,shadow=.125,edge=.36;
      if(action){
        const pull=(h+14)*clamp(bud.x,0,1.055);
        hx-=pull/2;bodyX=-pull/2;
        if(pull>.1)droplet={x:w/2-h/2+fx,r:hy,k:Math.min(13,Math.max(2,h*.18))};
        strength=.97;bevel=55;frost=.09;edge=.64;
      }
      if(tabs){
        if(!size.x)return null;
        const inset=host.classList.contains('body-tabs')?5:3.5;
        const stretch=Math.min(1,Math.abs(x.v)/750);
        hx=Math.min(w/2-inset,(size.x/2)*(1+.105*stretch-.02*p));hy=h/2-inset+.8*p-1.5*stretch;
        cx=clamp(x.x,hx+2,width-hx-2);
        frost=.16-.10*p;strength=.88+.16*p;bevel=39;zoom=1.08;
        shadow=.14;edge=.90;shine=.91;
      }
      if(loupe){
        if(!pic.complete||!pic.naturalWidth||!picBox?.w)return null;
        const a=clamp(bud.x);hx=hy=h/2+33*a;
        tint=[.92,.96,1];strength=.82;bevel=34;zoom=1.08+.60*a;
        bend=7+a*4;frost=.34*(1-a);edge=.83;shine=.87;shadow=.17;
      }
      let optics;
      if(slider||toggle){
        optics=pressedLens(press.x,toggle?{w:19,h:19}:{w:24,h:20},toggle?{w:28,h:25}:{w:36,h:26},.87);
        cx=pad+x.x;hx=optics.hx;hy=optics.hy;
        tint=[.94,.977,1];bevel=optics.bevel;frost=optics.frost;strength=.64+.33*p;edge=.78;shine=.95;
        zoom=1+.36*p;bend=3+4*p;shadow=.15;
      }
      if(kind==='cool'){strength=.54+.12*p;frost=.14;edge=.72;shine=.94;bevel=32;shadow=.065;bend=3.8;}
      if(kind==='group'){strength=.62;bevel=36;}
      if(kind==='search'){strength=.60;bevel=31;frost=.13;shine=.64;edge=.58;shadow=.048;bend=3.5;}
      const locX=anchor.left+(loupe?x.x:0),locY=anchor.top+(loupe?y.x:0);
      const paint=back=>{
        const key=width+'|'+height+'|'+colorSet[0]+'|'+(slider?filled:toggle?target:'');
        if(!loupe&&key===paintKey)return false;
        paintKey=key;
        if(loupe){
          const r=picBox,k=Math.max(r.w/pic.naturalWidth,r.h/pic.naturalHeight);
          const dw=pic.naturalWidth*k,dh=pic.naturalHeight*k;
          const pos=getComputedStyle(pic).objectPosition.split(' ');
          const off=(i,free)=>pos[i]?.endsWith('%')?parseFloat(pos[i])/100*free:free*.5;
          back.fillStyle='#e0ebf6';back.fillRect(0,0,width,height);
          back.drawImage(pic,pad+r.x-locX+off(0,r.w-dw),pad+r.y-locY+off(1,r.h-dh),dw,dh);
        }else if(slider||toggle){
          const style=getComputedStyle(host);
          back.fillStyle=style.getPropertyValue('--lens-body').trim();back.fillRect(0,0,width,height);
          if(slider){
            rail(back,pad,cy-3,w,6,style.getPropertyValue('--lens-rail').trim());
            rail(back,pad,cy-3,filled,6,style.getPropertyValue('--lens-fill').trim());
          }else rail(back,pad,pad,w,h,style.backgroundColor);
        }else lacquer(back,width,height,colorSet);
      };
      return {
        left:-pad-host.clientLeft,top:-pad-host.clientTop,width,height,unit,
        cx,cy,hx,hy,bodyX,droplet,radius:Math.min(hx,hy),bevel,
        shadow,shadowSoftness:23,shadowOffset:10,strength,color:tint,surface:background,edgeClear:.2,
        border:[.95,.98,1],borderAlpha:edge,borderWidth:.82,
        tune:{rim:.83,inner:.72,reflection:.8,caustic:.72,fresnel:.68},
        refraction:{paint,refract:optics?.refract??37,magnify:optics?.mag??.08,dispersion:.10,blurCenter:loupe?0:.26,blurEdge:.82,
          frost,bezel:{depth:Math.max(3,hy*.38),bend,zoom,split:.023,shine}},
        cursorLight:over&&!reduced.matches,pointerLight:!loupe,
        screenX:locX+cx-pad,screenY:locY+cy-pad
      };
    }
  };
  function show(){
    view.visible=Boolean(visible&&w&&!dragging&&!flat.matches&&!dead&&!document.hidden);
    host.classList.toggle('lg-fallback',flat.matches);
    if(flat.matches)host.classList.remove('lg-live');
    else if(!dead&&canvas.dataset.painted)host.classList.add('lg-live');
    if(view.visible){view.dirty=true;engine.wake();}
  }
  const resize=new ResizeObserver(()=>{measureHost();show();});
  resize.observe(host);
  const observer=new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;measureHost();show();});
  observer.observe(host);
  if(tabs||toggle||kind==='label'||slider){
    const updates=new MutationObserver(()=>refresh(true));
    if(slider)updates.observe($('#opacityValue'),{childList:true,subtree:true,characterData:true});
    else updates.observe(trigger,{subtree:tabs,attributes:true,attributeFilter:['aria-pressed','aria-selected']});
  }
  if(tabs)host.addEventListener('scroll',()=>refresh(true),{passive:true});
  if(slider)input.addEventListener('input',()=>refresh(true));
  if(loupe){
    pic.addEventListener('load',()=>refresh(true));
    resize.observe(pic);
    pic.addEventListener('pointermove',event=>{
      if(!fine.matches||event.pointerType!=='mouse'||reduced.matches||flat.matches||!picBox||!visible)return;
      if(!over){measureHost();over=true;trigger.classList.add('loupe-tracking');}
      const radius=Math.min(56,picBox.w/2,picBox.h/2);
      toX=clamp(event.clientX-picBox.x,radius,picBox.w-radius)-host.offsetLeft-w/2;
      toY=clamp(event.clientY-picBox.y,radius,picBox.h-radius)-host.offsetTop-h/2;
      engine.wake();
    },{passive:true});
    const leave=()=>{over=false;trigger.classList.remove('loupe-tracking');refresh();};
    pic.addEventListener('pointerleave',leave);pic.addEventListener('pointercancel',leave);
    addEventListener('scroll',()=>{if(over)leave();},{passive:true});
  }else{
    trigger.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){over=true;refresh(true);}});
    trigger.addEventListener('pointerleave',()=>{over=false;refresh();});
    trigger.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0){pressed=true;refresh();}},{passive:true});
  }
  const release=()=>{if(pressed){pressed=false;refresh();}};
  mounts.set(host,{show,release,remeasure:()=>refresh(true)});
  measureHost();engine.add(view);
}
function boot(){
  if(flat.matches||engine)return;
  try{engine=getGlassEngine();}catch{return;}
  if(!engine)return;
  for(const [selector,kind] of [
    ['.language-switch','tabs'],['.intro .primary','action'],['.plate-lens','loupe'],['.body-tabs','tabs'],['#sides','tabs'],
    ['#atlasSearch','search'],['#openSearch','search'],['#canvasToolsToggle','cool'],
    ['.zoom-glass','group'],['#restoreInView','advance'],['#labels','label'],['#next','advance'],
    ['.liquid-range','range'],['#colorBones .switch','toggle']
  ]){
    const node=$(selector);if(node)surface(node,kind);
  }
}
function sync(){for(const m of mounts.values())m.show();}
function release(e){
  if(e?.pointerId!=null)pointers.delete(e.pointerId);else pointers.clear();
  for(const m of mounts.values())m.release();
  if(dragging&&!pointers.size){dragging=false;sync();}
}
addEventListener('keydown',()=>{keyboard=true;},true);
addEventListener('pointerdown',e=>{
  keyboard=false;
  if(!e.target.matches?.('#model,#viewport > canvas'))return;
  pointers.add(e.pointerId);if(!dragging){dragging=true;sync();}
},{capture:true,passive:true});
for(const name of ['pointerup','pointercancel','lostpointercapture'])addEventListener(name,release,true);
addEventListener('blur',()=>release());
document.addEventListener('visibilitychange',sync);
// ResizeObserver already handles controls that change size. Only reposition the
// existing segment on a language change, without forcing the whole page to lay out.
let pendingLanguage=0;
addEventListener('atlas:language',()=>{
  if(!pendingLanguage)pendingLanguage=requestAnimationFrame(()=>{
    pendingLanguage=0;
    for(const [host,m] of mounts)if(host.matches('.body-tabs,#sides,.liquid-range'))m.remeasure();
  });
});
flat.addEventListener('change',()=>{boot();sync();});
reduced.addEventListener('change',()=>{for(const m of mounts.values())m.remeasure();});
function defer(){
  if('requestIdleCallback' in window)requestIdleCallback(boot,{timeout:1800});
  else setTimeout(boot,80);
}
const status=$('#modelStatus,#loadStatus');
if(!status||status.hidden)defer();
else {
  const first=new MutationObserver(()=>{
    if(status.hidden){first.disconnect();defer();}
  });
  first.observe(status,{attributes:true,attributeFilter:['hidden']});
}

// Native search fields retain IME composition, selection and form submission.
for(const clear of document.querySelectorAll('.clear-query')){
  const field=document.getElementById(clear.getAttribute('aria-controls'));
  clear.addEventListener('pointerdown',e=>e.preventDefault());
  clear.onclick=()=>{field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));field.focus({preventScroll:true})};
}
const catalogSearch=$('#explorer .panelpad .search');
catalogSearch?.addEventListener('click',e=>{if(!e.target.closest('button'))$('#find').focus()});
function track(input){
  if(input.type!=='range'||input.id==='muscleOpacity')return;
  const lo=Number(input.min||0),hi=Number(input.max||100);
  input.style.setProperty('--progress',100*clamp((input.valueAsNumber-lo)/(hi-lo||1))+'%');
}
for(const input of document.querySelectorAll('input[type=range]'))track(input);
document.addEventListener('input',e=>track(e.target),true);
for(const name of ['pointerenter','pointermove']){
  for(const b of document.querySelectorAll('.viewtools .glassBtn,.stageMobile button')){
    b.addEventListener(name,event=>{
      if(event.pointerType!=='mouse'||flat.matches||reduced.matches)return;
      const rect=b.getBoundingClientRect();
      b.style.setProperty('--spot',(100*clamp((event.clientX-rect.x)/rect.width))+'%');
    },{passive:true});
  }
}
