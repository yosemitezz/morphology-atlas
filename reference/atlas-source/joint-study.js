import {studies,resolveStudy} from './joints/studies.js';
import {drawMotion,cineClips,makeCine} from './joints/motion.js';

function ensureStyle(){
 if(document.getElementById('joint-study-style'))return;
 const link=document.createElement('link');link.id='joint-study-style';link.rel='stylesheet';link.href=new URL('./joints/study.css',import.meta.url).href;document.head.append(link);
}
const node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const action=(name,fn,cls='')=>{const b=node('button',cls,name);b.type='button';b.onclick=fn;return b};
const option=(s,v)=>new Option(s,v);
function source(name,url){const a=node('a','',name);a.href=url;a.target='_blank';a.rel='noreferrer';return a;}
function makeModal(title){
 ensureStyle();const d=node('dialog','joint-pop'),h=node('header'),body=node('div','j-popbody'),ctrl=new AbortController();
 h.append(node('h3','',title),action('关闭',()=>d.close()));d.append(h,body);document.body.append(d);d.showModal();d.setAttribute('aria-label',title);
 d.addEventListener('close',()=>{ctrl.abort();d.remove()},{once:true});
 d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()});
 return {dialog:d,body,signal:ctrl.signal};
}
let ctDialog;
export async function openWristCT(){
 if(ctDialog?.open){ctDialog.focus();return ctDialog}
 const {dialog,body,signal}=makeModal('右腕 · 实测 4D CT');ctDialog=dialog;
 try{const {startWristCT}=await import('./joints/wrist-ct.js');if(!signal.aborted)await startWristCT(body,signal);}
 catch(e){if(!signal.aborted)body.replaceChildren(node('p','j-note','运动资料打开失败。'+e.message),action('重试',()=>{dialog.close();openWristCT()}));}
 return dialog;
}
function cineView(){
 const {dialog,body,signal}=makeModal('腕部动态 MRI'),pick=node('select'),canvas=node('canvas','j-mri'),frame=node('output'),note=node('p','j-note');
 pick.ariaLabel='动态 MRI 序列';cineClips.forEach((c,i)=>pick.append(option(c.name,i)));canvas.ariaLabel='论文原始运动磁共振图像帧';
 const row=node('div','j-frame'),range=node('input'),tools=node('div','j-options');range.type='range';range.min='0';range.step='1';range.ariaLabel='MRI 帧号';row.append(range,frame);
 const render=makeCine(canvas,frame);let index=0,timer=0,clip=cineClips[0];
 const stop=()=>{clearInterval(timer);timer=0;play.textContent='播放'};
 const paint=()=>{range.value=String(index);range.style.setProperty('--progress',100*index/(clip.frames-1)+'%');render(clip,index)};
 const jump=n=>{stop();index=Math.max(0,Math.min(clip.frames-1,n));paint()};
 const play=action('播放',()=>{if(timer){stop();return}play.textContent='暂停';timer=setInterval(()=>{index=(index+1)%clip.frames;paint()},90)});
 tools.append(action('上一帧',()=>jump(index-1)),play,action('下一帧',()=>jump(index+1)));
 const credit=node('p','j-note','Boutin 等，PLOS ONE（2013），Movies S1–S3。保留原始帧顺序，转换为离线灰阶帧。逐帧研究时以帧号读图。');credit.append(' ',source('原文与许可','https://doi.org/10.1371/journal.pone.0084004'));
 body.append(pick,canvas,row,tools,note,credit);const setup=()=>{stop();clip=cineClips[+pick.value];range.max=clip.frames-1;index=0;canvas.width=clip.w;canvas.height=clip.h;frame.textContent='载入影像…';note.textContent=clip.plane+' · '+clip.note;paint()};pick.onchange=setup;range.oninput=()=>jump(+range.value);signal.addEventListener('abort',stop,{once:true});setup();return dialog;
}

function motionView(host,study,side,onExpand,initial=null,onReturn=null){
 let i=0,angle=0,direction=1,frameId=0,last=0,rate=1,visibleAngle=-1;
 const pick=node('select','j-structure'),canvas=node('canvas','j-motion-canvas'),frame=node('div','j-frame'),range=node('input'),value=node('output'),note=node('p','j-note'),tools=node('div','j-player'),wrap=node('div','j-diagram');
 study.motions.forEach((m,i)=>pick.append(option(m.name+' · '+m.plane,i)));
 pick.ariaLabel='示意的关节动作';range.type='range';range.min='0';range.step='1';range.ariaLabel='示意运动角度';
 tools.role='group';tools.ariaLabel='运动控制';frame.append(range,value);
 function paint(force=false){
   const m=study.motions[i],rounded=Math.round(angle);
   drawMotion(canvas,m,angle,side);
   if(force||visibleAngle!==rounded){
     visibleAngle=rounded;canvas.ariaLabel=m.name+'运动方向示意，当前 '+rounded+' 度';
     range.value=rounded;range.style.setProperty('--progress',100*rounded/m.limit+'%');value.value=rounded+'°';
   }
 }
 function icon(name,fn,cls,shape){
   const btn=action('',fn,cls);btn.title=btn.ariaLabel=name;
   btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg>';
   return btn;
 }
 function stop(){
   cancelAnimationFrame(frameId);frameId=0;last=0;
   play.setAttribute('aria-pressed','false');play.title=play.ariaLabel='播放方向图';
 }
 function sample(now){
   if(!canvas.isConnected||document.hidden){stop();return}
   const limit=study.motions[i].limit,dt=last?Math.min(now-last,60):0;
   last=now;angle+=direction*rate*dt/45;
   if(angle>=limit){angle=limit;direction=-1}
   if(angle<=0){angle=0;direction=1}
   paint();frameId=requestAnimationFrame(sample);
 }
 const play=icon('播放方向图',()=>{
   if(frameId){stop();return}
   play.setAttribute('aria-pressed','true');play.title=play.ariaLabel='暂停';
   frameId=requestAnimationFrame(sample);
 },'j-play','<path class="run" d="M7 4.6v14.8L19 12z" fill="currentColor" stroke-width="1.2"/><path class="pause" d="M8.6 5v14M15.4 5v14" stroke-width="3.3"/>');
 const jump=next=>{stop();const limit=study.motions[i].limit;angle=Math.max(0,Math.min(next,limit));direction=angle>=limit?-1:1;paint(true)};
 const speed=action('1×',()=>{rate=rate===1 ? .5 : rate===.5 ? 2 : 1;speed.textContent=rate+'×';speed.ariaLabel='播放速度 · '+rate+'×'},'j-rate');
 speed.title='播放速度';speed.ariaLabel='播放速度 · 1×';
 const back=icon('上一度',()=>jump(Math.round(angle)-1),'j-prev','<path d="M6.5 5v14M17 6l-7 6 7 6z"/>');
 const forward=icon('下一度',()=>jump(Math.round(angle)+1),'j-next','<path d="M17.5 5v14M7 6l7 6-7 6z"/>');
 const reset=icon('回到起始位',()=>jump(0),'j-reset','<path d="M4 5v5h5M4.4 10A8 8 0 1 1 5 16"/>');
 tools.append(reset,back,play,forward,speed);
 wrap.append(canvas,frame,tools);
 const snapshot=()=>({index:i,angle,rate,direction});
 const resume=state=>{
   if(!pick.isConnected)return;
   pick.value=String(state.index);setup();
   rate=state.rate;speed.textContent=rate+'×';speed.ariaLabel='播放速度 · '+rate+'×';
   angle=state.angle;direction=state.direction;paint(true);
 };
 if(onExpand)wrap.append(icon('放大',()=>{stop();onExpand(snapshot(),resume)},'j-open','<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>'));
 const setup=()=>{i=Number(pick.value);range.max=study.motions[i].limit;note.textContent=study.motions[i].note;jump(0)};
 range.oninput=()=>jump(+range.value);pick.onchange=setup;
 const repaint=()=>paint(true);
 const hide=()=>{if(document.hidden)stop()};
 addEventListener('atlas:language',repaint);document.addEventListener('visibilitychange',hide);
 const viewer=new IntersectionObserver(entries=>{if(!entries.at(-1).isIntersecting)stop()});
 if(study.id==='wrist'){host.append(action('观察实测 4D CT　↗',openWristCT,'j-ct-link'),action('逐帧观察动态 MRI　↗',cineView,'j-cine-link'))}
 host.append(node('p','j-cap','运动方向示意'),pick,wrap,note,node('p','j-note','角度为演示输入，未建模软组织张力、活动极限和接触力。'));
 if(initial)resume(initial);else setup();
 viewer.observe(canvas);
 return ()=>{stop();viewer.disconnect();onReturn?.(snapshot());removeEventListener('atlas:language',repaint);document.removeEventListener('visibilitychange',hide)};
}

export {studies as jointStudies};
export function mountJointStudy(host,{ensureAtlas,applyScene}){
 ensureStyle();host.classList.add('joint-study');
 let current=studies[4],parts=[],side='Right',layer=0,tab='标本',selected=null,generation=0,stopAnimation=()=>{},loaded=false;
 let controllerActive=false,translucentBones=false;
 const choose=(id)=>studies.find(s=>s.id===id)||studies[4];
 function resolveLayer(){
  const scene=resolveStudy(current,layer,side,parts);
  if(translucentBones){
   const bones=scene.structures.filter(p=>p.system==='skeletal').map(p=>p.id);
   scene.ghostIds=[...new Set([...scene.ghostIds,...bones])];
  }
  return scene;
 }
 function apply(){
  if(!loaded)return;const resolved=resolveLayer();
  if(!resolved.visibleIds.length||!resolved.focusId)return;
  return applyScene({...resolved,selectedId:selected,title:current.title,side});
 }
 function sceneView(body){
  const buttons=node('div','j-row'),resolved=resolveLayer();
  current.layers.forEach((l,idx)=>{const b=action(l.name,()=>{layer=idx;selected=null;paint();apply()});b.setAttribute('aria-pressed',idx===layer);buttons.append(b)});
  body.append(buttons,node('p','j-note',current.layers[layer].instruction));
  const pick=node('select','j-structure');pick.ariaLabel='定位关节结构';pick.append(option('点选结构 · '+resolved.structures.length+' 件',''));
  for(const p of resolved.structures)pick.append(option((p.nameZh||p.name)+(p.nameZh?' · '+p.name:''),p.id));
  pick.value=selected||'';pick.onchange=()=>{selected=pick.value||null;const state=resolveLayer();applyScene({...state,focusId:selected||state.focusId,selectedId:selected,title:current.title,side})};
  const hasBone=resolved.structures.some(p=>p.system==='skeletal');
  const hasSoft=resolved.structures.some(p=>p.system!=='skeletal');
  if(hasBone&&hasSoft){
   const label=node('label','j-bone-transparency'), toggle=node('input');
   toggle.type='checkbox';toggle.checked=translucentBones;
   toggle.onchange=()=>{translucentBones=toggle.checked;applyScene({...resolveLayer(),appearanceOnly:true})};
   label.append(toggle,document.createTextNode('骨面半透明'));body.append(label);
  }
  body.append(pick,action('复位至本关节',()=>{selected=null;pick.value='';apply()}));
  if(current.id==='wrist')body.append(action('右腕实测 4D CT　↗',openWristCT,'j-ct-link'));
 }
 function quizView(body){
  body.append(node('p','j-note',current.quiz[0]));
  const answer=node('p','j-answer',current.quiz[1]);answer.hidden=true;const b=action('看答案',()=>{answer.hidden=!answer.hidden;b.textContent=answer.hidden?'看答案':'收起答案'});body.append(b,answer);
 }
 function paint(){
  stopAnimation();stopAnimation=()=>{};host.replaceChildren();
  const row=node('div','j-selector'),joint=node('select'),sideSel=node('select');joint.ariaLabel='研究关节';sideSel.ariaLabel='标本侧别';
  studies.forEach(s=>joint.append(option(s.title,s.id)));joint.value=current.id;
  if(current.midline){sideSel.append(option('正中','Right'));sideSel.disabled=true;}else{sideSel.append(option('右侧','Right'),option('左侧','Left'));sideSel.value=side;}
  joint.onchange=()=>change(choose(joint.value));sideSel.onchange=()=>{side=sideSel.value;selected=null;paint();apply()};
  row.append(joint,sideSel);host.append(row,node('p','j-name',current.en));
  if(current.id==='shoulder'){
   const lesson=node('a','j-ct-link','进入右肩三分钟互动课 →');lesson.href='shoulder.html';host.append(lesson);
  }
  const tabs=node('div','j-tabs');for(const name of ['标本','运动','自测']){const b=action(name,()=>{tab=name;paint()});b.setAttribute('aria-pressed',tab===name);tabs.append(b)}host.append(tabs);
  const body=node('div');host.append(body);
  if(tab==='标本')sceneView(body);
  if(tab==='自测')quizView(body);
  if(tab==='运动')stopAnimation=motionView(body,current,side,(state,resume)=>{const {body:pop,signal}=makeModal(current.title+' · 运动方向');const cleanup=motionView(pop,current,side,null,state,resume);signal.addEventListener('abort',cleanup,{once:true})});
  const ref=node('p','j-note');ref.append(source('教材 · 相关章节','library/openstax-ap2e.pdf#page='+current.page));host.append(ref);
 }
 function change(study){current=study;layer=0;tab='标本';selected=null;translucentBones=false;if(current.midline)side='Right';paint();return apply()}
 return {
  async open(id='knee',requestedSide='Right'){
   side=requestedSide==='Left'?'Left':'Right';
   const call=++generation;stopAnimation();host.replaceChildren(node('p','j-note','正在定位神经肌骨标本…'));controllerActive=true;
   try{const loadedParts=await ensureAtlas();if(call!==generation)return;parts=Array.isArray(loadedParts)?loadedParts:loadedParts?.parts||[];if(!parts.length)throw Error('关节标本尚未就绪');loaded=true;return change(choose(id))}
   catch(e){if(call===generation)host.replaceChildren(node('p','j-note',e.message),action('重试',()=>this.open(id,requestedSide)))}
  },
  pickFromModel(id){
   if(!loaded||!resolveLayer().structures.some(p=>p.id===id))return;
   selected=id;
   const field=host.querySelector('.j-structure');
   if(field)field.value=id;
  },
  close(){++generation;stopAnimation();controllerActive=false;loaded=false;host.replaceChildren()},
  get active(){return controllerActive}
 };
}
