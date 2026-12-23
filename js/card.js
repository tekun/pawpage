// Draws the 1080x1920 "I sponsored <name>" share card on any 2D canvas context.
import { totals } from './campaign.js';
import { DICT } from './i18n.js';
import { scrubName } from './sharelink.js';
import { latestUpdate, updateText, sponsorWall } from './donorloop.js';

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

// Default text: the English dictionary (callers pass i18n.t for the current language).
const EN = DICT.en;
const enT = (k, v = {}) => (EN[k] ?? k).replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m));

/** t: translation function (i18n.t); defaults to English. */
export function drawCard(ctx, pet, img, amountRM, goalLabel, t = enT) {
  const W = CARD_W, H = CARD_H;
  const u = latestUpdate(pet); // milestone update, if the rescuer posted one
  const off = u ? 220 : 0; // smaller photo to make room for the update line
  ctx.fillStyle = '#fbf7f2'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#c2410c'; ctx.fillRect(0, 0, W, 16); ctx.fillRect(0, H - 16, W, 16);
  if (img) {
    const box = { x: 90 + off / 2, y: 200, w: 900 - off, h: 900 - off };
    const s = Math.max(box.w / img.width, box.h / img.height);
    ctx.save(); ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, 48); else ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    ctx.drawImage(img, box.x + (box.w - img.width * s) / 2, box.y + (box.h - img.height * s) / 2, img.width * s, img.height * s);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7c2d12'; ctx.font = '700 56px system-ui, sans-serif'; ctx.fillText('PawPage', W / 2, 130);
  ctx.fillStyle = '#222'; ctx.font = '600 72px system-ui, sans-serif'; ctx.fillText(t('card.sponsored'), W / 2, 1230 - off);
  ctx.font = '800 120px system-ui, sans-serif';
  let y = wrap(ctx, pet.form.name || t('card.shelterPet'), W / 2, 1370 - off, 960, 130);
  ctx.font = '500 52px system-ui, sans-serif'; ctx.fillStyle = '#444';
  y = wrap(ctx, `${goalLabel} · RM${amountRM}`, W / 2, y + 10, 960, 64);
  const tt = totals(pet);
  ctx.fillStyle = '#eee4d8'; ctx.fillRect(140, y + 30, 800, 28);
  ctx.fillStyle = '#15803d'; ctx.fillRect(140, y + 30, 800 * Math.min(1, tt.raised / (tt.target || 1)), 28);
  ctx.fillStyle = '#444'; ctx.font = '500 44px system-ui, sans-serif'; ctx.fillText(t('common.raised', tt), W / 2, y + 120);
  if (u) { ctx.font = '600 42px system-ui, sans-serif'; ctx.fillStyle = '#15803d'; wrap(ctx, `✓ ${updateText(u, pet, t)}`, W / 2, y + 200, 920, 54); }
  footer(ctx, t);
}

function footer(ctx, t) {
  ctx.textAlign = 'center';
  ctx.font = '600 44px system-ui, sans-serif'; ctx.fillStyle = '#7c2d12'; ctx.fillText(t('card.help'), CARD_W / 2, CARD_H - 130);
  ctx.font = '400 32px system-ui, sans-serif'; ctx.fillStyle = '#666'; ctx.fillText(t('card.demo'), CARD_W / 2, CARD_H - 64);
}

/**
 * 1080x1920 picture card of a pet page: big clear photo, name, what is needed, who to ask. Sent in the same chat as the
 * link, whose own photo is tiny and blurred. Makes no claim of verification.
 */
export function drawPetCard(ctx, pet, img, t = enT) {
  const W = CARD_W, H = CARD_H, PH = 1000;
  const f = pet.form;
  ctx.fillStyle = '#fbf7f2'; ctx.fillRect(0, 0, W, H);
  if (img) {
    const s = Math.max(W / img.width, PH / img.height);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, PH); ctx.clip();
    ctx.drawImage(img, (W - img.width * s) / 2, (PH - img.height * s) / 2, img.width * s, img.height * s);
    ctx.restore();
  }
  ctx.fillStyle = '#c2410c'; ctx.fillRect(0, PH, W, 12);
  ctx.textAlign = 'center';
  const name = scrubName(f.name) || t('card.pet'), long = name.length > 16;
  ctx.fillStyle = '#222'; ctx.font = `800 ${long ? 68 : 100}px system-ui, sans-serif`;
  let y = wrap(ctx, name, W / 2, PH + (long ? 100 : 125), 980, long ? 76 : 104);
  ctx.font = '500 44px system-ui, sans-serif'; ctx.fillStyle = '#444';
  const years = Math.floor(f.ageMonths / 12);
  const age = f.ageMonths < 12 ? t(f.ageMonths === 1 ? 'age.month' : 'age.months', { n: f.ageMonths }) : t(years === 1 ? 'age.year' : 'age.years', { n: years });
  ctx.fillText([t(f.species === 'cat' ? 'common.cat' : 'common.dog'), age, f.gender === 'group' ? t('pt.groupOf', { n: f.quantity }) : t(`g.${f.gender}`)].join(' · '), W / 2, y - 20);
  y += 65;
  ctx.font = '700 46px system-ui, sans-serif'; ctx.fillStyle = '#7c2d12'; ctx.fillText(t('card.needs'), W / 2, y);
  y += 72;
  ctx.font = '700 54px system-ui, sans-serif'; ctx.fillStyle = '#222';
  for (const g of pet.goals) { ctx.fillText(`${t(`goal.${g.id}`)} · RM${g.amountRM}`, W / 2, y); y += 70; }
  ctx.font = '600 42px system-ui, sans-serif'; ctx.fillStyle = '#7c2d12'; ctx.fillText(t('card.reply'), W / 2, H - 150);
  ctx.font = '600 36px system-ui, sans-serif'; ctx.fillStyle = '#92400e'; ctx.fillText(`${t('sh.pill')} · ${t('card.demoOnly')}`, W / 2, H - 80);
}

/** 1080x1920 milestone card the rescuer shares after posting an update: update text + sponsor first names. */
export function drawUpdateCard(ctx, pet, img, update, t = enT) {
  const W = CARD_W, H = CARD_H;
  ctx.fillStyle = '#f0fdf4'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#15803d'; ctx.fillRect(0, 0, W, 16); ctx.fillRect(0, H - 16, W, 16);
  if (img) {
    const box = { x: 190, y: 200, w: 700, h: 700 };
    const s = Math.max(box.w / img.width, box.h / img.height);
    ctx.save(); ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, 48); else ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    ctx.drawImage(img, box.x + (box.w - img.width * s) / 2, box.y + (box.h - img.height * s) / 2, img.width * s, img.height * s);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7c2d12'; ctx.font = '700 56px system-ui, sans-serif'; ctx.fillText('PawPage', W / 2, 130);
  ctx.fillStyle = '#15803d'; ctx.font = '700 64px system-ui, sans-serif'; ctx.fillText(`✓ ${t('card.update')}`, W / 2, 1010);
  ctx.fillStyle = '#222'; ctx.font = '700 64px system-ui, sans-serif';
  let y = wrap(ctx, updateText(update, pet, t), W / 2, 1110, 940, 80);
  const wall = sponsorWall(pet, 8);
  const names = wall.named.map((n) => n.name);
  if (wall.anonymous) names.push(t('wall.anon', { n: wall.anonymous }));
  if (names.length) { ctx.fillStyle = '#444'; ctx.font = '500 44px system-ui, sans-serif'; y = wrap(ctx, t('card.thanksTo', { names: names.join(', ') }), W / 2, y + 40, 940, 58); }
  const tt = totals(pet);
  ctx.fillStyle = '#dcfce7'; ctx.fillRect(140, y + 30, 800, 28);
  ctx.fillStyle = '#15803d'; ctx.fillRect(140, y + 30, 800 * Math.min(1, tt.raised / (tt.target || 1)), 28);
  ctx.fillStyle = '#444'; ctx.font = '500 44px system-ui, sans-serif'; ctx.fillText(t('common.raised', tt), W / 2, y + 120);
  footer(ctx, t);
}
