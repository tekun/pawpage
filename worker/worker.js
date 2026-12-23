// PawPage API on Cloudflare Workers + KV. NOT deployed; see wrangler.toml.
//   POST /api/pets               create a sponsor page            (1 KV write)
//   GET  /api/pets               list cards (from KV key metadata, cached 60 s)
//   GET  /api/pets/:id           read one page                     (1 KV read)
//   POST /api/pets/:id/sponsor   record a SIMULATED gift            (1 KV read + 1 KV write)
//   POST /api/pets/:id/verify    SIMULATED rescuer verification     (1 KV read + 1 KV write)
//   POST /api/pets/:id/update    templated milestone update, owner only (1 KV read + 1 KV write)
// KV free tier allows 1,000 writes/day, so every action is a single write to the pet's own key:
// gifts are aggregated into the pet record, the duplicate-photo index lives in key metadata,
// and rate limits live in memory.
import { validatePet, validateGift, isPetId } from '../js/validate.js';
import { applyGift } from '../js/campaign.js';
import { validateUpdate, applyUpdate } from '../js/donorloop.js';
import { findNearDuplicates } from '../js/ahash.js';
import { randomId, sha256Hex, publicPet, indexEntry } from '../js/ids.js';
import { LIMITS } from '../js/config.js';
import { nameRefused } from '../js/sharelink.js';
import { createRateLimiter } from './ratelimit.js';

const writeLimiter = createRateLimiter({ limit: 6, windowMs: 60_000 });
const readLimiter = createRateLimiter({ limit: 120, windowMs: 60_000 });
let indexCache = { at: 0, entries: null };

function json(body, status = 200, env = {}, extra = {}) {
  return new Response(status === 204 ? null : JSON.stringify(body), { // 204 may not have a body
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': env.ALLOWED_ORIGIN || '*',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'content-type',
      'x-content-type-options': 'nosniff',
      ...extra,
    },
  });
}

async function readBody(req) {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > LIMITS.bodyMax) return { error: 'body too large' };
  const text = await req.text();
  if (text.length > LIMITS.bodyMax) return { error: 'body too large' };
  try { return { data: JSON.parse(text) }; } catch { return { error: 'invalid JSON' }; }
}

async function loadIndex(env, now) {
  if (indexCache.entries && now - indexCache.at < 60_000) return indexCache.entries;
  const entries = [];
  let cursor;
  do {
    const page = await env.PETS.list({ prefix: 'pet:', cursor });
    for (const k of page.keys) if (k.metadata) entries.push(k.metadata);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor && entries.length < 5000);
  indexCache = { at: now, entries };
  return entries;
}

async function putPet(env, id, pet) {
  await env.PETS.put(`pet:${id}`, JSON.stringify(pet), { metadata: indexEntry(id, pet) });
  if (indexCache.entries) {
    indexCache.entries = indexCache.entries.filter((e) => e.id !== id);
    indexCache.entries.push(indexEntry(id, pet));
  }
}

export async function handle(req, env, now = Date.now()) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return json({}, 204, env);
  const ip = req.headers.get('cf-connecting-ip') || 'unknown';
  const parts = url.pathname.replace(/\/+$/, '').split('/').filter(Boolean); // api, pets, :id, action
  if (parts[0] !== 'api' || parts[1] !== 'pets' || parts.length > 4) return json({ error: 'not found' }, 404, env);

  const limiter = req.method === 'GET' ? readLimiter : writeLimiter;
  const rl = limiter(ip, now);
  if (!rl.ok) return json({ error: 'too many requests' }, 429, env, { 'retry-after': String(rl.retryAfter) });

  const id = parts[2];
  const action = parts[3];
  if (id !== undefined && !isPetId(id)) return json({ error: 'bad id' }, 400, env);

  if (req.method === 'GET' && !id) {
    const entries = await loadIndex(env, now);
    return json({ pets: entries.map(({ h, ...e }) => e).slice(0, 200) }, 200, env);
  }
  if (req.method === 'GET' && id && !action) {
    const raw = await env.PETS.get(`pet:${id}`);
    if (!raw) return json({ error: 'not found' }, 404, env);
    return json({ pet: publicPet(JSON.parse(raw)) }, 200, env);
  }
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405, env);

  const body = await readBody(req);
  if (body.error) return json({ error: body.error }, body.error === 'body too large' ? 413 : 400, env);

  if (!id) {
    const v = validatePet(body.data);
    if (!v.ok) return json({ error: 'invalid', details: v.errors }, 400, env);
    if (nameRefused(v.value.form.name)) return json({ error: 'invalid', details: ['name must not claim a check, an organisation or an amount of money'] }, 400, env);
    const entries = await loadIndex(env, now);
    const warnings = [];
    v.value.photoHashes.forEach((h, i) => {
      const matches = findNearDuplicates(h, entries.flatMap((e) => (e.h || []).map((hash) => ({ id: e.id, hash }))));
      if (matches.length) warnings.push({ photo: i, message: 'This photo looks very similar to one already on PawPage.', matches: matches.slice(0, 3) });
    });
    const newId = randomId(10);
    const ownerKey = randomId(24);
    const pet = { id: newId, ...v.value, createdAt: now, updatedAt: now, giftCount: 0, matchedRM: 0, gifts: [], rescuer: { verified: false }, duplicateWarnings: warnings.length, ownerKeyHash: await sha256Hex(ownerKey) };
    await putPet(env, newId, pet);
    return json({ id: newId, ownerKey, warnings }, 201, env);
  }

  const raw = await env.PETS.get(`pet:${id}`);
  if (!raw) return json({ error: 'not found' }, 404, env);
  const pet = JSON.parse(raw);

  if (action === 'sponsor') {
    const v = validateGift(body.data, pet);
    if (!v.ok) return json({ error: 'invalid', details: v.errors }, 400, env);
    const { pet: next, matched } = applyGift(pet, v.value, now);
    await putPet(env, id, next);
    return json({ ok: true, simulated: true, matchedRM: matched, pet: publicPet(next) }, 200, env);
  }
  if (action === 'verify') {
    const d = body.data || {};
    if (typeof d.ownerKey !== 'string' || (await sha256Hex(d.ownerKey)) !== pet.ownerKeyHash) return json({ error: 'forbidden' }, 403, env);
    if (typeof d.registration !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 ./-]{3,40}$/.test(d.registration)) return json({ error: 'invalid', details: ['registration number required'] }, 400, env);
    pet.rescuer = { verified: 'simulated', registration: d.registration.trim(), at: now };
    pet.updatedAt = now;
    await putPet(env, id, pet);
    return json({ ok: true, simulated: true, pet: publicPet(pet) }, 200, env);
  }
  if (action === 'update') {
    const d = body.data || {};
    if (typeof d.ownerKey !== 'string' || (await sha256Hex(d.ownerKey)) !== pet.ownerKeyHash) return json({ error: 'forbidden' }, 403, env);
    const v = validateUpdate(d, pet);
    if (!v.ok) return json({ error: 'invalid', details: v.errors }, 400, env);
    const next = applyUpdate(pet, v.value, now);
    await putPet(env, id, next);
    return json({ ok: true, pet: publicPet(next) }, 200, env);
  }
  return json({ error: 'not found' }, 404, env);
}

export default {
  fetch(req, env) {
    return handle(req, env).catch(() => json({ error: 'server error' }, 500, env));
  },
};
