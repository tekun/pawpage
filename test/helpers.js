// Shared test data (not a test file).
export const goodPet = () => ({
  form: { species: 'cat', ageMonths: 12, breed1: 266, gender: 'female', quantity: 1, size: 2, fur: 1, health: 1, fee: 0, photoCount: 2, videoCount: 0, vaccinated: 'yes', dewormed: 'unsure', sterilised: 'no', description: 'A calm cat.', name: 'Mimi', color1: 1, color2: 0, color3: 0 },
  photos: ['data:image/jpeg;base64,AAAA'],
  photoHashes: ['0f0f0f0f0f0f0f0f'],
  goals: [{ id: 'food', amountRM: 15 }, { id: 'sterilise', amountRM: 120, invoiceRef: 'INV-2026-0042' }],
  risk: 0.4321,
});
