import {locations, closeups, resolveLocation, resolveCloseup} from './navigation.js';
import {musclesAt} from './muscle-views.js';
import {neurovascularAt} from './neurovascular-views.js';
import {mountJointAccess} from './joint-access.js';
import {studies as modelJoints} from './joints/studies.js';

const $=id=>document.getElementById(id);
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
function control(text,action,cls){const b=node('button',cls,text);b.type='button';b.addEventListener('click',action);return b}
const sideName=side=>side==='left'?'左':'右';
const cameras={front:'前面观',back:'后面观',left:'左侧观',right:'右侧观',top:'上面观',bottom:'下面观','iso-front-right':'右前斜位','iso-front-left':'左前斜位','iso-back-right':'右后斜位','iso-back-left':'左后斜位'};
const wristCameras={front:'掌侧观',back:'背侧观',left:'尺侧观',right:'桡侧观',top:'近端观',bottom:'远端观','iso-front-right':'掌桡斜位','iso-front-left':'掌尺斜位','iso-back-right':'背桡斜位','iso-back-left':'背尺斜位'};
const paintColors=[['陶土','#b37563'],['赤褐','#ae6666'],['金赭','#caa15c'],['鼠尾草','#91a883'],['湖蓝','#659b9f'],['靛蓝','#7c8eac'],['藕紫','#a18396']];
cameras['iso-superior']='头侧俯斜观';
const scanSites={abdomen:'腹部全层',kidney:'右肾实质',muscle:'右髂腰肌',bone:'第三腰椎',heart:'心脏'};
function transformVoxel(index,matrix){
 return [0,4,8].map(row=>matrix[row+3]+index.reduce((total,v,c)=>total+v*matrix[row+c],0))
}
const storageKey='morphology-atlas-paint-v2';
const carpalBones=new Set(['Scaphoid','Lunate','Triquetrum','Pisiform','Trapezium','Trapezoid','Capitate','Hamate']);
const dissectionPaths=[
 {id:'abdominal-wall',name:'腹外侧壁',layers:[['External abdominal oblique muscle','腹外斜肌'],['Internal abdominal oblique muscle','腹内斜肌'],['Transversus abdominis muscle','腹横肌']],landmarks:['Ilium','Iliac crest','Hip bone']},
 {id:'intercostal',name:'肋间隙',layers:[['External intercostal muscles','肋间外肌'],['Internal intercostal muscles','肋间内肌'],['Innermost intercostal muscles','肋间最内肌']],landmarks:[]}
];

export function mountStudio(api){
 let pane='navigate',side='right',activeLocation=null,activeMicro=null,microPart=null,focusIds=[],contextOnly=false,scopeIds=null;
 let action=0,detailRevision=0,detailTimer=0,lastDetail='',jointStudy=null,jointOpen=false,workspaceLoading=null,contextIds=null;
 const detailManifests=new Map(),backStack=[];
 let layerPath=null,layerIndex=0,paint={};
 let nativeTarget=null,scanData=null;
 try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))paint=saved}catch{}
 const get=api.state;
 const jointAccess=mountJointAccess({
   state:get,open:(id,chosen)=>openJoints(id,chosen,true),back,
   active:()=>jointOpen&&pane==='joint',inspect:()=>showDesk('joint',true)
 });
 function showDesk(key,openMobile=false){
   if(key==='slice' && get().mode!=='scan')key='navigate';
   jointAccess.refresh();
   if(openMobile&&innerWidth>800&&document.body.classList.contains('stageWide'))$('fullStage').click();
   pane=key;
   const mobileDesk=document.querySelector('.stageMobile [data-panel="desk"]');
   if(mobileDesk){
     const caption={navigate:'部位',slice:'CT 阅片',joint:'关节结构',part:'结构详情'}[key]||'工具';
     mobileDesk.querySelector('span').textContent=caption;mobileDesk.ariaLabel='打开'+caption;
   }
   document.querySelectorAll('[data-pane]').forEach(n=>n.hidden=n.dataset.pane!==key);
   document.querySelectorAll('[data-desk]').forEach(n=>n.setAttribute('aria-selected',n.dataset.desk===key));
   $('desk').classList.toggle('jointMode',key==='joint');
   $('desk').classList.toggle('detailMode',key==='part');
   $('sliceTool').setAttribute('aria-pressed',key==='slice');
   if(openMobile&&matchMedia('(max-width:800px)').matches)openDrawer('desk');
 }
 const backdrop=control('',closeDrawers,'mobileBackdrop');
 backdrop.ariaLabel='关闭面板';backdrop.hidden=true;document.body.append(backdrop);
 let drawerReturn=null;
 function closeDrawers(){
   const opener=drawerReturn;
   drawerReturn=null;
   document.querySelectorAll('aside.open').forEach(e=>e.classList.remove('open'));
   document.body.classList.remove('catalogOpen');
   $('catalogToggle').setAttribute('aria-expanded','false');
   backdrop.hidden=true;
   if(opener?.isConnected)opener.focus({preventScroll:true});
 }
 function focusDrawer(id){
   const drawer=$(id);
   drawerReturn=document.activeElement;
   if(id==='explorer')$('find').focus({preventScroll:true});
   else drawer.querySelector('[data-close]').focus({preventScroll:true});
 }
 document.addEventListener('keydown',e=>{
   if(e.key!=='Tab'||backdrop.hidden||document.querySelector('dialog[open]'))return;
   const drawer=document.querySelector('aside.open')||$('explorer');
   const stops=[...drawer.querySelectorAll('a[href],input,button,select,summary,[tabindex="0"]')].filter(n=>!n.disabled&&n.getClientRects().length);
   if(!stops.length)return;
   const i=stops.indexOf(document.activeElement);
   if(i<0||(e.shiftKey?i===0:i===stops.length-1)){
     e.preventDefault();stops[e.shiftKey?stops.length-1:0].focus();
   }
 });
 $('catalogToggle').onclick=()=>{
   const open=$('catalogToggle').getAttribute('aria-expanded')!=='true';
   closeDrawers();
   if(!open)return;
   if(innerWidth<=800)openDrawer('explorer');else {document.body.classList.add('catalogOpen');focusDrawer('explorer');}
   $('catalogToggle').setAttribute('aria-expanded','true');backdrop.hidden=false;
 };
 function openDrawer(id){closeDrawers();$(id).classList.add('open');if(id==='explorer')$('catalogToggle').setAttribute('aria-expanded','true');backdrop.hidden=false;focusDrawer(id)}
 const searchTrigger=control('',openStructureSearch);
 searchTrigger.id='atlasSearch';searchTrigger.ariaLabel='搜索解剖结构';searchTrigger.title='搜索解剖结构（/）';searchTrigger.setAttribute('aria-controls','explorer');
 const searchIcon=node('i','symbol','search');searchIcon.setAttribute('aria-hidden','true');
 searchTrigger.append(searchIcon,node('span','','搜索结构'),node('kbd','','/'));
 document.querySelector('.headerEnd').prepend(searchTrigger);
 function openStructureSearch(){
   if(innerWidth<=800)openDrawer('explorer');
   else{
     if(document.body.classList.contains('stageWide'))$('fullStage').click();
     if(!document.body.classList.contains('catalogOpen'))$('catalogToggle').click();
     drawerReturn=searchTrigger;
   }
   $('find').focus();$('find').select();
 }
 function visibleHits(){return [...$('tree').querySelectorAll('.searchJointRow button,button.result,button.more')].filter(b=>!b.disabled)}
 $('find').addEventListener('keydown',event=>{
   if(event.isComposing||event.keyCode===229||!$('find').value.trim())return;
   if(event.key!=='ArrowDown'&&event.key!=='Enter')return;
   const hit=visibleHits()[0];if(!hit)return;
   event.preventDefault();if(event.key==='ArrowDown')hit.focus();else hit.click();
 });
 $('tree').addEventListener('keydown',event=>{
   if(!['ArrowUp','ArrowDown'].includes(event.key)||!$('find').value.trim())return;
   const hits=visibleHits(),i=hits.indexOf(event.target);if(i<0)return;
   event.preventDefault();
   if(i===0&&event.key==='ArrowUp')$('find').focus();
   else hits[Math.min(hits.length-1,i+(event.key==='ArrowUp'?-1:1))].focus();
 });
 function addJointResults(root,query){
   const prefix=query.match(/^(左侧?|右侧?|left\b|right\b)\s*/i);
   const term=query.slice(prefix?.[0].length||0).trim();
   if(!term||['关','节','关节','joint'].includes(term))return;
   const matches=modelJoints.filter(j=>j.title.includes(term)||(term.length>=2&&[j.id,j.en.toLowerCase()].some(s=>s.includes(term))));
   const direction=prefix&&(/^(左|left)/i.test(prefix[0])?'Left':'Right');
   for(const joint of matches){
     if(joint.midline&&direction)continue;
     const line=node('div','searchJointRow'), label=node('strong','',joint.title);
     line.append(label);
     for(const pick of joint.midline?['Midline']:direction?[direction]:['Left','Right']){
       const caption=pick==='Midline'?'打开':pick==='Left'?'左侧':'右侧';
       const button=control(caption,()=>openJoints(joint.id,pick==='Midline'?'Right':pick,true));
       button.ariaLabel='打开'+(pick==='Midline'?'':caption)+joint.title;line.append(button)
     }
     root.append(line);
   }
 }
 document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>openDrawer(b.dataset.panel));
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=closeDrawers);
 window.addEventListener('resize',()=>{if(innerWidth>800)closeDrawers();if($('colorMenu').matches(':popover-open'))placeColorMenu()});
 document.querySelectorAll('[data-desk]').forEach(b=>b.onclick=()=>showDesk(b.dataset.desk));

 function capture(){
   const s=get();if(!s.viewer||!s.atlas||s.loading)return null;
   return {mode:s.mode,ids:[...s.visible],viewScope:[...s.viewScope],preset:s.preset,label:s.label,selected:s.selection,camera:s.viewer.getCameraState(),cut:s.viewer.getCut(),material:s.viewer.getSectionMaterial(),nativeTarget,scope:scopeIds&&[...scopeIds],
     focus:[...focusIds],context:contextIds&&[...contextIds],faded:contextOnly,side,region:activeLocation?.id,micro:activeMicro?.id,microPart,layer:layerPath?.id,layerIndex,opacity:[...s.dimmed],color:$('colors').value,contact:$('contactClean').checked};
 }
 function remember(){const state=capture();if(!state)return;backStack.push(state);if(backStack.length>12)backStack.shift();$('backView').disabled=false}
 async function ensureMode(mode,initialLocation){
   while(workspaceLoading)await workspaceLoading;
   const s=get();if(s.mode===mode&&s.viewer&&!s.loading&&$('loadStatus').dataset.failed!=='true')return true;
   const request=api.load(mode,initialLocation);
   workspaceLoading=request;
   try{await request}finally{if(workspaceLoading===request)workspaceLoading=null}
   return get().mode===mode&&!get().loading&&$('loadStatus').dataset.failed!=='true';
 }
 function setContext(ids,mode='fade'){contextIds=ids;get().viewer?.setContext(ids,mode)}
 function clearContext(){contextOnly=false;focusIds=[];scopeIds=null;setContext(null);get().viewer?.setCutScope(null)}
 function clearLayer(){layerPath=null;layerIndex=0;$('layerReader').hidden=true;$('layerPaths').querySelectorAll('button').forEach(b=>b.classList.remove('active'))}
 function resetTools(){clearContext();clearLayer();api.resetOpacity();get().viewer?.clearMeasure();get().viewer?.setCutPick(false);get().viewer?.setCut({enabled:false});}
 function mark(id){
   api.setGuideLocation(id,locations.find(loc=>loc.id===id)?.paired?side:'both');
   const group=Object.keys(regionSets).find(key=>regionSets[key].includes(id));
   regionPage(group);
   if($('region').querySelector('option[value="overview"]'))$('region').value=id?'site:'+id:'overview';
   $('shoulderCourse').hidden=id!=='shoulder'||side!=='right'||$('limbModel').hidden;
 }
 function fullScene(save=true){
   if(!get().viewer)return;
   if(save)remember();action++;leaveJoint();resetTools();activeLocation=activeMicro=microPart=null;mark(null);renderMicro();const s=get();
   api.preset(['neuro','male'].includes(s.mode)?'overview':s.mode==='scan'?'skin':s.preset||(s.mode==='female'?'skin':'bones'),false);
   get().viewer.reset();api.select(null);if(s.mode==='scan')api.setLabel('躯干全貌');nativeTarget='whole';drawTargets();showDesk('navigate');scheduleDetail()
 }
 function scheduleDetail(){
   const rev=++detailRevision;clearTimeout(detailTimer);
   detailTimer=setTimeout(()=>applyDetail(rev),90);
 }
 async function applyDetail(rev){
   const s=get();if(!s.viewer||!s.atlas)return;
   const badge=$('detailBadge');badge.classList.remove('retryDetail');badge.removeAttribute('role');badge.removeAttribute('tabindex');badge.onclick=null;badge.onkeydown=null;
   if(s.mode==='scan'){badge.textContent='CT · 1.5 mm 各向同性';badge.title='TotalSegmentator · s1233';return}
   if(s.mode==='carpal'){$('detailBadge').textContent='原始 CT 网格 · '+s.visible.size+' 件';$('detailBadge').title='右手独立标本';return}
   const quality=$('quality').value;
   let targets;
   if(quality==='base')targets=[];
   else if(quality==='high')targets=[...s.visible];
   else if(activeLocation&&s.atlas.regionalMuscles?.[activeLocation.id])targets=s.visible.size===1?[...s.visible]:[];
   else if(s.visible.size<=360)targets=[...s.visible];
   else targets=focusIds.length?focusIds.filter(id=>s.visible.has(id)):s.selection?[s.selection]:[];
   const contact=$('contactClean').checked&&['male','neuro'].includes(s.mode);
   if(contact){const ids=new Set(targets);for(const id of s.visible)if(s.byId.get(id)?.system==='skeletal')ids.add(id);targets=[...ids]}
   const file=contact?s.file.replace('.json','-contact.json'):s.file;
   const key=file+'|'+targets.join(',');
   if(lastDetail===key)return;
   if(!targets.length){s.viewer.clearDetail();lastDetail=key;$('detailBadge').textContent='标准网格';return}
   try{
     $('detailBadge').textContent='载入原始精细网格…';
     if(!detailManifests.has(file))detailManifests.set(file,api.data('detail/'+file).catch(e=>{detailManifests.delete(file);throw e}));
     const manifest=await detailManifests.get(file);if(rev!==detailRevision||s.viewer!==get().viewer)return;
     const result=await s.viewer.setDetail(manifest,'./detail/',targets);
     if(rev!==detailRevision||result.cancelled||s.viewer!==get().viewer)return;
     lastDetail=key;$('detailBadge').textContent=(contact?'静态修整':'精细网格')+' · '+result.parts.toLocaleString()+' 件';
     $('detailBadge').title=result.triangles.toLocaleString()+' 个三角面';
   }catch(e){if(rev!==detailRevision)return;lastDetail='';badge.textContent='精细网格未载入 · 重试';badge.classList.add('retryDetail');badge.tabIndex=0;badge.setAttribute('role','button');badge.onclick=scheduleDetail;badge.onkeydown=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();scheduleDetail()}};console.error(e)}
 }
 $('quality').onchange=()=>{lastDetail='';scheduleDetail()};
 $('contactClean').onchange=scheduleDetail;
 function showMicroPart(id,save=true){
   if(save)remember();const s=get();if(!s.viewer||!activeMicro)return;
   const all=resolveCloseup(activeMicro,s.atlas,side),row=all.find(x=>x.part.id===id);microPart=row?.part.id||null;
   const ids=all.map(x=>x.part.id);focusIds=row?[id]:ids;scopeIds=focusIds;
   setContext(row?[id]:null,row&&contextOnly?'hide':'fade');
   s.viewer.setCutScope(scopeIds);s.viewer.focusMany(focusIds,{padding:1.5,direction:activeMicro.view});api.select(microPart);
   api.setLabel((activeMicro.id==='seeds'?'':sideName(side))+(row?row.zh:activeMicro.title));
   renderMicro();scheduleDetail();
 }
 async function enterMicro(item,save=true){
   if(save)remember();const seq=++action;leaveJoint();
   if(!await ensureMode('neuro')||seq!==action)return;resetTools();activeLocation=null;activeMicro=item;mark(null);
   if(!api.savedPalette())api.palette('distinct');
   const rows=resolveCloseup(item,get().atlas,side);if(!rows.length){api.toast('本标本未找到这组小骨');return}
   api.visible(rows.map(x=>x.part.id));showMicroPart(null,false);showDesk('navigate');closeDrawers()
 }
 function renderMicro(){
   const box=$('microReader'),s=get();$('microPlates').hidden=!!activeMicro;box.hidden=!activeMicro;
   const shelf=$('smallBoneShelf');if(activeMicro&&shelf)shelf.open=true;
   const strip=$('sceneChips');strip.replaceChildren();strip.hidden=true;
   if(layerPath){strip.hidden=false;layerPath.layers.forEach(([,label],i)=>{const b=control(label,()=>openLayer(layerPath,i));b.setAttribute('aria-pressed',i===layerIndex);strip.append(b)})}
   if(s.mode==='carpal'&&s.atlas){const bones=s.atlas.parts.filter(p=>carpalBones.has(p.mayoBone));strip.hidden=false;
     strip.append(control('腕骨全组',()=>frameCarpals(true)));for(const bone of bones){const b=control(bone.nameZh||bone.name,()=>{remember();api.select(bone.id);focusSelected(bone.id,false);api.setLabel(bone.nameZh||bone.name);renderMicro()});b.setAttribute('aria-pressed',s.selection===bone.id);strip.append(b)}}
   if(!activeMicro||!s.atlas){box.replaceChildren();return}
   box.replaceChildren();const rows=resolveCloseup(activeMicro,s.atlas,side);const head=node('div','boneHead');
   head.append(control('‹ 全部特写',()=>{activeMicro=microPart=null;renderMicro()}),node('h3','',sideName(side)+activeMicro.title));box.append(head);
   const chips=node('div','boneChips');const all=control('整组',()=>showMicroPart(null));all.classList.toggle('active',!microPart);chips.append(all);
   rows.forEach(({part,zh})=>{const b=control(zh,()=>showMicroPart(part.id));b.dataset.bone=part.id;b.classList.toggle('active',part.id===microPart);chips.append(b)});box.append(chips);
   strip.hidden=false;for(const chip of chips.children){const b=control(chip.textContent,()=>chip.click());b.setAttribute('aria-pressed',chip.classList.contains('active'));strip.append(b)}
   const row=rows.find(x=>x.part.id===microPart);
   if(row){const [lo,hi]=row.part.bounds;const sizes=hi.map((v,i)=>((v-lo[i])*1000).toFixed(1));box.append(node('p','boneMeta','模型外接尺寸 · '+sizes.join(' × ')+' mm'));
     const acts=node('div','microActions');acts.append(control(contextOnly?'显示邻骨':'隐藏邻骨',()=>{contextOnly=!contextOnly;showMicroPart(microPart,false)}));box.append(acts)}
   box.append(node('p','hint',activeMicro.note));
   const section=s.book.flatMap(ch=>ch.sections).find(sec=>sec.num===activeMicro.source);
   if(section){const a=node('a','microSource','教材 '+section.num+' · '+section.zh);a.href='library/openstax-ap2e.pdf#page='+section.page;a.target='_blank';a.rel='noreferrer';box.append(a)}
 }
 for(const item of closeups){
   const b=control('',()=>enterMicro(item),'plate'),picture=node('span','plateImage'),img=new Image();
   img.dataset.src='ui/plates/'+item.id+'.webp';img.alt='';picture.append(img);const label=node('span','plateText',item.title);
   label.append(node('i','symbol','arrow_outward'));b.dataset.micro=item.id;b.append(picture,label);$('microPlates').append(b)
 }
 $('microCount').textContent=closeups.length+' 组';
 $('smallBoneShelf').addEventListener('toggle',()=>{
   if(!$('smallBoneShelf').open)return;
   for(const img of $('microPlates').querySelectorAll('img[data-src]')){img.src=img.dataset.src;delete img.dataset.src}
 });
 function renderLayers(){
   const box=$('layerReader');box.replaceChildren();box.hidden=!layerPath;if(!layerPath)return;
   $('layerPaths').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.path===layerPath.id));
   const [,label]=layerPath.layers[layerIndex];box.append(node('p','boneMeta',sideName(side)+layerPath.name+' · 第 '+(layerIndex+1)+' 层 · '+label));
   const row=node('div','microActions'),prev=control('恢复浅层',()=>openLayer(layerPath,layerIndex-1)),next=control('揭开一层',()=>openLayer(layerPath,layerIndex+1));
   prev.disabled=layerIndex===0;next.disabled=layerIndex===layerPath.layers.length-1;row.append(prev,next);box.append(row);
   const a=node('a','microSource','教材 11.4 · 腹壁与胸壁的肌肉');const sec=get().book.flatMap(c=>c.sections).find(s=>s.num==='11.4');
   if(sec){a.href='library/openstax-ap2e.pdf#page='+sec.page;a.target='_blank';a.rel='noreferrer';box.append(a)}
 }
 async function openLayer(path,index=0,save=true){
   if(!path||index<0||index>=path.layers.length)return;if(save)remember();const seq=++action;leaveJoint();
   if(!await ensureMode('neuro')||seq!==action)return;
   const s=get(),prefix=side+' ',lookup=new Map(s.atlas.parts.map(p=>[p.name.toLowerCase(),p]));
   const surface=path.layers.map(([n])=>lookup.get(prefix+n.toLowerCase()));if(surface.some(p=>!p)){api.toast('该标本的层次资料不完整');return}
   const stay=layerPath===path;resetTools();activeMicro=activeLocation=microPart=null;mark(null);layerPath=path;layerIndex=index;
   const adjacent=s.atlas.parts.filter(p=>{const n=p.name.toLowerCase();if(!n.startsWith(prefix))return false;return path.id==='intercostal'?p.system==='skeletal'&&/\brib\b/.test(n):path.landmarks.some(l=>n===prefix+l.toLowerCase())});
   focusIds=surface.map(p=>p.id);scopeIds=focusIds;api.visible([...surface.slice(index),...adjacent].map(p=>p.id));api.select(surface[index].id);s.viewer.setCutScope(scopeIds);
   if(!stay)s.viewer.focusMany(focusIds,{padding:1.55,direction:'iso-front-'+side});api.setLabel(sideName(side)+path.layers[index][1]);showDesk('navigate');renderLayers();renderMicro();closeDrawers();scheduleDetail()
 }
 for(const path of dissectionPaths){const b=control(path.name,()=>openLayer(path));b.dataset.path=path.id;$('layerPaths').append(b)}
 function frameCarpals(save=false){
   const s=get();if(s.mode!=='carpal')return;if(save)remember();resetTools();
   const bones=s.atlas.parts.filter(p=>carpalBones.has(p.mayoBone));focusIds=bones.map(p=>p.id);scopeIds=focusIds;
   api.visible(focusIds);api.select(null);s.viewer.setCutScope(scopeIds);s.viewer.focusMany(focusIds,{padding:1.55,direction:'front'});api.setLabel('右腕 · 八块腕骨');renderMicro();scheduleDetail()
 }
 $('openCarpal').onclick=async()=>{remember();leaveJoint();const seq=++action,already=get().mode==='carpal';if(!await ensureMode('carpal')||seq!==action)return;if(already)frameCarpals();showDesk('navigate');closeDrawers()};
 $('wristMotion').onclick=async()=>{try{const mod=await import('./joint-study.js');await mod.openWristCT()}catch(e){api.toast('腕部运动研究未能打开，可重新进入');console.error(e)}};
 function leaveJoint(){if(jointOpen){jointOpen=false;jointStudy?.close()}}
 function drawTargets(){
   const scan=get().mode==='scan';
   $('scanLocations').hidden=!scan;document.querySelector('.sliceSpecimens').hidden=!scan;
   for(const group of document.querySelectorAll('[data-landmarks]')){
     group.replaceChildren();
     if(!scan)continue;
     for(const [key,label] of Object.entries({...scanSites,whole:'整段扫描'})){
       const b=control(label,()=>openScan(key));b.dataset.landmark=key;
       b.setAttribute('aria-pressed',key===nativeTarget);group.append(b);
     }
   }
 }
 function drawMaterial(){
   const s=get(),state=s.viewer?.getSectionMaterial();if(!state)return;
   const select=$('sectionMaterial');select.options[0].disabled=!state.nativeAvailable;
   select.value=state.mode;select.closest('.materialSettings').hidden=!state.nativeAvailable;
   const ct=s.mode==='scan'&&state.mode==='native';$('ctWindow').hidden=$('ctWindowLabel').hidden=!ct;
   if(ct)$('ctWindow').value=state.window;
 }
 $('ctWindow').onchange=()=>get().viewer?.setCTWindow($('ctWindow').value);
 $('sectionMaterial').onchange=()=>{get().viewer?.setSectionMaterial($('sectionMaterial').value);drawMaterial()};
 function prepareNative(key){
   const s=get();resetTools();activeLocation=activeMicro=microPart=null;mark(null);renderMicro();
   nativeTarget=key;s.viewer.setSectionMaterial('native');closeDrawers();drawTargets();
 }
 function openAtPoint(s,point,span,label){
   s.viewer.focusPoint(point,span,'iso-superior');
   s.viewer.setCut({enabled:true,preset:'axial',flip:false,guide:false,sectionOnly:false});
   s.viewer.cutAtPoint(point);s.viewer.setCutDrag(true);api.setLabel(label);
   regionPage('躯干');
   drawMaterial();drawTargets();scheduleDetail();
 }
 async function openScan(key='kidney',save=true){
   if(save)remember();const seq=++action;leaveJoint();
   if(!scanData)scanData=api.data('volume/scan.json').catch(e=>{scanData=null;throw e});
   let scan;
   try{scan=await scanData}catch(e){api.toast('CT 标本目录未能载入，请重试');return}
   if(seq!==action||!await ensureMode('scan')||seq!==action)return;
   if(key==='whole'){fullScene(false);return}
   const s=get(),landmark=scan.landmarks.find(l=>l.id===key);
   const label=scan.labels.find(l=>landmark?l.id===landmark.labelId:l.key===key);
   if(!label&&key!=='abdomen')key='abdomen';
   let ijk,span,rows,selected,heading;
   if(key==='abdomen'){
     ijk=[(scan.dimensions[0]-1)/2,(scan.dimensions[1]-1)/2,scan.landmarks[0].ijk[2]];
     rows=s.atlas.parts;heading='腹部全层';span=.46
   }else{
     selected=s.atlas.parts.find(p=>p.labelId===label.id);if(!selected)return;
     rows=[selected];ijk=landmark?.ijk||label.focusVoxel;heading=scanSites[key]||label.nameZh;
     const extents=selected.bounds[1].map((v,k)=>v-selected.bounds[0][k]);
     span=Math.max(.085,Math.min(.5,1.55*Math.max(...extents)))
   }
   prepareNative(key);api.setViewScope(rows.map(p=>p.id));api.visible(rows.map(p=>p.id),key==='abdomen'?'skin':null,false);api.select(selected?.id||null);
   const w=label?.category==='bone'?'bone':label?.category==='muscle'?'muscle':label?.category==='lung'?'lung':'soft';
   s.viewer.setCTWindow(w);
   openAtPoint(s,transformVoxel(ijk,s.atlas.registration.voxelToStage),span,heading);showDesk('navigate');
 }
 async function enterLocation(item,save=true){
   if(save)remember();const seq=++action;leaveJoint();
   const current=get(),local=nativeLocation(current,item.id);
   if(local){
     const v=current.viewer,previous=v.getCut(),ids=local.parts.map(p=>p.id);
     resetTools();activeLocation=item;activeMicro=microPart=nativeTarget=null;
     api.setViewScope(ids);api.visible(ids,null,false);api.select(local.focus.id);focusIds=scopeIds=ids;
     v.setCutScope(ids);v.focusMany(ids,{direction:previous.enabled?'iso-superior':item.view,padding:1.42});
     if(previous.enabled){
       v.setCut({enabled:true,preset:previous.preset,yaw:previous.yaw,tilt:previous.tilt,flip:previous.flip,guide:previous.guide});
       const point=local.focus.focusWorld||(local.focus.focusVoxel&&transformVoxel(local.focus.focusVoxel,current.atlas.registration.voxelToStage));
       if(point)v.cutAtPoint(point);else v.cutThrough(local.focus.id);
       v.setCutDrag(previous.dragMode);
     }
     api.setLabel(local.title);mark(item.id);renderMicro();drawTargets();showDesk('navigate');closeDrawers();scheduleDetail();return
   }
   if(!await ensureMode(item.mode,{item,side})||seq!==action)return;resetTools();activeLocation=item;activeMicro=microPart=null;
   const resolved=resolveLocation(item,get().atlas,side);if(!resolved.pieces.length){api.toast('此标本当前没有该部位');return}
   const surrounding=musclesAt(get().atlas,item.id,side,item.paired);
   const vesselsAndNerves=neurovascularAt(get().atlas,item.id,side);
   const ids=[...resolved.pieces.map(p=>p.id),...surrounding,...vesselsAndNerves];
   api.setViewScope(ids);api.visible(ids,null,false);api.select(null);focusIds=resolved.focus.map(p=>p.id);scopeIds=focusIds;
   const view=side==='left'&&item.paired?item.view.replace('right','left'):item.view;
   const shoulderFrame=item.id==='shoulder'?ids.filter(id=>/\b(scapula|clavicle|deltoid|roots of brachial plexus)\b/i.test(get().byId.get(id)?.name||'')):[];
   const framing=shoulderFrame.length?shoulderFrame:focusIds;
   const padding=shoulderFrame.length?1.22:surrounding.length&&item.paired?3.2:item.id==='skull'?1.22:1.48;
   get().viewer.setCutScope(scopeIds);get().viewer.focusMany(framing,{padding,direction:view});api.setLabel((item.paired?sideName(side):'')+item.title);
   mark(item.id);renderMicro();showDesk('navigate');closeDrawers();scheduleDetail()
 }
 function nativeLocation(s,id){
   if(!(s.mode==='scan')||!s.atlas)return null;
   const map={
     heart:['心脏',p=>p.system==='cardiac',/myocardium|^heart$/],
     lungs:['双肺',p=>/(^| )lung( |$)/.test(p.name.toLowerCase()),/left lung|upper lobe left/],
     neck:['下颈椎',p=>/cervical vertebra|vertebrae c[5-7]$/i.test(p.name),/C6/i],
     chest:['胸廓',p=>/\brib\b|\bsternum\b|costal cartilage|thoracic vertebra|vertebrae t\d+/i.test(p.name),/^sternum$/i],
     spine:['下颈至骶部',p=>/vertebra|intervertebral disc|^(sacrum|coccyx)$/i.test(p.name),/L3/i],
     abdomen:['肝胆区',p=>/^(liver|gallbladder)$/i.test(p.name),/^liver$/i],
     pelvis:['骨盆',p=>/hip bone|^hip (left|right)$|^(sacrum|coccyx)$/i.test(p.name),/^sacrum$/i]
   };
   const rule=map[id];if(!rule)return null;
   const pieces=s.atlas.parts.filter(rule[1]);if(!pieces.length)return null;
   return {title:rule[0],parts:pieces,focus:pieces.find(p=>rule[2].test(p.name))||pieces[0]}
 }
 function labelLocationChoices(){
   const s=get();
   for(const b of $('region').querySelectorAll('option[data-location]')){
     const item=locations.find(x=>x.id===b.dataset.location);if(!item)continue;
     const match=nativeLocation(s,item.id);
     b.textContent=match?match.title:item.title;
     const ref=(s.mode==='scan')&&!match;
     b.title=ref?'切换至'+(item.mode==='neuro'?'神经肌骨图谱':'全身参考图谱'):b.textContent;
   }
 }
 const regionSets={'头颈':['skull','neck','brain'],'躯干':['chest','heart','lungs','spine','abdomen','pelvis'],'上肢':['shoulder','elbow','wrist-region'],'下肢':['hip','knee','ankle']};
 function regionPage(name){
   $('sides').hidden=!['上肢','下肢'].includes(name);
   $('trunkScan').hidden=name!=='躯干'||get().mode==='scan';
   $('limbModel').hidden=name!=='上肢';
   $('shoulderCourse').hidden=name!=='上肢'||activeLocation?.id!=='shoulder'||side!=='right';
 }
 regionPage(null);
 function showSide(next){
   side=next;
   $('sides').querySelectorAll('[data-side]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.side===side));
 }
 $('sides').querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{if(b.dataset.side===side)return;remember();showSide(b.dataset.side);if(layerPath){const path=layerPath,index=layerIndex;clearLayer();openLayer(path,index,false)}else if(activeMicro)enterMicro(activeMicro,false);else if(activeLocation?.paired)enterLocation(activeLocation,false)});
 function focusSelected(id=get().selection,save=true){
   if(!id){showDesk('navigate',true);api.toast('选择部位或点选模型，即可聚焦');return}
   if(save)remember();const s=get();focusIds=api.structureIds(id);scopeIds=focusIds;contextOnly=false;setContext(focusIds,'fade');s.viewer.setCutScope(scopeIds);
   s.viewer.focusMany(focusIds,{padding:1.5});if(s.viewer.getCut().enabled)api.cutPart(id);
   nativeTarget=null;drawTargets();scheduleDetail()
 }
 function paintPicker(box,p){
   const colors=node('div','paletteSwatches');
   const saved=paint[get().mode]?.[p.id];for(const [label,color] of paintColors){
     const b=control('',()=>changePaint(p.id,color));b.style.setProperty('--swatch',color);b.title=label;b.ariaLabel='标色为'+label;b.setAttribute('aria-pressed',color===saved);colors.append(b)
   }
   colors.append(control('还原',()=>changePaint(p.id,null)));box.append(node('p','colorLabel','自定义标色'),colors)
 }
 function changePaint(id,color){
   const s=get();if(!s.viewer?.setPartColor(id,color))return;
   paint[s.mode]??={};if(color)paint[s.mode][id]=color;else delete paint[s.mode][id];
   try{localStorage.setItem(storageKey,JSON.stringify(paint))}catch{api.toast('当前标色仅在本次会话中保留')}api.renderSelected()
 }
 function restorePaint(){
   const s=get();for(const [id,col] of Object.entries(paint[s.mode]||{}))if(s.byId.has(id))s.viewer.setPartColor(id,col)
 }
 function applyJoint(scene){
   const s=get();if(!s.viewer||s.mode!=='neuro')return;
   if(scene.appearanceOnly){
     api.resetOpacity();
     for(const id of scene.ghostIds)api.dim(id,.24);
     return;
   }
   resetTools();activeMicro=activeLocation=microPart=null;renderMicro();mark(null);
   api.visible(scene.visibleIds);api.select(scene.selectedId||null);
   for(const id of scene.ghostIds||[])api.dim(id,.24);
   const main=scene.focusIds?.length?scene.focusIds:scene.focusId?[scene.focusId]:scene.visibleIds;
   focusIds=main;scopeIds=main;s.viewer.setCutScope(main);s.viewer.focusMany(main,{direction:scene.view||'iso-front-right',padding:scene.padding||1.55});
   const prefix=scene.title==='寰枢关节'?'':scene.side==='Left'?'左':'右';
   api.setLabel(prefix+scene.label);jointAccess.refresh();scheduleDetail()
 }
 async function openJoints(id='knee',chosenSide='Right',fromModel=false){
   remember();const seq=++action;
   if(fromModel)closeDrawers();
   showDesk('joint',!fromModel);
   try{
     const {mountJointStudy}=await import('./joint-study.js');
     if(seq!==action)return;
     jointStudy??=mountJointStudy($('jointHost'),{ensureAtlas:async()=>{if(!await ensureMode('neuro'))throw Error('神经肌骨标本未能打开');return get().atlas.parts},applyScene:s=>{if(jointOpen&&pane==='joint')applyJoint(s)}});
     jointOpen=true;await jointStudy.open(id,chosenSide);jointAccess.refresh();
   }catch(e){api.toast('关节研究未能打开，可重新进入');console.error(e)}
 }
 async function back(){
   if(!backStack.length)return;
   return restore(backStack.pop());
 }
 async function restore(shot){
   const seq=++action;$('backView').disabled=!backStack.length;leaveJoint();
   if(!await ensureMode(shot.mode)||seq!==action)return;resetTools();api.setViewScope(shot.viewScope||shot.ids);api.visible(shot.ids,shot.preset,false);api.select(shot.selected);
   const s=get();focusIds=shot.focus;scopeIds=shot.scope;contextOnly=shot.faded;showSide(shot.side);
   activeLocation=locations.find(i=>i.id===shot.region)||null;activeMicro=closeups.find(i=>i.id===shot.micro)||null;microPart=shot.microPart;
   layerPath=dissectionPaths.find(p=>p.id===shot.layer)||null;layerIndex=shot.layerIndex||0;renderLayers();
   setContext(shot.context,contextOnly?'hide':'fade');
   for(const id of shot.opacity)api.dim(id,.25);
   $('contactClean').checked=!!shot.contact;$('colors').value=shot.color;s.viewer.setColorMode(shot.color);s.viewer.setCutScope(scopeIds);
   nativeTarget=shot.nativeTarget;s.viewer.setSectionMaterial(shot.material.mode);s.viewer.setCTWindow(shot.material.window);
   s.viewer.setCut(shot.cut);s.viewer.restoreCameraState(shot.camera);api.setLabel(shot.label);showDesk(shot.cut.enabled?'slice':shot.pane==='part'?'part':'navigate');renderMicro();mark(activeLocation?.id);drawTargets();drawMaterial();scheduleDetail()
 }
 $('backView').onclick=back;$('focusTool').onclick=()=>focusSelected();$('resetView').onclick=fullScene;
 const deck=$('cutDeck'),deckPlane=node('select','deckPlane');deckPlane.ariaLabel='画面切面方向';
 for(const [value,title] of [['axial','横断'],['coronal','冠状'],['sagittal','矢状'],['oblique','斜切']])deckPlane.append(new Option(title,value));deck.prepend(deckPlane);
 const fineButton=$('fineCut'),undoCut=$('undoCut'),deckSlider=$('deckPosition');
 const cutUndo=[];
 let fineMode=false,fineCenter=null,pendingCut=null,undoModel=null,sliderHeld=false;
 function quantity(c){return c.distanceMm-c.rangeMm[0]}
 function recordCut(){
   const s=get();if(s.viewer?.getCut().enabled)pendingCut={model:s.mode,cut:s.viewer.getCut()}
 }
 function cutKey(c){return [c.preset,c.distanceMm.toFixed(3),c.tilt,c.yaw,c.flip,c.enabled].join('|')}
 function syncTrack(c){
   const s=get();
   if(undoModel!==s.mode){undoModel=s.mode;cutUndo.length=0;pendingCut=null;fineCenter=null;fineMode=false}
   if(pendingCut&&pendingCut.model===s.mode&&cutKey(pendingCut.cut)!==cutKey(c)){
     cutUndo.push(pendingCut.cut);if(cutUndo.length>30)cutUndo.shift();pendingCut=null
   }
   undoCut.disabled=!cutUndo.length;
   if(!c.enabled||!c.rangeMm)return;
   const size=c.rangeMm[1]-c.rangeMm[0],value=quantity(c);
   if(fineMode&&(fineCenter==null||(!sliderHeld&&Math.abs(value-fineCenter)>10.05)))fineCenter=value;
   const low=fineMode?Math.max(0,fineCenter-10):0,high=fineMode?Math.min(size,fineCenter+10):size;
   deckSlider.min=low;deckSlider.max=high;deckSlider.step=fineMode ? .05 : .25;deckSlider.value=value;
   deckSlider.setAttribute('aria-valuetext',Number(value.toFixed(2))+' 毫米');
   deckSlider.style.setProperty('--progress',(100*(value-low)/Math.max(.001,high-low))+'%');
   fineButton.setAttribute('aria-pressed',fineMode);
   $('deckRange').textContent=fineMode?'精调 · 每步 0.25 mm':'切面位置';
   deckSlider.setAttribute('aria-description',fineMode?'滑杆显示 '+low.toFixed(1)+' 到 '+high.toFixed(1)+' 毫米':'滑杆显示当前剖切范围');
   if(c.dragMode)$('gesture').textContent=fineMode?'精调每步 0.25 mm · ← / → 微移':'拖动推切 · 长按 − / ＋ 连续移动';
 }
 function rewindCut(){
   const s=get(),previous=cutUndo.pop();if(!s.viewer||!previous)return;
   pendingCut=null;fineCenter=null;s.viewer.setCut(previous);syncTrack(s.viewer.getCut())
 }
 undoCut.onclick=rewindCut;
 fineButton.onclick=()=>{const v=get().viewer;if(!v)return;fineMode=!fineMode;fineCenter=null;v.setCutPrecision(fineMode);syncTrack(v.getCut())};
 function nudge(sign,fine=false){get().viewer?.stepCut(sign*((fine||fineMode) ? .25 : Number($('stepSize').value)))}
 const stage=document.querySelector('.stage');
 stage.addEventListener('pointerdown',e=>{
   if(e.target.closest('#viewport')&&get().viewer?.getCut().dragMode)recordCut()
 },true);
 for(const input of [deckSlider,$('offset'),$('yaw'),$('tilt')])input.addEventListener('pointerdown',recordCut,true);
 for(const kind of ['pointerup','pointercancel'])window.addEventListener(kind,()=>{sliderHeld=false;queueMicrotask(()=>{pendingCut=null})});
 deckSlider.addEventListener('pointerdown',()=>{sliderHeld=true});
 function bindStepper(b,sign){
   let timer,interval,active=false;
   const stop=()=>{clearTimeout(timer);clearInterval(interval);if(active)get().viewer?.endCutInteraction();active=false};
   b.addEventListener('pointerdown',e=>{
     if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);recordCut();get().viewer?.beginCutInteraction();
     active=true;nudge(sign,e.shiftKey);
     timer=setTimeout(()=>{interval=setInterval(()=>nudge(sign,e.shiftKey),75)},330)
   });
   for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,stop);
   b.onclick=e=>{if(e.detail===0&&!active){recordCut();nudge(sign,e.shiftKey)}};
 }
 const cutRanges=[$('deckPosition'),$('offset'),$('yaw'),$('tilt')];
 cutRanges.forEach(input=>{input.addEventListener('pointerdown',()=>get().viewer?.beginCutInteraction());for(const type of ['pointerup','pointercancel','change','blur'])input.addEventListener(type,()=>get().viewer?.endCutInteraction())});
 deckPlane.onchange=()=>{recordCut();fineCenter=null;get().viewer?.setCut({enabled:true,preset:deckPlane.value})};
 deckSlider.oninput=()=>{const v=get().viewer;if(!v)return;const c=v.getCut(),size=c.rangeMm[1]-c.rangeMm[0];v.setCut({position:2*Number(deckSlider.value)/size-1})};
 $('sliceDrag').onclick=()=>get().viewer?.setCutDrag(true);$('sliceOrbit').onclick=()=>get().viewer?.setCutDrag(false);
 $('leaveCut').onclick=()=>{get().viewer?.setCut({enabled:false});showDesk('navigate')};
 deck.querySelectorAll('[data-cut-step]').forEach(b=>bindStepper(b,Number(b.dataset.cutStep)));
 function enableHere(openMobile=false){
   const s=get(),v=s.viewer;if(!v||s.loading||s.mode!=='scan')return;showDesk('slice',openMobile);drawMaterial();
   if(!v.getCut().enabled){
     const camera=v.getCameraState();v.setCut({enabled:true});
     if(s.selection)api.cutPart(s.selection);else v.cutAtPoint(camera.target);
     v.restoreCameraState(camera);v.setCutDrag(true)
   }
 }
 $('sliceTool').onclick=()=>enableHere(true);
 for(const b of document.querySelectorAll('[data-open-volume]'))b.onclick=()=>openScan(b.dataset.openVolume);
 bindStepper($('stepMinus'),-1);bindStepper($('stepPlus'),1);
 const toolPanel=$('canvasTools'),toolToggle=$('canvasToolsToggle');
 function collapseTools(){toolPanel.classList.remove('expanded');toolToggle.setAttribute('aria-expanded','false')}
 toolToggle.onclick=()=>{const on=toolPanel.classList.toggle('expanded');toolToggle.setAttribute('aria-expanded',on)};
 toolPanel.addEventListener('click',e=>{if(e.target.closest('button'))collapseTools()});
 document.addEventListener('pointerdown',e=>{if(!toolPanel.contains(e.target)&&!toolToggle.contains(e.target))collapseTools()},true);
 $('readAxial').onclick=()=>{const v=get().viewer;if(!v)return;remember();v.setCut({enabled:true,preset:'axial',flip:true,sectionOnly:true});v.view('section')};
 $('cutPoint').onclick=()=>{const v=get().viewer;if(!v)return;v.setCutPick(!v.getCut().pickArmed);if(v.getCut().pickArmed)closeDrawers()};
 $('cutLocal').onclick=()=>{const s=get();if(!s.viewer)return;
   if(s.viewer.getCut().scope==='local'){scopeIds=null;s.viewer.setCutScope(null);return}
   scopeIds=focusIds.length?focusIds:s.selection?[s.selection]:[...s.visible];
   s.viewer.setCutScope(scopeIds);if(s.selection)api.cutPart(s.selection)
 };
 $('angle').onchange=()=>{const dir=$('angle').value;if(dir){remember();get().viewer?.view(dir)}};
 $('fullStage').onclick=()=>{const on=document.body.classList.toggle('stageWide');$('fullStage').querySelector('i').textContent=on?'fullscreen_exit':'fullscreen';$('fullStage').ariaLabel=on?'收起画布':'展开画布';$('fullStage').title=$('fullStage').ariaLabel;$('fullStage').querySelector('span').textContent=$('fullStage').ariaLabel;closeDrawers()};
 $('shortcuts').onclick=()=>$('keyDialog').showModal();
 $('measureTool').onclick=()=>{const v=get().viewer;if(v)v.setMeasure(v.getMeasure().mode?null:'distance')};
 document.querySelectorAll('[data-measure]').forEach(b=>b.onclick=()=>get().viewer?.setMeasure(b.dataset.measure));
 $('endMeasure').onclick=()=>get().viewer?.clearMeasure();
 function placeColorMenu(){const a=$('colorTool').getBoundingClientRect(),m=$('colorMenu');m.style.left=Math.min(innerWidth-206,Math.max(6,a.left-58))+'px';m.style.top=Math.max(8,a.top-m.offsetHeight-9)+'px'}
 $('colorMenu').addEventListener('toggle',ev=>{if(ev.newState==='open')placeColorMenu()});$('colors').addEventListener('change',()=>$('colorMenu').hidePopover());
 window.addEventListener('keydown',e=>{
   if(e.key==='Escape'){
     if(e.defaultPrevented||e.isComposing||document.querySelector('dialog[open], [popover]:popover-open'))return;
     if($('peelChoices').open){$('peelChoices').open=false;$('peelCount').focus();return}
     if($('toolsMenu').open){$('toolsMenu').open=false;$('toolsMenu').querySelector('summary').focus();return}
     const fromSearch=$('explorer').contains(document.activeElement);
     const panelOpen=document.body.classList.contains('catalogOpen')||document.querySelector('aside.open')||toolPanel.classList.contains('expanded');
     const state=get();
     if(!panelOpen&&!e.target.matches('input, textarea, select, [contenteditable]')&&!state.viewer?.getMeasure().mode&&!$('regionGuide').hidden&&state.selection)api.select(null);
     collapseTools();state.viewer?.setCutPick(false);state.viewer?.clearMeasure();closeDrawers();
     if(fromSearch)searchTrigger.focus();return;
   }
   const ed=e.target.matches('input,textarea,select,[contenteditable]'),dialog=document.querySelector('dialog[open]');
   const canvasKeys=e.target===document.body||e.target.closest('.stage');
   if(canvasKeys&&!ed&&!dialog&&get().viewer?.getCut().enabled){
     if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey&&!e.altKey){e.preventDefault();rewindCut();return}
     if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
       e.preventDefault();if(!e.repeat)recordCut();nudge(e.key==='ArrowRight'?1:-1,e.shiftKey);return
     }
   }
   if(e.target.matches('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey)return;
   if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();back();return}
   if(e.altKey)return;
   if(e.defaultPrevented||e.isComposing)return;
   if(e.key==='/'){e.preventDefault();openStructureSearch()}
   if(e.key.toLowerCase()==='f')focusSelected();
   if(e.key.toLowerCase()==='x'&&get().mode==='scan')enableHere(true);
   if(e.key==='0')fullScene();
 });
 showDesk('navigate');showSide(side);
 return {capture,restore,paintPicker,remember,showDesk,focusSelected,scheduleDetail,openScan,enterLocation,fullScene,
   canPeel:()=>!jointOpen&&!get().viewer?.getCut().enabled,
   inJointStudy:()=>jointOpen,
   setScope(ids){focusIds=[...ids];scopeIds=focusIds;get().viewer?.setCutScope(scopeIds)},
   async start(scene,section,palette){
     const opts=new URLSearchParams(window.location.search);
     if(opts.get('side')?.toLowerCase()==='left')showSide('left');
     const joint=opts.get('joint');
     if(modelJoints.some(study=>study.id===joint)){
       await ensureMode('neuro');
       await openJoints(joint,opts.get('side')?.toLowerCase()==='left'?'Left':'Right',true);
       return;
     }
     const location=locations.find(r=>r.id===scene),small=closeups.find(r=>r.id===scene);
     const home=['home','photo','tissue'].includes(scene);
     if(home){section=null;await ensureMode('neuro')}
     else if(scene==='scan'||scene==='ct')await openScan(opts.get('labelKey')||opts.get('region')||'abdomen',false);
     else if(scene==='renal-section')await openScan('kidney',false);else if(location)await enterLocation(location,false);else if(small)await enterMicro(small,false);else await ensureMode(['carpal','male','female','neuro'].includes(scene)?scene:'male');
     const v=get().viewer;if(!v||!$('loadStatus').hidden)return;
     if(['distinct','natural','system'].includes(palette)){$('colors').value=palette;v.setColorMode(palette)}
     if(get().mode==='scan'&&['axial','sagittal','coronal','oblique'].includes(section)){showDesk('slice');v.setCut({enabled:true,preset:section});v.setCutDrag(true)}
   },
   onMeasure(m){jointAccess.refresh();const bar=$('measureBar');bar.hidden=!m.mode;$('measureTool').setAttribute('aria-pressed',!!m.mode);
     bar.querySelectorAll('[data-measure]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.measure===m.mode));
     const steps=m.mode==='angle'?['点击起点','点击角顶点','点击终点']:['点击起点','点击终点'];
     $('measureValue').textContent=m.mode?(m.value==null?steps[m.points.length]:m.value.toFixed(m.mode==='angle'?1:2)+' '+m.unit):''},
   onCut(c){jointAccess.refresh();drawMaterial();syncTrack(c);deck.hidden=!c.enabled;document.querySelector('.stage').classList.toggle('cutActive',!!c.enabled);deckPlane.value=c.preset;
     $('sliceDrag').setAttribute('aria-pressed',!!c.dragMode);$('sliceOrbit').setAttribute('aria-pressed',!c.dragMode);
     if(c.enabled&&c.rangeMm){const mm=quantity(c);$('deckValue').textContent=mm.toFixed(Math.abs(mm*10-Math.round(mm*10))>.001?2:1)+' mm'}
     $('cutPoint').setAttribute('aria-pressed',!!c.pickArmed);$('cutPoint').lastChild.textContent=c.pickArmed?'等待点选表面':'点击模型落刀';$('cutLocal').setAttribute('aria-pressed',c.scope==='local');const ct=get().mode==='carpal';$('cutLocal').textContent=c.scope==='local'?'范围 · 局部':ct?'范围 · 全手':'范围 · 全身';
     if(c.enabled&&Array.isArray(c.rangeMm)){const mm=(c.distanceMm-c.rangeMm[0]).toFixed(1);$('offsetVal').textContent=mm+' mm';$('offset').setAttribute('aria-valuetext',mm+' 毫米');
       const axis=ct?{axial:'远端向近端',coronal:'手背向手掌',sagittal:'桡侧向尺侧'}:{axial:'足侧向头侧',coronal:'后方向前方',sagittal:'右侧向左侧'};
       $('cutTip').textContent=(axis[c.preset]||'沿斜切面法向')+'，读数从当前范围的起点算起。按住 Shift 滚动可微调。';
     }else $('cutTip').textContent='选择方向开启切片。按住 Shift 滚动可微调位置。'},
   onCamera(c){jointAccess.cameraMoved();const angle=$('angle'),value=cameras[c.view]?c.view:'';if(angle.options[0].text!=='自由视角')angle.options[0].text='自由视角';if(angle.value!==value)angle.value=value},
   onPick(id,peeled=false){if(!id)return;if(jointOpen&&pane==='joint'){jointStudy?.pickFromModel(id);return}if(!peeled&&jointAccess.pick(id))return;focusIds=api.structureIds(id);if(activeMicro){microPart=id;renderMicro()}else if(!layerPath&&pane!=='slice')showDesk('part');scheduleDetail()},
   onSpecimenChoice(){remember();action++;leaveJoint();showDesk('navigate');closeDrawers()},
   addJointResults,
   onSearch(id){if(id){focusSelected(id,false);showDesk('part');closeDrawers()}},
   onModel(){nativeTarget=null;activeLocation=activeMicro=microPart=null;focusIds=[];scopeIds=null;contextOnly=false;contextIds=null;lastDetail='';clearLayer();mark(null);renderMicro();restorePaint();drawTargets();drawMaterial();labelLocationChoices();
     const mode=get().mode,ct=mode==='carpal';
     document.body.classList.toggle('ct-workspace',mode==='scan');
     for(const opt of $('angle').options)if(opt.value)opt.textContent=(ct?wristCameras:cameras)[opt.value];
     $('readAxial').title=ct?'从指端朝前臂观察':'从足侧朝头侧看，人体右侧在图像左侧';
     const axes=ct?['近远','掌背','桡尺','自由角度']:['上下','前后','左右','自由角度'];document.querySelectorAll('[data-plane] span').forEach((span,i)=>span.textContent=axes[i]);
     $('contactClean').checked=false;$('contactOption').hidden=!['male','neuro'].includes(mode);$('quality').disabled=ct||(mode==='scan');$('quality').closest('.qualityBar').hidden=(mode==='scan');$('resetView').querySelector('span').textContent=ct?'全手':mode==='scan'?'全段':'全身';$('resetView').title=ct?'查看完整右手（0）':mode==='scan'?'查看整段扫描（0）':'全身复位（0）';if(ct)frameCarpals();scheduleDetail()},
   onPreset(){activeLocation=activeMicro=microPart=null;mark(null);clearLayer();renderMicro();clearContext();get().viewer?.clearMeasure();api.resetOpacity();scheduleDetail()},
   onHide(){jointAccess.refresh();scheduleDetail()},resetTools};
}
