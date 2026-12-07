// Names refer to the Z-Anatomy specimen. An "=" prefix marks a midline structure.
// Camera anchors may be hidden to expose the interior while keeping a local field of view.
const row = (name, members, focus, view, instruction) => ({name, members:members.split('|'), focus, view, instruction});
const motion = (name, plane, proximal, distal, kind, limit, note) => ({name,plane,proximal,distal,kind,limit,note});

export const studies = [
 {
  id:'shoulder',title:'肩关节',en:'Glenohumeral joint',focus:'Articular capsule of glenohumeral joint',page:358,
  bones:['Scapula','Humerus'], context:['Clavicle'],
  layers:[
   row('关节面','Glenoid labrum','Glenoid labrum','front','沿肩胛骨外侧找到浅的关节盂，观察它与球形肱骨头之间的大小差异。'),
   row('囊与韧带','Articular capsule of glenohumeral joint|Coracohumeral ligament|Superior glenohumeral ligament|Middle glenohumeral ligament|Inferior glenohumeral ligament','Middle glenohumeral ligament','front','从前面辨认盂肱韧带的上、中、下部。点选关节囊可单独检查其包绕范围。'),
   row('盂唇','Glenoid labrum','Glenoid labrum','lateral','去除肱骨遮挡后沿盂缘观察纤维软骨环。它增加了关节窝的深度。'),
   row('肩袖','Supraspinatus muscle|Infraspinatus muscle|Teres minor muscle|Subscapularis muscle','Infraspinatus muscle','back','从后面找冈下肌和小圆肌，再转到前面找肩胛下肌。冈上肌跨过关节上方。')
  ], transparent:[[],['Humerus'],['Humerus'],[]],
  motions:[motion('肩外展','冠状面','肩胛骨','肱骨','abduct',55,'肱骨长轴相对肩胛骨向外侧移动。完整抬臂还包括肩胛骨上回旋。'),motion('肩屈','矢状面','肩胛骨','肱骨','flex',60,'上臂向前方抬起。观察时先固定躯干，区分肩关节与肩带运动。')],
  quiz:['哪些肌腱从前方和上方分别加强肩关节囊？','肩胛下肌腱位于前方，冈上肌腱跨过上方。']
 },{
  id:'elbow',title:'肘关节',en:'Elbow joint',focus:'Articular capsule of elbow joint',page:358,
  bones:['Humerus','Ulna','Radius'], context:[],
  layers:[
   row('关节面','Annular ligament of radius','Articular capsule of elbow joint','front','辨认肱骨滑车与尺骨滑车切迹，再在外侧辨认肱骨小头与桡骨头。'),
   row('囊与侧副韧带','Articular capsule of elbow joint|Radial collateral ligament|Ulnar collateral ligament|Annular ligament of radius','Ulnar collateral ligament','front','尺侧副韧带在内侧。旋转到外侧，核对桡侧副韧带与桡骨环状韧带的连续关系。'),
   row('近侧桡尺','Annular ligament of radius|Quadrate ligament','Annular ligament of radius','lateral','沿环状韧带围绕桡骨头走一圈，观察它与尺骨桡切迹的位置关系。')
  ], transparent:[[],['Humerus'],['Humerus']],
  motions:[motion('肘屈','矢状面','肱骨','前臂','flex',100,'肱尺和肱桡关节共同参与肘屈伸。旋前、旋后还需要远侧和近侧桡尺关节协调。')],
  quiz:['屈肘和旋转前臂时，桡骨头分别与哪些骨面配合？','肘屈伸时它与肱骨小头相接。前臂旋转时，桡骨头在尺骨桡切迹和环状韧带构成的环中转动。']
 },{
  id:'wrist',title:'腕关节',en:'Radiocarpal joint',focus:'Articular capsule of radiocarpal joint',page:303,
  bones:['Radius','Ulna','Scaphoid bone','Lunate bone','Triquetrum bone'],context:['Capitate bone','Hamate bone','Trapezoid bone','Trapezium bone','Pisiform bone'],
  layers:[
   row('关节面','Articular disc of distal radio-ulnar joint','Articular capsule of radiocarpal joint','front','从拇指侧到小指侧找手舟骨、月骨、三角骨。在尺骨头与近排腕骨之间找到关节盘。'),
   row('韧带','Articular capsule of radiocarpal joint|Scapholunate interosseous ligament|Ulnar collateral ligament of wrist joint|Radial collateral ligament of wrist joint|Dorsal radiocarpal ligament','Scapholunate interosseous ligament','back','先找手舟骨和月骨之间的舟月骨间韧带，再辨认桡侧与尺侧的稳定结构。'),
   row('腕背与腕掌','Flexor retinaculum of wrist|Extensor retinaculum of wrist|Median nerve','Flexor retinaculum of wrist','front','从掌侧找到屈肌支持带；转到背侧可见伸肌支持带，两者位于不同的层面。')
  ],transparent:[[],[],[]],
  motions:[motion('腕桡偏','冠状面','前臂','手','abduct',18,'手向拇指侧偏移，桡腕关节与腕中关节均有贡献。')],
  quiz:['沿尺骨长轴向手看，哪一结构隔开尺骨头与近排腕骨？','远侧桡尺关节的关节盘。桡腕关节近侧面由桡骨远端和关节盘共同组成。']
 },{
  id:'hip',title:'髋关节',en:'Hip joint',focus:'Articular capsule of hip joint',page:358,
  bones:['Hip bone','Femur'],context:[],
  layers:[
   row('关节面','Acetabular labrum|Transverse acetabular ligament','Acetabular labrum','front','观察股骨头嵌入髋臼的深度。沿髋臼缘向下追踪至髋臼切迹。'),
   row('囊与韧带','Articular capsule of hip joint|Transverse part of iliofemoral ligament|Descending part of iliofemoral ligament|Pubofemoral ligament|Ischiofemoral ligament','Descending part of iliofemoral ligament','front','在关节囊前面辨认髂股韧带的两部，再旋到后方寻找坐股韧带。'),
   row('臼唇与囊内','Acetabular labrum|Transverse acetabular ligament|Ligament of head of femur','Acetabular labrum','lateral','检查髋臼横韧带跨过切迹的位置。透过股骨观察股骨头韧带走向。')
  ],transparent:[[],[],['Femur']],
  motions:[motion('髋屈','矢状面','骨盆','股骨','flex',70,'保持骨盆方向不变，大腿向前抬起。真实观察还需区分骨盆倾斜带来的表观角度。'),motion('髋外展','冠状面','骨盆','股骨','abduct',30,'股骨相对骨盆离开身体正中面。')],
  quiz:['髋臼横韧带跨越的骨性缺口在哪里？','在髋臼的下方，髋臼横韧带跨越髋臼切迹并与臼唇相续。']
 },{
  id:'knee',title:'膝关节',en:'Knee joint',focus:'Articular capsule of knee joint',page:358,
  bones:['Femur','Tibia','Patella'],context:['Fibula'],
  layers:[
   row('关节面','Medial meniscus|Lateral meniscus','Articular capsule of knee joint','front','找股骨内外侧髁和胫骨平台，再转到前方比较髌股关节面。腓骨头可用来辨认外侧。'),
   row('半月板','Medial meniscus|Lateral meniscus|Transverse ligament of knee','Medial meniscus','top','自上向下比较内、外侧半月板的轮廓及其前后角。继续旋转，可见半月板垫在胫骨平台上。'),
   row('交叉韧带','Anterior cruciate ligament|Posterior cruciate ligament|Medial meniscus|Lateral meniscus','Anterior cruciate ligament','front','沿前交叉韧带从胫骨向股骨追踪。前、后交叉韧带的名称按胫骨端的位置确定。'),
   row('侧副韧带','Superficial part of tibial collateral ligament|Deep part of tibial collateral ligament|Fibular collateral ligament|Medial meniscus|Lateral meniscus','Superficial part of tibial collateral ligament','front','比较扁平的胫侧副韧带和索状的腓侧副韧带，观察前者深部与内侧半月板的关系。')
  ],transparent:[[],['Femur','Patella'],['Femur','Patella'],[]],
  motions:[motion('屈膝','矢状面','股骨','胫骨','bendback',95,'小腿向后屈曲。胫股关节还发生滚动、滑动与伴随旋转，图中角度仅指两段长轴方向的改变。')],
  quiz:['从上面看，两块半月板中哪一块更接近闭合的环？','外侧半月板更接近环形，内侧半月板通常更接近 C 形。']
 },{
  id:'ankle',title:'踝关节',en:'Talocrural joint',focus:'Talus',page:358,
  bones:['Tibia','Fibula','Talus'],context:['Calcaneus'],
  layers:[
   row('踝穴','Anterior tibiofibular ligament|Posterior tibiofibular ligament','Talus','front','看内踝、外踝与胫骨远端如何共同围绕距骨滑车。将跟骨作为关节下方的定位参照。'),
   row('外侧韧带','Anterior talofibular ligament|Posterior talofibular ligament|Calcaneofibular ligament','Anterior talofibular ligament','lateral','从外踝分别追踪距腓前韧带、跟腓韧带和距腓后韧带。比较它们抵达的骨。'),
   row('内侧韧带','Tibiocalcaneal ligament|Tibionavicular ligament|Posterior tibiotalar ligament|Navicular bone','Tibiocalcaneal ligament','medial','定位内踝，再追踪三角韧带复合体中朝向跟骨、舟骨和距骨的纤维。')
  ],transparent:[[],[],[]],
  motions:[motion('踝背屈','矢状面','小腿','足','dorsi',20,'足背靠近小腿前面。足内翻和外翻主要还涉及距下与跗横关节。'),motion('踝跖屈','矢状面','小腿','足','plantar',35,'足尖向足底方向移动，小腿与足背之间的夹角增大。')],
  quiz:['外踝的三条主要外侧韧带中，哪一条向下连接到跟骨？','跟腓韧带。另两条为距腓前韧带和距腓后韧带。']
 },{
  id:'tmj',title:'颞下颌关节',en:'Temporomandibular joint',focus:'Articular capsule of temporomandibular joint',page:358,
  bones:['Temporal bone','=Mandible'],context:[],
  layers:[
   row('关节面','Articular disc of temporomandibular joint','Articular disc of temporomandibular joint','lateral','定位下颌头与颞骨下颌窝，沿下颌窝向前寻找关节结节。'),
   row('关节盘','Articular disc of temporomandibular joint|Articular capsule of temporomandibular joint','Articular disc of temporomandibular joint','lateral','透过关节囊观察关节盘，它把关节腔分成上下两部。'),
   row('关节周围','Stylomandibular ligament|Sphenomandibular ligament|Superior head of lateral pterygoid muscle|Inferior head of lateral pterygoid muscle','Articular disc of temporomandibular joint','medial','从内侧查看翼外肌与下颌颈、关节盘附近的位置关系。')
  ],transparent:[[],['Articular capsule of temporomandibular joint','Temporal bone'],[]],
  motions:[motion('张口','矢状面','颞骨','下颌骨','jaw',25,'张口包含下颌头相对关节盘的转动，以及盘与下颌头沿关节结节向前下方的移行。两种成分可重叠。')],
  quiz:['张口时，盘与下颌头的共同前移主要发生在哪个关节腔？','上关节腔。下关节腔主要允许下颌头相对关节盘转动。']
 },{
  id:'atlas',title:'寰枢关节',en:'Atlanto-axial joints',focus:'=Atlas (C1)',page:272,midline:true,
  bones:['=Atlas (C1)','=Axis (C2)'],context:[],
  layers:[
   row('骨性关节面','=Atlas (C1)|=Axis (C2)','=Atlas (C1)','front','从前上方找齿突与寰椎前弓的关系，再追踪两侧寰枢外侧关节。'),
   row('俯视齿突','=Atlas (C1)|=Axis (C2)','=Atlas (C1)','top','从头侧看齿突在寰椎环中的位置，辨认前弓和后弓。'),
   row('后方肌群','Obliquus inferior capitis muscle|Rectus posterior major capitis muscle','=Atlas (C1)','back','观察头下斜肌从枢椎棘突走向同侧寰椎横突的方向。')
  ],transparent:[[],[],[]],
  motions:[motion('寰枢旋转','横断面','枢椎','寰椎','axial',32,'从头侧看，寰椎携头颅绕齿突区域转动，两侧外侧关节同时配合滑移。')],
  quiz:['转头时，形成寰枢正中关节核心骨性支点的结构属于哪块椎骨？','属于枢椎，即第二颈椎的齿突。']
 }
];

export function resolveStudy(study, layerIndex, side, parts) {
 const layer=study.layers[layerIndex];
 const lookup=new Map(parts.filter(p=>!p.lateralityUncertain).map(p=>[p.name.toLowerCase(),p]));
 const sided=(name,s)=>name.startsWith('=')?name.slice(1):s+' '+name;
 const resolve=(name,s=side)=>lookup.get(sided(name,s).toLowerCase());
 const members=[...study.bones,...study.context,...layer.members];
 const items=members.map(n=>resolve(n)).filter(Boolean);
 if(study.midline)for(const n of layer.members.filter(n=>!n.startsWith('='))){const p=resolve(n,side==='Right'?'Left':'Right');if(p)items.push(p);}
 const structures=[...new Map(items.map(p=>[p.id,p])).values()];
 const ghostIds=(study.transparent[layerIndex]||[]).map(n=>resolve(n)?.id).filter(Boolean);
 const view=layer.view==='lateral'?(side==='Right'?'right':'left'):layer.view==='medial'?(side==='Right'?'left':'right'):layer.view;
 return {structures,ghostIds,view,visibleIds:structures.map(p=>p.id),focusId:resolve(study.focus)?.id,primaryId:resolve(layer.focus)?.id,
   missing:members.filter(name=>!resolve(name)),label:study.title+' · '+layer.name};
}
