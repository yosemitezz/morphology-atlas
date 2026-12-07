const groupNames = new Map(Object.entries({
  'scapula':'scapula','humerus':'humerus','clavicle':'clavicle',
  'glenoid labrum':'labrum','articular capsule of glenohumeral joint':'capsule',
  'supraspinatus muscle':'supraspinatus','infraspinatus muscle':'infraspinatus',
  'subscapularis muscle':'subscapularis','teres minor muscle':'teresMinor','teres major muscle':'teresMajor'
}));
const groupOf = part => {
  if (part.group) return part.group;
  const term=part.name.toLowerCase().replace(/\b(left|right)\s+/g,'');
  if (/\bdeltoid muscle$/.test(term)) return 'deltoid';
  return groupNames.get(term)||part.id;
};
const brief = (part,visible) => ({id:part.id,group:groupOf(part),name:part.name,
  nameZh:part.nameZh||part.name,system:part.system,visible:visible.has(part.id)});
const emit = (event,detail) => window.dispatchEvent(new CustomEvent(event,{detail}));

// Atlas and learning panels use the specimen's IDs, even for a split muscle.
export function mountStudyBridge(read, choose) {
  let request=0,needsRegion=false;
  function publish(region=false) {
    needsRegion ||= region;
    if(request)return;
    request=requestAnimationFrame(()=>{
      request=0;
      const sendRegion=needsRegion;needsRegion=false;
      const s=read();if(!s.atlas)return;
      const common={region:s.region,side:s.side,mode:s.mode,concealed:s.concealed};
      if(sendRegion){
        const structures=[],layerMap=new Map();
        for(const id of s.scope){
          const p=s.byId.get(id);if(!p)continue;
          const entry=brief(p,s.visible);structures.push(entry);
          if(!layerMap.has(p.system))layerMap.set(p.system,{id:p.system,name:s.layerName(p.system),ids:[],count:0,visibleCount:0});
          const layer=layerMap.get(p.system);layer.ids.push(id);layer.count++;
          if(entry.visible)layer.visibleCount++;
        }
        emit('atlas:region-change',{...common,structures,layers:[...layerMap.values()]});
      }
      const current=s.byId.get(s.selected);
      emit('atlas:selection-change',{...common,structure:current?brief(current,s.visible):null});
    });
  }
  window.addEventListener('atlas:guide-ready',()=>publish(true));
  window.addEventListener('atlas:select-structure',event=>{
    const q=event.detail||{},s=read();if(!s.atlas||s.concealed)return;
    if(!q.id&&!q.group){choose(null);return}
    if(q.side&&s.side!=='both'&&q.side!==s.side)return;
    let id=q.id;
    if(!id){
      const matches=[...s.scope].map(k=>s.byId.get(k)).filter(p=>p&&groupOf(p)===q.group);
      id=(matches.find(p=>p.id===s.selected)||matches.find(p=>s.visible.has(p.id))||matches[0])?.id;
    }
    if(id&&s.scope.has(id))choose(id,!!q.focus);
  });
  return {publish};
}
