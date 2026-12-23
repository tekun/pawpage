// Share links that work without a server. The page data sits in the URL fragment (#...), which browsers never send
// to the web host. Pure functions: browser and Node. Used by js/pet.js (write) and js/shared.js (read).
//
//   shared.html#p1.<d|j><base64url data>.<w|j><base64url photo> or -.<checksum>
//     p1 = schema version 1; d = JSON packed with deflate-raw, j = plain JSON; photo w = WebP, j = JPEG
//
// EVERYTHING READ FROM A LINK IS UNTRUSTED: anyone can write one. So the format has no field for verification, invoice
// references, gifts, progress or risk; unknown fields reject the whole link; text is scrubbed of web links and long
// numbers (phone or bank account) both when writing and when reading; the checksum finds damage, not forgery.
import { GOAL_TEMPLATES, LIMITS } from './config.js';

export const SHARE_VERSION = 1;
// Longest whole link we make. Our own conservative choice (2,000 is a common "opens everywhere" figure), not a WhatsApp rule.
export const SHARE_MAX = 2000;
const READ_MAX = 6000; // longest fragment we try to read
const JSON_MAX = 16000; // bytes after unpacking (stops "zip bombs")
export const PHOTO_SIDE_MAX = 48; // px; do not raise: a bigger preview could hide a payment QR code that still scans
export const PHOTO_BYTES_MAX = 1200;

const YN = ['yes', 'no', 'unsure'], GENDER = ['male', 'female', 'group'], SPECIES = ['dog', 'cat'];
const HIDDEN = '[...]'; // plain dots: survives NFKC

// ---------- text ----------
// NO LOOKBEHIND in this file: Safari before 16.4 refuses the whole module, and then no sponsor page opens at all.
const TLD = 'com|net|org|my|io|me|co|info|link|ly|gl|app|xyz|site|online|shop|store|top|page|dev|id|sg|to|gg|cc|biz|live|club|vip|pro|asia|tk|ru|cn|uk|us|eu|in|ph|th|ai|bio|tv|pw|click|website';
const HOST = '[\\p{L}\\p{N}-]+(?:[.。][\\p{L}\\p{N}-]+)*';
const RX_LINKS = [
  /(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S+/giu,
  /\S*@\S+/gu,
  new RegExp(`${HOST}[.。](?:${TLD})(?![\\p{L}\\p{N}])(?:[/?#]\\S*)?`, 'giu'),
  new RegExp(`${HOST}[.。]\\p{L}{2,}/\\S+`, 'giu'), // any domain followed by a path
  /[\p{L}\p{N}-]+\s*[([]?\s*(?:dot|titik)\s*[)\]]?\s*(?:com|net|org|my|link|shop)(?![\p{L}\p{N}])/giu, // "evil dot com"
];
// 7+ digits with anything except letters between them; also circled and Chinese digits, English and Malay number words,
// and letters used as digits (O12-34S). Not caught: digits with ordinary words between them ("012 then 345").
const WORDS = ['zero|one|two|three|four|five|six|seven|eight|nine|kosong|sifar|satu|dua|tiga|empat|lima|enam|tujuh|lapan|sembilan']
  .map((w) => [w, w.toUpperCase(), w.replace(/(^|\|)([a-z])/g, (m, bar, c) => bar + c.toUpperCase())].join('|'))[0];
const DIGIT = `(?:[\\p{Nd}\\p{No}〇零一二三四五六七八九OolISB]|${WORDS})`;
const RX_WORDS = new RegExp(WORDS, 'g');
const RX_NUMBER = /\+?\p{Nd}(?:[^\p{L}\p{N}]*\p{Nd}){6,}/gu;
const RX_NUMBER_WORDS = new RegExp(`(^|[^\\p{L}\\p{N}])(${DIGIT}(?:[^\\p{L}\\p{N}]*${DIGIT}){6,})`, 'gu');
// A plain date (12/03/2025) or a range of years (2024-2025) is not a phone number.
const RX_DATE = /^(?:(?:0?[1-9]|[12]\d|3[01])[/.-](?:0?[1-9]|1[0-2])[/.-](?:19|20)\d\d|(?:19|20)\d\d ?[-–/] ?(?:19|20)\d\d)$/;
// Zero-width, right-to-left, blank and variation characters (keycap digits hide behind the last kind).
const RX_INVISIBLE = /[\p{Cf}͏ᅟᅠㅤﾠ\u17b4\u17b5\u180b-\u180f\u20e0\u20e3\u2800\ufe00-\ufe0f\u{e0100}-\u{e01ef}]/gu;
const RX_CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f<>]/g;
const RX_BADGE = /[√☑✅✓✔✪\u{1f5f8}\u{1f5f9}\u{1f6e1}\u{1f50f}\u{1f510}\u{1f512}\u{1f4b3}\u{1f3e6}\u{1f3e7}▀-▟■-◿]/gu; // tick, shield, lock, card, bank signs; blocks that can draw a QR code
const cap = (s, n) => (s.length > n ? s.slice(0, n).replace(/[\ud800-\udbff]$/, '') : s);

const squeeze = (s) => s.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n');

/** Safe text plus what was hidden: { text, links, numbers }. Applying it twice changes nothing. */
export function scrubText(s) {
  let links = 0, numbers = 0;
  let t = String(s ?? '').normalize('NFKC').replace(RX_INVISIBLE, '').replace(/\r\n?/g, '\n').replace(RX_CONTROL, ' ').replace(RX_BADGE, '')
    .normalize('NFKC').replace(/(\p{M}{3})\p{M}+/gu, '$1'); // no towers of accents that cover the warning
  t = cap(t, LIMITS.descriptionMax); // NFKC can make text up to 18 times longer
  t = squeeze(t); // before the patterns: long runs of spaces made them take seconds
  for (const rx of RX_LINKS) t = t.replace(rx, () => { links++; return HIDDEN; });
  t = t.replace(RX_NUMBER, (m) => { if (RX_DATE.test(m)) return m; numbers++; return HIDDEN; });
  t = t.replace(RX_NUMBER_WORDS, (all, before, run) => {
    if (RX_DATE.test(run)) return all;
    const letters = /[OolISB]/.test(run.replace(RX_WORDS, '')); // letters used as digits count only next to real digits
    if (letters && (run.match(/[\p{Nd}\p{No}]/gu) || []).length < 4) return all;
    numbers++; return before + HIDDEN;
  });
  return { text: cap(squeeze(t).trim(), LIMITS.descriptionMax).trim(), links, numbers };
}

// ---------- names ----------
// The name is the big heading of the page and goes into the reader's reply, so it may not claim approval, an organisation
// or money. A word list never catches everything: the warning above the name is the real protection.
const RX_ODD_LATIN = /[ɐ-ʯᴀ-ᶿ꜠-ꟿ]/; // small capitals and phonetic letters
const RX_OTHER_ABC = /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Cherokee}\p{Script=Lisu}\p{Script=Coptic}\p{Script=Armenian}]/u;
// Inside one word, Latin may stand next to Chinese, Japanese or Korean letters only.
const RX_NOT_BESIDE_LATIN = /(?![\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Common}\p{Script=Inherited}])\p{L}/u;
// Letters that look like another one: stroked and dotless Latin, Cyrillic, Greek.
const LOOKS = {};
for (const [to, from] of Object.entries({ a: 'аαⱥ', b: 'вβƀƃɓ', c: 'сϲƈȼ', d: 'đðԁɗ', e: 'еεɛəǝєɇ', f: 'ƒϝ', g: 'ǥɠ', h: 'нħһ', i: 'ıіιɩɨӏ', j: 'јϳ', k: 'кκƙĸ', l: 'łƚ', m: 'мμ', n: 'ηŋƞ', o: 'оοσøɵ', p: 'рρƥ', q: 'ԛ', r: 'гʀɍ', s: 'ѕßςƨ', t: 'тτŧƭ', u: 'υцʊ', v: 'νѵʋ', w: 'ԝωш', x: 'хχ', y: 'уγүƴɏ', z: 'ζƶ' })) for (const c of from) LOOKS[c] = to;
const fold = (s) => s.normalize('NFKD').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\x00-\x7f]/gu, (c) => LOOKS[c] || c);
// l, 1, y and i count as one letter and doubled letters as one, in the text and in the lists below.
const same = (s) => s.replace(/[ly]/g, 'i').replace(/(.)\1+/gu, '$1');
const SWAP = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g', '|': 'i', '!': 'i', $: 's', '@': 'a' };
const list = (s) => s.split(' ').map(same);
// Found at the start of a word (also when the word is s p a c e d out) or inside one word.
const CLAIM_ROOTS = list('verif sertif official pawpage petfinder trusted certif approv confirm accredit authoris authoriz authentic registered licensed disahkan sahkan pengesahan saholeh telahsah dirasmikan diluluskan kelulusan berlesen berdaftar disemak diperaku diiktiraf dipercayai terpercaya kementerian terkumpul danapenuh danacukup danaterkumpul targetreached goalreached goalmet sasarantercapai');
// Only as a whole word: "Sah" but not "Sahara", "raised" but not "Praised".
const CLAIM_WORDS = list('sah sahih rasmi resmi spca polis pdrm offcial legit valid validated checked vetted lulus raised funded collected donation donations donate donated derma sumbangan');
const RX_CLAIM_OTHER = /认证|認證|验证|驗證|核实|核實|审核|審核|官方|筹款|籌款|已筹|已籌|சரிபார்|அதிகாரப்பூர்வ|موثق|رسمي/;
const RX_MONEY = [
  new RegExp(`(?:^|[^\\p{L}])(?:r[^\\p{L}\\p{N}]*m|myr|sgd|usd)[^\\p{L}\\p{N}]*(?:\\p{N}|(?:${WORDS.split('|').slice(0, 21).join('|')}|se(?:puluh|ratus|ribu))(?!\\p{L}))`, 'u'),
  /[$€£¥]\s*\p{N}/u,
  /\p{N}\s*(?:%|(?:ringgit|rm|myr|dollars?|percent|peratus)(?!\p{L}))/u,
  /ringgit[^\p{L}\p{N}]*\p{Nd}{2}|(?:puluh|ratus|ribu|hundred|thousand)\s+ringgit/u,
  /\p{Nd}\s*(?:\/|of|dari|daripada|drpd|drp)\s*\p{Nd}{3}/u, // 900 of 1000, but not "kitten 1 of 3"
];
function claims(words) {
  return words.some((w, i) => {
    if (CLAIM_ROOTS.some((r) => w.includes(r)) || /^spca|spca$/.test(w)) return true;
    let run = '';
    for (let j = i; j < words.length; j++) {
      run = same(run + words[j]);
      if (CLAIM_WORDS.includes(run) || CLAIM_ROOTS.some((r) => run.startsWith(r))) return true;
    }
    return false;
  });
}
const badName = (s) => {
  const f = fold(s);
  const split = (x) => x.split(/[^\p{L}]+/u).filter(Boolean).map(same);
  return claims(split(f)) || claims(split(f.replace(/[01345789|!$@]/g, (c) => SWAP[c]))) || RX_MONEY.some((rx) => rx.test(f))
    || RX_CLAIM_OTHER.test(s.normalize('NFC').replace(/[^\p{L}\p{M}]/gu, '')) || RX_ODD_LATIN.test(s)
    || (RX_OTHER_ABC.test(s) && /\p{Script=Latin}/u.test(s)) // Latin mixed with look-alike alphabets
    || s.split(/[^\p{L}\p{M}]+/u).some((w) => /\p{Script=Latin}/u.test(w) && RX_NOT_BESIDE_LATIN.test(w))
    || [...f].some((c) => /\p{Script=Latin}/u.test(c) && !/[a-zæœþ]/.test(c)); // a Latin letter we cannot read
};
const nameText = (s) => cap(s.replace(/[^\p{L}\p{M}\p{N} '’&.,()-]/gu, ' ').replace(/\s+/g, ' ').trim(), LIMITS.nameMax).trim();
/** True when a name claims a check, an organisation or money, or holds a long number or web address. The form refuses it. */
export function nameRefused(s) {
  const r = scrubText(s);
  return r.links + r.numbers > 0 || badName(r.text) || badName(nameText(r.text));
}
/** A pet name keeps letters, digits and simple punctuation. A refused name is dropped (null). */
export function scrubName(s) {
  const t = nameText(scrubText(s).text);
  return !/[\p{L}\p{N}]/u.test(t) || nameRefused(s) ? null : t;
}

// ---------- bytes ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function toB64url(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const chars = B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
    out += chars.slice(0, Math.min(4, bytes.length - i + 1));
  }
  return out;
}
export function fromB64url(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) throw new Error('bad base64');
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let buf = 0, bits = 0, j = 0;
  for (const ch of s) {
    buf = ((buf << 6) | B64.indexOf(ch)) & 0xffffff; bits += 6;
    if (bits >= 8) { bits -= 8; out[j++] = (buf >> bits) & 255; }
  }
  return out;
}
/** Short checksum (FNV-1a). Finds links cut or changed by accident. It proves nothing about who made the link. */
export function checksum(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36).padStart(7, '0');
}

/** deflate-raw with the browser's CompressionStream; null when the browser has none (the link then uses plain JSON). */
export async function deflateRaw(bytes) {
  if (typeof globalThis.CompressionStream !== 'function') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter();
    w.write(bytes).catch(() => {}); w.close().catch(() => {});
    const parts = []; const r = cs.readable.getReader();
    for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(...value); }
    return Uint8Array.from(parts);
  } catch { return null; }
}

/** Small inflate (RFC 1951), so a packed link also opens in browsers without DecompressionStream. Stops at `max` bytes. */
export function inflateRaw(src, max = JSON_MAX) {
  const out = []; let pos = 0, bit = 0;
  const bits = (n) => {
    let v = 0;
    for (let i = 0; i < n; i++) {
      if (pos >= src.length) throw new Error('cut short');
      v |= ((src[pos] >> bit) & 1) << i;
      if (++bit === 8) { bit = 0; pos++; }
    }
    return v;
  };
  const table = (lens) => {
    const count = new Array(16).fill(0); for (const l of lens) count[l]++;
    count[0] = 0;
    let left = 1; for (let i = 1; i < 16; i++) { left = left * 2 - count[i]; if (left < 0) throw new Error('bad codes'); }
    const offs = [0, 0]; for (let i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i];
    const sym = []; lens.forEach((l, i) => { if (l) sym[offs[l]++] = i; });
    return { count, sym };
  };
  const decode = ({ count, sym }) => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      if (code - count[len] < first) return sym[index + (code - first)];
      index += count[len]; first = (first + count[len]) << 1; code <<= 1;
    }
    throw new Error('bad code');
  };
  const put = (b) => { if (out.length >= max) throw new Error('too large'); out.push(b); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let last;
  do {
    last = bits(1); const type = bits(2);
    if (type === 0) {
      if (bit) { bit = 0; pos++; }
      const len = bits(16), inv = bits(16);
      if ((len ^ inv) !== 0xffff) throw new Error('bad block');
      for (let i = 0; i < len; i++) put(bits(8));
      continue;
    }
    if (type === 3) throw new Error('bad block');
    let lit, dist;
    if (type === 1) {
      lit = table(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
      dist = table(new Array(30).fill(5));
    } else {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4;
      const cl = new Array(19).fill(0); for (let i = 0; i < nc; i++) cl[ORDER[i]] = bits(3);
      const ct = table(cl); const lens = [];
      while (lens.length < nl + nd) {
        const s = decode(ct);
        if (s < 16) { lens.push(s); continue; }
        if (s === 16 && !lens.length) throw new Error('bad repeat');
        const v = s === 16 ? lens[lens.length - 1] : 0;
        const n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7);
        for (let i = 0; i < n; i++) lens.push(v);
      }
      if (lens.length > nl + nd) throw new Error('bad lengths');
      lit = table(lens.slice(0, nl)); dist = table(lens.slice(nl));
    }
    for (;;) {
      const s = decode(lit);
      if (s === 256) break;
      if (s < 256) { put(s); continue; }
      if (s > 285) throw new Error('bad length');
      const len = LB[s - 257] + bits(LX[s - 257]);
      const ds = decode(dist);
      if (!(ds < 30)) throw new Error('bad distance');
      const d = DB[ds] + bits(ds < 4 ? 0 : (ds >> 1) - 1);
      if (d > out.length) throw new Error('bad distance');
      for (let i = 0; i < len; i++) put(out[out.length - d]);
    }
  } while (!last);
  return Uint8Array.from(out);
}

// ---------- photo ----------
/** Width and height read from the image bytes; null unless it is a plain JPEG or WebP. */
export function photoDims(b) {
  const four = (i) => String.fromCharCode(...b.subarray(i, i + 4));
  if (b.length > 30 && four(0) === 'RIFF' && four(8) === 'WEBP') {
    if (four(12) === 'VP8 ' && b[23] === 0x9d && b[24] === 1 && b[25] === 0x2a) return { type: 'w', w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff };
    if (four(12) === 'VP8L' && b[20] === 0x2f) { const n = (b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)) >>> 0; return { type: 'w', w: (n & 0x3fff) + 1, h: ((n >>> 14) & 0x3fff) + 1 }; }
    return null; // VP8X (animation, metadata) is not something PawPage writes
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    // A decoder may skip bytes that this loop does not, and read another header. With exactly one size header both read the same.
    let heads = 0;
    for (let i = 2; i + 1 < b.length; i++) if (b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1])) heads++;
    if (heads !== 1) return null;
    for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
      const m = b[i + 1];
      if (m === 0xda) return null;
      if (m === 0xc0 || m === 0xc1 || m === 0xc2) return { type: 'j', w: (b[i + 7] << 8) | b[i + 8], h: (b[i + 5] << 8) | b[i + 6] };
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
  }
  return null;
}
/**
 * Chrome's canvas writes "extended" WebP (VP8X: colour profile + picture). Keep only the picture, as a plain WebP file.
 * Other bytes come back unchanged. Used when writing a link; reading still accepts plain files only.
 */
export function plainWebp(b) {
  const four = (i) => String.fromCharCode(...b.subarray(i, i + 4));
  if (b.length < 30 || four(0) !== 'RIFF' || four(8) !== 'WEBP' || four(12) !== 'VP8X') return b;
  if (b[20] & 0x02) return b; // animation: not ours
  for (let i = 12; i + 8 <= b.length;) {
    const size = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
    const end = i + 8 + size + (size & 1);
    if (end > b.length) return b;
    if (four(i) === 'VP8 ' || four(i) === 'VP8L') {
      const out = new Uint8Array(12 + end - i);
      out.set(b.subarray(0, 12)); out.set(b.subarray(i, end), 12);
      new DataView(out.buffer).setUint32(4, out.length - 8, true);
      return out;
    }
    i = end;
  }
  return b;
}
function goodPhoto(bytes) {
  const d = bytes.length <= PHOTO_BYTES_MAX ? photoDims(bytes) : null;
  return d && d.w >= 1 && d.h >= 1 && d.w <= PHOTO_SIDE_MAX && d.h <= PHOTO_SIDE_MAX ? d : null;
}
function stdB64(bytes) {
  const s = toB64url(bytes).replace(/-/g, '+').replace(/_/g, '/');
  return s + '='.repeat((4 - (s.length % 4)) % 4);
}

// ---------- write ----------
function payload(pet, story, cut) {
  const f = pet.form;
  return {
    n: scrubName(f.name), s: SPECIES.indexOf(f.species), a: f.ageMonths, g: GENDER.indexOf(f.gender), q: f.quantity,
    v: YN.indexOf(f.vaccinated), t: YN.indexOf(f.sterilised), c: f.color1, d: story, x: cut ? 1 : 0,
    o: pet.goals.map((g) => [GOAL_TEMPLATES.findIndex((x) => x.id === g.id), g.amountRM]),
  };
}

/**
 * Build a link for a page saved in this browser.
 * photos: small data URLs to try, best first. The first one that fits is used.
 * Too long: the photo is left out; still too long: the story is shortened at a word and marked as shortened.
 * Returns { url, length, photo, photoDropped, storyCut, hidden: { links, numbers } }.
 */
export async function buildShareLink(pet, baseUrl, { photos = [], max = SHARE_MAX, compress = deflateRaw } = {}) {
  const { text, links, numbers } = scrubText(pet.form.description);
  const make = async (story, cut, photo) => {
    const raw = new TextEncoder().encode(JSON.stringify(payload(pet, story, cut)));
    const packed = await compress(raw);
    const data = packed && packed.length < raw.length ? `d${toB64url(packed)}` : `j${toB64url(raw)}`;
    const body = `p${SHARE_VERSION}.${data}.${photo || '-'}`;
    return `${baseUrl}#${body}.${checksum(body)}`;
  };
  const coded = photos.map((u) => {
    const m = /^data:image\/(?:webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(u || '');
    const raw = m && fromB64url(m[1].replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'));
    const bytes = raw && plainWebp(raw);
    const d = bytes && goodPhoto(bytes);
    return d && `${d.type}${toB64url(bytes)}`;
  }).filter(Boolean);
  const done = (url, photo, storyCut) => ({ url, length: url.length, photo, photoDropped: !photo && !!pet.photos?.length, storyCut, hidden: { links, numbers } });
  for (const p of coded) { const url = await make(text, false, p); if (url.length <= max) return done(url, true, false); }
  const plain = await make(text, false, null);
  if (plain.length <= max) return done(plain, false, false);
  const chars = [...text];
  let lo = 0, hi = chars.length, best = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const story = scrubText(chars.slice(0, mid).join('').replace(/\s+\S*$/u, '')).text;
    const url = await make(story, true, null);
    if (url.length <= max) { best = url; lo = mid + 1; } else hi = mid - 1;
  }
  if (!best) throw new Error('link too long');
  return done(best, false, true);
}

// ---------- read ----------
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const KEYS = 'a,c,d,g,n,o,q,s,t,v,x';

/** Strict check of the unpacked object. Any extra or missing field rejects it (so nobody can add "verified"). */
export function validateShared(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || Object.keys(p).sort().join() !== KEYS) return null;
  if (!int(p.s, 0, 1) || !int(p.a, 0, 300) || !int(p.g, 0, 2) || !int(p.q, 1, 20) || !int(p.v, 0, 2) || !int(p.t, 0, 2) || !int(p.c, 1, 7) || !int(p.x, 0, 1)) return null;
  if (!(p.n === null || (typeof p.n === 'string' && p.n.length <= LIMITS.nameMax)) || typeof p.d !== 'string' || p.d.length > LIMITS.descriptionMax) return null;
  if (!Array.isArray(p.o) || p.o.length < 1 || p.o.length > GOAL_TEMPLATES.length) return null;
  const goals = [];
  for (const g of p.o) {
    if (!Array.isArray(g) || g.length !== 2 || !int(g[0], 0, GOAL_TEMPLATES.length - 1) || !int(g[1], 1, 5000)) return null;
    const { id } = GOAL_TEMPLATES[g[0]];
    if (goals.some((x) => x.id === id)) return null;
    goals.push({ id, amountRM: g[1] });
  }
  const name = scrubName(p.n);
  return {
    nameHidden: p.n !== null && name === null,
    form: { name, species: SPECIES[p.s], ageMonths: p.a, gender: GENDER[p.g], quantity: p.q, vaccinated: YN[p.v], sterilised: YN[p.t], color1: p.c, description: scrubText(p.d).text },
    goals, storyCut: p.x === 1, photo: null,
  };
}

/** Read location.hash. Returns { ok: true, pet } or { ok: false, reason: 'empty' | 'version' | 'damaged' | 'invalid' }. Never throws. */
export function parseShareHash(hash) {
  const s = String(hash ?? '').replace(/^#/, '');
  const no = (reason) => ({ ok: false, reason });
  if (!s) return no('empty');
  if (s.length > READ_MAX) return no('invalid');
  const v = /^p(\d{1,3})\./.exec(s);
  if (!v) return no('damaged');
  if (Number(v[1]) !== SHARE_VERSION) return no('version');
  const m = /^(p1\.([dj])([A-Za-z0-9_-]+)\.(-|[wj][A-Za-z0-9_-]+))\.([0-9a-z]{7})$/.exec(s);
  if (!m || checksum(m[1]) !== m[5]) return no('damaged');
  try {
    let bytes = fromB64url(m[3]);
    if (m[2] === 'd') bytes = inflateRaw(bytes);
    if (bytes.length > JSON_MAX) return no('invalid');
    const pet = validateShared(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
    if (!pet) return no('invalid');
    if (m[4] !== '-') {
      const pb = fromB64url(m[4].slice(1));
      const d = goodPhoto(pb);
      if (!d || d.type !== m[4][0]) return no('invalid');
      pet.photo = `data:image/${d.type === 'w' ? 'webp' : 'jpeg'};base64,${stdB64(pb)}`;
    }
    return { ok: true, pet };
  } catch { return no('invalid'); }
}
