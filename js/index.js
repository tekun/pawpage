// Public list for adopters and donors: no long-stay score, no risk label, and an order that does not use either.
import { createStore } from './store.js';
import { API_BASE } from './config.js';
import { totals } from './campaign.js';
import { mountLang, t } from './i18n.js';
import { $, esc, petImage, ageText, bar } from './ui.js';
import { publicOrder } from './order.js';

mountLang();
const list = $('#list');
async function run() {
try {
  const pets = publicOrder(await createStore(API_BASE).listPets());
  list.innerHTML = pets.map((p) => {
    const tt = p.goals ? totals(p) : null;
    const name = p.form?.name || p.n || t('idx.unnamed');
    return `<a class="petcard" href="pet.html?id=${encodeURIComponent(p.id)}">
      ${p.form ? `<img class="ph" src="${esc(petImage(p))}" alt="" loading="lazy">` : ''}
      <div class="body"><h3 class="name">${esc(name)}</h3>
        <div class="muted small">${p.form ? `${t(p.form.species === 'cat' ? 'common.cat' : 'common.dog')}, ${ageText(p.form.ageMonths)}` : ''}</div>
        ${p.synthetic ? `<span class="pill demo">${t('common.demo')}</span>` : ''}${p.rescuer?.verified ? `<span class="pill sim">${t('common.verified')}</span>` : ''}
        ${tt ? `${bar(tt.raised, tt.target)}<div class="muted small">${t('common.raised', tt)}</div>` : ''}
      </div></a>`;
  }).join('');
} catch (e) {
  list.innerHTML = `<p class="error" role="alert">${esc(t('idx.err', { e: e.message }))}</p>`;
}
list.setAttribute('aria-busy', 'false');
}
run(); // no top-level await: older browsers refuse the whole file
