import * as THREE from './vendor/three.module.min.js';
import { materialStyle, reliefBytes, reliefShader } from './render-palette.js';
import { tracePreview } from './render-section-preview.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import {createStudyReveal} from './viewer-study-reveal.js';
import {pickOriginalSurface} from './viewer-picking.js';

const V = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const rad = THREE.MathUtils.degToRad;
function planeAxes(normal) {
  const ref = Math.abs(normal.y) < .9 ? new V(0, 1, 0) : new V(0, 0, -1);
  const u = new V().crossVectors(ref, normal).normalize();
  return [u, new V().crossVectors(normal, u).normalize()];
}

function projectionRange(box, normal) {
  const lo = box[0], hi = box[1];
  const a = lo[0] * normal.x, b = hi[0] * normal.x;
  const c = lo[1] * normal.y, d = hi[1] * normal.y;
  const e = lo[2] * normal.z, f = hi[2] * normal.z;
  return [Math.min(a,b) + Math.min(c,d) + Math.min(e,f), Math.max(a,b) + Math.max(c,d) + Math.max(e,f)];
}

function partGeometry(buffer, part) {
  if(part.quantized){
    const count=part.vertexCount*3,[lo,hi]=part.bounds;
    const packed=new Uint16Array(buffer,part.positions,count),normals=new Int8Array(buffer,part.normals,count);
    const points=new Float32Array(count),normal16=new Int16Array(count);
    const step=hi.map((v,d)=>(v-lo[d])/65535);
    for(let i=0;i<count;i++){
      const d=i%3;points[i]=lo[d]+packed[i]*step[d];normal16[i]=Math.round(normals[i]*32767/127);
    }
    return {points,normals:normal16,indices:new Uint16Array(buffer,part.indices,part.indexCount)};
  }
  return {
    points: new Float32Array(buffer, part.positions, part.vertexCount * 3),
    normals: new Int16Array(buffer, part.normals, part.vertexCount * 3),
    indices: new Uint32Array(buffer, part.indices, part.indexCount),
  };
}

function pointInside(p, ring) {
  let inside = false;
  for (let i=0, j=ring.length-1; i<ring.length; j=i++) {
    const a=ring[i], b=ring[j];
    if ((a.y>p.y) !== (b.y>p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  return inside;
}

// Each intersection graph belongs to one anatomical part. Open contours remain visible as lines.
// Closed rings are nested before triangulation, so a lumen stays open when the source models it.
function slicePart(buffer, part, normal, offset, u, v, fill, lines) {
  const {points,indices} = partGeometry(buffer,part);
  const dist = new Float32Array(part.vertexCount);
  for (let i=0; i<dist.length; i++) {
    const s=i*3;
    dist[i]=normal.x*points[s]+normal.y*points[s+1]+normal.z*points[s+2]-offset;
  }
  const lookup=new Map(), nodes=[], edges=new Set();
  function crossing(a,b) {
    const t=dist[a]/(dist[a]-dist[b]);
    a*=3; b*=3;
    const x=points[a]+t*(points[b]-points[a]), y=points[a+1]+t*(points[b+1]-points[a+1]), z=points[a+2]+t*(points[b+2]-points[a+2]);
    // Quantize only for seam matching. The displayed vertices retain their original precision.
    const key=`${Math.round(x*2e6)},${Math.round(y*2e6)},${Math.round(z*2e6)}`;
    let id=lookup.get(key);
    if (id===undefined) { id=nodes.length; lookup.set(key,id); nodes.push({p:new V(x,y,z),adj:[]}); }
    return id;
  }
  for (let i=0; i<indices.length; i+=3) {
    const a=indices[i], b=indices[i+1], c=indices[i+2];
    const sa=dist[a]>=0, sb=dist[b]>=0, sc=dist[c]>=0;
    if (sa===sb && sb===sc) continue;
    const first=sa!==sb ? crossing(a,b) : crossing(b,c);
    const last=sc!==sa ? crossing(c,a) : crossing(b,c);
    if (first===last) continue;
    const key=first<last ? `${first}/${last}` : `${last}/${first}`;
    if (edges.has(key)) continue;
    edges.add(key); nodes[first].adj.push(last); nodes[last].adj.push(first);
    const p=nodes[first].p,q=nodes[last].p;
    lines.push(p.x,p.y,p.z,q.x,q.y,q.z);
  }
  const visited = new Uint8Array(nodes.length), rings=[];
  for (let start=0; start<nodes.length; start++) {
    if (visited[start]) continue;
    const component=[], queue=[start]; visited[start]=1;
    while(queue.length) {
      const n=queue.pop(); component.push(n);
      for(const k of nodes[n].adj) if(!visited[k]) {visited[k]=1; queue.push(k);}
    }
    if(component.length<3)continue;
    const irregular=component.filter(i=>nodes[i].adj.length!==2);
    if(irregular.length){
      // Tiny split seams can survive upstream coordinate quantization, particularly in ossicles.
      // Only close an otherwise single chain with two termini, within a size-relative 5 µm ceiling.
      const [a,b]=irregular;
      const longest=Math.max(...part.bounds[0].map((v,i)=>part.bounds[1][i]-v));
      const tolerance=Math.min(.000005,longest*.0012);
      if(irregular.length!==2 || nodes[a].adj.length!==1 || nodes[b].adj.length!==1 ||
        nodes[a].p.distanceToSquared(nodes[b].p)>tolerance*tolerance)continue;
      nodes[a].adj.push(b);nodes[b].adj.push(a);
    }
    const world=[],flat=[];
    let cur=start, prev=-1;
    do {
      const node=nodes[cur]; world.push(node.p); flat.push(new THREE.Vector2(node.p.dot(u),node.p.dot(v)));
      const next=node.adj[0]===prev ? node.adj[1] : node.adj[0]; prev=cur; cur=next;
    } while(cur!==start && world.length<=component.length);
    if(cur!==start) continue;
    const area=Math.abs(THREE.ShapeUtils.area(flat));
    if(area>1e-13) rings.push({world,flat,area,holes:[],depth:0});
  }
  rings.sort((a,b)=>b.area-a.area);
  for (let i=0; i<rings.length; i++) {
    const r=rings[i];
    for (let j=i-1; j>=0; j--) if(pointInside(r.flat[0],rings[j].flat)) {
      r.depth=rings[j].depth+1;
      if(r.depth%2) rings[j].holes.push(r);
      break;
    }
  }
  let filledArea=0;
  const outerSkin=/^(skin|skin of body)$/i.test(part.name);
  for(const r of rings) {
    if(r.depth%2) continue;
    // A plain outer skin mesh specifies a boundary, not a skin-filled body.
    if(outerSkin && !r.holes.length)continue;
    filledArea+=r.area-r.holes.reduce((sum,h)=>sum+h.area,0);
    const world=r.world.concat(...r.holes.map(h=>h.world));
    const tris=THREE.ShapeUtils.triangulateShape(r.flat,r.holes.map(h=>h.flat));
    for(const tri of tris) for(const index of tri) { const p=world[index]; fill.push(p.x,p.y,p.z); }
  }
  return filledArea;
}

function buildSection(chunks,{normal,offset,visible,version,epoch,preview,refined=[]}) {
  const detailed=new Set(refined);
  const n=new V(...normal), [u,v]=planeAxes(n), allowed=visible ? new Set(visible) : null;
  const pieces=[],lines=[],ranges=[];
  for(const chunk of chunks.values()) for(const p of chunk.parts) {
    if(!!chunk.detail!==detailed.has(p.id))continue;
    const buffer=chunk.buffer;
    if(allowed && !allowed.has(p.id)) continue;
    const [min,max]=projectionRange(p.bounds,n);
    if(min>=offset || max<=offset) continue;
    const vertices=[],lineStart=lines.length/3;
    if(preview){
      const geom=partGeometry(buffer,p);tracePreview(geom.points,geom.indices,n,offset,lines);
      if(lines.length/3>lineStart)ranges.push({id:p.id,first:0,count:0,lineStart,lineCount:lines.length/3-lineStart});
      continue;
    }
    const area=slicePart(buffer,p,n,offset,u,v,vertices,lines);
    if(lines.length/3>lineStart)pieces.push({id:p.id,area,vertices,lineStart,lineCount:lines.length/3-lineStart});
  }
  // Draw broad envelopes first so enclosed, independently modelled structures remain legible.
  pieces.sort((a,b)=>b.area-a.area || a.id.localeCompare(b.id));
  const fill=new Float32Array(pieces.reduce((total,p)=>total+p.vertices.length,0));let cursor=0;
  for(const p of pieces){fill.set(p.vertices,cursor);ranges.push({id:p.id,first:cursor/3,count:p.vertices.length/3,lineStart:p.lineStart,lineCount:p.lineCount});cursor+=p.vertices.length;}
  return {version,epoch,preview,offset,normal,ranges,fill,lines:new Float32Array(lines)};
}

if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope) {
  const chunks=new Map();
  self.onmessage=({data})=>{
    if(data.type==='chunk') { chunks.set(data.id,data); return; }
    if(data.type==='drop'){for(const id of data.ids)chunks.delete(id);return;}
    if(data.type==='clear') {chunks.clear();return;}
    try {
      const result=buildSection(chunks,data);
      self.postMessage(result,[result.fill.buffer,result.lines.buffer]);
    } catch(error) { self.postMessage({version:data.version,error:String(error)}); }
  };
}

const colorScratch=new THREE.Color(),previewLight=new THREE.Color(0xffedbc);
function paint(array,first,count,color) {
  const r=Math.round(255*color.r),g=Math.round(255*color.g),b=Math.round(255*color.b);
  for(let i=first*3,end=(first+count)*3;i<end;i+=3) {array[i]=r;array[i+1]=g;array[i+2]=b;}
}

// OBJ/glTF export can split vertices at shading seams on a continuous piece of bone.
// Reconcile normals only at coincident positions on that same part, retaining sharp ridges.
function weldBoneNormals(points,source,target,destination){
  const groups=new Map();
  for(let k=0;k<points.length;k+=3){
    const key=points[k]+','+points[k+1]+','+points[k+2],prev=groups.get(key);
    if(prev===undefined)groups.set(key,k);
    else if(Array.isArray(prev))prev.push(k);
    else groups.set(key,[prev,k]);
  }
  for(const group of groups.values()){
    if(!Array.isArray(group))continue;
    for(const k of group){
      let x=0,y=0,z=0;
      for(const j of group){
        const dot=source[k]*source[j]+source[k+1]*source[j+1]+source[k+2]*source[j+2];
        if(dot<.48*32767*32767)continue;
        x+=source[j];y+=source[j+1];z+=source[j+2];
      }
      const len=Math.hypot(x,y,z);if(!len)continue;
      const i=destination+k;target[i]=Math.round(32767*x/len);target[i+1]=Math.round(32767*y/len);target[i+2]=Math.round(32767*z/len);
    }
  }
}

function makeBatch(buffer,parts,mat) {
  const vertexCount=parts.reduce((n,p)=>n+p.vertexCount,0), indexCount=parts.reduce((n,p)=>n+p.indexCount,0);
  const pos=new Float32Array(vertexCount*3), norm=new Int16Array(vertexCount*3), color=new Uint8Array(vertexCount*3);
  const surface=new Uint8Array(vertexCount*2);
  const allIndices=new Uint32Array(indexCount), drawIndices=new Uint32Array(indexCount), ranges=[];
  let first=0,indexStart=0;
  for(const p of parts) {
    const geom=partGeometry(buffer,p);
    pos.set(geom.points,first*3); norm.set(geom.normals,first*3);
    if(p.system==='skeletal')weldBoneNormals(geom.points,geom.normals,norm,first*3);
    const roughness=Math.round(materialStyle(p).roughness*255);
    for(let i=first;i<first+p.vertexCount;i++)surface[i*2]=roughness;
    for(let j=0;j<p.indexCount;j++) allIndices[indexStart+j]=geom.indices[j]+first;
    ranges.push({p,first,indexStart}); first+=p.vertexCount;indexStart+=p.indexCount;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(norm,3,true));
  geometry.setAttribute('atlasRelief',new THREE.BufferAttribute(reliefBytes(pos,norm,allIndices),1,true));
  geometry.setAttribute('surfaceStyle',new THREE.BufferAttribute(surface,2,true).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(color,3,true).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(new THREE.BufferAttribute(drawIndices,1).setUsage(THREE.DynamicDrawUsage));
  geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,mat);
  const batch={mesh,geometry,color,ranges,allIndices,drawIndices,drawn:[],ghosts:[]}; mesh.userData.batch=batch; return batch;
}

function updateVisibility(batch,show,alphaFor) {
  let cursor=0; batch.drawn=[];const alphaGroups=new Map();
  clearGhosts(batch);
  for(const {p,indexStart} of batch.ranges) {
    if(!show(batch,p.id))continue;
    const alpha=alphaFor(p.id);
    if(alpha<=0)continue;
    if(alpha<1){
      if(!alphaGroups.has(alpha))alphaGroups.set(alpha,[]);
      alphaGroups.get(alpha).push({p,indexStart});continue;
    }
    batch.drawIndices.set(batch.allIndices.subarray(indexStart,indexStart+p.indexCount),cursor);
    cursor+=p.indexCount; batch.drawn.push({end:cursor,id:p.id});
  }
  batch.mesh.visible=cursor>0; batch.geometry.setDrawRange(0,cursor); batch.geometry.index.needsUpdate=true;
  for(const [alpha,ranges] of alphaGroups) {
    const geometry=new THREE.BufferGeometry(),indices=new Uint32Array(ranges.reduce((n,r)=>n+r.p.indexCount,0)),drawn=[];
    for(const name of ['position','normal','color','surfaceStyle','atlasRelief'])geometry.setAttribute(name,batch.geometry.attributes[name]);
    let end=0;
    for(const {p,indexStart} of ranges){indices.set(batch.allIndices.subarray(indexStart,indexStart+p.indexCount),end);end+=p.indexCount;drawn.push({end,id:p.id});}
    geometry.setIndex(new THREE.BufferAttribute(indices,1));geometry.boundingSphere=batch.geometry.boundingSphere;
    const mat=batch.mesh.material.clone();mat.clippingPlanes=batch.mesh.material.clippingPlanes;mat.transparent=true;mat.opacity=alpha;mat.depthWrite=false;
    mat.side=THREE.FrontSide; mat.onBeforeCompile=batch.mesh.material.onBeforeCompile;
    mat.customProgramCacheKey=batch.mesh.material.customProgramCacheKey;
    const depthMaterial=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:true,side:THREE.FrontSide,clippingPlanes:mat.clippingPlanes});
    const depth=new THREE.Mesh(geometry,depthMaterial);depth.renderOrder=3;
    const ghost={mesh:new THREE.Mesh(geometry,mat),depth,drawn};ghost.mesh.userData.batch=ghost;ghost.mesh.renderOrder=4;
    batch.ghosts.push(ghost);batch.mesh.parent.add(depth,ghost.mesh);
  }
}

// A shared depth prepass composites only the closest translucent surface. This avoids
// bright shells and crossed transparent faces where adjacent parts overlap on the screen.
function clearGhosts(batch){for(const g of batch.ghosts){g.depth.removeFromParent();g.depth.material.dispose();g.mesh.removeFromParent();for(const name of Object.keys(g.mesh.geometry.attributes))g.mesh.geometry.deleteAttribute(name);g.mesh.geometry.dispose();g.mesh.material.dispose();}batch.ghosts=[];}
function discardBatch(b){clearGhosts(b);b.mesh.removeFromParent();b.geometry.dispose();}
const DEFAULT_CUT={enabled:false,preset:'axial',position:0,tilt:25,yaw:35,flip:false,guide:true,sectionOnly:false};
const directions={'iso-superior':[-.34,.88,.36],front:[0,0,1],back:[0,0,-1],left:[1,0,0],right:[-1,0,0],top:[0,1,.00001],bottom:[0,-1,.00001],'iso-front-right':[-.75,.27,1],'iso-front-left':[.75,.27,1],'iso-back-right':[-.75,.27,-1],'iso-back-left':[.75,.27,-1]};
const viewNormals=Object.entries(directions).map(([key,xyz])=>[key,new V(...xyz).normalize()]);

// Camera-local X and Y describe the screen, while +Z points from specimen to observer.
// These labels use the subject's anatomical left/right, including in the flipped section view.
const bodyAxes=[['左','右'],['头','足'],['前','后']],rightHandAxes=[['尺','桡'],['近','远'],['掌','背']];
function orientationName(v,axes) {
  const components=[[v.x,...axes[0]],[v.y,...axes[1]],[v.z,...axes[2]]].sort((a,b)=>Math.abs(b[0])-Math.abs(a[0]));
  const largest=Math.abs(components[0][0]);
  return components.filter(c=>Math.abs(c[0])>largest*.55).map(c=>c[0]>0?c[1]:c[2]).join('');
}
function orientationWidget(host) {
  const box=document.createElement('div');box.setAttribute('role','img');
  box.style.cssText='position:absolute;left:9px;top:60%;transform:translateY(-50%);width:80px;z-index:1;pointer-events:none;text-align:center;color:#eff5ef;font:600 11px/15px system-ui,sans-serif;text-shadow:0 1px 3px #142425;background:#23383edb;border-radius:7px;padding:6px 1px';
  const top=document.createElement('div'),mid=document.createElement('div'),bottom=document.createElement('div'),facing=document.createElement('div');
  mid.style.cssText='display:grid;grid-template-columns:1fr 12px 1fr;align-items:center';
  facing.style.cssText='font-size:10px;color:#dcdfcf;margin-top:2px;font-weight:400';
  const left=document.createElement('span'),right=document.createElement('span'),center=document.createElement('span');center.textContent='✛';center.style.opacity='.65';
  mid.append(left,center,right);box.append(top,mid,bottom,facing);host.append(box);
  const east=new V(),north=new V(),front=new V();
  let previousLabels='',localize=()=>{};
  const compass={头:'H',足:'F',前:'A',后:'P',右:'R',左:'L',近:'Prox',远:'Dist',掌:'Pal',背:'Dor',桡:'Rad',尺:'Uln',上:'S',下:'I'};
  for(const node of [top,mid,bottom,facing])node.translate=false;
  const refresh=()=>localize();
  addEventListener('atlas:language',refresh);
  return {box,dispose(){removeEventListener('atlas:language',refresh);box.remove();},update(q,axes){
    east.set(1,0,0).applyQuaternion(q);north.set(0,1,0).applyQuaternion(q);front.set(0,0,1).applyQuaternion(q);
    const r=orientationName(east,axes),l=orientationName(east.negate(),axes),t=orientationName(north,axes),b=orientationName(north.negate(),axes),f=orientationName(front,axes);
    const labels=[r,l,t,b,f,axes===rightHandAxes].join('|');
    if(labels===previousLabels)return;
    previousLabels=labels;
    localize=()=>{
      const en=document.documentElement.lang==='en',name=s=>en?[...s].map(k=>compass[k]||k).join(''):s;
      top.textContent=name(t);bottom.textContent=name(b);left.textContent=name(l);right.textContent=name(r);
      facing.textContent=en?name(f)+' view':'从'+f+'侧看';
    };
    localize();
    const subject=axes===rightHandAxes?'右手':'人体';
    box.setAttribute('aria-label',`画面上方为${subject}${t}侧，下方为${b}侧，画面左方为${l}侧，右方为${r}侧。从${subject}${f}侧观察。`);
  }};
}

import {bindSpecimen, spring, tapFeedback, orbitButtons} from './study-input.js';

export function createViewer(host,{enableSections=true,hoverName=()=>'',onPick=()=>{},onCutChange=()=>{},onStatus=()=>{},onCameraChange=()=>{},onMeasureChange=()=>{},onLayerStatus=()=>{},onStudyReveal=()=>{}}={}) {
  const scene=new THREE.Scene(), renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  const fullPixelRatio=Math.min(window.devicePixelRatio||1,1.65);
  renderer.setPixelRatio(fullPixelRatio);renderer.localClippingEnabled=true;
  renderer.setClearColor(0x000000,0); renderer.outputColorSpace=THREE.SRGBColorSpace;
  const canvas=renderer.domElement;
  let viewportWidth=Math.max(1,host.clientWidth),viewportHeight=Math.max(1,host.clientHeight);
  canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;outline:none';
  canvas.setAttribute('aria-label','人体模型，方向键旋转，加减键缩放。按住 Shift 和方向键移动准星，回车选择。');
  const hover = document.createElement('span');
  hover.className='specimen-hover';hover.hidden=true;hover.setAttribute('aria-hidden','true');
  const aim = document.createElement('span');
  aim.className='specimen-aim';aim.hidden=true;aim.setAttribute('aria-hidden','true');
  host.append(hover,aim);
   canvas.tabIndex=0;host.append(canvas);
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.002,50);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=false; controls.rotateSpeed=.7;controls.zoomSpeed=.9;controls.minZoom=.25;controls.maxZoom=1500;
  const hemi=new THREE.HemisphereLight(0xf1f7ff,0x8796a8,.97);scene.add(hemi);
  const lamp=new THREE.DirectionalLight(0xfff6e9,2.24), rim=new THREE.DirectionalLight(0xcde8ff,1.26);scene.add(lamp,rim);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:0,side:THREE.DoubleSide});
  // Each mesh batch carries a material response and selection weight per vertex.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 surfaceStyle; varying vec2 atlasSurface;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n atlasSurface=surfaceStyle;');
    shader.fragmentShader='varying vec2 atlasSurface;\n'+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.30,.51),.32*atlasSurface.y);')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=atlasSurface.x;')
      .replace('#include <opaque_fragment>','float rim=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),3.0); outgoingLight+=atlasSurface.y*(0.012+0.19*rim)*vec3(.11,.51,.90);\n#include <opaque_fragment>');
    reliefShader(shader);
  };
  const clip=new THREE.Plane();
  const capMat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const edgeMat=new THREE.LineBasicMaterial({color:0x453c35,transparent:true,opacity:.55,depthWrite:false});
  const cap=new THREE.Mesh(new THREE.BufferGeometry(),capMat), outline=new THREE.LineSegments(new THREE.BufferGeometry(),edgeMat);
  cap.visible=outline.visible=false; cap.renderOrder=1;outline.renderOrder=2;scene.add(cap,outline);
  const guideGeo=new THREE.BufferGeometry().setFromPoints(Array.from({length:4},()=>new V()));
  const guide=new THREE.LineLoop(guideGeo,new THREE.LineBasicMaterial({color:0xa5d8cc,transparent:true,opacity:.82,depthTest:false}));
  guide.renderOrder=3; guide.visible=false;guide.frustumCulled=false;scene.add(guide);
  const handle=document.createElement('button');handle.type='button';handle.textContent='↕';handle.title='拖动移动切面，方向键微调';handle.setAttribute('aria-label','拖动移动切面');
  handle.style.cssText='display:none;position:absolute;z-index:3;transform:translate(-50%,-50%);width:28px;height:28px;border-radius:50%;border:1px solid #e9f2e1;background:#385850;color:white;cursor:ns-resize;touch-action:none;font:600 15px sans-serif;padding:0;box-shadow:0 1px 5px #17382a30';
  if(window.matchMedia('(pointer: coarse)').matches){handle.style.width='44px';handle.style.height='44px';}
  if(getComputedStyle(host).position==='static') host.style.position='relative';host.append(handle);
  const sectionFeedback=document.createElement('div');sectionFeedback.hidden=true;
  sectionFeedback.style.cssText='position:absolute;left:50%;bottom:78px;transform:translateX(-50%);z-index:2;padding:4px 9px;border-radius:5px;white-space:nowrap;pointer-events:none;color:#f3f2da;background:#253a3ee8;font:12px/1.4 system-ui;font-variant-numeric:tabular-nums';
  host.append(sectionFeedback);
  const materialCredit=document.createElement('small');materialCredit.hidden=true;materialCredit.className='section-material-source';
  materialCredit.style.cssText='position:absolute;bottom:128px;left:16px;max-width:calc(100% - 32px);pointer-events:none;color:#eff3e8;background:#21383ce3;padding:3px 7px;border-radius:4px;font:10px/1.5 system-ui;z-index:1';
  host.append(materialCredit);
  let sectionMode='flat',native=null,nativeAbort=null,ctWindow='tissue';
  const orientation=orientationWidget(host);
  let axes=bodyAxes;
  let rulerMode=null,rulerPoints=[],rulerValue=null;
  const ruler=document.createElement('canvas');ruler.ariaLabel='三维测量标记';ruler.hidden=true;
  ruler.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
  host.append(ruler);
  const rulerCtx=ruler.getContext('2d');
  function getMeasure(){return {mode:rulerMode,points:rulerPoints.map(p=>({id:p.id,world:p.world.toArray()})),value:rulerValue,unit:rulerMode==='angle'?'°':'mm'};}
  function updateCursor(){canvas.style.cursor=pickArmed||rulerMode?'crosshair':dragMode?'ns-resize':'';}
  function setMeasure(mode){
    if(mode)setStudyReveal(null);
    rulerMode=mode==='angle'||mode==='distance'?mode:null;rulerPoints=[];rulerValue=null;
    if(rulerMode&&pickArmed)setCutPick(false);if(rulerMode&&dragMode)setCutDrag(false);
    updateCursor();onMeasureChange(getMeasure());requestRender();
  }
  function measurePoint(hit){
    const needed=rulerMode==='angle'?3:2;
    if(rulerPoints.length===needed){rulerPoints=[];rulerValue=null;}
    if(rulerPoints.some(p=>p.world.distanceToSquared(hit.point)<1e-12))return;
    rulerPoints.push({id:hit.id,world:hit.point.clone()});
    if(rulerPoints.length===needed){
      const [a,b,c]=rulerPoints.map(p=>p.world);
      rulerValue=needed===2?a.distanceTo(b)*1000:THREE.MathUtils.radToDeg(a.clone().sub(b).angleTo(c.clone().sub(b)));
    }
    onMeasureChange(getMeasure());requestRender();
  }
  function drawMeasurement(){
    const empty=rulerPoints.length===0;if(ruler.hidden!==empty)ruler.hidden=empty;if(empty)return;
    const w=viewportWidth,h=viewportHeight,dpr=renderer.getPixelRatio();
    if(ruler.width!==Math.round(w*dpr)||ruler.height!==Math.round(h*dpr)){ruler.width=Math.round(w*dpr);ruler.height=Math.round(h*dpr);}
    rulerCtx.setTransform(dpr,0,0,dpr,0,0);rulerCtx.clearRect(0,0,w,h);
    const vertices=rulerPoints.map(p=>{const v=p.world.clone().project(camera);return [(v.x+1)*w/2,(1-v.y)*h/2]});
    rulerCtx.beginPath();vertices.forEach(([x,y],i)=>i?rulerCtx.lineTo(x,y):rulerCtx.moveTo(x,y));
    rulerCtx.lineWidth=3.5;rulerCtx.strokeStyle='#193e44';rulerCtx.stroke();rulerCtx.lineWidth=1.5;rulerCtx.strokeStyle='#f6e6a4';rulerCtx.stroke();
    for(const [i,[x,y]] of vertices.entries()){rulerCtx.beginPath();rulerCtx.arc(x,y,4.5,0,2*Math.PI);rulerCtx.fillStyle='#ffe5a0';rulerCtx.fill();rulerCtx.lineWidth=1.5;rulerCtx.strokeStyle='#293d36';rulerCtx.stroke();
      rulerCtx.font='600 12px system-ui';rulerCtx.fillStyle='#fffbe3';rulerCtx.lineWidth=3;rulerCtx.strokeText(String(i+1),x+8,y-5);rulerCtx.fillText(String(i+1),x+8,y-5);}
    if(rulerValue!==null){
      const [x,y]=rulerMode==='angle'?vertices[1]:[(vertices[0][0]+vertices[1][0])/2,(vertices[0][1]+vertices[1][1])/2];
      const txt=rulerValue.toFixed(rulerMode==='angle'?1:2)+(rulerMode==='angle'?'°':' mm'),len=rulerCtx.measureText(txt).width;
      const px=clamp(x+8,3,Math.max(3,w-len-18)),py=clamp(y+8,3,Math.max(3,h-25));
      rulerCtx.fillStyle='#21383c';rulerCtx.fillRect(px,py,len+14,21);rulerCtx.fillStyle='#f9eab6';rulerCtx.fillText(txt,px+7,py+15);
    }
  }
  const scale=document.createElement('div');scale.className='anatomical-scale';scale.setAttribute('role','img');
  scale.style.cssText='position:absolute;left:18px;bottom:82px;z-index:1;pointer-events:none;color:#f1f3e8;background:#253a3ebd;padding:3px 7px 6px;border-radius:4px;font:11px/1.25 system-ui;text-align:center;font-variant-numeric:tabular-nums';
  const scaleLabel=document.createElement('span'),bar=document.createElement('div');
  bar.style.cssText='height:5px;border:1px solid currentColor;border-top:0';scale.append(scaleLabel,bar);host.append(scale);
  let previousScale=0,previousScaleWidth=0;
  function updateScale(){
    const pxPerMm=viewportHeight*camera.zoom/(viewSpan*1000);
    if(pxPerMm===previousScale&&viewportWidth===previousScaleWidth)return;
    if(!Number.isFinite(pxPerMm)||pxPerMm<=0)return;
    previousScale=pxPerMm;previousScaleWidth=viewportWidth;
    const targetMm=Math.min(100,viewportWidth*.21)/pxPerMm,unit=10**Math.floor(Math.log10(targetMm));
    const useful=[5,2,1].find(m=>m*unit<=targetMm)||1,mm=useful*unit,label=mm>=10?(mm/10)+' cm':Number(mm.toPrecision(3))+' mm';
    if(scaleLabel.textContent!==label){scaleLabel.textContent=label;scale.setAttribute('aria-label','比例尺 '+label);}
    bar.style.width=(mm*pxPerMm)+'px';
  }
  const styles=new Map(),manualColors=new Map(),aliases=new Map();
  let contextIds=null,contextMode='fade',scopeBounds=null,pickArmed=false;
  let dragMode=false,cutPrecision=false,interacting=false,interactionChanged=false,drag=null,dragFrame=0;
  let previewEpoch=0,previewFrames=0,displayedOffset=null,displayedPreview=false,settling=false;
  let detailIds=new Set(),detailRequest=0,detailAbort=null,nextWorkerChunk=0,nextManifestKey=0;
  const manifestKeys=new WeakMap();
  const batches=[], records=new Map(),opacity=new Map(),planeNormal=new V(),handleAnchor=new V(),fullBox=new THREE.Box3();
  let bounds=[[-.5,0,-.25],[.5,1.8,.25]], span=1.95, viewSpan=span, frame=0, colorMode='natural', selected=null, allowed=null;
  let cut={...DEFAULT_CUT}, distance=0, sectionRanges=[], version=0, busy=false, timer=0, disposed=false, guideReady=false;
  function included(id){return (!allowed||allowed.has(id))&&alphaFor(id)>0;}
  let loadVisibleChunks=null;
  function showPart(id){
    if(!included(id))return false;
    const twins=aliases.get(id);if(!twins)return true;
    if(twins.includes(selected)&&included(selected))return id===selected;
    return id===(twins.find(k=>detailIds.has(k)&&included(k))??twins.find(included));
  }
  function drawnIn(batch,id){return showPart(id) && !!batch.detail===detailIds.has(id);}
  let peeledMuscles=new Set();
  let revealedId=null,studyReveal=null;
  function alphaFor(id){
    const alpha=Math.min(opacity.get(id)??1,peeledMuscles.has(id)?.15:1,studyReveal?.covered.has(id)?.19:1);
    return contextIds&&!contextIds.has(id)?Math.min(alpha,contextMode==='hide'?0:.15):alpha;
  }
  function updateBatchVisibility(b){updateVisibility(b,drawnIn,alphaFor);}
  function setStudyReveal(id,draw=true){
    if(id===revealedId&&(id===null||studyReveal))return;
    const changed=new Set(studyReveal?.covered);studyReveal?.dispose();studyReveal=null;revealedId=id;
    if(id){
      // A restored camera may not have had its first render yet. Trace from the
      // correct view even when the rest of the scene is waiting on rAF.
      camera.updateMatrixWorld(true);
      // Recreate solid pick proxies before tracing the next structure. Manual
      // translucency and individually peeled muscles keep their existing state.
      for(const b of batches)if(b.ranges.some(r=>changed.has(r.p.id)))updateBatchVisibility(b);
      for(const b of batches){
        if(!!b.detail!==detailIds.has(id))continue;
        const range=b.ranges.find(r=>r.p.id===id);if(!range)continue;
        studyReveal=createStudyReveal(range.p,b,range,batches,camera,scene,colorFor(range.p));
        for(const k of studyReveal.covered)changed.add(k);break;
      }
    }
    if(studyReveal){host.dataset.guidedStructure=id;host.dataset.guidedMuscles=String(studyReveal.covered.size)}
    else{delete host.dataset.guidedStructure;delete host.dataset.guidedMuscles}
    if(draw){
      for(const b of batches)if(b.ranges.some(r=>changed.has(r.p.id)))updateBatchVisibility(b);
      onStudyReveal(studyReveal?id:null);requestRender();
    }
  }
  function colorFor(p){return manualColors.get(p.id)??(colorMode==='natural'?p.studyColor:null)??styles.get(p.id)?.[colorMode]??'#b5b8ae';}
  const cutAnchor=new V(0,.9,0);
  let fitOnResize=true,appliedSectionVersion=-1,frameNextSection=false,travel=null,savedSectionCamera=null;
  const lastEye=new V(Infinity,Infinity,Infinity),lastTarget=new V(),lastUp=new V();
  let lastZoom=0,lastHeight=0,lastSpan=0;
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function getCameraState(){
    const offset=camera.position.clone().sub(controls.target).normalize();
    const view=viewNormals.find(([,v])=>offset.dot(v)>.9995)?.[0]||'custom';
    return {position:camera.position.toArray(),target:controls.target.toArray(),up:camera.up.toArray(),zoom:camera.zoom,view,orientation:orientationName(offset,axes),mmPerPixel:viewSpan*1000/(viewportHeight*camera.zoom)};
  }
  function navigate(center,direction,zoom,animate=true,distance=Math.max(3,span*2)){
    if(revealedId)setStudyReveal(null);
    const target=center.clone(),to=direction.clone().normalize(),finiteZoom=clamp(zoom,controls.minZoom,controls.maxZoom);
    if(!animate||reduceMotion.matches){
      travel=null;controls.target.copy(target);camera.position.copy(target).addScaledVector(to,distance);camera.zoom=finiteZoom;
      camera.updateProjectionMatrix();controls.update();requestRender();return;
    }
    const orbit = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const goal = new THREE.Spherical().setFromVector3(to);
    const theta = orbit.theta + Math.atan2(Math.sin(goal.theta-orbit.theta), Math.cos(goal.theta-orbit.theta));
    travel = {
      time:performance.now(), target, to, distance, zoom:finiteZoom, theta, phi:goal.phi,
      orbit, velocity:travel?.velocity || Array(7).fill(0), end:performance.now()+440
    };
    requestRender();
  }
  function animateCamera(time){
    if(!travel)return;
    const t=travel, dt=Math.max(0,time-t.time)/1000;
    t.time=Math.max(time,t.time);
    const done=time>=t.end||reduceMotion.matches;
    function advance(index,value,target){
      if(done)return target;
      const [next,velocity]=spring(value,target,t.velocity[index],dt);
      t.velocity[index]=velocity;
      return next;
    }
    const center=controls.target;
    center.set(advance(0,center.x,t.target.x),advance(1,center.y,t.target.y),advance(2,center.z,t.target.z));
    t.orbit.theta=advance(3,t.orbit.theta,t.theta);
    t.orbit.phi=advance(4,t.orbit.phi,t.phi);
    t.orbit.radius=Math.max(.001,advance(5,t.orbit.radius,t.distance));
    camera.position.setFromSpherical(t.orbit.makeSafe()).add(center);
    camera.zoom=clamp(Math.exp(advance(6,Math.log(camera.zoom),Math.log(t.zoom))),controls.minZoom,controls.maxZoom);
    camera.updateProjectionMatrix();controls.update();
    if(done)travel=null;else requestRender();
  }
  function restoreCameraState(state,{animate=false}={}){
    if(!state || ![state.position,state.target].every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)) || !(state.zoom>0&&Number.isFinite(state.zoom)))return false;
    const center=new V(...state.target),delta=new V(...state.position).sub(center);if(delta.length()<1e-7)return false;
    if(state.up?.length===3 && state.up.every(Number.isFinite))camera.up.fromArray(state.up).normalize();
    fitOnResize=false;navigate(center,delta,state.zoom,animate,delta.length());return true;
  }
  controls.addEventListener('start',()=>{travel=null;fitOnResize=false;});
  const worker=enableSections?new Worker(new URL('./viewer.js',import.meta.url),{type:'module'}):null;
  function requestRender(){if(!frame && !disposed)frame=requestAnimationFrame(render);}
  function projectHandle(){
    if(!guide.visible || !guideReady){if(handle.style.display!=='none')handle.style.display='none';return;}
    const p=handleAnchor.clone().project(camera), w=viewportWidth,h=viewportHeight;
    handle.style.display='';handle.style.left=`${clamp((p.x+1)*w/2,18,Math.max(18,w-18))}px`;handle.style.top=`${clamp((1-p.y)*h/2,18,Math.max(18,h-18))}px`;
    const q=handleAnchor.clone().add(planeNormal).project(camera),angle=Math.atan2(-(q.y-p.y)*h,(q.x-p.x)*w)*180/Math.PI;
    const headOn=Math.hypot((q.x-p.x)*w,(q.y-p.y)*h)<1;
    handle.style.transform='translate(-50%,-50%) rotate('+(headOn?0:angle+90)+'deg)';
    handle.style.cursor=headOn||Math.abs((q.y-p.y)*h)>Math.abs((q.x-p.x)*w)?'ns-resize':'ew-resize';
  }
  const orbitPad=orbitButtons(document.querySelector('.viewtools'),camera,controls,requestRender,()=>{
    if(cut.enabled||rulerMode||disposed)return false;
    travel=null;fitOnResize=false;return true;
  });
  function render(time){
    frame=0;animateCamera(time);orbitPad.tick(time);
    native?.setView?.(camera,controls.target);
    if(native&&sectionMode==='native'){cap.visible=false;outline.visible=false;}
    material.visible=!cut.sectionOnly;
    for(const batch of batches)for(const ghost of batch.ghosts){
      ghost.mesh.material.visible=material.visible;ghost.depth.visible=material.visible;
    }
    const dir=camera.position.clone().sub(controls.target).normalize();
    const east=new V(1,0,0).applyQuaternion(camera.quaternion), up=new V(0,1,0).applyQuaternion(camera.quaternion);
    lamp.position.copy(dir).addScaledVector(east,-.82).addScaledVector(up,1.11);rim.position.copy(dir).multiplyScalar(-.48).addScaledVector(east,1.14).addScaledVector(up,.56);
    const [backmost,frontmost]=projectionRange(bounds,dir),eye=camera.position.dot(dir);
    const near=Math.max(.001,eye-frontmost-.015),far=Math.max(near+.02,eye-backmost+.015);
    if(near!==camera.near||far!==camera.far){camera.near=near;camera.far=far;camera.updateProjectionMatrix();}
    renderer.render(scene,camera);projectHandle();orientation.update(camera.quaternion,axes);updateScale();drawMeasurement();
    if(!lastEye.equals(camera.position)||!lastTarget.equals(controls.target)||!lastUp.equals(camera.up)||lastZoom!==camera.zoom||lastHeight!==viewportHeight||lastSpan!==viewSpan){
      lastEye.copy(camera.position);lastTarget.copy(controls.target);lastUp.copy(camera.up);lastZoom=camera.zoom;lastHeight=viewportHeight;lastSpan=viewSpan;onCameraChange(getCameraState());
    }
  }
  function resize(){
    const w=viewportWidth=Math.max(1,host.clientWidth),h=viewportHeight=Math.max(1,host.clientHeight);
    renderer.setSize(w,h,false); const half=viewSpan/2, aspect=w/h;
    camera.top=half;camera.bottom=-half;camera.left=-half*aspect;camera.right=half*aspect;camera.updateProjectionMatrix();requestRender();
  }
  const resizeObserver=new ResizeObserver(()=>fitOnResize?fitFull():resize());resizeObserver.observe(host);controls.addEventListener('change',requestRender);
  function placeCamera(name='front',center=travel?.target||controls.target,animate=true){
    camera.up.set(0,1,0);navigate(center,new V(...(directions[name]||directions.front)),travel?.zoom||camera.zoom,animate);
  }
  function fitFull(){
    fitOnResize=true;
    const center=new V().fromArray(bounds[0]).lerp(new V().fromArray(bounds[1]),.5);
    const h=Math.max(1,host.clientHeight),w=Math.max(1,host.clientWidth);
    // The header and status bar have their own space outside this viewport.
    const topPad=Math.min(h*.08,w<600?42:34),bottomPad=Math.min(h*.10,w<600?56:44);
    const sidePad=Math.min(w*.08,45),dy=bounds[1][1]-bounds[0][1],dx=bounds[1][0]-bounds[0][0];
    const unitsPerPx=Math.max(dy/Math.max(1,h-topPad-bottomPad),dx/Math.max(1,w-sidePad*2),.000001);
    span=viewSpan=h*unitsPerPx;center.y+=(topPad-bottomPad)*unitsPerPx/2;
    camera.zoom=1;travel=null;resize();placeCamera('front',center,false);
  }
  function colorizeBatch(b,only){
    const surface=b.geometry.attributes.surfaceStyle,color=b.geometry.attributes.color;
    let changed=false;
    for(const {p,first} of b.ranges){
      if(only&&!only.has(p.id))continue;
      changed=true;paint(b.color,first,p.vertexCount,colorScratch.set(colorFor(p)));
      for(let i=first;i<first+p.vertexCount;i++)surface.array[i*2+1]=p.id===selected?255:0;
      if(only){color.addUpdateRange(first*3,p.vertexCount*3);surface.addUpdateRange(first*2,p.vertexCount*2);}
    }
    if(changed){
      if(!only){color.clearUpdateRanges();surface.clearUpdateRanges();color.addUpdateRange(0,color.array.length);surface.addUpdateRange(0,surface.array.length);}
      color.needsUpdate=true;surface.needsUpdate=true;
    }
  }
  function colorizeCap(){
    const attr=cap.geometry.attributes.color;if(!attr)return;
    const edge=outline.geometry.attributes.color;
    for(const range of sectionRanges){
      const p=records.get(range.id);if(!p)continue;
      colorScratch.set(colorFor(p));paint(attr.array,range.first,range.count,colorScratch);
      if(edge)paint(edge.array,range.lineStart,range.lineCount,colorScratch.lerp(previewLight,.22));
    }
    if(edge)edge.needsUpdate=true;
    attr.needsUpdate=true;
  }
  function applySection(data){
    if(data.error){onStatus('断面轮廓生成失败：'+data.error);return;}
    if(!data.preview){appliedSectionVersion=data.version;settling=false;}else previewFrames++;
    displayedOffset=data.offset;displayedPreview=!!data.preview;
    const g=new THREE.BufferGeometry(),edge=new THREE.BufferGeometry();sectionRanges=data.ranges;
    g.setAttribute('position',new THREE.BufferAttribute(data.fill,3));g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(data.fill.length),3,true));
    edge.setAttribute('position',new THREE.BufferAttribute(data.lines,3));
    if(data.preview)edge.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(data.lines.length),3,true));
    cap.geometry.dispose();outline.geometry.dispose();cap.geometry=g;outline.geometry=edge;
    cap.visible=cut.enabled && data.fill.length>0;outline.visible=cut.enabled && data.lines.length>0;colorizeCap();
    if(edgeMat.vertexColors!==!!data.preview){edgeMat.vertexColors=!!data.preview;edgeMat.needsUpdate=true;}
    edgeMat.color.setHex(data.preview?0xffffff:0x453c35);edgeMat.opacity=data.preview?.95:.55;
    updateSectionFeedback();
    if(!data.preview && frameNextSection && cut.sectionOnly && data.version===version && (outline.visible||native&&scopeBounds)){frameSection();frameNextSection=false;}
    requestRender();
  }
  function sendSection(){
    if(!worker || busy || !cut.enabled || !batches.length || disposed)return;
    if(native&&sectionMode==='native'&&interacting&&!frameNextSection)return;
    const visible=[...(allowed||records.keys())].filter(id=>showPart(id)&&alphaFor(id)>=1);
    busy=true;worker.postMessage({type:'slice',version,epoch:previewEpoch,preview:interacting,normal:planeNormal.toArray(),offset:distance,visible,refined:[...detailIds]});
  }
  if(worker)worker.onmessage=({data})=>{
    busy=false;
    const recentOutline=interacting&&cut.sectionOnly&&data.preview&&data.epoch===previewEpoch&&data.normal?.every((n,i)=>Math.abs(n-planeNormal.getComponent(i))<1e-8);
    if(cut.enabled && (data.version===version || recentOutline))applySection(data);
    if(data.version!==version)sendSection();
  };
  if(worker)worker.onerror=()=>{busy=false;onStatus('截面计算未能启动，请从本机启动器重新打开。');};
  function updateSectionFeedback(){
    if(native&&sectionMode==='native'){sectionFeedback.hidden=true;return;}
    const waiting=cut.enabled&&(interacting&&interactionChanged||settling);
    sectionFeedback.hidden=!waiting;if(!waiting)return;
    const lo=projectionRange(scopeBounds||bounds,planeNormal)[0];
    const at=val=>((val-lo)*1000).toFixed(1)+' mm';
    if(cut.sectionOnly&&(outline.visible||cap.visible)&&displayedOffset!==null)
      sectionFeedback.textContent='断面 '+at(displayedOffset)+' · 目标 '+at(distance);
    else sectionFeedback.textContent=(interacting?'切面 ':'正在生成断面 ')+at(distance);
  }
  function refreshSection(movingPlane=false){
    version++;
    if(!movingPlane){previewEpoch++;if(native)syncNativeVisible();}
    if(interacting)interactionChanged=true;
    if(!(movingPlane&&interacting&&cut.sectionOnly)){cap.visible=outline.visible=false;}
    updateSectionFeedback();
    if(cut.enabled && !busy && !timer)timer=setTimeout(()=>{timer=0;sendSection();},interacting?0:12);
    if(!cut.enabled){clearTimeout(timer);timer=0;}
    requestRender();
  }
  function updatePlane(keepAnchor=false,movingPlane=false){
    if(cut.preset==='coronal') planeNormal.set(0,0,1);
    else if(cut.preset==='sagittal') planeNormal.set(1,0,0);
    else if(cut.preset==='oblique') {const t=rad(cut.tilt), y=rad(cut.yaw);planeNormal.set(Math.cos(t)*Math.sin(y),Math.sin(t),Math.cos(t)*Math.cos(y));}
    else planeNormal.set(0,1,0);
    const [lo,hi]=projectionRange(scopeBounds||bounds,planeNormal);
    if(keepAnchor)cut.position=clamp(2*(cutAnchor.dot(planeNormal)-lo)/Math.max(1e-8,hi-lo)-1,-1,1);
    distance=THREE.MathUtils.lerp(lo,hi,(cut.position+1)/2);
    cutAnchor.addScaledVector(planeNormal,distance-cutAnchor.dot(planeNormal));
    // Three.js keeps the positive side. Axial defaults to retaining the lower body.
    clip.normal.copy(planeNormal).multiplyScalar(cut.flip?1:-1);clip.constant=cut.flip?-distance:distance;
    const doClip=!!material.clippingPlanes?.length;
    if(cut.enabled!==doClip) {
      material.clippingPlanes=cut.enabled?[clip]:null;material.needsUpdate=true;
      for(const b of batches)for(const g of b.ghosts){g.mesh.material.clippingPlanes=material.clippingPlanes;g.mesh.material.needsUpdate=true;g.depth.material.clippingPlanes=material.clippingPlanes;g.depth.material.needsUpdate=true;}
    }
    guide.visible=cut.enabled && cut.guide;
    native?.setPlane({enabled:cut.enabled&&sectionMode==='native',normal:planeNormal.toArray(),distance,flip:cut.flip,preset:cut.preset});
    updateSectionSource();
    const [u,v]=planeAxes(planeNormal), [u0,u1]=projectionRange(scopeBounds||bounds,u),[v0,v1]=projectionRange(scopeBounds||bounds,v);
    const coords=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]], attr=guide.geometry.attributes.position;
    const center=planeNormal.clone().multiplyScalar(distance);
    coords.forEach(([a,b],i)=>{const p=center.clone().addScaledVector(u,a).addScaledVector(v,b);attr.setXYZ(i,p.x,p.y,p.z);});
    handleAnchor.copy(center).addScaledVector(u,u1).addScaledVector(v,(v0+v1)/2);
    attr.needsUpdate=true;guideReady=true;refreshSection(movingPlane);
  }
  function setCut(settings={}){
    const wasOnly=cut.sectionOnly,enteringOnly=settings.sectionOnly && !wasOnly,changedPreset=settings.preset!==undefined&&settings.preset!==cut.preset;
    const turnedOver=settings.flip!==undefined&&settings.flip!==cut.flip;
    if(enteringOnly)savedSectionCamera=getCameraState();
    const changedDirection=['preset','yaw','tilt'].some(k=>settings[k]!==undefined && settings[k]!==cut[k]);
    const isPoint=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
    const restoringAnchor=isPoint(settings.anchor);
    if(restoringAnchor){
      cutAnchor.fromArray(settings.anchor);
      if(settings.scope==='body')scopeBounds=null;
      else if(settings.scope==='local'&&Array.isArray(settings.scopeBounds)&&settings.scopeBounds.length===2&&settings.scopeBounds.every(isPoint))scopeBounds=settings.scopeBounds.map(v=>v.slice());
    }
    for(const key of Object.keys(DEFAULT_CUT))if(settings[key]!==undefined)cut[key]=settings[key];
    if(typeof settings.dragMode==='boolean'&&settings.enabled!==false){dragMode=settings.dragMode;updateCursor();}
    cut.position=clamp(Number(cut.position)||0,-1,1);cut.tilt=clamp(Number(cut.tilt)||0,-90,90);cut.yaw=clamp(Number(cut.yaw)||0,-180,180);
    if(!cut.enabled){cut.sectionOnly=false;pickArmed=dragMode=false;endCutInteraction();updateCursor();}
    if(!cut.sectionOnly)frameNextSection=false;
    else if(enteringOnly||changedPreset)frameNextSection=true;
    syncGestures();
    const sliding=interacting&&!restoringAnchor&&!changedDirection&&!turnedOver&&settings.position!==undefined;
    updatePlane(restoringAnchor || (changedDirection && settings.position===undefined),sliding);
    if(cut.sectionOnly){
      if(enteringOnly||changedDirection||turnedOver||restoringAnchor)faceSection();
      else{const shift=clip.projectPoint(controls.target,new V()).sub(controls.target);controls.target.add(shift);camera.position.add(shift);controls.update();}
    }else if(wasOnly&&savedSectionCamera){restoreCameraState(savedSectionCamera);savedSectionCamera=null;}
    onCutChange(getCut());
  }
  function getCut(){return {...cut,distanceMm:distance*1000,normal:planeNormal.toArray(),anchor:cutAnchor.toArray(),rangeMm:projectionRange(scopeBounds||bounds,planeNormal).map(v=>v*1000),scope:scopeBounds?'local':'body',scopeBounds:scopeBounds?.map(v=>v.slice())||null,pickArmed,dragMode,interacting};}
  function setCutScope(ids){
    const box=ids?partsBox(ids):null;scopeBounds=box&&!box.isEmpty()?[box.min.toArray(),box.max.toArray()]:null;
    if(scopeBounds)box.getCenter(cutAnchor);updatePlane(true);if(cut.sectionOnly)faceSection();onCutChange(getCut());
  }
  function setCutBounds(value){
    if(value==null){setCutScope(null);return true;}
    if(!Array.isArray(value)||value.length!==2||!value.every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))||value[0].some((v,i)=>v>=value[1][i]))return false;
    scopeBounds=value.map(v=>v.slice());cutAnchor.fromArray(value[0]).lerp(new V(...value[1]),.5);
    updatePlane(true);if(cut.sectionOnly)faceSection();onCutChange(getCut());return true;
  }
  function stepCut(mm){const [lo,hi]=projectionRange(scopeBounds||bounds,planeNormal);setCut({enabled:true,position:cut.position+2*mm/(1000*Math.max(.00001,hi-lo))});}
  function setCutPick(flag){if(flag&&rulerMode)setMeasure(null);if(flag&&dragMode)setCutDrag(false);pickArmed=!!flag;updateCursor();onCutChange(getCut());}
  function syncGestures(){
    controls.enableRotate=!cut.sectionOnly;
    controls.mouseButtons.LEFT=dragMode||drag?-1:cut.sectionOnly?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;
    controls.touches.ONE=dragMode?-1:cut.sectionOnly?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;
  }
  function setCutDrag(flag){
    if(!flag)endCutInteraction();else{if(pickArmed)setCutPick(false);if(rulerMode)setMeasure(null);}
    dragMode=!!flag;syncGestures();updateCursor();
    if(flag&&!cut.enabled)setCut({enabled:true});else onCutChange(getCut());
  }
  function beginCutInteraction(){if(cut.enabled&&!interacting){interacting=true;interactionChanged=false;previewEpoch++;travel=null;}}
  function endCutInteraction(){
    flushDrag();drag=null;syncGestures();
    if(!interacting)return;
    interacting=false;previewEpoch++;
    if(interactionChanged&&cut.enabled){
      settling=true;version++;clearTimeout(timer);timer=0;
      if(!cut.sectionOnly){cap.visible=outline.visible=false;}
      updateSectionFeedback();sendSection();requestRender();
    }
    interactionChanged=false;onCutChange(getCut());
  }
  function faceSection(){
    fitOnResize=false;travel=null;const center=clip.projectPoint(controls.target,new V());
    controls.target.copy(center);camera.position.copy(center).addScaledVector(clip.normal,-Math.max(3,span*2));
    if(Math.abs(clip.normal.y)>.9999)camera.up.set(0,0,1);else camera.up.set(0,1,0);
    controls.update();requestRender();
  }
  function frameSection(){
    const localVolume=native&&sectionMode==='native'&&scopeBounds;
    const attr=outline.geometry.getAttribute('position');if(!attr?.count&&!localVolume)return;
    const right=new V(1,0,0).applyQuaternion(camera.quaternion),up=new V(0,1,0).applyQuaternion(camera.quaternion),p=new V();
    let xMin=Infinity,xMax=-Infinity,yMin=Infinity,yMax=-Infinity;
    if(localVolume){[xMin,xMax]=projectionRange(scopeBounds,right);[yMin,yMax]=projectionRange(scopeBounds,up);}
    else for(let i=0;i<attr.count;i++){p.fromBufferAttribute(attr,i);const x=p.dot(right),y=p.dot(up);xMin=Math.min(xMin,x);xMax=Math.max(xMax,x);yMin=Math.min(yMin,y);yMax=Math.max(yMax,y);}
    const center=planeNormal.clone().multiplyScalar(distance).addScaledVector(right,(xMin+xMax)/2).addScaledVector(up,(yMin+yMax)/2);
    const delta=center.clone().sub(controls.target);camera.position.add(delta);controls.target.copy(center);
    const aspect=host.clientWidth/Math.max(1,host.clientHeight);
    camera.zoom=clamp(viewSpan/(1.3*Math.max(.006,yMax-yMin,(xMax-xMin)/aspect)),controls.minZoom,controls.maxZoom);
    camera.updateProjectionMatrix();controls.update();requestRender();
  }
  function throughPoint(point){
    cutAnchor.copy(point);const offset=point.dot(planeNormal);
    if(scopeBounds){const [a,b]=projectionRange(scopeBounds,planeNormal);if(offset<a-1e-7||offset>b+1e-7)scopeBounds=null;}
    const [lo,hi]=projectionRange(scopeBounds||bounds,planeNormal);setCut({enabled:true,position:2*(offset-lo)/Math.max(1e-8,hi-lo)-1});
  }
  function partsBox(ids){
    const box=new THREE.Box3();for(const id of ids){const p=records.get(id);if(!p)continue;box.expandByPoint(new V(...p.bounds[0]));box.expandByPoint(new V(...p.bounds[1]));}return box;
  }
  function focusMany(ids,{padding=1.4,direction,animate=true}={}){
    const box=partsBox(ids);if(box.isEmpty())return false;fitOnResize=false;
    const center=box.getCenter(new V()),vec=direction&&directions[direction]?new V(...directions[direction]).normalize():(travel?.to.clone()||camera.position.clone().sub(controls.target).normalize());
    const right=new V().crossVectors(camera.up,vec).normalize(),up=new V().crossVectors(vec,right).normalize();
    const raw=[box.min.toArray(),box.max.toArray()],[x0,x1]=projectionRange(raw,right),[y0,y1]=projectionRange(raw,up);
    const aspect=host.clientWidth/Math.max(1,host.clientHeight);
    const zoom=viewSpan/(Math.max(.0003,y1-y0,(x1-x0)/Math.max(.05,aspect))*padding);
    navigate(center,vec,zoom,animate);return true;
  }
  function focus(id,options){return focusMany([id],options);}
  function focusPoint(point,spanMetres,direction='iso-front-right'){
    if(!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite)||!Number.isFinite(spanMetres)||spanMetres<=0)return false;
    if(cut.sectionOnly)setCut({sectionOnly:false});setCutBounds([point.map(v=>v-spanMetres/2),point.map(v=>v+spanMetres/2)]);
    const aspect=Math.min(1,host.clientWidth/Math.max(1,host.clientHeight));
    fitOnResize=false;camera.up.set(0,1,0);navigate(new V(...point),new V(...(directions[direction]||directions.front)),viewSpan*aspect/spanMetres,true);return true;
  }
  function zoomBy(factor){
    if(!(factor>0&&Number.isFinite(factor)))return;fitOnResize=false;
    if(travel){travel.zoom=clamp(travel.zoom*factor,controls.minZoom,controls.maxZoom);travel.end=performance.now()+440;return;}
    camera.zoom=clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom);camera.updateProjectionMatrix();requestRender();
  }
  const ray=new THREE.Raycaster();
  function hitAt(e){
    const hasNative=cut.enabled&&sectionMode==='native'&&native;
    if(!hasNative&&cut.sectionOnly&&(displayedPreview||appliedSectionVersion!==version))return null;
    const rect=canvas.getBoundingClientRect();const pt=new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(pt,camera);
    if(!cut.enabled){
      const nearest=pickOriginalSurface(ray.ray,batches,(b,id)=>drawnIn(b,id)&&(!peeledMuscles.has(id)||rulerMode||pickArmed),alphaFor);
      return nearest?{id:nearest.id,point:ray.ray.at(nearest.distance,new V())}:null;
    }
    const meshes=cut.sectionOnly?[]:batches.filter(b=>b.mesh.visible).map(b=>b.mesh);if(!hasNative&&cap.visible)meshes.push(cap);
    // Select through transparent overlying tissue first; fall back to the transparent object itself.
    const hits=ray.intersectObjects(meshes,false);
    if(hasNative)for(const hit of ray.intersectObject(native.mesh,true)){hit.nativeSample=native.sampleWorld(hit.point.toArray());if(hit.nativeSample)hits.push(hit);}
    // Match the painter order of overlapping caps when two hits lie on the same plane.
    hits.sort((a,b)=>{
      const delta=a.distance-b.distance;
      if(Math.abs(delta)>1e-7)return delta;
      if(a.nativeSample||b.nativeSample)return Number(!!b.nativeSample)-Number(!!a.nativeSample);
      return a.object===cap&&b.object===cap?b.faceIndex-a.faceIndex:delta;
    });
    if(!cut.sectionOnly)hits.push(...ray.intersectObjects(batches.flatMap(b=>b.ghosts.filter(g=>g.mesh.visible).map(g=>g.mesh)),false));
    if(!hasNative&&cut.sectionOnly&&outline.visible){
      ray.params.Line.threshold=3*viewSpan/(Math.max(1,host.clientHeight)*camera.zoom);
      hits.push(...ray.intersectObject(outline,false));
    }
    for(const hit of hits){
      if(hit.nativeSample)return {id:hit.nativeSample.id,point:hit.point,sample:hit.nativeSample};
      if(hit.object===outline){
        const range=sectionRanges.find(r=>hit.index>=r.lineStart && hit.index<r.lineStart+r.lineCount);
        if(range)return {id:range.id,point:hit.point};
        continue;
      }
      if(hit.object!==cap && cut.enabled && clip.distanceToPoint(hit.point)<-1e-6)continue;
      const index=hit.faceIndex*3;
      const id=hit.object===cap?sectionRanges.find(r=>index>=r.first && index<r.first+r.count)?.id : hit.object.userData.batch.drawn.find(r=>index<r.end)?.id;
      if(id!==undefined&&(!peeledMuscles.has(id)||rulerMode||pickArmed))return {id,point:hit.point};
    }
    return null;
  }
  let previousPick=null, doubleTapCandidate=false, hoverTimer;
  function hideHover(){ clearTimeout(hoverTimer);hover.hidden=true; }
  function chooseAt(e) {
    const hit=hitAt(e);
    doubleTapCandidate=!!hit&&previousPick===hit.id;
    previousPick=hit?.id||null;
    if(hit){
      if(e.pointerType==='touch')tapFeedback();
      if(pickArmed){setCutPick(false);throughPoint(hit.point);}
      else if(rulerMode)measurePoint(hit);
      else if(onPick(hit.id)===true)doubleTapCandidate=false;
    }else if(!rulerMode&&!pickArmed&&!dragMode&&!cut.enabled&&(revealedId||selected))onPick(null);
  }
  const unbindInput=bindSpecimen(canvas,{
    tap:chooseAt, press:()=>{hideHover();aim.hidden=true;}, bypass:()=>!!drag,
    cancel:()=>{previousPick=null;doubleTapCandidate=false;},
    dragStart:()=>{if(revealedId)setStudyReveal(null);}
  });
  canvas.addEventListener('wheel',()=>{hideHover();if(revealedId)setStudyReveal(null);},{passive:true});
  canvas.addEventListener('pointerleave',hideHover);
  canvas.addEventListener('pointermove',e=>{
    hideHover();
    if(e.pointerType!=='mouse'||e.buttons||cut.enabled||rulerMode||travel)return;
    hoverTimer=setTimeout(()=>{
      if(disposed||travel||!canvas.matches(':hover'))return;
      const hit=hitAt(e), name=hit&&hoverName(hit.id);
      if(!name)return;
      const box=canvas.getBoundingClientRect();
      hover.textContent=name;hover.hidden=false;
      hover.style.left=clamp(e.clientX-box.left+14,6,box.width-hover.offsetWidth-6)+'px';
      hover.style.top=Math.max(6,e.clientY-box.top-hover.offsetHeight-10)+'px';
    },310);
  });
  let aimX=.5,aimY=.5;
  canvas.addEventListener('blur',()=>{aim.hidden=true;hideHover();});
  canvas.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||cut.enabled)return;
    const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
    const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
    if(e.key==='Escape'&&!aim.hidden){aim.hidden=true;e.preventDefault();return;}
    if(e.key==='Enter'&&!e.repeat){
      const rect=canvas.getBoundingClientRect();
      chooseAt({clientX:rect.left+rect.width*aimX,clientY:rect.top+rect.height*aimY});
    }else if((dx||dy)&&e.shiftKey){
      aimX=clamp(aimX+dx*5/viewportWidth,.005,.995);aimY=clamp(aimY+dy*5/viewportHeight,.005,.995);
      aim.hidden=false;aim.style.left=aimX*100+'%';aim.style.top=aimY*100+'%';
    }else if(dx||dy){
      travel=null;fitOnResize=false;
      const orbit=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      orbit.theta+=dx*.1;orbit.phi+=dy*.1;
      camera.position.setFromSpherical(orbit.makeSafe()).add(controls.target);controls.update();requestRender();
    }else if(['+','=','-'].includes(e.key))zoomBy(e.key==='-'?1/1.18:1.18);
    else return;
    hideHover();e.preventDefault();
  });
  canvas.addEventListener('dblclick',e=>{if(!doubleTapCandidate||rulerMode||pickArmed||dragMode||e.altKey)return;const hit=hitAt(e);if(!hit)return;if(cut.enabled)throughPoint(hit.point);else focus(hit.id);});
  canvas.addEventListener('wheel',event=>{
    if(!cut.enabled||!event.shiftKey)return;event.preventDefault();event.stopImmediatePropagation();
    stepCut(Math.sign(event.deltaY)*(event.altKey?.1:1));
  },{capture:true,passive:false});
  canvas.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||(!pickArmed&&!rulerMode&&!dragMode))return;
    event.preventDefault();
    if(pickArmed)setCutPick(false);if(rulerMode)setMeasure(null);if(dragMode)setCutDrag(false);
  });
  function startDrag(e){
    if(!e.isPrimary||e.button!==0||!cut.enabled)return;
    const [a,b]=projectionRange(scopeBounds||bounds,planeNormal),width=host.clientWidth,height=host.clientHeight;
    const p=cutAnchor.clone().project(camera),q=cutAnchor.clone().addScaledVector(planeNormal,b-a).project(camera);
    let dx=(q.x-p.x)*width/2,dy=(p.y-q.y)*height/2;
    // Looking straight into the plane gives its normal no screen projection.
    // There an upward swipe advances in the slider's positive direction.
    const projectedRange=Math.hypot(dx,dy),minimumTouchRange=clamp(height*.72,230,760);
    if(projectedRange<Math.max(32,Math.min(width,height)*.11)){dx=0;dy=-Math.max(100,height*.8);}
    else if(e.pointerType==='touch'&&projectedRange<minimumTouchRange){
      // A tilted plane can project its whole depth onto a few pixels.
      // Preserve the anatomical direction while spreading the travel across the touch surface.
      const scale=minimumTouchRange/projectedRange;dx*=scale;dy*=scale;
    }
    beginCutInteraction();drag={id:e.pointerId,x:e.clientX,y:e.clientY,previousX:e.clientX,previousY:e.clientY,dx,dy,position:cut.position,last:cut.position,moved:false,pending:null};
    syncGestures();
  }
  function flushDrag(){
    cancelAnimationFrame(dragFrame);dragFrame=0;
    if(!drag||drag.pending===null)return;
    const pos=drag.pending;drag.pending=null;
    if(Math.abs(drag.last-pos)<1e-8)return;
    drag.last=pos;setCut({position:pos});
  }
  function moveDrag(e){
    if(!drag||e.pointerId!==drag.id)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(x,y)<3)return;
    drag.moved=true;
    const sx=e.clientX-drag.previousX,sy=e.clientY-drag.previousY,rate=(cutPrecision||e.shiftKey)?0.15:1;
    drag.position=clamp(drag.position+rate*2*(sx*drag.dx+sy*drag.dy)/(drag.dx*drag.dx+drag.dy*drag.dy),-1,1);
    drag.previousX=e.clientX;drag.previousY=e.clientY;drag.pending=drag.position;
    if(!dragFrame)dragFrame=requestAnimationFrame(flushDrag);
  }
  function finishPointer(e){
    if(!drag||e.pointerId!==drag.id)return;
    if(e.type==='pointerup')moveDrag(e);endCutInteraction();
  }
  handle.addEventListener('pointerdown',e=>{e.stopPropagation();startDrag(e);if(drag)handle.setPointerCapture(e.pointerId);});
  for(const target of [handle,canvas]){
    target.addEventListener('pointermove',moveDrag,true);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(event,finishPointer,true);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary){if(drag)endCutInteraction();return;}
    if(!pickArmed&&!rulerMode&&(dragMode||e.altKey))startDrag(e);
  },true);
  handle.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();stepCut((e.key==='ArrowUp'?1:-1)*(e.shiftKey?.1:1));}});
  function updateAppearance(ids){
    for(const b of batches)colorizeBatch(b,ids);colorizeCap();requestRender();
  }
  function dropDetailBatches(keep){
    const removed=[];
    for(let i=batches.length-1;i>=0;i--){
      const b=batches[i];
      if(b.detail&&!keep?.has(b)){removed.push(b.workerChunk);discardBatch(batches.splice(i,1)[0]);}
    }
    if(removed.length)worker?.postMessage({type:'drop',ids:removed});
  }
  function redrawLayers(){for(const b of batches)updateBatchVisibility(b);refreshSection();}
  function clearDetail(){
    detailRequest++;detailAbort?.abort();detailAbort=null;
    if(detailIds.size){dropDetailBatches();detailIds.clear();redrawLayers();}
  }
  async function setDetail(manifest,assetBase,ids){
    const serial=++detailRequest;detailAbort?.abort();detailAbort=new AbortController();
    const signal=detailAbort.signal,targets=new Set(ids??allowed??records.keys());
    const members=manifest.parts.filter(p=>targets.has(p.id)&&records.has(p.id));
    const groupByChunk=new Map();for(const p of members){
      if(!groupByChunk.has(p.chunk))groupByChunk.set(p.chunk,[]);
      groupByChunk.get(p.chunk).push(p);
    }
    const existing=new Map(batches.filter(b=>b.detail).map(b=>[b.detailKey,b]));
    const keep=new Set(),pending=[],staged=[],base=new URL(assetBase,document.baseURI);
    if(!manifestKeys.has(manifest))manifestKeys.set(manifest,++nextManifestKey);
    for(const [cid,group] of groupByChunk){
      const chunk=manifest.chunks[cid],url=new URL(chunk.url,base);
      // Corrected and original atlases share immutable source chunks. A replacement
      // may retain the same anatomical ID and a publisher may reuse a filename.
      const revision=chunk.sha256||manifest.version+'-'+manifestKeys.get(manifest);
      url.searchParams.set('v',revision);
      const layout=group.map(p=>[p.id,p.positions,p.normals,p.indices,p.vertexCount,p.indexCount]);
      const key=JSON.stringify([url.href,layout]),cached=existing.get(key);
      if(cached)keep.add(cached);else pending.push({url,key,group});
    }
    async function stageNext(){
      while(pending.length&&!signal.aborted){
        const {url,key,group}=pending.shift();const res=await fetch(url,{signal});
        if(!res.ok)throw Error('精细网格读取失败 ('+res.status+')');
        const buffer=await res.arrayBuffer();if(signal.aborted)return;
        const b=makeBatch(buffer,group,material);b.detail=true;b.detailKey=key;
        staged.push({buffer,group,b});
      }
    }
    try{
      await Promise.all([stageNext(),stageNext()]);
      if(signal.aborted||disposed||serial!==detailRequest){for(const {b} of staged)discardBatch(b);return {cancelled:true};}
      dropDetailBatches(keep);detailIds=new Set(members.map(p=>p.id));
      for(const {buffer,group,b} of staged){
        batches.push(b);scene.add(b.mesh);colorizeBatch(b);
        b.workerChunk='detail-'+(++nextWorkerChunk);
        worker?.postMessage({type:'chunk',detail:true,id:b.workerChunk,parts:group,buffer},[buffer]);
      }
      redrawLayers();
      return {parts:detailIds.size,triangles:members.reduce((sum,p)=>sum+p.indexCount/3,0),chunks:groupByChunk.size,reusedChunks:keep.size,loadedChunks:staged.length};
    }catch(e){
      const aborted=signal.aborted;
      if(serial===detailRequest)detailAbort.abort();
      for(const {b} of staged)discardBatch(b);
      if(aborted||disposed||serial!==detailRequest)return {cancelled:true};
      throw e;
    }
  }
  function setPartColor(id,color){
    if(!records.has(id))return false;
    if(color==null)manualColors.delete(id);
    else if(/^#[a-fA-F0-9]{6}$/.test(color))manualColors.set(id,color);
    else return false;
    native?.setPartColor?.(id,colorFor(records.get(id)));updateAppearance(new Set([id]));return true;
  }
  function setContext(ids,mode='fade'){
    contextIds=ids==null?null:new Set(ids);contextMode=mode==='hide'?'hide':'fade';redrawLayers();
  }
  function syncNativeVisible(){
    if(!native)return;
    const surfaces=[...records.keys()].filter(showPart);
    native.setVisible(surfaces.filter(id=>alphaFor(id)>=1));
  }
  function getSectionMaterial(){
    return {mode:sectionMode,source:sectionMode==='native'?'躯干 CT':'模型结构分色',nativeAvailable:!!native,window:ctWindow};
  }
  function updateSectionSource(){
    materialCredit.hidden=!cut.enabled;
    materialCredit.textContent=getSectionMaterial().source;
  }
  function setSectionMaterial(mode){
    if(!['flat','native'].includes(mode)||mode==='native'&&!native)return false;
    sectionMode=mode;native?.setPlane({normal:planeNormal.toArray(),distance,flip:cut.flip,enabled:cut.enabled&&mode==='native'});
    updateSectionSource();refreshSection();return true;
  }
  function clearNative(){
    nativeAbort?.abort();if(native){for(const b of batches)b.mesh.material=material;native.mesh.removeFromParent();native.dispose();native=null;}
    nativeAbort=null;
  }
  fitFull();updatePlane();
  return {
    async load(manifest,assetBase='./assets/',initialIds=null){
      loadVisibleChunks=null;allowed=initialIds;
      const parts=manifest.parts, base=new URL(assetBase,document.baseURI);
      clearNative();sectionMode='flat';const abort=new AbortController();nativeAbort=abort;
      if(selected&&!parts.some(p=>p.id===selected))selected=null;
      axes=parts.some(p=>p.mayoBone)?rightHandAxes:bodyAxes;
      canvas.setAttribute('aria-label',axes===rightHandAxes?'可旋转的右手 CT 解剖标本':'可旋转的人体解剖模型');
      setStudyReveal(null,false);setMeasure(null);records.clear();styles.clear();aliases.clear();manualColors.clear();opacity.clear();peeledMuscles.clear();fullBox.makeEmpty();detailRequest++;detailAbort?.abort();detailIds.clear();contextIds=null;scopeBounds=null;
      for(const p of parts){records.set(p.id,p);styles.set(p.id,materialStyle(p));fullBox.expandByPoint(new V(...p.bounds[0]));fullBox.expandByPoint(new V(...p.bounds[1]));}
      bounds=[fullBox.min.toArray(),fullBox.max.toArray()];fullBox.getCenter(cutAnchor);fitFull();updatePlane();
      worker?.postMessage({type:'clear'});for(const b of batches)discardBatch(b);batches.length=0;
      const chunks=[...manifest.chunks.entries()];
      const byChunk=new Map();
      for(const p of parts){
        if(!byChunk.has(p.chunk))byChunk.set(p.chunk,[]);
        byChunk.get(p.chunk).push(p);
      }
      const wanted=id=>!allowed||byChunk.get(id)?.some(p=>allowed.has(p.id));
      const loaded=new Set(),pending=new Map();
      // Some upstream records are alternate ids of the exact same surface. Bounded
      // candidates are byte-verified before treating them as one rendered/pickable mesh.
      const key=p=>[p.name,p.conceptId,p.vertexCount,p.indexCount,...p.bounds.flat()].join('|');
      const candidates=new Map(),verified=new Map();
      for(const p of parts){const k=key(p);candidates.set(k,(candidates.get(k)||0)+1);}
      function checkAliases(buffer,group){
        for(const p of group){
          const k=key(p);if(candidates.get(k)<2)continue;
          const geom=partGeometry(buffer,p),previous=verified.get(k)||[];
          const twin=previous.find(a=>a.points.every((v,i)=>v===geom.points[i])&&a.indices.every((v,i)=>v===geom.indices[i]));
          if(twin){twin.ids.push(p.id);twin.ids.sort();for(const id of twin.ids)aliases.set(id,twin.ids);}
          else previous.push({points:geom.points.slice(),indices:geom.indices.slice(),ids:[p.id]});
          verified.set(k,previous);
        }
      }
      async function fetchChunk(id,c){
        const url=new URL(c.url,base);
        if(c.sha256)url.searchParams.set('v',c.sha256);
        const response=await fetch(url,{signal:abort.signal});
        if(!response.ok)throw Error(`模型分包 ${c.url} 读取失败 (${response.status})`);
        let buffer=await response.arrayBuffer();
        if(c.decodedBytes){
          const header=new Uint8Array(buffer,0,Math.min(2,buffer.byteLength));
          if(header[0]===31&&header[1]===139)buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
          if(buffer.byteLength!==c.decodedBytes)throw Error('区域模型资源不完整：'+c.url);
        }
        if(disposed||abort.signal.aborted)return;
        const group=byChunk.get(id)||[];
        if(c.encoding){
          const {decodeContextBuffer}=await import('./assets/shoulder/context-codec.js');
          buffer=decodeContextBuffer(buffer,{...c,parts:group});
          if(disposed||abort.signal.aborted)return;
        }
        checkAliases(buffer,group);
        if(group.length){
          const batch=makeBatch(buffer,group,material);
          batches.push(batch);scene.add(batch.mesh);colorizeBatch(batch);updateBatchVisibility(batch);
          if(revealedId&&!studyReveal&&group.some(p=>p.id===revealedId))setStudyReveal(revealedId);
        }
        worker?.postMessage({type:'chunk',id,parts:group,buffer},[buffer]);
        loaded.add(id);refreshSection();
      }
      async function loadWanted(){
        const queue=chunks.filter(([id])=>wanted(id)&&!loaded.has(id));
        async function next(){
          while(queue.length&&!abort.signal.aborted&&!disposed){
            const [id,c]=queue.shift();
            if(!wanted(id)||loaded.has(id))continue;
            if(!pending.has(id))pending.set(id,fetchChunk(id,c).finally(()=>pending.delete(id)));
            await pending.get(id);
          }
        }
        await Promise.all([next(),next(),next()]);
      }
      async function loadNative(){
        if(!(manifest.volumeUrl&&manifest.bodyMaskUrl&&manifest.registration?.stageToVoxel))return;
        const {createInSituCT:create}=await import('./in-situ-ct.js');
        if(abort.signal.aborted)return;
        const n=await create({manifest,assetBase:base.href,renderer,signal:abort.signal,onUpdate:requestRender,requestRender});
        if(!n)return;if(abort.signal.aborted||disposed){n.dispose();return;}
        native=n;scene.add(n.mesh);n.setWindow?.(ctWindow);n.setSelection?.(selected);syncNativeVisible();setSectionMaterial('native');
      }
      try{await Promise.all([loadWanted(),loadNative()]);}catch(e){if(abort.signal.aborted)return;throw e;}
      if(!disposed&&!abort.signal.aborted&&initialIds){
        let revision=0;
        loadVisibleChunks=async()=>{
          const active=++revision;
          const current=()=>!disposed&&!abort.signal.aborted&&active===revision;
          if(!chunks.some(([id])=>wanted(id)&&!loaded.has(id))){onLayerStatus('');return;}
          onLayerStatus('正在载入所选组织…');
          try{
            await loadWanted();
            if(current()){if(aliases.size)redrawLayers();onLayerStatus('');}
          }catch{if(current())onLayerStatus('组织载入失败',loadVisibleChunks);}
        };
      }
      if(!disposed&&!abort.signal.aborted&&aliases.size)redrawLayers();requestRender();
    },
    setDetail,clearDetail,setContext,setPartColor,setMeasure,getMeasure,getSectionMaterial,setSectionMaterial,
    setCTWindow(w){if(!['soft','bone','muscle','lung','tissue'].includes(w))return false;ctWindow=w;native?.setWindow?.(w);requestRender();return true;},
    sampleWorld(point){return native?.sampleWorld(point)??null;},clearMeasure(){setMeasure(null);},
    getPartColor(id){return records.has(id)?colorFor(records.get(id)):null;},clearPartColors(){manualColors.clear();if(native?.setPartColor)for(const p of records.values())native.setPartColor(p.id,colorFor(p));updateAppearance();},
    select(id){hideHover();setStudyReveal(null);const ids=new Set([id,selected]);const affectsAlias=aliases.has(id)||aliases.has(selected);selected=id;native?.setSelection?.(id);if(affectsAlias)redrawLayers();for(const b of batches)colorizeBatch(b,ids);colorizeCap();requestRender();},
    setStudyReveal,clearHover:hideHover,
    setVisible(ids){hideHover();setStudyReveal(null);allowed=ids==null?null:new Set(ids);loadVisibleChunks?.();for(const b of batches)updateBatchVisibility(b);refreshSection();},
    setPeeledMuscles(next){
      const changed=new Set([...peeledMuscles].filter(id=>!next.has(id)));
      for(const id of next)if(!peeledMuscles.has(id))changed.add(id);
      if(!changed.size)return;
      peeledMuscles=new Set(next);
      for(const batch of batches)if(batch.ranges.some(({p})=>changed.has(p.id)))updateBatchVisibility(batch);
      refreshSection();
    },
    setOpacity(id,value){const a=clamp(Number(value),0,1);if(!Number.isFinite(a))return;if(a===1)opacity.delete(id);else opacity.set(id,a);for(const b of batches)if(aliases.has(id)||b.ranges.some(r=>r.p.id===id))updateBatchVisibility(b);refreshSection();},
    setColorMode(mode){colorMode=mode;if(native?.setPartColor)for(const p of records.values())native.setPartColor(p.id,colorFor(p));for(const b of batches)colorizeBatch(b);colorizeCap();requestRender();},
    setCut,getCut,setCutScope,setCutBounds,focusPoint,stepCut,setCutPick,setCutDrag,setCutPrecision(flag){cutPrecision=!!flag;},beginCutInteraction,endCutInteraction,
    cutAtPoint(p){if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))return false;throughPoint(new V(...p));return true;},setSectionOnly(flag){setCut(flag?{enabled:true,sectionOnly:true}:{sectionOnly:false});},
    cutThrough(id){
      const p=records.get(id);if(!p)return;
      const inside=p.focusWorld;
      throughPoint(Array.isArray(inside)&&inside.length===3&&inside.every(Number.isFinite)?new V(...inside):new V(...p.bounds[0]).lerp(new V(...p.bounds[1]),.5));
    },
    view(name){if(name==='section'){faceSection();if(cut.sectionOnly){if(appliedSectionVersion===version)frameSection();else frameNextSection=true;}}else {if(cut.sectionOnly)setCut({sectionOnly:false});placeCamera(name);}},focus,focusMany,zoom:zoomBy,getCameraState,restoreCameraState,
    reset(){setMeasure(null);scopeBounds=null;savedSectionCamera=null;setCut({...DEFAULT_CUT});fitFull();fullBox.getCenter(cutAnchor);updatePlane();},fit:fitFull,
    stats(){return {structures:records.size,batches:batches.length,detailParts:detailIds.size,duplicateSurfaces:[...new Set(aliases.values())].reduce((n,g)=>n+g.length-1,0),sectionVersion:version,appliedSectionVersion,previewFrames,visible:batches.reduce((n,b)=>n+b.drawn.length+b.ghosts.reduce((m,g)=>m+g.drawn.length,0),0),sectionTriangles:cap.visible?cap.geometry.attributes.position.count/3:0,sectionSegments:outline.visible?outline.geometry.attributes.position.count/2:0};},
    dispose(){disposed=true;orbitPad.dispose();unbindInput();hideHover();hover.remove();aim.remove();setStudyReveal(null,false);clearNative();materialCredit.remove();detailRequest++;detailAbort?.abort();worker?.terminate();resizeObserver.disconnect();controls.dispose();for(const b of batches)discardBatch(b);scene.traverse(o=>o.geometry?.dispose());[material,capMat,edgeMat,guide.material].forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();canvas.remove();handle.remove();orientation.dispose();scale.remove();ruler.remove();sectionFeedback.remove();clearTimeout(timer);cancelAnimationFrame(frame);cancelAnimationFrame(dragFrame);},
  };
}
