// Page opened from a share link. The content is untrusted, so this file only uses createElement/textContent
// (no HTML strings), has no payment, no progress and no badge; the only way on is a WhatsApp reply without a number, and shared.html blocks every network request (CSP).
import { DICT, getLang, mountLang, t } from './i18n.js';
import { $, ageText, copyText, petArtSvg } from './ui.js';
import { parseShareHash } from './sharelink.js';
import { askText } from './listing.js';
import { whatsappUrl } from './donorloop.js';

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k in n && k !== 'role') n[k] = v; else n.setAttribute(k, v); }
  n.append(...kids.filter((x) => x !== null && x !== undefined));
  return n;
}
const link = (href, text, className = '') => el('a', { href, className }, text);

// The reader may never have chosen a language, so the core warning is always shown in the other one too.
function warnOther() {
  const other = getLang() === 'en' ? 'ms' : 'en';
  return el('p', { lang: other, id: 'unverifiedOther' }, `${DICT[other]['sh.warnTitle']} ${DICT[other]['sh.warnShort']}`);
}

function badOther(reason) {
  const other = getLang() === 'en' ? 'ms' : 'en';
  return el('p', { lang: other, id: 'badOther' }, `${DICT[other]['sh.badTitle']}. ${DICT[other][`sh.bad.${reason}`]}`);
}

// Reply to the sender. A web page cannot open "the chat this link came from", and we do not know the sender's number and
// do not put it in the link. So: WhatsApp with the text ready and the reader picks the chat, or copy and go back.
function askBox(pet) {
  const text = askText(pet, t);
  const msg = el('p', { id: 'askMsg', className: 'muted small', role: 'status' });
  const copy = el('button', { type: 'button', id: 'askCopy', className: 'btn secondary' }, t('sh.askCopy'));
  copy.addEventListener('click', async () => {
    msg.textContent = t((await copyText(text)) ? 'sh.askCopied' : 'sh.askManual');
  });
  return [
    el('p', { id: 'askText', className: 'quote' }, text),
    el('p', {}, el('a', { id: 'askWa', className: 'btn wide', href: whatsappUrl(text), target: '_blank', rel: 'noopener noreferrer' }, t('sh.askBtn'))),
    el('p', { className: 'muted small' }, t('sh.askHow')),
    el('p', {}, copy), msg,
  ];
}

// Older browsers (Safari before 14, Chrome before 86) have no replaceChildren.
function fill(main, ...kids) { main.textContent = ''; main.append(...kids); }

function show(main) {
  const r = parseShareHash(location.hash);
  if (!r.ok) {
    document.title = `${t('sh.badTitle')} · PawPage`;
    fill(main, el('h1', {}, t('sh.badTitle')), el('p', { role: 'alert' }, t(`sh.bad.${r.reason}`)), badOther(r.reason), el('p', {}, link('index.html', t('pt.seeAll'))));
    return;
  }
  const { form: f, goals, photo, storyCut, nameHidden } = r.pet;
  const name = f.name || t('pt.thisPet');
  const species = t(f.species === 'cat' ? 'common.cat' : 'common.dog');
  document.title = `${name} · ${t('sh.pill')} · PawPage`;
  const story = el('p', { className: 'story' }, f.description || t('pt.noStory'));
  fill(main, ...[
    el('div', { className: 'notice warn', role: 'note', id: 'unverified' }, el('strong', {}, t('sh.warnTitle')), el('p', {}, t('sh.warn')), warnOther()),
    el('img', { className: `hero-photo shared${photo ? ' tiny' : ''}`, src: photo || petArtSvg({ form: f }), alt: photo ? t('sh.photoAlt', { name }) : t('pt.artAlt', { species: species.toLowerCase() }) }),
    photo ? el('p', { className: 'muted small' }, t('sh.photoNote')) : null,
    el('h1', {}, name),
    nameHidden ? el('p', { className: 'notice', id: 'nameHidden' }, t('sh.nameHidden')) : null,
    el('div', {}, el('span', { className: 'pill mid' }, t('sh.pill'))),
    el('p', { className: 'muted' }, [species, ageText(f.ageMonths), f.gender === 'group' ? t('pt.groupOf', { n: f.quantity }) : t(`g.${f.gender}`), t('pt.facts', { v: t(`yn.${f.vaccinated}`), s: t(`yn.${f.sterilised}`) })].join(' · ')),
    el('section', { className: 'card', 'aria-labelledby': 'goalsTitle' }, el('h2', { className: 'h3', id: 'goalsTitle' }, t('sh.goals')),
      el('ul', {}, ...goals.map((g) => el('li', {}, `${t(`goal.${g.id}`)}: RM${g.amountRM}`))), el('p', { className: 'muted small' }, t('sh.goalsNote'))),
    el('section', { className: 'card', 'aria-labelledby': 'helpTitle' }, el('h2', { className: 'h3', id: 'helpTitle' }, t('sh.help')),
      el('ol', { className: 'steps' }, el('li', {}, t('sh.help1')), el('li', {}, t('sh.help2')), el('li', {}, t('sh.help3'))), ...askBox(r.pet)),
    el('section', { className: 'card', 'aria-labelledby': 'storyTitle' }, el('h2', { className: 'h3', id: 'storyTitle' }, t('sh.story')), story,
      storyCut ? el('p', { className: 'muted small' }, t('sh.cut')) : null),
    el('p', {}, link('pet.html?id=demobobo01', t('sh.demo'))),
    el('p', {}, link('index.html#pets', t('pt.back'))),
  ].filter(Boolean));
}

mountLang();
show($('#main'));
window.addEventListener('hashchange', () => show($('#main')));
