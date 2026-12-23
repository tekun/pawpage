// PawPage browser model: LightGBM trees exported by ml/export_browser.py.
// Tree node = [featureIndex, threshold, defaultLeft, left, right] or a leaf number.
// score = sigmoid(sum of leaves); go left when value <= threshold (NaN follows defaultLeft).

const YN = { yes: 1, no: 2, unsure: 3 };
const GENDER = { male: 1, female: 2, group: 3 };
const MIXED_BREED = 307;

// Python str.split() whitespace (str.isspace), so word counts match pandas exactly.
const WS_CODES = [9, 10, 11, 12, 13, 32, 0x1c, 0x1d, 0x1e, 0x1f, 0x85, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000];
const PY_WS = new RegExp(`[${String.fromCharCode(...WS_CODES)}]+`);

export function countWords(text) {
  if (!text) return 0;
  return String(text).split(PY_WS).filter((w) => w.length > 0).length;
}

const num = (v, d = 0) => (v === null || v === undefined || v === '' ? d : Number(v));

/**
 * Build the feature vector exactly like feats() in ml/export_browser.py.
 * form: { species:'dog'|'cat', ageMonths, breed1 (PetFinder breed id, 307 = mixed; null = other),
 *   gender:'male'|'female'|'group', quantity, size 1-4, fur 1-3, health 1-3, fee, photoCount, videoCount,
 *   vaccinated/dewormed/sterilised:'yes'|'no'|'unsure', description, name, color1..3 (0 = none) }
 */
// Story keyword flags (EN + BM, one CJK flag) from model.json "text_flags": [name, pattern] pairs written by
// ml/textflags.py. Same rule as Python: lowercase, then regex search; patterns are plain substrings.
export const compileFlags = (textFlags = []) => textFlags.map(([name, pattern]) => [name, new RegExp(pattern)]);
export function textFlagValues(text, compiled) {
  const s = String(text ?? '').toLowerCase();
  return compiled.map(([, rx]) => (rx.test(s) ? 1 : 0));
}

export function buildFeatures(form, breedFreq, compiledFlags = []) {
  const breed1 = num(form.breed1, 0);
  const gender = GENDER[form.gender] ?? num(form.gender);
  const yn = (v) => YN[v] ?? num(v);
  const vac = yn(form.vaccinated), dew = yn(form.dewormed), ste = yn(form.sterilised);
  const name = form.name;
  const c1 = num(form.color1), c2 = num(form.color2), c3 = num(form.color3);
  return [
    form.species === 'cat' ? 1 : 0, // is_cat
    num(form.ageMonths), // age_m
    breed1 === MIXED_BREED ? 1 : 0, // mixed
    Number(breedFreq[String(breed1)] ?? 0), // breed_freq (fillna 0)
    gender === 1 ? 1 : 0, // male
    gender === 3 ? 1 : 0, // group
    num(form.size), num(form.fur), num(form.health), num(form.quantity, 1), num(form.fee),
    num(form.photoCount), num(form.videoCount),
    vac === 1 ? 1 : 0, vac === 3 ? 1 : 0,
    dew === 1 ? 1 : 0, dew === 3 ? 1 : 0,
    ste === 1 ? 1 : 0, ste === 3 ? 1 : 0,
    countWords(form.description), // desc_words
    name === null || name === undefined || name === '' ? 0 : 1, // has_name (pandas notna; empty CSV cell = NaN)
    c1, (c1 > 0) + (c2 > 0) + (c3 > 0),
    ...textFlagValues(form.description, compiledFlags), // kw_* / has_cjk
  ];
}

function walk(node, x) {
  while (Array.isArray(node)) {
    const [f, th, defaultLeft, left, right] = node;
    const v = x[f];
    node = Number.isNaN(v) ? (defaultLeft ? left : right) : v <= th ? left : right;
  }
  return node;
}

export function createModel(json) {
  const { trees, breed_freq: breedFreq, features } = json;
  const flags = compileFlags(json.text_flags);
  function rawScore(x) {
    let s = 0;
    for (const t of trees) s += walk(t, x);
    return s;
  }
  const probFromVector = (x) => 1 / (1 + Math.exp(-rawScore(x)));
  const score = (form) => probFromVector(buildFeatures(form, breedFreq, flags));

  /**
   * What the model does when ONE detail changes, in every direction: nothing is hidden when the estimate goes up.
   * tips: presentation details a rescuer controls. care: health status, reported apart because it is never a tip.
   * dir: 'down' | 'up' | 'flat' (less than half a point). adjust: optional (p) => p, e.g. the rescuer-size correction.
   */
  function whatIf(form, adjust = (p) => p) {
    const from = adjust(score(form));
    const run = (id, patch, params = {}) => {
      const to = adjust(score({ ...form, ...patch }));
      const delta = to - from;
      return { id, params, patch, from, to, delta, dir: Math.abs(delta) < 0.005 ? 'flat' : delta < 0 ? 'down' : 'up' };
    };
    const tips = [], care = [];
    const photos = num(form.photoCount), words = countWords(form.description);
    if (photos < 6) { const b = Math.max(6, photos + 3); tips.push(run('photos', { photoCount: b }, { a: photos, b })); }
    if (words < 80) tips.push(run('description', { description: `${form.description || ''} ${'word '.repeat(80 - words)}` }, { a: words }));
    if (form.name === null || form.name === undefined || String(form.name).trim() === '') tips.push(run('name', { name: 'Name' }));
    for (const k of ['vaccinated', 'dewormed', 'sterilised']) if (form[k] !== 'yes') care.push(run(k, { [k]: 'yes' }));
    return { tips: tips.sort((a, b) => a.delta - b.delta), care };
  }

  /**
   * v3 behaviour, no longer shown on any page (it dropped changes that raise the estimate; see whatIf).
   * Up to 3 suggestions, only for presentation factors a shelter controls.
   * Each is re-scored by changing the form and running the model again.
   * delta < 0 means lower estimated long-stay risk. Correlation, not causation.
   */
  function suggestions(form, max = 3) {
    const base = score(form);
    const out = [];
    const tryChange = (id, text, patch, params = {}) => {
      const p = score({ ...form, ...patch });
      if (p < base - 0.0005) out.push({ id, text, params, patch, from: base, to: p, delta: p - base });
    };
    const photos = num(form.photoCount);
    if (photos < 6) tryChange('photos', `Add more photos (${photos} → ${Math.max(6, photos + 3)})`, { photoCount: Math.max(6, photos + 3) }, { a: photos, b: Math.max(6, photos + 3) });
    const words = countWords(form.description);
    if (words < 80) tryChange('description', `Write a longer story (${words} → about 80 words)`, { description: `${form.description || ''} ${'word '.repeat(80 - words)}` }, { a: words });
    const unsure = ['vaccinated', 'dewormed', 'sterilised'].filter((k) => form[k] === 'unsure');
    if (unsure.length) {
      const patch = Object.fromEntries(unsure.map((k) => [k, 'yes']));
      tryChange('status', `Confirm with your vet and list ${unsure.join(' / ')} status (counted here as if done)`, patch, { fields: unsure });
    }
    const noName = form.name === null || form.name === undefined || String(form.name).trim() === '';
    if (noName) tryChange('name', 'Give the pet a name', { name: 'Name' });
    out.sort((a, b) => a.delta - b.delta);
    return out.slice(0, max);
  }

  return { features, breedFreq, buildFeatures: (f) => buildFeatures(f, breedFreq, flags), textFlags: json.text_flags || [], probFromVector, score, whatIf, suggestions, cvAuc: json.cv_auc, baseRate: json.base_rate };
}

export async function loadModel(url = 'model.json') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`model load failed: ${res.status}`);
  return createModel(await res.json());
}

export function riskBand(p) {
  if (p >= 0.5) return { key: 'high', label: 'Higher long-stay risk' };
  if (p >= 0.3) return { key: 'mid', label: 'Moderate long-stay risk' };
  return { key: 'low', label: 'Lower long-stay risk' };
}
