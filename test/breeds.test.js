import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { breedOptions, MIXED_BREED } from '../js/breeds.js';

const { breed_freq: bf } = JSON.parse(readFileSync(new URL('../model.json', import.meta.url)));

for (const [species, lo, hi] of [['dog', 1, 241], ['cat', 242, 306]]) {
  test(`${species}: mixed first, 10 most common ${species} breeds by frequency, other last`, () => {
    const o = breedOptions(bf, species);
    assert.equal(o.length, 12);
    assert.equal(o[0].id, MIXED_BREED);
    assert.equal(o.at(-1).id, null);
    const mid = o.slice(1, -1);
    for (const b of mid) assert.ok(b.id >= lo && b.id <= hi, `${b.id} outside ${species} range`);
    const f = mid.map((b) => bf[b.id]);
    assert.deepEqual(f, [...f].sort((a, b) => b - a));
    const best = Object.entries(bf).filter(([id]) => +id >= lo && +id <= hi).sort((a, b) => b[1] - a[1])[0][0];
    assert.equal(mid[0].id, +best);
  });
}
