// Draws the 1080x1920 "I sponsored <name>" share card on any 2D canvas context.
import { totals } from './campaign.js';

export const CARD_W = 1080, CARD_H = 1920;

function wrap(ctx, text, x, y, maxW, lh) {
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; } else line = t;
  }
  ctx.fillText(line, x, y);
  return y + lh;
}

const EN = { 'card.sponsored': 'I sponsored', 'card.help': 'You can help too: link in my post', 'card.demo': 'Demo · payment simulated', 'card.shelterPet': 'a shelter pet', 'common.raised': 'RM{raised} of RM{target} raised' };
const enT = (k, v = {}) => EN[k].replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m));

/** t: translation function (i18n.t); defaults to English. */
export function drawCard(ctx, pet, img, amountRM, goalLabel, t = enT) {
  const W = CARD_W, H = CARD_H;
  ctx.fillStyle = '#fbf7f2'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#c2410c'; ctx.fillRect(0, 0, W, 16); ctx.fillRect(0, H - 16, W, 16);
  if (img) {
    const box = { x: 90, y: 200, w: 900, h: 900 };
    const s = Math.max(box.w / img.width, box.h / img.height);
    ctx.save(); ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, 48); else ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    ctx.drawImage(img, box.x + (box.w - img.width * s) / 2, box.y + (box.h - img.height * s) / 2, img.width * s, img.height * s);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7c2d12'; ctx.font = '700 56px system-ui, sans-serif'; ctx.fillText('PawPage', W / 2, 130);
  ctx.fillStyle = '#222'; ctx.font = '600 72px system-ui, sans-serif'; ctx.fillText(t('card.sponsored'), W / 2, 1230);
  ctx.font = '800 120px system-ui, sans-serif';
  let y = wrap(ctx, pet.form.name || t('card.shelterPet'), W / 2, 1370, 960, 130);
  ctx.font = '500 52px system-ui, sans-serif'; ctx.fillStyle = '#444';
  y = wrap(ctx, `${goalLabel} · RM${amountRM}`, W / 2, y + 10, 960, 64);
  const tt = totals(pet);
  ctx.fillStyle = '#eee4d8'; ctx.fillRect(140, y + 30, 800, 28);
  ctx.fillStyle = '#15803d'; ctx.fillRect(140, y + 30, 800 * Math.min(1, tt.raised / (tt.target || 1)), 28);
  ctx.fillStyle = '#444'; ctx.font = '500 44px system-ui, sans-serif'; ctx.fillText(t('common.raised', tt), W / 2, y + 120);
  ctx.font = '600 44px system-ui, sans-serif'; ctx.fillStyle = '#7c2d12'; ctx.fillText(t('card.help'), W / 2, H - 130);
  ctx.font = '400 32px system-ui, sans-serif'; ctx.fillStyle = '#666'; ctx.fillText(t('card.demo'), W / 2, H - 64);
}
