// Breed choices for the shelter form, built from breed_freq in model.json (the only breed data the
// browser has). PetFinder breed ids: dogs 1-241, cats 242-306, 307 = mixed breed (checked against
// the Type column of the training data; most 1-241 rows are dogs, all 242-306 rows are cats).
// "Other" sends breed1 = null, which the model treats like an unseen breed (frequency 0).
//
// TODO(breed_labels.csv): fill BREED_NAMES from breed_labels.csv (BreedID, Type, BreedName) once it is
// downloaded, and confirm the id ranges with its Type column. Until then ids show as "Breed #<id>".
export const BREED_NAMES = {};

export const MIXED_BREED = 307;
export const BREED_RANGE = { dog: [1, 241], cat: [242, 306] };

/** [{ id, name }] : mixed breed, the `top` most common breeds of that species, then other (id null). */
export function breedOptions(breedFreq, species, top = 10) {
  const [lo, hi] = BREED_RANGE[species] || BREED_RANGE.dog;
  const common = Object.entries(breedFreq)
    .map(([id, f]) => [Number(id), Number(f)])
    .filter(([id]) => id >= lo && id <= hi)
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, top)
    .map(([id]) => ({ id, name: BREED_NAMES[id] ?? null }));
  return [{ id: MIXED_BREED, name: BREED_NAMES[MIXED_BREED] ?? null, mixed: true }, ...common, { id: null, name: null, other: true }];
}
