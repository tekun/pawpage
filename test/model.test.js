import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createModel, buildFeatures, compileFlags, textFlagValues, countWords } from '../js/model.js';

const modelJson = JSON.parse(readFileSync(new URL('../model.json', import.meta.url)));
const fx = JSON.parse(readFileSync(new URL('./fixtures.json', import.meta.url)));
const model = createModel(modelJson);

test('feature names match model.json', () => {
  assert.deepEqual(fx.features, modelJson.features);
  assert.equal(modelJson.features.length, 23 + modelJson.text_flags.length);
  assert.deepEqual(modelJson.features.slice(23), modelJson.text_flags.map(([n]) => n));
});

test('story keyword flags: lowercase substring match in EN and BM', () => {
  const c = compileFlags(modelJson.text_flags);
  const names = modelJson.text_flags.map(([n]) => n);
  const on = (text) => names.filter((n, i) => textFlagValues(text, c)[i]);
  assert.deepEqual(on(''), []);
  assert.deepEqual(on(null), []);
  assert.ok(on('Sudah DIVAKSIN dan dimandulkan').includes('kw_vacc'));
  assert.ok(on('Sudah DIVAKSIN dan dimandulkan').includes('kw_steril'));
  assert.ok(on('Very friendly and uses the litter box').includes('kw_toilet'));
  assert.ok(on('很乖').includes('has_cjk'));
});

for (const row of fx.rows) {
  test(`${row.row}: JS features and probability equal Python`, () => {
    const x = buildFeatures(row.form, modelJson.breed_freq, compileFlags(modelJson.text_flags));
    assert.deepEqual(x, row.features);
    assert.ok(Math.abs(model.score(row.form) - row.prob) < 1e-12, `${model.score(row.form)} vs ${row.prob}`);
  });
}

test('word count follows Python str.split()', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords(null), 0);
  assert.equal(countWords('  a  b\tc\n'), 3);
  assert.equal(countWords(['a', 'b', 'c', 'd'].join(String.fromCharCode(0x3000)).replace('c', String.fromCharCode(0x1f) + 'c')), 4); // Python treats these as whitespace
  assert.equal(countWords('a' + String.fromCharCode(0xfeff) + 'b'), 1); // ...but not BOM
});

test('missing values follow defaultLeft', () => {
  const tree = { trees: [[0, 0.5, true, -1, 1], [0, 0.5, false, -1, 1]], breed_freq: {}, features: ['a'] };
  const m = createModel(tree);
  assert.equal(m.probFromVector([NaN]), 0.5); // left(-1) + right(1) = 0
  assert.equal(m.probFromVector([0.5]), 1 / (1 + Math.exp(2))); // <= threshold goes left
});

test('suggestions only touch presentation factors and lower the estimate', () => {
  const form = { ...fx.rows[0].form, photoCount: 1, description: 'short', name: null, vaccinated: 'unsure' };
  const s = model.suggestions(form);
  assert.ok(s.length >= 1 && s.length <= 3);
  for (const x of s) {
    assert.ok(['photos', 'description', 'status', 'name'].includes(x.id));
    assert.ok(x.delta < 0);
    assert.equal(x.to, model.score({ ...form, ...x.patch }));
    for (const k of Object.keys(x.patch)) assert.ok(['photoCount', 'description', 'vaccinated', 'dewormed', 'sterilised', 'name'].includes(k));
  }
});
