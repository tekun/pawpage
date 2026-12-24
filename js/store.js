// PawPage persistence. Two backends with one interface:
//   local  - localStorage in this browser (default; demo)
//   worker - Cloudflare Worker + KV (worker/worker.js), when API_BASE is set in js/config.js
import { validatePet, validateGift, isPetId } from './validate.js';
import { applyGift } from './campaign.js';
import { validateUpdate, applyUpdate } from './donorloop.js';
import { findNearDuplicates } from './ahash.js';
import { randomId, sha256Hex, publicPet, indexEntry } from './ids.js';
import { DEMO_PETS } from './demo-pets.js';
import { isSize } from './sizecalib.js';

const K = { pet: (id) => `pawpage:pet:${id}`, index: 'pawpage:index', owner: (id) => `pawpage:owner:${id}` };

/**
 * localStorage that never throws. Some in-app browsers block it (an error, or null), and it can be full. Then what is
 * written stays in memory until the tab closes, and `temporary` says so. The share link needs no storage.
 */
export function safeStorage(get = () => globalThis.localStorage) {
  const mem = new Map();
  let real = null;
  try { real = get(); } catch { /* blocked */ }
  return {
    temporary: false,
    getItem(k) { if (mem.has(k)) return mem.get(k); try { return real.getItem(k); } catch { return null; } },
    setItem(k, v) {
      if (!this.temporary) { try { real.setItem(k, v); return; } catch { this.temporary = true; } }
      mem.set(k, String(v));
    },
    removeItem(k) { mem.delete(k); try { real.removeItem(k); } catch { /* blocked: getItem still tells what is there */ } },
  };
}

export function localBackend(storage = safeStorage(), now = () => Date.now()) {
  const read = (k, d) => { try { const v = storage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const write = (k, v) => storage.setItem(k, JSON.stringify(v));
  const index = () => read(K.index, []);
  const demo = (id) => DEMO_PETS.find((p) => p.id === id);
  const save = (pet) => {
    write(K.pet(pet.id), pet);
    write(K.index, [...index().filter((e) => e.id !== pet.id), indexEntry(pet.id, pet)]);
  };
  const fail = (errors) => { const e = new Error(errors.join('; ')); e.details = errors; throw e; };

  return {
    kind: 'local',
    get temporary() { return storage.temporary === true; },
    async createPet(input) {
      const v = validatePet(input);
      if (!v.ok) fail(v.errors);
      const entries = index().flatMap((e) => (e.h || []).map((hash) => ({ id: e.id, hash })));
      const warnings = [];
      v.value.photoHashes.forEach((h, i) => {
        const matches = findNearDuplicates(h, entries);
        if (matches.length) warnings.push({ photo: i, message: 'This photo looks very similar to one already on PawPage.', matches: matches.slice(0, 3) });
      });
      const id = randomId(10), ownerKey = randomId(24), t = now();
      const pet = { id, ...v.value, createdAt: t, updatedAt: t, giftCount: 0, matchedRM: 0, gifts: [], rescuer: { verified: false }, duplicateWarnings: warnings.length, ownerKeyHash: await sha256Hex(ownerKey) };
      try { save(pet); } catch { fail(['browser storage is full: use fewer or smaller photos']); }
      write(K.owner(id), ownerKey);
      return { id, ownerKey, warnings };
    },
    async getPet(id) {
      if (!isPetId(id)) return null;
      const p = read(K.pet(id), null) || demo(id);
      return p ? publicPet(p) : null;
    },
    async listPets() {
      const local = index().map((e) => read(K.pet(e.id), null)).filter(Boolean);
      const ids = new Set(local.map((p) => p.id));
      return [...local, ...DEMO_PETS.filter((p) => !ids.has(p.id))].map(publicPet);
    },
    async sponsor(id, gift) {
      const pet = read(K.pet(id), null) || demo(id);
      if (!pet) fail(['not found']);
      const v = validateGift(gift, pet);
      if (!v.ok) fail(v.errors);
      const { pet: next, matched } = applyGift(pet, v.value, now());
      save(next);
      return { ok: true, simulated: true, matchedRM: matched, pet: publicPet(next) };
    },
    ownerKey(id) { return read(K.owner(id), null); },
    /** Every page stored here was made in this browser; the invented examples are part of the site. */
    canDelete(id) { return isPetId(id) && !demo(id) && read(K.pet(id), null) !== null; },
    /** Removes the page with its photos, simulated gifts and totals, its photo fingerprints and its maker key. */
    async deletePet(id) {
      if (!this.canDelete(id)) fail(['not found']);
      storage.removeItem(K.pet(id)); storage.removeItem(K.owner(id));
      write(K.index, index().filter((e) => e.id !== id));
      if (storage.getItem(K.pet(id)) !== null) fail(['not deleted']);
    },
    /** Answer to "how many pets have you listed?", also when it is given or changed after the page was made. */
    async setListed(id, size) {
      const pet = read(K.pet(id), null);
      if (!pet) return;
      if (isSize(size)) pet.listed = size; else delete pet.listed;
      save(pet);
    },
    async verify(id, ownerKey, registration) {
      const pet = read(K.pet(id), null);
      if (!pet || (await sha256Hex(ownerKey || '')) !== pet.ownerKeyHash) fail(['only the page creator can request verification']);
      if (!/^[A-Za-z0-9][A-Za-z0-9 ./-]{3,40}$/.test(registration || '')) fail(['registration number required']);
      pet.rescuer = { verified: 'simulated', registration: registration.trim(), at: now() };
      save(pet);
      return { ok: true, simulated: true, pet: publicPet(pet) };
    },
    /** Templated milestone update; only the page creator (owner key) can post. */
    async postUpdate(id, ownerKey, input) {
      const pet = read(K.pet(id), null);
      if (!pet || (await sha256Hex(ownerKey || '')) !== pet.ownerKeyHash) fail(['only the page creator can post updates']);
      const v = validateUpdate(input, pet);
      if (!v.ok) fail(v.errors);
      const next = applyUpdate(pet, v.value, now());
      save(next);
      return { ok: true, pet: publicPet(next) };
    },
  };
}

export function workerBackend(apiBase, fetchImpl = globalThis.fetch, storage = safeStorage()) {
  const base = apiBase.replace(/\/+$/, '');
  async function call(method, path, body) {
    const res = await fetchImpl(`${base}${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error((data.details || [data.error || res.status]).join('; ')); e.status = res.status; e.details = data.details; throw e; }
    return data;
  }
  return {
    kind: 'worker',
    canDelete: () => false, // the server has no delete call yet
    async createPet(input) {
      const v = validatePet(input); // same checks client-side for fast feedback
      if (!v.ok) { const e = new Error(v.errors.join('; ')); e.details = v.errors; throw e; }
      const r = await call('POST', '/api/pets', input);
      storage?.setItem(K.owner(r.id), JSON.stringify(r.ownerKey));
      return r;
    },
    async getPet(id) {
      const d = DEMO_PETS.find((p) => p.id === id);
      if (d) return publicPet(d);
      try { return (await call('GET', `/api/pets/${encodeURIComponent(id)}`)).pet; } catch (e) { if (e.status === 404) return null; throw e; }
    },
    async listPets() { return [...(await call('GET', '/api/pets')).pets, ...DEMO_PETS.map(publicPet)]; },
    sponsor: (id, gift) => call('POST', `/api/pets/${encodeURIComponent(id)}/sponsor`, gift),
    ownerKey(id) { try { return JSON.parse(storage?.getItem(K.owner(id))); } catch { return null; } },
    verify: (id, ownerKey, registration) => call('POST', `/api/pets/${encodeURIComponent(id)}/verify`, { ownerKey, registration }),
    postUpdate: (id, ownerKey, input) => call('POST', `/api/pets/${encodeURIComponent(id)}/update`, { ownerKey, goalId: input.goalId, kind: input.kind }),
  };
}

/** Choose a backend from config API_BASE (not from the URL, so links cannot point pages at another server). */
export function createStore(apiBase = '') {
  return apiBase ? workerBackend(apiBase) : localBackend();
}
