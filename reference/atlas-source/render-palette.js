// Teaching colours are bilateral by anatomical name. Named small bones have distinct neighbours.
const ivory = '#e0d6c4';
const tissues = {
  skeletal: ivory, connective: '#c4d6d4', muscular: '#c67469', nervous: '#dab875',
  arterial: '#b84d51', venous: '#6688a3', cardiac: '#ac6063', digestive: '#b98b72',
  respiratory: '#d29f9c', sensory: '#b3bdad', integumentary: '#d0aa8a',
  reproductive: '#bd9099', urinary: '#ae7362', endocrine: '#b99c73', lymphatic: '#82a492',pregnancy:'#c18f95'
};
const systems = {
  skeletal:'#cbb993', connective:'#8ab8b0', muscular:'#ca8377', nervous:'#e5bf69', arterial:'#cb655f', venous:'#6688ad',
  cardiac:'#a36376', digestive:'#c49871', respiratory:'#a8a4bd', sensory:'#8eb1ba',
  integumentary:'#c3a995', reproductive:'#b991a9', urinary:'#b49977', endocrine:'#b2ad77', lymphatic:'#81a58a',pregnancy:'#be8d93'
};
const teaching = ['#d09d78','#83a6b7','#d7be89','#a79db9','#84b4a3','#c78d90','#9ba7c2','#a6af82','#c39d81','#a2bbc2','#b997af','#bbc7a5'];
const landmarks = [
  [/scaphoid|talus|malleus|clavicle|femur|radius\b/i,0],
  [/lunate|calcaneus|incus\b|humerus|tibia\b/i,1],
  [/triquetr|cuboid|stapes|scapula|ulna\b/i,2],
  [/pisiform|navicular|fibula|patella/i,3],
  [/trapezium|medial cuneiform/i,4], [/trapezoid|intermediate cuneiform/i,5],
  [/capitate|lateral cuneiform/i,6], [/hamate/i,7],
];
const roughness = {skeletal:.54,connective:.43,muscular:.445,arterial:.34,venous:.365,nervous:.50,sensory:.41};
const special = [
  [/menisc(?:us|i)\b|articular (?:disc|disk)|\blabrum\b/i,'#88afa9',.5],
  [/cartilage|cartilaginous/i,'#b6cdcf',.44],
  [/ligament|retinaculum/i,'#c8b085',.58],
  [/articular capsule|joint capsule/i,'#bbc9c0',.61],
  [/tendon|aponeurosis/i,'#e0d8bc',.43],
  [/enamel|\btooth\b|\bmolar\b|incisor/i,'#eee5cc',.39],
];
function hashName(name){let h=2166136261;for(let i=0;i<name.length;i++)h=Math.imul(h^name.charCodeAt(i),16777619);return h>>>0;}
export function materialStyle(part){
  const name=part.name.toLowerCase().replace(/\b(?:right|left)\b/g,'').trim();
  const index=landmarks.find(([pattern])=>pattern.test(name))?.[1] ?? hashName(name)%teaching.length;
  const accent=special.find(([pattern])=>pattern.test(name));
  return {natural:accent?.[1]??tissues[part.system]??'#b1bab1',roughness:accent?.[2]??roughness[part.system]??.58,
    distinct:teaching[index],system:systems[part.system]??'#adac96'};
}

// Per-vertex relief from the signed mean displacement of the one-ring
// neighbours along a vertex normal. Does not move vertices or change ray hits.
// Normalizing by edge length keeps it independent of scan units and zoom.
export function reliefBytes(pos,norm,indices){
  const n=pos.length/3,score=new Float32Array(n),weight=new Float32Array(n);
  const scale=norm instanceof Int16Array?32767:norm instanceof Int8Array?127:1;
  function edge(a,b){
    const i=a*3,j=b*3;
    const x=pos[j]-pos[i],y=pos[j+1]-pos[i+1],z=pos[j+2]-pos[i+2];
    const length=Math.sqrt(x*x+y*y+z*z);
    score[a]+=norm[i]*x+norm[i+1]*y+norm[i+2]*z;
    score[b]-=norm[j]*x+norm[j+1]*y+norm[j+2]*z;
    weight[a]+=length;weight[b]+=length;
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];edge(a,b);edge(b,c);edge(c,a);
  }
  const bytes=new Uint8Array(n);
  for(let i=0;i<n;i++){
    const valley=weight[i]?score[i]/(scale*weight[i]):0;
    bytes[i]=Math.round(255*Math.min(1,Math.max(0,(valley-.012)*4.1)));
  }
  return bytes;
}
export function reliefShader(shader){
  shader.vertexShader='attribute float atlasRelief; varying float vRelief;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\n vRelief=atlasRelief;');
  shader.fragmentShader='varying float vRelief;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>',`
      float grazing=1.0-clamp(abs(normal.z),0.0,1.0);
      float softEdge=grazing*grazing*(0.40+0.60*max(dot(normal,vec3(0.76,0.65,0.0)),0.0));
      outgoingLight=outgoingLight*(1.0-0.245*vRelief)+vec3(0.060,0.080,0.092)*softEdge;
      #include <opaque_fragment>`);
}
