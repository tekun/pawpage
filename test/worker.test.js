import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../worker/worker.js';
import { localBackend } from '../js/store.js';
import { goodPet } from './helpers.js';

function fakeKV() {
  const m = new Map();
  let writes = 0;
  return {
    m, get writes() { return writes; },
    async get(k) { return m.has(k) ? m.get(k).value : null; },
    async put(k, value, opts = {}) { writes++; m.set(k, { value, metadata: opts.metadata }); },
    async list({ prefix }) { return { keys: [...m].filter(([k]) => k.startsWith(prefix)).map(([name, v]) => ({ name, metadata: v.metadata })), list_complete: true }; },
  };
}
let ipN = 0;
const req = (method, path, body, ip = `10.0.0.${++ipN}`) => new Request(`https://api.test${path}`, { method, headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });

test('worker: create, read, sponsor, duplicate warning, one KV write per action', async () => {
  const env = { PETS: fakeKV() };
  let r = await handle(req('POST', '/api/pets', goodPet()), env, 1000);
  assert.equal(r.status, 201);
  const { id, ownerKey, warnings } = await r.json();
  assert.deepEqual(warnings, []);
  assert.equal(env.PETS.writes, 1);

  r = await handle(req('GET', `/api/pets/${id}`), env, 1001);
  const { pet } = await r.json();
  assert.equal(pet.form.name, 'Mimi');
  assert.equal(pet.ownerKeyHash, undefined);

  r = await handle(req('POST', `/api/pets/${id}/sponsor`, { goalId: 'food', amountRM: 5, method: 'sim-card' }), env, 1002);
  const s = await r.json();
  assert.equal(s.simulated, true);
  assert.equal(s.pet.goals[0].raisedRM, 10); // 5 + 1:1 match
  assert.equal(env.PETS.writes, 2);

  const dup = goodPet(); dup.photoHashes = ['0f0f0f0f0f0f0f0e'];
  r = await handle(req('POST', '/api/pets', dup), env, 70_000); // after the 60 s index cache
  assert.equal(r.status, 201);
  const w = (await r.json()).warnings;
  assert.equal(w.length, 1);
  assert.equal(w[0].matches[0].id, id);

  r = await handle(req('POST', `/api/pets/${id}/verify`, { ownerKey: 'wrong', registration: 'PPM-001-10-2026' }), env, 70_001);
  assert.equal(r.status, 403);
  r = await handle(req('POST', `/api/pets/${id}/verify`, { ownerKey, registration: 'PPM-001-10-2026' }), env, 70_002);
  assert.equal((await r.json()).pet.rescuer.verified, 'simulated');
});

test('worker: rejects invalid input, bad ids, big bodies and floods', async () => {
  const env = { PETS: fakeKV() };
  const bad = goodPet(); bad.goals[1].invoiceRef = '';
  let r = await handle(req('POST', '/api/pets', bad), env);
  assert.equal(r.status, 400);
  assert.match((await r.json()).details.join(), /vet invoice/);
  assert.equal((await handle(req('GET', '/api/pets/..%2Fx'), env)).status, 400);
  assert.equal((await handle(req('POST', '/api/pets', 'x'.repeat(500_000)), env)).status, 413);
  assert.equal((await handle(req('POST', '/api/pets', '{oops'), env)).status, 400);
  assert.equal(env.PETS.writes, 0);
  const codes = [];
  for (let i = 0; i < 8; i++) codes.push((await handle(req('POST', '/api/pets', '{}', '9.9.9.9'), env, 5000)).status);
  assert.deepEqual(codes.slice(-2), [429, 429]);
});

test('local store backend: create, list, sponsor, verify', async () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const s = localBackend(storage, () => 42);
  const { id, ownerKey } = await s.createPet(goodPet());
  assert.equal(s.ownerKey(id), ownerKey);
  const again = await s.createPet(goodPet());
  assert.equal(again.warnings.length, 1);
  const list = await s.listPets();
  assert.ok(list.length >= 7); // 2 created + 5 demo
  const res = await s.sponsor(id, { goalId: 'sterilise', amountRM: 20, method: 'sim-qr', displayName: 'Ana' });
  assert.equal(res.pet.goals[1].raisedRM, 40);
  await assert.rejects(s.sponsor(id, { goalId: 'sterilise', amountRM: 500, method: 'sim-qr' }));
  await assert.rejects(s.verify(id, 'nope', 'PPM-1234'));
  assert.equal((await s.verify(id, ownerKey, 'PPM-1234')).pet.rescuer.verified, 'simulated');
  const demo = await s.sponsor('demobobo01', { goalId: 'food', amountRM: 5, method: 'sim-qr' });
  assert.equal(demo.pet.goals[0].raisedRM, 10);
});
