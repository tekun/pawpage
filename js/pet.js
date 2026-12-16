import { loadModel, riskBand } from './model.js';
import { createStore } from './store.js';
import { API_BASE, MATCH } from './config.js';
import { totals, goalRemaining, suggestedGift } from './campaign.js';
import { randomId } from './ids.js';
import { mountLang, t } from './i18n.js';
import { $, esc, petImage, ageText, bar } from './ui.js';
import { drawCard, CARD_W, CARD_H } from './card.js';

mountLang();
const store = createStore(API_BASE);
const params = new URLSearchParams(location.search);
const id = params.get('id') || '';
const main = $('#main');
let pet = null;
let model = null;
let method = 'sim-qr';
let currentGoal = null;
let opener = null;

const goalName = (g) => t(`goal.${g.id}`) || g.label;
const petName = () => pet.form.name || t('pt.thisPet');

async function init() {
  [model, pet] = await Promise.all([loadModel('model.json').catch(() => null), store.getPet(id)]);
  if (!pet) {
    document.title = `${t('pt.notFound')} · PawPage`;
    main.innerHTML = `<h1>${t('pt.notFound')}</h1><p><a href="index.html">${t('pt.seeAll')}</a></p>`;
    return;
  }
  render();
}

function render(extraTop = '') {
  const f = pet.form;
  const name = petName();
  document.title = t('pt.title', { name });
  const tt = totals(pet);
  const band = model ? riskBand(model.score(f)) : null;
  const matchLeft = MATCH.enabled ? Math.max(0, MATCH.capRM - (pet.matchedRM || 0)) : 0;
  const owner = store.ownerKey(pet.id);
  const gifts = (pet.gifts || []).slice(-5).reverse();
  const species = t(f.species === 'cat' ? 'common.cat' : 'common.dog');
  const heroAlt = pet.photos?.length ? t('pt.heroAlt', { name }) : t('pt.artAlt', { species: species.toLowerCase() });
  const sponsorsLine = pet.giftCount ? (pet.giftCount === 1 ? t('pt.sponsor1') : t('pt.sponsors', { n: pet.giftCount })) : t('pt.first');
  main.innerHTML = `${extraTop}
    ${params.get('ref') ? `<p class="notice">${t('pt.friend')}</p>` : ''}
    <img class="hero-photo" src="${esc(petImage(pet))}" alt="${esc(heroAlt)}">
    <h1>${esc(name)}</h1>
    <div>${band ? `<span class="pill ${band.key}">${esc(t(`risk.${band.key}`))}</span>` : ''}${pet.synthetic ? `<span class="pill demo">${t('pt.synthetic')}</span>` : ''}${pet.rescuer?.verified ? `<span class="pill sim">✓ ${t('common.verified')}</span>` : `<span class="pill">${t('pt.notVerified')}</span>`}${pet.duplicateWarnings ? `<span class="pill mid">${t('pt.dup')}</span>` : ''}</div>
    <p class="muted">${species} · ${ageText(f.ageMonths)} · ${f.gender === 'group' ? t('pt.groupOf', { n: f.quantity }) : t(`g.${f.gender}`)} · ${t('pt.facts', { v: t(`yn.${f.vaccinated}`), s: t(`yn.${f.sterilised}`) })}</p>
    ${band ? `<p class="muted small">${t('pt.riskNote')}</p>` : ''}
    <section class="card" aria-labelledby="storyTitle"><h2 class="h3" id="storyTitle">${t('pt.story')}</h2><p>${esc(f.description || t('pt.noStory')).replace(/\n/g, '<br>')}</p></section>
    <section class="card" aria-labelledby="goalsTitle">
      <h2 class="h3" id="goalsTitle">${t('pt.goals')}</h2>
      <p><strong>${t('common.raised', tt)}</strong> · ${sponsorsLine}</p>
      ${bar(tt.raised, tt.target)}
      ${matchLeft > 0 ? `<p class="notice sim small">${t('pt.match', { cap: MATCH.capRM, left: matchLeft })}</p>` : ''}
      ${pet.goals.map((g) => {
        const left = goalRemaining(g);
        const gn = goalName(g);
        return `<div class="goal"><div class="row center-y"><div><h3 class="goal-name">${esc(gn)}</h3>
          <div class="muted small">${t('pt.goalOf', { a: Math.min(g.raisedRM, g.amountRM), b: g.amountRM })}${g.invoiceRef ? ` · ${esc(t('pt.invoice', { r: g.invoiceRef }))}` : ''}</div></div>
          <div class="shrink">${left > 0 ? `<button class="btn" data-sponsor="${esc(g.id)}" aria-label="${esc(t('pt.sponsorAria', { goal: gn }))}">${t('pt.sponsorBtn')}</button>` : `<span class="pill low">${t('pt.funded')}</span>`}</div></div>
          ${bar(Math.min(g.raisedRM, g.amountRM), g.amountRM, gn)}</div>`;
      }).join('')}
      <p class="muted small">${t('prices.note')}</p>
    </section>
    ${gifts.length ? `<section class="card" aria-labelledby="recentTitle"><h2 class="h3" id="recentTitle">${t('pt.recent')}</h2><ul>${gifts.map((g) => `<li>${esc(t('pt.gave', {
      name: !g.name || g.name === 'A kind person' ? t('pt.anon') : g.name,
      a: g.amountRM,
      m: g.matchedRM ? t('pt.matched', { n: g.matchedRM }) : '',
      goal: t(`goal.${g.goalId}`),
    }))}</li>`).join('')}</ul></section>` : ''}
    ${owner && !pet.rescuer?.verified ? `<section class="card" id="verifyCard" aria-labelledby="verifyTitle"><h2 class="h3" id="verifyTitle">${t('pt.verifyTitle')}</h2>
      <p class="muted small">${t('pt.verifyText')}</p>
      <label for="reg">${t('pt.reg')}</label><input id="reg" maxlength="40" autocomplete="off" placeholder="PPM-001-10-2026">
      <label class="check" for="regOk"><input type="checkbox" id="regOk"> ${t('pt.regOk')}</label>
      <div id="verErr" class="error" role="alert"></div><button class="btn secondary" id="verify">${t('pt.verifyBtn')}</button></section>` : ''}
    <p><a href="index.html#pets">${t('pt.back')}</a></p>`;

  main.querySelectorAll('[data-sponsor]').forEach((b) => b.addEventListener('click', () => openCheckout(b.dataset.sponsor, b)));
  $('#verify')?.addEventListener('click', verify);
}

async function verify() {
  const reg = $('#reg').value.trim();
  if (!$('#regOk').checked) { $('#verErr').textContent = t('pt.confirmInv'); return; }
  $('#verify').disabled = true;
  $('#verErr').textContent = t('pt.checking');
  await new Promise((r) => setTimeout(r, 900));
  try {
    pet = (await store.verify(pet.id, store.ownerKey(pet.id), reg)).pet;
    render(`<p class="notice sim" role="status">${t('pt.approved')}</p>`);
  } catch (e) {
    $('#verErr').textContent = (e.details || [e.message]).join('; ');
    $('#verify').disabled = false;
  }
}

// Simulated QR: a deterministic pattern with finder squares. It encodes nothing.
function drawFakeQr(seed) {
  const ctx = $('#qr').getContext('2d');
  if (!ctx) return;
  const n = 29;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, n, n); ctx.fillStyle = '#111';
  let s = [...seed].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { s = (s * 1103515245 + 12345) >>> 0; if (s & 0x10000) ctx.fillRect(x, y, 1, 1); }
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    ctx.fillStyle = '#111'; ctx.fillRect(x, y, 7, 7); ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y + 1, 5, 5); ctx.fillStyle = '#111'; ctx.fillRect(x + 2, y + 2, 3, 3);
  }
}

function setMethod(m, focus = false) {
  method = m;
  const qr = m === 'sim-qr';
  $('#tabQr').setAttribute('aria-selected', String(qr));
  $('#tabCard').setAttribute('aria-selected', String(!qr));
  $('#tabQr').tabIndex = qr ? 0 : -1;
  $('#tabCard').tabIndex = qr ? -1 : 0;
  $('#paneQr').hidden = !qr;
  $('#paneCard').hidden = qr;
  if (focus) (qr ? $('#tabQr') : $('#tabCard')).focus();
}
$('#tabQr').addEventListener('click', () => setMethod('sim-qr'));
$('#tabCard').addEventListener('click', () => setMethod('sim-card'));
// Arrow keys move between tabs (ARIA tabs pattern).
for (const tab of [$('#tabQr'), $('#tabCard')]) {
  tab.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setMethod(method === 'sim-qr' ? 'sim-card' : 'sim-qr', true); }
  });
}
$('#coCancel').addEventListener('click', () => $('#checkout').close());
$('#checkout').addEventListener('close', () => opener?.focus?.());

function openCheckout(goalId, from) {
  opener = from;
  currentGoal = pet.goals.find((g) => g.id === goalId);
  const left = goalRemaining(currentGoal);
  $('#coTitle').textContent = t('co.title', { goal: goalName(currentGoal), name: petName() });
  $('#coAmount').max = left;
  $('#coAmount').value = suggestedGift(pet, currentGoal);
  $('#coHint').textContent = `${t('co.left', { n: left })} ${(pet.gifts || []).length ? t('co.median') : ''}`;
  $('#coErr').textContent = '';
  drawFakeQr(pet.id + goalId);
  setMethod('sim-qr');
  $('#coPay').disabled = false;
  $('#checkout').showModal();
  $('#coAmount').focus();
}

$('#coPay').addEventListener('click', async () => {
  $('#coPay').disabled = true;
  $('#coErr').textContent = '';
  const amountRM = Math.round(Number($('#coAmount').value));
  try {
    const res = await store.sponsor(pet.id, { goalId: currentGoal.id, amountRM, method, displayName: $('#coName').value.trim() || null });
    pet = res.pet;
    opener = null;
    $('#checkout').close();
    const ref = randomId(8);
    const shareUrl = `${location.origin}${location.pathname}?id=${encodeURIComponent(pet.id)}&ref=${ref}`;
    const gn = goalName(currentGoal);
    render(`<section class="card" id="thanks" tabindex="-1" aria-labelledby="thanksTitle"><h2 class="h3" id="thanksTitle">${t('ty.title')}</h2>
      <p>${esc(res.matchedRM ? t('ty.gaveMatched', { a: amountRM, goal: gn.toLowerCase(), m: res.matchedRM }) : t('ty.gave', { a: amountRM, goal: gn.toLowerCase() }))}</p>
      <img class="sharecard" id="cardImg" alt="${esc(t('ty.cardAlt', { name: petName(), goal: gn, a: amountRM }))}">
      <div class="row"><a class="btn" id="dl" download="pawpage-sponsor-card.png">${t('ty.download')}</a><button class="btn secondary" id="share">${t('ty.share')}</button></div>
      <p class="muted small" id="shareMsg" role="status"></p></section>`);
    $('#thanks').focus();
    $('#thanks').scrollIntoView({ behavior: 'smooth' });
    $('#share').addEventListener('click', async () => {
      const text = t('ty.shareText', { name: pet.form.name || t('card.shelterPet') });
      try {
        if (navigator.share) await navigator.share({ title: 'PawPage', text, url: shareUrl });
        else { await navigator.clipboard.writeText(`${text} ${shareUrl}`); $('#shareMsg').textContent = t('ty.copied'); }
      } catch { $('#shareMsg').textContent = shareUrl; }
    });
    const blob = await makeCard(amountRM, gn);
    if (blob) {
      const url = URL.createObjectURL(blob);
      $('#cardImg').src = url; $('#dl').href = url;
    }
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
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const img = await loadImg(petImage(pet)).catch(() => null);
  drawCard(ctx, pet, img, amountRM, goalLabel, t);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

init().catch((e) => { main.innerHTML = `<p class="error" role="alert">${esc(t('pt.err', { e: e.message }))}</p>`; });
