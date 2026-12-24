// Sponsor page. The long-stay score is not loaded or shown here: it is for the rescuer and for sponsor funds only.
import { createStore } from './store.js';
import { API_BASE, MATCH } from './config.js';
import { totals, goalRemaining, suggestedGift } from './campaign.js';
import { randomId } from './ids.js';
import { mountLang, t, getLang } from './i18n.js';
import { $, esc, petImage, ageText, bar } from './ui.js';
import { drawCard, drawUpdateCard } from './card.js';
import { buildLink, makeCanvas, mountShareBox, shareBoxHtml } from './sharebox.js';
import { askDelete, deleteButton } from './deletebox.js';
import { sponsorWall, updateOptions, updateText, whatsappText, whatsappUrl } from './donorloop.js';

mountLang();
const store = createStore(API_BASE);
const params = new URLSearchParams(location.search);
const id = params.get('id') || '';
const main = $('#main');
let pet = null;
let shared = null; // built share link of a page that exists only in this browser
let method = 'sim-qr';
let currentGoal = null;
let opener = null;

const goalName = (g) => t(`goal.${g.id}`) || g.label;
const petName = () => pet.form.name || t('pt.thisPet');
const pageUrl = (ref) => `${location.origin}${location.pathname}?id=${encodeURIComponent(pet.id)}${ref ? `&ref=${ref}` : ''}`;
// Demo pets and server pages open anywhere by id. A page saved only in this browser needs a link that carries its data.
const needsLink = () => store.kind === 'local' && !pet.synthetic;
let waOpts = {};
const shareUrlFor = (ref) => (needsLink() ? shared?.url || '' : pageUrl(ref));
const waHref = (opts) => whatsappUrl(whatsappText(pet, opts, t));
const waLink = (opts, id) => {
  waOpts[id] = opts;
  return `<a class="btn secondary wa" id="${id}" href="${esc(waHref(opts))}" target="_blank" rel="noopener" aria-label="${esc(t('wa.btnAria', { name: petName() }))}">${t('wa.btn')}</a>`;
};

function wallHtml() {
  const w = sponsorWall(pet);
  if (!w.named.length && !w.anonymous) return '';
  const chips = w.named.map((n) => `<li class="chip">${esc(n.name)}${n.gifts > 1 ? ` <span class="muted small">· ${t('wall.gifts', { n: n.gifts })}</span>` : ''}</li>`);
  if (w.more) chips.push(`<li class="chip">${t('wall.more', { n: w.more })}</li>`);
  if (w.anonymous) chips.push(`<li class="chip">${t('wall.anon', { n: w.anonymous })}</li>`);
  return `<section class="card" aria-labelledby="wallTitle"><h2 class="h3" id="wallTitle">${t('wall.title')}</h2><ul class="wall">${chips.join('')}</ul><p class="muted small">${t('wall.note')}</p></section>`;
}

function updatesHtml(owner) {
  const ups = (pet.updates || []).slice().reverse();
  const opts = owner ? updateOptions(pet) : [];
  if (!ups.length && !opts.length) return '';
  const list = ups.length ? `<ul class="updates">${ups.map((u) => `<li><span aria-hidden="true">✓ </span>${esc(updateText(u, pet, t))} <span class="muted small">${esc(new Date(u.ts).toLocaleDateString(getLang() === 'ms' ? 'ms-MY' : 'en-MY'))}</span></li>`).join('')}</ul>` : '';
  const post = opts.length ? `<div class="post-update"><h3 class="h3">${t('up.post')}</h3><p class="muted small">${t('up.postNote')}</p><div class="row">${opts.map((o) => `<button class="btn secondary" data-update="${esc(o.goalId)}:${o.kind}">${esc(t(`up.btn.${o.kind}`, { goal: goalName({ id: o.goalId }) }))}</button>`).join('')}</div><div id="upErr" class="error" role="alert"></div></div>` : '';
  return `<section class="card" aria-labelledby="upTitle"><h2 class="h3" id="upTitle">${t('up.title')}</h2>${list}${post}</section>`;
}

async function init() {
  pet = await store.getPet(id);
  if (!pet) {
    document.title = `${t('pt.notFound')} · PawPage`;
    main.innerHTML = `<h1>${t('pt.notFound')}</h1><p><a href="index.html">${t('pt.seeAll')}</a></p>`;
    return;
  }
  render();
}

const shareNote = () => (needsLink() ? `<p class="muted small">${t('share.short')}</p>` : '');
const shareHtml = () => (needsLink() ? shareBoxHtml(pet) : `<p>${waLink({ kind: 'ask', url: pageUrl() }, 'waAsk')}</p>`);

/** Build the link once, then put it into every WhatsApp button on the page. */
let linkP = null;
async function fillShare() {
  if (!needsLink()) return;
  if (!linkP) linkP = buildLink(pet); // not ??=: Safari before 14 refuses the whole file
  mountShareBox(pet, linkP);
  try { shared = await linkP; } catch { return; } // the box shows the message
  for (const [k, opts] of Object.entries(waOpts)) { const a = document.getElementById(k); if (a) a.href = waHref({ ...opts, url: shared.url }); }
}

function render(extraTop = '') {
  waOpts = Object.fromEntries(Object.entries(waOpts).filter(([k]) => extraTop.includes(`id="${k}"`)));
  const f = pet.form;
  const name = petName();
  document.title = t('pt.title', { name });
  const tt = totals(pet);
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
    <div>${pet.synthetic ? `<span class="pill demo">${t('pt.synthetic')}</span>` : ''}${pet.rescuer?.verified ? `<span class="pill sim">✓ ${t('common.verified')}</span>` : `<span class="pill">${t('pt.notVerified')}</span>`}${pet.duplicateWarnings ? `<span class="pill mid">${t('pt.dup')}</span>` : ''}</div>
    <p class="muted">${species} · ${ageText(f.ageMonths)} · ${f.gender === 'group' ? t('pt.groupOf', { n: f.quantity }) : t(`g.${f.gender}`)} · ${t('pt.facts', { v: t(`yn.${f.vaccinated}`), s: t(`yn.${f.sterilised}`) })}</p>
    ${shareHtml()}
    ${updatesHtml(owner)}
    <section class="card" aria-labelledby="storyTitle"><h2 class="h3" id="storyTitle">${t('pt.story')}</h2><p${f.description && String(pet.id || '').startsWith('demo') ? ' lang="en"' : ''}>${esc(f.description || t('pt.noStory')).replace(/\n/g, '<br>')}</p></section>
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
    ${wallHtml()}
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
    ${store.canDelete(pet.id) ? `<section class="card" aria-labelledby="delCardTitle"><h2 class="h3" id="delCardTitle">${t('del.cardTitle')}</h2><p class="muted small">${t('del.links')}</p>${deleteButton(pet)}</section>` : ''}
    <p><a href="index.html#pets">${t('pt.back')}</a></p>`;

  main.querySelectorAll('[data-sponsor]').forEach((b) => b.addEventListener('click', () => openCheckout(b.dataset.sponsor, b)));
  $('#verify')?.addEventListener('click', verify);
  $('[data-delete]', main)?.addEventListener('click', (e) => askDelete(store, pet, e.currentTarget, deleted));
  fillShare();
  main.querySelectorAll('[data-update]').forEach((b) => b.addEventListener('click', () => postUpdate(b)));
}

function deleted(msg) {
  document.title = `${t('del.gone')} · PawPage`;
  main.innerHTML = `<h1 id="gone" tabindex="-1">${t('del.gone')}</h1><p>${esc(msg)}</p><p>${t('del.links')}</p><p><a href="index.html#pets">${t('pt.seeAll')}</a></p>`;
  $('#gone').focus();
}

async function postUpdate(btn) {
  const [goalId, kind] = btn.dataset.update.split(':');
  btn.disabled = true;
  try {
    pet = (await store.postUpdate(pet.id, store.ownerKey(pet.id), { goalId, kind })).pet;
    const u = pet.updates[pet.updates.length - 1];
    const text = updateText(u, pet, t);
    render(`<section class="card" id="upDone" tabindex="-1" aria-labelledby="upDoneTitle"><h2 class="h3" id="upDoneTitle">${t('up.posted')}</h2>
      <img class="sharecard" id="upCardImg" alt="${esc(t('up.cardAlt', { text }))}">
      <div class="row"><a class="btn" id="upDl" download="pawpage-update-card.png">${t('up.card')}</a>${waLink({ kind: 'update', update: u, url: shareUrlFor() }, 'waUpdate')}</div>${shareNote()}</section>`);
    $('#upDone').focus();
    const blob = await makeCanvas(pet, (ctx, img) => drawUpdateCard(ctx, pet, img, u, t));
    if (blob) { const url = URL.createObjectURL(blob); $('#upCardImg').src = url; $('#upDl').href = url; }
  } catch (e) {
    const err = $('#upErr');
    if (err) err.textContent = (e.details || [e.message]).join('; ');
    btn.disabled = false;
  }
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
// Safari before 15.4 has no <dialog> methods.
const openDialog = () => { const d = $('#checkout'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };
const closeDialog = () => { const d = $('#checkout'); if (d.close) d.close(); else { d.removeAttribute('open'); opener?.focus?.(); } };
$('#coCancel').addEventListener('click', closeDialog);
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
  $('#coAmount').removeAttribute('aria-invalid');
  $('#coAmount').setAttribute('aria-describedby', 'coHint');
  drawFakeQr(pet.id + goalId);
  setMethod('sim-qr');
  $('#coPay').disabled = false;
  openDialog();
  $('#coAmount').focus();
}

$('#coPay').addEventListener('click', async () => {
  $('#coPay').disabled = true;
  $('#coErr').textContent = '';
  $('#coAmount').removeAttribute('aria-invalid');
  const amountRM = Math.round(Number($('#coAmount').value));
  try {
    const res = await store.sponsor(pet.id, { goalId: currentGoal.id, amountRM, method, displayName: $('#coName').value.trim() || null });
    pet = res.pet;
    opener = null;
    closeDialog();
    const ref = randomId(8);
    const shareUrl = shareUrlFor(ref);
    const gn = goalName(currentGoal);
    render(`<section class="card" id="thanks" tabindex="-1" aria-labelledby="thanksTitle"><h2 class="h3" id="thanksTitle">${t('ty.title')}</h2>
      <p>${esc(res.matchedRM ? t('ty.gaveMatched', { a: amountRM, goal: gn.toLowerCase(), m: res.matchedRM }) : t('ty.gave', { a: amountRM, goal: gn.toLowerCase() }))}</p>
      <img class="sharecard" id="cardImg" alt="${esc(t('ty.cardAlt', { name: petName(), goal: gn, a: amountRM }))}">
      <div class="row"><a class="btn" id="dl" download="pawpage-sponsor-card.png">${t('ty.download')}</a>${waLink({ kind: 'gave', amountRM, goalId: currentGoal.id, url: shareUrl }, 'waGave')}<button class="btn secondary" id="share">${t('ty.share')}</button></div>
      ${shareNote()}<p class="muted small" id="shareMsg" role="status"></p></section>`);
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
    const msgs = (e.details || [e.message]).map((x) => {
      let m = /^amount must be a whole RM(\d+)-(\d+)/.exec(x);
      if (m) return t('err.amount', { min: m[1], max: Math.min(+m[2], goalRemaining(currentGoal)) });
      m = /^only RM(\d+) left/.exec(x);
      return m ? t('err.left', { n: m[1] }) : x;
    });
    $('#coErr').textContent = msgs.join(' ');
    if ((e.details || [e.message]).some((x) => /amount|left/.test(x))) {
      $('#coAmount').setAttribute('aria-invalid', 'true');
      $('#coAmount').setAttribute('aria-describedby', 'coHint coErr');
      $('#coAmount').focus();
    }
    $('#coPay').disabled = false;
  }
});

/** "I sponsored <name>" card; shows the latest milestone update if there is one. */
const makeCard = (amountRM, goalLabel) => makeCanvas(pet, (ctx, img) => drawCard(ctx, pet, img, amountRM, goalLabel, t));

// Forward or back to a page that was deleted meanwhile: do not show the old copy.
window.addEventListener('pageshow', (e) => { if (e.persisted && pet && store.kind === 'local' && !pet.synthetic && !store.canDelete(pet.id)) init(); });
init().catch((e) => { main.innerHTML = `<p class="error" role="alert">${esc(t('pt.err', { e: e.message }))}</p>`; });
