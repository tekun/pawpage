// Input validation shared by the browser store and the Cloudflare Worker.
import { GOAL_TEMPLATES, LIMITS } from './config.js';
import { isAHash } from './ahash.js';
import { goalRemaining } from './campaign.js';
import { isSize } from './sizecalib.js';

const ENUM = {
  species: ['dog', 'cat'],
  gender: ['male', 'female', 'group'],
  yn: ['yes', 'no', 'unsure'],
  method: ['sim-qr', 'sim-card'],
};
const INT_FIELDS = {
  ageMonths: [0, 300], quantity: [1, 20], size: [1, 4], fur: [1, 3], health: [1, 3],
  fee: [0, 3000], photoCount: [0, 30], videoCount: [0, 10], color1: [1, 7], color2: [0, 7], color3: [0, 7],
};

export const isPetId = (id) => typeof id === 'string' && /^[a-z0-9]{8,16}$/.test(id);
// Strip control characters and angle brackets (pages also escape on render).
const clean = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g, '').trim();

function isInt(v, [lo, hi]) {
  return Number.isInteger(v) && v >= lo && v <= hi;
}

export function validatePet(input) {
  const errors = [];
  const v = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { ok: false, errors: ['body must be an object'] };
  const f = input.form || {};
  const form = {};
  if (!ENUM.species.includes(f.species)) errors.push('species must be dog or cat');
  else form.species = f.species;
  if (!ENUM.gender.includes(f.gender)) errors.push('gender must be male, female or group');
  else form.gender = f.gender;
  for (const k of ['vaccinated', 'dewormed', 'sterilised']) {
    if (!ENUM.yn.includes(f[k])) errors.push(`${k} must be yes, no or unsure`);
    else form[k] = f[k];
  }
  for (const [k, range] of Object.entries(INT_FIELDS)) {
    const n = f[k] === undefined && (k === 'color2' || k === 'color3' || k === 'videoCount') ? 0 : f[k];
    if (!isInt(n, range)) errors.push(`${k} must be a whole number ${range[0]}-${range[1]}`);
    else form[k] = n;
  }
  if (f.breed1 === null || f.breed1 === undefined) form.breed1 = null;
  else if (!isInt(f.breed1, [1, 400])) errors.push('breed1 must be a breed id or null');
  else form.breed1 = f.breed1;
  if (f.name === null || f.name === undefined || f.name === '') form.name = null;
  else if (typeof f.name !== 'string' || clean(f.name).length === 0 || f.name.length > LIMITS.nameMax) errors.push(`name must be 1-${LIMITS.nameMax} characters`);
  else form.name = clean(f.name);
  if (typeof (f.description ?? '') !== 'string' || (f.description ?? '').length > LIMITS.descriptionMax) errors.push(`description must be at most ${LIMITS.descriptionMax} characters`);
  else form.description = clean(f.description ?? '');
  v.form = form;

  const photos = input.photos ?? [];
  const hashes = input.photoHashes ?? [];
  if (!Array.isArray(photos) || photos.length > LIMITS.photosMax) errors.push(`at most ${LIMITS.photosMax} photos`);
  else if (photos.some((p) => typeof p !== 'string' || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(p) || p.length > LIMITS.photoDataUrlMax)) errors.push('photos must be small base64 JPEG/WebP/PNG data URLs');
  else v.photos = photos;
  if (!Array.isArray(hashes) || hashes.length !== (Array.isArray(photos) ? photos.length : -1) || !hashes.every(isAHash)) errors.push('photoHashes must be one 16-hex aHash per photo');
  else v.photoHashes = hashes;

  const goals = input.goals;
  if (!Array.isArray(goals) || goals.length < 1 || goals.length > LIMITS.goalsMax) errors.push(`1-${LIMITS.goalsMax} goals required`);
  else {
    const seen = new Set();
    v.goals = [];
    for (const g of goals) {
      const t = GOAL_TEMPLATES.find((x) => x.id === g?.id);
      if (!t) { errors.push(`unknown goal ${String(g?.id).slice(0, 20)}`); continue; }
      if (seen.has(t.id)) { errors.push(`duplicate goal ${t.id}`); continue; }
      seen.add(t.id);
      if (!isInt(g.amountRM, [1, 5000])) { errors.push(`${t.id}: amount must be RM1-5000`); continue; }
      let invoiceRef = null;
      if (t.medical) {
        const ref = typeof g.invoiceRef === 'string' ? clean(g.invoiceRef) : '';
        if (!/^[A-Za-z0-9][A-Za-z0-9 #./-]{2,}$/.test(ref) || ref.length > LIMITS.invoiceRefMax) { errors.push(`${t.id}: a vet invoice reference is required for medical goals`); continue; }
        invoiceRef = ref;
      }
      v.goals.push({ id: t.id, label: t.label, medical: t.medical, amountRM: g.amountRM, raisedRM: 0, invoiceRef });
    }
  }
  if (isSize(input.listed)) v.listed = input.listed; // optional; only used for the order of the list for sponsor funds
  const risk = input.risk;
  if (typeof risk !== 'number' || !(risk >= 0 && risk <= 1)) errors.push('risk must be a probability 0-1');
  else v.risk = Math.round(risk * 1e4) / 1e4;
  return errors.length ? { ok: false, errors } : { ok: true, value: v };
}

export function validateGift(input, pet) {
  const errors = [];
  if (!input || typeof input !== 'object') return { ok: false, errors: ['body must be an object'] };
  const goal = pet?.goals?.find((g) => g.id === input.goalId);
  if (!goal) errors.push('unknown goal');
  if (!Number.isInteger(input.amountRM) || input.amountRM < LIMITS.giftMinRM || input.amountRM > LIMITS.giftMaxRM) errors.push(`amount must be a whole RM${LIMITS.giftMinRM}-${LIMITS.giftMaxRM}`);
  else if (goal && input.amountRM > goalRemaining(goal)) errors.push(`only RM${goalRemaining(goal)} left on this goal`);
  if (!ENUM.method.includes(input.method)) errors.push('method must be sim-qr or sim-card (simulated)');
  let displayName = null;
  if (input.displayName !== undefined && input.displayName !== null && input.displayName !== '') {
    if (typeof input.displayName !== 'string' || input.displayName.length > 30 || !clean(input.displayName)) errors.push('display name must be 1-30 characters');
    else displayName = clean(input.displayName);
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: { goalId: goal.id, amountRM: input.amountRM, method: input.method, displayName } };
}
