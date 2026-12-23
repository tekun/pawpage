// Order of the public pet list: newest page first, then by name. It never uses the long-stay score, gifts or progress.
const at = (p) => Number(p.createdAt ?? p.t) || 0;
const nm = (p) => String(p.form?.name ?? p.n ?? '');
export const publicOrder = (pets) => [...pets].sort((a, b) => at(b) - at(a) || nm(a).localeCompare(nm(b), 'en') || String(a.id).localeCompare(String(b.id)));
