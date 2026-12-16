import { loadModel, riskBand } from './model.js';
import { createStore } from './store.js';
import { API_BASE } from './config.js';
import { totals } from './campaign.js';
import { mountLang, t } from './i18n.js';
import { $, esc, petImage, ageText, bar } from './ui.js';

mountLang();
const list = $('#list');
try {
  const [model, pets] = await Promise.all([loadModel('model.json'), createStore(API_BASE).listPets()]);
  const rows = pets.map((p) => ({ p, risk: p.form ? model.score(p.form) : p.r ?? 0 }));
  rows.sort((a, b) => b.risk - a.risk);
  list.innerHTML = rows.map(({ p, risk }) => {
    const band = riskBand(risk);
    const tt = p.goals ? totals(p) : null;
    const name = p.form?.name || p.n || t('idx.unnamed');
    return `<a class="petcard" href="pet.html?id=${encodeURIComponent(p.id)}">
      ${p.form ? `<img class="ph" src="${esc(petImage(p))}" alt="" loading="lazy">` : ''}
      <div class="body"><h3 class="name">${esc(name)}</h3>
        <div class="muted small">${p.form ? `${t(p.form.species === 'cat' ? 'common.cat' : 'common.dog')}, ${ageText(p.form.ageMonths)}` : ''}</div>
        <span class="pill ${band.key}">${esc(t(`risk.${band.key}`))}</span>${p.synthetic ? `<span class="pill demo">${t('common.demo')}</span>` : ''}${p.rescuer?.verified ? `<span class="pill sim">${t('common.verified')}</span>` : ''}
        ${tt ? `${bar(tt.raised, tt.target)}<div class="muted small">${t('common.raised', tt)}</div>` : ''}
      </div></a>`;
  }).join('');
} catch (e) {
  list.innerHTML = `<p class="error" role="alert">${esc(t('idx.err', { e: e.message }))}</p>`;
}
list.setAttribute('aria-busy', 'false');
