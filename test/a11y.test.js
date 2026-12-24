// Accessibility and i18n checks on the real pages, rendered with jsdom (npm install first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer } from './helpers.js';
import { readFileSync } from 'node:fs';

const SITE = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, SITE), 'utf8');
let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch { /* not installed */ }
const skip = JSDOM ? false : 'jsdom not installed (run npm install)';

const mem = new Map();
const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

async function loadPage(name, query = '') {
  const dom = new JSDOM(read(name), { url: `https://pawpage.test/${name}${query}` });
  const w = dom.window;
  for (const k of ['window', 'document', 'location', 'navigator', 'Image', 'HTMLElement', 'Event']) {
    Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(read(String(u))) });
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event('close')); };
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.HTMLCanvasElement.prototype.getContext = () => null; // no canvas in jsdom
  const script = name.replace('.html', '.js');
  await import(new URL(`js/${script}?v=${Math.random()}`, SITE).href);
  await tick();
  return w.document;
}

function problems(doc) {
  const out = [];
  for (const el of doc.querySelectorAll('input,select,textarea')) {
    const lab = el.id && doc.querySelector(`label[for="${el.id}"]`);
    if (!(lab && lab.textContent.trim()) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.closest('label')) out.push(`unlabelled ${el.tagName} #${el.id}`);
  }
  for (const img of doc.querySelectorAll('img')) if (!img.hasAttribute('alt')) out.push(`img without alt ${img.className}`);
  for (const c of doc.querySelectorAll('canvas')) if (c.getAttribute('role') !== 'img' || !c.getAttribute('aria-label')) out.push('canvas without role=img + label');
  for (const b of doc.querySelectorAll('button, a')) if (!b.textContent.trim() && !b.getAttribute('aria-label')) out.push(`unnamed ${b.tagName} ${b.id}`);
  for (const pb of doc.querySelectorAll('[role=progressbar]')) if (!pb.getAttribute('aria-label') || !pb.getAttribute('aria-valuetext')) out.push('progressbar without label');
  if (doc.querySelectorAll('h1').length !== 1) out.push(`h1 count ${doc.querySelectorAll('h1').length}`);
  if (!doc.documentElement.lang) out.push('no lang');
  if (!doc.querySelector('a.skip[href="#main"]') || !doc.getElementById('main')) out.push('no skip link');
  if (!doc.querySelector('nav[aria-label]')) out.push('nav without label');
  const ids = [...doc.querySelectorAll('[id]')].map((e) => e.id);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dup.length) out.push(`duplicate ids ${dup}`);
  return out;
}

test('index.html: labels, alt text, landmarks', { skip }, async () => {
  const doc = await loadPage('index.html');
  assert.ok(doc.querySelectorAll('.petcard').length >= 5);
  assert.deepEqual(problems(doc), []);
});

test('create.html: every field labelled, also the goal fields after estimating', { skip }, async () => {
  const doc = await loadPage('create.html');
  assert.deepEqual(problems(doc), []);
  answer(doc);
  doc.getElementById('pet').dispatchEvent(new doc.defaultView.Event('submit', { cancelable: true }));
  await tick(80);
  assert.ok(doc.querySelectorAll('[data-goal]').length >= 4);
  assert.ok(!doc.getElementById('result').hidden);
  assert.deepEqual(problems(doc), []);
});

test('pet.html: sponsor page and checkout dialog are labelled; tabs follow the ARIA pattern', { skip }, async () => {
  const doc = await loadPage('pet.html', '?id=demobobo01');
  assert.equal(doc.querySelector('h1').textContent, 'Bobo');
  assert.deepEqual(problems(doc), []);
  const tabs = doc.querySelectorAll('[role=tab]');
  assert.equal(tabs.length, 2);
  for (const tab of tabs) assert.ok(doc.getElementById(tab.getAttribute('aria-controls')));
  doc.querySelector('[data-sponsor]').click();
  assert.ok(doc.getElementById('checkout').open);
  assert.equal(doc.activeElement.id, 'coAmount');
  tabs[0].dispatchEvent(new doc.defaultView.KeyboardEvent('keydown', { key: 'ArrowRight' }));
  assert.equal(tabs[1].getAttribute('aria-selected'), 'true');
  assert.ok(doc.getElementById('paneQr').hidden);
});

test('pet.html donor loop: WhatsApp link, sponsor wall, owner posts a templated update', { skip }, async () => {
  const { localBackend } = await import(new URL('js/store.js', SITE).href);
  const { goodPet } = await import('./helpers.js');
  const s = localBackend(storage);
  const { id } = await s.createPet(goodPet());
  await s.sponsor(id, { goalId: 'food', amountRM: 15, method: 'sim-qr', displayName: 'Siti Aminah' });
  const doc = await loadPage('pet.html', `?id=${id}`);
  assert.deepEqual(problems(doc), []);
  const wa = doc.getElementById('waAsk');
  assert.ok(wa.href.startsWith('https://wa.me/?text='));
  assert.match(decodeURIComponent(wa.href), /RM120 still needed/);
  assert.equal(wa.getAttribute('rel'), 'noopener');
  assert.match(doc.querySelector('.wall').textContent, /Siti A\./);
  assert.ok(!doc.body.textContent.includes('Aminah'));
  const btns = doc.querySelectorAll('[data-update]');
  assert.equal(btns.length, 2); // thanks + done for the funded food goal
  btns[1].click();
  await tick(60);
  assert.ok(doc.getElementById('upDone'));
  assert.match(doc.querySelector('.updates').textContent, /Mimi's food for the week is bought/);
  assert.match(decodeURIComponent(doc.getElementById('waUpdate').href), /^https:\/\/wa\.me\/\?text=Good news: Mimi's food/);
  assert.equal(doc.querySelectorAll('[data-update]').length, 1);
  assert.deepEqual(problems(doc), []);
});

test('BM toggle: one dictionary, same keys, pages switch language', { skip }, async () => {
  const { DICT, setLang } = await import(new URL('js/i18n.js', SITE).href);
  assert.deepEqual(Object.keys(DICT.ms).sort(), Object.keys(DICT.en).sort());
  for (const [k, v] of Object.entries(DICT.en)) {
    const want = (v.match(/\{\w+\}/g) || []).sort().join();
    assert.equal((DICT.ms[k].match(/\{\w+\}/g) || []).sort().join(), want, `placeholders differ in ${k}`);
  }
  assert.match(DICT.ms['lang.draft'], /native review needed/);
  setLang('ms');
  try {
    const doc = await loadPage('create.html');
    assert.equal(doc.documentElement.lang, 'ms');
    assert.equal(doc.querySelector('h1').textContent, DICT.ms['cr.h1']);
    assert.equal(doc.querySelector('label[for=ageMonths]').textContent, 'Umur (bulan)');
    assert.equal(doc.getElementById('langBtn').textContent, 'English');
    assert.match(doc.getElementById('langDraft').textContent, /native review/);
    assert.deepEqual(problems(doc), []);
  } finally {
    setLang('en');
  }
});

// WCAG contrast from the CSS variables.
function lum(hex) {
  const c = hex.replace('#', '').match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('text colours meet WCAG AA contrast (4.5:1), focus ring 3:1', () => {
  const css = read('css/style.css');
  const v = Object.fromEntries([...css.matchAll(/--(\w+):(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const pairs = [
    [v.ink, v.bg], [v.muted, v.bg], [v.muted, '#ffffff'], ['#ffffff', v.brand], [v.brand2, '#ffffff'], [v.brand2, v.bg],
    [v.high, '#fee2e2'], [v.mid, '#fef3c7'], [v.low, '#dcfce7'], ['#3730a3', '#e0e7ff'], ['#374151', '#f3f4f6'], [v.high, '#ffffff'], [v.muted, '#fff7ed'],
  ];
  for (const [fg, bg] of pairs) assert.ok(ratio(fg, bg) >= 4.5, `${fg} on ${bg} = ${ratio(fg, bg).toFixed(2)}`);
  assert.ok(ratio('#1d4ed8', '#ffffff') >= 3 && ratio('#1d4ed8', v.bg) >= 3);
  assert.match(css, /:focus-visible\{outline:3px/);
});

test('layout fits 360 px: no fixed widths over 360 px, one-column rule for small screens', () => {
  const css = read('css/style.css');
  const fixed = [...css.matchAll(/(?<![-\w])(min-)?width:(\d+)px/g)].filter((m) => +m[2] > 360);
  assert.deepEqual(fixed.map((m) => m[0]), []);
  assert.match(css, /@media \(max-width:420px\)\{[^@]*\.row>\*\{flex:1 1 100%\}/);
  for (const page of ['index.html', 'create.html', 'pet.html', 'about.html']) {
    let html = '';
    try { html = read(page); } catch { continue; }
    assert.match(html, /<meta name="viewport" content="width=device-width,initial-scale=1">/, page);
  }
});

test('about.html: accessible, and its numbers match model.json', { skip }, async () => {
  const doc = await loadPage('about.html');
  assert.deepEqual(problems(doc), []);
  const m = JSON.parse(read('model.json'));
  assert.equal(doc.querySelector('[data-fact=auc]').textContent, m.cv_auc.toFixed(3));
  assert.equal(doc.querySelector('[data-fact=base]').textContent, `${Math.round(m.base_rate * 100)}%`);
  assert.equal(doc.querySelector('[data-fact=trees]').textContent, String(m.trees.length));
  const html = read('about.html');
  for (const s of ['grouped by rescuer', 'Correlation, not cause', '2018–2019', 'Bias', 'Privacy', 'No money moves']) assert.ok(html.includes(s), s);
});

test('touch targets: every control class gets at least 44 px height in the CSS; small screens drop the sticky header', () => {
  const css = read('css/style.css');
  // All declarations of rules whose selector is exactly `sel` (top level or inside a block).
  const rule = (sel) => css.split('}').map((r) => r.split('{')).filter((r) => r.length >= 2 && r[r.length - 2].trim() === sel).map((r) => r[r.length - 1]).join(';');
  for (const sel of ['.btn', '.lang', 'header.top nav a', 'input,select,textarea', '.tabs button', '.check']) assert.match(rule(sel), /min-height:44px/, sel);
  assert.match(css, /@media \(max-width:420px\)\{[^@]*header\.top\{position:static\}/);
});

test('create.html: goal errors are in the reader language, mark the field invalid and move focus to it', { skip }, async () => {
  const { DICT, setLang } = await import(new URL('js/i18n.js', SITE).href);
  setLang('ms');
  try {
    const doc = await loadPage('create.html'); answer(doc);
    doc.getElementById('pet').dispatchEvent(new doc.defaultView.Event('submit', { cancelable: true }));
    await tick(80);
    doc.getElementById('g-vaccine-on').click(); // v5: medical needs are no longer ticked in advance
    doc.getElementById('g-food-amt').value = '0';
    doc.getElementById('create').click();
    await tick(80);
    const err = doc.getElementById('createErr').textContent;
    assert.ok(err.includes(DICT.ms['goal.food']), err);
    assert.ok(!/amount must be|vet invoice reference is required/.test(err), err);
    const amt = doc.getElementById('g-food-amt');
    assert.equal(amt.getAttribute('aria-invalid'), 'true');
    assert.equal(amt.getAttribute('aria-describedby'), 'createErr');
    assert.equal(doc.activeElement, amt);
    assert.equal(doc.getElementById('g-vaccine-inv').getAttribute('aria-invalid'), 'true');
    assert.deepEqual(problems(doc), []);
  } finally {
    setLang('en');
  }
});

test('pet.html checkout: a bad amount gives a readable error tied to the amount field', { skip }, async () => {
  const doc = await loadPage('pet.html', '?id=demobobo01');
  doc.querySelector('[data-sponsor]').click();
  const amt = doc.getElementById('coAmount');
  amt.value = '0';
  doc.getElementById('coPay').click();
  await tick(60);
  assert.match(doc.getElementById('coErr').textContent, /^Enter a whole amount from RM1 to RM\d+\.$/);
  assert.equal(amt.getAttribute('aria-invalid'), 'true');
  assert.match(amt.getAttribute('aria-describedby'), /coErr/);
  assert.equal(doc.activeElement, amt);
  doc.getElementById('checkout').close();
  doc.querySelector('[data-sponsor]').click();
  assert.equal(amt.getAttribute('aria-invalid'), null);
});
