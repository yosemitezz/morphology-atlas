import { attachSources, guideFact, guideGroups, guideRegion } from './atlas-region-guide.js';

const $=id=>document.getElementById(id);
const categoryNames={bones:'骨骼',joints:'关节与软骨',muscles:'肌肉',nerves:'神经',arteries:'动脉',veins:'静脉'};
const categoryOf=p=>/^(?:labrum$|costalCartilage|disc[A-Z])/.test(p.group)?'joints':p.layer;
const directoryOrder=['humerus','scapula','clavicle','radius','ulna','labrum','deltoid','supraspinatus','infraspinatus','teresMinor','subscapularis','bicepsLong','bicepsShort','brachialPlexusRoots','rootC5','rootC6','rootC7','rootC8','rootT1','axillaryNerve','musculocutaneousNerve','radialNerve','medianNerve','ulnarNerve','axillaryArtery','brachialArtery','radialArtery','ulnarArtery','axillaryVein','cephalicVein','basilicVein'];
const priorities=new Map(directoryOrder.map((key,i)=>[key,i]));
const byName=new Intl.Collator('zh-Hans-CN',{numeric:true});
const descriptions={
  rootC5:'C5 脊神经的前支通常与 C6 前支汇成臂丛上干。沿标出的神经向外侧追踪，可以找到两者汇合的位置。',
  rootC6:'C6 脊神经的前支通常与 C5 前支汇成上干。两根在颈部的高度和它们汇合后的走向可以在同一视野内比较。',
  rootC7:'C7 脊神经的前支通常独自延续为中干。找到它后，可上下对照分别由两根汇合而成的上干和下干。',
  rootC8:'C8 脊神经从第七颈椎与第一胸椎之间穿出。其前支通常与 T1 前支汇成臂丛下干。',
  rootT1:'T1 脊神经的前支向臂丛发出分支，通常与 C8 前支汇成下干。沿模型向上与中干、上干对照。',
  axillaryNerve:'出自臂丛后束。腋神经与旋肱后动脉穿过四边孔，绕肱骨外科颈向后外侧走行，发出支配三角肌和小圆肌的分支。',
  musculocutaneousNerve:'由臂丛外侧束发出，穿喙肱肌后行于肱二头肌与肱肌之间。到肘附近续为前臂外侧皮神经。',
  radialNerve:'由臂丛后束发出。在上臂后方沿肱骨的桡神经沟走行，进入前臂后可循浅支与深支继续观察。',
  medianNerve:'由臂丛内侧束和外侧束的分支汇成。向下经过肘窝，进入前臂，在腕部经腕管进入手掌。',
  ulnarNerve:'来自臂丛内侧束。在肘部经过肱骨内上髁的后方，再进入前臂尺侧，向远端分布到手。',
  longThoracicNerve:'通常来自 C5–C7 脊神经前支，沿前锯肌表面下降。前锯肌使肩胛骨前伸，也参与肩胛骨上回旋。',
  suprascapularNerve:'通常由臂丛上干发出，经肩胛切迹进入冈上窝，绕过肩胛冈外侧进入冈下窝，支配冈上肌和冈下肌。',
  dorsalScapularNerve:'多来自 C5 脊神经前支，向后下降至肩胛骨内侧缘附近，支配菱形肌，也可分支至肩胛提肌。',
  thoracodorsalNerve:'来自臂丛后束，沿腋后壁与胸背血管伴行，进入背阔肌。',
  inferiorSubscapularNerve:'来自臂丛后束，向肩胛下肌下部和大圆肌发出肌支。',
  superiorSubscapularNerve:'来自臂丛后束，进入肩胛下肌上部。',
  medialPectoralNerve:'由臂丛内侧束发出，分支进入胸小肌和胸大肌。',
  lateralPectoralNerve:'由臂丛外侧束发出，向前行去支配胸大肌。',
  medialBrachialCutaneous:'来自臂丛内侧束，主要分布于上臂内侧皮肤。',
  medialAntebrachialCutaneous:'来自臂丛内侧束，其皮支向远端分布于前臂内侧。',
  nerveToSubclavius:'通常由臂丛上干发出，向锁骨下肌走行。',
  brachialPlexusRoots:'臂丛通常由 C5–T1 脊神经前支构成。根经斜角肌间隙走向锁骨上区，汇成上、中、下三干。',
  posteriorCord:'臂丛上、中、下干的后股汇合为后束。可从后束继续追踪腋神经和桡神经。',
  superiorTrunk:'上干通常由 C5 与 C6 脊神经前支汇成。肩胛上神经和锁骨下肌神经通常在此发出。',
  middleTrunk:'中干通常是 C7 脊神经前支的延续，随后分成前股和后股。',
  inferiorTrunk:'下干通常由 C8 与 T1 脊神经前支汇成，向外侧分为前股与后股。',
  axillaryArtery:'锁骨下动脉在第一肋外侧缘续为腋动脉，到大圆肌下缘续为肱动脉。可对照它与胸小肌、臂丛和腋静脉的位置。',
  axillaryVein:'腋静脉位于腋窝，近端在第一肋外侧缘续为锁骨下静脉。对照左侧图层按钮，可以单独追踪静脉回流方向。',
  posteriorCircumflexHumeralArtery:'由腋动脉发出，与腋神经伴行，穿过四边孔后绕到肱骨外科颈后方。',
  humerus:'近端肱骨头与肩胛骨关节盂相对。顺骨干向远端，可以在肘部辨认与尺骨、桡骨相接的关节面。',
  scapula:'肩胛冈将后面分为冈上窝与冈下窝。外侧角的关节盂与肱骨头相接，肩峰则与锁骨相接。',
  clavicle:'锁骨外侧端与肩峰形成肩锁关节，内侧端与胸骨柄相接。转动标本可以看清它跨在肩带前上方的位置。',
  deltoid:'三角肌的锁骨部、肩峰部和肩胛冈部共同覆在肩关节外侧，肌束向肱骨三角肌粗隆汇聚。它由腋神经支配。',
  teresMinor:'小圆肌沿肩胛骨外侧缘向肱骨大结节走行，参与上臂外旋。它属于肩袖，由腋神经支配。',
  supraspinatus:'冈上肌起于冈上窝，向外通过肩峰深面，止于肱骨大结节。它属于肩袖，由肩胛上神经支配。',
  infraspinatus:'冈下肌由冈下窝走向肱骨大结节，参与上臂外旋。它属于肩袖，由肩胛上神经支配。',
  subscapularis:'肩胛下肌位于肩胛骨前方，肌腱止于肱骨小结节，参与上臂内旋。它是肩袖的前方组成部分。',
  labrum:'盂唇环绕肩胛骨的关节盂边缘，是加深浅窝的纤维软骨环。'
};
const regionName={whole:'全上肢',fullLimb:'全上肢',axilla:'颈肩与腋窝',arm:'上臂',proximalArm:'上臂',forearm:'前臂',hand:'手',shoulder:'肩带',girdle:'肩带',posterior:'肩后区'};
const textNode=(tag,text,cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
const normalize=s=>String(s||'').toLowerCase().replace(/[\s_·-]+/g,'');

const attachments={
  deltoid:{from:'锁骨外侧三分之一、肩峰、肩胛冈',to:'肱骨三角肌粗隆',action:'中部主要外展上臂。前部参与屈和内旋，后部参与伸和外旋。',nerve:'axillaryNerve',bones:['clavicle','scapula','humerus']},
  supraspinatus:{from:'肩胛骨冈上窝',to:'肱骨大结节上面',action:'参与上臂外展，并协助稳定盂肱关节。',nerve:'suprascapularNerve',bones:['scapula','humerus']},
  infraspinatus:{from:'肩胛骨冈下窝',to:'肱骨大结节中面',action:'使上臂外旋，并协助稳定盂肱关节。',nerve:'suprascapularNerve',bones:['scapula','humerus']},
  teresMinor:{from:'肩胛骨外侧缘后面',to:'肱骨大结节下面',action:'使上臂外旋，协助内收。',nerve:'axillaryNerve',bones:['scapula','humerus']},
  subscapularis:{from:'肩胛骨肩胛下窝',to:'肱骨小结节',action:'使上臂内旋，并协助稳定盂肱关节。',nerve:['superiorSubscapularNerve','inferiorSubscapularNerve'],bones:['scapula','humerus']}
};
export function createMapUI(scene,{isActive,changeURL,setStatus,onPeelChange}) {
  let catalogue=[],byGroup=new Map(),regions=[],region='whole',selected='',revision=0;
  let muscleReady=null;
  let matches=[],cursor=-1,categoryGroups=new Map(),rows=new Map(),activeRow=null,overviewRevision='';
  const layers={muscles:true,bones:true,nerves:true,arteries:true,veins:true};
  function syncRows(){
    if(!$('catalogFold').open)return;
    if(activeRow)activeRow.setAttribute('aria-pressed','false');
    activeRow=rows.get(selected);if(activeRow)activeRow.setAttribute('aria-pressed','true');
    const faded=new Set(scene.transparentMuscles());
    for(const [id,e] of rows){
      if(e.hasAttribute('data-transparent')!==faded.has(id))e.toggleAttribute('data-transparent',faded.has(id));
    }
  }
  function directory(){
    const wrap=$('structureIndex');wrap.replaceChildren();rows.clear();activeRow=null;
    const filter=$('catalogCategory').value;
    for(const [category,items] of categoryGroups){
      if(filter!=='all'&&filter!==category)continue;
      const group=document.createElement('section');group.dataset.category=category;
      const heading=textNode('h3',categoryNames[category]);heading.append(textNode('small',String(items.length)));group.append(heading);
      for(const item of items){
        const button=textNode('button',item.nameZh);button.type='button';button.dataset.group=item.group;
        button.setAttribute('aria-pressed','false');rows.set(item.group,button);group.append(button);
      }
      wrap.append(group);
    }
    wrap.scrollTop=0;syncRows();
  }
  function configureDirectory(){
    categoryGroups=new Map(Object.keys(categoryNames).map(k=>[k,[]]));
    for(const item of catalogue)categoryGroups.get(categoryOf(item))?.push(item);
    const filter=$('catalogCategory');
    for(const [key,items] of categoryGroups){
      items.sort((a,b)=>(priorities.get(a.group)??999)-(priorities.get(b.group)??999)||byName.compare(a.nameZh,b.nameZh));
      if(items.length)filter.add(new Option(categoryNames[key]+' · '+items.length,key));
    }
    $('catalogCount').textContent=catalogue.length+' 项';
    if($('catalogFold').open)directory();
  }
  function setPressed() {
    for(const b of $('layersFold').querySelectorAll('button[data-layer]')) b.setAttribute('aria-pressed',String(layers[b.dataset.layer]));
    $('regionFocus').value=region;
    syncRows();
  }
  function showOverview(){
    const intro=guideRegion(region)||guideRegion('whole');
    const cacheKey=region+':'+catalogue.length;
    if(cacheKey===overviewRevision)return;
    overviewRevision=cacheKey;
    $('mapOverviewTitle').textContent='右'+intro[0];
    $('mapOverviewSummary').textContent=intro[1];
    $('mapOverviewRelation').textContent=intro[2];
    $('mapMobileIntro').firstElementChild.textContent=intro[1];
    $('mapMobileIntro').setAttribute('aria-label','查看右'+intro[0]+'局部介绍');
    const links=$('mapOverviewLinks');links.replaceChildren();
    for(const {caption,rows:parts} of guideGroups(region,catalogue)){
      const row=textNode('div','','map-guide-row'),buttons=textNode('div','','map-guide-buttons');row.append(textNode('h3',caption));
      for(const p of parts){
        const b=textNode('button',p.nameZh);b.type='button';b.dataset.group=p.group;b.dataset.layer=p.layer;
        b.onclick=()=>choose(p.group,false);buttons.append(b);
      }
      row.append(buttons);links.append(row);
    }
    attachSources($('mapOverviewSources'),intro.slice(3));
  }
  function card() {
    const item=byGroup.get(selected),out=$('structureText'),relations=$('relations');
    out.replaceChildren();relations.replaceChildren();$('mapChip').hidden=!item;
    $('structureCard').hidden=!item;$('mapOverview').hidden=Boolean(item);
    showOverview();
    const shoulderRegion=['axilla','girdle','shoulder','posterior'].includes(region);
    const shoulderPart=['scapula','clavicle','humerus','head','glenoid','labrum','axillaryNerve','deltoid','teresMinor','supraspinatus','infraspinatus','subscapularis'].includes(selected);
    $('courseDock').hidden=!(shoulderRegion||shoulderPart);
    $('structureType').textContent=item?(categoryNames[categoryOf(item)]||'结构'):'解剖地图';
    $('structureName').textContent=item?item.nameZh:'右上肢与臂丛';
    $('structureEnglish').textContent=item?item.name.replace(/^Right\s+/i,''):'Brachial plexus and upper limb';
    const action=$('toggleSelectedMuscle');action.hidden=item?.layer!=='muscles';
    const concise=$('mapMobileIntro'),intro=guideRegion(region)||guideRegion('whole');
    if(!item){
      concise.firstElementChild.textContent=intro[1];
      concise.setAttribute('aria-label','查看右'+intro[0]+'局部介绍');
      return;
    }
    $('mapChipName').textContent=item.nameZh;
    if(item.layer==='muscles'){
      const faded=scene.transparentMuscles().includes(item.group);
      action.textContent=faded?'恢复这块肌肉':'透视这块肌肉';action.setAttribute('aria-pressed',String(faded));
    }
    const profile=guideFact(item.group==='deltoid'?{group:'deltoid',name:'Deltoid'}:item);
    if(profile){
      out.append(textNode('p',profile[1]),textNode('p',profile[2]));
    }else if(descriptions[item.group])out.append(textNode('p',descriptions[item.group]));
    concise.firstElementChild.textContent=profile?.[1]||descriptions[item.group]||item.nameZh;
    concise.setAttribute('aria-label','查看结构介绍 · '+item.nameZh);
    const anatomy=attachments[item.group];
    if(anatomy){
      const details=document.createElement('details');details.className='muscle-facts';
      details.append(textNode('summary','起止点、作用与神经支配'));
      const facts=document.createElement('dl');
      for(const [label,value] of [['起点',anatomy.from],['止点',anatomy.to],['作用',anatomy.action]]){
        facts.append(textNode('dt',label),textNode('dd',value));
      }
      for(const [label,groups] of [['支配神经',[anatomy.nerve].flat()],['附着骨',anatomy.bones]]){
        const row=document.createElement('dd');row.className='relation-buttons';
        for(const id of groups){
          const part=byGroup.get(id);if(!part)continue;
          const b=textNode('button',part.nameZh);b.onclick=()=>choose(id,true);row.append(b);
        }
        if(row.children.length)facts.append(textNode('dt',label),row);
      }
      const source=textNode('a','UAMS 医学院 · 上肢肌表 ↗');source.href='https://medicine.uams.edu/neuroscience/education/medical-school-courses/human-structure-module/anatomy-tables/muscle-tables/muscles-of-the-upper-limb/';source.target='_blank';source.rel='noreferrer';
      details.append(facts,source);out.append(details);
    }
    const muscles=(item.relatedGroups||[]).map(k=>byGroup.get(typeof k==='string'?k:k.group)).filter(v=>v?.layer==='muscles');
    if(muscles.length&&item.layer==='nerves'){
      relations.append(textNode('p','标本中可查看的支配肌','relation-label'));
      const wrap=document.createElement('div');wrap.className='relation-buttons';
      for(const m of muscles){const b=textNode('button',m.nameZh);b.onclick=()=>choose(m.group,true);wrap.append(b);}
      relations.append(wrap);
    }
    if(profile){const source=document.createElement('div');attachSources(source,profile.slice(3));out.append(source);}
  }
  function clear(update=true){
    muscleReady=null;selected='';scene.clearSelection();card();setPressed();onPeelChange?.();if(update)changeURL(region,selected);
  }
  function choose(group,focus=false,update=true,surface=false) {
    if(!isActive())return;
    const item=byGroup.get(group);
    if(!item){clear(update);return;}
    if(!layers[item.layer]){layers[item.layer]=true;scene.setLayers(layers);}
    const study=surface&&item.layer==='muscles';
    const peel=study&&selected===group&&muscleReady===group;
    muscleReady=study&&!peel?group:null;
    selected=item.group;scene.selectStructure(selected,{focus,peel});card();setPressed();setStatus('');
    onPeelChange?.();
    if(update)changeURL(region,selected);
  }
  async function applyRegion(next,focusGroup='',update=true) {
    const ticket=++revision;selected='';region=next||'whole';setPressed();
    if(!catalogue.length)setStatus('正在打开右上肢标本…');
    try{
      const data=await scene.setMap(region);
      if(!isActive()||ticket!==revision)return;
      if(!data?.structures?.length)throw new Error('右上肢标本尚未载入');
      if(!catalogue.length){catalogue=data.structures;window.registerAtlasNames?.(catalogue);byGroup=new Map(catalogue.map(p=>[p.group,p]));configureDirectory();}
      regions=data.regions||[];
      if(!regions.some(r=>r.id===region))region=regions[0]?.id||'whole';
      const list=$('regionFocus');list.replaceChildren();
      for(const r of regions)list.add(new Option(regionName[r.id]||r.title||r.id,r.id));
      list.value=region;
      $('mapSearch').disabled=false;scene.setLayers(layers);
      if(focusGroup&&byGroup.has(focusGroup))choose(focusGroup,false,false);else clear(false);
      setStatus(Object.values(layers).some(Boolean)?'':'所有图层已隐藏，可点上方按钮重新显示。');
      if(update)changeURL(region,selected);
    }catch(e){if(ticket===revision&&isActive())setStatus(e.message||'上肢标本载入失败',true);}
  }
  function closeSearch() {
    matches=[];cursor=-1;$('searchResults').replaceChildren();$('searchResults').hidden=true;
    $('mapSearch').setAttribute('aria-expanded','false');$('mapSearch').removeAttribute('aria-activedescendant');
  }
  function highlightResult(){
    const input=$('mapSearch'),rows=[...$('searchResults').children];
    rows.forEach((r,i)=>r.setAttribute('aria-selected',String(cursor===i)));
    if(cursor>=0){input.setAttribute('aria-activedescendant',rows[cursor].id);rows[cursor].scrollIntoView({block:'nearest'});}else input.removeAttribute('aria-activedescendant');
  }
  function accept(item){if(!item)return;$('mapSearch').value='';closeSearch();choose(item.group,true);}
  function search() {
    const input=$('mapSearch'),query=normalize(input.value),list=$('searchResults');
    if(!query){closeSearch();return;}
    matches=catalogue.map(p=>({p,rank:[p.nameZh,p.name.replace(/^Right\s+/i,''),p.group].reduce((n,s)=>{
      const v=normalize(s);return Math.min(n,v===query?0:v.startsWith(query)?1:v.includes(query)?2:3);
    },3)})).filter(x=>x.rank<3).sort((a,b)=>a.rank-b.rank).slice(0,18).map(x=>x.p);
    cursor=-1;list.replaceChildren();list.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
    if(!matches.length){list.append(textNode('p','没有匹配的结构'));return;}
    matches.forEach((p,i)=>{
      const b=textNode('button',p.nameZh),dot=document.createElement('i');b.type='button';b.tabIndex=-1;b.id='structure-result-'+i;b.setAttribute('role','option');b.dataset.layer=p.layer;dot.className='layer-dot';
      b.prepend(dot);b.append(textNode('small',categoryNames[categoryOf(p)]||''));b.onpointerdown=e=>e.preventDefault();b.onclick=()=>accept(p);list.append(b);
    });
  }
  $('mapSearch').addEventListener('compositionend',search);
  $('mapSearch').addEventListener('input',e=>{if(!e.isComposing)search();});$('mapSearch').addEventListener('blur',closeSearch);
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing||$('sourceDialog').open)return;
    if(event.key==='Escape'&&selected&&!document.fullscreenElement&&!event.target.matches('input,textarea,select')){
      event.preventDefault();clear();$('model').focus({preventScroll:true});return;
    }
    if(event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.target.closest('input,textarea,select,dialog,[contenteditable=true]')&&!$('sourceDialog').open){
      event.preventDefault();$('mapSearch').focus();
    }
  });
  $('mapSearch').addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'){e.preventDefault();closeSearch();return;}
    if(!matches.length)return;
    if(e.key==='Enter'){e.preventDefault();accept(matches[Math.max(0,cursor)]);}
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();cursor=cursor<0?(e.key==='ArrowDown'?0:matches.length-1):(cursor+(e.key==='ArrowDown'?1:matches.length-1))%matches.length;highlightResult();}
  });
  for(const b of $('layersFold').querySelectorAll('button[data-layer]')) b.onclick=()=>{
    muscleReady=null;const key=b.dataset.layer;layers[key]=!layers[key];scene.setLayers(layers);
    if(byGroup.get(selected)?.layer===key&&!layers[key])clear();else{setPressed();onPeelChange?.();}
    setStatus(Object.values(layers).some(Boolean)?'':'所有图层已隐藏，可点上方按钮重新显示。');
  };
  $('regionFocus').onchange=e=>applyRegion(e.target.value);
  $('catalogFold').addEventListener('toggle',()=>{
    if(!$('catalogFold').open||!catalogue.length)return;
    if(rows.size)syncRows();else directory();
  });
  $('catalogCategory').onchange=directory;
  $('structureIndex').onclick=e=>{const button=e.target.closest('button[data-group]');if(button)choose(button.dataset.group,true);};
  $('toggleSelectedMuscle').onclick=()=>{
    if(!selected)return;
    muscleReady=null;scene.setMuscleTransparent(selected,!scene.transparentMuscles().includes(selected));
    card();syncRows();onPeelChange?.();
  };
  $('clearChip').onclick=()=>clear();
  $('mapBackOverview').onclick=()=>clear();
  function readCurrent(){(selected?$('structureCard'):$('mapOverview')).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});}
  $('mapChipName').onclick=readCurrent;$('mapMobileIntro').onclick=readCurrent;
  return {open:(r='whole',id='')=>applyRegion(r,id),choose,
    restoreLayers(saved){
      for(const key of Object.keys(layers))if(typeof saved?.[key]==='boolean')layers[key]=saved[key];
      if(byGroup.has(selected))layers[byGroup.get(selected).layer]=true;
      scene.setLayers(layers);setPressed();
      if(!Object.values(layers).some(Boolean))setStatus('所有图层已隐藏，可点上方按钮重新显示。');
    },pick:(id,source)=>choose(id,false,true,source==='surface'),
    refreshTransparency(){muscleReady=null;card();syncRows();},labelFor:id=>byGroup.get(id)?.nameZh||id,
    leave(){++revision;closeSearch();},get position(){return {region,selected}}};
}
