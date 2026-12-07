import * as THREE from './vendor/three.module.min.js';
import {reliefBytes,reliefShader} from './render-palette.js';
import {OrbitControls} from './vendor/OrbitControls.js';

export const names = {
  humerus:'肱骨', shaft:'肱骨干', scapula:'肩胛骨', clavicle:'锁骨', head:'肱骨头',
  glenoid:'关节盂', labrum:'盂唇', deltoid:'三角肌', supraspinatus:'冈上肌',
  infraspinatus:'冈下肌', teresMinor:'小圆肌', subscapularis:'肩胛下肌'
};
export const palette = {
  humerus:'#d9ad76', scapula:'#82b9b2', clavicle:'#e7dbb8', labrum:'#b1a9bb',
  deltoid:'#d38572', supraspinatus:'#bf7666', infraspinatus:'#b56b5a',
  teresMinor:'#a76154', subscapularis:'#be7563', bone:'#e4d9bd'
};
const boneGroups = new Set(['humerus','scapula','clavicle']);
const framing = [
  {view:'head',center:[-.145,1.350,-.042],height:.211,width:.215},
  {view:'glenoid',center:[-.145,1.371,-.041],height:.119,width:.128},
  {view:'cuff',center:[-.132,1.345,-.070],height:.209,width:.218}
];
const V = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const alias = {shaft:'humerus'};

async function checkedFetch(url) {
  const result = await fetch(url);
  if (!result.ok) throw new Error('模型文件读取失败（'+result.status+'）');
  return result;
}

async function loadGeometry(name='shoulder') {
  const [manifest, packed] = await Promise.all([
    checkedFetch('assets/shoulder/'+name+'.json').then(r=>r.json()),
    checkedFetch('assets/shoulder/'+name+'.bin.gz').then(r=>r.arrayBuffer())
  ]);
  let buffer = packed;
  const header = new Uint8Array(packed,0,Math.min(2,packed.byteLength));
  if (header[0]===0x1f && header[1]===0x8b) {
    if (typeof DecompressionStream==='undefined') throw new Error('此浏览器缺少 gzip 解码功能，请使用新版浏览器');
    buffer = await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  if (buffer.byteLength!==manifest.decodedBytes) throw new Error('肩部模型下载不完整');
  return {manifest,buffer};
}

function makeMesh(part, buffer, pickMaterial) {
  const {vertexCount, indexCount, bounds:[lo,hi]} = part;
  const packed = new Uint16Array(buffer,part.positions,vertexCount*3);
  const xyz = new Float32Array(packed.length);
  const scale = hi.map((n,i)=>(n-lo[i])/65535);
  for(let offset=0;offset<packed.length;offset+=3){
    for(let axis=0;axis<3;axis++) xyz[offset+axis]=lo[axis]+packed[offset+axis]*scale[axis];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(xyz,3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(buffer,part.normals,vertexCount*3),3,true));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer,part.indices,indexCount),1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material=pickMaterial||new THREE.MeshStandardMaterial({
    color:palette[part.group],roughness:boneGroups.has(part.group) ? .54 : part.group==='labrum' ? .39 : .445,metalness:0
  });
  if(!pickMaterial){
    geometry.setAttribute('atlasRelief',new THREE.BufferAttribute(reliefBytes(xyz,geometry.attributes.normal.array,geometry.index.array),1,true));
    material.onBeforeCompile=reliefShader;
  }
  const mesh = new THREE.Mesh(geometry,material);
  mesh.userData.group=part.group;
  mesh.userData.part=part;
  if (part.surfaceFaces!=null) mesh.userData.surface=new Uint8Array(buffer,part.surfaceFaces,indexCount/3);
  return mesh;
}

function hitName(hit) {
  const mark = hit.object.userData.surface?.[hit.faceIndex];
  return mark===1?'head':mark===2?'glenoid':hit.object.userData.group;
}

function viewName(camera,target) {
  const v=new V().subVectors(camera.position,target).normalize();
  const axes=[[v.x,'左','右'],[v.y,'上','下'],[v.z,'前','后']].sort((a,b)=>Math.abs(b[0])-Math.abs(a[0]));
  const name=a=>a[0]>=0?a[1]:a[2];
  if(Math.abs(axes[1][0])<.30) return name(axes[0])+'面观';
  const selected=axes.slice(0,2).map(name);
  return ['右','左','前','后','上','下'].filter(x=>selected.includes(x)).join('')+'斜观';
}

import {bindSpecimen, tapFeedback, orbitButtons} from './study-input.js';

export async function shoulderScene({canvas,labelLayer,viewLabel,aim,onPick,onMapReady,onContextError}) {
  const {manifest,buffer}=await loadGeometry();
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  const stillRatio=Math.min(window.devicePixelRatio||1,1.6);
  renderer.setPixelRatio(stillRatio);
  renderer.setClearColor(0,0);
  const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,.004,5);
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=false;controls.enableDamping=false;controls.rotateSpeed=.69;
  controls.minZoom=.65;controls.maxZoom=4;controls.zoomSpeed=.82;
  scene.add(new THREE.HemisphereLight(0xeff6ff,0x718196,.85),camera);
  const key=new THREE.DirectionalLight(0xfff3e5,2.19);key.position.set(-1.62,1.82,1.03);
  const fill=new THREE.DirectionalLight(0xc8e4ff,.39);fill.position.set(1,-.08,.45);
  const rim=new THREE.DirectionalLight(0xd5ebff,1.13);rim.position.set(.9,.5,-1.70);
  // Camera-relative lighting preserves readable relief while the specimen turns.
  const lightTarget=new THREE.Object3D();lightTarget.position.z=-1;
  for(const light of [key,fill,rim]) light.target=lightTarget;
  camera.add(key,fill,rim,lightTarget);
  const meshes=manifest.parts.map(p=>makeMesh(p,buffer));
  scene.add(...meshes);scene.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(),screen=new THREE.Vector2(),projected=new V();
  const anchors=Object.fromEntries(Object.entries(manifest.landmarks).map(([k,v])=>[k,new V(...v)]));
  let pickable=[],studySurfaces=[],practice=false,marks=[],section=0,colored=true,deltoid=22,frame=0,showMarks=true,dragging=false;
  let width=0,height=0,cameraDirty=true;
  let mode='lesson',map=null,pendingContext=null,region='whole',mapLabels=true,mapColored=false;
  let mapMuscleOpacity=36,mapActiveWheel=false,mapTicket=0,mapSelection=null,mapEmphasis=null;
  let inspected=null;
  const peeled={lesson:new Set(),map:new Set()};
  const courseMuscles=new Set(meshes.map(m=>m.userData.group).filter(k=>!boneGroups.has(k)&&k!=='labrum'));
  const isMuscle=group=>mode==='map'?map?.get(group)?.layer==='muscles':courseMuscles.has(group);
  const mapLayers={muscles:true,bones:true,nerves:true,arteries:true,veins:true};

  async function ensureContext() {
    if(map) return map.data;
    if(!pendingContext){
      pendingContext=Promise.all([import('./shoulder-render-map.js'),loadGeometry('context')])
        .then(([{makeRegionalMap,decodeContextBuffer},context])=>{
          const sharedPickMaterial=new THREE.MeshBasicMaterial();
          const buffer=decodeContextBuffer(context.buffer,context.manifest);
          const extras=context.manifest.parts.map(p=>makeMesh(p,buffer,sharedPickMaterial));
          map=makeRegionalMap({scene,labelLayer,core:meshes,extras,coreManifest:manifest,context:context.manifest,
            names,palette,onPick,schedule});
          return map.data;
        }).catch(error=>{pendingContext=null;onContextError?.(error);throw error;});
    }
    return pendingContext;
  }

  function styleMap(pulse=false){
    if(!map || mode!=='map')return;
    map.style({layers:mapLayers,colored:mapColored,muscleOpacity:mapMuscleOpacity/100,selected:mapSelection,emphasis:mapEmphasis,peeled:peeled.map,pulse});
    cameraDirty=true;schedule();
  }

  const inspectTint=new THREE.Color('#ffac65');
  function appearance() {
    for(const mesh of meshes) {
      const group=mesh.userData.group;
      let opacity=1;
      if(group==='deltoid') opacity=deltoid/100;
      else if(section===1 && group==='humerus') opacity=.105;
      else if(section===1 && group==='supraspinatus') opacity=.19;
      if(!practice&&inspected===group)opacity=1;
      if(!practice&&peeled.lesson.has(group))opacity=Math.min(.085,opacity*.19);
      const mat=mesh.material;
      mat.color.set(!colored&&boneGroups.has(group)?palette.bone:palette[group]);
      if(!practice&&inspected===group)mat.color.lerp(inspectTint,.34);
      const translucent=opacity<.98;
      if(mat.transparent!==translucent) {mat.transparent=translucent;mat.needsUpdate=true;}
      mat.depthWrite=!translucent;mat.opacity=opacity;
      mesh.renderOrder=group==='deltoid'?3:translucent?2:0;
    }
    // Assessment and instructional anchors use the original didactic surfaces.
    pickable=meshes.filter(mesh=>mesh.material.opacity>=.45);
    studySurfaces=meshes.filter(m=>!peeled.lesson.has(m.userData.group)&&
      (m.material.opacity>=.45||courseMuscles.has(m.userData.group)&&m.material.opacity>.018));
    cameraDirty=true;schedule();
  }
  function pickAt(x,y,anchorOnly=false) {
    screen.set(x/width*2-1,1-y/height*2);
    ray.setFromCamera(screen,camera);
    if(mode==='map')return map?.pick(ray)||null;
    const nearLabel=!practice&&!anchorOnly&&marks.some(({el})=>!el.hidden&&Math.hypot(x-Number(el.dataset.x),y-Number(el.dataset.y))<=6);
    const hit=ray.intersectObjects(practice||anchorOnly||nearLabel?pickable:studySurfaces,false)[0];
    return hit?{name:hitName(hit),point:hit.point}:null;
  }
  function marksFor(keys) {
    marks=[];labelLayer.replaceChildren();
    if(!showMarks) return;
    for(const key of keys) {
      const el=document.createElement('div'),text=document.createElement('span');
      el.className='pin';el.dataset.anchor=key;text.textContent=names[key];el.append(text);labelLayer.append(el);
      marks.push({key,el,text});
    }
    cameraDirty=true;schedule();
  }
  function projectMarks(checkDepth) {
    for(const [index,{key,el,text}] of marks.entries()) {
      projected.copy(anchors[key]).project(camera);
      const x=(projected.x+1)*width/2,y=(1-projected.y)*height/2;
      const inBounds=x>5&&y>32&&x<width-5&&y<height-30;
      if(!inBounds||dragging){if(!el.hidden)el.hidden=true;continue;}
      if(checkDepth) {
        const front=pickAt(x,y,true);
        // An anchor behind another opaque surface cannot label that foreground structure.
        el.hidden=!front||front.name!==(alias[key]||key)||front.point.distanceTo(anchors[key])>.003;
      }
      if(el.hidden) continue;
      const left=x>width*.65||(x>width*.38&&index%2===1);
      const dx=(left?-1:1)*clamp(width*.082,24,65);
      const dy=index%2?-10:-16;
      el.style.transform='translate('+x+'px,'+y+'px)';
      el.style.setProperty('--lead',Math.hypot(dx,dy)+'px');el.style.setProperty('--angle',Math.atan2(dy,dx)+'rad');
      el.classList.toggle('left',left);text.style.left=dx+'px';text.style.top=dy+'px';
      el.dataset.x=x.toFixed(2);el.dataset.y=y.toFixed(2);
    }
  }
  const orbitPad=orbitButtons(document.querySelector('.top-tools'),camera,controls,schedule);
  function draw(time) {
    frame=0;orbitPad.tick(time);
    if(!width||!height) return;
    const inMap=mode==='map'&&map;
    const pulse=inMap&&map.advancePulse(time);
    camera.updateMatrixWorld();renderer.render(scene,camera);
    if(inMap){
      if(cameraDirty)map.projectLabels({camera,width,height,region,moving:dragging,enabled:mapLabels});
    } else if(mode==='lesson')projectMarks(cameraDirty);
    cameraDirty=false;
    const direction=viewName(camera,controls.target),label=window.atlasText?.(direction)||direction;
    if(viewLabel.textContent!==label)viewLabel.textContent=label;
    if(pulse)schedule();
  }
  function schedule() {if(!frame)frame=requestAnimationFrame(draw);}
  function resize() {
    width=canvas.clientWidth;height=canvas.clientHeight;
    if(!width||!height)return;
    const aspect=width/height,fit=mode==='map'&&map?map.view(region):framing[section],span=Math.max(fit.height,fit.width/aspect);
    camera.top=span/2;camera.bottom=-span/2;camera.left=-span*aspect/2;camera.right=span*aspect/2;
    camera.updateProjectionMatrix();renderer.setSize(width,height,false);cameraDirty=true;schedule();
  }
  function reset() {
    const inMap=mode==='map'&&map;
    const fit=inMap?map.view(region):framing[section];
    controls.target.set(...(inMap?fit.target:fit.center));
    camera.position.set(...(inMap?fit.direction:manifest.views[fit.view])).normalize().multiplyScalar(inMap?1.65:.53).add(controls.target);
    camera.zoom=1;camera.up.set(0,1,0);camera.lookAt(controls.target);
    resize();controls.update();camera.updateMatrixWorld();
  }
  function zoom(factor) {
    camera.zoom=clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom);
    camera.updateProjectionMatrix();cameraDirty=true;schedule();
  }
  function centerOn(point,span) {
    camera.position.sub(controls.target).add(point);
    controls.target.copy(point);
    camera.zoom=clamp((camera.top-camera.bottom)/span,controls.minZoom,controls.maxZoom);
    camera.updateProjectionMatrix();controls.update();cameraDirty=true;schedule();
  }
  controls.addEventListener('change',()=>{cameraDirty=true;schedule()});
  canvas.addEventListener('wheel',event=>{
    // The atlas is embedded in a scrolling page. A deliberate interaction arms its wheel.
    if(mode==='map'&&!mapActiveWheel)event.stopImmediatePropagation();
  },{capture:true,passive:true});
  let lastTouch=null,lastTouchFocus=-Infinity,lastMouseGroup=null,sameMouseSurface=true;
  canvas.addEventListener('dblclick',event=>{
    if(mode!=='map'||!map||event.button!==0||!sameMouseSurface||isMuscle(lastMouseGroup)||performance.now()-lastTouchFocus<450)return;
    const b=canvas.getBoundingClientRect(),hit=pickAt(event.clientX-b.left,event.clientY-b.top);
    if(hit)centerOn(hit.point,(camera.top-camera.bottom)/(camera.zoom*1.65));
  });
  bindSpecimen(canvas,{
    press(){mapActiveWheel=true;aim.hidden=true;},
    cancel(){lastTouch=null;lastMouseGroup=null;sameMouseSurface=false;},
    dragStart(){
      dragging=true;
      if(mode==='map'&&stillRatio>1.12)renderer.setPixelRatio(1.12);
      cameraDirty=true;schedule();
    },
    dragEnd(){
      if(renderer.getPixelRatio()!==stillRatio)renderer.setPixelRatio(stillRatio);
      dragging=false;cameraDirty=true;schedule();
    },
    tap:release
  });
  function release(event) {
    const b=canvas.getBoundingClientRect(),hit=pickAt(event.clientX-b.left,event.clientY-b.top);
    if(mode==='map'&&event.pointerType==='touch'){
      const now=performance.now();
      if(hit&&!isMuscle(hit.name)&&lastTouch?.name===hit.name&&now-lastTouch.time<340&&Math.hypot(event.clientX-lastTouch.x,event.clientY-lastTouch.y)<22){
        centerOn(hit.point,(camera.top-camera.bottom)/(camera.zoom*1.65));lastTouch=null;lastTouchFocus=now;return;
      }
      lastTouch={x:event.clientX,y:event.clientY,time:now,name:hit?.name};
      lastTouchFocus=now;
    }else if(mode==='map'){
      sameMouseSurface=hit?.name===lastMouseGroup;lastMouseGroup=hit?.name;
    }
    if(hit&&event.pointerType==='touch')tapFeedback();
    onPick(hit?.name||null,'surface');
  }
  addEventListener('atlas:language',()=>{cameraDirty=true;schedule();});
  const reticle=new THREE.Vector2(.5,.5);
  canvas.addEventListener('blur',()=>{aim.hidden=true;});
  canvas.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    mapActiveWheel=true;
    const d=.13;
    if(event.shiftKey && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      const pixels=8;
      reticle.x=clamp(reticle.x+(event.key==='ArrowLeft'?-pixels:event.key==='ArrowRight'?pixels:0)/width,.01,.99);
      reticle.y=clamp(reticle.y+(event.key==='ArrowUp'?-pixels:event.key==='ArrowDown'?pixels:0)/height,.01,.99);
    }else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
      const orbit=new THREE.Spherical().setFromVector3(new V().subVectors(camera.position,controls.target));
      orbit.theta+=(event.key==='ArrowLeft'?-d:event.key==='ArrowRight'?d:0);
      orbit.phi+=(event.key==='ArrowUp'?-d:event.key==='ArrowDown'?d:0);orbit.makeSafe();
      camera.position.setFromSpherical(orbit).add(controls.target);controls.update();
    }else if(event.key==='+'||event.key==='=')zoom(1.2);
    else if(event.key==='-')zoom(1/1.2);
    else if(event.key==='0'){reticle.set(.5,.5);reset();}
    else if(event.key==='Enter'||event.key===' '){onPick(pickAt(width*reticle.x,height*reticle.y)?.name||null,'surface');}
    else return;
    event.preventDefault();aim.style.left=reticle.x*100+'%';aim.style.top=reticle.y*100+'%';aim.hidden=false;
  });
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  let requestedMarks=[];
  return {
    setSection(index,keys,visible,opacity,options={}){
      ++mapTicket;mode='lesson';map?.leave();controls.enablePan=false;controls.zoomToCursor=false;
      inspected=null;practice=Boolean(options.practice);
      controls.minZoom=.65;controls.maxZoom=4;meshes.forEach(m=>m.visible=true);
      section=index;requestedMarks=keys;showMarks=visible;deltoid=opacity;reset();appearance();marksFor(keys);
    },
    setLabels(enabled){
      if(mode==='map'){mapLabels=enabled;cameraDirty=true;schedule();}
      else{showMarks=enabled;marksFor(requestedMarks);}
    },
    setColors(enabled){
      if(mode==='map'){if(mapColored!==enabled){mapColored=enabled;styleMap();}}
      else{colored=enabled;appearance();}
    },
    setOpacity(value){
      if(mode==='lesson'&&inspected==='deltoid')inspected=null;
      if(mode==='map'){if(isMuscle(mapEmphasis))mapEmphasis=null;mapMuscleOpacity=clamp(value,0,100);styleMap();}
      else{deltoid=value;appearance();}
    },
    async setMap(target='whole'){
      const ticket=++mapTicket;
      if(mode!=='map'){mapActiveWheel=false;mapSelection=null;mapEmphasis=null;marks=[];labelLayer.replaceChildren();}
      mode='map';region=target;
      const data=await ensureContext();
      if(mode!=='map'||ticket!==mapTicket)return data;
      controls.enablePan=true;controls.zoomToCursor=true;controls.minZoom=.55;controls.maxZoom=18;
      meshes.forEach(m=>m.visible=false);map.enter();styleMap();reset();onMapReady?.(data);
      return data;
    },
    setLayers(changes){
      let changed=false;
      for(const key of Object.keys(mapLayers))if(key in changes&&mapLayers[key]!==Boolean(changes[key])){
        mapLayers[key]=Boolean(changes[key]);changed=true;
      }
      if(!changed)return;
      const pick=map?.get(mapSelection);
      if(pick&&!mapLayers[pick.layer])mapSelection=null;
      const highlighted=map?.get(mapEmphasis);
      if(highlighted&&!mapLayers[highlighted.layer])mapEmphasis=null;
      styleMap();
    },
    selectStructure(group,{focus=false,peel=false}={}){
      const record=map?.get(group);
      if(!record||mode!=='map'||!mapLayers[record.layer])return null;
      if(peel&&record.layer==='muscles'){peeled.map.add(group);mapEmphasis=null;}else mapEmphasis=group;
      mapSelection=group;styleMap(true);
      if(focus){const fit=map.focus(group);centerOn(new V(...fit.target),fit.height);}
      return record;
    },
    inspectMuscle(id){
      if(mode!=='lesson'||practice||inspected===id)return;
      inspected=id;appearance();
    },
    hasNerveFocus(){return mode==='map'&&map?.get(mapEmphasis)?.layer==='nerves';},
    releaseNerveFocus(){
      if(!this.hasNerveFocus())return false;
      mapEmphasis=null;styleMap();return true;
    },
    clearSelection(){if(mapSelection!==null||mapEmphasis!==null){mapSelection=null;mapEmphasis=null;styleMap();}},
    isMuscle,
    transparentMuscles(){return mode==='lesson'&&practice?[]:[...peeled[mode]];},
    setMuscleTransparent(group,enabled){
      if((mode==='lesson'&&practice)||!isMuscle(group))return false;
      const set=peeled[mode];if(set.has(group)===Boolean(enabled))return false;
      if(enabled)set.add(group);else set.delete(group);
      if(mode==='lesson'&&group===inspected)inspected=null;
      if(mode==='map'&&group===mapEmphasis)mapEmphasis=null;
      if(mode==='map')styleMap();else appearance();return true;
    },
    restoreAllMuscles(){
      if((mode==='lesson'&&practice)||!peeled[mode].size)return false;
      peeled[mode].clear();if(mode==='map')styleMap();else appearance();return true;
    },
    getMapData(){return map?.data||{structures:[],regions:[]};},ensureContext,
    snapshot(){
      return {position:camera.position.toArray(),target:controls.target.toArray(),zoom:camera.zoom,
        peeled:[...peeled[mode]],layers:{...mapLayers},emphasis:mode==='map'?mapEmphasis:null};
    },
    restore(state){
      if(!state)return;
      if(Array.isArray(state.peeled)){
        for(const id of state.peeled)if(isMuscle(id))peeled[mode].add(id);
      }
      if(mode==='map'){
        if(state.emphasis===null||mapLayers[map?.get(state.emphasis)?.layer])mapEmphasis=state.emphasis;
        styleMap();
      }else appearance();
      const vector=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<100);
      if(!vector(state.position)||!vector(state.target)||!Number.isFinite(state.zoom))return;
      const p=new V(...state.position),t=new V(...state.target);
      if(p.distanceTo(t)<.001)return;
      controls.target.copy(t);camera.position.copy(p);
      camera.zoom=clamp(state.zoom,controls.minZoom,controls.maxZoom);
      camera.updateProjectionMatrix();controls.update();cameraDirty=true;schedule();
    },
    zoom,reset
  };
}
