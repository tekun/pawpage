import { loadModel, riskBand } from './model.js';
import { createStore } from './store.js';
import { API_BASE } from './config.js';
import { totals } from './campaign.js';
import { $, esc, petImage, ageText, bar } from './ui.js';

const list = $('#list');
try {
  const [model, pets] = await Promise.all([loadModel('model.json'), createStore(API_BASE).listPets()]);
  const rows = pets.map((p) => ({ p, risk: p.form ? model.score(p.form) : p.r ?? 0 }));
  rows.sort((a, b) => b.risk - a.risk);
  list.innerHTML = rows.map(({ p, risk }) => {
    const band = riskBand(risk);
    const t = p.goals ? totals(p) : null;
    const name = p.form?.name || p.n || 'Unnamed';
    return `<a class="petcard" href="pet.html?id=${encodeURIComponent(p.id)}">
      <img class="ph" src="${esc(p.form ? petImage(p) : '')}" alt="${esc(name)}" loading="lazy">
      <div class="body"><strong>${esc(name)}</strong>
        <div class="muted small">${p.form ? `${p.form.species === 'cat' ? 'Cat' : 'Dog'}, ${ageText(p.form.ageMonths)}` : ''}</div>
        <span class="pill ${band.key}">${esc(band.label)}</span>${p.synthetic ? '<span class="pill demo">Demo</span>' : ''}${p.rescuer?.verified ? '<span class="pill sim">Verified rescuer (simulated)</span>' : ''}
        ${t ? `${bar(t.raised, t.target)}<div class="muted small">RM${t.raised} of RM${t.target} raised</div>` : ''}
      </div></a>`;
  }).join('');
} catch (e) {
  list.innerHTML = `<p class="error">Could not load pets: ${esc(e.message)}</p>`;
}
