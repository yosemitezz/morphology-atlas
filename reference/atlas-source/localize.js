// Additional study terms for the Z-Anatomy joint and peripheral nerve specimen.
const elementary = Object.fromEntries(`glenoid labrum=关节盂唇
acetabular labrum=髋臼唇
anterior cruciate ligament=前交叉韧带
posterior cruciate ligament=后交叉韧带
medial meniscus=内侧半月板
lateral meniscus=外侧半月板
patellar ligament=髌韧带
tibial collateral ligament=胫侧副韧带
fibular collateral ligament=腓侧副韧带
superior glenohumeral ligament=盂肱上韧带
middle glenohumeral ligament=盂肱中韧带
inferior glenohumeral ligament=盂肱下韧带
coracohumeral ligament=喙肱韧带
coracoacromial ligament=喙肩韧带
coracoclavicular ligament=喙锁韧带
transverse humeral ligament=肱骨横韧带
acromioclavicular ligament=肩锁韧带
superior transverse scapular ligament=肩胛上横韧带
inferior transverse scapular ligament=肩胛下横韧带
subdeltoid bursa=三角肌下囊
subacromial bursa=肩峰下囊
deltoid fascia=三角肌筋膜
subscapularis muscle=肩胛下肌
teres minor muscle=小圆肌
teres major muscle=大圆肌
supraspinatus muscle=冈上肌
infraspinatus muscle=冈下肌
acromial part of deltoid muscle=三角肌肩峰部
clavicular part of deltoid muscle=三角肌锁骨部
scapular spinal part of deltoid muscle=三角肌肩胛冈部
long head of triceps brachii=肱三头肌长头
trapezium bone=大多角骨
trapezoid bone=小多角骨
capitate bone=头状骨
hamate bone=钩骨
pisiform bone=豌豆骨
scaphoid bone=手舟骨
lunate bone=月骨
triquetral bone=三角骨
flexor retinaculum=屈肌支持带
transverse carpal ligament=腕横韧带
iliolumbar ligament=髂腰韧带
inguinal ligament=腹股沟韧带
sacrospinous ligament=骶棘韧带
sacrotuberous ligament=骶结节韧带
transverse acetabular ligament=髋臼横韧带
ligament of head of femur=股骨头韧带
iliofemoral ligament=髂股韧带
ischiofemoral ligament=坐股韧带
pubofemoral ligament=耻股韧带
annular ligament of radius=桡骨环状韧带
anular ligament of radius=桡骨环状韧带
interosseous membrane of forearm=前臂骨间膜
anterior talofibular ligament=距腓前韧带
posterior talofibular ligament=距腓后韧带
calcaneofibular ligament=跟腓韧带
ligamentum flavum=黄韧带
anterior longitudinal ligament=前纵韧带
posterior longitudinal ligament=后纵韧带
supraspinous ligament=棘上韧带
nuchal ligament=项韧带`.split('\n').map(line=>line.split('=')));
const joints={'glenohumeral':'肩','acromioclavicular':'肩锁','sternoclavicular':'胸锁','temporomandibular':'颞下颌','elbow':'肘','hip':'髋','knee':'膝','ankle':'踝','talocrural':'距小腿','radiocarpal':'桡腕','proximal radioulnar':'桡尺近侧','distal radioulnar':'桡尺远侧','sacroiliac':'骶髂'};
export function localizeNeuro(parts,nerveTerms,equivalents){
 for(const part of parts){
 if(part.lateralityUncertain)continue;
 const original=part.name.toLowerCase(),match=original.match(/^(right|left)\s+/),side=match?(match[1]==='left'?'左':'右'):'',base=original.replace(/^(right|left)\s+/,'').trim();
 let term=nerveTerms[base]||elementary[base];const joint=base.match(/^articular (capsule|disc|disk) of (.+) joint$/);
 if(!term&&joint&&joints[joint[2]])term=joints[joint[2]]+'关节'+(joint[1]==='capsule'?'囊':'盘');
 if(term)part.nameZh=side+term;
 else if(!part.nameZh){const equivalent=equivalents[original.replace(/ muscle$/,'')];if(typeof equivalent==='string')part.nameZh=equivalent;}
 }
}
