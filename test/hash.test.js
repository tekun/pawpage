import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ahashFromRGBA, hamming, findNearDuplicates, isAHash } from '../js/ahash.js';

function image(w, h, f) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = f(x, y); const i = (y * w + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  return d;
}

test('left-dark/right-bright image gives the expected bits', () => {
  const h = ahashFromRGBA(image(32, 32, (x) => (x < 16 ? 0 : 255)), 32, 32);
  assert.equal(h, '0f0f0f0f0f0f0f0f');
  assert.ok(isAHash(h));
});

test('uniform image hashes to zero', () => {
  assert.equal(ahashFromRGBA(image(16, 16, () => 128), 16, 16), '0000000000000000');
});

test('resized and slightly brighter copy stays near; different image is far', () => {
  const f = (s) => (x, y) => Math.round(127 + 120 * Math.sin((x / s) * 3.1) * Math.cos((y / s) * 2.3));
  const a = ahashFromRGBA(image(64, 64, f(64)), 64, 64);
  const b = ahashFromRGBA(image(40, 40, (x, y) => Math.min(255, f(40)(x, y) + 10)), 40, 40);
  const c = ahashFromRGBA(image(64, 64, (x, y) => ((x * 7 + y * 13) % 64) * 4), 64, 64);
  assert.ok(hamming(a, b) <= 5, `near ${hamming(a, b)}`);
  assert.ok(hamming(a, c) > 10, `far ${hamming(a, c)}`);
  const m = findNearDuplicates(a, [{ id: 'x1', hash: b }, { id: 'x2', hash: c }, { id: 'bad', hash: 'zz' }]);
  assert.deepEqual(m.map((e) => e.id), ['x1']);
});

test('hamming counts bits and rejects bad input', () => {
  assert.equal(hamming('0000000000000000', 'ffffffffffffffff'), 64);
  assert.equal(hamming('0000000000000000', '0000000000000003'), 2);
  assert.throws(() => hamming('abc', '0000000000000000'));
  assert.throws(() => ahashFromRGBA(new Uint8ClampedArray(4), 2, 2));
});
