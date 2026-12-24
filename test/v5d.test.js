// v5d: size-corrected order of the list for sponsor funds; delete button for pages saved in this browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel } from '../js/model.js';
import { localBackend, safeStorage, workerBackend } from '../js/store.js';
import { validatePet } from '../js/validate.js';
import { sizeCorrected } from '../js/sizecalib.js';
import { buildShareLink, parseShareHash } from '../js/sharelink.js';
import { DICT, setLang } from '../js/i18n.js';
import { goodPet, answer, waitFor } from './helpers.js';
import { read, loadPage, skip, mem, storage, tick } from './pagehelper.js';

const model = createModel(JSON.parse(read('model.json')));
const make = async (name, over = {}) => { const p = goodPet(); p.form.name = name; Object.assign(p, over); return (await localBackend(storage).createPet(p)).id; };
const key = (doc, el, k) => el.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

test('number of listings: optional, checked, kept on the page, never in the link', async () => {
  assert.ok(!('listed' in validatePet(goodPet()).value));
  assert.ok(!('listed' in validatePet({ ...goodPet(), listed: '<b>' }).value));
  assert.equal(validatePet({ ...goodPet(), listed: '2-5' }).value.listed, '2-5');
  mem.clear();
  const s = localBackend(storage), id = await make('Mimi', { listed: '21-100' });
  assert.equal((await s.getPet(id)).listed, '21-100');
  const { url } = await buildShareLink(await s.getPet(id), 'https://pawpage.test/shared.html');
  const read1 = parseShareHash(url.slice(url.indexOf('#')));
  assert.ok(read1.ok && !JSON.stringify(read1).includes('21-100') && !JSON.stringify(read1).includes('listed'));
  await s.setListed(id, '1'); assert.equal((await s.getPet(id)).listed, '1');
  await s.setListed(id, ''); assert.ok(!('listed' in await s.getPet(id)));
});

test('fund list: same pet, one-listing rescuer first, missing number uses the plain estimate and says so (EN and BM)', { skip }, async () => {
  mem.clear();
  await make('Big', { listed: '101+' }); await make('Silent'); await make('Single', { listed: '1' });
  const raw = model.score(goodPet().form), pc = (p) => `${Math.round(p * 100)}%`;
  for (const lang of ['en', 'ms']) {
    setLang(lang);
    try {
      const doc = await loadPage('fund.html');
      await waitFor(() => doc.querySelector('.fund'));
      const rows = [...doc.querySelectorAll('.fund li')], row = (n) => rows.find((r) => r.querySelector('a').textContent === n);
      const names = rows.map((r) => r.querySelector('a').textContent).filter((n) => ['Big', 'Silent', 'Single'].includes(n));
      assert.deepEqual(names, ['Single', 'Silent', 'Big']);
      assert.ok(row('Single').textContent.includes(pc(sizeCorrected(raw, '1'))) && row('Silent').textContent.includes(pc(raw)));
      const note = DICT[lang]['fd.noSize'];
      assert.ok(row('Silent').textContent.includes(note) && !row('Single').textContent.includes(note));
      assert.ok(doc.getElementById('main').textContent.includes(DICT[lang]['fd.order']));
    } finally { setLang('en'); }
  }
});

test('the numbers on the page are the ones in the test output', async (tc) => {
  let r; try { r = JSON.parse(read('../ml/hasil_v5d/fund_order.json')); } catch { tc.skip('ml folder not here'); return; }
  const k = Object.keys(r).find((x) => x.startsWith('TEST 2')), v = r[k].rows, n = (x) => `${Math.round(x)}%`;
  assert.equal(r.use_corrected_order, true);
  assert.ok(DICT.en['fd.note'].includes(`${n(v['reached: one listing'][1])} instead of ${n(v['reached: one listing'][0])}`));
  assert.ok(DICT.en['fd.note'].includes(`${n(v['reached: more than 20'][1])} instead of ${n(v['reached: more than 20'][0])}`));
  assert.ok(read('about.html').includes(`${n(v['reached: all'][1])} against ${n(v['reached: all'][0])} overall`));
});

test('create.html: an answer given after the page was made is saved on that page', { skip }, async () => {
  mem.clear();
  const doc = await loadPage('create.html'), $ = (i) => doc.getElementById(i);
  answer(doc); $('name').value = 'Comot'; $('create').click(); await waitFor(() => !$('done').hidden);
  const id = new URL($('openPage').href).searchParams.get('id'), s = localBackend(storage);
  assert.ok(!('listed' in await s.getPet(id)));
  $('listed').value = '1'; $('listed').dispatchEvent(new doc.defaultView.Event('change', { bubbles: true })); await tick();
  assert.equal((await s.getPet(id)).listed, '1');
});

test('store: delete removes page, photo, fingerprint, totals and maker key; other pages and the examples stay', async () => {
  mem.clear();
  const s = localBackend(storage), a = await make('Mimi'), b = await make('Comot');
  await s.sponsor(a, { goalId: 'food', amountRM: 5, method: 'sim-qr' });
  const before = [...mem.keys()].filter((k) => k.includes(b)).length;
  assert.ok(s.canDelete(a) && !s.canDelete('demobobo01') && !s.canDelete('nosuchpage'));
  await s.deletePet(a);
  assert.equal(await s.getPet(a), null); assert.ok(![...mem].flat().join().includes(a));
  assert.deepEqual((await s.listPets()).filter((p) => !p.synthetic).map((p) => p.id), [b]);
  assert.equal([...mem.keys()].filter((k) => k.includes(b)).length, before);
  assert.equal((await s.createPet(goodPet())).warnings[0].matches.length, 1); // only Comot's equal photo is still known
  await assert.rejects(s.deletePet(a)); await assert.rejects(s.deletePet('demobobo01'));
  await assert.rejects(s.sponsor(a, { goalId: 'food', amountRM: 5, method: 'sim-qr' })); // an open tab cannot bring it back
  assert.equal(workerBackend('https://x.test', null, storage).canDelete(b), false);
});

test('store: a browser that refuses to delete is reported, not claimed as done', async () => {
  mem.clear();
  const s = localBackend(safeStorage(() => ({ ...storage, removeItem() { throw new Error('denied'); } })));
  const { id } = await s.createPet(goodPet());
  await assert.rejects(s.deletePet(id)); assert.ok(await s.getPet(id));
});

test('page list: button only on own pages; Escape and "keep" change nothing; confirming deletes and says so (EN and BM)', { skip }, async () => {
  for (const lang of ['en', 'ms']) {
    mem.clear(); setLang(lang);
    const D = DICT[lang], id = await make('Mimi');
    try {
      const doc = await loadPage('index.html'), $ = (i) => doc.getElementById(i);
      const btns = doc.querySelectorAll('[data-delete]'); assert.equal(btns.length, 1);
      const btn = btns[0]; assert.equal(btn.tagName, 'BUTTON'); assert.equal(btn.closest('a'), null);
      assert.ok(btn.getAttribute('aria-label').startsWith(D['del.btn']) && btn.getAttribute('aria-label').includes('Mimi'));
      btn.click();
      const box = $('delBox');
      assert.ok(box.open && box.getAttribute('role') === 'alertdialog' && $(box.getAttribute('aria-labelledby')).textContent.includes('Mimi'));
      const said = box.getAttribute('aria-describedby').split(' ').map((i) => $(i).textContent).join(' ');
      assert.ok(said.includes(D['del.what']) && said.includes(D['del.links']));
      assert.equal(doc.activeElement.id, 'delNo');
      key(doc, doc.activeElement, 'Tab'); assert.equal(doc.activeElement.id, 'delYes');
      key(doc, doc.activeElement, 'Tab'); assert.equal(doc.activeElement.id, 'delNo');
      key(doc, doc.activeElement, 'Escape'); assert.equal($('delBox'), null); assert.equal(doc.activeElement, btn);
      btn.click(); $('delNo').click(); assert.ok(await localBackend(storage).getPet(id)); assert.equal(doc.activeElement, btn);
      btn.click(); $('delYes').click(); await waitFor(() => !$('delBox'));
      assert.equal(await localBackend(storage).getPet(id), null);
      assert.equal(doc.querySelectorAll('[data-delete]').length, 0); assert.equal(doc.querySelectorAll('.petcard').length, 5);
      assert.equal($('listMsg').getAttribute('role'), 'status'); assert.ok($('listMsg').textContent.includes('Mimi')); assert.equal(doc.activeElement.id, 'pets');
    } finally { setLang('en'); }
  }
});

test('page itself: maker sees the button, the examples have none; after deleting only a short note is left; the sent link still opens', { skip }, async () => {
  mem.clear();
  assert.equal((await loadPage('pet.html', '?id=demobobo01')).querySelector('[data-delete]'), null);
  const id = await make('Mimi <3'), pet = await localBackend(storage).getPet(id);
  const link = (await buildShareLink(pet, 'https://pawpage.test/shared.html')).url;
  const draft = JSON.stringify({ name: 'Mimi <3'.replace('<', ''), description: 'A calm cat.' });
  const doc = await loadPage('pet.html', `?id=${id}`, { session: { 'pawpage:draft': draft } });
  assert.ok(doc.getElementById('main').textContent.includes(DICT.en['del.links']));
  doc.querySelector('[data-delete]').click(); doc.getElementById('delYes').click(); await waitFor(() => doc.getElementById('gone'));
  assert.equal(doc.activeElement.id, 'gone'); assert.equal(doc.querySelectorAll('h1').length, 1);
  assert.ok(!doc.getElementById('main').querySelector('img,button')); assert.match(doc.title, /Page deleted/);
  assert.equal(doc.defaultView.sessionStorage.getItem('pawpage:draft'), null);
  assert.match((await loadPage('pet.html', `?id=${id}`)).querySelector('h1').textContent, new RegExp(DICT.en['pt.notFound']));
  assert.equal((await loadPage('shared.html', link.slice(link.indexOf('#')))).querySelector('[data-delete]'), null);
  assert.ok(parseShareHash(link.slice(link.indexOf('#'))).ok);
});
