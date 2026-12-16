import { loadModel, riskBand, countWords } from './model.js';
import { createStore } from './store.js';
import { API_BASE, GOAL_TEMPLATES, LIMITS } from './config.js';
import { imageToAHash } from './ahash.js';
import { mountLang, t } from './i18n.js';
import { $, esc, pct, COLORS } from './ui.js';
import { breedOptions } from './breeds.js';

mountLang();
const store = createStore(API_BASE);
const modelP = loadModel('model.json');
const form = $('#pet');
let photos = []; // { dataUrl, hash }

async function fillBreeds() {
  const sp = $('#species').value;
  const { breedFreq } = await modelP;
  const label = (b) => (b.mixed ? t('breed.mixed') : b.other ? t('breed.other') : b.name ?? t('breed.id', { id: b.id }));
  $('#breed1').innerHTML = breedOptions(breedFreq, sp).map((b) => `<option value="${b.id ?? ''}">${esc(label(b))}</option>`).join('');
}
const colorOpts = (none) => (none ? `<option value="0">${t('color.0')}</option>` : '') + COLORS.map(([id]) => `<option value="${id}">${t(`color.${id}`)}</option>`).join('');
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
  $('#thumbs').innerHTML = `<span class="muted small">${t('cr.processing')}</span>`;
  for (const f of files) {
    try { photos.push(await processPhoto(f)); } catch { /* skip unreadable files */ }
  }
  $('#thumbs').innerHTML = photos.map((p, i) => `<img src="${p.dataUrl}" alt="${esc(t('cr.photoN', { n: i + 1 }))}">`).join('');
  if (int('#photoCount') < photos.length) $('#photoCount').value = photos.length;
});

function suggText(s) {
  if (s.id === 'status') return t('sugg.status', { list: s.params.fields.map((k) => t({ vaccinated: 'cr.vac', dewormed: 'cr.dew', sterilised: 'cr.ste' }[k]).toLowerCase()).join(' / ') });
  return t(`sugg.${s.id}`, s.params);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const model = await modelP;
  const f = readForm();
  const p = model.score(f);
  const band = riskBand(p);
  $('#riskPct').textContent = pct(p);
  $('#riskPct').className = `risk ${band.key}`;
  $('#riskText').innerHTML = `<span class="pill ${band.key}">${esc(t(`risk.${band.key}`))}</span> <span class="muted small">${esc(t('cr.avg', { p: pct(model.baseRate) }))}</span>`;
  $('#riskExplain').textContent = t('cr.riskExplain', { auc: model.cvAuc });
  const s = model.suggestions(f);
  $('#sugg').innerHTML = s.length
    ? s.map((x) => `<li>${esc(t('sugg.line', { text: suggText(x), from: pct(x.from), to: pct(x.to), d: Math.round(x.delta * 100) }))}</li>`).join('')
    : `<li>${esc(t('sugg.none'))}</li>`;
  $('#result').hidden = false;
  renderGoals();
  $('#goalsCard').hidden = false;
  $('#result').focus();
  $('#result').scrollIntoView({ behavior: 'smooth' });
});

function renderGoals() {
  const sp = $('#species').value;
  const f = readForm();
  $('#goals').innerHTML = GOAL_TEMPLATES.map((g) => {
    const on = g.id === 'food' || (g.id === 'vaccine' && f.vaccinated !== 'yes') || (g.id === 'deworm' && f.dewormed !== 'yes') || (g.id === 'sterilise' && f.sterilised !== 'yes');
    return `<fieldset class="goal" data-goal="${g.id}"><legend class="visually-hidden">${esc(t(`goal.${g.id}`))}</legend>
      <label class="check" for="g-${g.id}-on"><input type="checkbox" id="g-${g.id}-on" ${on ? 'checked' : ''}> ${esc(t(`goal.${g.id}`))}</label>
      <div class="row"><div><label for="g-${g.id}-amt">${t('cr.amount')}</label><input class="amt" id="g-${g.id}-amt" type="number" inputmode="numeric" min="1" max="5000" value="${g.amountRM[sp]}"></div>
      ${g.medical ? `<div><label for="g-${g.id}-inv">${t('cr.invoice')}</label><input class="inv" id="g-${g.id}-inv" maxlength="60" autocomplete="off" placeholder="${esc(t('cr.invoicePh'))}"></div>` : ''}</div></fieldset>`;
  }).join('');
}

/** Turn validator messages into the reader's language and point at the field: returns { text, field }. */
function friendlyError(msg) {
  const m = /^(\w+): (amount|a vet invoice)/.exec(msg);
  if (m) {
    const goal = t(`goal.${m[1]}`);
    return m[2] === 'amount' ? { text: t('err.goalAmount', { goal }), field: `#g-${m[1]}-amt` } : { text: t('err.invoice', { goal }), field: `#g-${m[1]}-inv` };
  }
  if (/goals required/.test(msg)) return { text: t('err.noGoal'), field: '#g-food-on' };
  return { text: msg, field: null };
}

$('#create').addEventListener('click', async () => {
  $('#createErr').textContent = '';
  for (const el of document.querySelectorAll('#goals [aria-invalid]')) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
  const goals = [...document.querySelectorAll('[data-goal]')]
    .filter((d) => d.querySelector('input[type=checkbox]').checked)
    .map((d) => ({ id: d.dataset.goal, amountRM: Math.round(Number(d.querySelector('.amt').value)), invoiceRef: d.querySelector('.inv')?.value.trim() || undefined }));
  const input = { form: readForm(), photos: photos.map((p) => p.dataUrl), photoHashes: photos.map((p) => p.hash), goals, risk: (await modelP).score(readForm()) };
  $('#create').disabled = true;
  try {
    const r = await store.createPet(input);
    const items = (r.warnings || []).map((w) => `${esc(t('cr.dupItem', { n: w.photo + 1 }))} ${w.matches.map((m) => `<a href="pet.html?id=${encodeURIComponent(m.id)}">${esc(t('cr.anotherPage'))}</a>`).join(', ')}`);
    $('#warn').innerHTML = items.length ? `<p class="notice" role="alert">${t('cr.dup', { list: items.join('; ') })}</p>` : '';
    $('#openPage').href = `pet.html?id=${encodeURIComponent(r.id)}`;
    $('#storeNote').textContent = t(store.kind === 'local' ? 'cr.storeLocal' : 'cr.storeWorker');
    $('#done').hidden = false;
    $('#done').focus();
    $('#done').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    const errs = (e.details || [e.message]).map(friendlyError);
    $('#createErr').innerHTML = errs.map((x) => esc(x.text)).join('<br>');
    const fields = errs.map((x) => x.field && $(x.field)).filter(Boolean);
    for (const el of fields) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'createErr'); }
    fields[0]?.focus();
  } finally {
    $('#create').disabled = false;
  }
});
