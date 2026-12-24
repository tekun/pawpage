import { loadModel, riskBand, countWords } from './model.js';
import { createStore } from './store.js';
import { API_BASE, GOAL_TEMPLATES, LIMITS } from './config.js';
import { imageToAHash } from './ahash.js';
import { mountLang, t } from './i18n.js';
import { $, esc, pct, ageText, COLORS } from './ui.js';
import { breedOptions, MIXED_BREED } from './breeds.js';
import { sizeCorrected, isSize } from './sizecalib.js';
import { buildLink, mountShareBox, shareBoxHtml } from './sharebox.js';
import { nameRefused } from './sharelink.js';

mountLang();
const store = createStore(API_BASE);
const modelP = loadModel('model.json');
modelP.catch(() => {}); // offline: the form works without it
const form = $('#pet');
let photos = []; // { dataUrl, hash }
let photosP = Promise.resolve(); // photos still being resized
let photoTurn = 0; // only the latest choice counts
const made = new Set(); // pages made since this page was opened
let latest = null; // the page made last
const int = (id) => Math.round(Number($(id).value) || 0);

async function fillBreeds() {
  const sp = $('#species').value;
  if (!sp) { $('#breed1').innerHTML = `<option value="skip">${esc(t('err.ask.species'))}</option>`; return; }
  const { breedFreq } = await modelP;
  const label = (b) => (b.mixed ? t('breed.mixed') : b.other ? t('breed.other') : b.name ?? t('breed.id', { id: b.id }));
  $('#breed1').innerHTML = `<option value="skip">${esc(t('cr.choose'))}</option>` + breedOptions(breedFreq, sp).map((b) => `<option value="${b.id ?? ''}">${esc(label(b))}</option>`).join('');
}
const colorOpts = (none) => (none ? `<option value="0">${t('color.0')}</option>` : '') + COLORS.map(([id]) => `<option value="${id}">${t(`color.${id}`)}</option>`).join('');
$('#color1').innerHTML = colorOpts(false);
$('#color2').innerHTML = colorOpts(true);
$('#color3').innerHTML = colorOpts(true);
const loadBreeds = () => { const p = fillBreeds(); p.catch(() => {}); return p; }; // without the model the form still works
let fillBreedsP = loadBreeds();
// Two or three big buttons instead of a drop-down: one tap, not two. The hidden <select> keeps the value.
for (const seg of document.querySelectorAll('.seg')) {
  const sel = $(`#${seg.dataset.for}`);
  const sync = () => { const r = $('input:checked', seg); if (r && r.value !== sel.value) { sel.value = r.value; sel.dispatchEvent(new Event('change')); } };
  seg.addEventListener('change', sync);
  window.addEventListener('pageshow', sync); // browsers restore the radios after "back"
}
const showAge = () => { $('#ageHint').textContent = $('#ageMonths').value === '' ? t('cr.ageAny') : t('cr.ageHint', { a: ageText(int('#ageMonths')) }); };
$('#ageChips').innerHTML = [2, 6, 12, 36, 96].map((m) => `<button type="button" class="chipbtn" data-age="${m}">${esc(ageText(m))}</button>`).join('');
$('#ageChips').addEventListener('click', (e) => { const m = e.target.dataset?.age; if (m) { $('#ageMonths').value = m; showAge(); } });
$('#ageMonths').addEventListener('input', showAge);
// "Next" on a phone keyboard must not start the estimate and jump away.
form.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  e.preventDefault();
  if (e.target.id === 'name') $('#ageMonths').focus(); else e.target.blur();
});
$('#species').addEventListener('change', () => { fillBreedsP = loadBreeds(); updatePrices(); });
$('#gender').addEventListener('change', () => {
  const g = $('#gender').value === 'group';
  $('#qtyWrap').hidden = !g;
  $('#quantity').value = g ? Math.max(2, +$('#quantity').value) : 1;
});
showAge();
$('#description').addEventListener('input', () => { $('#words').textContent = countWords($('#description').value); });

// Nothing is chosen in advance, so a hurried rescuer cannot send a wrong fact without noticing. These three have no
// "not sure" in the link format or in the model, so the page asks. js/validate.js still checks the values.
const ASKED = ['species', 'ageMonths', 'gender'];
const missing = () => ASKED.filter((id) => $(`#${id}`).value === '');
let asking = false;
/** Show a short prompt at each open question and near the button. Returns true when something is still missing. */
function askMissing(focus) {
  const open = missing();
  for (const id of ASKED) {
    const box = $(`[data-for=${id}]`) || $(`#${id}`);
    $(`#${id}Err`).textContent = open.includes(id) ? t(`err.ask.${id}`) : '';
    if (open.includes(id)) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid');
  }
  const html = open.map((id) => esc(t(`err.ask.${id}`))).join('<br>');
  if ($('#createErr').innerHTML !== html) $('#createErr').innerHTML = html;
  asking = open.length > 0;
  if (asking && focus) {
    const el = $(`[data-for=${open[0]}] input`) || $(`#${open[0]}`);
    el.focus(); el.scrollIntoView({ block: 'center' });
  }
  return asking;
}
for (const ev of ['input', 'change', 'click']) form.addEventListener(ev, () => { if (asking) askMissing(false); });

function readForm() {
  const name = $('#name').value.trim();
  const b = $('#breed1').value;
  return {
    species: $('#species').value, ageMonths: int('#ageMonths'), breed1: b === '' ? null : b === 'skip' ? MIXED_BREED : Number(b), gender: $('#gender').value,
    quantity: $('#gender').value === 'group' ? Math.max(1, int('#quantity')) : 1, size: int('#size'), fur: int('#fur'), health: int('#health'),
    fee: int('#fee'), photoCount: int('#photoCount'), videoCount: 0,
    vaccinated: $('#vaccinated').value || 'unsure', dewormed: $('#dewormed').value || 'unsure', sterilised: $('#sterilised').value || 'unsure',
    description: $('#description').value, name: name || null, color1: int('#color1'), color2: int('#color2'), color3: int('#color3'),
  };
}

// Photos: downscale to <= 480 px JPEG, hash, preview.
async function loadImage(file) {
  if ('createImageBitmap' in window) { try { return await createImageBitmap(file); } catch { /* try <img> */ } }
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
async function readPhotos(input) {
  const files = [...input.files].slice(0, LIMITS.photosMax);
  const turn = ++photoTurn;
  const batch = [];
  photos = [];
  $('#thumbs').innerHTML = `<span class="muted small">${t('cr.processing')}</span>`;
  let bad = 0;
  for (const f of files) {
    try { batch.push(await processPhoto(f)); } catch { bad++; }
    if (turn !== photoTurn) return; // the rescuer chose other photos meanwhile
  }
  photos = batch;
  $('#thumbs').innerHTML = photos.map((p, i) => `<img src="${p.dataUrl}" alt="${esc(t('cr.photoN', { n: i + 1 }))}">`).join('') + (bad ? `<span class="error">${esc(t('cr.photoBad'))}</span>` : '');
  if (int('#photoCount') < photos.length) $('#photoCount').value = photos.length;
}
$('#photos').addEventListener('change', (e) => { photosP = readPhotos(e.target); });

const CARE = { vaccinated: 'cr.vac', dewormed: 'cr.dew', sterilised: 'cr.ste' };
/** One line per change, whichever way the estimate moves. */
function changeLine(x) {
  const text = CARE[x.id] ? t('care.if', { what: t(CARE[x.id]) }) : t(`sugg.${x.id}`, x.params);
  return `<li>${esc(t(`sugg.${x.dir}`, { text, from: pct(x.from), to: pct(x.to), d: Math.abs(Math.round(x.delta * 100)) }))}</li>`;
}

// Without these four answers the percentage would mislead: with the form defaults the model says 49% on average where 28%
// waited (ml/quickform_v5.py). With them it says 30%. So: no answers, no number. "Not sure" is an answer.
const NEEDED = ['vaccinated', 'dewormed', 'sterilised', 'breed1'];
const canEstimate = () => NEEDED.every((id) => $(`#${id}`).value !== (id === 'breed1' ? 'skip' : ''));

async function showEstimate() {
  if (missing().length) { $('#result').hidden = true; return; } // the age was cleared again
  await fillBreedsP;
  const ok = canEstimate();
  $('#needMore').hidden = ok; $('#estimateBody').hidden = !ok;
  $('#result').hidden = false;
  if (!ok) return;
  const model = await modelP;
  const f = readForm();
  const size = $('#listed').value;
  const adjust = (x) => sizeCorrected(x, size);
  const p = adjust(model.score(f));
  const band = riskBand(p);
  $('#riskPct').textContent = pct(p);
  $('#riskPct').className = `risk ${band.key}`;
  $('#riskText').innerHTML = `<span class="pill ${band.key}">${esc(t(`risk.${band.key}`))}</span> <span class="muted small">${esc(t('cr.avg', { p: pct(model.baseRate) }))}</span>`;
  $('#riskExplain').textContent = t('cr.riskExplain');
  $('#sizeNote').textContent = t(isSize(size) ? 'cr.sizeUsed' : 'cr.sizeUnknown', { raw: pct(model.score(f)) });
  const w = model.whatIf(f, adjust);
  $('#sugg').innerHTML = w.tips.length ? w.tips.map(changeLine).join('') : `<li>${esc(t('sugg.none'))}</li>`;
  $('#care').innerHTML = w.care.map(changeLine).join('');
  $('#careCard').hidden = !w.care.length;
}
$('#more').addEventListener('change', () => { if (!$('#result').hidden) showEstimate(); });
$('#answer').addEventListener('click', () => {
  $('#more').open = true;
  const el = $(`#${NEEDED.find((id) => ['', 'skip'].includes($(`#${id}`).value)) || NEEDED[0]}`);
  el.focus(); el.scrollIntoView({ block: 'center' });
});
$('#listed').addEventListener('change', () => { if (latest && store.setListed) store.setListed(latest, $('#listed').value).catch(() => {}); if (!$('#result').hidden) showEstimate(); });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#createErr').textContent = '';
  if (askMissing(true)) return;
  await showEstimate();
  $('#result').focus();
  $('#result').scrollIntoView({ behavior: 'smooth' });
});

/** Example price; empty while dog or cat is not chosen and the two prices differ. */
const priceFor = (g, sp) => g.amountRM[sp] ?? (g.amountRM.dog === g.amountRM.cat ? g.amountRM.dog : '');
/** Only food is ticked. A medical need is the rescuer's choice, and it needs an invoice or quote number. */
function renderGoals() {
  const sp = $('#species').value;
  $('#goals').innerHTML = GOAL_TEMPLATES.map((g) => {
    const on = g.id === 'food';
    return `<fieldset class="goal" data-goal="${g.id}"><legend class="visually-hidden">${esc(t(`goal.${g.id}`))}</legend>
      <label class="check" for="g-${g.id}-on"><input type="checkbox" id="g-${g.id}-on" ${on ? 'checked' : ''}> ${esc(t(`goal.${g.id}`))}</label>
      <div class="row goal-more" ${on ? '' : 'hidden'}><div><label for="g-${g.id}-amt">${t('cr.amount')}</label><input class="amt" id="g-${g.id}-amt" type="number" inputmode="numeric" min="1" max="5000" value="${priceFor(g, sp)}"></div>
      ${g.medical ? `<div><label for="g-${g.id}-inv">${t('cr.invoice')}</label><input class="inv" id="g-${g.id}-inv" maxlength="60" autocomplete="off" placeholder="${esc(t('cr.invoicePh'))}"></div>` : ''}</div></fieldset>`;
  }).join('');
}
renderGoals();
$('#goals').addEventListener('change', (e) => { if (e.target.type === 'checkbox') $('.goal-more', e.target.closest('[data-goal]')).hidden = !e.target.checked; });
/** Dog and cat prices differ. Amounts the rescuer typed are kept. */
function updatePrices() {
  const sp = $('#species').value;
  for (const g of GOAL_TEMPLATES) { const el = $(`#g-${g.id}-amt`); if (el.value === '' || Object.values(g.amountRM).includes(+el.value)) el.value = priceFor(g, sp); }
}

/** Turn validator messages into the reader's language and point at the field: returns { text, field }. */
function friendlyError(msg) {
  const m = /^(\w+): (amount|a vet invoice)/.exec(msg);
  if (m) {
    const goal = t(`goal.${m[1]}`);
    return m[2] === 'amount' ? { text: t('err.goalAmount', { goal }), field: `#g-${m[1]}-amt` } : { text: t('err.invoice', { goal }), field: `#g-${m[1]}-inv` };
  }
  if (/goals required/.test(msg)) return { text: t('err.noGoal'), field: '#g-food-on' };
  if (/^name must not/.test(msg)) return { text: t('err.name'), field: '#name' };
  if (/^ageMonths/.test(msg)) return { text: t('err.age'), field: '#ageMonths' };
  if (/storage is full/.test(msg)) return { text: t('err.storage'), field: null };
  return { text: msg, field: null };
}

$('#create').addEventListener('click', async () => {
  $('#createErr').textContent = '';
  for (const el of document.querySelectorAll('#goals [aria-invalid],#name[aria-invalid]')) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
  if (askMissing(true)) return;
  $('#create').disabled = true;
  for (let p = null; p !== photosP;) { p = photosP; await p; } // a quick tap must not lose the photo, or use a replaced one
  const goals = [...document.querySelectorAll('[data-goal]')]
    .filter((d) => d.querySelector('input[type=checkbox]').checked)
    .map((d) => ({ id: d.dataset.goal, amountRM: Math.round(Number(d.querySelector('.amt').value)), invoiceRef: d.querySelector('.inv')?.value.trim() || undefined }));
  const input = { form: readForm(), photos: photos.map((p) => p.dataUrl), photoHashes: photos.map((p) => p.hash), goals, listed: $('#listed').value || undefined, risk: await modelP.then((m) => m.score(readForm()), () => 0) }; // the page works without the model; the stored score is never shown
  try {
    if (nameRefused(input.form.name)) throw new Error('name must not claim a check, an organisation or an amount of money');
    const r = await store.createPet(input);
    // Correcting a page and making it again is normal: do not warn about the rescuer's own photo from a minute ago.
    const items = (r.warnings || []).map((w) => ({ ...w, matches: w.matches.filter((m) => !made.has(m.id)) })).filter((w) => w.matches.length).map((w) => `${esc(t('cr.dupItem', { n: w.photo + 1 }))} ${w.matches.map((m) => `<a href="pet.html?id=${encodeURIComponent(m.id)}">${esc(t('cr.anotherPage'))}</a>`).join(', ')}`);
    $('#warn').innerHTML = items.length ? `<p class="notice" role="alert">${t('cr.dup', { list: items.join('; ') })}</p>` : '';
    made.add(r.id); latest = r.id; clearDraft();
    $('#openPage').href = `pet.html?id=${encodeURIComponent(r.id)}`;
    $('#storeNote').textContent = t(store.kind !== 'local' ? 'cr.storeWorker' : store.temporary ? 'cr.storeTemp' : 'cr.storeLocal');
    $('#openPage').hidden = store.temporary === true; // not saved: another page could not show it
    if (store.kind === 'local') {
      const pet = await store.getPet(r.id);
      $('#share').innerHTML = shareBoxHtml(pet);
      mountShareBox(pet, buildLink(pet));
    }
    $('#done').hidden = false;
    await showEstimate().catch(() => {}); // no estimate without the model
    $('#done').focus();
    $('#done').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    const errs = (e.details || [e.message]).map(friendlyError);
    $('#createErr').innerHTML = errs.map((x) => esc(x.text)).join('<br>');
    const fields = errs.map((x) => x.field && $(x.field)).filter(Boolean);
    for (const el of fields) { el.setAttribute('aria-invalid', 'true'); if (el.id !== 'ageMonths') el.setAttribute('aria-describedby', 'createErr'); }
    const age = errs.find((x) => x.field === '#ageMonths');
    if (age) $('#ageMonthsErr').textContent = age.text;
    fields[0]?.focus();
  } finally {
    $('#create').disabled = false;
  }
});

// Changing the language reloads the page, and a phone may drop the tab. Keep what was typed until the page is made.
// Only in this tab (sessionStorage). Photos are too big for this and must be chosen again.
const DRAFT = 'pawpage:draft';
const drafted = () => [...document.querySelectorAll('#pet input:not([type=file]):not([type=radio]),#pet select:not(#breed1),#pet textarea,#goals input')];
function clearDraft() { try { window.sessionStorage.removeItem(DRAFT); } catch { /* storage blocked */ } }
function saveDraft() {
  try { window.sessionStorage.setItem(DRAFT, JSON.stringify(Object.fromEntries(drafted().map((el) => [el.id, el.type === 'checkbox' ? el.checked : el.value])))); } catch { /* storage blocked */ }
}
function restoreDraft() {
  let d = null;
  try { d = JSON.parse(window.sessionStorage.getItem(DRAFT)); } catch { /* none */ }
  if (!d) return;
  for (const seg of document.querySelectorAll('.seg')) {
    const r = [...seg.querySelectorAll('input')].find((x) => x.value === d[seg.dataset.for]);
    if (r) { r.checked = true; seg.dispatchEvent(new Event('change')); }
  }
  for (const el of drafted()) {
    if (!(el.id in d)) continue;
    if (el.type === 'checkbox') { el.checked = d[el.id] === true; $('.goal-more', el.closest('[data-goal]')).hidden = !el.checked; } else el.value = d[el.id];
  }
  showAge();
  $('#words').textContent = countWords($('#description').value);
}
restoreDraft();
// Back to this form after the page was deleted: start empty, so the next person on this phone does not see it.
window.addEventListener('pageshow', (e) => { if (e.persisted && latest && store.canDelete && !store.canDelete(latest) && !store.temporary) location.replace('create.html'); });
for (const el of [form, $('#goals')]) for (const ev of ['input', 'change', 'click']) el.addEventListener(ev, saveDraft);
$('#jsWait').hidden = true; // last line: everything above works in this browser
