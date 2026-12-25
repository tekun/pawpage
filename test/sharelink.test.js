// Share links: round trip, damage, forged or hostile content, length limit, no CompressionStream.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { buildShareLink, parseShareHash, validateShared, scrubText, scrubName, inflateRaw, deflateRaw, toB64url, fromB64url, checksum, photoDims, plainWebp, SHARE_MAX } from '../js/sharelink.js';
import { goodPet } from './helpers.js';
import { read, loadPage, skip, storage, tick, fetched } from './pagehelper.js';

const PH = JSON.parse(read('test/photo_fixtures.json'));
const BASE = 'https://tekun.github.io/pawpage/shared.html';
const pet = (form = {}) => { const g = goodPet(); return { id: 'abcdefgh12', ...g, form: { ...g.form, ...form }, rescuer: { verified: 'simulated', registration: 'PPM-001-10-2026' }, gifts: [{ goalId: 'food', amountRM: 5, name: 'Siti Aminah', ts: 1 }] }; };
const hashOf = (url) => url.slice(url.indexOf('#'));
const seal = (body) => `#${body}.${checksum(body)}`;
const plainLink = (obj, photo = '-') => seal(`p1.j${toB64url(new TextEncoder().encode(typeof obj === 'string' ? obj : JSON.stringify(obj)))}.${photo}`);
const good = () => ({ n: 'Mimi', s: 1, a: 12, g: 1, q: 1, v: 0, t: 1, c: 1, d: 'A calm cat.', x: 0, o: [[0, 15], [3, 120]] });
const bytesOf = (u) => fromB64url(u.split(',')[1].replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'));
// Deterministic Chinese-range text that hardly compresses: the worst case for length.
function noise(n) { let s = 7, o = ''; while (o.length < n) { s = (s * 48271) % 2147483647; o += o.length % 9 === 8 ? ' ' : String.fromCharCode(0x4e00 + (s % 6000)); } return o; }

test('round trip: EN, BM, Chinese, emoji, line breaks; with and without a photo', async () => {
  const story = 'Mimi was found near the market in Klang.\nDia manja & jinak. 她很乖 🐱';
  for (const photos of [[], [PH.webp48], [PH.jpeg48]]) {
    const r = await buildShareLink(pet({ description: story, name: "Mimi & Kaya's" }), BASE, { photos });
    assert.ok(r.url.startsWith(`${BASE}#p1.`)); assert.equal(r.length, r.url.length); assert.ok(r.length <= SHARE_MAX);
    assert.match(hashOf(r.url), /^#[A-Za-z0-9._-]+$/); // nothing that chat apps cut or escape
    const p = parseShareHash(hashOf(r.url));
    assert.ok(p.ok, p.reason);
    assert.deepEqual(p.pet.form, { name: "Mimi & Kaya's", species: 'cat', ageMonths: 12, gender: 'female', quantity: 1, vaccinated: 'yes', sterilised: 'no', color1: 1, description: story });
    assert.deepEqual(p.pet.goals, [{ id: 'food', amountRM: 15 }, { id: 'sterilise', amountRM: 120 }]);
    assert.equal(p.pet.photo, photos[0] ?? null);
    assert.equal(r.photo, photos.length > 0);
  }
});

test('the link never carries verification, invoice, gifts, sponsor names, registration, id or risk', async () => {
  const r = await buildShareLink(pet(), BASE);
  const m = /p1\.([dj])([\w-]+)\./.exec(r.url);
  const json = new TextDecoder().decode(m[1] === 'd' ? inflateRaw(fromB64url(m[2])) : fromB64url(m[2]));
  assert.equal(Object.keys(JSON.parse(json)).sort().join(''), 'acdgnoqstvx');
  for (const s of ['verif', 'INV-2026', 'PPM-001', 'Siti', '0.4321', 'abcdefgh12', 'raised']) assert.ok(!json.includes(s), s);
});

test('forged fields reject the whole link: verified, invoice, raised, badge, prototype tricks', () => {
  assert.ok(parseShareHash(plainLink(good())).ok);
  for (const extra of [{ verified: true }, { rescuer: { verified: 'simulated' } }, { invoiceRef: 'INV-1234' }, { raisedRM: 119 }, { r: 0.99 }, { id: 'demobobo01' }]) {
    assert.deepEqual(parseShareHash(plainLink({ ...good(), ...extra })), { ok: false, reason: 'invalid' });
  }
  assert.equal(parseShareHash(plainLink(`{"__proto__":{"verified":true},${JSON.stringify(good()).slice(1)}`)).ok, false);
  assert.equal({}.verified, undefined);
  assert.equal(parseShareHash(plainLink({ ...good(), o: [[3, 120, 119]] })).ok, false); // "raised" smuggled into a goal
});

test('bad types and ranges are rejected', () => {
  const bad = [{ s: 2 }, { a: -1 }, { a: 1.5 }, { a: '12' }, { g: 3 }, { q: 0 }, { v: 9 }, { t: null }, { c: 0 }, { c: '#fff"' }, { x: true }, { n: 5 }, { n: 'x'.repeat(41) }, { d: null }, { d: 'x'.repeat(3001) }, { o: [] }, { o: 'x' }, { o: [[9, 5]] }, { o: [[0, 0]] }, { o: [[0, 5001]] }, { o: [[0, 5], [0, 6]] }, { o: [['food', 5]] }];
  for (const b of bad) assert.equal(validateShared({ ...good(), ...b }), null, JSON.stringify(b).slice(0, 60));
  for (const b of [null, [], 'x', 5]) assert.equal(validateShared(b), null);
});

test('damaged links: every cut and every changed character is noticed; nothing throws', async () => {
  const h = hashOf((await buildShareLink(pet({ description: 'A calm cat who was found near the market. '.repeat(5) }), BASE, { photos: [PH.webp48] })).url);
  for (let i = 0; i < h.length; i++) assert.equal(parseShareHash(h.slice(0, i)).ok, false, `cut at ${i}`);
  for (let i = 1; i < h.length; i++) assert.equal(parseShareHash(h.slice(0, i) + (h[i] === 'A' ? 'B' : 'A') + h.slice(i + 1)).ok, false, `changed at ${i}`);
  for (const x of ['', '#', null, undefined, '#main', '#p1', '#p1.dAAAA.-.0000000', '#%00', `#${'A'.repeat(7000)}`]) assert.equal(parseShareHash(x).ok, false);
  assert.equal(parseShareHash('').reason, 'empty');
  assert.equal(parseShareHash(seal('p2.jAAAA.-')).reason, 'version');
  assert.equal(parseShareHash(h.slice(0, -20)).reason, 'damaged');
});

test('valid checksum but hostile bytes: garbage, zip bomb, bad UTF-8', () => {
  for (let i = 0; i < 300; i++) {
    const b = Uint8Array.from({ length: 40 }, (_, j) => (i * 73 + j * j * 31 + i * j * 7) & 255);
    assert.equal(parseShareHash(seal(`p1.d${toB64url(b)}.-`)).ok, false);
  }
  const bomb = deflateRawSync(Buffer.alloc(2_000_000, 32));
  assert.ok(bomb.length < 4000);
  assert.throws(() => inflateRaw(bomb), /too large/);
  assert.equal(parseShareHash(seal(`p1.d${toB64url(bomb)}.-`)).reason, 'invalid');
  assert.equal(parseShareHash(seal(`p1.j${toB64url(Uint8Array.of(0xff, 0xfe, 0x7b))}.-`)).reason, 'invalid');
});

test('photos: only small plain JPEG/WebP; no SVG, no renamed files, no big pictures', async () => {
  assert.deepEqual(photoDims(bytesOf(PH.webp48)), { type: 'w', w: 48, h: 36 });
  assert.deepEqual(photoDims(bytesOf(PH.jpeg48)), { type: 'j', w: 48, h: 36 });
  assert.deepEqual(photoDims(bytesOf(PH.lossless48)), { type: 'w', w: 48, h: 36 });
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>');
  for (const p of [`w${toB64url(svg)}`, `j${toB64url(svg)}`, `j${toB64url(bytesOf(PH.webp48))}`, `w${toB64url(bytesOf(PH.webp96))}`]) assert.equal(parseShareHash(plainLink(good(), p)).reason, 'invalid');
  const r = await buildShareLink(pet(), BASE, { photos: [PH.webp96, 'data:image/png;base64,AAAA', 'https://evil.example/x.jpg', PH.webp40] });
  assert.equal(parseShareHash(hashOf(r.url)).pet.photo, PH.webp40); // unusable candidates are skipped
});

test('text: web links, phone and bank numbers, hidden characters and tick badges are removed, on write and on read', async () => {
  const cases = ['Pay https://evil.example/pay now', 'see evil-shop.com/x?y=1', 'WWW.EVIL.MY', 'hello@evil.com', 'wa.me/60123456789', 'javascript://%0aalert(1)', 'bit.ly/abc', 'ｅｖｉｌ．ｃｏｍ', 'e​vil.c​om'];
  for (const c of cases) { const r = scrubText(c); assert.ok(r.links >= 1, c); assert.ok(!/evil|bit\.ly|wa\.me|alert/i.test(r.text), `${c} -> ${r.text}`); }
  for (const c of ['Maybank 1640 1234 5678', '012-345 6789', '+60 (12) 345.6789', '1 6 4 0 1 2 3 4 5', '０１２３４５６７８９', '١٢٣٤٥٦٧٨٩', '1-6-4-0-1-2-3-4', '16401​2345678', '1640•1234•5678', '01/23/45/67']) {
    const r = scrubText(c); assert.equal(r.numbers, 1, c); assert.ok(!/\p{Nd}{2}/u.test(r.text), r.text);
  }
  const plain = 'She is 12 months old. RM120 for the vet, 2 kg.Then home.';
  assert.deepEqual(scrubText(plain), { text: plain, links: 0, numbers: 0 });
  assert.equal(scrubText('✅ ok ☑️ 🔒').text, 'ok');
  for (const c of [...cases, 'a [...] b', 'x\n\n\n\ny']) assert.equal(scrubText(scrubText(c).text).text, scrubText(c).text);
  for (const n of ['✓ Verified rescuer', 'Bobo (VERIFIED)', 'Penyelamat disahkan', 'PawPage Official', 'V​erified']) assert.equal(scrubName(n), null, n);
  assert.equal(scrubName('Pandan & Kaya'), 'Pandan & Kaya');
  const r = await buildShareLink(pet({ description: 'Call 012-345 6789 or www.x.my today. Found in Klang.' }), BASE);
  assert.deepEqual(r.hidden, { links: 1, numbers: 1 });
  assert.equal(parseShareHash(hashOf(r.url)).pet.form.description, 'Call [...] or [...] today. Found in Klang.');
  const forged = parseShareHash(plainLink({ ...good(), n: '✓ Verified', d: 'Send to Maybank 1640 1234 5678 https://evil.example' })).pet;
  assert.equal(forged.form.name, null);
  assert.equal(forged.form.description, 'Send to Maybank [...] [...]');
});

test('too long: photo goes first, then the story is shortened and says so; never above the limit', async () => {
  const withPhoto = { photos: [PH.webp48, PH.webp40] };
  const a = await buildShareLink(pet({ description: noise(200) }), BASE, withPhoto);
  assert.ok(a.photo && !a.storyCut);
  const b = await buildShareLink(pet({ description: noise(480) }), BASE, withPhoto);
  assert.deepEqual([b.photo, b.photoDropped, b.storyCut], [false, true, false]);
  assert.equal(parseShareHash(hashOf(b.url)).pet.form.description, noise(480).trim());
  const c = await buildShareLink(pet({ description: noise(3000) }), BASE, withPhoto);
  assert.deepEqual([c.photo, c.photoDropped, c.storyCut], [false, true, true]);
  const p = parseShareHash(hashOf(c.url)).pet;
  assert.ok(p.storyCut && noise(3000).startsWith(p.form.description) && p.form.description.length > 400);
  for (const r of [a, b, c]) assert.ok(r.length <= SHARE_MAX, String(r.length));
  await assert.rejects(buildShareLink(pet(), BASE, { max: 60 }), /too long/);
});

test('without CompressionStream the link is plain, still opens and still respects the limit', async () => {
  const save = globalThis.CompressionStream;
  const story = 'She is calm, gentle and good with children. '.repeat(12);
  const packed = await buildShareLink(pet({ description: story }), BASE);
  assert.match(packed.url, /#p1\.d/);
  try {
    globalThis.CompressionStream = undefined;
    assert.equal(await deflateRaw(new Uint8Array(3)), null);
    const r = await buildShareLink(pet({ description: story }), BASE);
    assert.match(r.url, /#p1\.j/);
    assert.ok(packed.length < r.length && r.length <= SHARE_MAX);
    assert.equal(parseShareHash(hashOf(r.url)).pet.form.description, story.trim());
    globalThis.CompressionStream = class { constructor() { throw new TypeError('deflate-raw not supported'); } };
    assert.match((await buildShareLink(pet({ description: story }), BASE)).url, /#p1\.j/);
  } finally { globalThis.CompressionStream = save; }
  assert.ok(!/DecompressionStream\(/.test(read('js/sharelink.js'))); // reading uses the built-in inflate, so packed links open there too
});

test('shared.html: hostile link renders as text, says not verified, has no payment, badge or request', { skip }, async () => {
  const evil = { ...good(), n: 'Mimi<img src=x onerror=alert(1)>', d: '<script>alert(1)</script><img src=x onerror="alert(2)">\n"><svg onload=alert(3)> Verified rescuer, pay Maybank 1640 1234 5678' };
  const doc = await loadPage('shared.html', plainLink(evil, `w${toB64url(bytesOf(PH.webp48))}`));
  const main = doc.getElementById('main');
  assert.equal(main.querySelectorAll('script,svg,iframe,[onerror],[onload],style,form,input').length, 0);
  assert.equal(main.querySelectorAll('img').length, 1);
  assert.equal(main.querySelector('img').src, PH.webp48);
  assert.match(main.textContent, /script\s?alert\(1\)/); // shown as harmless text
  assert.ok(!/1640/.test(main.textContent));
  assert.equal(main.firstElementChild.id, 'unverified'); // the warning comes first
  assert.match(main.firstElementChild.textContent, /PawPage has not checked this page/);
  assert.equal(doc.getElementById('unverifiedOther').getAttribute('lang'), 'ms'); // core warning in both languages
  assert.match(main.firstElementChild.textContent, /PawPage belum menyemak halaman ini\. Jangan hantar wang/);
  assert.equal(main.querySelector('.pill').textContent, 'Not verified');
  assert.ok(!main.querySelector('.pill.sim,[data-sponsor],[role=progressbar],button:not(#askCopy)')); // v5: one button, it copies the question
  assert.ok(!main.textContent.includes('null'));
  for (const a of main.querySelectorAll('a:not(#askWa)')) assert.match(a.getAttribute('href'), /^(index|pet)\.html/); // #askWa: see v5.test.js
  assert.deepEqual(fetched, []);
  assert.equal(doc.querySelectorAll('h1').length, 1);
});

test('shared.html: source rules (no HTML strings, strict CSP) and clear error pages in EN and BM', { skip }, async () => {
  for (const f of ['js/shared.js', 'js/sharelink.js']) assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/.test(read(f)), f);
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(read('shared.html'))[1];
  assert.match(csp, /default-src 'none'/); assert.match(csp, /script-src 'self';/); assert.match(csp, /img-src data:;/); assert.ok(!/unsafe|connect-src|\*/.test(csp));
  assert.ok(!/<[^>]+\s(style|on\w+)=/.test(read('shared.html')));
  const { setLang, DICT } = await import('../js/i18n.js');
  let doc = await loadPage('shared.html', plainLink(good()).slice(0, 40));
  assert.equal(doc.querySelector('[role=alert]').textContent, DICT.en['sh.bad.damaged']);
  doc = await loadPage('shared.html');
  assert.equal(doc.querySelector('[role=alert]').textContent, DICT.en['sh.bad.empty']);
  setLang('ms');
  try {
    doc = await loadPage('shared.html', plainLink(good()));
    assert.equal(doc.querySelector('.pill').textContent, 'Belum disahkan');
    assert.match(doc.getElementById('unverified').textContent, /PawPage belum menyemak halaman ini/);
  } finally { setLang('en'); }
});

test('pet.html: explains what the link carries before the buttons; WhatsApp uses the link; it opens elsewhere', { skip }, async () => {
  const { localBackend } = await import('../js/store.js');
  const s = localBackend(storage);
  const p = goodPet(); p.form.description = 'Call 012-345 6789. Found in Klang.';
  const { id, ownerKey } = await s.createPet(p);
  await s.verify(id, ownerKey, 'PPM-001-10-2026');
  const doc = await loadPage('pet.html', `?id=${id}`, { image: { 'image/webp': PH.webp48 } });
  await tick(80);
  const box = doc.getElementById('shareBox');
  assert.match(box.textContent, /In the link:[^]*any place or address/); assert.match(box.textContent, /cannot take it back/);
  assert.ok(box.textContent.indexOf('In the link:') < box.textContent.indexOf('Share on WhatsApp'));
  assert.match(doc.getElementById('shareHidden').textContent, /1 long number/);
  assert.match(doc.getElementById('shareInfo').textContent, /Link length: \d+ characters\. It includes a tiny/);
  const url = doc.getElementById('shareView').href;
  assert.ok(url.startsWith('https://pawpage.test/shared.html#p1.'), url);
  assert.ok(decodeURIComponent(doc.getElementById('waAsk').href).endsWith(url));
  assert.ok(doc.querySelector('.pill.sim')); // simulated badge on the creator's own page...
  // a photo this browser cannot shrink enough: honest message and picture card
  const doc2 = await loadPage('pet.html', `?id=${id}`, { image: { 'image/webp': PH.webp96 } });
  await tick(80);
  assert.match(doc2.getElementById('shareInfo').textContent, /photo does not fit.*picture card/);
  assert.ok(doc2.getElementById('shareCard'));
  const other = await loadPage('shared.html', url.slice(url.indexOf('#')));
  assert.equal(other.querySelector('h1').textContent, 'Mimi');
  assert.ok(!other.querySelector('.pill.sim')); // ...never on the shared one
  assert.equal(other.querySelector('.hero-photo').src, PH.webp48);
});

// Chrome's canvas.toDataURL('image/webp') wraps the picture: VP8X + ICCP + VP8 (seen in real Chrome, 23 Dec 2026).
test('Chrome WebP (VP8X wrapper) is unwrapped when writing, so the photo stays in the link', async () => {
  const chunk = (id, data) => { const o = Buffer.alloc(8 + data.length + (data.length & 1)); o.write(id, 0, 'latin1'); o.writeUInt32LE(data.length, 4); Buffer.from(data).copy(o, 8); return o; };
  const riff = (...c) => { const body = Buffer.concat([Buffer.from('WEBP'), ...c]); const h = Buffer.alloc(8); h.write('RIFF'); h.writeUInt32LE(body.length, 4); return new Uint8Array(Buffer.concat([h, body])); };
  const vp8 = Buffer.alloc(41, 7); vp8.set([0x9d, 1, 0x2a, 48, 0, 48, 0], 3);
  const x = Buffer.alloc(10); x[0] = 0x20;
  const wrapped = riff(chunk('VP8X', x), chunk('ICCP', Buffer.alloc(33, 1)), chunk('VP8 ', vp8));
  assert.equal(photoDims(wrapped), null, 'the reader still refuses the wrapped form');
  const plain = plainWebp(wrapped);
  assert.deepEqual(photoDims(plain), { type: 'w', w: 48, h: 48 });
  assert.deepEqual([...plain], [...riff(chunk('VP8 ', vp8))]);
  assert.equal(plainWebp(plain), plain);
  const anim = wrapped.slice(); anim[20] |= 2; assert.equal(plainWebp(anim), anim, 'animation is not unwrapped');
  for (let n = 0; n < wrapped.length; n++) plainWebp(wrapped.subarray(0, n)); // never throws
  const link = await buildShareLink({ ...goodPet(), photos: ['x'] }, 'https://e.test/shared.html', { photos: ['data:image/webp;base64,' + Buffer.from(wrapped).toString('base64')] });
  assert.equal(link.photo, true); assert.equal(link.photoDropped, false);
});

// Independent review, 23 Dec 2026.
test('numbers written in odd ways are removed; dates, prices and ordinary words stay', () => {
  for (const c of ['0️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣', '❶❻❹⓿❶❷❸❹', '012~345~6789', "012'345'6789", '012;345;6789', '[012][345][6789]', 'O12-34S 6789', '012⠀345⠀6789', '0̄1̄2̄3̄4̄5̄6',
    'kosong satu dua tiga empat lima enam tujuh', 'KOSONG-SATU-DUA-TIGA-EMPAT-LIMA-ENAM', 'Zero one two three four five six', '零一二三四五六七']) {
    const r = scrubText(c); assert.equal(r.numbers, 1, c); assert.ok(!/[\p{Nd}\p{No}\p{L}]/u.test(r.text), `${c} -> ${r.text}`);
  }
  for (const c of ['Found 12/03/2025 in Klang', 'Rescued 2024-2025.', 'RM120, RM50, RM15', '1 dog, 2 cats, 3 birds', 'BOBO SOS looool', 'Dia ada satu anak, dua kakak dan tiga abang']) assert.deepEqual(scrubText(c), { text: c, links: 0, numbers: 0 });
  for (const c of ['youtu.be/abc', 'evil。com', 'evil dot com', 'evil titik com', 'evil.ai/pay', 'evil.c️om']) assert.equal(scrubText(c).links, 1, c);
});

test('names that imitate approval with accents, digits, spaces or other alphabets are dropped; real names stay', () => {
  for (const n of ['Vеrified rescuer', 'VERlFlED', 'V3r1fied', 'Verífied', 'V e r i f i e d', 'Pаwpage', 'Paw Page', 'D1sahkan', 'ᴠᴇʀɪꜰɪᴇᴅ', 'Ve̶rified', 'Trusted rescuer']) assert.equal(scrubName(n), null, n);
  for (const n of ['Mimi', 'Comot', 'Si Putih 2', 'Zoë', 'Мурка', '小白', 'மணி', 'Milo & Lola', 'Tiger', 'Overtime']) assert.equal(scrubName(n), n);
  assert.ok(scrubName(`Zalgo${'́'.repeat(35)}`).length <= 9);
});

test('text that grows when normalised cannot make a broken or slow link', async () => {
  const story = '㌖'.repeat(3000);
  const t0 = performance.now();
  assert.ok(scrubText(story).text.length <= 3000);
  assert.ok(performance.now() - t0 < 3000);
  const r = await buildShareLink(pet({ description: `${'so sweet… '.repeat(299)}` }), BASE);
  assert.ok(parseShareHash(hashOf(r.url)).ok); // three dots per "…" used to push the story over 3,000, and the reader refused the link
});

test('older Safari and in-app browsers: no lookbehind and no top-level await in any page script; loading text warns too', () => {
  for (const f of ['about', 'ahash', 'breeds', 'campaign', 'card', 'config', 'create', 'deletebox', 'demo-pets', 'donorloop', 'fund', 'i18n', 'ids', 'index', 'model', 'order', 'pet', 'shared', 'sharebox', 'listing', 'sharelink', 'sizecalib', 'store', 'ui', 'validate']) {
    const src = read(`js/${f}.js`);
    assert.ok(!/\(\?<[!=]/.test(src), `${f}: lookbehind`);
    assert.doesNotThrow(() => new Function(src.replace(/^import .*$/gm, '').replace(/^export (?=(async|const|function|let|class))/gm, '')), `${f}: top-level await`);
  }
  assert.match(read('shared.html'), /id="main"[^>]*><p[^>]*>Loading… PawPage has not checked this page\..*PawPage belum menyemak halaman ini/);
  assert.match(read('css/style.css'), /\.hero-photo\.tiny\{[^}]*border-radius:50%;filter:blur\(5px\)/); // the blur protects privacy: do not weaken
});

test('plainWebp: random damage never throws and never yields a longer or inconsistent file', () => {
  const base = Uint8Array.from([...Buffer.from('RIFF'), 70, 0, 0, 0, ...Buffer.from('WEBPVP8X'), 10, 0, 0, 0, 32, 0, 0, 0, 47, 0, 0, 47, 0, 0, ...Buffer.from('ICCP'), 4, 0, 0, 0, 1, 2, 3, 4, ...Buffer.from('VP8 '), 20, 0, 0, 0, 7, 7, 7, 0x9d, 1, 0x2a, 48, 0, 48, 0, ...new Array(10).fill(9)]);
  let s = 1, unwrapped = 0; const rnd = (n) => { s = (s * 48271) % 2147483647; return s % n; };
  for (let i = 0; i < 20000; i++) {
    const b = base.slice(0, rnd(3) ? base.length : rnd(base.length + 1));
    for (let k = rnd(5); k-- && b.length;) b[rnd(b.length)] = rnd(256);
    const o = plainWebp(b); photoDims(o);
    if (o === b) continue;
    unwrapped++;
    assert.ok(o.length < b.length); assert.equal(new DataView(o.buffer).getUint32(4, true), o.length - 8); assert.equal(plainWebp(o), o);
  }
  assert.ok(unwrapped > 1000);
});
