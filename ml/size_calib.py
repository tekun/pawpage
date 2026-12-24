# Does a simple correction by rescuer size fix the calibration gap (one-listing rescuers: 33.3% predicted, 43.7% observed)?
# Nested, no leakage: outer 5 folds grouped by RescuerID (the same folds as export_browser.py). For each outer fold the
# correction is fitted ONLY on inner out-of-fold predictions of the outer training rescuers, then scored on unseen rescuers.
# Decision rule, fixed before looking at results: use a correction only if, on unseen rescuers,
#   (1) log loss AND Brier improve in at least 4 of 5 outer folds,
#   (2) the 95% interval (resampling rescuers) of the Brier change is below 0,
#   (3) the gap |predicted - observed| shrinks for one-listing rescuers and does not grow by more than 1 point in any size group.
import os; os.environ.setdefault('OMP_NUM_THREADS', '1')
import json, re
import numpy as np, pandas as pd, lightgbm as lgb
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, brier_score_loss, log_loss
from sklearn.model_selection import StratifiedGroupKFold

src = open('ml/export_browser.py', encoding='utf-8').read()
head = src[:src.index('p=np.zeros(len(d))')]          # data, feats(), P: identical to the shipped model
exec(head.replace('__file__', "'ml/export_browser.py'"))
P['n_jobs'] = 1
y = y.values
n = d.groupby('RescuerID').PetID.transform('count').values
logit = lambda p: np.log(p / (1 - p))
fit = lambda tr: lgb.LGBMClassifier(**P).fit(X.iloc[tr], y[tr])
EDGES = [1, 5, 20, 100]; NAMES = ['1', '2-5', '6-20', '21-100', '>100']
bucket = np.searchsorted(EDGES, n, side='left')

def design(p, idx, kind):
    L = logit(p)[:, None]
    if kind == 'platt': return L                                         # no size information
    if kind == 'log_n': return np.hstack([L, np.log(np.minimum(n[idx], 100))[:, None]])
    if kind == 'small_only': return np.hstack([L, (n[idx] == 1)[:, None] * 1.0])
    if kind == 'bucket': return np.hstack([L, np.eye(5)[bucket[idx]][:, 1:]])
KINDS = ['platt', 'log_n', 'small_only', 'bucket']
SEED = int(os.environ.get('OUTER_SEED', '0'))                            # 0 = the shipped folds; 1, 2 = robustness check

base = np.zeros(len(d)); out = {k: np.zeros(len(d)) for k in KINDS}; fold = np.zeros(len(d), int)
for f, (tr, va) in enumerate(StratifiedGroupKFold(5, shuffle=True, random_state=SEED).split(X, y, g)):
    fold[va] = f
    base[va] = fit(tr).predict_proba(X.iloc[va])[:, 1]
    inner = np.zeros(len(tr))
    for a, b in StratifiedGroupKFold(5, shuffle=True, random_state=1).split(X.iloc[tr], y[tr], g.iloc[tr]):
        inner[b] = fit(tr[a]).predict_proba(X.iloc[tr[b]])[:, 1]
    for k in KINDS:
        m = LogisticRegression(C=1.0, max_iter=1000).fit(design(inner, tr, k), y[tr])
        out[k][va] = m.predict_proba(design(base[va], va, k))[:, 1]
    print('fold', f, 'done', flush=True)
if SEED == 0: print('same as saved oof:', float(np.abs(base - np.load('ml/browser_oof.npy')).max()))

def ece(p):
    b = pd.qcut(p, 10, labels=False, duplicates='drop')
    return float(sum(abs(p[b == i].mean() - y[b == i].mean()) * (b == i).mean() for i in range(b.max() + 1)))
def top20(p):                                                          # a fund that covers 20% of listings, picked by score
    t = np.argsort(-p, kind='stable')[:round(0.2 * len(p))]
    return dict(precision=round(float(y[t].mean()), 3), recall=round(float(y[t].sum() / y.sum()), 3), one_listing_share=round(float((n[t] == 1).mean()), 3))
rng = np.random.default_rng(0)
codes, uniq = pd.factorize(g); R = len(uniq)
def boot(p, B=1000):                                                    # change in Brier, resampling rescuers
    diff = (p - y) ** 2 - (base - y) ** 2
    s = np.bincount(codes, diff, R); c = np.bincount(codes, minlength=R)
    v = [];
    for _ in range(B):
        w = np.bincount(rng.integers(0, R, R), minlength=R); v.append((w @ s) / (w @ c))
    return [round(float(q), 5) for q in np.percentile(v, [2.5, 97.5])]
def report(p):
    r = dict(auc=roc_auc_score(y, p), brier=brier_score_loss(y, p), logloss=log_loss(y, p), ece=ece(p))
    r = {k: round(float(v), 4) for k, v in r.items()}
    r['top20'] = top20(p)
    r['by_size'] = {nm: dict(n=int((bucket == i).sum()), rescuers=int(d.RescuerID[bucket == i].nunique()), predicted=round(float(p[bucket == i].mean()), 3),
                             observed=round(float(y[bucket == i].mean()), 3), auc=round(float(roc_auc_score(y[bucket == i], p[bucket == i])), 3)) for i, nm in enumerate(NAMES)}
    return r
res = {'base': report(base)}
gap = lambda r: {k: abs(v['predicted'] - v['observed']) for k, v in r['by_size'].items()}
g0 = gap(res['base'])
for k in KINDS:
    r = report(out[k])
    r['d_brier_folds'] = [round(float(brier_score_loss(y[fold == f], out[k][fold == f]) - brier_score_loss(y[fold == f], base[fold == f])), 5) for f in range(5)]
    r['d_logloss_folds'] = [round(float(log_loss(y[fold == f], out[k][fold == f]) - log_loss(y[fold == f], base[fold == f])), 5) for f in range(5)]
    r['d_brier_ci95'] = boot(out[k])
    g1 = gap(r)
    r['rule'] = [bool(sum(x < 0 for x in r['d_brier_folds']) >= 4 and sum(x < 0 for x in r['d_logloss_folds']) >= 4), bool(r['d_brier_ci95'][1] < 0),
                 bool(g1['1'] < g0['1'] and all(g1[z] <= g0[z] + 0.01 for z in g0))]
    r['passes'] = all(r['rule'])
    res[k] = r
# Final coefficients: fitted on all 14,993 out-of-fold predictions (only used if the rule passes).
allp = np.load('ml/browser_oof.npy'); idx = np.arange(len(d))
for k in KINDS:
    m = LogisticRegression(C=1.0, max_iter=1000).fit(design(allp, idx, k), y)
    res[k]['final'] = dict(intercept=round(float(m.intercept_[0]), 4), coef=[round(float(c), 4) for c in m.coef_[0]])
json.dump(res, open('ml/size_calib_result.json' if SEED == 0 else f'ml/size_calib_seed{SEED}.json', 'w'), indent=1); print(json.dumps(res, indent=1))
