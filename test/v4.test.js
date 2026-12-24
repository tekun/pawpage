// v4: public order without the score, honest tips, rescuer-size correction, list for sponsor funds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel } from '../js/model.js';
import { publicOrder } from '../js/order.js';
import { sizeCorrected, SIZES } from '../js/sizecalib.js';
import { DEMO_PETS } from '../js/demo-pets.js';
import { publicPet, indexEntry } from '../js/ids.js';
import { drawPetCard } from '../js/card.js';
import { goodPet, answer } from './helpers.js';
import { read, loadPage, skip, mem, tick } from './pagehelper.js';

const model = createModel(JSON.parse(read('model.json')));
const est = (p) => sizeCorrected(model.score(p.form), p.listed);
const riskOrder = () => [...DEMO_PETS].sort((a, b) => est(b) - est(a)).map((p) => p.form.name);
const submit = async (doc) => { doc.getElementById('pet').dispatchEvent(new doc.defaultView.Event('submit', { cancelable: true })); await tick(80); };

test('public order: newest first, then name; the score changes nothing', () => {
  const p = (id, createdAt, name, risk) => ({ id, createdAt, form: { name }, risk });
  const a = [p('a', 1, 'Zoe', 0.9), p('b', 2, 'Ali', 0.1), p('c', 1, 'Bo', 0.2)];
  assert.deepEqual(publicOrder(a).map((x) => x.id), ['b', 'c', 'a']);
  assert.deepEqual(publicOrder(a.map((x) => ({ ...x, risk: 1 - x.risk }))).map((x) => x.id), ['b', 'c', 'a']);
  assert.deepEqual(publicOrder([{ id: 'x', t: 5, n: 'B' }, { id: 'y', t: 9, n: 'C' }]).map((x) => x.id), ['y', 'x']); // server index entries
});

test('adopter pages show no score, no risk label and do not load the model', { skip }, async () => {
  mem.clear();
  const byName = ['Bobo', 'Comot', 'Kiwi', 'Pandan & Kaya', 'Sultan'];
  const doc = await loadPage('index.html');
  assert.deepEqual([...doc.querySelectorAll('.petcard .name')].map((e) => e.textContent), byName);
  assert.notDeepEqual(riskOrder(), byName);
  const pet = await loadPage('pet.html', '?id=demobobo01');
  for (const el of [doc.getElementById('list'), pet.querySelector('main')]) {
    assert.ok(el.textContent.length > 50);
    assert.ok(!el.querySelector('.pill.high,.pill.mid,.risk') && !/risk|likely|wait longest|\d+%/i.test(el.textContent), el.textContent);
  }
  for (const f of ['js/index.js', 'js/pet.js', 'js/shared.js']) assert.ok(!/from '\.\/(model|sizecalib)\.js'|model\.json/.test(read(f)), f);
  for (const f of ['index.html', 'pet.html', 'shared.html']) assert.ok(!read(f).includes('fund.html'), f);
  const full = { id: 'abcdefgh12', ...goodPet(), createdAt: 7, ownerKeyHash: 'x' };
  assert.ok(!('risk' in publicPet(full)));
  assert.deepEqual(Object.keys(indexEntry('abcdefgh12', full)).sort(), ['h', 'id', 'n', 's', 't']);
});

test('fund.html is the page sorted by the (size-corrected) score, with its caveats', { skip }, async () => {
  mem.clear();
  const doc = await loadPage('fund.html');
  await tick();
  assert.deepEqual([...doc.querySelectorAll('.fund a')].map((e) => e.textContent), riskOrder());
  assert.match(doc.querySelector('.notice').textContent, /63% instead of 42%.*23% instead of 46%/);
});

test('whatIf reports both directions and keeps care status out of the tips', () => {
  const kiwi = DEMO_PETS.find((p) => p.form.name === 'Kiwi').form;
  const s = model.whatIf(kiwi).care.find((x) => x.id === 'sterilised');
  assert.equal(s.dir, 'up');
  assert.deepEqual([Math.round(s.from * 100), Math.round(s.to * 100)], [7, 15]);
  let up = 0, down = 0;
  for (const sp of ['cat', 'dog']) for (const age of [1, 3, 12, 48, 96]) for (const words of [0, 5, 20, 60]) {
    const r = model.whatIf({ ...kiwi, species: sp, ageMonths: age, photoCount: 1, name: null, description: 'word '.repeat(words), vaccinated: 'unsure', dewormed: 'no', sterilised: 'unsure' });
    assert.deepEqual(r.tips.map((x) => x.id).sort(), ['description', 'name', 'photos']); // always all of them
    assert.deepEqual(r.care.map((x) => x.id), ['vaccinated', 'dewormed', 'sterilised']);
    for (const x of [...r.tips, ...r.care]) {
      assert.equal(x.dir, Math.abs(x.delta) < 0.005 ? 'flat' : x.delta < 0 ? 'down' : 'up');
      if (x.dir === 'up') up++; if (x.dir === 'down') down++;
    }
  }
  assert.ok(up > 0 && down > 0);
});

test('create.html shows a rise as a rise, says care is not a tip, and corrects for rescuer size (EN and BM)', { skip }, async () => {
  const { setLang, DICT } = await import('../js/i18n.js');
  for (const lang of ['en', 'ms']) {
    setLang(lang);
    try {
      const doc = await loadPage('create.html');
      const set = (id, v) => { doc.getElementById(id).value = v; };
      answer(doc, { species: 'cat', age: '3' }); await tick(); set('photoCount', '5'); set('vaccinated', 'yes'); set('dewormed', 'yes'); set('sterilised', 'no'); set('breed1', '307'); // v5: no percentage before these four answers
      await submit(doc);
      assert.match(doc.getElementById('care').textContent, lang === 'en' ? /Sterilised.*goes UP, \d+% → \d+%/ : /Dimandulkan.*NAIK/);
      assert.ok(!doc.getElementById('careCard').hidden && doc.getElementById('careCard').textContent.includes(DICT[lang]['care.text']));
      assert.ok(!/undefined|\{\w+\}/.test(doc.getElementById('result').textContent));
      assert.match(doc.getElementById('sizeNote').textContent, /33%[^]*44%/);
      const raw = doc.getElementById('riskPct').textContent;
      set('listed', '1');
      await submit(doc);
      assert.ok(parseInt(doc.getElementById('riskPct').textContent) > parseInt(raw));
      assert.ok(doc.getElementById('sizeNote').textContent.includes(raw));
    } finally { setLang('en'); }
  }
  assert.ok(!/listed/.test(read('js/sharelink.js'))); // saved with the page since v5d, never shared (see v5d.test.js)
});

test('size correction: order of pets kept inside a size, no answer = no change', () => {
  for (const p of [0.05, 0.28, 0.7]) assert.equal(sizeCorrected(p, ''), p);
  assert.equal(sizeCorrected(0.3, 'hack'), 0.3);
  const sig = (z) => 1 / (1 + Math.exp(-z));
  assert.ok(Math.abs(sizeCorrected(0.5, '1') - sig(0.4303)) < 1e-12); // coefficients of ml/size_calib_result.json, "bucket"
  assert.ok(Math.abs(sizeCorrected(0.5, '101+') - sig(0.4303 - 1.3928)) < 1e-12);
  for (const s of SIZES) assert.ok(sizeCorrected(0.2, s) < sizeCorrected(0.4, s));
});

test('picture card: name, goals, "not verified", no payment claim; stays above the footer', () => {
  const texts = [];
  const ctx = { fillText: (s, x, y) => texts.push({ s, y }), measureText: (s) => ({ width: s.length * 40 }), fillRect() {} };
  const p = goodPet(); p.form.name = 'Pandan & Kaya the very long name of pets';
  drawPetCard(ctx, p, null);
  const all = texts.map((x) => x.s).join(' ');
  assert.match(all, /Sterilisation · RM120/); assert.match(all, /Not verified/); assert.match(all, /no payment/);
  assert.ok(Math.max(...texts.filter((x) => /RM/.test(x.s)).map((x) => x.y)) < 1920 - 170);
});

test('every text key used exists; the v4 pages keep the shared page rules', () => {
  const pages = ['about', 'create', 'fund', 'index', 'pet', 'shared'];
  const src = [...pages, 'donorloop', 'card', 'ui'].map((f) => read(`js/${f}.js`)).join('') + pages.map((f) => read(`${f}.html`)).join('');
  const dict = read('js/i18n.js');
  let n = 0;
  for (const m of src.matchAll(/(?:\bt\('|data-i18n(?:-\w+)?=")([a-z]{2,7}\.[\w.]+)['"]/g)) { n++; assert.ok(dict.includes(`'${m[1]}':`), m[1]); }
  assert.ok(n > 100);
  for (const f of ['fund.html', 'shared.html']) {
    const h = read(f);
    assert.match(h, /<meta name="viewport" content="width=device-width,initial-scale=1">/); assert.match(h, /name="robots" content="noindex"/); assert.match(h, /class="skip"/);
  }
});
