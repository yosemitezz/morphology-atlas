import distalFacts from './atlas-distal-facts.js';

const tables='https://medicine.uams.edu/neuroscience/education/medical-school-courses/human-structure-module/anatomy-tables/';
const references={
  topography:['UAMS · 上肢局部解剖',tables+'topographical-anatomy-tables/topographical-anatomy-of-the-upper-limb/'],
  nerves:['UAMS · 上肢神经',tables+'nerve-tables/nerves-of-the-upper-limb/'],
  arteries:['UAMS · 上肢动脉',tables+'artery-tables/arteries-of-the-upper-limb/'],
  veins:['UAMS · 上肢静脉',tables+'vein-tables/selected-veins-of-the-upper-limb/'],
  muscles:['UAMS · 上肢肌',tables+'muscle-tables/muscles-of-the-upper-limb/'],
  axilla:['Texas Tech 医学院 · 腋区与肩后区','https://anatomy.ttuhscep.edu/musculoskeletal_system/axilla_tables.html'],
  plexus:['圣奥古斯丁健康科学大学 · 臂丛','https://mym.cdn.usa.edu/2dett4d/USA/UHSC/5120/01/mm/gross_anatomy/index.html'],
  circumflexVeins:['解剖研究 · 腋静脉与其属支','https://pmc.ncbi.nlm.nih.gov/articles/PMC6328140/'],
  forearm:['Texas Tech 医学院 · 前臂与腕','https://anatomy.ttuhscep.edu/musculoskeletal_system/forearm_tables.html'],
  handTable:['Texas Tech 医学院 · 手部','https://anatomy.ttuhscep.edu/musculoskeletal_system/hand_tables.html'],
  flow:['OpenStax · 体循环','https://openstax.org/books/anatomy-and-physiology/pages/20-5-circulatory-pathways'],
  terminology:['FIPAT · 上肢静脉术语','https://ifaa.unifr.ch/Public/EntryPage/TAH4692%20Part98A3%20EN.htm'],
  joints:['OpenStax · 滑膜关节','https://openstax.org/books/anatomy-and-physiology-2e/pages/9-6-anatomy-of-selected-synovial-joints']
};

// Entries describe anatomical structures. Selectable IDs and sides always come
// from the active specimen at runtime.
const facts={
  ...distalFacts,
  axillaryNerve:['腋神经','从臂丛后束发出，与旋肱后动脉穿过四边孔，绕肱骨外科颈走向三角肌深面。','支配三角肌、小圆肌，并传导上臂外侧上部皮肤的感觉。','nerves','topography'],
  suprascapularNerve:['肩胛上神经','从臂丛上干发出，经肩胛上横韧带深面的肩胛切迹进入冈上窝，再绕向冈下窝。','支配冈上肌和冈下肌，分别参与上臂外展和外旋。','nerves'],
  musculocutaneousNerve:['肌皮神经','从臂丛外侧束发出，穿喙肱肌后沿肱二头肌与肱肌之间下行。','支配臂前群肌，到肘部以后续为前臂外侧皮神经。','nerves'],
  medianNerve:['正中神经','臂丛内侧束与外侧束的分支在腋动脉附近汇合。主干沿上臂进入肘窝，再穿腕管入手。','支配多数前臂屈肌、部分鱼际肌，传导手掌桡侧及相关手指的感觉。','nerves','topography'],
  radialNerve:['桡神经','从臂丛后束发出，与肱深动脉沿肱骨后面的桡神经沟走行。','支配上臂与前臂后群肌，参与伸肘、伸腕和伸指。','nerves','arteries'],
  ulnarNerve:['尺神经','由臂丛内侧束发出，沿上臂内侧下行，在肘部经过肱骨内上髁后方。','支配大部分手内肌，也传导小指和环指尺侧的感觉。','nerves'],
  posteriorCord:['臂丛后束','由臂丛上、中、下三干的后股汇成，位于腋动脉第二段后方。','主要终支为腋神经和桡神经，还发出肩胛下神经及胸背神经。','nerves'],
  brachialPlexusRoots:['臂丛根','通常由 C5 至 T1 脊神经的前支组成，在前斜角肌和中斜角肌之间向外走行。','这些纤维经干、股、束重组，形成支配上肢的周围神经。','nerves'],
  superiorTrunk:['臂丛上干','通常由 C5、C6 脊神经前支在锁骨上方会合形成，向外分为前股和后股。','它发出肩胛上神经和锁骨下肌神经。前股参与形成外侧束，后股参与形成后束。','plexus'],
  middleTrunk:['臂丛中干','通常由 C7 脊神经前支延续而成，位于上干与下干之间，在锁骨附近分为前股和后股。','前股与上干前股会合为外侧束，后股与另外两干的后股会合为后束。','plexus'],
  inferiorTrunk:['臂丛下干','通常由 C8、T1 脊神经前支会合而成，位于第一肋上方，靠近锁骨下动脉。','前股延续为内侧束，后股参与形成后束，把纤维送往上肢的周围神经。','plexus'],
  longThoracicNerve:['胸长神经','由 C5–C7 脊神经前支发出，沿胸壁外侧在前锯肌表面下降。','支配前锯肌，帮助肩胛骨前伸、上回旋，并保持贴近胸壁。','nerves','muscles'],
  thoracodorsalNerve:['胸背神经','起于臂丛后束，沿腋后壁下降，进入背阔肌深面。','支配背阔肌，参与上臂后伸、内收和内旋。','nerves','muscles'],
  axillaryArtery:['腋动脉','锁骨下动脉越过第一肋外侧缘后改称腋动脉。胸小肌从其前方经过，大圆肌下缘以远续为肱动脉。','通过肩胛下动脉、旋肱动脉等分支，为肩带、胸壁及上肢供血。','arteries'],
  thoracoacromialArtery:['胸肩峰动脉','起自腋动脉第二段，在胸小肌上缘附近向前穿过锁胸筋膜后分支。','经胸肌支、三角肌支、肩峰支和锁骨支，为前胸壁和肩前上方供血。','arteries','axilla'],
  posteriorCircumflexHumeralArtery:['旋肱后动脉','起于腋动脉第三段，与腋神经一起穿四边孔，绕过肱骨外科颈后方。','向三角肌和肱骨近端周围组织供血，并与旋肱前动脉吻合。','arteries','topography'],
  anteriorCircumflexHumeralArtery:['旋肱前动脉','由腋动脉第三段发出，沿肱骨外科颈前方走行。','供应肱骨近端周围组织，并与旋肱后动脉吻合。','arteries'],
  suprascapularArtery:['肩胛上动脉','通常起自甲状颈干，经肩胛骨上缘到达冈上窝，并延伸至冈下窝。','供应冈上肌和冈下肌等肩后区组织，参与肩胛动脉吻合。','arteries'],
  subscapularArtery:['肩胛下动脉','由腋动脉第三段发出，在腋后壁沿肩胛下肌外侧缘下降。','通过旋肩胛动脉和胸背动脉向肩胛区及背阔肌供血。','arteries'],
  subclavianArtery:['锁骨下动脉','跨过第一肋，经过前斜角肌后方，在第一肋外侧缘续为腋动脉。','是上肢的主要供血通道，也发出通往颈部和胸壁的分支。','axilla','arteries'],
  brachialArtery:['肱动脉','自大圆肌下缘续于腋动脉，经上臂内侧进入肘窝，通常在此附近分为桡动脉与尺动脉。','供应上臂，并经终支将动脉血送往前臂和手。','arteries'],
  axillaryVein:['腋静脉','在大圆肌下缘附近由贵要静脉与肱静脉汇成，向近端跨过第一肋外侧缘，续为锁骨下静脉。','汇集上肢深浅静脉回流，头静脉也是它的属支。','axilla','veins'],
  cephalicVein:['头静脉','由手背静脉网桡侧向上，经前臂和上臂外侧，在三角肌与胸大肌之间上行，最后汇入腋静脉。','回收手及上肢外侧浅部的静脉血。','veins','axilla'],
  anteriorCircumflexHumeralVein:['旋肱前静脉','在肱骨近端前方伴随旋肱前动脉走行，向腋区回流。','引流肱骨近端前方的组织，常经肱静脉等通道汇入腋静脉，汇入路径可有变异。','circumflexVeins'],
  posteriorCircumflexHumeralVein:['旋肱后静脉','在肱骨外科颈后方伴随旋肱后动脉，经四边孔与腋区相通。','引流肩后外侧组织，常经肩胛下静脉等属支进入腋静脉，汇入路径可有变异。','circumflexVeins','topography'],
  basilicVein:['贵要静脉','由手背静脉网尺侧沿前臂和上臂内侧上行，在上臂穿深筋膜，与肱静脉汇合。','回收上肢内侧浅部的静脉血，并参与形成腋静脉。','veins'],
  subclavianVein:['锁骨下静脉','是腋静脉向近端的延续，经过第一肋上方、前斜角肌前方，向内与颈内静脉汇合。','将上肢静脉血引入头臂静脉。','axilla','veins'],
  humerus:['肱骨','肱骨头朝向内上方，与肩胛骨的关节盂相对，肱骨远端与尺骨、桡骨相接。','连接肩与肘，为上臂运动提供杠杆。','joints','axilla'],
  scapula:['肩胛骨','位于胸廓后外侧。肩胛冈把后面分为冈上窝和冈下窝，外侧角的关节盂承接肱骨头。','为肩袖提供起点，其旋转还能改变关节盂的朝向。','joints','muscles'],
  clavicle:['锁骨','横跨胸骨柄与肩峰之间，内侧端构成胸锁关节，外侧端构成肩锁关节。','支撑肩带，使其与胸廓保持距离，并将上肢所受的力传至躯干。','axilla'],
  labrum:['盂唇','纤维软骨环沿肩胛骨关节盂边缘附着，在肱骨头周围形成较深的关节窝。','加深关节盂，增加肱骨头与关节窝的接触范围。','joints'],
  capsule:['盂肱关节囊','从关节盂周缘伸至肱骨近端，前、上、后三面与肩袖肌腱紧密相连。','包围关节腔，其相对松弛的结构容许上臂大幅度运动。','joints'],
  deltoid:['三角肌','覆盖肩关节外侧。锁骨部、肩峰部与肩胛冈部的肌束向下会合，止于肱骨三角肌粗隆。','肩峰部主要使上臂外展，前部参与前屈，后部参与后伸。由腋神经支配。','muscles','nerves'],
  supraspinatus:['冈上肌','从冈上窝向外走行，肌腱经过肩峰深面，止于肱骨大结节上面。','参与启动上臂外展，并协助稳定肱骨头。由肩胛上神经支配。','muscles'],
  infraspinatus:['冈下肌','位于肩胛冈下方，由冈下窝向外止于肱骨大结节中面。','使上臂外旋，并与其余肩袖肌共同稳定肩关节。由肩胛上神经支配。','muscles'],
  teresMinor:['小圆肌','沿肩胛骨外侧缘后面向外，止于肱骨大结节下面。在肩后区形成四边孔的上界。','参与上臂外旋，协助稳定肩关节。由腋神经支配。','muscles','topography'],
  subscapularis:['肩胛下肌','贴在肩胛骨前方的肩胛下窝，向外止于肱骨小结节，并形成腋后壁的一部分。','使上臂内旋，并从前方协助稳定肩关节。','muscles','topography'],
  teresMajor:['大圆肌','从肩胛骨下角后面走向肱骨结节间沟内侧唇，沿途形成四边孔的下界。','使上臂内收、内旋，亦可使前屈的上臂后伸。','muscles','topography'],
  coracobrachialis:['喙肱肌','自肩胛骨喙突至肱骨中段内侧，肌皮神经通常穿过它。','协助上臂在肩关节前屈、内收。','muscles','nerves'],
  bicepsLong:['肱二头肌长头','近端肌腱自盂上结节附近发出，经肩关节后进入肱骨结节间沟。','与短头共同屈肘并使前臂旋后。','muscles'],
  bicepsShort:['肱二头肌短头','从肩胛骨喙突发出，与长头汇成同一肌腹，远端肌腱附于桡骨粗隆。','参与屈肘和前臂旋后。','muscles'],
  tricepsLong:['肱三头肌长头','起于肩胛骨盂下结节，在大小圆肌之间下行，构成四边孔内侧界。','主要伸肘，也参与上臂后伸和内收。','muscles','topography'],
  tricepsMedial:['肱三头肌内侧头','起于肱骨后面桡神经沟以下，深于长头与外侧头，远端经共同肌腱止于尺骨鹰嘴。','参与肘关节伸展。','muscles'],
  tricepsLateral:['肱三头肌外侧头','由肱骨后面桡神经沟以上发出，远端与另外两头汇合，止于尺骨鹰嘴。','参与肘关节伸展。','muscles']
};
const regions={
  shoulder:['肩关节与腋区','肱骨头与肩胛骨的关节盂相接。三角肌深面，腋神经和旋肱后动脉绕过肱骨外科颈。','四块肩袖肌从前、上、后方稳定肱骨头。在肩后方，大、小圆肌、肱三头肌长头与肱骨围成四边孔，是腋神经和伴行血管通过的通道。','joints','topography'],
  axilla:['颈肩与腋窝','从锁骨上方向外追踪臂丛，它与锁骨下动脉越过第一肋，神经束在腋动脉周围重新排列。','胸小肌从腋动脉前面经过，可用它作界，把腋动脉分为三段。','topography','arteries'],
  whole:['上肢','锁骨、肩胛骨和肱骨连接躯干与上臂。臂丛从颈部进入腋窝，分支沿上肢延伸至手。','从第一肋外侧缘向远端依次可追踪腋动脉、肱动脉，再到桡动脉和尺动脉。','topography','arteries'],
  posterior:['肩后区','肩胛冈上方是冈上窝，下方是冈下窝。两窝内的肩袖肌均由肩胛上神经支配。','四边孔位于小圆肌、大圆肌、肱三头肌长头和肱骨之间。','muscles','topography'],
  arm:['上臂','肱骨把肩与肘连在一起。上臂前群以屈肘为主，后群的肱三头肌主要伸肘。','肌皮神经行于前群，桡神经与肱深动脉在肱骨后面的桡神经沟伴行。','topography','nerves'],
  forearm:['前臂','桡骨在拇指侧，尺骨在小指侧。前群多为屈肌和旋前肌，后群多为伸肌。','旋前时，桡骨跨过尺骨。转到旋后位，两骨接近平行。','topography','joints'],
  hand:['手','手掌的掌骨向远端接指骨。正中神经经腕管入掌，尺神经位于腕管的尺侧。','腕管内有正中神经，还通过指浅屈肌、指深屈肌与拇长屈肌的肌腱。','topography','nerves'],
  elbow:['肘部','肱骨远端与尺骨、桡骨相接。肱尺关节主要屈伸，近侧桡尺关节参与前臂旋转。','在肘后方找尺神经绕过内上髁的位置，再转到肘前方观察肱动脉与正中神经。','joints','topography'],
  'wrist-region':['腕部','腕骨排成近、远两列。掌侧凹面与屈肌支持带围成腕管。','正中神经与屈指肌腱经腕管进入手掌。','topography'],
  hip:['髋部','股骨头位于髋臼内，髋臼唇沿臼缘附着，使关节窝更深。','关节囊与强韧的韧带共同稳定关节并传递承重。','joints'],
  knee:['膝部','股骨髁与胫骨平台相对，内、外侧半月板位于两者之间，髌骨位于关节前方。','半月板分散负荷，交叉韧带约束胫骨与股骨的前后移位。','joints'],
  ankle:['踝足','内、外踝与胫骨下端围成踝穴，夹持距骨滑车。','踝关节主要做背屈和跖屈。','joints'],
  neck:['颈椎','寰椎承托颅骨，枢椎的齿突是头颈转动的重要轴心。','其下各颈椎的椎体由椎间盘相连。','joints'],
  spine:['脊柱','相邻椎体由椎间盘相连，椎弓围成的椎孔上下相续，组成椎管。','后方的关节突关节引导各节段运动。','joints'],
  chest:['胸廓','肋骨后端与胸椎相连，前方通过肋软骨参与组成胸壁。','胸骨位于前正中，胸椎位于后正中。'],
  skull:['颅面','脑颅围成颅腔，面颅构成眼眶、鼻腔和口腔周围的骨性框架。','下颌骨通过颞下颌关节与颅骨相连。'],
  abdomen:['肝胆区','肝位于膈下方，以右上腹为主。胆囊位于肝的脏面。','肝产生胆汁，胆囊储存并浓缩胆汁。'],
  pelvis:['骨盆','左右髋骨与后方的骶骨围成骨盆环，两块耻骨在前方相连。','骨盆把躯干重量经髋臼传至下肢。'],
  brain:['脑','大脑半球以纵裂相隔，小脑位于其后下方，脑干在下方续于脊髓。','先辨认三者的相对位置，再转动模型查看脑底。'],
  heart:['心脏','心脏位于纵隔内，两侧是肺。心尖朝向左前下方，心底朝向后方。','右心向肺循环泵血，左心向体循环泵血。'],
  lungs:['双肺','两肺位于纵隔两侧，肺门位于内侧面，肺底贴近膈。','右肺分为三叶，左肺分为两叶。']
};
const systemNames={skeletal:'骨',connective:'关节与结缔组织',muscular:'肌肉',nervous:'神经',arterial:'动脉',venous:'静脉',bones:'骨',muscles:'肌肉',nerves:'神经',arteries:'动脉',veins:'静脉'};
const upperRegions=new Set(['whole','shoulder','axilla','posterior','arm','forearm','hand','elbow','wrist-region']);
const shoulderHighlights=[
  ['神经','nervous',['axillaryNerve','suprascapularNerve','posteriorCord','musculocutaneousNerve']],
  ['动脉','arterial',['axillaryArtery','posteriorCircumflexHumeralArtery','suprascapularArtery','subscapularArtery']],
  ['静脉','venous',['axillaryVein','cephalicVein','subclavianVein']],
  ['骨、肌与关节','skeletal',['scapula','humerus','deltoid','labrum']]
];
const regionGroups={
  elbow:[['神经','nervous',['medianNerve','ulnarNerve','radialNerve','lateralAntebrachialCutaneous']],['动脉','arterial',['brachialArtery','radialArtery','ulnarArtery']],['静脉','venous',['medianCubitalVein','basilicVein','cephalicVein']],['骨骼','skeletal',['humerus','ulna','radius']]],
  'wrist-region':[['神经','nervous',['medianNerve','ulnarNerve','medianPalmarBranch','deepUlnarNerve']],['动脉','arterial',['radialArtery','ulnarArtery','superficialPalmarArch']],['静脉','venous',['dorsalVenousNetworkHand','radialVeins','ulnarVeins']],['骨骼','skeletal',['scaphoid','lunate','radius']]],
  forearm:[['神经','nervous',['medianNerve','ulnarNerve','radialNerve']],['血管','arterial',['radialArtery','ulnarArtery','cephalicVein']],['骨骼','skeletal',['radius','ulna']]],
  hand:[['神经','nervous',['medianNerve','ulnarNerve','deepUlnarNerve']],['血管','arterial',['superficialPalmarArch','deepPalmarArch','cephalicVein']],['骨骼','skeletal',['scaphoid','lunate','capitate']]],
  arm:[['神经','nervous',['musculocutaneousNerve','radialNerve','medianNerve','ulnarNerve']],['血管','arterial',['brachialArtery','basilicVein','cephalicVein']],['骨与肌','muscular',['humerus','bicepsLong','tricepsLong']]]
};
const termAliases={
  'glenoid labrum':'labrum','articular capsule of glenohumeral joint':'capsule','glenohumeral joint capsule':'capsule',
  'long head of biceps brachii':'bicepsLong','short head of biceps brachii':'bicepsShort','long head of triceps brachii':'tricepsLong',
  'medial head of triceps brachii':'tricepsMedial','lateral head of triceps brachii':'tricepsLateral','roots of brachial plexus':'brachialPlexusRoots',
  'posterior cord of brachial plexus':'posteriorCord','posterior humeral circumflex artery':'posteriorCircumflexHumeralArtery',
  'anterior humeral circumflex artery':'anteriorCircumflexHumeralArtery'
};
const deltoidParts={
  'acromial part':['三角肌肩峰部','起于肩峰外侧缘，垂直走向肱骨外侧的三角肌粗隆。肌束覆盖盂肱关节外侧。','是三角肌中主力外展上臂的部分，由腋神经支配。','muscles','nerves'],
  'clavicular part':['三角肌锁骨部','由锁骨外侧三分之一前缘斜向外下，与另外两部一同止于肱骨三角肌粗隆。','位于肩前侧，主要使上臂前屈、内旋，由腋神经支配。','muscles','nerves'],
  'scapular spinal part':['三角肌肩胛冈部','由肩胛冈向外下方汇聚，跨过肩关节后外侧，止于肱骨三角肌粗隆。','位于肩后侧，主要使上臂后伸、外旋，由腋神经支配。','muscles','nerves']
};
const factByNormalized=new Map(Object.keys(facts).map(k=>[k.toLowerCase(),k]));
export function guideKey(p){
  const en=String(p?.name||'').toLowerCase().replace(/^(?:left|right)\s+/,'').replace(/\s+muscle$/,'').trim();
  if(termAliases[en])return termAliases[en];
  if(/(?:part of deltoid|^deltoid$)/.test(en))return 'deltoid';
  return facts[p?.group]?p.group:factByNormalized.get(en.replace(/[^a-z0-9]/g,''))||p?.group||'';
}
export function guideFact(part){
  const key=guideKey(part);
  if(key==='deltoid'){
    const bundle=String(part.name||'').toLowerCase().match(/(acromial part|clavicular part|scapular spinal part) of deltoid/)?.[1];
    if(bundle)return deltoidParts[bundle];
  }
  return facts[key]||null;
}
const regionAliases={girdle:'shoulder',fullLimb:'whole',proximalArm:'arm'};
export function guideRegion(id){return regions[regionAliases[id]||id]||null;}
export function guideGroups(region,structures){
  const entries=new Map(),groups=[];
  for(const p of structures){const key=guideKey(p);if(!entries.has(key)||(!entries.get(key).visible&&p.visible))entries.set(key,p);}
  const local=regionAliases[region]||region;
  const wanted=regionGroups[local]||(upperRegions.has(local)?shoulderHighlights:[]);
  for(const [caption,tissue,keys] of wanted){
    const rows=keys.map(key=>entries.get(key)).filter(Boolean);
    if(rows.length)groups.push({caption,tissue,rows});
  }
  if(!groups.length&&structures.length){
    const rows=structures.filter(p=>p.visible!==false).slice(0,5);
    if(rows.length)groups.push({caption:'本区结构',tissue:'',rows});
  }
  return groups;
}
function text(tag,value,className){const out=document.createElement(tag);if(className)out.className=className;if(value)out.textContent=value;return out;}
export function attachSources(host,keys=[]){
  const pairs=[...new Set(keys)].map(k=>references[k]).filter(Boolean);
  host.replaceChildren();if(!pairs.length)return;
  const more=document.createElement('details');more.className='guide-references';more.append(text('summary','教材来源'));
  for(const [title,href] of pairs){const link=text('a',title+' ↗');link.href=href;link.target='_blank';link.rel='noreferrer';more.append(link);}
  host.append(more);
}
function mount(){
  const $=id=>document.getElementById(id),panel=$('regionGuide'),phone=matchMedia('(max-width:800px)');
  const params=new URLSearchParams(location.search);
  let region=params.get('scene')==='shoulder'?'shoulder':'',side=params.get('side')==='left'?'left':'right';
  let parts=[],selected=null,concealed=false,expanded=false;
  function position(){
    const target=$(phone.matches?'guideMobileSlot':'guideDesktopSlot');
    if(panel.parentElement!==target)target.append(panel);
    $('guideDetail').hidden=phone.matches&&!expanded;
    $('guideExpand').hidden=!phone.matches;
    $('guideExpand').textContent=expanded?'收起详情':'展开详情';
    $('guideExpand').setAttribute('aria-expanded',String(expanded));
    $('guideMobileSlot').classList.toggle('expanded',expanded);
  }
  function nameOf(p){return p.nameZh||guideFact(p)?.[0]||p.name||'';}
  const previousScroll=new Map();
  let previousKey='',previousSelection,previousFocus='',previousContent='';
  function render(){
    const intro=guideRegion(region),active=Boolean(intro)&&!concealed;
    panel.hidden=!active;document.body.classList.toggle('has-region-guide',active);
    if(!active){previousContent='';return;}
    const groups=selected?[]:guideGroups(region,parts);
    const contentKey=JSON.stringify([region,side,selected?.id,groups.map(g=>g.rows.map(p=>p.id))]);
    if(previousContent===contentKey)return;
    previousContent=contentKey;
    const scroller=phone.matches?$('guideMobileSlot'):document.querySelector('#desk .inspector');
    const key=region+'-'+side;
    const change=key!==previousKey||previousSelection!==selected?.id;
    if(previousKey&&!previousSelection&&change)previousScroll.set(previousKey,scroller.scrollTop);
    const focus=document.activeElement;
    if(focus?.matches('.guide-pick'))previousFocus=focus.dataset.id;
    const returnToOverview=focus===$('guideOverview')&&previousSelection;
    const prefix=['shoulder','elbow','wrist-region','hip','knee','ankle'].includes(region)?(side==='left'?'左':side==='right'?'右':''):'';
    const title=prefix+intro[0];
    const fact=selected?guideFact(selected):null;
    $('regionGuideType').textContent=selected?title+' · '+(systemNames[selected.system]||'结构'):'局部解剖';
    $('regionGuideTitle').textContent=selected?nameOf(selected):title;
    $('regionGuideSummary').textContent=selected?(fact?.[1]||selected.description||selected.name||nameOf(selected)):intro[1];
    $('guideOverview').hidden=!selected;
    const content=$('guideFacts'),links=$('guideStructures');content.replaceChildren();links.replaceChildren();
    if(selected){
      if(fact){content.append(text('h3','作用与联系'),text('p',fact[2]));}
      else if(selected.name&&selected.name!==$('regionGuideSummary').textContent)content.append(text('p',selected.name,'guide-english'));
      attachSources($('guideSources'),fact?.slice(3)); 
    }else{
      content.append(text('p',intro[2]));
      for(const {caption,tissue,rows} of groups){
        const group=text('div','','guide-link-group');group.append(text('h3',caption));const buttons=text('div','','guide-links');
        for(const p of rows){
          const button=text('button',guideFact(p)?.[0]||nameOf(p),'guide-pick');button.type='button';button.dataset.group=guideKey(p);button.dataset.id=p.id;button.dataset.tissue=p.system||tissue;
          button.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('atlas:select-structure',{detail:{id:p.id,group:p.group,side}})));buttons.append(button);
        }
        group.append(buttons);links.append(group);
      }
      attachSources($('guideSources'),intro.slice(3));
    }
    position();
    if(change){
      scroller.scrollTop=selected?0:(previousScroll.get(key)||0);
      if(selected&&focus?.matches('.guide-pick'))$('guideOverview').focus({preventScroll:true});
      if(!selected&&returnToOverview){
        const origin=[...links.querySelectorAll('.guide-pick')].find(n=>n.dataset.id===previousFocus);
        origin?.focus({preventScroll:true});
      }
      previousKey=key;previousSelection=selected?.id;
    }
  }
  $('guideExpand').onclick=()=>{expanded=!expanded;position();};
  $('guideOverview').onclick=()=>window.dispatchEvent(new CustomEvent('atlas:select-structure',{detail:{id:null,group:null,side}}));
  window.addEventListener('atlas:region-change',e=>{
    const d=e.detail||{};
    if(d.region!==region||d.side!==side){selected=null;expanded=false;}
    region=d.region;side=d.side;parts=Array.isArray(d.structures)?d.structures:[];concealed=Boolean(d.concealed);render();
  });
  window.addEventListener('atlas:selection-change',e=>{
    const d=e.detail||{};if(d.region!==undefined)region=d.region;if(d.side!==undefined)side=d.side;
    selected=d.structure||null;concealed=Boolean(d.concealed);render();
  });
  phone.addEventListener('change',position);position();render();
  window.dispatchEvent(new CustomEvent('atlas:guide-ready'));
}
if(document.getElementById('regionGuide'))mount();
