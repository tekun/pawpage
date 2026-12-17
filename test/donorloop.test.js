// Donor loop: sponsor wall, templated milestone updates, WhatsApp text (EN/BM), cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wallName, sponsorWall, updateOptions, validateUpdate, applyUpdate, updateText, whatsappText, whatsappUrl, nextGoal } from '../js/donorloop.js';
import { applyGift } from '../js/campaign.js';
import { DICT } from '../js/i18n.js';
import { drawCard, drawUpdateCard, CARD_H } from '../js/card.js';
import { localBackend } from '../js/store.js';
import { publicPet } from '../js/ids.js';
import { handle } from '../worker/worker.js';
import { goodPet } from './helpers.js';

const tr = (lang) => (k, v = {}) => (DICT[lang][k] ?? k).replace(/\{(\w+)\}/g, (m, x) => (x in v ? String(v[x]) : m));
const en = tr('en'), ms = tr('ms');
const pet0 = () => ({ id: 'abcdefgh12', ...goodPet(), gifts: [], giftCount: 0, matchedRM: 0, goals: goodPet().goals.map((g) => ({ ...g, raisedRM: 0, medical: g.id !== 'food' })) });
const give = (p, goalId, amountRM, name, ts = 1) => applyGift(p, { goalId, amountRM, method: 'sim-qr', displayName: name }, ts).pet;

test('wallName: first name + last initial, never the full name', () => {
  assert.equal(wallName('siti aminah binti ali'), 'Siti A.');
  assert.equal(wallName('Ahmad'), 'Ahmad');
  assert.equal(wallName('  lee   wei ming '), 'Lee M.');
  assert.equal(wallName('Siti A.'), 'Siti A.'); // idempotent
  assert.equal(wallName('Zoë Ñúñez'), 'Zoë Ñ.');
  assert.equal(wallName('Mei Ling mei@mail.com 0123456789'), 'Mei L.'); // emails, digits and symbols dropped
  for (const x of ['', '   ', null, undefined, 'A kind person', '1234 !!']) assert.equal(wallName(x), null);
});

test('sponsorWall: unique names, repeat givers counted, anonymous only counted', () => {
  let p = pet0();
  p = give(p, 'sterilise', 5, 'Siti Aminah', 1);
  p = give(p, 'sterilise', 5, 'siti aminah', 2);
  p = give(p, 'sterilise', 5, null, 3);
  p = give(p, 'sterilise', 5, 'Raj Kumar', 4);
  const w = sponsorWall(p);
  assert.deepEqual(w.named, [{ name: 'Siti A.', gifts: 2 }, { name: 'Raj K.', gifts: 1 }]);
  assert.equal(w.anonymous, 1);
  assert.ok(!JSON.stringify(w).includes('Aminah'));
  // the public view never carries the full name either
  assert.ok(!JSON.stringify(publicPet(p).gifts).includes('Aminah'));
  assert.ok(!JSON.stringify(publicPet(p).gifts).includes('Kumar'));
});

test('milestone updates unlock only on funded goals, once per kind', () => {
  let p = pet0();
  assert.deepEqual(updateOptions(p), []);
  assert.match(validateUpdate({ goalId: 'food', kind: 'done' }, p).errors.join(), /fully funded/);
  p = give(p, 'food', 15, 'Mei');
  assert.deepEqual(updateOptions(p), [{ goalId: 'food', kind: 'thanks' }, { goalId: 'food', kind: 'done' }]);
  assert.match(validateUpdate({ goalId: 'food', kind: 'free text!' }, p).errors.join(), /kind/);
  assert.match(validateUpdate({ goalId: 'nope', kind: 'done' }, p).errors.join(), /unknown goal/);
  const v = validateUpdate({ goalId: 'food', kind: 'done', text: '<script>' }, p);
  assert.deepEqual(v.value, { goalId: 'food', kind: 'done' }); // extra fields are dropped: templates only
  p = applyUpdate(p, v.value, 50);
  assert.equal(p.updates.length, 1);
  assert.match(validateUpdate({ goalId: 'food', kind: 'done' }, p).errors.join(), /already posted/);
  assert.deepEqual(updateOptions(p), [{ goalId: 'food', kind: 'thanks' }]);
  assert.equal(updateText(p.updates[0], p, en), "Mimi's food for the week is bought. Thank you, sponsors!");
  assert.equal(updateText(p.updates[0], p, ms), 'Makanan Mimi untuk seminggu sudah dibeli. Terima kasih, para penaja!');
});

test('WhatsApp text: EN and BM, amount left, link, demo note; wa.me link is encoded', () => {
  let p = pet0();
  p = give(p, 'sterilise', 20, 'Mei'); // +20 matched -> RM40 of RM135
  const url = 'https://pawpage.test/pet.html?id=abcdefgh12';
  assert.equal(nextGoal(p).id, 'food'); // closest to completion
  const a = whatsappText(p, { kind: 'ask', url }, en);
  assert.equal(a, 'Mimi is waiting at a shelter and needs food for one week: RM15 still needed (RM40 of RM135 raised). Even RM5 helps. (PawPage demo: payments are simulated) ' + url);
  const b = whatsappText(p, { kind: 'ask', url }, ms);
  assert.match(b, /^Mimi sedang menunggu di pusat perlindungan dan memerlukan makanan untuk seminggu: RM15 lagi diperlukan/);
  assert.match(b, /bayaran simulasi/);
  assert.ok(b.endsWith(url));
  const g = whatsappText(p, { kind: 'gave', amountRM: 20, goalId: 'sterilise', url }, en);
  assert.match(g, /^I just sponsored Mimi \(sterilisation, RM20\)\. RM95 is still needed\./);
  p = give(p, 'food', 15, null);
  p = applyUpdate(p, { goalId: 'food', kind: 'done' }, 9);
  assert.match(whatsappText(p, { kind: 'update', url }, en), /^Good news: Mimi's food for the week is bought\. Thank you, sponsors! Next: sterilisation, RM80 to go\./);
  assert.match(whatsappText(p, { kind: 'update', url }, ms), /^Berita baik: Makanan Mimi/);
  for (const s of [a, b, g]) assert.ok(s.length < 300, s.length);
  const w = whatsappUrl(b);
  assert.ok(w.startsWith('https://wa.me/?text='));
  assert.equal(decodeURIComponent(w.slice('https://wa.me/?text='.length)), b);
  assert.ok(!/[ &#?]/.test(w.slice(20)));
});

function fakeCtx() {
  const texts = [];
  return {
    texts, fillText: (s, x, y) => texts.push({ s, y }), measureText: (s) => ({ width: s.length * 24 }),
    fillRect() {}, save() {}, restore() {}, beginPath() {}, clip() {}, rect() {}, drawImage() {}, set fillStyle(v) {}, set font(v) {}, set textAlign(v) {},
  };
}

test('cards: the sponsor card carries the latest update; the update card thanks sponsors by first name', () => {
  let p = give(pet0(), 'food', 15, 'Siti Aminah');
  p = applyUpdate(p, { goalId: 'food', kind: 'done' }, 9);
  const c1 = fakeCtx();
  drawCard(c1, publicPet(p), null, 15, 'Food for one week', en);
  const all1 = c1.texts.map((x) => x.s).join(' ');
  assert.match(all1, /✓ Mimi's food for the week/);
  const c2 = fakeCtx();
  drawUpdateCard(c2, publicPet(p), null, p.updates[0], ms);
  const all2 = c2.texts.map((x) => x.s).join(' ');
  assert.match(all2, /Berita terkini/);
  assert.match(all2, /Terima kasih kepada Siti A\./);
  assert.ok(!all2.includes('Aminah'));
  // nothing overlaps the footer lines
  for (const c of [c1, c2]) {
    const footerY = CARD_H - 130;
    for (const x of c.texts) if (x.y < footerY) assert.ok(x.y < footerY - 50, `text at ${x.y}: ${x.s}`);
  }
});

test('stores: only the page creator can post an update (local backend and Worker)', async () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const s = localBackend(storage, () => 1000);
  const { id, ownerKey } = await s.createPet(goodPet());
  await assert.rejects(s.postUpdate(id, ownerKey, { goalId: 'food', kind: 'done' }), /fully funded/);
  await s.sponsor(id, { goalId: 'food', amountRM: 15, method: 'sim-qr', displayName: 'Siti Aminah' });
  await assert.rejects(s.postUpdate(id, 'wrong-key', { goalId: 'food', kind: 'done' }), /only the page creator/);
  const r = await s.postUpdate(id, ownerKey, { goalId: 'food', kind: 'done' });
  assert.equal(r.pet.updates[0].kind, 'done');
  assert.equal(r.pet.gifts[0].name, 'Siti A.');

  const kv = new Map(); let writes = 0;
  const env = { PETS: { async get(k) { return kv.get(k)?.value ?? null; }, async put(k, value, o = {}) { writes++; kv.set(k, { value, metadata: o.metadata }); }, async list({ prefix }) { return { keys: [...kv].filter(([k]) => k.startsWith(prefix)).map(([name, v]) => ({ name, metadata: v.metadata })), list_complete: true }; } } };
  const rq = (path, body) => new Request(`https://api.test${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': `10.9.0.${writes + 1}` }, body: JSON.stringify(body) });
  const c = await (await handle(rq('/api/pets', goodPet()), env, 1)).json();
  let res = await handle(rq(`/api/pets/${c.id}/update`, { ownerKey: c.ownerKey, goalId: 'food', kind: 'done' }), env, 2);
  assert.equal(res.status, 400);
  await handle(rq(`/api/pets/${c.id}/sponsor`, { goalId: 'food', amountRM: 15, method: 'sim-qr' }), env, 3);
  res = await handle(rq(`/api/pets/${c.id}/update`, { ownerKey: 'nope', goalId: 'food', kind: 'done' }), env, 4);
  assert.equal(res.status, 403);
  const before = writes;
  res = await handle(rq(`/api/pets/${c.id}/update`, { ownerKey: c.ownerKey, goalId: 'food', kind: 'thanks' }), env, 5);
  assert.equal(res.status, 200);
  assert.equal(writes - before, 1); // one KV write per update
  assert.equal((await res.json()).pet.updates[0].kind, 'thanks');
});
