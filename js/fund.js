// List for sponsor funds: the only page that sorts pets by the long-stay estimate. Not linked from the adopter pages.
// Uses the estimate corrected for rescuer size when the rescuer gave it, else the plain estimate. Tested in
// ml/fund_order_v5d.py: overall no worse, much better for one-listing rescuers, worse for rescuers with more than 20
// listings. The size is what the rescuer says; nobody checks it.
import { loadModel } from './model.js';
import { sizeCorrected, isSize } from './sizecalib.js';
import { createStore } from './store.js';
import { API_BASE } from './config.js';
import { totals } from './campaign.js';
import { mountLang, t } from './i18n.js';
import { $, esc, pct, ageText } from './ui.js';

mountLang();
const list = $('#list');
async function run() {
try {
  const store = createStore(API_BASE);
  const model = await loadModel('model.json');
  const pets = (await Promise.all((await store.listPets()).map((p) => (p.form ? p : store.getPet(p.id))))).filter(Boolean);
  const rows = pets.map((p) => ({ p, r: sizeCorrected(model.score(p.form), p.listed) })).sort((a, b) => b.r - a.r);
  list.innerHTML = `<ol class="fund">${rows.map(({ p, r }) => {
    const tt = totals(p);
    return `<li><a href="pet.html?id=${encodeURIComponent(p.id)}">${esc(p.form.name || t('idx.unnamed'))}</a>${p.synthetic ? ` <span class="pill demo">${t('common.demo')}</span>` : ''}
      <div class="muted small">${t(p.form.species === 'cat' ? 'common.cat' : 'common.dog')}, ${ageText(p.form.ageMonths)} · ${esc(t('fd.line', { p: pct(r), left: tt.target - tt.raised }))}</div>${isSize(p.listed) ? '' : `<div class="muted small">${esc(t('fd.noSize'))}</div>`}${['vaccinated', 'dewormed', 'sterilised'].every((k) => p.form[k] === 'unsure') ? `<div class="muted small">${esc(t('fd.missing'))}</div>` : ''}</li>`;
  }).join('')}</ol>`;
} catch (e) {
  list.innerHTML = `<p class="error" role="alert">${esc(t('idx.err', { e: e.message }))}</p>`;
}
list.setAttribute('aria-busy', 'false');
}
run(); // no top-level await: older browsers refuse the whole file
