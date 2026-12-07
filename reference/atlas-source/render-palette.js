// Teaching colours are bilateral by anatomical name. Named small bones have distinct neighbours.
const ivory = '#d7d4c9';
const tissues = {
  skeletal: ivory, connective: '#c4d6d4', muscular: '#b97570', nervous: '#dab875',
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
const roughness = {skeletal:.69,connective:.42,muscular:.62,arterial:.49,venous:.49,sensory:.41};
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
