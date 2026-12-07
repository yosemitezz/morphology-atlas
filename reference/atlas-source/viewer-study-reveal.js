import * as THREE from './vendor/three.module.min.js';
import {boxEntry,surfaceDistance} from './viewer-picking.js';

// Sample the selected surface once. Only muscles physically between a sampled
// target point and the orthographic camera are candidates for temporary fading.
export function createStudyReveal(target,batch,range,batches,camera,scene,color) {
  const attribute=batch.geometry.getAttribute('position');
  const indices=batch.allIndices.subarray(range.indexStart,range.indexStart+target.indexCount);
  const point=new THREE.Vector3(),other=new THREE.Vector3(),ndc=new THREE.Vector3(),ray=new THREE.Raycaster();
  const muscles=[];
  for(const candidate of batches){
    if(!candidate.mesh.visible)continue;
    const opaque=new Set(candidate.drawn.map(r=>r.id));
    for(const part of candidate.ranges)if(part.p.system==='muscular'&&opaque.has(part.p.id))muscles.push([candidate,part]);
  }
  const covered=new Set();
  const triangles=indices.length/3, samples=Math.min(22,triangles);
  for(let step=0;step<samples;step++){
    const at=3*Math.floor((step+.5)*triangles/samples);
    point.fromBufferAttribute(attribute,indices[at]);
    point.add(other.fromBufferAttribute(attribute,indices[at+1]));
    point.add(other.fromBufferAttribute(attribute,indices[at+2])).multiplyScalar(1/3);
    ndc.copy(point).project(camera);
    if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)continue;
    ray.setFromCamera(ndc,camera);
    const limit=Math.max(0,point.distanceTo(ray.ray.origin)-.00015);
    for(const [candidate,part] of muscles){
      if(covered.has(part.p.id)||!Number.isFinite(boxEntry(ray.ray,part.p.bounds,limit)))continue;
      if(Number.isFinite(surfaceDistance(ray.ray,candidate,part,limit,false,true)))covered.add(part.p.id);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',attribute);
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.boundingSphere=batch.geometry.boundingSphere;
  const material=new THREE.MeshBasicMaterial({color,side:THREE.FrontSide,transparent:true,opacity:.84,
    depthTest:true,depthFunc:THREE.GreaterDepth,depthWrite:false,toneMapped:false});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',
      '#include <alphatest_fragment>\n if(mod(gl_FragCoord.x + gl_FragCoord.y, 9.0) > 5.2) discard;');
  };
  const trace=new THREE.Mesh(geometry,material);trace.renderOrder=6;scene.add(trace);
  return {covered,dispose(){trace.removeFromParent();geometry.deleteAttribute('position');geometry.dispose();material.dispose()}};
}
