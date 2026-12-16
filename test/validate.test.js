import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePet, validateGift, isPetId } from '../js/validate.js';
import { applyGift, suggestedGift, totals } from '../js/campaign.js';
import { createRateLimiter } from '../worker/ratelimit.js';
import { goodPet } from './helpers.js';


test('valid pet passes and is normalised', () => {
  const r = validatePet(goodPet());
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.equal(r.value.goals[1].invoiceRef, 'INV-2026-0042');
  assert.equal(r.value.goals[0].raisedRM, 0);
});

test('medical goal without vet invoice reference is rejected', () => {
  const p = goodPet(); delete p.goals[1].invoiceRef;
  const r = validatePet(p);
  assert.ok(!r.ok);
  assert.match(r.errors.join(), /vet invoice/);
});

test('bad enums, ranges, unknown goals and oversized fields are rejected', () => {
  const p = goodPet();
  p.form.species = 'horse'; p.form.ageMonths = -1; p.form.description = 'x'.repeat(3001);
  p.goals.push({ id: 'yacht', amountRM: 10 });
  p.photos = ['data:text/html;base64,AAAA']; p.risk = 2;
  const r = validatePet(p);
  assert.ok(!r.ok);
  for (const re of [/species/, /ageMonths/, /description/, /unknown goal/, /photos/, /risk/]) assert.match(r.errors.join('|'), re);
  assert.ok(!validatePet(null).ok);
  assert.ok(!validatePet([]).ok);
});

test('photo hashes must match photos one to one', () => {
  const p = goodPet(); p.photoHashes = [];
  assert.match(validatePet(p).errors.join(), /photoHashes/);
});

test('names are cleaned of markup characters', () => {
  const p = goodPet(); p.form.name = '<b>Mimi</b>';
  assert.equal(validatePet(p).value.form.name, 'bMimi/b');
});

test('gift validation: amount, remaining, simulated method only', () => {
  const pet = { goals: [{ id: 'food', amountRM: 15, raisedRM: 10 }] };
  assert.ok(validateGift({ goalId: 'food', amountRM: 5, method: 'sim-qr' }, pet).ok);
  assert.match(validateGift({ goalId: 'food', amountRM: 6, method: 'sim-qr' }, pet).errors.join(), /left/);
  assert.match(validateGift({ goalId: 'food', amountRM: 1.5, method: 'sim-qr' }, pet).errors.join(), /whole/);
  assert.match(validateGift({ goalId: 'food', amountRM: 1, method: 'real-card' }, pet).errors.join(), /simulated/);
  assert.match(validateGift({ goalId: 'nope', amountRM: 1, method: 'sim-card' }, pet).errors.join(), /unknown goal/);
});

test('gift is aggregated into the pet record with a 1:1 capped match', () => {
  const pet = { goals: [{ id: 'sterilise', amountRM: 120, raisedRM: 0 }], gifts: [] };
  const { pet: a, matched } = applyGift(pet, { goalId: 'sterilise', amountRM: 30, method: 'sim-qr' }, 1, { enabled: true, ratio: 1, capRM: 40 });
  assert.equal(matched, 30);
  assert.equal(a.goals[0].raisedRM, 60);
  const { pet: b, matched: m2 } = applyGift(a, { goalId: 'sterilise', amountRM: 30, method: 'sim-qr' }, 2, { enabled: true, ratio: 1, capRM: 40 });
  assert.equal(m2, 10); // cap reached
  assert.equal(b.goals[0].raisedRM, 100);
  assert.equal(b.giftCount, 2);
  assert.equal(pet.goals[0].raisedRM, 0); // input untouched
  assert.deepEqual(totals(b), { target: 120, raised: 100, pct: 83 });
});

test('suggested gift is the median of past gifts, capped by what is left', () => {
  const goal = { id: 'sterilise', amountRM: 120, raisedRM: 0 };
  assert.equal(suggestedGift({ gifts: [] }, goal), 15);
  assert.equal(suggestedGift({ gifts: [{ amountRM: 10 }, { amountRM: 50 }, { amountRM: 20 }] }, goal), 20);
  assert.equal(suggestedGift({ gifts: [{ amountRM: 10 }, { amountRM: 20 }] }, goal), 15);
  assert.equal(suggestedGift({ gifts: [{ amountRM: 100 }] }, { amountRM: 15, raisedRM: 10 }), 5);
});

test('pet ids', () => {
  assert.ok(isPetId('abc123defg'));
  assert.ok(!isPetId('../etc'));
  assert.ok(!isPetId('ABC123DEFG'));
});

test('rate limiter blocks after the limit and resets next window', () => {
  const rl = createRateLimiter({ limit: 2, windowMs: 1000 });
  assert.ok(rl('ip', 0).ok);
  assert.ok(rl('ip', 10).ok);
  const r = rl('ip', 20);
  assert.ok(!r.ok);
  assert.equal(r.retryAfter, 1);
  assert.ok(rl('other', 20).ok);
  assert.ok(rl('ip', 1000).ok);
});
