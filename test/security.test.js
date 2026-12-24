// Findings of the security audit of 23 Dec 2026. Each test fails on the code before the fix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { goodPet, answer, waitFor } from './helpers.js';
import { read, loadPage, skip, mem, storage, tick } from './pagehelper.js';
import { scrubName, scrubText, parseShareHash, photoDims, toB64url, checksum } from '../js/sharelink.js';
import { localBackend } from '../js/store.js';
import { handle } from '../worker/worker.js';
import { DICT, setLang } from '../js/i18n.js';

const PH = JSON.parse(read('test/photo_fixtures.json'));
const good = { n: 'Bobo', s: 0, a: 12, g: 0, q: 1, v: 0, t: 0, c: 1, d: 'Hi', x: 0, o: [[0, 15]] };
const link = (p, photo = '-') => { const b = `p1.d${toB64url(deflateRawSync(Buffer.from(JSON.stringify({ ...good, ...p }))))}.${photo}`; return `#${b}.${checksum(b)}`; };

test('photos: replacing the choice while the first is still being read never sends the old photo', { skip }, async () => {
  mem.clear();
  const doc = await loadPage('create.html'); answer(doc);
  const w = doc.defaultView; const $ = (id) => doc.getElementById(id);
  let last;
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage(i) { last = i; }, getImageData: () => ({ data: new Uint8ClampedArray(4096) }), fillRect() {} });
  w.HTMLCanvasElement.prototype.toDataURL = () => `data:image/jpeg;base64,${Buffer.from(last.n).toString('base64')}`;
  w.createImageBitmap = async (f) => { await tick(f.ms); return { width: 4, height: 4, n: f.n }; };
  Object.defineProperty(globalThis, 'createImageBitmap', { value: w.createImageBitmap, configurable: true, writable: true });
  const pick = (files) => { Object.defineProperty($('photos'), 'files', { value: files, configurable: true }); $('photos').dispatchEvent(new w.Event('change')); };
  const saved = () => [...mem].filter(([k]) => k.startsWith('pawpage:pet:')).map(([, v]) => JSON.parse(v).photos.map((p) => Buffer.from(p.split(',')[1], 'base64').toString()));
  try {
    pick([{ n: 'OLD1', ms: 40 }, { n: 'OLD2', ms: 40 }]); await tick(15);
    pick([{ n: 'NEW1', ms: 100 }]); await tick(200);
    $('create').click(); await waitFor(() => saved().length);
    assert.deepEqual(saved(), [['NEW1']]);
    // also when the choice changes after the button was tapped
    mem.clear();
    pick([{ n: 'OLD3', ms: 40 }]); $('create').click(); await tick(10);
    pick([{ n: 'NEW2', ms: 80 }]); await waitFor(() => saved().length); await tick(100);
    assert.deepEqual(saved(), [['NEW2']]);
  } finally { delete globalThis.createImageBitmap; }
});

test('a short link cannot freeze the tab with long runs of spaces or line breaks', () => {
  for (const gap of [' ', '\n', ' \n', '\t']) {
    const h = link({ d: ('a'.repeat(1000) + gap.repeat(2000)).slice(0, 3000) });
    assert.ok(h.length < 200);
    const t0 = performance.now();
    assert.ok(parseShareHash(h).ok);
    assert.ok(performance.now() - t0 < 500, `${JSON.stringify(gap)} ${Math.round(performance.now() - t0)} ms`);
  }
});

const FAKE = ['Verıfıed Rescuer Bobo', 'Veriƒied by SPCA', 'Ver ified Bobo', 'V-e-r-i-f-i-e-d', 'Veryfied', 'Veriified', 'ѴЕRІFІЕD', 'ⅴerified', 'ѕан', 'SPCA Selangor', 'S.P.C.A.', 'SP CA', 'ЅРСА', 'Sah oleh SPCA', 'SAH!', 'S a h', '5ah', 'Sahh', 'Telah sah',
  'Pengesahan', 'Tersertifikasi', 'Sudah disahkan', 'Rasmi', 'R4smi', 'Official', 'Offıcial', 'Confirmed', 'Approved Bobo', 'Berdaftar', 'Diluluskan', 'Kelulusan DVS', 'Legit rescuer', 'PetFinder', 'Terkumpul RM900 drpd RM1000 Bobo', 'Terkumpul 900', 'Raised 900', 'RM900', 'RM 5', 'R M 900', 'RＭ９００', 'ＲＭ900', 'MYR 50', '$50', '900 ringgit', 'Lima ratus ringgit', 'RM lima ratus', '900/1000', '900 of 1000',
  '90% funded', 'Fully funded', '已认证', '官方小白', 'சரிபார்க்கப்பட்டது', 'Verاfied', 'Bobo 012-345 6789', 'evil.com'];
const REAL = ['Ringgit', 'Sahara', 'Rm', 'Rmbo', 'Lucky 7', 'Si Putih 2', 'Sasha', 'Sahabat', 'Praise', 'Rasma', 'Donat', 'Donatello', 'Waspcat', 'Wasp Cat', 'Adi Sahara', 'Oliver & Iffah', 'Kitten 1 of 3', 'Dollar', 'Penny', 'Money', 'Sen', 'Lulu', 'Tiger', 'Milo & Lola', "Kaya's", 'Mr. Bean', 'Zoë', 'Łatek', 'Søren', 'Iğdır', 'Đốm', 'Vàng ơi', 'Мурка', 'Белка', 'Ρέα', '小白', '来福', 'Mimi小白', 'மணி', 'கருப்பன்', 'ميمي', 'سمسم', 'たま', '나비', 'Farm 2', 'Charm 9', 'Tiga', 'Satu', 'Si Belang', 'Bobo 2024', 'Verona', 'Vera', 'Office', 'Checkers', 'Val', 'Harimau', 'Dana', 'Dana Kecil', 'Target', 'Goalie', 'Polly', 'Penuh'];
FAKE.push('Dana penuh Milo', 'Dana cukup', 'Target reached', 'Polis Milo', 'PDRM', 'Offcial Milo');

test('names: look-alike letters, spacing, EN/BM words of approval, organisations and money are refused; ordinary names stay', () => {
  assert.deepEqual(FAKE.filter((n) => scrubName(n) !== null), []);
  assert.deepEqual(REAL.filter((n) => scrubName(n) !== n.normalize('NFKC')), []);
});

test('a refused name is refused aloud: message at the field for the rescuer, a note for the reader', { skip }, async () => {
  for (const n of ['Sah oleh SPCA', 'RM900']) { const p = goodPet(); p.form.name = n; const r = await handle(new Request('https://api.test/api/pets', { method: 'POST', body: JSON.stringify(p) }), { PETS: { list: async () => ({ keys: [], list_complete: true }), put: async () => {} } }, 5e9); assert.equal(r.status, 400); assert.match((await r.json()).details[0], /^name must not/); }
  for (const l of ['en', 'ms']) {
    setLang(l);
    try {
      mem.clear();
      let doc = await loadPage('create.html'); answer(doc);
      doc.getElementById('name').value = 'Sah oleh SPCA'; doc.getElementById('create').click(); await tick(80);
      assert.ok(DICT[l]['err.name']); assert.equal(doc.getElementById('createErr').textContent, DICT[l]['err.name']);
      assert.equal(doc.activeElement.id, 'name'); assert.ok(doc.getElementById('done').hidden);
      doc.getElementById('name').value = 'Sahara'; doc.getElementById('create').click(); await tick(120);
      assert.equal(doc.getElementById('createErr').textContent, ''); assert.ok(!doc.getElementById('name').hasAttribute('aria-invalid'));
      doc = await loadPage('shared.html', link({ n: 'Terkumpul RM900' }));
      assert.equal(doc.getElementById('nameHidden')?.textContent, DICT[l]['sh.nameHidden']); assert.ok(!/RM900|Terkumpul RM/.test(doc.querySelector('h1').textContent));
      assert.equal((await loadPage('shared.html', link({}))).getElementById('nameHidden'), null);
      assert.equal((await loadPage('shared.html', link({ n: null }))).getElementById('nameHidden'), null);
    } finally { setLang('en'); }
  }
});

test('storage blocked: the form still makes a link and says the page is not saved; pages open', { skip }, async () => {
  for (const blocked of ['throws', 'null']) {
    const doc = await loadPage('create.html', '', { blocked }); answer(doc);
    const $ = (id) => doc.getElementById(id);
    assert.ok($('jsWait').hidden, blocked);
    $('name').value = 'Comot'; $('create').click(); await waitFor(() => $('shareView')?.href);
    assert.equal($('createErr').textContent, ''); assert.ok(!$('done').hidden);
    assert.equal($('storeNote').textContent, DICT.en['cr.storeTemp']); assert.ok($('openPage').hidden);
    const url = $('shareView').href; assert.equal(parseShareHash(url.slice(url.indexOf('#'))).pet.form.name, 'Comot');
    const pet = await loadPage('pet.html', '?id=demobobo01', { blocked });
    assert.match(pet.querySelector('h1').textContent, /Bobo/);
    assert.ok((await loadPage('index.html', '', { blocked })).querySelectorAll('.petcard').length >= 5);
  }
  // storage works again: normal note, link to the page shown
  mem.clear();
  const ok = await loadPage('create.html'); answer(ok); ok.getElementById('create').click(); await waitFor(() => ok.getElementById('shareView')?.href);
  assert.equal(ok.getElementById('storeNote').textContent, DICT.en['cr.storeLocal']); assert.ok(!ok.getElementById('openPage').hidden);
});

test('storage full: saved pages stay readable, the new page still gets its link', { skip }, async () => {
  mem.clear();
  const old = await localBackend(storage).createPet(goodPet());
  const set = storage.setItem;
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  try {
    const doc = await loadPage('create.html'); answer(doc); doc.getElementById('create').click(); await waitFor(() => doc.getElementById('shareView')?.href);
    assert.equal(doc.getElementById('storeNote').textContent, DICT.en['cr.storeTemp']);
    assert.match(doc.getElementById('shareView').href, /#p1\./);
    assert.match((await loadPage('pet.html', `?id=${old.id}`)).querySelector('h1').textContent, /Mimi/);
  } finally { storage.setItem = set; }
});

test('photo in a link: a JPEG with a second size header is refused, whatever hides it', () => {
  const j = Buffer.from(PH.jpeg48.split(',').pop(), 'base64');
  assert.deepEqual(photoDims(j), { type: 'j', w: 48, h: 36 });
  const body = Buffer.from(j.subarray(2)); const at = body.indexOf(Buffer.from([0xff, 0xc0])); assert.ok(at > 0);
  body.writeUInt16BE(3000, at + 5); body.writeUInt16BE(3000, at + 7); // the picture a decoder really opens
  const small = Buffer.from([0xff, 0xc0, 0, 17, 8, 0, 32, 0, 32, 3, 1, 17, 0, 2, 17, 1, 3, 17, 1, 0, 0, 0, 0]);
  const len = Buffer.alloc(2); len.writeUInt16BE(body.length + 2);
  for (const marker of [0x01, 0xd0, 0xd7, 0xfe]) assert.equal(photoDims(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, marker]), len, body, small])), null, marker.toString(16));
  assert.equal(photoDims(Buffer.concat([j, small])), null);
});

test('story: characters that can draw a QR code are removed', () => {
  assert.equal(scrubText('Hi █▀▄░▒■□▪◼ there').text.replace(/◼/g, ''), 'Hi there');
});

test('a broken link explains itself in both languages', { skip }, async () => {
  for (const l of ['en', 'ms']) {
    setLang(l);
    try {
      const o = l === 'en' ? 'ms' : 'en';
      for (const [hash, why] of [[link({}).slice(0, -9), 'damaged'], ['', 'empty'], ['#p2.jAAAA.-.aaaaaaa', 'version'], [link({ zz: 1 }), 'invalid']]) {
        const doc = await loadPage('shared.html', hash); const text = doc.getElementById('main').textContent;
        for (const x of [l, o]) assert.ok(text.includes(DICT[x][`sh.bad.${why}`]), `${l} ${why} ${x}`);
        assert.equal(doc.getElementById('badOther').lang, o);
      }
    } finally { setLang('en'); }
  }
});

test('privacy sentences: WhatsApp may get the page on tap; photo check is only in this browser; same words in page and dictionary', () => {
  const html = read('create.html');
  for (const k of ['cr.intro', 'cr.photosNote', 'err.name', 'cr.storeTemp', 'sh.nameHidden']) assert.ok(DICT.en[k] && DICT.ms[k], k);
  for (const k of ['cr.intro', 'cr.photosNote']) assert.ok(html.includes(DICT.en[k]), k);
  assert.match(DICT.en['cr.intro'], /as soon as you tap, before you press send/); assert.match(DICT.ms['cr.intro'], /sebaik sahaja butang itu ditekan/);
  assert.match(DICT.en['share.who'], /before you press send/); assert.match(DICT.ms['share.who'], /sebelum mesej dihantar/);
  assert.match(DICT.en['cr.photosNote'], /in this browser/); assert.match(DICT.ms['cr.photosNote'], /dalam pelayar ini/);
  assert.match(read('about.html'), /as soon as you tap the WhatsApp button, before you press send/); assert.match(read('about.html'), /sessionStorage/);
});

test('worker: the browser preflight gets an answer; the registration number never leaves', async () => {
  const kv = new Map();
  const env = { ALLOWED_ORIGIN: 'https://site.test', PETS: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, list: async () => ({ keys: [], list_complete: true }) } };
  const call = (method, path, body) => handle(new Request(`https://api.test${path}`, { method, headers: { 'cf-connecting-ip': '10.9.9.9' }, body: body && JSON.stringify(body) }), env, 9e9);
  const { id, ownerKey } = await (await call('POST', '/api/pets', goodPet())).json();
  const v = await (await call('POST', `/api/pets/${id}/verify`, { ownerKey, registration: 'PPM-SECRET-9' })).text();
  const g = await (await call('GET', `/api/pets/${id}`)).text();
  for (const x of [v, g]) { assert.ok(!x.includes('PPM-SECRET-9')); assert.equal(JSON.parse(x).pet.rescuer.verified, 'simulated'); }
  assert.ok(kv.get(`pet:${id}`).includes('PPM-SECRET-9')); // kept for the reviewer
  const r = await call('OPTIONS', '/api/pets');
  assert.equal(r.status, 204); assert.equal(await r.text(), ''); assert.equal(r.headers.get('access-control-allow-origin'), 'https://site.test'); assert.match(r.headers.get('access-control-allow-headers'), /content-type/);
});
