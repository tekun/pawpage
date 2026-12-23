// Ready texts for a rescuer with one pet. Pure functions, no DOM.
//  - listingText: plain text to paste into an adoption site. Only facts the rescuer entered; no money, no link, no phone number.
//  - askText: what a person who received a share link can send back in the chat. No number and no link in it.
import { ageText } from './ui.js';
import { scrubText, scrubName } from './sharelink.js';

export function listingText(pet, t) {
  const f = pet.form;
  const cat = f.species === 'cat';
  const name = scrubName(f.name);
  const facts = [t(cat ? 'common.cat' : 'common.dog'), ageText(f.ageMonths), f.gender === 'group' ? t('pt.groupOf', { n: f.quantity }) : t(`g.${f.gender}`)].join(' · ');
  const care = t('ls.care', { v: t(`yn.${f.vaccinated}`), d: t(`yn.${f.dewormed}`), s: t(`yn.${f.sterilised}`) });
  const story = scrubText(f.description).text;
  return [name ? t('ls.title', { name }) : t(cat ? 'ls.titleCat' : 'ls.titleDog'), `${facts}\n${care}`, story, t('ls.contact')].filter(Boolean).join('\n\n');
}

export const needsText = (goals, t) => goals.map((g) => `${t(`goal.${g.id}`)} RM${g.amountRM}`).join(', ');

/** pet: what parseShareHash returned (already scrubbed). */
export function askText(pet, t) {
  return t('sh.askText', { name: pet.form.name || t('sh.askPet'), needs: needsText(pet.goals, t) });
}
