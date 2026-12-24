# Order of the list for sponsor funds: plain estimate against size-corrected estimate. Rule: ml/hasil_v5d/RULE.md
# python ml/fund_order_v5d.py
import os; os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src = open('ml/holdout_v6.py', encoding='utf-8').read()
src = src[:src.index("# ---- 1. development only")].replace("350 * 2**20", "230 * 2**20").replace('below 350', 'below 230')
exec(src)                                                                 # data, recipe, Rank, split: identical to the 24 Dec test
from sklearn.metrics import roc_auc_score
OUT = 'ml/hasil_v5d/'; lg = lambda p: np.log(np.clip(p, 1e-6, 1-1e-6) / (1 - np.clip(p, 1e-6, 1-1e-6)))
Z = lambda p, i: np.hstack([lg(p[i])[:, None], SIZE[i]])
def corr(p, tr):                                                          # fitted on tr, returned for every row
    m = LogisticRegression(C=1.0, max_iter=1000).fit(Z(p, tr), y[tr]); return lambda q: m.predict_proba(Z(q, np.arange(len(d))))[:, 1]
GROUPS = {'all': n > 0, 'one listing': n == 1, 'more than 20': n > 20, 'more than 100': n > 100}
class Top:                                                                # weight of each row taken into the top 20%, ties = random order
    def __init__(s, p): u, s.inv = np.unique(-p, return_inverse=True); s.k = len(u)
    def __call__(s, w):
        a = np.bincount(s.inv, w, s.k); before = np.cumsum(a) - a; take = np.clip(.2 * a.sum() - before, 0, a)
        return w * (take / np.where(a > 0, a, 1))[s.inv]
def stats(T, w, yy, G):
    t = T(w); r = {k: (t*yy)[v].sum() / max((w*yy)[v].sum(), 1e-9) for k, v in G.items()}
    return [r[k] for k in G] + [(t*yy).sum() / t.sum(), t[G['one listing']].sum() / t.sum(), t[G['more than 20']].sum() / t.sum()]
LAB = [f'reached: {k}' for k in GROUPS] + ['waited among picked', 'picked: one listing', 'picked: more than 20']
def compare2(a, b, idx, B=2000):
    G = {k: v[idx] for k, v in GROUPS.items()}; yy = y[idx].astype(float); _, c = np.unique(codes[idx], return_inverse=True); R = c.max()+1
    TA, TB = Top(a[idx]), Top(b[idx]); one = np.ones(len(idx)); sa, sb = stats(TA, one, yy, G), stats(TB, one, yy, G); rng = np.random.default_rng(0); D = []
    for _ in range(B):
        w = np.bincount(rng.integers(0, R, R), minlength=R)[c].astype(float); D.append(np.subtract(stats(TB, w, yy, G), stats(TA, w, yy, G)))
    q = np.percentile(D, [2.5, 97.5], axis=0)
    return dict(n=len(idx), long_stays={k: int(yy[v].sum()) for k, v in G.items()}, rows={l: [round(100*float(v), 1) for v in (sa[i], sb[i], sb[i]-sa[i], q[0][i], q[1][i])] for i, l in enumerate(LAB)})
RES = {}; allr = np.arange(len(d)); rng = np.random.default_rng(1)
def add(k, r):
    RES[k] = r; json.dump(RES, open(OUT + 'fund_order.json', 'w'), indent=1); print('\n' + k, r['n'], r['long_stays'])
    for l, v in r['rows'].items(): print(f'  {l:24s} plain {v[0]:5.1f}  corrected {v[1]:5.1f}  diff {v[2]:+5.1f} ({v[3]:+.1f} to {v[4]:+.1f})')
# ---- judge's figures and test 2: stored out-of-fold scores
o = np.load('ml/browser_oof.npy'); print('stored AUC', round(roc_auc_score(y, o), 4))
OFF = np.array([0, -.5025, -.892, -.8224, -1.3928]); app = 1/(1+np.exp(-(.4303 + .8616*lg(o) + OFF[bucket])))
add('judge: app coefficients, same rows', compare2(o, app, allr))
def cross(size_known=None):
    b = np.zeros(len(d))
    for tr, va in StratifiedGroupKFold(5, shuffle=True, random_state=0).split(allr, y, codes): b[va] = corr(o, tr)(o)[va]
    return b if size_known is None else np.where(size_known, b, o)
b2 = cross(); add('TEST 2: stored scores, correction cross-fitted by rescuer', compare2(o, b2, allr))
half = rng.random(codes.max()+1)[codes] < .5
add('size missing for a random half of rescuers', compare2(o, np.where(half, b2, o), allr))
add('all rescuers with more than 20 listings leave it open', compare2(o, np.where(n <= 20, b2, o), allr)); ram('stored scores done')
# ---- test 1: everything fitted on development rescuers
devoof = np.zeros(len(d))
for a, b in StratifiedGroupKFold(5, shuffle=True, random_state=0).split(dev, y[dev], codes[dev]): devoof[dev[b]] = TREE(COLS, P)(dev[a])[dev[b]]
full, ten = TREE(COLS, P, X10)(dev); c = corr(devoof, dev); ram('models fitted')
add('TEST 1: held-out rescuers', compare2(full, c(full), te)); add('held-out rescuers, ten answers', compare2(ten, c(ten), te))
one = te[n[te] == 1]; RES['one-listing, held out, AUC'] = dict(age_alone=round(roc_auc_score(y[one], d.Age.values[one]), 3), ours=round(roc_auc_score(y[one], full[one]), 3)); allone = allr[n == 1]
RES['one-listing, all rows, AUC'] = dict(age_alone=round(roc_auc_score(y[allone], d.Age.values[allone]), 3), ours=round(roc_auc_score(y[allone], o[allone]), 3))
def ok(k): r = RES[k]['rows']; return dict(not_worse_overall=r['reached: all'][4] >= 0 and r['reached: all'][2] >= -1.0, better_one_listing=r['reached: one listing'][3] > 0)
RES['verdict'] = {k: ok(k) for k in RES if k.startswith('TEST')}; RES['use_corrected_order'] = all(all(v.values()) for v in RES['verdict'].values())
json.dump(RES, open(OUT + 'fund_order.json', 'w'), indent=1); print(json.dumps({k: v for k, v in RES.items() if k in ('verdict', 'use_corrected_order') or 'AUC' in k}, indent=1))
