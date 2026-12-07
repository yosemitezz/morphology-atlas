let catalog;

export async function addNeurovascularParts(atlas, mode, fetchJSON) {
  if (mode !== 'neuro') return;
  catalog ??= fetchJSON('assets/regional-neurovascular/index.json').catch(error => {
    catalog = null;
    throw error;
  });
  const book = await catalog;
  const first = atlas.chunks.length;
  atlas.chunks.push(...book.chunks);
  for (const part of atlas.parts) {
    const row = book.nerveGroups[part.id];
    if (row) Object.assign(part, {group:row[0],nameZh:row[1],studyColor:'#d5a140'});
  }
  const known = new Set(atlas.parts.map(p => p.id));
  for (const item of book.records) {
    if (known.has(item.id)) throw Error('血管标识符与标本重复');
    atlas.parts.push({...item,chunk:first+item.chunk,conceptId:item.id,quantized:true,
      studyColor:item.system === 'arterial' ? '#bd404e' : '#457cac'});
  }
  atlas.neurovascularRegions = book.regions;
}

export function neurovascularAt(atlas,region,side) {
  return atlas.neurovascularRegions?.[region]?.[side] || [];
}
