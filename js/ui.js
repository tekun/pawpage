// Small shared UI helpers. No framework.
import { t } from './i18n.js';
export const $ = (s, root = document) => root.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pct = (p) => `${Math.round(p * 100)}%`;

// Common PetFinder breed ids (from the public competition data). Anything else counts as "other" (frequency 0).
export const BREEDS = {
  dog: [[307, 'Mixed breed'], [null, 'Other / pure breed']],
  cat: [[266, 'Domestic short hair'], [265, 'Domestic medium hair'], [264, 'Domestic long hair'], [299, 'Tabby'], [null, 'Other / pure breed']],
};
export const COLORS = [[1, 'Black', '#2b2b2b'], [2, 'Brown', '#8b5a2b'], [3, 'Golden', '#d9a441'], [4, 'Yellow', '#e8c95a'], [5, 'Cream', '#efdfbf'], [6, 'Gray', '#9ca3af'], [7, 'White', '#f8f8f8']];

export function ageText(m) {
  if (m < 12) return t(m === 1 ? 'age.month' : 'age.months', { n: m });
  const y = Math.floor(m / 12);
  return t(y === 1 ? 'age.year' : 'age.years', { n: y });
}

/** Simple drawn placeholder (no stock photos): coloured background + a cat or dog head. */
export function petArtSvg(pet) {
  const c = pet.art?.color || COLORS.find((x) => x[0] === pet.form?.color1)?.[2] || '#c9a27a';
  const cat = pet.form?.species === 'cat';
  const ears = cat ? '<path d="M130 120 L150 60 L180 110 Z M270 120 L250 60 L220 110 Z"/>' : '<ellipse cx="128" cy="140" rx="26" ry="50" transform="rotate(20 128 140)"/><ellipse cx="272" cy="140" rx="26" ry="50" transform="rotate(-20 272 140)"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#f4ede4"/><g fill="${c}" stroke="#00000022" stroke-width="3">${ears}<ellipse cx="200" cy="165" rx="85" ry="78"/></g><circle cx="170" cy="155" r="9" fill="#111"/><circle cx="230" cy="155" r="9" fill="#111"/><ellipse cx="200" cy="190" rx="${cat ? 8 : 14}" ry="${cat ? 6 : 10}" fill="#3b2a20"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
export const petImage = (pet) => pet.photos?.[0] || petArtSvg(pet);

export function bar(raised, target, label = '') {
  const w = target ? Math.min(100, Math.round((raised / target) * 100)) : 0;
  const text = t('common.raised', { raised, target });
  return `<div class="bar" role="progressbar" aria-label="${esc(label || text)}" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${raised}" aria-valuetext="${esc(text)}"><span style="width:${w}%"></span></div>`;
}
