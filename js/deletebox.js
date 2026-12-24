// Delete a page saved in this browser: the question before it, and the deletion. Used by the page list and by the page itself.
import { t } from './i18n.js';
import { $, esc } from './ui.js';

const pageName = (pet) => pet.form?.name || t('pt.thisPet');
export const deleteButton = (pet) => `<button class="btn secondary danger" type="button" data-delete="${esc(pet.id)}" aria-haspopup="dialog" aria-label="${esc(t('del.aria', { name: pageName(pet) }))}">${t('del.btn')}</button>`;

/** The form keeps a draft in this tab. Forget it too when it is the draft of the deleted page. */
function forgetDraft(pet) {
  try {
    const d = JSON.parse(window.sessionStorage.getItem('pawpage:draft'));
    if (d && (d.name || '').trim() === (pet.form.name || '') && (d.description || '').trim() === (pet.form.description || '')) window.sessionStorage.removeItem('pawpage:draft');
  } catch { /* storage blocked */ }
}

/** Ask first. "Keep" has the focus, so Enter or Escape by mistake deletes nothing. onDone runs only after the page is gone. */
export function askDelete(store, pet, opener, onDone) {
  $('#delBox')?.remove();
  const box = document.createElement('dialog');
  box.id = 'delBox';
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'delTitle');
  box.setAttribute('aria-describedby', 'delWhat delLinks');
  box.innerHTML = `<div class="inner"><h2 class="h3" id="delTitle">${esc(t('del.title', { name: pageName(pet) }))}</h2>
    <p id="delWhat">${t('del.what')}</p>
    <p class="notice" id="delLinks">${t('del.links')}</p>
    <p class="error" id="delErr" role="alert"></p>
    <div class="row actions"><button class="btn secondary" type="button" id="delNo">${t('del.no')}</button><button class="btn danger" type="button" id="delYes">${t('del.yes')}</button></div></div>`;
  document.body.appendChild(box);
  const close = () => { if (box.isConnected) { box.remove(); opener?.focus?.(); } };
  box.addEventListener('close', close);
  // Safari before 15.4 has no <dialog> methods, so Escape and the Tab loop are done by hand as well.
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === $('#delNo') ? $('#delYes') : $('#delNo')).focus(); }
  });
  $('#delNo').addEventListener('click', close);
  $('#delYes').addEventListener('click', async () => {
    $('#delYes').disabled = true;
    try { await store.deletePet(pet.id); } catch {
      $('#delErr').textContent = t('del.fail');
      $('#delYes').disabled = false;
      return;
    }
    forgetDraft(pet);
    opener = null;
    box.remove();
    onDone(t('del.done', { name: pageName(pet) }));
  });
  if (box.showModal) box.showModal(); else box.setAttribute('open', '');
  $('#delNo').focus();
}
