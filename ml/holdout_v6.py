# Held-out rescuer test, rules in PRAREG-ML-V6.md. One command: python ml/holdout_v6.py   (writes ml/hasil_v6/)
# SHUFFLE=1 runs on randomly shuffled labels (bug check only, writes to hasil_v6/shuffle_*).
import os; os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import ctypes, hashlib, json, time, warnings
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); warnings.filterwarnings('ignore')
import numpy as np, pandas as pd, lightgbm as lgb
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
SHUF = os.environ.get('SHUFFLE') == '1'; PRE = 'ml/hasil_v6/' + ('shuffle_' if SHUF else ''); T0 = time.time()

class MS(ctypes.Structure):
    _fields_ = [('l', ctypes.c_ulong), ('load', ctypes.c_ulong)] + [(k, ctypes.c_ulonglong) for k in 'tot av tp ap tv avv ex'.split()]
def ram(where):
    m = MS(); m.l = ctypes.sizeof(m); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
    print(f'[{time.time()-T0:.0f}s] {where}: {m.av/2**20:.0f} MB free', flush=True)
    if m.av < 350 * 2**20: raise SystemExit('free memory below 350 MB, stopped')
ram('start')

# ---- the shipped recipe: feats(), P and the label come from export_browser.py; breed frequency is overwritten per fit
src = open('ml/export_browser.py', encoding='utf-8').read()
exec(src[:src.index('p=np.zeros(len(d))')].replace('__file__', "'ml/export_browser.py'")); P['n_jobs'] = 1
y = y.values
if SHUF: y = np.random.default_rng(123).permutation(y)
n = d.groupby('RescuerID').PetID.transform('count').values                 # property of one rescuer, never crosses the split
codes = pd.factorize(g)[0]; bucket = np.searchsorted([1, 5, 20, 100], n, side='left')
SIZE = np.eye(5)[bucket][:, 1:]
COLS = list(X.columns); FLAGS = [c for c in COLS if c.startswith('kw_') or c == 'has_cjk']
DEF = dict(Breed1=307, MaturitySize=2, FurLength=1, Health=1, Fee=0, VideoAmt=0, Vaccinated=3, Dewormed=3, Sterilized=3, Color1=1, Color2=0, Color3=0)
q = d.copy()
for c, v in DEF.items():
    if c not in ('Vaccinated', 'Dewormed', 'Sterilized', 'Breed1'): q[c] = v
X10 = feats(q)[COLS]                                                      # what the app has after ten answers
def withfreq(F, tr):                                                      # breed frequency from training rows only
    F = F.copy(); F['breed_freq'] = d.Breed1.map(d.Breed1.iloc[tr].value_counts(normalize=True)).fillna(0).values; return F
l1 = np.log1p
S = pd.DataFrame(dict(age=l1(d.Age), age2=l1(d.Age)**2, cat=X.is_cat, male=X.male, group=X.group, mixed=X.mixed, vy=X.Vaccinated_yes, vu=X.Vaccinated_unknown,
    dy=X.Dewormed_yes, du=X.Dewormed_unknown, sy=X.Sterilized_yes, su=X.Sterilized_unknown, photos=l1(d.PhotoAmt), words=l1(X.desc_words), name=X.has_name,
    qty=l1(d.Quantity), fee=l1(d.Fee), size=d.MaturitySize, fur=d.FurLength, health=d.Health, video=d.VideoAmt))
TEN = [c for c in S if c not in ('fee', 'size', 'fur', 'health', 'video')]
TEN35 = [c for c in COLS if c not in FLAGS + ['MaturitySize', 'FurLength', 'Health', 'Fee', 'VideoAmt', 'color1', 'n_colors']]
def LR(M):                                                                # returns f(train) -> scores for all rows
    M = np.asarray(M, float)
    return lambda tr: make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=2000)).fit(M[tr], y[tr]).predict_proba(M)[:, 1]
def TREE(cols, par, alt=None):
    def f(tr):
        F = withfreq(X, tr)[cols]; m = lgb.LGBMClassifier(**par).fit(F.iloc[tr], y[tr]); p = m.predict_proba(F)[:, 1]
        return p if alt is None else (p, m.predict_proba(withfreq(alt, tr)[cols])[:, 1])
    return f
SMALL = {**P, 'n_estimators': 100, 'num_leaves': 4, 'learning_rate': 0.1}
M = {'B1 age': LR(S[['age']]), 'B2 age+species+fee': LR(S[['age', 'cat', 'fee']]), 'B3 simple logistic': LR(S), 'B4 heuristic': LR((d.Age/12 - d.PhotoAmt).values[:, None]),
     'L10 logistic, ten answers': LR(S[TEN]), 'T10 small trees, ten answers': TREE(TEN35, SMALL), 'T35 small trees, 35 features': TREE(COLS, SMALL), 'OURS': TREE(COLS, P)}
BASE = list(M)[:4]; LADDER = ['B1 age', 'B2 age+species+fee', 'L10 logistic, ten answers', 'B3 simple logistic', 'T10 small trees, ten answers', 'T35 small trees, 35 features', 'OURS']

# ---- metrics, all with row weights so that a rescuer bootstrap is a change of weights; ties = random order
class Rank:
    def __init__(s, p, yy):
        u, inv = np.unique(-p, return_inverse=True); s.k = len(u); s.inv = inv; s.y = yy
    def __call__(s, w):
        a = np.bincount(s.inv, w, s.k); b = np.bincount(s.inv, w * s.y, s.k); neg = a - b
        auc = (b * (neg.sum() - np.cumsum(neg) + neg / 2)).sum() / (b.sum() * neg.sum())
        need = 0.2 * a.sum(); before = np.cumsum(a) - a; take = np.clip(need - before, 0, a)
        hit = (take * b / np.where(a > 0, a, 1)).sum()
        return auc, hit / need, hit / b.sum()
def point(p, yy):
    a, pr, rc = Rank(p, yy)(np.ones(len(yy))); b = np.minimum((np.argsort(np.argsort(p, kind='stable')) * 10) // len(p), 9)
    e = sum(abs(p[b == i].mean() - yy[b == i].mean()) * (b == i).mean() for i in range(10)); c = np.clip(p, 1e-6, 1 - 1e-6)
    return dict(auc=a, prec20=pr, recall20=rc, brier=((p - yy)**2).mean(), logloss=-(yy*np.log(c) + (1-yy)*np.log(1-c)).mean(), ece=e, predicted=p.mean(), observed=yy.mean())
def boot(ps, idx, B=2000):
    """paired bootstrap over rescuers: arrays [B, model, (auc, prec20, recall20, brier)]"""
    rng = np.random.default_rng(0); _, c = np.unique(codes[idx], return_inverse=True); R = c.max() + 1; yy = y[idx]
    rk = [Rank(p[idx], yy) for p in ps]; sq = [(p[idx] - yy)**2 for p in ps]; o = np.zeros((B, len(ps), 4))
    for b in range(B):
        w = np.bincount(rng.integers(0, R, R), minlength=R)[c].astype(float)
        for i in range(len(ps)): o[b, i, :3] = rk[i](w); o[b, i, 3] = (w @ sq[i]) / w.sum()
    return o
ci = lambda v: [float(t) for t in np.percentile(v, [2.5, 97.5])]
MET = ['auc', 'prec20', 'recall20', 'brier']
def compare(names, preds, idx, ref):
    """point values + intervals for each model, and ref minus each other model"""
    o = boot([preds[k] for k in names], idx); r = {'n': len(idx), 'rescuers': int(len(np.unique(codes[idx]))), 'models': {}, 'diff': {}}
    for i, k in enumerate(names): r['models'][k] = {**point(preds[k][idx], y[idx]), 'ci95': {m: ci(o[:, i, j]) for j, m in enumerate(MET)}}
    a = r['models'][ref]; ia = names.index(ref)
    for i, k in enumerate(names):
        if k != ref: r['diff'][f'{ref} minus {k}'] = {m: [a[m] - r['models'][k][m]] + ci(o[:, ia, j] - o[:, i, j]) for j, m in enumerate(MET)}
    return r
def u(salt): return np.array([int(hashlib.sha256(f'{salt}|{r}'.encode()).hexdigest()[:8], 16) / 2**32 for r in d.RescuerID])

hold = u('pawpage-v6-holdout') < 0.20; dev, te = np.where(~hold)[0], np.where(hold)[0]
assert not set(d.RescuerID.iloc[dev]) & set(d.RescuerID.iloc[te])
RES = dict(split=dict(dev=len(dev), dev_rescuers=int(d.RescuerID.iloc[dev].nunique()), heldout=len(te), heldout_rescuers=int(d.RescuerID.iloc[te].nunique()),
           heldout_largest_rescuer=int(np.bincount(codes[te]).max()), heldout_one_listing=int((n[te] == 1).sum())))

# ---- 1. development only: CV, choice of best baseline and of the simpler model
folds = [(dev[a], dev[b]) for a, b in StratifiedGroupKFold(5, shuffle=True, random_state=0).split(dev, y[dev], codes[dev])]
oof = {k: np.zeros(len(d)) for k in M}
for a, b in folds:
    for k, f in M.items(): oof[k][b] = f(a)[b]
RES['dev_cv'] = {k: point(p[dev], y[dev]) for k, p in oof.items()}; cv = RES['dev_cv']
best = max(BASE, key=lambda k: cv[k]['auc'])
simple = next(k for k in LADDER if cv[k]['auc'] >= cv['OURS']['auc'] - 0.010 and cv[k]['prec20'] >= cv['OURS']['prec20'] - 0.02)
RES['locked_before_heldout'] = dict(best_baseline=best, simplest_model=simple)
json.dump(dict(dev_cv=cv, **RES['locked_before_heldout']), open(PRE + 'dev_choice.json', 'w'), indent=1); print(RES['locked_before_heldout']); ram('dev CV done')

# ---- 2. held-out rescuers, once
pr = {k: f(dev) for k, f in M.items()}
from sklearn.metrics import roc_auc_score
assert abs(Rank(pr['OURS'][te], y[te])(np.ones(len(te)))[0] - roc_auc_score(y[te], pr['OURS'][te])) < 1e-9
RES['primary'] = compare(list(M), pr, te, 'OURS')
top = max(BASE, key=lambda k: RES['primary']['models'][k]['auc']); RES['best_baseline_on_heldout'] = top
def verdict(k): x = RES['primary']['diff'][f'OURS minus {k}']; return dict(auc_lower_above_0=x['auc'][1] > 0, prec20_lower_above_0=x['prec20'][1] > 0)
RES['verdict'] = {k: verdict(k) for k in {best, top}}; RES['clearly_beats'] = all(all(v.values()) for v in RES['verdict'].values())
one = te[n[te] == 1]; RES['one_listing'] = compare(list(M), pr, one, 'OURS'); ram('primary done')
if simple != 'OURS': RES['simplest_minus_best_baseline'] = compare([simple, best], pr, te, simple)['diff'] if simple != best else 'same model'
b10 = np.minimum((np.argsort(np.argsort(pr['OURS'][te], kind='stable')) * 10) // len(te), 9)
RES['reliability_ours'] = [[float(pr['OURS'][te][b10 == i].mean()), float(y[te][b10 == i].mean()), int((b10 == i).sum())] for i in range(10)]

# inside one rescuer's own pets
def within(ps, idx, minn=10):
    rows = []
    for r in np.unique(codes[idx]):
        j = idx[codes[idx] == r]
        if len(j) < minn or y[j].min() == y[j].max(): continue
        a, b = j[y[j] == 1], j[y[j] == 0]; rows.append([len(a) * len(b)] + [float(((p[a][:, None] > p[b]) + 0.5 * (p[a][:, None] == p[b])).sum()) for p in ps])
    A = np.array(rows); w = np.random.default_rng(0).multinomial(len(A), np.ones(len(A)) / len(A), 2000) @ A; v = w[:, 1:] / w[:, :1]; t = A[:, 1:].sum(0) / A[:, 0].sum()
    return len(A), t, v
wn = ['OURS'] + BASE; k, t, v = within([pr[x] for x in wn], te)
RES['within_rescuer'] = dict(rescuers=k, models={x: [float(t[i])] + ci(v[:, i]) for i, x in enumerate(wn)}, diff={f'OURS minus {x}': [float(t[0] - t[i])] + ci(v[:, 0] - v[:, i]) for i, x in enumerate(wn) if i})

# rescuer size known, for both sides
lo = lambda p: np.log(p / (1 - p))[:, None]
c = LogisticRegression(C=1.0, max_iter=1000).fit(np.hstack([lo(np.clip(oof['OURS'], 1e-6, 1-1e-6))[dev], SIZE[dev]]), y[dev])
ps = {'OURS + size': c.predict_proba(np.hstack([lo(pr['OURS']), SIZE]))[:, 1], 'B3 + size': LR(np.hstack([S.values, SIZE]))(dev), 'size alone': LR(SIZE)(dev), 'OURS': pr['OURS']}
RES['size_known'] = compare(list(ps), ps, te, 'OURS + size'); RES['size_known_one_listing'] = compare(list(ps), ps, one, 'OURS + size')

# ten answers, keyword flags, shared story text
p10 = {'OURS, ten answers': TREE(COLS, P, X10)(dev)[1], 'L10 logistic, ten answers': pr['L10 logistic, ten answers'], 'T10 small trees, ten answers': pr['T10 small trees, ten answers']}
RES['ten_answers'] = compare(list(p10), p10, te, 'OURS, ten answers'); RES['ten_answers_one_listing'] = compare(list(p10), p10, one, 'OURS, ten answers')
pk = {'OURS': pr['OURS'], 'OURS without keywords': TREE([c for c in COLS if c not in FLAGS], P)(dev)}; RES['keywords'] = compare(list(pk), pk, te, 'OURS')
s = d.Description.fillna('').str.lower().str.split().str.join(' '); seen = set(s.iloc[dev]) - {''}; clean = te[~s.iloc[te].isin(seen).values]
RES['no_shared_story'] = compare(['OURS'] + BASE, pr, clean, 'OURS')
big = np.bincount(codes[te]).argmax(); RES['without_largest_rescuer'] = compare(['OURS'] + BASE, pr, te[codes[te] != big], 'OURS'); ram('secondary done')

# ---- 3. stability over 20 more hash splits
rows = []
for i in range(1, 21):
    h = u(f'pawpage-v6-repeat-{i:02d}') < 0.20; a, b = np.where(~h)[0], np.where(h)[0]
    r1 = point(M['OURS'](a)[b], y[b]); r3 = point(M['B3 simple logistic'](a)[b], y[b]); rows.append([r1['auc'], r3['auc'], r1['prec20'], r3['prec20']])
A = np.array(rows); da, dp = A[:, 0] - A[:, 1], A[:, 2] - A[:, 3]
RES['stability_20_splits'] = dict(rows=A.tolist(), auc_diff_min_median_max=[float(f(da)) for f in (np.min, np.median, np.max)], prec20_diff_min_median_max=[float(f(dp)) for f in (np.min, np.median, np.max)],
    splits_auc_better=int((da > 0).sum()), splits_prec20_better=int((dp > 0).sum()))
rnd = lambda o: {k: rnd(v) for k, v in o.items()} if isinstance(o, dict) else [rnd(v) for v in o] if isinstance(o, list) else round(o, 4) if isinstance(o, float) else o
RES['deployed_model_sha256'] = hashlib.sha256(open('site-v6/model.json', 'rb').read()).hexdigest(); RES['versions'] = dict(lightgbm=lgb.__version__, numpy=np.__version__, pandas=pd.__version__)
json.dump(rnd(RES), open(PRE + 'holdout.json', 'w'), indent=1)

# ---- 4. printed tables
def table(r, title):
    L = [f'\n### {title} (n = {r["n"]}, {r["rescuers"]} rescuers)', '|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|', '|---|---|---|---|---|---|---|']
    for k, m in r['models'].items():
        L.append(f"|{k}|{m['auc']:.3f} ({m['ci95']['auc'][0]:.3f} to {m['ci95']['auc'][1]:.3f})|{m['prec20']:.1%} ({m['ci95']['prec20'][0]:.1%} to {m['ci95']['prec20'][1]:.1%})|{m['recall20']:.1%}|{m['brier']:.4f}|{m['ece']:.3f}|{m['predicted']:.1%} / {m['observed']:.1%}|")
    L += ['', '|Difference|AUC|Top-20% precision, points|Brier|', '|---|---|---|---|']
    for k, x in r['diff'].items(): L.append(f"|{k}|{x['auc'][0]:+.3f} ({x['auc'][1]:+.3f} to {x['auc'][2]:+.3f})|{100*x['prec20'][0]:+.1f} ({100*x['prec20'][1]:+.1f} to {100*x['prec20'][2]:+.1f})|{x['brier'][0]:+.4f} ({x['brier'][1]:+.4f} to {x['brier'][2]:+.4f})|")
    return L
L = ['# Held-out rescuer test: tables written by ml/holdout_v6.py', '', '```', json.dumps(rnd({k: RES[k] for k in ('split', 'locked_before_heldout', 'best_baseline_on_heldout', 'verdict', 'clearly_beats', 'within_rescuer', 'reliability_ours')}), indent=1), json.dumps(rnd({k: v for k, v in RES['stability_20_splits'].items() if k != 'rows'})), '```',
     '\n### Development CV', '|Model|AUC|Top-20% precision|Brier|', '|---|---|---|---|'] + [f"|{k}|{m['auc']:.3f}|{m['prec20']:.1%}|{m['brier']:.4f}|" for k, m in cv.items()]
for k, t in dict(primary='Primary: held-out rescuers', one_listing='One-listing rescuers', size_known='Rescuer size known', size_known_one_listing='Rescuer size known, one-listing rescuers', ten_answers='Ten answers only', ten_answers_one_listing='Ten answers only, one-listing rescuers', keywords='Keyword flags', no_shared_story='Without stories that also appear in development data', without_largest_rescuer='Without the largest held-out rescuer').items(): L += table(RES[k], t)
open(PRE + 'TABLES.md', 'w', encoding='utf-8').write('\n'.join(L) + '\n'); ram('done')
