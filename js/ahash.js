// Average hash (aHash, 8x8 = 64 bits) for near-duplicate photo warnings.
// Pure functions work in Node (tests) and the browser; imageToAHash() needs a canvas.

/** RGBA pixel array (w x h) -> 16 hex chars. Box-averages to 8x8 grey, bit = pixel > mean. */
export function ahashFromRGBA(data, width, height) {
  if (!width || !height || data.length < width * height * 4) throw new Error('bad image data');
  const sums = new Float64Array(64), counts = new Float64Array(64);
  for (let y = 0; y < height; y++) {
    const cy = Math.min(7, Math.floor((y * 8) / height));
    for (let x = 0; x < width; x++) {
      const cx = Math.min(7, Math.floor((x * 8) / width));
      const i = (y * width + x) * 4;
      sums[cy * 8 + cx] += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      counts[cy * 8 + cx] += 1;
    }
  }
  const grey = Array.from(sums, (s, i) => (counts[i] ? s / counts[i] : 0));
  const mean = grey.reduce((a, b) => a + b, 0) / 64;
  let hex = '';
  for (let n = 0; n < 16; n++) {
    let nib = 0;
    for (let b = 0; b < 4; b++) nib = (nib << 1) | (grey[n * 4 + b] > mean ? 1 : 0);
    hex += nib.toString(16);
  }
  return hex;
}

export const isAHash = (h) => typeof h === 'string' && /^[0-9a-f]{16}$/.test(h);

export function hamming(a, b) {
  if (!isAHash(a) || !isAHash(b)) throw new Error('not an aHash');
  let d = 0;
  for (let i = 0; i < 16; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) { d += x & 1; x >>= 1; }
  }
  return d;
}

/** entries: [{ id, hash }]. Returns matches within maxDistance bits (default 5 of 64). */
export function findNearDuplicates(hash, entries, maxDistance = 5) {
  const out = [];
  for (const e of entries) {
    if (!isAHash(e.hash)) continue;
    const distance = hamming(hash, e.hash);
    if (distance <= maxDistance) out.push({ id: e.id, distance });
  }
  return out.sort((a, b) => a.distance - b.distance);
}

/** Browser only: HTMLImageElement/ImageBitmap/canvas -> aHash. */
export function imageToAHash(img) {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 32, 32);
  return ahashFromRGBA(ctx.getImageData(0, 0, 32, 32).data, 32, 32);
}
