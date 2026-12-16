import { loadModel, riskBand, countWords } from './model.js';
import { createStore } from './store.js';
import { API_BASE, GOAL_TEMPLATES, PRICES_NOTE, LIMITS } from './config.js';
import { imageToAHash } from './ahash.js';
import { $, esc, pct, BREEDS, COLORS } from './ui.js';

const store = createStore(API_BASE);
const modelP = loadModel('model.json');
const form = $('#pet');
let photos = []; // { dataUrl, hash }

function fillBreeds() {
  const sp = $('#species').value;
  $('#breed1').innerHTML = BREEDS[sp].map(([id, label]) => `<option value="${id ?? ''}">${esc(label)}</option>`).join('');
}
const colorOpts = (none) => (none ? '<option value="0">None</option>' : '') + COLORS.map(([id, l]) => `<option value="${id}">${l}</option>`).join('');
$('#color1').innerHTML = colorOpts(false);
$('#color2').innerHTML = colorOpts(true);
$('#color3').innerHTML = colorOpts(true);
fillBreeds();
$('#species').addEventListener('change', () => { fillBreeds(); renderGoals(); });
$('#gender').addEventListener('change', () => {
  const g = $('#gender').value === 'group';
  $('#qtyWrap').hidden = !g;
  $('#quantity').value = g ? Math.max(2, +$('#quantity').value) : 1;
});
$('#description').addEventListener('input', () => { $('#words').textContent = countWords($('#description').value); });

const int = (id) => Math.round(Number($(id).value) || 0);
function readForm() {
  const name = $('#name').value.trim();
  const b = $('#breed1').value;
  return {
    species: $('#species').value, ageMonths: int('#ageMonths'), breed1: b === '' ? null : Number(b), gender: $('#gender').value,
    quantity: $('#gender').value === 'group' ? Math.max(1, int('#quantity')) : 1, size: int('#size'), fur: int('#fur'), health: int('#health'),
    fee: int('#fee'), photoCount: int('#photoCount'), videoCount: 0,
    vaccinated: $('#vaccinated').value, dewormed: $('#dewormed').value, sterilised: $('#sterilised').value,
    description: $('#description').value, name: name || null, color1: int('#color1'), color2: int('#color2'), color3: int('#color3'),
  };
}

// Photos: downscale to <= 480 px JPEG, hash, preview.
async function loadImage(file) {
  if ('createImageBitmap' in window) return createImageBitmap(file);
  const img = new Image();
  img.src = URL.createObjectURL(file);
  await img.decode();
  return img;
}
async function processPhoto(file) {
  const img = await loadImage(file);
  const hash = imageToAHash(img);
  for (const [max, q] of [[480, 0.72], [360, 0.6], [280, 0.5]]) {
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', q);
    if (dataUrl.length <= LIMITS.photoDataUrlMax) return { dataUrl, hash };
  }
  throw new Error('photo too large');
}
$('#photos').addEventListener('change', async (e) => {
  const files = [...e.target.files].slice(0, LIMITS.photosMax);
  photos = [];
  $('#thumbs').innerHTML = '<span class="muted small">Processing…</span>';
  for (const f of files) {
    try { photos.push(await processPhoto(f)); } catch { /* skip unreadable files */ }
  }
  $('#thumbs').innerHTML = photos.map((p, i) => `<img src="${p.dataUrl}" alt="Photo ${i + 1}">`).join('');
  if (int('#photoCount') < photos.length) $('#photoCount').value = photos.length;
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const model = await modelP;
  const f = readForm();
  const p = model.score(f);
  const band = riskBand(p);
  $('#riskPct').textContent = pct(p);
  $('#riskPct').className = `risk ${band.key}`;
  $('#riskText').innerHTML = `<span class="pill ${band.key}">${esc(band.label)}</span> <span class="muted small">Across all past listings the average was ${pct(model.baseRate)}.</span>`;
  $('#auc').textContent = model.cvAuc;
  const s = model.suggestions(f);
  $('#sugg').innerHTML = s.length
    ? s.map((x) => `<li>${esc(x.text)}: estimated ${pct(x.from)} → ${pct(x.to)} (${Math.round(x.delta * 100)} points)</li>`).join('')
    : '<li>No presentation change lowers the estimate noticeably. A sponsor page can still help with costs.</li>';
  $('#result').hidden = false;
  renderGoals();
  $('#goalsCard').hidden = false;
  $('#result').scrollIntoView({ behavior: 'smooth' });
});

function renderGoals() {
  const sp = $('#species').value;
  $('#pricesNote').textContent = PRICES_NOTE;
  const f = readForm();
  $('#goals').innerHTML = GOAL_TEMPLATES.map((t) => {
    const on = t.id === 'food' || (t.id === 'vaccine' && f.vaccinated !== 'yes') || (t.id === 'deworm' && f.dewormed !== 'yes') || (t.id === 'sterilise' && f.sterilised !== 'yes');
    return `<div class="goal" data-goal="${t.id}">
      <label class="check"><input type="checkbox" ${on ? 'checked' : ''}> ${esc(t.label)}</label>
      <div class="row"><div><label>Amount (RM)</label><input class="amt" type="number" min="1" max="5000" value="${t.amountRM[sp]}"></div>
      ${t.medical ? '<div><label>Vet invoice / quote reference</label><input class="inv" maxlength="60" placeholder="e.g. INV-2026-0142"></div>' : ''}</div></div>`;
  }).join('');
}

$('#create').addEventListener('click', async () => {
  $('#createErr').textContent = '';
  const goals = [...document.querySelectorAll('[data-goal]')]
    .filter((d) => d.querySelector('input[type=checkbox]').checked)
    .map((d) => ({ id: d.dataset.goal, amountRM: Math.round(Number(d.querySelector('.amt').value)), invoiceRef: d.querySelector('.inv')?.value.trim() || undefined }));
  const input = { form: readForm(), photos: photos.map((p) => p.dataUrl), photoHashes: photos.map((p) => p.hash), goals, risk: (await modelP).score(readForm()) };
  $('#create').disabled = true;
  try {
    const r = await store.createPet(input);
    $('#warn').innerHTML = r.warnings?.length
      ? `<p class="notice">Possible duplicate photo: ${r.warnings.map((w) => `photo ${w.photo + 1} looks like a photo on ${w.matches.map((m) => `<a href="pet.html?id=${encodeURIComponent(m.id)}">another page</a>`).join(', ')}`).join('; ')}. Please check you are not listing the same pet twice. Reused photos are a common sign of donation scams.</p>`
      : '';
    $('#openPage').href = `pet.html?id=${encodeURIComponent(r.id)}`;
    $('#storeNote').textContent = store.kind === 'local'
      ? 'Demo mode: the page is saved in this browser only (localStorage). Set API_BASE in js/config.js to use the Cloudflare Worker.'
      : 'Saved to the PawPage server.';
    $('#done').hidden = false;
    $('#done').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    $('#createErr').innerHTML = (e.details || [e.message]).map(esc).join('<br>');
  } finally {
    $('#create').disabled = false;
  }
});
