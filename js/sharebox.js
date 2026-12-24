// "Send it" box for a page that exists only in this browser: WhatsApp link, clear picture card, text for adoption sites.
// Used right after a page is made (create.js) and on the page itself (pet.js).
import { buildShareLink, scrubName } from './sharelink.js';
import { whatsappText, whatsappUrl } from './donorloop.js';
import { drawPetCard, CARD_W, CARD_H } from './card.js';
import { listingText } from './listing.js';
import { getLang, t } from './i18n.js';
import { $, copyText, esc, petImage } from './ui.js';

export function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

/** Draw a 1080x1920 card (stories/status) and return it as a PNG blob, or null without canvas. */
export async function makeCanvas(pet, draw) {
  const c = document.createElement('canvas'); c.width = CARD_W; c.height = CARD_H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const img = await loadImg(petImage(pet)).catch(() => null);
  draw(ctx, img);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

/** Small versions of the first photo (32 px: on a real phone a 48 px preview made the link fill the whole chat), best first. Redrawn on a canvas, so camera data such as location is not kept. */
export async function smallPhotos(pet) {
  if (!pet.photos?.[0]) return [];
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  if (!ctx) return [];
  const img = await loadImg(pet.photos[0]).catch(() => null);
  if (!img) return [];
  const out = [];
  for (const [max, q] of [[32, 0.3], [32, 0.15], [24, 0.2]]) {
    const s = Math.min(1, max / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const webp = c.toDataURL('image/webp', q); // Safari cannot write WebP and returns PNG
    out.push(webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', q));
  }
  return out;
}

export const buildLink = async (pet) => buildShareLink(pet, new URL('shared.html', location.href).href.split(/[?#]/)[0] + (getLang() === 'ms' ? '?lang=ms' : ''), { photos: await smallPhotos(pet) });

/** The rescuer's own message. The name follows the same rules as in the link: no number, web address or "verified". */
export const ownMessage = (pet, url) => whatsappText({ ...pet, form: { ...pet.form, name: scrubName(pet.form.name) } }, { kind: 'mine', url }, t);
const askHref = (pet, url) => whatsappUrl(ownMessage(pet, url));

/** What the link carries is said before the buttons; the full list is one tap away. */
export function shareBoxHtml(pet) {
  const name = pet.form.name || t('pt.thisPet');
  return `<section class="card" id="shareBox" aria-labelledby="shareTitle"><h2 class="h3" id="shareTitle">${t('share.title')}</h2>
    <p>${t('share.lead')}</p>
    <details class="more"><summary>${t('share.details')}</summary>
      <p><strong>${t('share.inTitle')}</strong> ${t('share.in')}</p>
      <p><strong>${t('share.outTitle')}</strong> ${t('share.out')}</p>
      <p>${t('share.who')}</p>
    </details>
    <p id="shareHidden" class="notice" hidden></p>
    <p><a class="btn wide" id="waAsk" aria-disabled="true" target="_blank" rel="noopener" aria-label="${esc(t('wa.btnAria', { name }))}">${t('wa.btn')}</a></p>
    <div class="row"><a class="btn secondary" id="shareView" target="_blank" rel="noopener">${t('share.view')}</a><button class="btn secondary" type="button" id="shareCopy">${t('share.copy')}</button></div>
    <p class="muted small breakall" id="shareMsg1" role="status"></p>
    <p id="shareInfo" class="muted small" role="status">${t('common.loading')}</p>
    <h3>${t('share.cardTitle')}</h3>
    <p class="muted small">${t('share.cardNote')}</p>
    <img class="sharecard" id="cardPreview" alt="${esc(t('share.cardAlt', { name }))}" hidden>
    <button class="btn secondary" type="button" id="shareCard">${t('share.card')}</button>
    <p class="muted small" id="cardMsg" role="status"></p>
    <details class="more"><summary>${t('ls.box')}</summary>
      <label for="listingText">${t('ls.label')}</label>
      <textarea id="listingText" readonly rows="9">${esc(listingText(pet, t))}</textarea>
      <p class="muted small">${t('ls.note')}</p>
      <button class="btn secondary" type="button" id="listingCopy">${t('ls.copy')}</button>
    </details>
    <p class="muted small" id="shareMsg2" role="status"></p></section>`;
}

/** Fill the box and connect its buttons. linkP: promise of buildLink(pet). */
export async function mountShareBox(pet, linkP) {
  const box = $('#shareBox');
  if (!box) return;
  const say = (text, at = '#shareMsg2') => { $(at, box).textContent = text; };
  // The button works only once the link is ready: an early tap would send a message without a link.
  const ready = (url) => { const a = $('#waAsk', box); a.href = askHref(pet, url); a.removeAttribute('aria-disabled'); };

  // The card is drawn before the tap: Safari only opens its share sheet directly from a tap.
  let card = null;
  const cardP = makeCanvas(pet, (ctx, img) => drawPetCard(ctx, pet, img, t)).catch(() => null).then((blob) => {
    card = blob;
    if (blob) { const p = $('#cardPreview', box); p.src = URL.createObjectURL(blob); p.hidden = false; }
  });
  $('#shareCard', box).addEventListener('click', async () => {
    if (!card) await cardP;
    if (!card) { say(t('share.cardFail'), '#cardMsg'); return; }
    const file = typeof File === 'function' ? new File([card], 'pawpage-pet-card.png', { type: 'image/png' }) : null;
    if (file && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(card); a.download = 'pawpage-pet-card.png'; a.click();
    say(t('share.cardSaved'), '#cardMsg');
  });
  $('#listingCopy', box).addEventListener('click', async () => {
    const area = $('#listingText', box);
    if (await copyText(area.value)) say(t('ls.copied')); else { area.focus(); area.select(); say(t('ls.manual')); }
  });

  let link;
  try { link = await linkP; } catch { $('#shareInfo', box).textContent = t('share.fail'); ready(''); return; }
  ready(link.url);
  $('#shareView', box).href = link.url;
  $('#shareCopy', box).addEventListener('click', async () => { say((await copyText(link.url)) ? t('ty.copied') : link.url, '#shareMsg1'); });
  $('#shareInfo', box).textContent = [t('share.len', { n: link.length }), link.photo ? t('share.photoIn') : link.photoDropped ? t('share.photoOut') : '', link.storyCut ? t('share.cut') : ''].filter(Boolean).join(' ');
  const n = link.hidden.links + link.hidden.numbers;
  $('#shareHidden', box).hidden = !n;
  $('#shareHidden', box).textContent = n ? t('share.hidden', { n }) : '';
}
