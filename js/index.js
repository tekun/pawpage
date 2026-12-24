// Public list for adopters and donors: no long-stay score, no risk label, and an order that does not use either.
import { createStore } from './store.js';
import { API_BASE } from './config.js';
import { totals } from './campaign.js';
import { mountLang, t } from './i18n.js';
import { $, esc, petImage, ageText, bar } from './ui.js';
import { publicOrder } from './order.js';
import { askDelete, deleteButton } from './deletebox.js';

mountLang();
const list = $('#list');
const store = createStore(API_BASE);
async function run() {
try {
  const pets = publicOrder(await store.listPets());
  list.innerHTML = pets.map((p) => {
    const tt = p.goals ? totals(p) : null;
    const name = p.form?.name || p.n || t('idx.unnamed');
    const own = store.canDelete(p.id);
    return `${own ? '<div class="petcell">' : ''}<a class="petcard" href="pet.html?id=${encodeURIComponent(p.id)}">
      ${p.form ? `<img class="ph" src="${esc(petImage(p))}" alt="" loading="lazy">` : ''}
      <div class="body"><h3 class="name">${esc(name)}</h3>
        <div class="muted small">${p.form ? `${t(p.form.species === 'cat' ? 'common.cat' : 'common.dog')}, ${ageText(p.form.ageMonths)}` : ''}</div>
        ${p.synthetic ? `<span class="pill demo">${t('common.demo')}</span>` : ''}${p.rescuer?.verified ? `<span class="pill sim">${t('common.verified')}</span>` : ''}
        ${tt ? `${bar(tt.raised, tt.target)}<div class="muted small">${t('common.raised', tt)}</div>` : ''}
      </div></a>${own ? `${deleteButton(p)}</div>` : ''}`;
  }).join('');
  list.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => askDelete(store, pets.find((p) => p.id === b.dataset.delete), b, (msg) => {
    b.closest('.petcell').remove();
    $('#listMsg').textContent = msg;
    $('#pets').focus();
  })));
} catch (e) {
  list.innerHTML = `<p class="error" role="alert">${esc(t('idx.err', { e: e.message }))}</p>`;
}
list.setAttribute('aria-busy', 'false');
}
window.addEventListener('pageshow', (e) => { if (e.persisted) run(); }); // "back" must not show a page deleted meanwhile
run(); // no top-level await: older browsers refuse the whole file
