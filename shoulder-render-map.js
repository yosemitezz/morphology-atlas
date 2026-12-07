import * as THREE from './vendor/three.module.min.js';
import {reliefBytes,reliefShader} from './render-palette.js';
export {decodeContextBuffer} from './assets/shoulder/context-codec.js';

const hues={bones:'#e5e3de',muscles:'#e58a80',nerves:'#f7c72f',arteries:'#f04445',veins:'#4388f6'};
const contrastBones=['#dfb690','#a7beb6','#c5b8d5','#debda1','#9bbbd0','#c3c399'];
const regionList=[
  ['whole','全上肢','fullLimb'],['axilla','颈肩与腋窝','axilla'],['arm','上臂','proximalArm'],
  ['forearm','前臂','forearm'],['hand','手','hand'],['shoulder','肩带','girdle'],['posterior','肩后区','posterior']
];
const mainNerves=['axillaryNerve','musculocutaneousNerve','radialNerve','medianNerve','ulnarNerve','longThoracicNerve'];
const labelHeights={axillaryNerve:1.35,musculocutaneousNerve:1.245,radialNerve:1.173,
  medianNerve:1.108,ulnarNerve:.993,longThoracicNerve:1.205};
const cameraGuides={
  whole:{height:1.13},
  axilla:{target:[-.065,1.435,-.023],direction:[-.04,.01,1],height:.275},
  arm:{target:[-.196,1.192,-.017],direction:[-.17,.01,1],height:.475},
  forearm:{target:[-.271,.878,.017],direction:[-.12,.02,1],height:.365}
};
const rootFaces=[
  ['C5',3744,864,4398,[-.02446836,1.48329985,-.01254157]],
  ['C6',3168,576,3450,[-.02844944,1.46485579,-.01378850]],
  ['C7',2592,576,2684,[-.02650539,1.45281279,-.01962503]],
  ['C8',1728,864,1846,[-.02559607,1.44215620,-.02506050]],
  ['T1',864,864,959,[-.02465358,1.43438363,-.03280134]]
];
const rootIds=rootFaces.map(([short])=>'root'+short);
const neckLabels=[...rootIds,'superiorTrunk','middleTrunk','inferiorTrunk','posteriorCord',
  'axillaryNerve','suprascapularNerve','nerveToSubclavius','dorsalScapularNerve','medialPectoralNerve',
  'inferiorSubscapularNerve','thoracodorsalNerve','longThoracicNerve'];
const regionalLabels=['suprascapularNerve','posteriorCord','superiorTrunk','middleTrunk','inferiorTrunk',
  'lateralCord','medialCord','brachialPlexusRoots','axillaryArtery','axillaryVein','subclavianArtery',
  'brachialArtery','radialArtery','ulnarArtery','cephalicVein','basilicVein','deltoid','clavicle','scapula','humerus'];

// Representative motor targets present in this specimen. Mixed or partly innervated
// structures (e.g. FDP) are not assigned to either nerve as a whole mesh.
// https://medicine.uams.edu/neuroscience/education/medical-school-courses/human-structure-module/anatomy-tables/nerve-tables/nerves-of-the-upper-limb/
const innervation={
  axillaryNerve:[/deltoid|teres minor/,['posteriorCord','superiorTrunk']],
  radialNerve:[/triceps brachii|anconeus|brachioradialis|extensor carpi radialis|extensor carpi ulnaris|extensor digitorum|extensor digiti minimi|supinator|extensor indicis|extensor pollicis|abductor pollicis longus/,['posteriorCord']],
  musculocutaneousNerve:[/biceps brachii|\bbrachialis\b|coracobrachialis/,['lateralCord']],
  medianNerve:[/pronator teres|pronator quadratus|flexor carpi radialis|palmaris longus|flexor digitorum superficialis|flexor pollicis longus|abductor pollicis brevis|opponens pollicis/,['lateralCord','medialCord']],
  ulnarNerve:[/flexor carpi ulnaris|adductor pollicis|abductor digiti minimi|flexor digiti minimi|opponens digiti minimi|interossei/,['medialCord']],
  suprascapularNerve:[/supraspinatus|infraspinatus/,['superiorTrunk']],
  longThoracicNerve:[/serratus anterior/,[]],dorsalScapularNerve:[/rhomboid|levator scapulae/,[]],
  thoracodorsalNerve:[/latissimus dorsi/,['posteriorCord']],
  lateralPectoralNerve:[/pectoralis major/,['lateralCord']],medialPectoralNerve:[/pectoralis minor|pectoralis major/,['medialCord']],
  nerveToSubclavius:[/subclavius/,['superiorTrunk']],superiorSubscapularNerve:[/subscapularis/,['posteriorCord']],
  inferiorSubscapularNerve:[/teres major|subscapularis/,['posteriorCord']],
  anteriorInterosseousNerve:[/flexor pollicis longus|pronator quadratus/,['medianNerve']],
  deepRadialNerve:[/extensor carpi radialis brevis|supinator|extensor digitorum|extensor digiti minimi|extensor pollicis|extensor indicis|abductor pollicis longus/,['radialNerve']],
  deepUlnarNerve:[/adductor pollicis|abductor digiti minimi|opponens digiti minimi|flexor digiti minimi|interossei/,['ulnarNerve']]
};

const V=THREE.Vector3;
const clamp=THREE.MathUtils.clamp;
const touchLabels=matchMedia('(pointer:coarse)');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const colorCache=new Map();
function rgba(hex,alpha){
  if(!colorCache.has(hex)){
    const c=new THREE.Color(hex);
    colorCache.set(hex,[c.r,c.g,c.b].map(v=>Math.round(255*v)));
  }
  return [...colorCache.get(hex),Math.round(alpha*255)];
}

function boneTint(key){
  let hash=0;
  for(const c of key)hash=(hash*31+c.charCodeAt(0))>>>0;
  return contrastBones[hash%contrastBones.length];
}

function coreLayer(key){
  if(['humerus','scapula','clavicle','labrum'].includes(key))return 'bones';
  return 'muscles';
}

// The seven disconnected components were checked against the individual source
// rami and their joins with the upper, middle and lower trunks. Leave the two
// remaining components unnamed. Verify each centroid before using the face map.
function separatedRoots(mesh){
  if(mesh.userData.group!=='brachialPlexusRoots')return [mesh];
  const {geometry}=mesh,index=geometry.index.array,position=geometry.attributes.position.array,normal=geometry.attributes.normal.array;
  if(index.length!==4608*3||position.length!==2587*3)return [mesh];
  for(const [,,,face,anchor] of rootFaces){
    for(let axis=0;axis<3;axis++){
      const a=index[3*face]*3+axis,b=index[3*face+1]*3+axis,c=index[3*face+2]*3+axis;
      if(Math.abs((position[a]+position[b]+position[c])/3-anchor[axis])>.0005)return [mesh];
    }
  }
  function part(start,count,info){
    const originals=[],indices=new Uint16Array(count*3),remap=new Map();
    for(let i=0;i<indices.length;i++){
      const old=index[start*3+i];
      if(!remap.has(old)){remap.set(old,originals.length);originals.push(old);}
      indices[i]=remap.get(old);
    }
    const xyz=new Float32Array(originals.length*3),norms=new Int8Array(xyz.length);
    originals.forEach((old,i)=>{
      xyz.set(position.subarray(old*3,old*3+3),i*3);norms.set(normal.subarray(old*3,old*3+3),i*3);
    });
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(xyz,3));
    g.setAttribute('normal',new THREE.BufferAttribute(norms,3,true));g.setIndex(new THREE.BufferAttribute(indices,1));
    g.computeBoundingBox();g.computeBoundingSphere();
    const m=new THREE.Mesh(g,mesh.material);m.userData={group:info.group,part:info};return m;
  }
  const original=mesh.userData.part;
  return [part(0,864,original),...rootFaces.map(([short,start,count,,anchor])=>part(start,count,{
    ...original,group:'root'+short,name:'Right ventral ramus of '+short+' spinal nerve',nameZh:short+' 脊神经前支',short,anchor
  }))];
}

// Anchor long structures at different levels along their real triangular surfaces.
// This keeps the six main labels apart even in the whole-limb overview.
function surfaceAtHeight(meshes,height,center){
  let closest=Infinity,anchor=null;
  for(const {geometry} of meshes){
    const i=geometry.index.array,p=geometry.attributes.position.array;
    for(let face=0;face<i.length;face+=3){
      const a=i[face]*3,b=i[face+1]*3,c=i[face+2]*3;
      const x=(p[a]+p[b]+p[c])/3,y=(p[a+1]+p[b+1]+p[c+1])/3,z=(p[a+2]+p[b+2]+p[c+2])/3;
      const distance=(y-height)**2+.0001*((x-center.x)**2+(z-center.z)**2);
      if(distance<closest){closest=distance;anchor=[x,y,z];}
    }
  }
  return anchor;
}

// Each source mesh remains available for exact ray hits. Render a pair of shared
// index buffers per tissue layer so rotating the full limb takes only a few draws.
function batchLayer(meshes,parent,layer){
  const total=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  const indicesLength=meshes.reduce((n,m)=>n+m.geometry.index.count,0);
  const position=new Float32Array(total*3),normal=new Int8Array(total*3),color=new Uint8Array(total*4);
  const Index=total<=65535?Uint16Array:Uint32Array;
  const index=new Index(indicesLength);
  const parts=[];
  let vertex=0,first=0;
  for(const mesh of meshes){
    const g=mesh.geometry,count=g.attributes.position.count,id=mesh.userData.group;
    position.set(g.attributes.position.array,vertex*3);normal.set(g.attributes.normal.array,vertex*3);
    const source=g.index.array;
    for(let i=0;i<source.length;i++)index[first+i]=vertex+source[i];
    parts.push({id,vertex,count,first,last:first+source.length});
    vertex+=count;first+=source.length;
  }
  const pos=new THREE.BufferAttribute(position,3),norm=new THREE.BufferAttribute(normal,3,true);
  const colors=new THREE.BufferAttribute(color,4,true).setUsage(THREE.DynamicDrawUsage);
  const relief=new THREE.BufferAttribute(reliefBytes(position,normal,index),1,true);
  const response={bones:.54,muscles:.445,nerves:.50,arteries:.34,veins:.365};
  function drawMesh(transparent){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',pos);geometry.setAttribute('normal',norm);geometry.setAttribute('color',colors);
    geometry.setIndex(new THREE.BufferAttribute(new Index(indicesLength),1).setUsage(THREE.DynamicDrawUsage));
    geometry.computeBoundingSphere();
    geometry.setAttribute('atlasRelief',relief);
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:transparent ? .62 : (response[layer]??.52),transparent,depthWrite:!transparent});
    material.onBeforeCompile=reliefShader;
    const draw=new THREE.Mesh(geometry,material);draw.renderOrder=transparent?1:0;parent.add(draw);
    return draw;
  }
  const solid=drawMesh(false),ghost=drawMesh(true);
  return function update(styles){
    let regroup=false,recolored=false;
    for(const part of parts){
      const state=styles.get(part.id);
      const pass=!state||state.opacity<=0?0:state.solid?2:1;
      if(part.pass!==pass){part.pass=pass;regroup=true;}
      if(!pass||state.rgba===part.tint)continue;
      const tint=state.rgba;
      for(let j=part.vertex*4,end=j+part.count*4;j<end;j+=4){
        color[j]=tint[0];color[j+1]=tint[1];color[j+2]=tint[2];color[j+3]=tint[3];
      }
      part.tint=tint;colors.addUpdateRange(part.vertex*4,part.count*4);recolored=true;
    }
    if(recolored)colors.needsUpdate=true;
    if(!regroup)return;
    let nSolid=0,nGhost=0;
    for(const part of parts){
      if(!part.pass)continue;
      const slice=index.subarray(part.first,part.last);
      if(part.pass===2){solid.geometry.index.array.set(slice,nSolid);nSolid+=slice.length;}
      else{ghost.geometry.index.array.set(slice,nGhost);nGhost+=slice.length;}
    }
    for(const [draw,count] of [[solid,nSolid],[ghost,nGhost]]){
      draw.visible=count>0;
      draw.geometry.setDrawRange(0,count);
      if(count){draw.geometry.index.clearUpdateRanges();draw.geometry.index.addUpdateRange(0,count);draw.geometry.index.needsUpdate=true;}
    }
  };
}

// Compute distance along the surface edges from a proximal point on the selected
// nerve. This drives a short visual trace on its source triangles. No straight
// line or generated tube is inserted between anatomical structures.
function nerveDistances(geometry,origin){
  if(geometry.hasAttribute('nerveProgress'))return;
  const pos=geometry.attributes.position.array,index=geometry.index.array;
  const nodes=[],keys=new Map(),vertex=new Uint32Array(pos.length/3);
  for(let i=0;i<vertex.length;i++){
    const offset=i*3,x=pos[offset],y=pos[offset+1],z=pos[offset+2];
    const key=Math.round(x*1e6)+','+Math.round(y*1e6)+','+Math.round(z*1e6);
    let id=keys.get(key);
    if(id===undefined){
      id=nodes.length;keys.set(key,id);
      nodes.push({x,y,z,neighbors:new Set(),toOrigin:(x-origin.x)**2+(y-origin.y)**2+(z-origin.z)**2});
    }
    vertex[i]=id;
  }
  for(let i=0;i<index.length;i+=3){
    const a=vertex[index[i]],b=vertex[index[i+1]],c=vertex[index[i+2]];
    nodes[a].neighbors.add(b).add(c);nodes[b].neighbors.add(c).add(a);nodes[c].neighbors.add(a).add(b);
  }
  const ordered=nodes.map((_,i)=>i).sort((a,b)=>nodes[a].toOrigin-nodes[b].toOrigin);
  const dist=new Float32Array(nodes.length).fill(Infinity);
  const heap=[];
  function push(item){
    let i=heap.length;
    heap.push(item);
    while(i){
      const p=(i-1)>>1;
      if(heap[p].distance<=item.distance)break;
      heap[i]=heap[p];i=p;
    }
    heap[i]=item;
  }
  function pop(){
    const first=heap[0],last=heap.pop();
    if(heap.length){
      let i=0;
      while(2*i+1<heap.length){
        let c=2*i+1;
        if(c+1<heap.length&&heap[c+1].distance<heap[c].distance)c++;
        if(heap[c].distance>=last.distance)break;
        heap[i]=heap[c];i=c;
      }
      heap[i]=last;
    }
    return first;
  }
  let max=0;
  for(const start of ordered){
    if(Number.isFinite(dist[start]))continue;
    dist[start]=Math.sqrt(nodes[start].toOrigin);
    push({id:start,distance:dist[start]});
    while(heap.length){
      const {id,distance}=pop();
      if(distance>dist[id])continue;
      const n=nodes[id];max=Math.max(max,distance);
      for(const next of n.neighbors){
        const other=nodes[next],d=distance+Math.hypot(n.x-other.x,n.y-other.y,n.z-other.z);
        if(d+1e-8<dist[next]){
          dist[next]=d;push({id:next,distance:dist[next]});
        }
      }
    }
  }
  const smallest=dist[ordered[0]],span=Math.max(.00001,max-smallest);
  const progress=new Uint8Array(vertex.length);
  for(let i=0;i<vertex.length;i++)progress[i]=Math.round(255*clamp((dist[vertex[i]]-smallest)/span,0,1));
  geometry.setAttribute('nerveProgress',new THREE.BufferAttribute(progress,1,true));
}

function makePulse(parent){
  const material=new THREE.ShaderMaterial({
    uniforms:{travel:{value:0}},
    vertexShader:'attribute float nerveProgress; varying float along; void main(){along=nerveProgress;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform float travel; varying float along; void main(){float band=1.0-smoothstep(0.025,0.15,abs(along-travel));if(band<0.01)discard;gl_FragColor=vec4(1.0,0.93,0.48,band*0.93);\n#include <colorspace_fragment>\n}',
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    toneMapped:false
  });
  const overlay=new THREE.Group();parent.add(overlay);let start=null;
  function clear(){start=null;overlay.clear();}
  function play(meshes,proximal){
    clear();if(reducedMotion.matches||!meshes.length)return;
    for(const m of meshes){
      const geometry=m.geometry;
      nerveDistances(geometry,proximal);
      const p=new THREE.Mesh(geometry,material);p.renderOrder=4;overlay.add(p);
    }
    start=performance.now();
  }
  function advance(time){
    if(start==null)return false;
    const phase=(time-start)/840;
    if(phase>=1){clear();return false;}
    material.uniforms.travel.value=phase*1.32-.16;
    return true;
  }
  return {clear,play,advance};
}

export function makeRegionalMap({scene,labelLayer,core,extras,coreManifest,context,names,palette,onPick,schedule}){
  const root=new THREE.Group();root.visible=false;scene.add(root);
  const replaced=new Set(context.replacesCoreGroups||[]);
  const all=[...core.filter(m=>!replaced.has(m.userData.group)),...extras.flatMap(separatedRoots)];
  const groups=new Map(),sources=new Map(),boxes=new Map();
  const landmarks={...coreManifest.landmarks,...context.landmarks};
  for(const mesh of all){
    const p=mesh.userData.part,id=p.group,layer=p.layer||coreLayer(id);
    let box=boxes.get(id);
    if(!box){
      box=new THREE.Box3();boxes.set(id,box);sources.set(id,[]);
      groups.set(id,{group:id,layer,name:p.name||p.sourceName||id,nameZh:p.nameZh||names[id]||p.name||id,
        short:p.short,sourceName:p.sourceName||p.name,relatedGroups:[],upstream:[]});
    }
    box.union(mesh.geometry.boundingBox);sources.get(id).push(mesh);
  }
  const structures=[...groups.values()];
  const rootPaths={superiorTrunk:['rootC5','rootC6'],middleTrunk:['rootC7'],inferiorTrunk:['rootC8','rootT1'],
    axillaryNerve:['rootC5','rootC6'],suprascapularNerve:['rootC5','rootC6'],nerveToSubclavius:['rootC5','rootC6'],
    dorsalScapularNerve:['rootC5'],longThoracicNerve:['rootC5','rootC6','rootC7']};
  for(const s of structures){
    const box=boxes.get(s.group),supplied=landmarks[s.group]||sources.get(s.group)[0].userData.part.anchor;
    s.anchor=Array.isArray(supplied)?supplied:box.getCenter(new V()).toArray();
    const mapping=innervation[s.group];
    if(mapping)s.relatedGroups=structures.filter(m=>m.layer==='muscles'&&mapping[0].test((m.name+' '+m.group).toLowerCase())).map(m=>m.group);
    s.upstream=[...(mapping?.[1]||[]),...(rootPaths[s.group]||[])].filter(key=>groups.has(key));
  }
  const bounds=new THREE.Box3();for(const box of boxes.values())bounds.union(box);
  const size=bounds.getSize(new V());
  const fallback={target:bounds.getCenter(new V()).toArray(),height:size.y*1.22,width:size.x*1.2,direction:[-.2,.03,1]};
  const regions=[];
  for(const [id,title,source] of regionList){
    const fit=context.regionViews?.[source]||(id==='whole'?fallback:null);
    if(!fit)continue;
    const frame={...fit,...cameraGuides[id]};
    regions.push({id,title,source,...frame,width:frame.width??frame.height*(id==='whole' ? .56 : .82)});
  }
  const overviewAnchors={},overviewAlternates={};
  for(const [id,height] of Object.entries(labelHeights))if(sources.has(id)){
    const meshes=sources.get(id),center=boxes.get(id).getCenter(new V());
    overviewAnchors[id]=surfaceAtHeight(meshes,height,center);
    overviewAlternates[id]=[-.012,.012,-.035,.035].map(offset=>new V(...surfaceAtHeight(meshes,height+offset,center)));
  }
  const data={structures,regions};
  const batches=new Map();
  for(const layer of Object.keys(hues)){
    const meshes=all.filter(m=>groups.get(m.userData.group).layer===layer);
    if(meshes.length)batches.set(layer,batchLayer(meshes,root,layer));
  }
  const pulse=makePulse(root),styles=new Map();
  let chosen=null,surfaces=[],opaque=[],labels=new Map(),active=false;
  function baseTint(s,colored){
    if(s.group==='labrum')return palette.labrum;
    if(s.group==='spinalCordWhiteMatter')return '#fff0cc';
    if(s.layer==='bones'&&colored)return palette[s.group]||boneTint(s.group);
    return hues[s.layer];
  }
  function style({layers,colored,muscleOpacity,selected,emphasis,peeled,pulse:animate}){
    chosen=groups.has(selected)?selected:null;
    const selectedPart=groups.get(chosen),highlight=groups.get(emphasis);
    const changed=new Set();
    const related=new Set(highlight?.relatedGroups),upstream=new Set(highlight?.upstream);
    if(emphasis==='brachialPlexusRoots')for(const id of rootIds)upstream.add(id);
    for(const s of structures){
      const id=s.group,layer=s.layer;
      let color=baseTint(s,colored),opacity=1;
      if(layer==='bones')opacity=layers.muscles&&!colored ? .56 : 1;
      if(layer==='muscles')opacity=muscleOpacity;
      if(highlight?.layer==='nerves'){
        if(id===emphasis){
          color=layer==='nerves'?'#ffca30':layer==='muscles'?'#ee8172':color;
          opacity=1;
        }else if(related.has(id)){color='#f04c43';opacity=.84;}
        else if(upstream.has(id)){color='#ffce32';opacity=.98;}
        else if(id==='spinalCordWhiteMatter')opacity=.80;
        else if(layer==='bones')opacity=.47;
        else if(layer==='muscles')opacity=muscleOpacity*.46;
        else opacity=.21;
      }else if(emphasis===id&&layer==='muscles'&&muscleOpacity>0){
        color='#e88163';opacity=1;
      }else if(emphasis===id&&layer!=='muscles'){
        color=layer==='bones'?'#f9e0ab':layer==='arteries'?'#ff7468':'#88b8ff';
        opacity=1;
      }
      const passThrough=layer==='muscles'&&peeled.has(id);
      if(passThrough)opacity=Math.min(.085,opacity*.19);
      if(!layers[layer])opacity=0;
      const previous=styles.get(id);
      if(previous?.color===color&&previous.opacity===opacity&&previous.passThrough===passThrough)continue;
      styles.set(id,{color,opacity,passThrough,solid:opacity>=.98,rgba:rgba(color,opacity)});
      changed.add(layer);
    }
    for(const layer of changed)batches.get(layer)?.(styles);
    if(changed.size){
      surfaces=all.filter(m=>{const s=styles.get(m.userData.group);return s.opacity>.018&&!s.passThrough;});
      opaque=surfaces.filter(m=>styles.get(m.userData.group).solid);
    }
    if(highlight?.layer!=='nerves'||chosen===emphasis)pulse.clear();
    if(animate&&selectedPart?.layer==='nerves'&&chosen!=='spinalCordWhiteMatter'){
      const parent=groups.get(selectedPart.upstream[0]),box=boxes.get(chosen);
      const proximal=parent?new V(...parent.anchor):new V(...selectedPart.anchor);
      if(!parent)proximal.y=box.max.y+.015;
      pulse.play(sources.get(chosen),proximal);
    }
    schedule();
  }
  function pick(raycaster){
    const hits=raycaster.intersectObjects(surfaces,false);
    if(!hits.length)return null;
    let first=hits[0];
    // A visible nerve or vessel can run behind deliberately translucent muscle.
    // An opaque foreground bone puts a firm end to that line of sight.
    for(const hit of hits){
      const g=hit.object.userData.group,s=groups.get(g),state=styles.get(g);
      if(['nerves','arteries','veins'].includes(s.layer)&&state.opacity>.24){first=hit;break;}
      if(state.solid)break;
    }
    return {name:first.object.userData.group,point:first.point};
  }
  const projected=new V(),ndc=new THREE.Vector2(),occlusionRay=new THREE.Raycaster();
  // Consecutive source faces stay together. A missed box skips the whole
  // group, and the first true foreground triangle is enough to hide a pin.
  const blocksByGeometry=new WeakMap();
  const corner=new V(),intersection=new V(),a=new V(),b=new V(),c=new V();
  function occludes(mesh,ray,limitSq){
    const g=mesh.geometry,pos=g.attributes.position,index=g.index.array,blockSize=192;
    function reaches(box){
      return box.containsPoint(ray.origin)||Boolean(ray.intersectBox(box,intersection)&&ray.origin.distanceToSquared(intersection)<=limitSq);
    }
    // All source vertices are stored in the same specimen coordinates.
    if(!reaches(g.boundingBox))return false;
    let blocks=blocksByGeometry.get(g);
    if(!blocks){
      blocks=[];
      for(let first=0;first<index.length;first+=blockSize){
        const box=new THREE.Box3(),end=Math.min(first+blockSize,index.length);
        for(let i=first;i<end;i++)box.expandByPoint(corner.fromBufferAttribute(pos,index[i]));
        blocks.push(box);
      }
      blocksByGeometry.set(g,blocks);
    }
    for(let j=0;j<blocks.length;j++){
      if(!reaches(blocks[j]))continue;
      const end=Math.min((j+1)*blockSize,index.length);
      for(let i=j*blockSize;i<end;i+=3){
        a.fromBufferAttribute(pos,index[i]);b.fromBufferAttribute(pos,index[i+1]);c.fromBufferAttribute(pos,index[i+2]);
        if(ray.intersectTriangle(a,b,c,true,intersection)&&ray.origin.distanceToSquared(intersection)<=limitSq)return true;
      }
    }
    return false;
  }
  function labelIds(span,region){
    const wanted=[];
    if(chosen){
      const s=groups.get(chosen);
      wanted.push(chosen,...s.upstream,...s.relatedGroups);
      if((region==='axilla'||region==='shoulder')&&s.layer==='nerves'&&span<.60)wanted.push(...rootIds);
      return [...new Set(wanted)].filter(id=>groups.has(id)&&styles.get(id).opacity>.018&&!styles.get(id).passThrough);
    }
    if(region==='axilla'&&span<.45){
      wanted.push(...neckLabels);if(!groups.has('rootC5'))wanted.unshift('brachialPlexusRoots');
    }
    else wanted.push(...mainNerves);
    if(span<.30)wanted.push(...regionalLabels.filter(id=>id!=='brachialPlexusRoots'||!groups.has('rootC5')));
    if(span<.23)wanted.push(...structures.filter(s=>s.layer==='nerves'||s.layer==='arteries').map(s=>s.group));
    if(span<.15)wanted.push(...structures.map(s=>s.group));
    return [...new Set(wanted)].filter(key=>groups.has(key)&&styles.get(key).opacity>.018&&!styles.get(key).passThrough);
  }
  function removeLabels(){
    for(const element of labels.values())element.remove();
    labels.clear();
  }
  const samplePoints=new Map();
  function surfaceSamples(id){
    if(samplePoints.has(id))return samplePoints.get(id);
    const samples=[];
    for(const {geometry} of sources.get(id)){
      const index=geometry.index.array,p=geometry.attributes.position.array,faces=index.length/3;
      for(let n=0;n<12;n++){
        const face=Math.floor((n+.5)*faces/12)*3;
        const a=index[face]*3,b=index[face+1]*3,c=index[face+2]*3;
        samples.push(new V((p[a]+p[b]+p[c])/3,(p[a+1]+p[b+1]+p[c+1])/3,(p[a+2]+p[b+2]+p[c+2])/3));
      }
    }
    samplePoints.set(id,samples);return samples;
  }
  function projectLabels({camera,width,height,region,moving,enabled}){
    if(!active||!enabled){removeLabels();return;}
    if(moving){
      for(const e of labels.values())if(!e.hidden)e.hidden=true;
      return;
    }
    const span=(camera.top-camera.bottom)/camera.zoom;
    const regionId=view(region).id,regionAnchors=context.regionLandmarks?.[view(region).source];
    const overview=regionId==='whole'||regionId==='arm'||regionId==='forearm';
    const max=width<480?8:span>.54?8:regionId==='axilla'?17:13,rectangles=[],placed=new Set();
    const candidates=labelIds(span,regionId);
    // Stop before dense hand dissection creates unbounded label or raycast work.
    let depthTests=0;
    function labelSite(id,anchor,w,h){
      projected.copy(anchor).project(camera);
      const x=(projected.x+1)*width/2,y=(1-projected.y)*height/2;
      if(projected.z< -1||projected.z>1||x<6||y<30||x>width-7||y>height-30)return null;
      const offsets=[[x-w/2,y-10],[x+4,y-10],[x-w-4,y-10],[x-w/2,y+2],[x-w/2,y-22]];
      if(width<480&&rootIds.includes(id)){
        const right=rootIds.indexOf(id)%2===0;
        offsets.unshift([right?x+5:x-w-5,y-9]);
        offsets.push([x+10,y-23],[x-w-10,y+4],[x-w-10,y-23],[x+10,y+4]);
      }
      for(const [left,top] of offsets){
        const l=clamp(left,4,Math.max(4,width-w-4));
        const rect={l,t:top,r:l+w,b:top+h,x,y};
        if(rectangles.some(q=>q.l<rect.r+2&&q.r>rect.l-2&&q.t<rect.b+2&&q.b>rect.t-2))continue;
        ndc.set(projected.x,projected.y);occlusionRay.setFromCamera(ndc,camera);
        const depth=anchor.clone().sub(occlusionRay.ray.origin).dot(occlusionRay.ray.direction);
        const tolerance=clamp(span/height*1.9,.0008,.0036);
        const far=Math.max(0,depth-tolerance);depthTests++;
        return opaque.some(mesh=>mesh.userData.group!==id&&occludes(mesh,occlusionRay.ray,far*far))?null:rect;
      }
      return null;
    }
    for(const id of candidates){
      if(placed.size>=max||depthTests>=62)break;
      const s=groups.get(id),coords=(overview&&overviewAnchors[id])||regionAnchors?.[id]||s.anchor;
      const anchor=new V(...coords);
      const title=document.documentElement.lang==='en'?(window.atlasText?.(s.short||s.nameZh)||s.name):(s.short||s.nameZh),w=clamp([...title].reduce((n,c)=>n+(c.charCodeAt(0)>255?11.5:6.4),13),29,132),h=width<801||touchLabels.matches?25:22;
      let place=labelSite(id,anchor,w,h);
      if(!place&&overview&&overviewAlternates[id])for(const point of overviewAlternates[id]){
        place=labelSite(id,point,w,h);if(place)break;
      }
      if(!place&&!overview&&s.layer==='nerves'){
        const nearby=surfaceSamples(id).map(p=>({p,d:p.distanceToSquared(anchor)})).sort((a,b)=>a.d-b.d);
        for(const {p,d} of s.short?nearby:nearby.slice(0,6)){
          if(depthTests>=62||d>.085**2)break;
          place=labelSite(id,p,w,h);if(place)break;
        }
      }
      if(!place)continue;
      rectangles.push(place);placed.add(id);
      let el=labels.get(id);
      if(!el){
        el=document.createElement('button');el.type='button';el.className='map-pin';el.dataset.group=id;el.dataset.layer=s.layer;
        el.textContent=title;el.setAttribute('aria-label',s.nameZh);
        el.addEventListener('click',()=>onPick(id,'label'));
        labelLayer.append(el);labels.set(id,el);
      }
      if(el.textContent!==title)el.textContent=title;
      el.hidden=false;el.dataset.selected=String(id===chosen);
      el.dataset.modelX=place.x.toFixed(2);el.dataset.modelY=place.y.toFixed(2);
      el.style.transform='translate('+Math.round(place.l)+'px,'+Math.round(place.t)+'px)';
    }
    for(const [id,el] of labels)if(!placed.has(id)){el.remove();labels.delete(id);}
  }
  function view(id){return regions.find(v=>v.id===id||v.source===id)||regions[0];}
  function focus(id){
    const box=boxes.get(id),s=box.getSize(new V()),c=box.getCenter(new V());
    return {target:c.toArray(),height:Math.max(.055,s.y*1.40,s.x*1.38,s.z*1.36)};
  }
  return {data,get:id=>groups.get(id),view,focus,style,pick,projectLabels,
    enter(){active=true;root.visible=true;},leave(){active=false;root.visible=false;pulse.clear();removeLabels();},
    advancePulse:pulse.advance};
}
