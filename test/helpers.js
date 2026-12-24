// Shared test data (not a test file).
export const goodPet = () => ({
  form: { species: 'cat', ageMonths: 12, breed1: 266, gender: 'female', quantity: 1, size: 2, fur: 1, health: 1, fee: 0, photoCount: 2, videoCount: 0, vaccinated: 'yes', dewormed: 'unsure', sterilised: 'no', description: 'A calm cat.', name: 'Mimi', color1: 1, color2: 0, color3: 0 },
  photos: ['data:image/jpeg;base64,AAAA'],
  photoHashes: ['0f0f0f0f0f0f0f0f'],
  goals: [{ id: 'food', amountRM: 15 }, { id: 'sterilise', amountRM: 120, invoiceRef: 'INV-2026-0042' }],
  risk: 0.4321,
});
/** Wait for a result instead of a fixed time, so a busy computer does not fail the test. */
export const waitFor = async (fn) => { for (let i = 0; i < 250 && !fn(); i++) await new Promise((r) => setTimeout(r, 20)); };
/** Answer the three questions that have no default. */
export const answer = (doc, { species = 'dog', age = '12', gender = 'male' } = {}) => {
  doc.querySelector(`[name=speciesR][value=${species}]`).click();
  const a = doc.getElementById('ageMonths'); a.value = age; a.dispatchEvent(new doc.defaultView.Event('input', { bubbles: true }));
  doc.querySelector(`[name=genderR][value=${gender}]`).click();
};
