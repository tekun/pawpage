// Five SYNTHETIC demo profiles written for PawPage. They are not real animals and not PetFinder.my listings.
// `listed` (how many pets the rescuer listed) is invented too; Pandan & Kaya have none, to show that case.
// Risk is computed live by the model; invoice references are fake demo values.
const goals = (species, list) => list.map(([id, label, medical, cat, dog, raised, ref]) => ({ id, label, medical, amountRM: species === 'cat' ? cat : dog, raisedRM: raised, invoiceRef: medical ? ref : null }));
const base = { synthetic: true, photos: [], photoHashes: [], giftCount: 0, matchedRM: 0, gifts: [], rescuer: { verified: false }, createdAt: 1765843200000, updatedAt: 1765843200000 };

export const DEMO_PETS = [
  {
    ...base, id: 'demobobo01', listed: '1', art: { color: '#2b2b2b' },
    form: { species: 'dog', ageMonths: 96, breed1: 307, gender: 'male', quantity: 1, size: 3, fur: 1, health: 2, fee: 0, photoCount: 1, videoCount: 0, vaccinated: 'yes', dewormed: 'yes', sterilised: 'no', description: 'Old black dog, very calm. Limps a little.', name: 'Bobo', color1: 1, color2: 0, color3: 0 },
    goals: goals('dog', [['food', 'Food for one week', false, 15, 15, 0], ['sterilise', 'Sterilisation', true, 120, 180, 0, 'DEMO-INV-0001']]),
  },
  {
    ...base, id: 'democomot1', listed: '1', art: { color: '#c9a27a' },
    form: { species: 'cat', ageMonths: 36, breed1: 266, gender: 'female', quantity: 1, size: 2, fur: 1, health: 1, fee: 0, photoCount: 2, videoCount: 0, vaccinated: 'unsure', dewormed: 'unsure', sterilised: 'unsure', description: 'Found near the market. Shy at first, then very friendly with people.', name: 'Comot', color1: 2, color2: 7, color3: 0 },
    goals: goals('cat', [['vaccine', 'Vaccination', true, 50, 50, 0, 'DEMO-INV-0002'], ['deworm', 'Deworming', true, 5, 5, 0, 'DEMO-INV-0002'], ['sterilise', 'Sterilisation', true, 120, 180, 0, 'DEMO-INV-0003']]),
  },
  {
    ...base, id: 'demokiwi01', listed: '2-5', art: { color: '#e8d6b5' },
    form: { species: 'cat', ageMonths: 3, breed1: 265, gender: 'female', quantity: 1, size: 2, fur: 2, health: 1, fee: 0, photoCount: 5, videoCount: 0, vaccinated: 'yes', dewormed: 'yes', sterilised: 'no', description: 'Kiwi is a playful three-month-old kitten with soft cream fur and a loud purr. She was rescued from a drain after heavy rain, together with her brother, who has already been adopted. She uses the litter box, eats dry and wet food, and loves chasing paper balls. She is calm when held and sleeps next to people on the sofa. Her first vaccination and deworming are done. She would do well in a quiet home, with or without other cats.', name: 'Kiwi', color1: 5, color2: 0, color3: 0 },
    goals: goals('cat', [['food', 'Food for one week', false, 15, 15, 0], ['sterilise', 'Sterilisation', true, 120, 180, 0, 'DEMO-INV-0004']]),
  },
  {
    ...base, id: 'demosultan', listed: '21-100', art: { color: '#a0662d' },
    form: { species: 'dog', ageMonths: 24, breed1: 307, gender: 'male', quantity: 1, size: 2, fur: 1, health: 1, fee: 50, photoCount: 3, videoCount: 0, vaccinated: 'no', dewormed: 'yes', sterilised: 'no', description: 'Sultan is a two-year-old brown dog who walks well on a leash and knows sit. He was left at a construction site and has been waiting at the shelter for a while. He is gentle with children and other dogs.', name: 'Sultan', color1: 2, color2: 0, color3: 0 },
    goals: goals('dog', [['vaccine', 'Vaccination', true, 50, 50, 0, 'DEMO-INV-0005'], ['sterilise', 'Sterilisation', true, 120, 180, 0, 'DEMO-INV-0006']]),
  },
  {
    ...base, id: 'demopandan', art: { color: '#d9b24c' },
    form: { species: 'dog', ageMonths: 2, breed1: 307, gender: 'group', quantity: 2, size: 2, fur: 1, health: 1, fee: 0, photoCount: 6, videoCount: 0, vaccinated: 'no', dewormed: 'yes', sterilised: 'no', description: 'Pandan and Kaya are two-month-old sister puppies, golden and cream. They were born at a factory yard and their mother was taken in by a rescuer. They are healthy, curious and love belly rubs. They can be adopted together or separately. Both are dewormed and are due for their first vaccination soon.', name: 'Pandan & Kaya', color1: 3, color2: 5, color3: 0 },
    goals: goals('dog', [['food', 'Food for one week', false, 15, 15, 0], ['vaccine', 'Vaccination', true, 50, 50, 0, 'DEMO-INV-0007']]),
  },
];
