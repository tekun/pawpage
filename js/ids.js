// Random ids and owner keys (Web Crypto: browser, Workers and Node 20+).
import { wallName } from './donorloop.js';
const ALPHA = 'abcdefghijklmnopqrstuvwxyz0123456789';
export function randomId(len = 10) {
  const b = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(b, (x) => ALPHA[x % 36]).join('');
}
export async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}
/** Public view of a stored pet: never expose the owner key hash, the registration number or the long-stay score; sponsor names leave only as "First I." */
export function publicPet(pet) {
  const { ownerKeyHash, risk, ...rest } = pet;
  if (rest.rescuer) rest.rescuer = { verified: rest.rescuer.verified };
  if (Array.isArray(rest.gifts)) rest.gifts = rest.gifts.map((g) => ({ ...g, name: wallName(g.name) || 'A kind person' }));
  return rest;
}
/** Small index entry (fits KV metadata, < 1 KB): photo hashes + card fields. */
export function indexEntry(id, pet) {
  return { id, h: pet.photoHashes || [], n: (pet.form.name || '').slice(0, 40), s: pet.form.species, t: pet.createdAt };
}
