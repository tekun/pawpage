import { mountLang, getLang, t } from './i18n.js';
import { $ } from './ui.js';

mountLang();
// The body text is English only for now: say so in BM and keep lang="en" on the content for screen readers.
if (getLang() === 'ms') {
  const n = $('#notTranslated');
  n.textContent = t('ab.notTranslated');
  n.lang = 'ms';
  n.hidden = false;
  for (const el of document.querySelectorAll('main > h1, main > p:not(#notTranslated), main > section')) el.lang = 'en';
}
// Keep the numbers on this page in step with model.json.
async function facts() {
try {
  const m = await (await fetch('model.json')).json();
  const facts = { auc: m.cv_auc.toFixed(3), base: `${Math.round(m.base_rate * 100)}%`, trees: String(m.trees.length) };
  for (const el of document.querySelectorAll('[data-fact]')) el.textContent = facts[el.dataset.fact];
} catch { /* static numbers stay */ }
}
facts(); // no top-level await: older browsers refuse the whole file
