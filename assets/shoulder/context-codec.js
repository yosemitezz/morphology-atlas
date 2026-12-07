// The wire buffer separates high/low byte planes of per-axis differences.
// Turn it into the same absolute u16/i8/u16 arrays as the core shoulder pack.
export function decodeContextBuffer(buffer, manifest) {
  const view = ArrayBuffer.isView(buffer)
    ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
    : new Uint8Array(buffer);
  if (!manifest.encoding) {
    return view.byteOffset === 0 && view.byteLength === view.buffer.byteLength
      ? view.buffer : view.slice().buffer;
  }
  if (manifest.encoding !== 'axis-delta-v1' || view.byteLength !== manifest.decodedBytes) {
    throw new Error('上肢模型数据格式或长度不符');
  }
  const dest = new ArrayBuffer(view.byteLength);
  function unpack(offset, count, axes, bytes) {
    if (!Number.isInteger(offset) || !Number.isInteger(count) || offset < 0 || count < 0
        || offset + count * axes * bytes > view.length) {
      throw new Error('上肢结构超出几何缓冲区');
    }
    const output = bytes === 2 ? new Uint16Array(dest, offset, count * axes)
      : new Uint8Array(dest, offset, count * axes);
    for (let axis = 0; axis < axes; axis++) {
      const low = offset + axis * count, high = low + axes * count;
      let previous = 0;
      for (let i = 0; i < count; i++) {
        const encoded = bytes === 2 ? view[low+i] | (view[high+i] << 8) : view[low+i];
        const delta = (encoded >>> 1) ^ -(encoded & 1);
        previous = (previous + delta) & (bytes === 2 ? 65535 : 255);
        output[i*axes+axis] = previous;
      }
    }
  }
  for (const part of manifest.parts) {
    unpack(part.positions,part.vertexCount,3,2);
    unpack(part.normals,part.vertexCount,3,1);
    unpack(part.indices,part.indexCount,1,2);
  }
  return dest;
}
