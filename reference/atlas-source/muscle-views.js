let muscleBooks;

// The primary mesh and each regional pack use the same specimen coordinates, part
// IDs, normals, and triangles. Only byte offsets and download boundaries differ.
export async function addRegionalMuscles(atlas, mode, data, initialLocation) {
  if (mode !== 'neuro' && mode !== 'male') return;
  muscleBooks ??= data('assets/regional-muscles/index.json').catch(error => {
    muscleBooks = null;
    throw error;
  });
  const book = (await muscleBooks)[mode];
  const ids = new Map(atlas.parts.map(part => [part.id, part]));
  // Wherever regions overlap, the region opened first owns those parts. Its
  // contralateral pack remains ready for a side switch without fetching it now.
  const region = initialLocation?.item?.id;
  const entries = Object.entries(book.entryChunks || {});
  let chunks = book.chunks;
  if (book.entryChunks?.[region]) {
    const others = entries.filter(([key]) => key !== region).flatMap(([, sides]) => Object.values(sides));
    chunks = [...chunks, ...others, ...Object.values(book.entryChunks[region])];
  } else if (book.skeletonChunks) {
    chunks = [...chunks, ...book.skeletonChunks];
  }
  for (const packed of chunks) {
    const chunk = atlas.chunks.length;
    atlas.chunks.push({url:packed.url, sha256:packed.sha256, decodedBytes:packed.decodedBytes});
    for (const [id, positions, normals, indices] of packed.parts) {
      const part = ids.get(id);
      if (!part) throw new Error('局部肌肉与当前标本不匹配');
      Object.assign(part, {chunk, positions, normals, indices});
    }
  }
  atlas.regionalMuscles = book.regions;
  atlas.overviewMuscles = book.overview;
}

export function musclesAt(atlas, region, side, paired) {
  const groups = atlas.regionalMuscles?.[region];
  if (!groups) return [];
  return paired ? [...(groups[side === 'left' ? 'l' : 'r'] || []), ...(groups.m || [])]
    : Object.values(groups).flat();
}

export function isMuscle(part) {
  return part?.system === 'muscular' &&
    !/fascia(?!l part)|burs|sheath|aponeurosis|ligament|retinaculum|septum|tract|tendinous|trochlea|\btendon\b/i.test(part.name);
}
