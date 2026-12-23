// Donor loop, shared by the browser store and the Worker. Pure functions, no DOM.
//  - milestone updates: when a goal is fully funded, the page creator posts a TEMPLATED update
//    ("thank you" or "done"). Templates only, so there is no free text to moderate.
//  - sponsor wall: first name + initial of the last word, never the full name.
//  - WhatsApp share text (EN/BM through the t() passed in) and a wa.me link.
import { goalRemaining, totals } from './campaign.js';
import { DEMO_MODE } from './config.js';

export const UPDATE_KINDS = ['thanks', 'done'];
export const UPDATES_MAX = 20;
const ANON = 'A kind person';

/** "siti aminah binti ali" -> "Siti A."; "" / "A kind person" / no letters -> null (anonymous). */
export function wallName(name) {
  if (typeof name !== 'string' || name.trim() === '' || name === ANON) return null;
  const words = name.normalize('NFC').replace(/\S*@\S*/g, ' ').replace(/[^\p{L}\p{M}' -]/gu, ' ').split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (!words.length) return null;
  const cap = (w) => w.charAt(0).toLocaleUpperCase() + w.slice(1);
  const first = cap([...words[0]].slice(0, 15).join(''));
  if (words.length === 1) return first;
  const last = [...words[words.length - 1].replace(/^[^\p{L}]+/u, '')][0] || '';
  return last ? `${first} ${last.toLocaleUpperCase()}.` : first;
}

/** Unique sponsors from the stored gifts (latest 50), most gifts first; anonymous gifts are only counted. */
export function sponsorWall(pet, max = 30) {
  const by = new Map();
  let anonymous = 0;
  for (const g of pet.gifts || []) {
    const n = wallName(g.name);
    if (!n) { anonymous++; continue; }
    const k = n.toLocaleLowerCase();
    const e = by.get(k) || { name: n, gifts: 0, last: 0 };
    e.gifts++; e.last = Math.max(e.last, g.ts || 0);
    by.set(k, e);
  }
  const named = [...by.values()].sort((a, b) => b.gifts - a.gifts || b.last - a.last).map(({ name, gifts }) => ({ name, gifts }));
  return { named: named.slice(0, max), more: Math.max(0, named.length - max), anonymous };
}

export const isFunded = (g) => goalRemaining(g) === 0;

/** Updates the creator may still post: one per (funded goal, kind). */
export function updateOptions(pet) {
  const posted = new Set((pet.updates || []).map((u) => `${u.goalId}:${u.kind}`));
  return pet.goals.filter(isFunded).flatMap((g) => UPDATE_KINDS.filter((k) => !posted.has(`${g.id}:${k}`)).map((kind) => ({ goalId: g.id, kind })));
}

export function validateUpdate(input, pet) {
  if (!input || typeof input !== 'object') return { ok: false, errors: ['body must be an object'] };
  const goal = pet?.goals?.find((g) => g.id === input.goalId);
  const errors = [];
  if (!goal) errors.push('unknown goal');
  else if (!isFunded(goal)) errors.push('updates unlock when the goal is fully funded');
  if (!UPDATE_KINDS.includes(input.kind)) errors.push('kind must be thanks or done');
  if (!errors.length && (pet.updates || []).some((u) => u.goalId === goal.id && u.kind === input.kind)) errors.push('this update was already posted');
  return errors.length ? { ok: false, errors } : { ok: true, value: { goalId: goal.id, kind: input.kind } };
}

/** New pet record with the update appended (one record = one KV write). */
export function applyUpdate(pet, upd, now = Date.now()) {
  const next = JSON.parse(JSON.stringify(pet));
  next.updates = [...(next.updates || []), { goalId: upd.goalId, kind: upd.kind, ts: now }].slice(-UPDATES_MAX);
  next.updatedAt = now;
  return next;
}

const goalLabel = (t, id) => t(`goal.${id}`);
const lower = (s) => String(s).toLocaleLowerCase();

/** Text of one templated update, e.g. "Bobo got the vaccination today. Thank you, sponsors!" */
export function updateText(u, pet, t) {
  const name = pet.form?.name || t('pt.thisPet');
  return u.kind === 'done' ? t(`up.done.${u.goalId}`, { name }) : t('up.thanks', { goal: goalLabel(t, u.goalId), name });
}
export const latestUpdate = (pet) => (pet.updates || []).slice(-1)[0] || null;

/** Unfunded goal closest to completion (donors give most just before a goal is reached). */
export function nextGoal(pet) {
  return pet.goals.filter((g) => !isFunded(g)).sort((a, b) => goalRemaining(a) - goalRemaining(b))[0] || null;
}

/**
 * WhatsApp text in the current language.
 * kind 'ask' (anyone sharing), 'mine' (the rescuer sending a page made in this browser), 'gave' (after a gift: needs amountRM, goalId), 'update' (after a milestone update).
 */
export function whatsappText(pet, { kind = 'ask', url = '', amountRM, goalId, update } = {}, t) {
  const name = pet.form?.name || t('card.shelterPet');
  const tt = totals(pet);
  const ng = nextGoal(pet);
  let s;
  if (kind === 'update') {
    const u = update || latestUpdate(pet);
    const upd = u ? updateText(u, pet, t) : '';
    s = ng ? t('wa.update', { update: upd, next: lower(goalLabel(t, ng.id)), left: goalRemaining(ng) }) : t('wa.updateDone', { update: upd });
  } else if (kind === 'gave') {
    s = t('wa.gave', { name, goal: lower(goalLabel(t, goalId)), a: amountRM, left: tt.target - tt.raised });
  } else if (kind === 'mine') { // the rescuer sends their own page: every open need, no claim of a shelter or of payments
    const open = pet.goals.filter((g) => !isFunded(g));
    const own = pet.form?.name;
    s = open.length ? t(own ? 'wa.mine' : 'wa.mineNoName', { name: own, needs: open.map((g, i) => `${i ? lower(goalLabel(t, g.id)) : goalLabel(t, g.id)} RM${goalRemaining(g)}`).join(', ') }) : t('wa.askDone', { name });
    return [s, DEMO_MODE ? t('wa.demoMine') : '', url].filter(Boolean).join(' ');
  } else {
    s = ng ? t('wa.ask', { name, goal: lower(goalLabel(t, ng.id)), left: goalRemaining(ng), raised: tt.raised, target: tt.target }) : t('wa.askDone', { name });
  }
  return [s, DEMO_MODE ? t('wa.demo') : '', url].filter(Boolean).join(' ');
}

export const whatsappUrl = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;
