import {shoulderScene,names,palette} from './shoulder-scene.js';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const mode=['map','practice'].includes(query.get('view'))?query.get('view'):'lesson';
const inMap=mode==='map';
const sections=[
  {
    meta:'骨面观察 · 40 秒',title:'找到肱骨头',target:'head',anchors:['head','shaft'],
    body:'顺着肱骨干向上，近端有一片朝向内上方的圆凸关节面。这是肱骨头，它与肩胛骨的关节盂相对。',
    task:'轻点肱骨头，转动标本看圆凸骨面的边界。开关「骨骼分色」，对照三块骨。',
    fact:'盂肱关节属于球窝关节。锁骨的肩峰端与肩胛骨的肩峰相接，形成的是肩锁关节。',
    prompt:'请点出肱骨头',quizBody:'在模型上轻点肱骨近端与肩胛骨相接的圆凸关节面。',
    sameBone:'点到了肱骨，但这里在球形关节面以外。沿骨干向近端找，留意骨面曲度的变化。',
    success:'点中了肱骨头。它是盂肱关节的球形一侧。'
  },
  {
    meta:'关节配合 · 40 秒',title:'看清关节盂',target:'glenoid',anchors:['glenoid','labrum'],
    body:'现在从右肩外侧看。肱骨已调淡，仍在原位。肩胛骨外侧角上的浅凹就是关节盂，盂唇沿它的边缘围成一圈。',
    task:'先点浅凹中央，再点它边缘的盂唇。稍稍转动模型，比较盂的深度与肱骨头的曲率。',
    fact:'盂唇是附着于盂缘的纤维软骨环，可加深关节窝。骨性关节盂和盂唇在本标本中可以分别点选。',
    prompt:'请点出关节盂',quizBody:'肱骨已调淡。找出肩胛骨上承接肱骨头的关节面，轻点它的内部。',
    sameBone:'点到了肩胛骨，但这里在关节盂以外。再比较浅凹与周围骨面的轮廓。',
    success:'点中了关节盂。盂唇围在这片骨性关节面的边缘。'
  },
  {
    meta:'肌骨关系 · 45 秒',title:'在背面找冈下肌',target:'infraspinatus',anchors:['infraspinatus','teresMinor'],
    body:'从后方看右肩。肩胛冈下方宽阔的冈下窝容纳冈下肌，肌束向外汇拢，止于肱骨大结节。它参与上臂外旋。',
    task:'调高「三角肌显影」看肩部外形，再调低它，沿冈下肌由肩胛骨追到肱骨。',
    fact:'冈上肌、冈下肌、小圆肌和肩胛下肌的肌腱围成肩袖。它们收缩时协助肱骨头稳定在关节盂内。',
    prompt:'请点出冈下肌',quizBody:'在右肩后方，点出从冈下窝向肱骨大结节汇拢的那块肌肉。',
    success:'点中了冈下肌。它属于肩袖，参与上臂外旋并帮助稳定肱骨头。'
  }
];
const progress=[...document.querySelectorAll('[data-step]')];
let scene=null,step=0,question=0,finished=false,labels=true,colored=true;
let mapUI=null;
let attempts=[0,0,0],solved=[false,false,false];
const opacityFor=[22,13,18];
const isQuiz=()=>step===3&&!finished;

function feedback(text,result='') {
  $('feedback').textContent=text;
  $('feedback').dataset.result=result;
}
function updateLegend() {
  const host=$('legend');host.replaceChildren();
  if(step===3)return;
  const shades=colored?[['肱骨','humerus'],['肩胛骨','scapula'],['锁骨','clavicle']]:[['骨','bone']];
  shades.push(['肌肉','infraspinatus']);
  for(const [name,key] of shades){
    const item=document.createElement('span'),dot=document.createElement('i');
    dot.style.setProperty('--swatch',palette[key]);item.append(dot,name);host.append(item);
  }
}
function updateNext() {
  const button=$('next');
  button.disabled=!scene || (isQuiz()&&!solved[question]);
  button.firstElementChild.textContent=step===2?'进入无标注自测':isQuiz()?question===2?'查看结果':'下一题':'下一步';
}
function showStep() {
  const quiz=isQuiz(),section=sections[step===3?question:step];
  $('lessonContent').hidden=finished;$('lessonDone').hidden=!finished;
  $('next').hidden=finished;$('repeat').hidden=!finished;
  $('back').disabled=!scene||(!finished&&(step===0||(mode==='practice'&&question===0)));
  $('progressText').textContent=mode==='practice'?'0'+(question+1)+' / 03':'0'+(step+1)+' / 04';
  progress.forEach((b,i)=>{if(i===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');b.classList.toggle('past',i<step);});
  $('stageMeta').textContent=quiz?'无标注自测 · 第 '+(question+1)+' / 3 题':section.meta;
  $('stageName').textContent=quiz?section.prompt:section.title;
  $('explanation').textContent=quiz?section.quizBody:section.body;
  $('task').hidden=quiz;
  $('taskText').textContent=section.task;
  $('fact').open=false;$('fact').hidden=quiz;
  $('factText').textContent=quiz?'':section.fact;
  $('labels').disabled=step===3;
  $('labels').setAttribute('aria-pressed',String(step!==3&&labels));
  $('labels').lastElementChild.textContent=step===3?'标注已隐藏':'标注';
  const level=opacityFor[step===3?question:step];
  $('muscleOpacity').value=level;$('opacityValue').value=level+'%';
  feedback(quiz&&solved[question]?section.success:quiz?'可以旋转、缩放，再轻点一次提交。':'',quiz&&solved[question]?'correct':'');
  updateNext();updateLegend();
  scene?.setSection(step===3?question:step,step===3?[]:section.anchors,step!==3&&labels,level,{practice:step===3});
  updatePeeled();
  if(!finished){const content=$('lessonContent');content.classList.remove('enter');void content.offsetWidth;content.classList.add('enter');}
}
function startQuiz() {
  step=3;question=0;finished=false;attempts=[0,0,0];solved=[false,false,false];showStep();
}
function finish() {
  finished=true;showStep();feedback('');
  const firstTry=attempts.filter(n=>n===1).length;
  $('score').textContent='三处都已辨认。首次点中 '+firstTry+' / 3 处。';
  const list=$('results');list.replaceChildren();
  sections.forEach((s,i)=>{
    const row=document.createElement('li'),detail=document.createElement('small');
    detail.textContent=attempts[i]===1?'首次点中':'第 '+attempts[i]+' 次点中';
    row.append(names[s.target],detail);list.append(row);
  });
}
function updatePeeled(){
  const enabled=inMap||step!==3;$('muscleTools').hidden=!enabled;
  const ids=enabled&&scene?scene.transparentMuscles():[],list=$('peeledMuscles');
  list.replaceChildren();$('peeledRow').hidden=!ids.length;$('peelHint').hidden=Boolean(ids.length);
  for(const id of ids){
    const title=mapUI?.labelFor(id)||names[id]||id,button=document.createElement('button');
    button.type='button';button.dataset.restoreGroup=id;button.textContent=title+' ↺';
    button.setAttribute('aria-label','恢复'+title);list.append(button);
  }
}
function picked(name,source='surface') {
  if(inMap){mapUI?.pick(name,source);return;}
  if(finished)return;
  if(!isQuiz()){
    if(source==='surface'&&name&&scene?.isMuscle(name)){
      scene.setMuscleTransparent(name,true);updatePeeled();feedback(names[name]+'已透视。再点同一处可辨认深层结构。');return;
    }
    feedback(name?'当前点选　'+names[name]:'点在了标本外。请轻点骨或肌肉的表面。');return;
  }
  if(solved[question])return;
  const s=sections[question];
  if(!name){feedback('点在了标本外，请再点一次。');return;}
  attempts[question]++;
  if(name===s.target){
    solved[question]=true;feedback(s.success,'correct');updateNext();return;
  }
  if((s.target==='head'&&name==='humerus')||(s.target==='glenoid'&&name==='scapula'))feedback(s.sameBone,'wrong');
  else if(s.target==='glenoid'&&name==='labrum')feedback('这里是盂唇。试着点它环绕的浅凹内部。','wrong');
  else if(s.target==='infraspinatus'&&name==='deltoid')feedback('点到了表浅的三角肌。调低它的显影，再观察肩胛冈下方。','wrong');
  else feedback('点到了'+names[name]+'。再转一个角度，比较它和题目所述结构的位置。','wrong');
}
$('next').onclick=()=>{
  if($('next').disabled||finished)return;
  if(step<2){step++;showStep();}
  else if(step===2)startQuiz();
  else if(question<2){question++;showStep();}
  else finish();
};
$('back').onclick=()=>{
  if(!scene)return;
  if(finished){finished=false;showStep();}
  else if(isQuiz()&&question>0){question--;showStep();}
  else if(step>0){step--;showStep();}
};
$('repeat').onclick=startQuiz;
progress.forEach((b,i)=>b.onclick=()=>{
  if(!scene||(!finished&&i===step))return;
  if(i===3){startQuiz();return;}
  step=i;finished=false;showStep();
});
$('labels').onclick=()=>{
  if(!inMap&&step===3)return;
  labels=!labels;$('labels').setAttribute('aria-pressed',String(labels));scene?.setLabels(labels);
};
$('colorBones').onclick=()=>{
  colored=!colored;$('colorBones').setAttribute('aria-pressed',String(colored));scene?.setColors(colored);
  if(!inMap)updateLegend();
};
$('muscleOpacity').oninput=event=>{
  const value=Number(event.target.value);$('opacityValue').value=value+'%';scene?.setOpacity(value);
};
$('peeledMuscles').onclick=event=>{
  const button=event.target.closest('[data-restore-group]');if(!button)return;
  const group=button.dataset.restoreGroup;
  if(scene?.setMuscleTransparent(group,false)){
    updatePeeled();mapUI?.refreshTransparency();if(!inMap)feedback(names[group]+'已恢复。');
  }
};
$('restoreAllMuscles').onclick=()=>{
  if(scene?.restoreAllMuscles()){
    updatePeeled();mapUI?.refreshTransparency();if(!inMap)feedback('已恢复所有透视的肌肉。');
  }
};
$('zoomIn').onclick=()=>scene?.zoom(1.22);
$('zoomOut').onclick=()=>scene?.zoom(1/1.22);
$('resetView').onclick=()=>scene?.reset();
$('sources').onclick=()=>$('sourceDialog').showModal();
$('sourceDialog').addEventListener('click',event=>{if(event.target===$('sourceDialog')){const r=event.target.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)event.target.close();}});
$('workspace').dataset.mode=mode;
for(const crumb of document.querySelectorAll('.course-crumb'))crumb.hidden=inMap;
if(inMap)$('limbCrumb').setAttribute('aria-current','page');
else $('limbCrumb').href='shoulder.html?view=map&region=shoulder';
$('mapControls').hidden=!inMap;$('mapDetails').hidden=!inMap;$('lessonPanel').hidden=inMap;
if(inMap){
  colored=false;$('colorBones').setAttribute('aria-pressed','false');$('legend').hidden=true;
  const input=$('muscleOpacity'),caption=input.labels?.[0];
  if(caption?.firstChild?.nodeType===Node.TEXT_NODE)caption.firstChild.textContent='肌肉显影 ';
  input.min=0;input.value=36;input.setAttribute('aria-label','肌肉显影强度');$('opacityValue').value='36%';
  const touch=matchMedia('(pointer: coarse)');
  const gestures=()=>{$('gestures').textContent=touch.matches?'单指转动 · 双指缩放或平移 · 双击聚焦':'拖动旋转 · 点模型后滚轮向指针缩放 · 右键平移 · 双击聚焦';};
  gestures();touch.addEventListener('change',gestures);
} else if(mode==='practice'){
  document.querySelector('.progress').hidden=true;
  document.querySelector('.lesson-head > span').textContent='右肩 · 无标注自测';
}
const frame=$('modelFrame'),expand=$('fullscreen');
const expanded=()=>document.fullscreenElement===frame||frame.classList.contains('expanded');
function updateFullScreen(){
  const value=expanded();expand.setAttribute('aria-pressed',String(value));
  expand.title=value?'退出全屏':'全屏观察';expand.setAttribute('aria-label',expand.title);
}
function fallbackFullScreen(value){
  frame.classList.toggle('expanded',value);document.documentElement.style.overflow=value?'hidden':'';updateFullScreen();
}
expand.onclick=async()=>{
  if(document.fullscreenElement===frame){await document.exitFullscreen();return;}
  if(frame.classList.contains('expanded')){fallbackFullScreen(false);return;}
  if(frame.requestFullscreen){try{await frame.requestFullscreen();return;}catch{}}
  fallbackFullScreen(true);
};
document.addEventListener('fullscreenchange',updateFullScreen);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&frame.classList.contains('expanded'))fallbackFullScreen(false);});
if($('theme'))$('theme').onclick=()=>{
  const value=document.documentElement.dataset.theme==='light'?'dark':'light';
  document.documentElement.dataset.theme=value;
  try{localStorage.setItem('atlas-appearance',value);}catch{}
};
function setStatus(message,canRetry=false){
  $('modelStatus').firstElementChild.textContent=message;$('modelStatus').hidden=!message;$('retry').hidden=!canRetry;
}
function changeURL(region,selected){
  const url=new URL(location.href);url.searchParams.set('view','map');
  if(region&&region!=='whole')url.searchParams.set('region',region);else url.searchParams.delete('region');
  if(selected)url.searchParams.set('structure',selected);else url.searchParams.delete('structure');
  history.replaceState(null,'',url);
}
$('retry').onclick=()=>location.reload();
function failure(reason){
  scene=null;setStatus(reason,true);$('next').disabled=true;
}
$('model').addEventListener('webglcontextlost',event=>{event.preventDefault();failure('图形显示已中断，可重新载入右肩标本。');});
try{
  const [loaded,module]=await Promise.all([
    shoulderScene({canvas:$('model'),labelLayer:$('labelLayer'),viewLabel:$('viewLabel'),aim:$('aim'),onPick:picked}),
    inMap?import('./shoulder-map.js'):null
  ]);
  scene=loaded;
  if(inMap){
    mapUI=module.createMapUI(scene,{isActive:()=>Boolean(scene),changeURL,setStatus,onPeelChange:updatePeeled});
    const region=query.get('region')||'whole',aliases={fullLimb:'whole',proximalArm:'arm',girdle:'shoulder'};
    await mapUI.open(aliases[region]||region,query.get('structure')||'');
    scene.setLabels(labels);scene.setColors(colored);
    if(Number($('muscleOpacity').value)!==36)scene.setOpacity(Number($('muscleOpacity').value));
    updatePeeled();
  }else{
    setStatus('');scene.setColors(colored);if(mode==='practice')startQuiz();else showStep();
  }
}catch(error){failure(/WebGL/i.test(error.message)?'三维模型需要 WebGL 2。请在浏览器中启用图形加速后重试。':error.message);}
