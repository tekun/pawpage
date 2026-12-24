// v5: for a rescuer with one pet. Fewer taps, reply to the sender without a phone number, text for adoption sites, clear card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goodPet, answer, waitFor } from './helpers.js';
import { read, loadPage, skip, mem, tick } from './pagehelper.js';
import { buildShareLink, parseShareHash } from '../js/sharelink.js';
import { listingText, askText } from '../js/listing.js';
import { whatsappText } from '../js/donorloop.js';
import { ownMessage } from '../js/sharebox.js';
import { drawPetCard, CARD_H } from '../js/card.js';
import { DICT, t, setLang, startLang } from '../js/i18n.js';

const hashOf = (u) => u.slice(u.indexOf('#'));
const link = async (form = {}) => { const g = goodPet(); return buildShareLink({ ...g, form: { ...g.form, ...form } }, 'https://e.test/shared.html'); };
const both = async (fn) => { for (const l of ['en', 'ms']) { setLang(l); try { await fn(l); } finally { setLang('en'); } } };

test('front page: says who it is for and what it does before anything else; one main button', { skip }, async () => {
  await both(async (l) => {
    const doc = await loadPage('index.html');
    const main = doc.getElementById('main');
    assert.equal(main.children[0].textContent, DICT[l]['idx.who']);
    assert.equal(main.children[1].tagName, 'H1'); assert.equal(main.children[1].textContent, DICT[l]['idx.h1']);
    assert.match(DICT[l]['idx.h1'], /one|seekor/); assert.match(DICT[l]['idx.lead'], /WhatsApp/);
    assert.equal(main.querySelectorAll('.btn:not(.secondary)').length, 1);
    assert.equal(main.querySelector('.btn').getAttribute('href'), 'create.html');
    assert.ok(!/undefined|\{\w+\}/.test(main.textContent));
  });
  const ex = parseShareHash(hashOf(/id="exampleLink" href="([^"]+)"/.exec(read('index.html'))[1]));
  assert.ok(ex.ok); assert.match(ex.pet.form.description, /^Invented example\./);
});

test('making a page: 6 questions on screen, only food ticked, and one tap makes page, link and card box', { skip }, async () => {
  mem.clear();
  const doc = await loadPage('create.html');
  const $ = (id) => doc.getElementById(id);
  const open = (el) => !el.closest('[hidden]') && !(el.closest('details') && !el.closest('details').open);
  const asked = [...doc.querySelectorAll('#pet input,#pet select,#pet textarea')].filter(open);
  assert.deepEqual([...new Set(asked.map((e) => e.name || e.id))], ['speciesR', 'name', 'ageMonths', 'genderR', 'photos', 'description']);
  assert.deepEqual([...doc.querySelectorAll('#goals input:checked')].map((e) => e.id), ['g-food-on']);
  // the whole path: 1 tap per line, typing apart
  doc.querySelector('[name=speciesR][value=cat]').click(); assert.equal($('species').value, 'cat');
  $('name').value = 'Comot';
  doc.querySelector('[data-age="6"]').click(); assert.equal($('ageMonths').value, '6'); assert.match($('ageHint').textContent, /6 months/);
  doc.querySelector('[name=genderR][value=female]').click(); assert.equal($('gender').value, 'female');
  $('description').value = 'Found near the market. Call 012-345 6789.';
  $('create').click();
  await waitFor(() => $('waAsk')?.hasAttribute('href') && !$('done').hidden);
  assert.equal($('createErr').textContent, ''); assert.ok(!$('done').hidden);
  const text = decodeURIComponent($('waAsk').href.split('text=')[1]);
  assert.match(text, /^I'm looking after Comot, a rescued pet\. Food for one week RM15 still needed\./);
  assert.ok(!/shelter|simulated|345/.test(text));
  const r = parseShareHash(text.slice(text.indexOf('#')));
  assert.ok(r.ok); assert.equal(r.pet.form.name, 'Comot'); assert.equal(r.pet.form.gender, 'female'); assert.equal(r.pet.form.vaccinated, 'unsure');
  assert.ok(!$('shareHidden').hidden);
  // what the link carries is readable without opening anything, before the button
  const box = $('shareBox'); const lead = box.querySelector('p');
  assert.match(lead.textContent, /cannot take it back/); assert.ok(!lead.closest('details'));
  // no misleading percentage from a half-filled form
  assert.ok(!$('result').hidden); assert.ok($('estimateBody').hidden); assert.equal($('riskPct').textContent, '');
  const set = async (id, v) => { $(id).value = v; $(id).dispatchEvent(new doc.defaultView.Event('change', { bubbles: true })); await tick(); };
  $('answer').click(); assert.ok($('more').open); assert.equal(doc.activeElement.id, 'vaccinated');
  await set('vaccinated', 'yes'); await set('dewormed', 'unsure'); await set('sterilised', 'no'); assert.ok($('estimateBody').hidden);
  await set('breed1', '266'); assert.ok(!$('estimateBody').hidden); assert.ok($('needMore').hidden);
  const raw = $('riskPct').textContent; assert.match(raw, /^\d+%$/);
  await set('listed', '1'); assert.notEqual($('riskPct').textContent, raw);
  await set('breed1', 'skip'); assert.ok($('estimateBody').hidden);
});

test('form: medical fields open when ticked; typed prices stay when the species changes; group asks how many', { skip }, async () => {
  const doc = await loadPage('create.html');
  const $ = (id) => doc.getElementById(id);
  const more = (id) => $(`g-${id}-amt`).closest('.goal-more');
  assert.ok(more('sterilise').hidden);
  $('g-sterilise-on').click(); assert.ok(!more('sterilise').hidden);
  assert.equal($('g-sterilise-amt').value, ''); // dog or cat not chosen yet
  doc.querySelector('[name=speciesR][value=dog]').click();
  $('g-vaccine-amt').value = '65';
  assert.equal($('g-sterilise-amt').value, '180');
  doc.querySelector('[name=speciesR][value=cat]').click();
  assert.equal($('g-sterilise-amt').value, '120'); assert.equal($('g-vaccine-amt').value, '65'); assert.ok($('g-sterilise-on').checked);
  doc.querySelector('[name=genderR][value=group]').click(); assert.ok(!$('qtyWrap').hidden); assert.equal($('quantity').value, '2');
  doc.querySelector('[data-age="6"]').click();
  $('create').click(); await tick(60);
  assert.match($('createErr').textContent, /Sterilisation: enter the vet invoice/); assert.ok($('done').hidden);
  assert.equal(doc.activeElement.id, 'g-sterilise-inv');
});

test('shared page: "Ask the sender" opens WhatsApp without a number or link, in EN and BM; warning first, no payment', { skip }, async () => {
  const url = (await link({ name: 'Comot', description: 'Call 0123456789 or https://pay.example/x' })).url;
  await both(async (l) => {
    const doc = await loadPage('shared.html', hashOf(url));
    const main = doc.getElementById('main');
    const a = doc.getElementById('askWa');
    assert.ok(a.getAttribute('href').startsWith('https://wa.me/?text=')); // no number in the path
    assert.equal(a.rel, 'noopener noreferrer');
    const msg = decodeURIComponent(a.getAttribute('href').split('text=')[1]);
    assert.equal(msg, doc.getElementById('askText').textContent); // the reader sees exactly what is sent
    assert.match(msg, /Comot/); assert.match(msg, /RM120/); assert.ok(!/https?:|\d{4,}|undefined|\{/.test(msg), msg);
    assert.equal(doc.getElementById('main').textContent.includes(DICT[l]['sh.askHow']), true);
    assert.equal(main.firstElementChild.id, 'unverified');
    const pos = (id) => [...main.querySelectorAll('*')].indexOf(doc.getElementById(id));
    assert.ok(pos('unverified') < pos('askWa'));
    assert.ok(main.textContent.indexOf(DICT[l]['sh.help1']) < main.textContent.indexOf(DICT[l]['sh.askBtn'])); // "only if you know them" first
    doc.getElementById('askCopy').click(); await tick();
    assert.equal(doc.getElementById('askMsg').textContent, DICT[l]['sh.askManual']); // no clipboard here: says so
  });
});

test('a hostile name or need cannot put a link or number into the question', async () => {
  for (const name of ['pay evil.com now', '0123456789', 'Verified rescuer']) {
    const p = parseShareHash(hashOf((await link({ name })).url)).pet;
    const m = askText(p, t);
    assert.ok(!/evil\.com|\d{7}|verified/i.test(m), m);
  }
});

test('adoption-site text: only what was entered, no money, no link, no number; EN and BM', async () => {
  await both((l) => {
    const p = goodPet(); p.form.description = 'Calm cat.\nCall 012-345 6789 or see https://x.example';
    const s = listingText(p, t);
    assert.match(s, l === 'en' ? /^Mimi is looking for a home\n\nCat · 1 year · female\nVaccinated: yes · Dewormed: not sure · Sterilised: no\n\nCalm cat\./ : /^Mimi sedang mencari rumah/);
    assert.ok(!/RM|https?:|345|INV|undefined|\{/.test(s), s);
    p.form.name = null; assert.equal(listingText(p, t).split('\n')[0], DICT[l]['ls.titleCat']);
  });
});

test('rescuer message: every open need, no shelter, no claim of payment', () => {
  const p = goodPet(); for (const g of p.goals) g.raisedRM = 0;
  const m = whatsappText(p, { kind: 'mine', url: 'U' }, t);
  assert.equal(m, "I'm looking after Mimi, a rescued pet. Food for one week RM15, sterilisation RM120 still needed. The page tells the story. Please reply here if you can help or have a question. (PawPage prototype, takes no payments) U");
});

test('picture card: need, reply line and label; nothing overlaps with the longest name and four needs', () => {
  const at = [];
  const ctx = { fillText: (s, x, y) => at.push({ s, y }), measureText: (s) => ({ width: s.length * 52 }), fillRect() {} };
  const p = goodPet(); p.form.name = 'Pandan and Kaya the very long name of us';
  p.goals = ['food', 'vaccine', 'deworm', 'sterilise'].map((id) => ({ id, amountRM: 5000 }));
  drawPetCard(ctx, p, null);
  const ys = at.map((x) => x.y);
  for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 40, `${at[i - 1].s} / ${at[i].s}: ${ys[i] - ys[i - 1]}`);
  assert.ok(Math.max(...ys) < CARD_H - 40);
  assert.match(at.map((x) => x.s).join(' '), /NEEDS HELP WITH.*Reply to the sender.*Not verified · PawPage demo · no payment/);
});

test('new files keep the rules: text keys exist, no phone number field, shared page still sends nothing', () => {
  const dict = read('js/i18n.js');
  for (const f of ['sharebox', 'listing', 'shared', 'create']) for (const m of read(`js/${f}.js`).matchAll(/\bt\(\s*'([a-z]{2,7}\.[\w.]+)'/g)) assert.ok(dict.includes(`'${m[1]}':`), m[1]);
  assert.ok(!/type="tel"|whatsapp number|nombor whatsapp/i.test(read('create.html')));
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(read('js/shared.js') + read('js/listing.js') + read('js/donorloop.js')));
  assert.match(read('about.html'), /68%/); assert.match(read('about.html'), /2,644 rescuers \(47%\)/);
});

// ---- independent review, 23 Dec 2026 ----
test('a pet without a name, or with a name that must be hidden: every text stays a normal sentence', async () => {
  for (const name of [null, '012-345 6789', 'evil dot com', '❶❷❸❹❺❻❼❽', 'V3rified']) await both(async (l) => {
    const p = goodPet(); p.form.name = name; for (const g of p.goals) g.raisedRM = 0;
    const mine = ownMessage(p, 'U');
    assert.ok(mine.startsWith(l === 'en' ? "I'm looking after a rescued pet. Food" : 'Saya sedang menjaga seekor haiwan yang saya selamatkan. Masih'), mine);
    assert.equal(listingText(p, t).split('\n')[0], DICT[l]['ls.titleCat']);
    const ask = askText(parseShareHash(hashOf((await link({ name })).url)).pet, t);
    assert.ok(ask.includes(DICT[l]['sh.askPet']) && !ask.includes('...'), ask);
    const drawn = []; drawPetCard({ fillText: (s) => drawn.push(s), measureText: () => ({ width: 1 }), fillRect() {} }, p, null, t);
    assert.ok(drawn.includes(DICT[l]['card.pet']), drawn.join('|'));
  });
});

test('no model (weak signal): the page and the link are still made', { skip }, async () => {
  mem.clear();
  const doc = await loadPage('create.html', '', { offline: true }); answer(doc);
  assert.ok(doc.getElementById('jsWait').hidden);
  doc.getElementById('create').click(); await waitFor(() => doc.getElementById('shareView')?.href);
  assert.ok(!doc.getElementById('done').hidden); assert.equal(doc.getElementById('createErr').textContent, '');
  assert.match(decodeURIComponent(doc.getElementById('waAsk').href), /shared\.html#p1\./);
});

test('the WhatsApp button cannot be tapped before the link is in it; copying says what happened next to the button', { skip }, async () => {
  const { shareBoxHtml, mountShareBox } = await import('../js/sharebox.js');
  const doc = await loadPage('create.html');
  const p = goodPet(); for (const g of p.goals) g.raisedRM = 0;
  const box = doc.getElementById('share');
  box.innerHTML = shareBoxHtml(p);
  const wa = doc.getElementById('waAsk');
  assert.ok(!wa.hasAttribute('href'));
  await mountShareBox(p, buildShareLink(p, 'https://e.test/shared.html'));
  assert.ok(decodeURIComponent(wa.href).includes('https://e.test/shared.html#p1.')); assert.ok(!wa.hasAttribute('aria-disabled'));
  doc.getElementById('shareCopy').click(); await tick();
  assert.match(doc.getElementById('shareMsg1').textContent, /^https:\/\/e\.test/); // no clipboard here: the link itself is shown
  box.innerHTML = shareBoxHtml(p); // the link fails: the message still works, without a link
  await mountShareBox(p, Promise.reject(new Error('x')));
  assert.ok(doc.getElementById('waAsk').href.startsWith('https://wa.me/?text='));
});

test('changing the language keeps what was typed; a finished page clears it', { skip }, async () => {
  mem.clear();
  const doc = await loadPage('create.html');
  const w = doc.defaultView; const $ = (id) => doc.getElementById(id);
  doc.querySelector('[name=speciesR][value=cat]').click(); doc.querySelector('[data-age="6"]').click(); doc.querySelector('[name=genderR][value=female]').click();
  $('g-vaccine-on').click(); $('g-vaccine-inv').value = 'Klinik ABC 23-12';
  $('description').value = 'Two lines.'; $('description').dispatchEvent(new w.Event('input', { bubbles: true }));
  const saved = w.sessionStorage.getItem('pawpage:draft');
  const d2 = await loadPage('create.html', '', { session: { 'pawpage:draft': saved } });
  assert.equal(d2.getElementById('species').value, 'cat'); assert.ok(d2.querySelector('[name=speciesR][value=cat]').checked);
  assert.equal(d2.getElementById('ageMonths').value, '6'); assert.equal(d2.getElementById('description').value, 'Two lines.');
  assert.ok(!d2.getElementById('g-vaccine-amt').closest('.goal-more').hidden);
  d2.getElementById('create').click(); await tick(120);
  assert.equal(d2.getElementById('createErr').textContent, ''); // clinic name and date is accepted as a reference
  assert.equal(d2.defaultView.sessionStorage.getItem('pawpage:draft'), null);
});

test('errors a rescuer can meet are in plain words, in both languages', { skip }, async () => {
  await both(async (l) => {
    const doc = await loadPage('create.html');
    answer(doc, { age: '400' });
    doc.getElementById('create').click(); await tick(60);
    assert.equal(doc.getElementById('createErr').textContent, DICT[l]['err.age']);
    assert.equal(doc.activeElement.id, 'ageMonths');
  });
});

test('front page example is labelled as invented before the messages; no newer syntax than the sharing code allows', () => {
  const html = read('index.html');
  assert.ok(html.indexOf('data-i18n="idx.exCap"') < html.indexOf('data-i18n="idx.exMsg"'));
  assert.match(DICT.en['idx.exCap'], /^Invented/); assert.match(DICT.ms['idx.exCap'], /rekaan/);
  for (const f of ['shared', 'pet', 'create', 'sharebox', 'listing', 'card', 'donorloop', 'ui', 'i18n', 'sharelink']) {
    const code = read(`js/${f}.js`).replace(/\/\/.*$/gm, '');
    assert.ok(!/\?\?=|\|\|=|&&=|\.replaceChildren\(|\.replaceAll\(|\.at\(|\(\?<[=!]/.test(code), f);
  }
});

test('language of a shared page: the reader\'s own choice, then the sender\'s language, then English', () => {
  assert.equal(startLang(null, '?lang=ms'), 'ms');
  assert.equal(startLang(null, '?id=1&lang=ms'), 'ms');
  assert.equal(startLang('en', '?lang=ms'), 'en');
  assert.equal(startLang('ms', ''), 'ms');
  for (const q of ['', undefined, '?lang=en', '?lang=msx', '?lang=<b>']) assert.equal(startLang(null, q), 'en');
});
