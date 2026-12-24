// The form chooses nothing in advance: a hurried rescuer must not send a wrong species, age or gender.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, waitFor } from './helpers.js';
import { read, loadPage, skip, mem, tick } from './pagehelper.js';
import { parseShareHash } from '../js/sharelink.js';
import { DICT, setLang } from '../js/i18n.js';

const both = async (fn) => { for (const l of ['en', 'ms']) { setLang(l); try { await fn(l); } finally { setLang('en'); } } };
const IDS = ['species', 'ageMonths', 'gender'];
const ask = (l, id) => DICT[l][`err.ask.${id}`];
const pages = () => [...mem.keys()].filter((k) => k.startsWith('pawpage:pet:')).length;

test('nothing is chosen in advance: not in the file, not on the page', { skip }, async () => {
  const html = read('create.html');
  assert.ok(!/type="radio"[^>]*checked/.test(html)); assert.ok(!/id="ageMonths"[^>]*value=/.test(html));
  await both(async (l) => {
    const doc = await loadPage('create.html');
    for (const id of IDS) { assert.equal(doc.getElementById(id).value, '', id); assert.equal(doc.getElementById(`${id}Err`).textContent, ''); }
    assert.equal(doc.querySelectorAll('#pet input[type=radio]:checked').length, 0);
    assert.equal(doc.getElementById('ageHint').textContent, DICT[l]['cr.ageAny']); // no "0 months"
    assert.equal(doc.getElementById('breed1').textContent, ask(l, 'species')); // not a list of dog breeds
    assert.equal(doc.getElementById('g-food-amt').value, '15'); assert.equal(doc.getElementById('g-sterilise-amt').value, ''); // differs for dog and cat
    doc.querySelector('[name=speciesR][value=dog]').click(); await tick();
    assert.equal(doc.getElementById('g-sterilise-amt').value, '180'); assert.ok(doc.getElementById('breed1').options.length > 5);
  });
});

test('a missing answer: no page, a prompt at each question and at the button, focus on the first; it goes away when answered', { skip }, async () => {
  await both(async (l) => {
    mem.clear();
    const doc = await loadPage('create.html'); const $ = (id) => doc.getElementById(id);
    for (const start of ['create', 'estimate']) {
      if (start === 'create') $('create').click(); else $('pet').dispatchEvent(new doc.defaultView.Event('submit', { cancelable: true }));
      await tick(60);
      assert.equal(pages(), 0); assert.ok($('done').hidden); assert.ok($('result').hidden); assert.ok(!$('create').disabled);
      for (const id of IDS) assert.equal($(`${id}Err`).textContent, ask(l, id));
      assert.equal($('createErr').innerHTML, IDS.map((id) => ask(l, id)).join('<br>'));
      assert.equal(doc.activeElement, doc.querySelector('[name=speciesR]'));
    }
    const group = doc.querySelector('[data-for=species]');
    assert.equal(group.getAttribute('role'), 'radiogroup'); assert.equal(group.getAttribute('aria-required'), 'true');
    assert.equal(group.getAttribute('aria-invalid'), 'true'); assert.equal(group.getAttribute('aria-describedby'), 'speciesErr');
    doc.querySelector('[name=speciesR][value=cat]').click();
    assert.ok(!group.hasAttribute('aria-invalid')); assert.equal($('speciesErr').textContent, ''); assert.equal($('ageMonthsErr').textContent, ask(l, 'ageMonths'));
    $('create').click(); await tick(60);
    assert.equal(doc.activeElement.id, 'ageMonths'); assert.equal($('ageMonths').getAttribute('aria-describedby'), 'ageMonthsErr ageHint'); // the hint stays
    doc.querySelector('[data-age="2"]').click(); assert.ok(!$('ageMonths').hasAttribute('aria-invalid'));
    $('create').click(); await tick(60);
    assert.equal(doc.activeElement, doc.querySelector('[name=genderR]')); assert.equal($('createErr').textContent, ask(l, 'gender'));
    doc.querySelector('[name=genderR][value=female]').click(); assert.equal($('createErr').textContent, '');
    $('create').click(); await waitFor(() => $('shareView')?.href);
    assert.equal(pages(), 1); assert.ok(!$('done').hidden);
    const url = $('shareView').href; const f = parseShareHash(url.slice(url.indexOf('#'))).pet.form;
    assert.deepEqual([f.species, f.ageMonths, f.gender], ['cat', 2, 'female']);
  });
});

test('taps: three answers are three taps; age 0 is an answer, an age out of range is refused at the field', { skip }, async () => {
  mem.clear();
  const doc = await loadPage('create.html'); const $ = (id) => doc.getElementById(id);
  let taps = 0; const tap = (s) => { taps++; doc.querySelector(s).click(); };
  tap('[name=speciesR][value=dog]'); tap('[data-age="12"]'); tap('[name=genderR][value=male]');
  assert.equal(taps, 3); assert.deepEqual(IDS.map((id) => $(id).value), ['dog', '12', 'male']);
  answer(doc, { age: '400' }); $('create').click(); await tick(60);
  assert.equal($('ageMonthsErr').textContent, DICT.en['err.age']); assert.equal($('createErr').textContent, DICT.en['err.age']); assert.equal(pages(), 0);
  answer(doc, { age: '0' }); $('create').click(); await waitFor(() => $('shareView')?.href);
  assert.equal($('ageMonthsErr').textContent, ''); assert.equal(pages(), 1);
  // the age is cleared after an estimate: no number for a pet of "0 months"
  $('ageMonths').value = ''; $('vaccinated').value = 'yes'; $('vaccinated').dispatchEvent(new doc.defaultView.Event('change', { bubbles: true })); await tick(60);
  assert.ok($('result').hidden);
});

test('a kept draft without answers stays without answers', { skip }, async () => {
  const doc = await loadPage('create.html');
  doc.getElementById('description').value = 'Hi'; doc.getElementById('description').dispatchEvent(new doc.defaultView.Event('input', { bubbles: true }));
  const d2 = await loadPage('create.html', '', { session: { 'pawpage:draft': doc.defaultView.sessionStorage.getItem('pawpage:draft') } });
  assert.equal(d2.getElementById('description').value, 'Hi');
  for (const id of IDS) assert.equal(d2.getElementById(id).value, '');
  assert.equal(d2.querySelectorAll('#pet input[type=radio]:checked').length, 0);
});

test('large targets and colour for the prompts; the page text equals the rules for old browsers', () => {
  const css = read('css/style.css');
  assert.match(css, /\.seg span\{[^}]*min-height:44px/); assert.match(css, /\.chipbtn\{[^}]*min-height:44px/); assert.match(css, /\.seg \.ask\{flex:1 0 100%\}/);
  for (const l of ['en', 'ms']) for (const id of IDS) assert.ok(ask(l, id).length <= 40, id);
});

test('cost.md: names the real host and gives this build\'s measured sizes', async () => {
  const { gzipSync } = await import('node:zlib');
  const cost = read('cost.md');
  const js = (f, seen = new Set()) => { if (!seen.has(f)) { seen.add(f); for (const m of read(f).matchAll(/from '\.\/([\w-]+\.js)'/g)) js(`js/${m[1]}`, seen); } return seen; };
  const kb = (page, extra = []) => Math.round([page, 'css/style.css', ...js(`js/${page.replace('.html', '.js')}`), ...extra].reduce((n, f) => n + gzipSync(read(f)).length, 0) / 1000);
  const said = (re) => Number(re.exec(cost)?.[1]);
  assert.ok(Math.abs(said(/(\d+) KB for the front page/) - kb('index.html')) <= 1, `front ${kb('index.html')}`);
  assert.ok(Math.abs(said(/(\d+) KB for a sponsor page/) - kb('pet.html')) <= 1, `pet ${kb('pet.html')}`);
  assert.ok(Math.abs(said(/(\d+) KB for a shared link/) - kb('shared.html')) <= 1, `shared ${kb('shared.html')}`);
  assert.ok(Math.abs(said(/(\d+) KB for the form/) - kb('create.html', ['model.json'])) <= 1, `form ${kb('create.html', ['model.json'])}`);
  assert.match(cost, /GitHub Pages/); assert.match(cost, /100 GB per month/); assert.ok(!/38–124/.test(cost));
});
