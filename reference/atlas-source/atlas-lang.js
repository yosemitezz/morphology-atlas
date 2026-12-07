// Model IDs, filter values, user notes and the language of the source data stay stable.
// Only the presentation of an existing view changes, so switching never reloads a mesh.
const root=document.documentElement,control=document.querySelector('.language-switch');
const buttons=[...control.querySelectorAll('[data-language]')];
const attr=['aria-label','aria-description','aria-valuetext','alt','title','placeholder','content'];
const names=new Map(),han=/[\u3400-\u9fff]/,skip='script,style,code,textarea,[translate=no],[contenteditable=true],.noteText,svg:not(.anatomy-labels)';
let messages={},loading;
let english=root.lang==='en';
const clean=s=>s.trim().replace(/\s+/g,' ');
const exists=(o,k)=>Object.hasOwn(o,k);
const labels={
 '向左转动 15°':'Rotate left 15°','向右转动 15°':'Rotate right 15°','环绕观察':'Orbit model','暂停环绕':'Pause orbit','旋转模型':'Rotate model','旋转控制':'Rotation controls',
 '清空搜索':'Clear search','常用结构':'Common structures','输入结构的中文名或英文名':'Name or keyword','结构名称':'Name or term','搜索结构或英文名':'Name or keyword','查找解剖结构':'Find structure','上一度':'Back one degree','下一度':'Forward one degree','播放速度':'Playback speed','运动控制':'Motion controls',
 '播放方向图':'Play motion','回到起始位':'Reset','暂停':'Pause','播放':'Play','上一帧':'Previous frame','下一帧':'Next frame',
 '右肩部':'Right shoulder','运动方向示意':'Movement diagram','示意运动角度':'Illustrated angle','示意的关节动作':'Joint movement',
 '胫骨':'Tibia','髌骨':'Patella','股骨':'Femur','结构详情':'Structure details','打开结构详情':'Open structure details','观察工具':'Viewing tools',
 '演示速度':'Playback speed','回到开头':'Restart','逐帧观察':'Frame controls','运动方向':'Direction of movement','搜索结构':'Search anatomy'
};
const word=s=>exists(labels,s)?labels[s]:exists(messages,s)?messages[s]:names.get(s);
const languageCache=new Map();
const orientation={头:'Head',足:'Feet',前:'Anterior',后:'Posterior',左:'Left',右:'Right',上:'Superior',下:'Inferior',掌:'Palmar',背:'Dorsal',尺:'Ulnar',桡:'Radial',近:'Proximal',远:'Distal'};
const dir=s=>[...s].map(a=>orientation[a]||a).join(' ');
function phrase(s){
  if(!s||!han.test(s))return s;
  const exact=word(s);if(exact)return exact;
  let m;
  if(m=/^(.+)运动方向示意，当前 (\d+) 度$/.exec(s))return phrase(m[1])+' illustration at '+m[2]+'°';
  if(m=/^已透明\s*(\d+)\s*项 · 右下角恢复$/.exec(s))return m[1]+' faded · Restore at bottom right';
  if(m=/^共\s*(\d+)\s*条知识卡/.exec(s))return m[1]+(m[1]==='1'?' study card':' study cards');
  if(m=/^无标注自测 · 第\s*(\d+)\s*\/ 3 题$/.exec(s))return 'Unlabelled quiz · '+m[1]+' / 3';
  if(m=/^第\s*(\d+)\s*次点中$/.exec(s))return 'Attempt '+m[1];
  if(m=/^右肩自测第\s*(\d+)\s*题$/.exec(s))return 'Right shoulder quiz · '+m[1];
  if(m=/^三处都已辨认。首次点中\s*(\d+)\s*\/ 3 处。$/.exec(s))return 'All three identified. First try '+m[1]+' / 3.';
  if(m=/^本机最近\s*(\d+)\s*轮里，(.+?)\s*有\s*(\d+)\s*轮需要重试。(.+?。)\s*(.*)$/.exec(s))return phrase(m[2])+' needed another attempt in '+m[3]+' of your last '+m[1]+(m[1]==='1'?' round. ':' rounds. ')+phrase(m[4])+' '+phrase(m[5]);
  if(m=/^本条笔记将绑定到当前标本的「(.*)」。$/.exec(s))return 'This note will be linked to '+phrase(m[1])+'.';
  if(m=/^点到了(.+?)。再转一个角度，比较它和题目所述结构的位置。$/.exec(s))return 'You selected '+phrase(m[1])+'. Rotate the model and compare its position with the target.';
  if(m=/^(.+?)已透视。再点同一处可辨认深层结构。$/.exec(s))return phrase(m[1])+' faded. Select again to inspect deeper structures.';
  if(m=/^(.+?)已恢复。$/.exec(s))return phrase(m[1])+' restored.';
  if(m=/^打开(.+?)模型$/.exec(s))return 'Open model · '+phrase(m[1]);
  if(m=/^(.+)再点同一块肌肉可透视。$/.exec(s))return phrase(m[1])+' Select the same muscle again to see through it.';
  if(m=/^画面上方为(人体|右手)(.+?)侧，下方为(.+?)侧，画面左方为(.+?)侧，右方为(.+?)侧。从(?:人体|右手)(.+?)侧观察。/.exec(s))return (m[1]==='右手'?'Right hand. ':'Body. ')+'Top '+dir(m[2])+', bottom '+dir(m[3])+', left '+dir(m[4])+', right '+dir(m[5])+'. '+dir(m[6])+' view.';
  if(m=/^查看右(.+?)局部介绍$/.exec(s))return 'About the right '+phrase(m[1]);
  if(m=/^查看结构介绍 · (.+)/.exec(s))return 'Read about '+phrase(m[1]);
  if(m=/^显示(.+)$/.exec(s))return 'Show '+phrase(m[1]);
  if(m=/^匹配 (\d+) 节$/.exec(s))return m[1]+' matching sections';
  if(m=/^(\d+) 章$/.exec(s))return m[1]+' chapters';
  if((m=/^(\d+(?:\.\d+)?) (.+)$/.exec(s))&&word(m[2]))return m[1]+'  '+word(m[2]);
  if(m=/^([\d\s]+)\/ 156 项$/.exec(s))return m[1].trim()+' / 156 outcomes';
  if(m=/^(\d+)–(\d+) · (\d+) 项$/.exec(s))return m[1]+'–'+m[2]+' · '+m[3]+' outcomes';
  if(m=/^(?:从)?([头足前后左右上下掌背尺桡近远]{1,3})(面观|斜观|侧看|看)$/.exec(s))return dir(m[1])+(m[2]==='斜观'?' oblique':'')+' view';
  if(m=/^([左右])(.*)/.exec(s))return (m[1]==='左'?'Left':'Right')+(m[2]?' '+phrase(m[2]):'');
  if(m=/^(恢复|清单|回看|继续学习 ·|当前点选|自测 ·|正在保存|标色为|定位到|正在载入|切换至|打开)\s*(.+)$/.exec(s))return (word(m[1])||m[1])+' '+phrase(m[2]);
  if(m=/^(\d[\d,.\s\/]*?)\s*(个结构|个匹配结构|组|个三角面|件|项|条学习目标|条知识卡|节|毫米)$/.exec(s))return m[1]+' '+(m[2]==='项'?'items':word(m[2]));
  if(s.endsWith(' ↗'))return phrase(s.slice(0,-2))+' ↗';
  if(s.includes(' · '))return s.split(' · ').map(phrase).join(' · ');
  if(s.includes(' / '))return s.split(' / ').map(phrase).join(' / ');
  if(s.endsWith(' ↺'))return phrase(s.slice(0,-2))+' ↺';
  // Model-specific labels may contain an atlas-side qualifier, number or ID.
  return s.replace(/[\u3400-\u9fff]+/g,part=>word(part)||part);
}
function translate(value){
  if(typeof value!=='string'||!han.test(value))return value;
  const key=clean(value);
  let v=languageCache.get(key);
  if(v===undefined){
    v=phrase(key);
    if(languageCache.size>7500)languageCache.clear();
    languageCache.set(key,v);
  }
  return value.replace(/\S[\s\S]*\S|\S/,()=>v);
}
window.atlasText=s=>english?translate(s):s;
window.atlasEnglish=s=>translate(s);
window.registerAtlasNames=rows=>{
  for(const p of rows)if(p.nameZh&&p.name&&p.nameZh!==p.name){names.set(clean(p.nameZh),p.name.replace(/_/g,' '));}
  languageCache.clear();
  for(const group of bindings.values())for(const pair of group.values())pair.en=null;
};
// Index only translatable nodes. Geometry, user text and hidden lists of numerical
// values stay out of the language switch. Dynamic labels use the same bindings.
const bindings=new Map();
const options={subtree:true,childList:true,attributes:true,attributeFilter:attr,characterData:true};
let indexed=false,revision=0,ready=false,requested=english,pruneId=0;
function bind(n,key=null){
  const current=key?n.getAttribute(key):n.data;
  let group=bindings.get(n),old=group?.get(key);
  if(old&&old.last===current){if(ready)show(n,key,old);return}
  if(!current||!han.test(current)){
    if(group){group.delete(key);if(!group.size)bindings.delete(n)}
    return;
  }
  if(!group){group=new Map();bindings.set(n,group)}
  const pair={zh:current,en:ready?translate(current):null,last:current};
  group.set(key,pair);
  if(ready&&english)show(n,key,pair);
}
function show(n,key,pair){
  const next=english?(pair.en??=translate(pair.zh)):pair.zh;
  if(next===pair.last)return;
  if(key)n.setAttribute(key,next);
  else{
    const el=n.parentElement;
    if(el?.localName==='option'&&!el.hasAttribute('value'))el.value=pair.zh;
    n.data=next;
  }
  pair.last=next;
}
function collect(n){
  if(n.nodeType===3){if(!n.parentElement?.closest(skip))bind(n);return}
  if(n.nodeType!==1||n.closest(skip))return;
  const add=e=>{if(e.nodeType===3){if(han.test(e.data)||bindings.has(e))bind(e)}
    else for(const k of attr)if(e.hasAttribute(k))bind(e,k)};
  add(n);
  const walk=document.createTreeWalker(n,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
    acceptNode:t=>t.nodeType===1&&t.matches(skip)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT
  });
  let node;while(node=walk.nextNode())add(node);
}
function prune(){
  pruneId=0;
  for(const node of bindings.keys())if(!node.isConnected)bindings.delete(node);
}
function changes(records){
  let removed=false;
  for(const r of records){
    if(!r.target.isConnected)continue;
    if(r.type==='childList'){
      if(r.removedNodes.length)removed=true;
      for(const node of r.addedNodes)if(node.isConnected)collect(node);
    }else if(r.type==='attributes'){
      if(!r.target.closest(skip))bind(r.target,r.attributeName);
    }else if(bindings.has(r.target)||han.test(r.target.data))collect(r.target);
  }
  if(removed&&!pruneId)pruneId=setTimeout(prune,400);
}
const observer=new MutationObserver(changes);
function index(){
  if(indexed)return;
  indexed=true;collect(root);observer.observe(root,options);
}
const url=new URL(location.href);
const read=()=>loading??=import('./atlas-en.js').then(m=>{
  messages=m.default;ready=true;languageCache.clear();index();
}).catch(e=>{loading=null;throw e});
function persist(){
  const key=english?'en':'zh';
  try{localStorage.setItem('atlas-language',key)}catch{}
  if(url.searchParams.has('lang')){
    const u=new URL(location.href);
    if(u.searchParams.get('lang')!==key){u.searchParams.set('lang',key);history.replaceState(history.state,'',u)}
  }
}
function render(next,save){
  index();
  changes(observer.takeRecords());
  observer.disconnect();
  english=next;
  root.lang=next?'en':'zh-CN';
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.language===(next?'en':'zh')));
  for(const [node,group] of bindings){
    if(!node.isConnected){bindings.delete(node);continue}
    for(const [key,pair] of group)show(node,key,pair);
  }
  observer.observe(root,options);
  if(save)persist();
  dispatchEvent(new CustomEvent('atlas:language',{detail:{language:root.lang}}));
}
// The small lens follows the switch. Text never waits for a screen capture,
// a compositor transition or the end of a previous animation.
function choose(next,save=true,force=false){
  requested=next;
  const id=++revision;
  control.removeAttribute('aria-busy');
  if(next&&!ready){
    control.setAttribute('aria-busy','true');
    read().then(()=>{
      if(id!==revision)return;
      control.removeAttribute('aria-busy');control.removeAttribute('title');
      render(true,save);
    }).catch(()=>{
      if(id!==revision)return;
      control.removeAttribute('aria-busy');
      control.title='英文资源暂未载入，请联网重试 · Reconnect to load English';
      requested=false;render(false,false);
    });
  }else if(force||next!==english)render(next,save);
  else if(save)persist();
}
for(const b of buttons)b.addEventListener('click',()=>choose(b.dataset.language==='en'));
const warm=()=>{if(!ready)read().catch(()=>{})};
control.addEventListener('pointerenter',warm,{passive:true});
control.addEventListener('focusin',warm);
if(english)choose(true,url.searchParams.has('lang'),true);
else{
  if(url.searchParams.get('lang')==='zh')persist();
  const idle=()=>{
    if(document.hidden){document.addEventListener('visibilitychange',idle,{once:true});return}
    if(navigator.connection?.saveData||/(^|-)2g$/.test(navigator.connection?.effectiveType||''))return;
    if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:1200});else setTimeout(warm,120);
  };
  if(document.readyState==='complete')idle();else addEventListener('load',idle,{once:true});
}
addEventListener('pageshow',e=>{if(e.persisted)try{
  const next=localStorage.getItem('atlas-language')==='en';if(next!==requested)choose(next,false);
}catch{}});
