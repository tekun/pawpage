import { loadModel, riskBand } from './model.js';
import { createStore } from './store.js';
import { API_BASE, MATCH, PRICES_NOTE } from './config.js';
import { totals, goalRemaining, suggestedGift } from './campaign.js';
import { randomId } from './ids.js';
import { $, esc, petImage, ageText, bar } from './ui.js';
import { drawCard, CARD_W, CARD_H } from './card.js';

const store = createStore(API_BASE);
const params = new URLSearchParams(location.search);
const id = params.get('id') || '';
const main = $('#main');
let pet = null;
let model = null;
let method = 'sim-qr';
let currentGoal = null;

async function init() {
  [model, pet] = await Promise.all([loadModel('model.json').catch(() => null), store.getPet(id)]);
  if (!pet) { main.innerHTML = '<h1>Page not found</h1><p><a href="index.html">See all pets</a></p>'; return; }
  render();
}

function render(extraTop = '') {
  const f = pet.form;
  const name = f.name || 'This pet';
  document.title = `Sponsor ${name} · PawPage`;
  const t = totals(pet);
  const band = model ? riskBand(model.score(f)) : null;
  const matchLeft = MATCH.enabled ? Math.max(0, MATCH.capRM - (pet.matchedRM || 0)) : 0;
  const owner = store.ownerKey(pet.id);
  const gifts = (pet.gifts || []).slice(-5).reverse();
  main.innerHTML = `${extraTop}
    ${params.get('ref') ? '<p class="notice">A friend shared this page with you.</p>' : ''}
    <img class="hero-photo" src="${esc(petImage(pet))}" alt="${esc(name)}">
    <h1>${esc(name)}</h1>
    <div>${band ? `<span class="pill ${band.key}">${esc(band.label)}</span>` : ''}${pet.synthetic ? '<span class="pill demo">Demo profile (synthetic)</span>' : ''}${pet.rescuer?.verified ? '<span class="pill sim">✓ Verified rescuer (simulated)</span>' : '<span class="pill">Rescuer not verified</span>'}${pet.duplicateWarnings ? '<span class="pill mid">Photo similar to another page</span>' : ''}</div>
    <p class="muted">${f.species === 'cat' ? 'Cat' : 'Dog'} · ${ageText(f.ageMonths)}${f.gender === 'group' ? ` · group of ${f.quantity}` : ` · ${f.gender}`} · vaccinated: ${f.vaccinated} · sterilised: ${f.sterilised}</p>
    ${band ? '<p class="muted small">Long-stay risk is an estimate from patterns in past public listings, not a judgement of this pet.</p>' : ''}
    <div class="card"><h3>Story</h3><p>${esc(f.description || 'No story yet.').replace(/\n/g, '<br>')}</p></div>
    <div class="card">
      <h3>Goals</h3>
      <p><strong>RM${t.raised}</strong> of RM${t.target} raised${pet.giftCount ? ` · ${pet.giftCount} sponsor${pet.giftCount === 1 ? '' : 's'}` : ' · be the first sponsor'}</p>
      ${bar(t.raised, t.target)}
      ${matchLeft > 0 ? `<p class="notice sim small">${esc(MATCH.label)}. RM${matchLeft} of matching left.</p>` : ''}
      ${pet.goals.map((g) => {
        const left = goalRemaining(g);
        return `<div class="goal"><div class="row" style="align-items:center"><div><strong>${esc(g.label)}</strong>
          <div class="muted small">RM${Math.min(g.raisedRM, g.amountRM)} of RM${g.amountRM}${g.invoiceRef ? ` · vet invoice ref ${esc(g.invoiceRef)}` : ''}</div></div>
          <div style="flex:0 0 auto">${left > 0 ? `<button class="btn" data-sponsor="${esc(g.id)}">Sponsor</button>` : '<span class="pill low">Funded</span>'}</div></div>
          ${bar(Math.min(g.raisedRM, g.amountRM), g.amountRM)}</div>`;
      }).join('')}
      <p class="muted small">${esc(PRICES_NOTE)}</p>
    </div>
    ${gifts.length ? `<div class="card"><h3>Recent sponsors</h3><ul>${gifts.map((g) => `<li>${esc(g.name)} gave RM${g.amountRM}${g.matchedRM ? ` (+RM${g.matchedRM} matched)` : ''} for ${esc(pet.goals.find((x) => x.id === g.goalId)?.label || g.goalId)}</li>`).join('')}</ul></div>` : ''}
    ${owner && !pet.rescuer?.verified ? `<div class="card" id="verifyCard"><h3>Verify as a rescuer (simulated)</h3>
      <p class="muted small">You created this page. In a live version a reviewer would check your registration and a recent vet invoice before showing the badge. Here the check is simulated.</p>
      <label for="reg">Organisation or registration number</label><input id="reg" maxlength="40" placeholder="e.g. PPM-001-10-2026">
      <label class="check"><input type="checkbox" id="regOk"> I can show the vet invoices listed above on request</label>
      <div id="verErr" class="error"></div><button class="btn secondary" id="verify">Request verification (simulated)</button></div>` : ''}
    <p><a href="index.html#pets">← All pets</a></p>`;

  main.querySelectorAll('[data-sponsor]').forEach((b) => b.addEventListener('click', () => openCheckout(b.dataset.sponsor)));
  $('#verify')?.addEventListener('click', verify);
}

async function verify() {
  const reg = $('#reg').value.trim();
  if (!$('#regOk').checked) { $('#verErr').textContent = 'Please confirm you can show the vet invoices.'; return; }
  $('#verify').disabled = true;
  $('#verErr').textContent = 'Checking registration… (simulated)';
  await new Promise((r) => setTimeout(r, 900));
  try {
    pet = (await store.verify(pet.id, store.ownerKey(pet.id), reg)).pet;
    render('<p class="notice sim">Verification approved (simulated). The badge now shows on this page.</p>');
  } catch (e) {
    $('#verErr').textContent = (e.details || [e.message]).join('; ');
    $('#verify').disabled = false;
  }
}

// Simulated QR: a deterministic pattern with finder squares. It encodes nothing.
function drawFakeQr(seed) {
  const c = $('#qr'); const ctx = c.getContext('2d'); const n = 29;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, n, n); ctx.fillStyle = '#111';
  let s = [...seed].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { s = (s * 1103515245 + 12345) >>> 0; if (s & 0x10000) ctx.fillRect(x, y, 1, 1); }
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    ctx.fillStyle = '#111'; ctx.fillRect(x, y, 7, 7); ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y + 1, 5, 5); ctx.fillStyle = '#111'; ctx.fillRect(x + 2, y + 2, 3, 3);
  }
}

function setMethod(m) {
  method = m;
  $('#tabQr').setAttribute('aria-selected', String(m === 'sim-qr'));
  $('#tabCard').setAttribute('aria-selected', String(m === 'sim-card'));
  $('#paneQr').hidden = m !== 'sim-qr';
  $('#paneCard').hidden = m !== 'sim-card';
}
$('#tabQr').addEventListener('click', () => setMethod('sim-qr'));
$('#tabCard').addEventListener('click', () => setMethod('sim-card'));
$('#coCancel').addEventListener('click', () => $('#checkout').close());

function openCheckout(goalId) {
  currentGoal = pet.goals.find((g) => g.id === goalId);
  const left = goalRemaining(currentGoal);
  $('#coTitle').textContent = `${currentGoal.label} for ${pet.form.name || 'this pet'}`;
  $('#coAmount').max = left;
  $('#coAmount').value = suggestedGift(pet, currentGoal);
  $('#coHint').textContent = `RM${left} still needed. ${(pet.gifts || []).length ? 'Suggested amount is the median of past gifts.' : ''}`;
  $('#coErr').textContent = '';
  drawFakeQr(pet.id + goalId);
  setMethod('sim-qr');
  $('#coPay').disabled = false;
  $('#checkout').showModal();
}

$('#coPay').addEventListener('click', async () => {
  $('#coPay').disabled = true;
  $('#coErr').textContent = '';
  const amountRM = Math.round(Number($('#coAmount').value));
  try {
    const res = await store.sponsor(pet.id, { goalId: currentGoal.id, amountRM, method, displayName: $('#coName').value.trim() || null });
    pet = res.pet;
    $('#checkout').close();
    const ref = randomId(8);
    const shareUrl = `${location.origin}${location.pathname}?id=${encodeURIComponent(pet.id)}&ref=${ref}`;
    render(`<div class="card" id="thanks"><h3>Thank you! (simulated payment)</h3>
      <p>You gave RM${amountRM} for ${esc(currentGoal.label.toLowerCase())}${res.matchedRM ? `, and the demo sponsor matched RM${res.matchedRM}` : ''}.</p>
      <img class="sharecard" id="cardImg" alt="I sponsored card">
      <div class="row"><a class="btn" id="dl" download="pawpage-sponsor-card.png">Download card</a><button class="btn secondary" id="share">Share link</button></div>
      <p class="muted small" id="shareMsg"></p></div>`);
    const blob = await makeCard(amountRM, currentGoal.label);
    const url = URL.createObjectURL(blob);
    $('#cardImg').src = url; $('#dl').href = url;
    $('#share').addEventListener('click', async () => {
      const text = `I sponsored ${pet.form.name || 'a shelter pet'} on PawPage. You can help too:`;
      try {
        if (navigator.share) await navigator.share({ title: 'PawPage', text, url: shareUrl });
        else { await navigator.clipboard.writeText(`${text} ${shareUrl}`); $('#shareMsg').textContent = 'Link copied.'; }
      } catch { $('#shareMsg').textContent = shareUrl; }
    });
    $('#thanks').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    $('#coErr').textContent = (e.details || [e.message]).join('; ');
    $('#coPay').disabled = false;
  }
});

function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

/** 1080x1920 "I sponsored <name>" card for stories/status. */
async function makeCard(amountRM, goalLabel) {
  const c = document.createElement('canvas'); c.width = CARD_W; c.height = CARD_H;
  const img = await loadImg(petImage(pet)).catch(() => null);
  drawCard(c.getContext('2d'), pet, img, amountRM, goalLabel);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

init().catch((e) => { main.innerHTML = `<p class="error">Could not load this page: ${esc(e.message)}</p>`; });
