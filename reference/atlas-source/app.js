import './atlas-glint.js';
import {readLocal,writeLocal,studySession,restoreScroll,setupOffline} from './study-session.js';
import {mountStudio} from './studio.js';
import {mountBook} from './library-index.js';
import {createViewer} from './viewer.js';
import {addRegionalMuscles,isMuscle,musclesAt} from './muscle-views.js';
import {addNeurovascularParts,neurovascularAt} from './neurovascular-views.js';
import {mountStudyBridge} from './atlas-guide-bridge.js';
import {locations,resolveLocation} from './navigation.js';
import {localizeNeuro} from './localize.js';
import {labs} from './labs.js';
import {systems,combos,topicsBySystem,sourceLinks,organGroups} from './catalog.js';

const $=id=>document.getElementById(id);
function el(tag,cls,txt){const node=document.createElement(tag);if(cls)node.className=cls;if(txt!=null)node.textContent=txt;return node}
function button(label,fn,cls=''){const b=el('button',cls,label);b.onclick=fn;return b}
function link(label,url){const a=el('a','',label);a.href=url;a.target='_blank';a.rel='noreferrer';return a}
function data(url){return fetch(url).then(r=>{if(!r.ok)throw Error(url+' · '+r.status);return r.json()})}
// Only immutable reference tables are shared. Each specimen load still creates
// its own mutable part/chunk records for visibility, localisation and side packs.
const referenceCache=new Map();
function referenceData(url){
 if(!referenceCache.has(url))referenceCache.set(url,data(url).catch(error=>{referenceCache.delete(url);throw error}));
 return referenceCache.get(url);
}
const title=p=>p?.nameZh || p?.name || '';
const systemName=k=>systems[k]?.[0] || k;
const studyTargets=new Map();
const ctNames=new Map();
const standardized=s=>s.toLowerCase().replace(/_/g,' ').replace(/^(left|right) (.+)$/,(_,side,name)=>name+' '+side).trim();
function structureIds(id){
 return byId.has(id)?[id]:[];
}
function cutPart(id){
 const p=byId.get(id);
 if(p?.focusWorld)viewer.cutAtPoint(p.focusWorld);else viewer.cutThrough(id)
}
function isolatePart(p){setVisible(structureIds(p.id));labTitle=title(p);renderTitle()}
function matchCT(p){return p&&!p.lateralityUncertain&&(ctNames.get(standardized(p.name||''))||ctNames.get(p.nameZh))}
function ctLink(p){
 const label=matchCT(p);
 if(!label||mode==='scan')return null;
 return button('切换至 CT 标本 · '+label.nameZh,()=>studio.openScan(label.key),'sectionExample')
}
let structureRefs={};
const coincidentNotes=new Map();
let atlas, parts=[], byId=new Map(), groups=new Map(), visible=new Set(), history=[], expanded=new Set(), limits={}, selection=null, selectedPreset='bones', mode='male', viewer, loading=false, topics=[], book=[], libraryMode='cards', noteList=[], activeTopicSystem='', activeTopicRegion='', topicSearch='', nameHidden=false;
const dimmed=new Set(),automaticOpacity=new Map(),fadedByModel=new Map(),collections=new Map();
let viewScope=new Set();
let guideRegion='overview',guideSide='both';
function modelSet(map){
 if(!map.has(mode))map.set(mode,new Set());
 return map.get(mode);
}
function setViewScope(ids){viewScope=new Set(ids);renderLocalLayers()}
function layersOf(system){
 if(system==='skeletal')return '骨';
 if(system==='connective')return '关节与结缔组织';
 return systems[system]?.[0]||system;
}
function renderLocalLayers(){
 const wrap=$('layerDeck'),rows=$('layerChoices');
 const layers=new Map();
 for(const id of viewScope){const part=byId.get(id);if(!part)continue;const label=layersOf(part.system);if(!layers.has(label))layers.set(label,[]);layers.get(label).push(id)}
 wrap.hidden=layers.size<2;
 const prior=document.activeElement?.closest('#layerChoices label')?.dataset.layer;
 rows.replaceChildren();
 for(const [name,ids] of layers){
  const label=el('label'),control=el('input');control.type='checkbox';
  const system=byId.get(ids[0])?.system;label.dataset.layer=system;label.dataset.count=ids.length;
  label.title=name+' · '+ids.length+' 个结构';control.style.accentColor=systems[system]?.[1]||'#91a1ff';
  const count=ids.filter(id=>visible.has(id)).length;control.checked=count===ids.length;control.indeterminate=count>0&&count<ids.length;
  control.onchange=()=>{const next=new Set(visible);for(const id of ids){if(control.checked)next.add(id);else next.delete(id)}const currentTitle=labTitle;setVisible(next);labTitle=currentTitle;renderTitle()};
  label.append(control,document.createTextNode(name));rows.append(label);
  if(prior===system)control.focus({preventScroll:true});
 }
}
function usesMusclePeel(id){return ['male','neuro'].includes(mode)&&isMuscle(byId.get(id))}
function syncPeeledMuscles(){viewer?.setPeeledMuscles(new Set([...modelSet(fadedByModel)].filter(usesMusclePeel)))}
function applyOpacity(id){
 const manual=modelSet(fadedByModel).has(id)&&!usesMusclePeel(id);
 viewer?.setOpacity(id,Math.min(manual ? .25 : 1,automaticOpacity.get(id)??1));
}
function visibleFades(){return [...modelSet(fadedByModel)].filter(id=>visible.has(id))}
function setFaded(ids,on,updateSelection=true){
 muscleReady=null;
 const faded=modelSet(fadedByModel);let muscleChanged=false;
 for(const id of ids){
  if(faded.has(id)===on)continue;
  if(on)faded.add(id);else faded.delete(id);
  if(usesMusclePeel(id))muscleChanged=true;else applyOpacity(id);
 }
 if(muscleChanged)syncPeeledMuscles();
 renderPeelDock();if(updateSelection)renderSelection();
}
function renderPeelDock(){
 const active=visibleFades(),guided=$('viewport').dataset.guidedStructure;
 const dock=$('peelDock'),choices=$('peelChoices'),list=$('peelList'),last=$('restoreLast'),all=$('restoreAll');
 const focused=document.activeElement,wasFocused=dock.contains(focused);
 dock.hidden=!active.length&&!guided;
 if(!guided&&!viewer?.getCut()?.enabled)$('gesture').textContent=active.length?
   '已透明 '+active.length+' 项 · 右下角恢复':gestureHint();
 const multiple=active.length+Number(Boolean(guided))>1;
 all.hidden=!multiple;choices.hidden=!multiple;
 if(choices.hidden)choices.open=false;
 const name=active.length&&!nameHidden?title(byId.get(active.at(-1))):'';
 const action=guided?(Number($('viewport').dataset.guidedMuscles)>0?'恢复遮挡层':'结束显影'):(name?'恢复 '+name:'撤销透明');
 last.querySelector('span').textContent=action;
 last.title=guided?'恢复临时显影前的状态，继续查看当前结构':action;
 all.title='恢复当前画面中手动透明的结构，并退出临时显影';
 $('peelCount').textContent='清单 '+active.length;list.replaceChildren();
 active.reverse().forEach((id,i)=>{
  const label=nameHidden?'结构 '+(active.length-i):title(byId.get(id));
  const row=button('恢复 '+label,()=>setFaded([id],false));row.dataset.restoreId=id;list.append(row);
 });
 if(wasFocused&&(!document.contains(focused)||focused.closest('[hidden]'))){
  const target=dock.hidden?$('viewport').querySelector('canvas'):last;
  target?.focus({preventScroll:true});
 }
}
$('restoreLast').onclick=()=>{
 if($('viewport').dataset.guidedStructure){viewer.setStudyReveal(null);return}
 const last=visibleFades().at(-1);if(last)setFaded([last],false);
};
$('restoreAll').onclick=()=>{
 if($('viewport').dataset.guidedStructure)viewer.setStudyReveal(null);
 setFaded(visibleFades(),false);
};
let muscleReady=null;
function handleModelPick(id){
 const study=id&&usesMusclePeel(id)&&!nameHidden&&studio?.canPeel()&&$('labTask').hidden;
 const transparent=Boolean(study&&selection===id&&muscleReady===id);
 if(transparent)setFaded([id],true,false);
 select(id);studio?.onPick(id,transparent);
 muscleReady=study&&!transparent?id:null;
 if(muscleReady)$('gesture').textContent='已选中肌肉 · 再点同一块可透视';
 return transparent;
}
const $cuts=[...document.querySelectorAll('[data-plane]')];
const specimens={scan:['atlas.json','TOTALSEGMENTATOR  /  躯干 CT'],male:['atlas.json','BODYPARTS3D  /  男性参考'],female:['atlas-female.json','HUMAN REFERENCE ATLAS  /  女性参考'],neuro:['atlas-neuro.json','Z-ANATOMY  /  神经肌骨'],carpal:['atlas-carpal.json','MAYO CLINIC  /  右手 CT']};
const noteKey='morphology-atlas-notes-v1';
try{noteList=JSON.parse(localStorage.getItem(noteKey)||'[]');if(!Array.isArray(noteList))noteList=[]}catch{}
let toastTimer,labTitle='',studio=null;
const colorKey='morphology-atlas-palette-v1';
function savedPalette(){try{const c=localStorage.getItem(colorKey);return ['natural','distinct','system'].includes(c)?c:null}catch{return null}}
function palette(name){$('colors').value=name;viewer?.setColorMode(name)}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2600)}
function saveNotes(items){try{localStorage.setItem(noteKey,JSON.stringify(items));noteList=items;return true}catch{alert('本机存储无法写入。请先导出已有笔记，再释放空间。');return false}}
function error(e,key,initialLocation){
 const status=$('loadStatus');status.dataset.failed='true';status.hidden=false;
 status.textContent=/WebGL/i.test(e.message)?'当前无法启动三维显示。':navigator.onLine?'标本未能载入。':'离线时只能查看已缓存的标本。';
 status.append(button('重试',async()=>{
   if(initialLocation)await studio.enterLocation(initialLocation.item,false);
   else await loadSpecimen(key);
 }),link('查看图谱资料','credits.html'));
}
function renderTitle(){
 const c=viewer?.getCut(),planeLabel={axial:'横断面',sagittal:'矢状面',coronal:'冠状面',oblique:'斜切面'};
 $('stageTitle').textContent=labTitle||(c?.enabled?planeLabel[c.preset]:selectedPreset?combos[selectedPreset][0]:'自选结构');
 $('specLabel').textContent=specimens[mode][1]+(c?.enabled?'　·　'+planeLabel[c.preset]:'');
}
function usePreset(k,record=true){
 if(!atlas)return;if(record)studio?.onPreset();
 const sys=combos[k][1],ids=parts.filter(p=>sys?sys.includes(p.system):p.system!=='pregnancy'&&(k==='skin'||p.system!=='integumentary')).map(p=>p.id);
 if(k==='overview')ids.push(...(atlas.overviewMuscles||[]));
 setViewScope(ids);setVisible(ids,k,record);
}
function setVisible(ids,preset=null,record=true){
 $('labTask').hidden=true;if(record){history.push({ids:[...visible],scope:[...viewScope],preset:selectedPreset,label:labTitle});if(history.length>25)history.shift()}labTitle='';
 visible=new Set(ids);for(const id of visible)viewScope.add(id);selectedPreset=preset;viewer?.setVisible(visible);
 if(selection&&!visible.has(selection)){selection=null;viewer?.select(null)}
 $('undo').disabled=!history.length;renderTitle();renderTree();renderSelection();renderLocalLayers();renderPeelDock();studio?.onHide();guideBridge.publish(true);
}
$('undo').onclick=()=>{const prev=history.pop();if(prev){setViewScope(prev.scope);setVisible(prev.ids,prev.preset,false);labTitle=prev.label;renderTitle()}};
function partLine(p,cls){
 const b=button(nameHidden?'待识别结构':title(p),()=>select(p.id,true),cls+(selection===p.id?' sel':''));
 if(cls==='result'&&!nameHidden&&p.nameZh){
   const en=p.name.replace(/_/g,' ');
   b.replaceChildren(el('span','result-zh',title(p)),el('small','result-en',en));
 }
 b.title=nameHidden?'待识别结构':p.name;return b;
}
const indexedTerms=new WeakMap();
function searchScore(part,term){
 let terms=indexedTerms.get(part);
 if(!terms){
   const english=part.name.toLowerCase().replace(/_/g,' ').replace(/\s+/g,' ').trim();
   const chinese=part.nameZh||'';
   terms=[english,chinese,english.replace(/^(?:left|right) /,''),chinese.replace(/^[左右]/,''),String(part.id).toLowerCase(),String(part.conceptId??'').toLowerCase()];
   indexedTerms.set(part,terms);
 }
 let score=3;
 for(const key of terms){
   if(key===term)return 0;
   if(key.startsWith(term))score=1;
   else if(score===3&&key.includes(term))score=2;
 }
 return score;
}
let searchFrame=0, searchRevision=0;
function queueSearch(){
  searchRevision++;
  limits.search=45;
  if(!searchFrame)searchFrame=requestAnimationFrame(renderTree);
}
function renderTree(){
 cancelAnimationFrame(searchFrame);searchFrame=0;
 const root=$('tree');root.replaceChildren();const q=$('find').value.toLowerCase().trim();
 const local=$('limitToRegion').checked, tissue=$('searchTissue').value;
 $('searchFacets').hidden=!q||nameHidden;
 if(q&&!nameHidden&&!local&&!tissue)studio?.addJointResults(root,q);
 if(q){
   if(!local&&!tissue&&!nameHidden)for(const c of collections.values()){
     if((c.title+' '+c.name).toLowerCase().includes(q))root.append(button(c.title+' · 整体观察（'+c.ids.length+'）',()=>showGroup(c),'result'));
   }
   const term=q.replace(/_/g,' ').replace(/\s+/g,' ');
   const rank=p=>searchScore(p,term);
   const matches=parts.filter(p=>(!local||viewScope.has(p.id))&&(!tissue||p.system===tissue))
     .map(p=>({p,score:rank(p)})).filter(v=>v.score<3).sort((a,b)=>a.score-b.score);
   const count=el('p','minor smallMsg',matches.length+' 个匹配结构');
   count.setAttribute('role','status');root.append(count);
   if(!matches.length){
     if(local||tissue)root.append(button('清除筛选条件',()=>{
       $('limitToRegion').checked=false;$('searchTissue').value='';renderTree();$('find').focus();
     },'result'));
     else for(const [key,[,label]] of Object.entries(specimens)){
       if(key===mode)continue;
       root.append(button('在'+label.split(' / ').pop()+'中查找',async()=>{
         const term=$('find').value,rev=++searchRevision;
         if(!await loadSpecimen(key)||rev!==searchRevision)return;
         $('specimen').value=mode;$('find').value=term;renderTree();$('find').focus();
       },'result'));
     }
   }
   const max=limits.search||45;
   matches.slice(0,max).forEach(({p})=>root.append(partLine(p,'result')));
   if(matches.length>max)root.append(button('显示更多',()=>{
     limits.search=max+50;renderTree();root.querySelectorAll('button.result')[max]?.focus();
   },'more'));
 }
 else for(const [k,set] of groups){const row=el('div','system'),check=el('input'),dot=el('i','sysDot');dot.style.background=systems[k]?.[1]||'#929e98';check.type='checkbox';const shown=set.filter(p=>visible.has(p.id)).length;check.checked=shown===set.length;check.indeterminate=shown>0&&!check.checked;check.ariaLabel='显示'+systemName(k);check.onchange=()=>{let ids=new Set(visible);set.forEach(p=>check.checked?ids.add(p.id):ids.delete(p.id));setVisible(ids)};
 const label=button('',()=>{expanded.has(k)?expanded.delete(k):expanded.add(k);renderTree()},'sysName');label.setAttribute('aria-expanded',expanded.has(k));label.append(dot,document.createTextNode(systemName(k)),el('span','num',set.length+(expanded.has(k)?' ▴':' ▾')));row.append(check,label);root.append(row);
 if(expanded.has(k)){let lim=limits[k]||24;set.slice(0,lim).forEach(p=>root.append(partLine(p,'part')));if(set.length>lim)root.append(button('再显示 30 项',()=>{limits[k]=lim+30;renderTree()},'more'))}}
 $('visibleCount').textContent='显示 '+visible.size.toLocaleString()+' / '+parts.length.toLocaleString()+' 个结构'
}
$('find').oninput=e=>{if(!e.isComposing)queueSearch();};
$('find').addEventListener('compositionend',queueSearch);
$('find').addEventListener('keydown',e=>{
  if(searchFrame&&!e.isComposing&&['ArrowDown','Enter'].includes(e.key))renderTree();
},true);
$('searchTissue').onchange=$('limitToRegion').onchange=()=>{queueSearch();$('tree').scrollTop=0;};
function select(id,fromList=false){muscleReady=null;if(fromList)studio?.remember();selection=id&&byId.has(id)?id:null;if(selection&&fromList){const group=structureIds(id);if(group.some(i=>!visible.has(i)))setVisible([...visible,...group])}viewer?.select(selection);if(fromList&&selection){document.querySelector('.left').classList.remove('open');studio?.onSearch(selection);labTitle=title(byId.get(selection));renderTitle()}renderTree();renderSelection();guideBridge.publish()}
function related(p){const name=(p.name||'').toLowerCase().replace(/[-_]/g,' ');return topics.map(t=>[t,Math.max(0,...(t.keywords||[]).filter(w=>{const term=w.toLowerCase().trim();return term.length>=3&&(' '+name+' ').includes(' '+term+' ')}).map(w=>w.length))]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>x[0])}
function showLibrary(tab='cards',system=''){libraryMode=tab;activeTopicSystem=system;activeTopicRegion='';topicSearch='';renderLibrary();if(!$('libraryDlg').open)$('libraryDlg').showModal()}
function renderSelection(){
 const box=$('selectedBox');box.replaceChildren();let p=byId.get(selection);box.dataset.structure=p?.id||'';if(!p){box.append(el('p','empty','点选模型，或搜索一个结构。'));box.append(button(nameHidden?'显示结构名':'隐藏名称自测',toggleNames));return}
 if(!nameHidden)loadSelectionReferences();
 box.append(el('h3','',nameHidden?'识别这个结构':title(p)));if(!nameHidden){box.append(el('span','selectedEn',p.name),el('div','metadata',systemName(p.system)+' · '+(p.conceptId||p.id)));if(mode==='male'&&coincidentNotes.has(p.id)){const note=coincidentNotes.get(p.id),other=note.ids.find(id=>id!==p.id);box.append(el('p','hint',note.concepts[0]===note.concepts[1]?'原标本以两个编号记录同一结构，画面合并重合表面。':'原标本与“'+title(byId.get(other))+'”的表面近乎重合，该处毗邻关系请对照教材。'))}}
 const acts=el('div','split');
 acts.append(button('聚焦',()=>studio.focusSelected(p.id)),button('单独看',()=>isolatePart(p)),button('隐藏',()=>{let v=new Set(visible);structureIds(p.id).forEach(i=>v.delete(i));setVisible(v)}));
 const faded=modelSet(fadedByModel).has(p.id);
 const fadeAction=usesMusclePeel(p.id)?(faded?'复原这块肌肉':'透视这块肌肉'):(faded?'恢复实色':'半透明');
 acts.append(button(fadeAction,()=>setFaded([p.id],!faded)));
 if(mode==='scan')acts.append(button('在此读片',()=>{studio.showDesk('slice',true);studio.setScope(structureIds(p.id));viewer.setCutDrag(true);cutPart(p.id)}));
 acts.append(button(nameHidden?'揭晓名称':'隐藏名称自测',toggleNames));
 box.append(acts);if(!nameHidden){const ct=ctLink(p);if(ct)box.append(ct)}if(!nameHidden)studio?.paintPicker(box,p);
 if(!nameHidden&&$('showInfo').checked){let ts=related(p).slice(0,2);for(const t of ts){let d=el('div','smallCard');d.append(el('strong','',t.title),el('p','cardtext',t.body),link('查阅出处',t.source));box.append(d)}const ref=structureRefs[p.name.toLowerCase()];if(ref)box.append(referenceCard(ref));const target=(topicsBySystem[p.system]||[]).find(k=>topics.some(t=>t.system===k))||'';box.append(button('查阅本系统知识',()=>showLibrary('cards',target)),button('添加课件笔记',()=>showLibrary('notes')));noteList.filter(n=>n.model===mode&&n.part===p.id).forEach(n=>{const note=el('p','cardtext smallCard',n.title+' · '+n.body);note.translate=false;box.append(note)})}
}
function referenceCard(ref){
 const card=el('div','smallCard');card.append(el('strong','','大学解剖教学表'),el('p','cardtext',ref.term),link(ref.label+' ↗',ref.url));
 if(ref.landmarks?.length){const group=el('details','landmarkRefs');group.append(el('summary','','骨性标志 · '+ref.landmarks.length));for(const item of ref.landmarks)group.append(link(item.term,item.url));card.append(group)}return card;
}
function toggleNames(){nameHidden=!nameHidden;viewer?.clearHover();if(nameHidden)viewer?.setStudyReveal(null);document.body.classList.toggle('quizBlind',nameHidden);renderTree();renderSelection();renderPeelDock();guideBridge.publish(true)}
$('showInfo').onchange=()=>{viewer?.clearHover();if(!$('showInfo').checked)viewer?.setStudyReveal(null);renderSelection();guideBridge.publish(true)};
function showGroup(c){studio?.remember();studio?.onPreset();viewer.reset();setViewScope(c.ids);setVisible(c.ids);studio?.setScope(c.ids);viewer.focusMany(c.ids);labTitle=c.title;renderTitle();document.querySelector('.left').classList.remove('open')}
function populateRegions(){
 $('searchTissue').length=1;$('limitToRegion').checked=false;
 for(const [id] of groups)$('searchTissue').add(new Option(layersOf(id),id));
 $('region').length=1;collections.clear();for(const c of atlas.concepts||[]){const name=c.name?.toLowerCase();if(!organGroups[name]||!Array.isArray(c.elements))continue;const ids=c.elements.filter(id=>byId.has(id));if(ids.length>1){collections.set(name,{title:organGroups[name],name,ids})}}
 const bodyGroups={'头颈':['skull','neck','brain'],'躯干':['chest','heart','lungs','spine','abdomen','pelvis'],'上肢':['shoulder','elbow','wrist-region'],'下肢':['hip','knee','ankle']};
 for(const [group,keys] of Object.entries(bodyGroups)){
  const row=el('optgroup');row.label=group;
  for(const key of keys){const loc=locations.find(item=>item.id===key);const option=new Option(loc.title,'site:'+key);option.dataset.location=key;row.append(option)}
  $('region').append(row);
 }
 if(mode==='scan'&&parts.length>1){
 const grp=el('optgroup');grp.label='本标本已标注器官';
 const priority=/^(?:left kidney|right kidney|kidney (?:left|right)|(?:left|right) renal medulla|diaphragm|myocardium|heart|(?:right|left) ventricle|pancreas|spleen|liver|gallbladder|(?:left|right) lung|lumbar vertebra L3|vertebrae L3|iliopsoas right|right psoas)$/i;
 for(const p of parts.filter(p=>priority.test(p.name)))grp.append(new Option(title(p),'part:'+p.id));
 if(grp.children.length)$('region').append(grp)
}if(collections.size){const grp=el('optgroup');grp.label='其他器官';const duplicates=new Set(['brain','skull','vertebral column','liver','heart','right lung','left lung']);for(const [key,c] of collections)if(!duplicates.has(key))grp.append(new Option(c.title,'group:'+key));if(grp.children.length)$('region').append(grp)}}
$('region').onchange=()=>{const key=$('region').value;if(key==='overview'){studio.fullScene();return}if(key.startsWith('site:')){studio.enterLocation(locations.find(item=>item.id===key.slice(5)));return}if(key.startsWith('part:')){select(key.slice(5),true);return}const group=collections.get(key.replace(/^group:/,''));if(group){showGroup(group);$('region').value=key}};
async function runLab(lab){
 if(loading)return;
 if(mode!=='neuro')await loadSpecimen('neuro');
 if(mode!=='neuro')return;
 let subset=parts.filter(p=>p.name.toLowerCase().startsWith('right ')&&lab.match.test(p.name.toLowerCase().slice(6)));
 const focus=subset.find(p=>p.name.toLowerCase()===lab.focus)||subset.find(p=>p.name.toLowerCase()===lab.alternative);
 if(!focus){toast('此标本中未找到对应部位');return}
 studio?.remember();studio?.onPreset();document.querySelector('.right').classList.remove('open');nameHidden=false;document.body.classList.remove('quizBlind');viewer.reset();setViewScope(subset.map(p=>p.id));setVisible(subset.map(p=>p.id));select(focus.id);studio?.setScope([focus.id]);viewer.focus(focus.id);viewer.zoom(.65);labTitle=lab.name;renderTitle();$('labTask').textContent=lab.task;$('labTask').hidden=false;guideBridge.publish(true);
 }
 for(const lab of labs)$('labs').append(button(lab.name,()=>runLab(lab)));
function gestureHint(c){return c?.sectionOnly?'拖动平移 · 滚轮缩放 · 点选断面结构':(['male','neuro'].includes(mode)?'点选肌肉 · 再点同一块可透视':'拖动旋转 · 滚轮缩放 · 点选结构')}
function syncCut(c){renderTitle();$('gesture').textContent=gestureHint(c);$('cutOn').checked=c.enabled;$('onlySlice').checked=!!c.sectionOnly;$('cutFields').disabled=!c.enabled;$('offset').value=c.position*100;$('offsetVal').textContent=Math.round((c.position+1)*50)+'%';$('oblique').hidden=c.preset!=='oblique';$('yaw').value=c.yaw;$('tilt').value=c.tilt;for(const key of ['offset','yaw','tilt']){const el=$(key);el.style.setProperty('--progress',100*(el.valueAsNumber-Number(el.min))/(Number(el.max)-Number(el.min)||1)+'%')}$('yawVal').value=Math.round(c.yaw)+'°';$('tiltVal').value=Math.round(c.tilt)+'°';$('guide').checked=c.guide;$('reverse').setAttribute('aria-pressed',c.flip);studio?.onCut(c);$cuts.forEach(b=>{const on=c.enabled&&c.preset===b.dataset.plane;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)})}
function startCut(preset){
 if(!viewer||mode!=='scan')return;
 const entering=!viewer.getCut().enabled;
 viewer.setCut(preset?{enabled:true,preset}:{enabled:true});
 if(entering)viewer.setCutDrag(true)
}
$cuts.forEach(b=>b.onclick=()=>startCut(b.dataset.plane));$('cutOn').onchange=()=>$('cutOn').checked?startCut():viewer?.setCut({enabled:false});$('offset').oninput=()=>viewer?.setCut({position:Number($('offset').value)/100});$('guide').onchange=()=>viewer?.setCut({guide:$('guide').checked});$('yaw').oninput=$('tilt').oninput=()=>viewer?.setCut({yaw:+$('yaw').value,tilt:+$('tilt').value});$('reverse').onclick=()=>viewer?.setCut({flip:!viewer.getCut().flip});$('faceCut').onclick=()=>viewer?.view('section');$('onlySlice').onchange=()=>viewer?.setSectionOnly($('onlySlice').checked);
$('angle').onchange=()=>{if($('angle').value)viewer?.view($('angle').value);$('angle').value=''};$('resetView').onclick=()=>{viewer?.reset();$('angle').value='';if(viewer)syncCut(viewer.getCut())};$('colors').onchange=()=>viewer?.setColorMode($('colors').value);$('plus').onclick=()=>viewer?.zoom(1.25);$('minus').onclick=()=>viewer?.zoom(.8);
let pendingLoad;
async function loadSpecimen(key,initialLocation){
 while(pendingLoad)await pendingLoad;
 if(viewer&&mode===key&&!loading&&$('loadStatus').hidden)return true;
 const task=openSpecimen(key,initialLocation);pendingLoad=task;
 try{return await task}finally{if(pendingLoad===task)pendingLoad=null}
}
async function openSpecimen(key,initialLocation){
 const folder=({scan:'in-situ/',carpal:'detail/'})[key]||'assets/';
 loading=true;delete $('loadStatus').dataset.failed;$('specimen').disabled=true;$('loadStatus').hidden=false;$('loadStatus').textContent='正在打开标本…';try{
 const tables=key==='neuro'?['library/neuro-zh.json','library/musculoskeletal-zh.json','library/model-name-reference.json','assets/regional-neurovascular/index.json','assets/regional-muscles/index.json']:
   key==='male'?['assets/regional-muscles/index.json']:[];
 const [next,nerves,joints,ref]=await Promise.all([data(folder+specimens[key][0]),...tables.map(referenceData)]);
 if(key==='neuro')localizeNeuro(next.parts,{...joints,...nerves},ref);
 await addRegionalMuscles(next,key,referenceData,initialLocation);
 await addNeurovascularParts(next,key,referenceData);
 viewer?.dispose();mode=key;atlas=next;studyTargets.clear();parts=atlas.parts;window.registerAtlasNames?.(parts);byId=new Map(parts.map(x=>[x.id,x]));groups=new Map();for(const k of [...Object.keys(systems),...new Set(parts.map(p=>p.system))]){if(groups.has(k))continue;let group=parts.filter(p=>p.system===k);if(group.length)groups.set(k,group)}
 visible=new Set();viewScope=new Set();history=[];expanded=new Set();dimmed.clear();automaticOpacity.clear();selection=null;limits={};$('find').value='';$('angle').value='';$('colors').value='natural';$('viewport').replaceChildren();
 const preset=['neuro','male'].includes(key)?'overview':['scan','female'].includes(key)?'skin':'bones';
 let initialIds=preset==='overview'?new Set([...parts.filter(p=>combos.bones[1].includes(p.system)).map(p=>p.id),...(atlas.overviewMuscles||[])]):null;
 if(initialLocation){
  const {item,side}=initialLocation;
  const local=resolveLocation(item,atlas,side);
  if(local.pieces.length)initialIds=new Set([...local.pieces.map(p=>p.id),...musclesAt(atlas,item.id,side,item.paired),...neurovascularAt(atlas,item.id,side)]);
 }
 function layerStatus(text,retry){
   const status=$('loadStatus');status.textContent=text;status.hidden=!text;
   if(retry)status.append(button('重试',retry));
 }
 viewer=createViewer($('viewport'),{enableSections:key==='scan',hoverName:id=>nameHidden||!$('labTask').hidden||!$('showInfo').checked||studio?.inJointStudy()?'':title(byId.get(id)),onLayerStatus:layerStatus,onPick:handleModelPick,onCameraChange:c=>studio?.onCamera(c),onMeasureChange:m=>studio?.onMeasure(m),onCutChange:syncCut,onStudyReveal:id=>{
  $('gesture').textContent=id?'虚线表示被遮挡段 · 右下角可恢复':gestureHint(viewer?.getCut());renderPeelDock();
 },onStatus:s=>{$('loadStatus').textContent=String(s)}});
 $('viewport').querySelector('canvas').addEventListener('webglcontextlost',event=>{
   event.preventDefault();session.suspend();
   $('loadStatus').hidden=false;$('loadStatus').textContent='三维显示已中断。';
   $('loadStatus').append(button('恢复模型',()=>location.reload()));
 },{once:true});
 await viewer.load(atlas,'./'+folder,initialIds);palette(savedPalette()||(key==='carpal'?'distinct':'natural'));
 if(initialLocation&&initialIds){setViewScope(initialIds);setVisible(initialIds,null,false)}else usePreset(preset,false);
 for(const id of modelSet(fadedByModel))if(!usesMusclePeel(id))applyOpacity(id);
 syncPeeledMuscles();
 $('specimen').value=key;populateRegions();syncCut(viewer.getCut());$('loadStatus').hidden=true;studio?.onModel();return true;
 }catch(e){error(e,key,initialLocation);return false}finally{$('specimen').disabled=false;loading=false}
}
$('specimen').onchange=()=>loadSpecimen($('specimen').value);$('libraryTab').onclick=()=>showLibrary();$('about').onclick=()=>$('aboutDlg').showModal();document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>$(b.dataset.panel).classList.toggle('open'));document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('aside').classList.remove('open'));document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{libraryMode=b.dataset.tab;renderLibrary()});document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
function partsForTopic(t){
 if(studyTargets.has(t.id))return studyTargets.get(t.id);
 const words=(t.keywords||[]).map(w=>w.trim().toLowerCase()).filter(w=>w.length>2);
 const found=[];
 for(const p of parts){const en=p.name.toLowerCase().replace(/[-_]/g,' ');const base=en.replace(/^(right|left) /,'');
   let score=0;for(const w of words){if(base===w||en===w)score=Math.max(score,100+w.length);else if((' '+en+' ').includes(' '+w+' '))score=Math.max(score,w.length)}
   if(score)found.push([score,p]);}
 const result=found.sort((a,b)=>b[0]-a[0]).slice(0,4).map(pair=>pair[1]);studyTargets.set(t.id,result);return result;
 }
 function renderLibrary(){
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===libraryMode));const root=$('libContent');root.replaceChildren();
 if(libraryMode==='book'){root.classList.add('book');mountBook(root,book,sourceLinks);return}
 root.classList.remove('book');if(libraryMode==='notes'){renderNotes(root);return}
 if(!topics.length){root.append(el('p','minor','正在载入知识卡…'));loadTopics().catch(()=>{if(libraryMode==='cards')root.replaceChildren(button('知识卡未能载入，点此重试',renderLibrary))});return}
 const filters=el('div','libFilters'),sys=el('select'),reg=el('select'),input=el('input');function opts(select,values,label,current){select.setAttribute('aria-label',label);select.append(new Option(label,''));for(const v of new Set(values))select.append(new Option(v,v));select.value=current}
 opts(sys,topics.map(t=>t.system),'全部系统',activeTopicSystem);opts(reg,topics.map(t=>t.region),'全部部位',activeTopicRegion);input.placeholder='搜索知识点或名词';input.value=topicSearch;filters.append(sys,reg,input);const list=el('div');root.append(filters,list);function fill(){list.replaceChildren();let q=input.value.trim().toLowerCase();const filtered=topics.filter(t=>(!sys.value||t.system===sys.value)&&(!reg.value||t.region===reg.value)&&(!q||[t.title,t.body,...(t.keywords||[])].some(s=>s.toLowerCase().includes(q)||window.atlasEnglish?.(s)?.toLowerCase().includes(q))));list.append(el('p','minor','共 '+filtered.length+' 条知识卡'));for(const t of filtered){let n=el('article','libItem'),qa=el('details');qa.append(el('summary','','自测 · '+t.question),el('p','',t.answer));n.append(el('span','minor',t.system+' / '+t.region),el('h3','',t.title),el('p','',t.body),qa,link('原始资料',t.source));if((t.keywords||[]).length){const show=button('定位相关结构',()=>{show.remove();const choices=el('div','split'),found=partsForTopic(t);for(const p of found)choices.append(button(title(p),()=>{$('libraryDlg').close();select(p.id,true)}));if(!found.length)choices.append(el('small','minor','这套标本暂无匹配，可切换标本后再查。'));n.append(choices)},'locate');n.append(show)}list.append(n)}}
 sys.onchange=()=>{activeTopicSystem=sys.value;fill()};reg.onchange=()=>{activeTopicRegion=reg.value;fill()};input.oninput=()=>{topicSearch=input.value;fill()};fill()
}
function renderNotes(root){let p=byId.get(selection);root.append(el('p','minor',p?'本条笔记将绑定到当前标本的「'+title(p)+'」。':'当前未选结构，将保存为通用课程笔记。'));
 let head=el('input','noteTitle'),body=el('textarea');head.placeholder='标题，例如 肘关节 · 第 3 讲 p.12';body.placeholder='写下课件知识点、辨认方法或要复查的问题';root.append(head,body);
 const bar=el('div','split');bar.append(button('保存笔记',()=>{if(!head.value.trim()||!body.value.trim()){alert('请填写标题和内容。');return}if(saveNotes([{id:crypto.randomUUID(),title:head.value.trim(),body:body.value.trim(),model:mode,part:p?.id||null},...noteList])){renderLibrary();renderSelection()}}),button('导出备份',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({notes:noteList},null,2)],{type:'application/json'}));let a=el('a');a.href=url;a.download='形态Atlas-学习笔记.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}));
 let file=el('input');file.type='file';file.accept='.json';file.hidden=true;file.onchange=async()=>{try{const copy=JSON.parse(await file.files[0].text());if(!Array.isArray(copy.notes)||!copy.notes.every(n=>typeof n.id==='string'&&typeof n.title==='string'&&typeof n.body==='string'))throw Error();let merged=new Map(noteList.map(n=>[n.id,n]));for(const n of copy.notes)if(!merged.has(n.id))merged.set(n.id,n);if(saveNotes([...merged.values()])){renderLibrary();renderSelection()}}catch{alert('请选择本应用导出的笔记 JSON。')}};bar.append(button('导入备份',()=>file.click()),file);root.append(bar);
 for(const n of noteList){let r=el('article','libItem');const titleNode=el('h3','',n.title);titleNode.translate=false;r.append(titleNode,el('p','noteText',n.body));if(n.part&&n.model===mode&&byId.has(n.part))r.append(button('定位到标本',()=>{$('libraryDlg').close();select(n.part,true)}));root.append(r)}
}
const supplements=new Map();
let refreshStudyFrame=0;
function supplement(url,install){
 if(!supplements.has(url)){
  const task=referenceData(url).then(value=>{
   install(value);
   if(selection&&!refreshStudyFrame)refreshStudyFrame=requestAnimationFrame(()=>{refreshStudyFrame=0;if(selection)renderSelection()});
  }).catch(error=>{supplements.delete(url);throw error});
  supplements.set(url,task);
 }
 return supplements.get(url);
}
function loadTopics(){
 return supplement('knowledge.json',value=>{
  topics=value.topics;
  if($('libraryDlg').open&&libraryMode==='cards')renderLibrary();
 });
}
function loadSelectionReferences(){
 if($('showInfo').checked){
  loadTopics().catch(()=>{});
  supplement('library/structure-refs.json',value=>{structureRefs=value.byName}).catch(()=>{});
 }
 if(mode==='male')supplement('detail/coincident-surfaces.json',value=>{
  for(const record of value['atlas.json']||[])for(const id of record.ids)coincidentNotes.set(id,record);
 }).catch(()=>{});
 if(mode!=='scan')supplement('volume/scan.json',value=>{
  for(const label of value.labels){ctNames.set(standardized(label.name),label);ctNames.set(label.nameZh,label)}
 }).catch(()=>{});
}
referenceData('library/contents.json').then(value=>{book=value;if($('libraryDlg').open&&libraryMode==='book')renderLibrary()}).catch(()=>toast('教材目录暂时无法载入'));
const guideBridge=mountStudyBridge(()=>({
 atlas,region:guideRegion,side:guideSide,mode,scope:viewScope,visible,byId,selected:selection,
 layerName:layersOf,concealed:nameHidden||!$('showInfo').checked||!$('labTask').hidden||!!studio?.inJointStudy()
}), (id,focus)=>{
 if(id&&!visible.has(id)){const label=labTitle;setVisible([...visible,id]);labTitle=label;renderTitle()}
 select(id);if(focus&&id)viewer?.focus(id,{padding:1.55});
 if(id&&$('autoReveal').checked&&['nervous','arterial','venous'].includes(byId.get(id)?.system))viewer?.setStudyReveal(id);
});
studio=mountStudio({
 state:()=>({atlas,mode,viewer,loading,visible,viewScope,preset:selectedPreset,selection,byId,label:labTitle,dimmed,book,file:specimens[mode][0]}),
 data,toast,load:loadSpecimen,select,visible:setVisible,preset:usePreset,renderSelected:renderSelection,palette,savedPalette,matchCT,structureIds,cutPart,
 setLabel:label=>{labTitle=label||'';renderTitle()},
 setViewScope,
 setGuideLocation(id,side){guideRegion=id||'overview';guideSide=side;guideBridge.publish(true)},
 dim:(id,value)=>{if(byId.has(id)){dimmed.add(id);automaticOpacity.set(id,value);applyOpacity(id)}},
 resetOpacity:()=>{automaticOpacity.clear();for(const id of dimmed)applyOpacity(id);dimmed.clear()}
});
$('specimen').onchange=async()=>{const key=$('specimen').value;studio.onSpecimenChoice();if(key==='scan')await studio.openScan('kidney',false);else await loadSpecimen(key)};
$('colors').addEventListener('change',()=>{try{localStorage.setItem(colorKey,$('colors').value)}catch{}});
setupOffline();
$('offlineOpen').hidden=$('saveOffline').hidden;
$('offlineOpen').onclick=()=>$('offlineDlg').showModal();
const initial=new URLSearchParams(location.search);
const session=studySession('atlas',()=>{
 if(!viewer||loading||!$('loadStatus').hidden||studio.inJointStudy()||!$('labTask').hidden)return;
 const shot=studio.capture();
 if(!shot)return;
 const inspector=document.querySelector('#desk .inspector');
 return {label:labTitle||$('stageTitle').textContent,state:{
   ...shot,manual:[...modelSet(fadedByModel)],blind:nameHidden,knowledge:$('showInfo').checked,
   pane:$('desk').classList.contains('detailMode')?'part':'navigate',
   inspector:inspector.scrollTop,guide:$('guideMobileSlot').scrollTop,
   guideOpen:$('guideMobileSlot').classList.contains('expanded'),guided:$('viewport').dataset.guidedStructure,
   tree:$('tree').scrollTop,expanded:[...expanded],tissue:$('searchTissue').value,scopeOnly:$('limitToRegion').checked
 }};
});
$('autoReveal').checked=readLocal('atlas:auto-reveal',true)!==false;
$('autoReveal').onchange=()=>{
 writeLocal('atlas:auto-reveal',$('autoReveal').checked);
 if(!$('autoReveal').checked)viewer?.setStudyReveal(null);
};
if(typeof navigator.vibrate==='function'){
 const haptics=$('haptics');haptics.parentElement.hidden=false;
 try{haptics.checked=localStorage.getItem('atlas-haptics')==='on';}catch{}
 haptics.onchange=()=>{
   try{localStorage.setItem('atlas-haptics',haptics.checked?'on':'off');}
   catch{haptics.checked=false;toast('浏览器已禁用本机存储');}
 };
}
async function begin(){
 const shot=session.saved;
 const resume=shot&&Object.hasOwn(specimens,shot.mode)&&Array.isArray(shot.ids)&&Array.isArray(shot.viewScope)&&Array.isArray(shot.manual)&&
   Array.isArray(shot.focus)&&Array.isArray(shot.opacity)&&shot.camera&&shot.cut&&shot.material&&['left','right'].includes(shot.side);
 if(resume){
   $('showInfo').checked=shot.knowledge!==false;
   nameHidden=!!shot.blind;document.body.classList.toggle('quizBlind',nameHidden);
   const item=locations.find(r=>r.id===shot.region&&r.mode===shot.mode);
   if(await loadSpecimen(shot.mode,item?{item,side:shot.side}:undefined)){
     const compatible=shot.ids.every(id=>byId.has(id))&&shot.viewScope.every(id=>byId.has(id));
     if(compatible){
       expanded=new Set((shot.expanded||[]).filter(k=>groups.has(k)));
       if(groups.has(shot.tissue))$('searchTissue').value=shot.tissue;
       $('limitToRegion').checked=!!shot.scopeOnly;
       await studio.restore(shot);
       setFaded(shot.manual.filter(id=>byId.has(id)),true);
       if(shot.guided&&selection===shot.guided&&!nameHidden&&$('autoReveal').checked&&$('showInfo').checked)viewer.setStudyReveal(selection);
       requestAnimationFrame(()=>{
         if(shot.guideOpen&&!$('guideExpand').hidden&&!$('guideMobileSlot').classList.contains('expanded'))$('guideExpand').click();
         restoreScroll(document.querySelector('#desk .inspector'),shot.inspector);
         restoreScroll($('guideMobileSlot'),shot.guide);restoreScroll($('tree'),shot.tree);
       });
     }
   }
 }else await studio.start(initial.get('scene')||(initial.has('cut')?'male':'home'),initial.get('cut'),initial.get('palette'));
 session.start();
}
begin();
