// While the plane is moving only its intersection segments are needed. Use the same
// active triangles and plane as the filled section, without constructing polygon rings.
export function tracePreview(points, indices, normal, offset, lines) {
  const distances=new Float32Array(points.length/3);
  for(let i=0,k=0;i<distances.length;i++,k+=3)
    distances[i]=normal.x*points[k]+normal.y*points[k+1]+normal.z*points[k+2]-offset;
  function addCrossing(a,b){
    const t=distances[a]/(distances[a]-distances[b]);a*=3;b*=3;
    lines.push(points[a]+t*(points[b]-points[a]),points[a+1]+t*(points[b+1]-points[a+1]),points[a+2]+t*(points[b+2]-points[a+2]));
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    const sa=distances[a]>=0,sb=distances[b]>=0,sc=distances[c]>=0;
    if(sa===sb&&sb===sc)continue;
    if(sa!==sb)addCrossing(a,b);else addCrossing(b,c);
    if(sc!==sa)addCrossing(c,a);else addCrossing(b,c);
  }
}
