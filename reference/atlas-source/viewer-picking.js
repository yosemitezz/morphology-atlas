// Geometry is stored in one shared world coordinate system. Intersect source
// component bounds before examining their original, undecimated triangles.
export function boxEntry(ray,bounds,limit=Infinity){
  const origin=ray.origin,direction=ray.direction,lo=bounds[0],hi=bounds[1];
  let near=0,far=limit;
  for(let axis=0;axis<3;axis++){
    const at=origin.getComponent(axis),step=direction.getComponent(axis),low=lo[axis]-1e-7,high=hi[axis]+1e-7;
    if(Math.abs(step)<1e-12){if(at<low||at>high)return Infinity;continue}
    const a=(low-at)/step,b=(high-at)/step;
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
    if(near>far+1e-8)return Infinity;
  }
  return Math.max(0,near);
}

// Möller–Trumbore on the original world-space vertex and index buffers.
// A distance suffices both for measuring a surface and for testing occlusion.
export function surfaceDistance(ray,batch,range,limit,frontOnly=false,any=false){
  const v=batch.geometry.attributes.position.array,indices=batch.allIndices;
  const ox=ray.origin.x,oy=ray.origin.y,oz=ray.origin.z,dx=ray.direction.x,dy=ray.direction.y,dz=ray.direction.z;
  let nearest=Infinity;
  for(let i=range.indexStart,end=i+range.p.indexCount;i<end;i+=3){
    const ai=indices[i]*3,bi=indices[i+1]*3,ci=indices[i+2]*3;
    const ax=v[ai],ay=v[ai+1],az=v[ai+2];
    const ex=v[bi]-ax,ey=v[bi+1]-ay,ez=v[bi+2]-az,fx=v[ci]-ax,fy=v[ci+1]-ay,fz=v[ci+2]-az;
    const px=dy*fz-dz*fy,py=dz*fx-dx*fz,pz=dx*fy-dy*fx;
    const determinant=ex*px+ey*py+ez*pz;
    if(frontOnly?determinant<=1e-18:Math.abs(determinant)<=1e-18)continue;
    const tx=ox-ax,ty=oy-ay,tz=oz-az,inv=1/determinant;
    const u=(tx*px+ty*py+tz*pz)*inv;if(u<0||u>1)continue;
    const qx=ty*ez-tz*ey,qy=tz*ex-tx*ez,qz=tx*ey-ty*ex;
    const w=(dx*qx+dy*qy+dz*qz)*inv;if(w<0||u+w>1)continue;
    const distance=(fx*qx+fy*qy+fz*qz)*inv;
    if(distance<0||distance>limit||distance>=nearest)continue;
    if(any)return distance;nearest=distance;
  }
  return nearest;
}

export function pickOriginalSurface(ray,batches,include,alphaFor){
  const solid=[],translucent=[];
  for(const batch of batches)for(const range of batch.ranges){
    if(!include(batch,range.p.id))continue;
    const entry=boxEntry(ray,range.p.bounds);if(!Number.isFinite(entry))continue;
    (alphaFor(range.p.id)<1?translucent:solid).push({entry,batch,range});
  }
  function closest(candidates,frontOnly){
    candidates.sort((a,b)=>a.entry-b.entry);
    let closestDistance=Infinity,chosen=null;
    for(const {entry,batch,range} of candidates){
      if(entry>closestDistance+1e-8)break;
      const distance=surfaceDistance(ray,batch,range,closestDistance,frontOnly);
      if(distance<closestDistance){closestDistance=distance;chosen=range.p.id}
    }
    return chosen?{id:chosen,distance:closestDistance}:null;
  }
  return closest(solid,false)||closest(translucent,true);
}
