# v5 asks 6 questions first. What does skipping "More details" cost? Same model, same folds as export_browser.py; in the
# held-out rows the skipped fields are set to the form defaults. Nothing is chosen from this result.
import os; os.environ.setdefault('OMP_NUM_THREADS', '1')
import json
import numpy as np, pandas as pd, lightgbm as lgb
from sklearn.metrics import roc_auc_score, brier_score_loss
from sklearn.model_selection import StratifiedGroupKFold
src = open('ml/export_browser.py', encoding='utf-8').read()
exec(src[:src.index('p=np.zeros(len(d))')].replace('__file__', "'ml/export_browser.py'"))
P['n_jobs'] = 1
q = d.copy()   # form defaults: mixed breed, medium, short fur, healthy, no fee, no video, "not sure", black, one colour
for c, v in dict(Breed1=307, MaturitySize=2, FurLength=1, Health=1, Fee=0, VideoAmt=0, Vaccinated=3, Dewormed=3, Sterilized=3, Color1=1, Color2=0, Color3=0).items(): q[c] = v
care = ['Vaccinated', 'Dewormed', 'Sterilized']
def keep(cols): z = q.copy(); z[cols] = d[cols]; return feats(z)[X.columns]
V = {'full_form': X, 'quick_form': keep([]), 'plus_care': keep(care), 'plus_care_breed': keep(care + ['Breed1']),
     'plus_care_breed_colour': keep(care + ['Breed1', 'Color1', 'Color2', 'Color3']), 'plus_care_breed_health_size_fur': keep(care + ['Breed1', 'Health', 'MaturitySize', 'FurLength']),
     'all_but_fee_video': keep(care + ['Breed1', 'Color1', 'Color2', 'Color3', 'Health', 'MaturitySize', 'FurLength'])}
out = {k: np.zeros(len(d)) for k in V}
for tr, va in StratifiedGroupKFold(5, shuffle=True, random_state=0).split(X, y, g):
    m = lgb.LGBMClassifier(**P).fit(X.iloc[tr], y.iloc[tr])
    for k in V: out[k][va] = m.predict_proba(V[k].iloc[va])[:, 1]
n = d.groupby('RescuerID').PetID.transform('count').values; one = n == 1
r = {k: {nm: dict(n=int(s.sum()), auc=round(float(roc_auc_score(y[s], p[s])), 3), brier=round(float(brier_score_loss(y[s], p[s])), 4), predicted=round(float(p[s].mean()), 3), observed=round(float(y[s].mean()), 3))
         for nm, s in (('all', np.ones(len(d), bool)), ('one_listing', one))} for k, p in out.items()}
c = d.RescuerID.value_counts(); ones = d[one]
r['data'] = dict(rescuers=len(c), one_listing=int((c == 1).sum()), one_listing_one_animal=int((ones.Quantity == 1).sum()), share_of_listings=round(float(one.mean()), 4), long_one=round(float(y[one].mean()), 4), long_others=round(float(y[~one].mean()), 4))
print('same as saved oof', float(np.abs(out['full_form'] - np.load('ml/browser_oof.npy')).max()))
json.dump(r, open('ml/quickform_v5_result.json', 'w'), indent=1); [print(k, v) for k, v in r.items()]
