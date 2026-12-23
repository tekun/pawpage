// Loads a real page in jsdom (shared by the v4 tests; not a test file).
import { readFileSync } from 'node:fs';
export const SITE = new URL('../', import.meta.url);
export const read = (p) => readFileSync(new URL(p, SITE), 'utf8');
let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch { /* not installed */ }
export const skip = JSDOM ? false : 'jsdom not installed (run npm install)';
export const mem = new Map();
export const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
export const fetched = [];
export const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));

export async function loadPage(name, rest = '', { image = false, offline = false, session = null, blocked = null } = {}) {
  const dom = new JSDOM(read(name), { url: `https://pawpage.test/${name}${rest}` });
  const w = dom.window;
  for (const k of ['window', 'document', 'location', 'navigator', 'Image', 'HTMLElement', 'Event']) Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  // blocked: 'throws' (access denied) or 'null', as some in-app browsers do
  if (blocked) Object.defineProperty(globalThis, 'localStorage', { get() { if (blocked === 'null') return null; throw new Error('denied'); }, configurable: true });
  if (session) for (const [k, v] of Object.entries(session)) w.sessionStorage.setItem(k, v);
  fetched.length = 0;
  globalThis.fetch = async (u) => { fetched.push(String(u)); if (offline) throw new TypeError('Failed to fetch'); return { ok: true, json: async () => JSON.parse(read(String(u))) }; };
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; };
  if (image) { // fake canvas that "draws" a fixture photo
    globalThis.Image = class { set src(v) { this.width = 480; this.height = 360; setTimeout(() => this.onload()); } };
    w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, fillRect() {} });
    w.HTMLCanvasElement.prototype.toDataURL = (type) => image[type] ?? 'data:image/png;base64,AAAA';
  } else w.HTMLCanvasElement.prototype.getContext = () => null;
  await import(new URL(`js/${name.replace('.html', '.js')}?v=${Math.random()}`, SITE).href);
  await tick();
  return w.document;
}
