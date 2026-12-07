// Exact source names keep a neighbouring ligament, tooth or vessel from being selected by accident.
const wrist=[
 ['scaphoid bone','手舟骨'],['lunate bone','月骨'],['triquetrum bone','三角骨'],['pisiform bone','豌豆骨'],
 ['trapezium bone','大多角骨'],['trapezoid bone','小多角骨'],['capitate bone','头状骨'],['hamate bone','钩骨']
];
const tarsus=[
 ['talus','距骨'],['calcaneus','跟骨'],['navicular bone','足舟骨'],['medial cuneiform bone','内侧楔骨'],
 ['intermediate cuneiform bone','中间楔骨'],['lateral cuneiform bone','外侧楔骨'],['cuboid bone','骰骨']
];
const ear=[['malleus','锤骨'],['incus','砧骨'],['stapes','镫骨']];
const digits=['first','second','third','fourth','fifth'];
function phalanges(region){
 const labels=region==='hand'?['拇指','示指','中指','环指','小指']:['𧿹趾','第二趾','第三趾','第四趾','第五趾'];
 const pieces=[];
 digits.forEach((digit,i)=>{
   for(const [segment,cn] of [['proximal','近节'],['middle','中节'],['distal','远节']]){
     if(i===0 && segment==='middle')continue;
     pieces.push([segment+' phalanx of '+digit+' finger of '+region,labels[i]+cn+(region==='hand'?'指骨':'趾骨')]);
   }
 });
 return pieces;
}
export const closeups=[
 {id:'ear',title:'听小骨链',en:'Auditory ossicles',items:ear,view:'iso-front-right',source:'14.1',note:'先找环形的镫骨，再向外追踪到砧骨和锤骨。可在三个结构之间切换特写。'},
 {id:'wrist',title:'八块腕骨',en:'Carpus',items:wrist,view:'front',source:'8.2',note:'从拇指侧向小指侧辨认近侧列与远侧列。豌豆骨位于三角骨掌侧，可转到侧面观察。'},
 {id:'tarsus',title:'七块跗骨',en:'Tarsus',items:tarsus,view:'top',source:'8.4',note:'从距骨头向前找足舟骨与三块楔骨，再到足外侧辨认骰骨。'},
 {id:'seeds',title:'足底籽骨',en:'Hallucal sesamoids',items:[['sesamoid bones of foot','足底籽骨组']],view:'bottom',source:'8.4',note:'从足底侧观察大趾跖趾关节附近的籽骨。此标本把同一侧的籽骨收在一个可选组件中。'},
 {id:'fingers',title:'手指骨',en:'Hand phalanges',items:phalanges('hand'),view:'front',source:'8.2',note:'从近节追踪到远节。拇指有两节指骨，其余各指有三节。'},
 {id:'toes',title:'足趾骨',en:'Foot phalanges',items:phalanges('foot'),view:'top',source:'8.4',note:'比较大趾与其他四趾的节数，将同一趾的近、远节分别放大辨认。'}
];
// Z-Anatomy separates the 22 skull bones and the 28 individually modelled teeth.
const skullNames=['frontal bone','occipital bone','ethmoid bone','sphenoid bone','vomer','mandible'];
for(const side of ['left','right']){
 for(const bone of ['parietal bone','temporal bone','maxilla','zygomatic bone','nasal bone','lacrimal bone','palatine bone','inferior nasal concha bone']){
   skullNames.push(side+' '+bone);
 }
 for(const arch of ['upper','lower']){
   for(const tooth of ['medial incisor','lateral incisor','canine','first premolar','second premolar','first molar tooth','second molar tooth']){
     skullNames.push(side+' '+arch+' '+tooth);
   }
 }
}
export const locations=[
 {id:'skull',title:'颅面',mode:'neuro',names:skullNames,view:'iso-front-right'},
 {id:'neck',title:'颈椎',mode:'male',names:['atlas','axis','third cervical vertebra','fourth cervical vertebra','fifth cervical vertebra','sixth cervical vertebra','seventh cervical vertebra'],view:'iso-front-right'},
 {id:'chest',title:'胸廓',mode:'male',rule:'thorax',view:'iso-front-right'},
 {id:'spine',title:'脊柱',mode:'male',group:'vertebral column',view:'iso-back-right'},
 {id:'shoulder',title:'肩部',mode:'neuro',paired:true,names:['scapula','clavicle','humerus','glenoid labrum','articular capsule of glenohumeral joint'],focus:['glenoid labrum','articular capsule of glenohumeral joint'],view:'iso-front-right'},
 {id:'elbow',title:'肘部',mode:'neuro',paired:true,names:['radius','ulna','humerus','articular capsule of elbow joint','annular ligament of radius','anular ligament of radius'],focus:['articular capsule of elbow joint','anular ligament of radius','annular ligament of radius'],view:'iso-front-right'},
 {id:'wrist-region',title:'手腕',mode:'neuro',paired:true,names:wrist.map(k=>k[0]),view:'front'},
 {id:'abdomen',title:'肝胆区',mode:'male',groups:['liver','gallbladder'],view:'iso-front-right'},
 {id:'pelvis',title:'骨盆',mode:'male',names:['right hip bone','left hip bone','sacrum','coccyx'],view:'iso-front-right'},
 {id:'hip',title:'髋部',mode:'neuro',paired:true,names:['hip bone','femur','acetabular labrum','articular capsule of hip joint'],focus:['acetabular labrum','articular capsule of hip joint'],view:'iso-front-right'},
 {id:'knee',title:'膝部',mode:'neuro',paired:true,names:['femur','tibia','fibula','patella','anterior cruciate ligament','posterior cruciate ligament','medial meniscus','lateral meniscus'],focus:['patella','medial meniscus','lateral meniscus'],view:'iso-front-right'},
 {id:'ankle',title:'踝足',mode:'neuro',paired:true,names:tarsus.map(k=>k[0]),view:'iso-front-right'},
 {id:'brain',title:'脑',mode:'male',group:'brain',view:'iso-front-right'},
 {id:'heart',title:'心脏',mode:'male',group:'heart',view:'iso-front-right'},
 {id:'lungs',title:'双肺',mode:'male',groups:['right lung','left lung'],view:'front'}
];
export function resolveLocation(item,atlas,side){
 const prefix=item.paired?side+' ':'';
 const names=new Set((item.names||[]).map(x=>prefix+x));
 const focal=new Set((item.focus||[]).map(x=>prefix+x));
 const groupNames=new Set(item.groups||(item.group?[item.group]:[]));
 const ids=new Set((atlas.concepts||[]).filter(c=>groupNames.has(c.name.toLowerCase())).flatMap(c=>c.elements||[]));
 const pieces=atlas.parts.filter(p=>{
   const name=p.name.toLowerCase();
   if(ids.has(p.id)||names.has(name))return true;
   return item.rule==='thorax' && /(^manubrium$|body of sternum|xiphoid process| rib$|costal cartilage$|thoracic vertebra$)/.test(name);
 });
 const center=pieces.filter(p=>focal.has(p.name.toLowerCase()));
 return {pieces,focus:center.length?center:pieces};
}
export function resolveCloseup(item,atlas,side){
 const index=new Map(atlas.parts.map(p=>[p.name.toLowerCase(),p]));
 return item.items.map(([name,zh])=>({part:index.get(side+' '+name),zh})).filter(row=>row.part);
}
