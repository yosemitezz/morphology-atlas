import {Vector3} from './vendor/three.module.min.js';
import {studies} from './joints/studies.js';

const capsules = {
  shoulder:'Articular capsule of glenohumeral joint', elbow:'Articular capsule of elbow joint',
  wrist:'Articular capsule of radiocarpal joint', hip:'Articular capsule of hip joint',
  knee:'Articular capsule of knee joint', ankle:'Talus', tmj:'Articular disc of temporomandibular joint'
};
// BodyParts3D landmarks are the local means of vertices on the proximal humeral
// head, distal humeral condyles, medial proximal femoral head and mandibular
// condylar heads. Coordinates are metres in this specimen's original mesh frame.
const bodyLandmarks = {
  shoulder:{Left:[.16643,1.40645,-.02356],Right:[-.16478,1.40672,-.02239]},
  elbow:{Left:[.20662,1.11497,-.03084],Right:[-.20732,1.115,-.03101]},
  hip:{Left:[.07970,.89109,-.02147],Right:[-.07960,.89078,-.02187]},
  tmj:{Left:[.04378,1.57810,-.00430],Right:[-.04545,1.57750,-.00422]}
};
const css=document.createElement('link');
css.rel='stylesheet';css.href=new URL('./joint-access.css',import.meta.url).href;document.head.append(css);

function landmarks(mode, parts) {
  if(!['neuro','male','female','carpal'].includes(mode))return [];
  const byName=new Map(parts.filter(p=>!p.lateralityUncertain).map(p=>[p.name.toLowerCase(),p]));
  const pins=[];
  for(const study of studies){
    if(mode==='female'&&study.id!=='knee'||mode==='carpal'&&study.id!=='wrist')continue;
    for(const side of study.midline||mode==='carpal'?['Right']:['Right','Left']){
      const find=name=>byName.get((name.startsWith('=')?name.slice(1):side+' '+name).toLowerCase());
      const bones=study.bones.map(find).filter(Boolean);
      let anchor;
      if(study.midline)anchor=find(mode==='neuro'?'=Axis (C2)':'=Axis');
      else if(mode==='neuro')anchor=find(capsules[study.id]);
      else if(study.id==='knee')anchor=find('Patella');
      else if(study.id==='wrist')anchor=find('Lunate');
      else if(study.id==='ankle')anchor=find('Talus');
      let p;
      if(anchor){
        const [lo,hi]=anchor.bounds;
        p=lo.map((v,i)=>(v+hi[i])/2);
        if(study.midline){p[1]=hi[1]-.004;p[2]=hi[2]-.012;}
        if(study.id==='ankle')p[1]=hi[1]-.006;
      }else if(mode==='male'&&bones.length)p=bodyLandmarks[study.id]?.[side];
      if(!p)continue;
      const name=(study.midline?'':side==='Left'?'左':'右')+study.title;
      const members=new Set([...bones,anchor,...study.layers.flatMap(layer=>layer.members.map(find))].filter(Boolean).map(q=>q.id));
      pins.push({study,side,name,p:new Vector3(...p),members});
    }
  }
  return pins;
}

export function mountJointAccess({state, open, back, inspect, active}){
  const host=document.getElementById('viewport');
  const layer=document.createElement('div');layer.className='jointPins';layer.setAttribute('role','group');layer.setAttribute('aria-label','三维关节定位');
  const bar=document.createElement('div');bar.className='jointMapBar';bar.hidden=true;
  function button(text,action){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b;}
  let enabled=false,atlas=null,model=null,rows=[],frame=0,tap=null;
  const toggle=button('关节定位',()=>{enabled=!enabled;draw()});toggle.className='jointToggle';toggle.title='显示或隐藏模型上的关节入口';
  const exit=button('‹ 返回原视图',back),detail=button('关节结构',inspect);
  exit.className='jointReturn';detail.className='jointInspect';
  bar.append(toggle,exit,detail);host.append(layer,bar);
  const headGroup=document.createElement('div'),headMenu=document.createElement('div');
  headGroup.className='jointHeadGroup';headMenu.className='jointHeadMenu';headMenu.id='jointHeadChoices';
  const headSwitch=button('头颈关节',()=>setHeadMenu(headMenu.hidden));
  headSwitch.className='jointHeadSwitch';headSwitch.setAttribute('aria-controls',headMenu.id);
  headGroup.append(headSwitch,headMenu);
  const isCranial=row=>row.study.id==='tmj'||row.study.id==='atlas';
  function setHeadMenu(value){
    if(headMenu.hidden===!value&&headSwitch.getAttribute('aria-expanded')===String(value))return;
    headMenu.hidden=!value;headSwitch.setAttribute('aria-expanded',String(value));
  }
  setHeadMenu(false);
  document.addEventListener('pointerdown',e=>{if(!headMenu.hidden&&!headGroup.contains(e.target))setHeadMenu(false)},true);
  headGroup.addEventListener('focusout',e=>{if(!headGroup.contains(e.relatedTarget))setHeadMenu(false)});
  headGroup.addEventListener('keydown',e=>{if(e.key==='Escape'&&!headMenu.hidden){e.stopPropagation();setHeadMenu(false);headSwitch.focus()}});
  host.addEventListener('pointerup',e=>{
    if(e.target.tagName!=='CANVAS')return;
    const rect=host.getBoundingClientRect();tap={x:e.clientX-rect.left,y:e.clientY-rect.top,time:performance.now()};
  },true);
  function rebuild(s){
    atlas=s.atlas;model=s.mode;layer.replaceChildren();headMenu.replaceChildren();setHeadMenu(false);rows=landmarks(s.mode,s.atlas.parts);
    for(const row of rows){
      const b=button('',()=>open(row.study.id,row.side));b.className='jointPin';b.dataset.joint=row.study.id;b.dataset.side=row.side;
      b.title='打开'+row.name;b.setAttribute('aria-label','打开'+row.name);
      let press=null,moved=false;
      b.onpointerdown=e=>{press=[e.clientX,e.clientY];moved=false};
      b.onpointermove=e=>{if(press&&Math.hypot(e.clientX-press[0],e.clientY-press[1])>5)moved=true};
      b.onpointerup=()=>{press=null};b.onpointercancel=()=>{press=null;moved=true};
      b.onclick=e=>{if(!e.detail||!moved)open(row.study.id,row.side)};
      const caption=document.createElement('span');caption.textContent=row.name;b.append(caption);
      if(isCranial(row)){
        b.classList.add('cranialPin');
        row.menuButton=button(row.name,()=>{setHeadMenu(false);open(row.study.id,row.side)});
        headMenu.append(row.menuButton);
      }
      row.el=b;layer.append(b);
    }
    layer.append(headGroup);
  }
  function visibleRows(s){return rows.filter(r=>{for(const id of r.members)if(s.visible.has(id))return true;return false})}
  function project(s,visible,w,h){
    const c=s.viewer.getCameraState(),eye=new Vector3(...c.position).sub(new Vector3(...c.target)).normalize();
    const right=new Vector3().crossVectors(new Vector3(...c.up),eye).normalize(),up=new Vector3().crossVectors(eye,right).normalize();
    const scale=1000/c.mmPerPixel,center=new Vector3(...c.target),delta=new Vector3(),placed=[];
    for(const row of visible){
      delta.copy(row.p).sub(center);row.x=w*.5+delta.dot(right)*scale;row.y=h*.5-delta.dot(up)*scale;row.depth=delta.dot(eye);
    }
    // Near and far joints can overlap in a lateral view.
    for(const row of visible.sort((a,b)=>b.depth-a.depth)){
      if(row.x<10||row.y<12||row.x>w-10||row.y>h-12)continue;
      if(!placed.some(o=>Math.hypot(row.x-o.x,row.y-o.y)<15))placed.push(row);
    }
    return placed;
  }
  function draw(){
    frame=0;const s=state(), studying=active();
    if(!s.viewer||!s.atlas||s.loading){bar.hidden=layer.hidden=true;return}
    if(layer.parentNode!==host)host.append(layer,bar);
    if(s.atlas!==atlas||s.mode!==model)rebuild(s);
    const blocked=s.viewer.getCut().enabled||s.viewer.getMeasure().mode;
    const visible=visibleRows(s);
    bar.hidden=!studying&&(blocked||!visible.length);
    toggle.hidden=studying;exit.hidden=detail.hidden=!studying;toggle.setAttribute('aria-pressed',String(enabled));
    const canPick=!studying&&!blocked&&visible.length>0;
    layer.hidden=!enabled||!canPick;
    if(layer.hidden){setHeadMenu(false);return}
    const w=host.clientWidth,h=host.clientHeight,placed=project(s,visible,w,h),texts=[];
    for(const row of rows){
      const show=placed.includes(row),el=row.el;
      if(el.hidden===show)el.hidden=!show;
      if(!show)continue;
      el.style.left=row.x.toFixed(1)+'px';el.style.top=row.y.toFixed(1)+'px';
      el.classList.toggle('captionLeft',row.x<w*.5);
      if(el.classList.contains('showCaption'))el.classList.remove('showCaption');
    }
    const head=placed.filter(isCranial);
    headGroup.hidden=!head.length;
    for(const row of rows)if(row.menuButton)row.menuButton.hidden=!visible.includes(row);
    if(head.length){
      const firstX=Math.min(...head.map(row=>row.x)),lastX=Math.max(...head.map(row=>row.x));
      const gap=25,openLeft=lastX+gap+125>w&&firstX>145;
      const headX=openLeft?firstX-gap:lastX+gap;
      headGroup.classList.toggle('toLeft',openLeft);
      headGroup.style.left=Math.max(4,Math.min(w-(openLeft?4:86),headX))+'px';
      headGroup.style.top=Math.max(7,Math.min(h-36,Math.min(...head.map(row=>row.y))-9))+'px';
    }else setHeadMenu(false);
    for(const row of placed){
      if(w<560||row.side!=='Right'||!['shoulder','knee'].includes(row.study.id))continue;
      const width=row.name.length*12+16;
      const left=row.x<w*.5?row.x-26-width:row.x+26;
      const box={l:left,r:left+width,t:row.y-11,b:row.y+11};
      if(box.l<5||box.r>w-5)continue;
      if(placed.some(q=>q!==row&&q.x+8>box.l&&q.x-8<box.r&&q.y+8>box.t&&q.y-8<box.b))continue;
      if(texts.some(q=>q.r+4>box.l&&q.l-4<box.r&&q.b+3>box.t&&q.t-3<box.b))continue;
      row.el.classList.add('showCaption');texts.push(box);
    }
  }
  function refresh(){if(!frame)frame=requestAnimationFrame(draw)}
  function cameraMoved(){if(enabled&&!layer.hidden)refresh()}
  new ResizeObserver(refresh).observe(host);
  function pick(id){
    if(!tap||performance.now()-tap.time>200||active())return false;
    const s=state();
    if(!s.viewer||s.viewer.getCut().enabled||s.viewer.getMeasure().mode)return false;
    const radius=Math.min(23,Math.max(10,17/s.viewer.getCameraState().mmPerPixel));
    const visible=visibleRows(s);if(!visible.some(r=>r.members.has(id)))return false;
    const placed=project(s,visible,host.clientWidth,host.clientHeight);
    const near=placed.filter(r=>r.members.has(id)).map(r=>[Math.hypot(tap.x-r.x,tap.y-r.y),r]).sort((a,b)=>a[0]-b[0]);
    tap=null;if(!near.length||near[0][0]>radius)return false;
    const row=near[0][1];open(row.study.id,row.side);return true;
  }
  return {refresh,cameraMoved,pick};
}
