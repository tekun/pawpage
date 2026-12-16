// Campaign maths shared by the localStorage store and the Worker. Pure functions.
import { MATCH, DEFAULT_GIFT_RM } from './config.js';

export const goalRemaining = (g) => Math.max(0, g.amountRM - g.raisedRM);
export const totals = (pet) => {
  const target = pet.goals.reduce((a, g) => a + g.amountRM, 0);
  const raised = pet.goals.reduce((a, g) => a + Math.min(g.raisedRM, g.amountRM), 0);
  return { target, raised, pct: target ? Math.round((raised / target) * 100) : 0 };
};

/** Suggested gift: median of past real gifts (not matches); default before the first gift; never above what is left. */
export function suggestedGift(pet, goal) {
  const amounts = (pet.gifts || []).map((g) => g.amountRM).sort((a, b) => a - b);
  let s = DEFAULT_GIFT_RM;
  if (amounts.length) {
    const m = amounts.length >> 1;
    s = amounts.length % 2 ? amounts[m] : Math.round((amounts[m - 1] + amounts[m]) / 2);
  }
  return Math.max(1, Math.min(s, goalRemaining(goal) || s));
}

/** Returns a new pet with the (simulated) gift applied, plus the matched amount. One record = one KV write. */
export function applyGift(pet, gift, now = Date.now(), match = MATCH) {
  const next = JSON.parse(JSON.stringify(pet));
  const goal = next.goals.find((g) => g.id === gift.goalId);
  if (!goal) throw new Error('unknown goal');
  goal.raisedRM += gift.amountRM;
  let matched = 0;
  if (match.enabled) {
    const left = Math.max(0, match.capRM - (next.matchedRM || 0));
    matched = Math.min(gift.amountRM * match.ratio, left, goalRemaining(goal));
    goal.raisedRM += matched;
    next.matchedRM = (next.matchedRM || 0) + matched;
  }
  next.giftCount = (next.giftCount || 0) + 1;
  next.gifts = [...(next.gifts || []), { goalId: gift.goalId, amountRM: gift.amountRM, matchedRM: matched, name: gift.displayName || 'A kind person', method: gift.method, ts: now }].slice(-50);
  next.updatedAt = now;
  return { pet: next, matched };
}
