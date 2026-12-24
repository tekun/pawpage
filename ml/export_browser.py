# Model ringan untuk peramban: fitur yang bisa diisi shelter di formulir; LightGBM -> JSON pohon (dievaluasi JS sendiri, tanpa server).
import pandas as pd, numpy as np, lightgbm as lgb, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textflags import text_flags, TEXT_FLAGS  # story keyword flags (EN+BM), JS-computable
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.metrics import roc_auc_score
d=pd.read_csv('data/train.csv')
bf=d.Breed1.value_counts(normalize=True)
def feats(d):
    o=pd.DataFrame(index=d.index)
    o['is_cat']=(d.Type==2).astype(int); o['age_m']=d.Age; o['mixed']=(d.Breed1==307).astype(int)
    o['breed_freq']=d.Breed1.map(bf).fillna(0); o['male']=(d.Gender==1).astype(int); o['group']=(d.Gender==3).astype(int)
    for c in ['MaturitySize','FurLength','Health','Quantity','Fee','PhotoAmt','VideoAmt']: o[c]=d[c]
    for c in ['Vaccinated','Dewormed','Sterilized']: o[c+'_yes']=(d[c]==1).astype(int); o[c+'_unknown']=(d[c]==3).astype(int)
    o['desc_words']=d.Description.fillna('').str.split().str.len(); o['has_name']=d.Name.notna().astype(int)
    o['color1']=d.Color1; o['n_colors']=(d[['Color1','Color2','Color3']]>0).sum(1)
    o=pd.concat([o,text_flags(d.Description)],axis=1)  # added 16 Dec: +0.003 CV AUC, ml/text_result.json
    return o
X=feats(d); y=(d.AdoptionSpeed==4).astype(int); g=d.RescuerID
P=dict(n_estimators=300,learning_rate=0.05,num_leaves=15,min_child_samples=60,subsample=0.8,subsample_freq=1,colsample_bytree=0.8,verbose=-1,n_jobs=2)
p=np.zeros(len(d))
for tr,va in StratifiedGroupKFold(5,shuffle=True,random_state=0).split(X,y,g):
    p[va]=lgb.LGBMClassifier(**P).fit(X.iloc[tr],y.iloc[tr]).predict_proba(X.iloc[va])[:,1]
auc=roc_auc_score(y,p); print('browser-model CV AUC',round(auc,4))
np.save('ml/browser_oof.npy',p)  # out-of-fold predictions for calib.py (same model, same folds)
m=lgb.LGBMClassifier(**P).fit(X,y); dm=m.booster_.dump_model()
def slim(n):
    if 'leaf_value' in n: return n['leaf_value']
    return [n['split_feature'],n['threshold'],n['default_left'],slim(n['left_child']),slim(n['right_child'])]
out=dict(features=list(X.columns),trees=[slim(t['tree_structure']) for t in dm['tree_info']],breed_freq={int(k):round(v,5) for k,v in bf.items()},text_flags=TEXT_FLAGS,cv_auc=round(auc,4),base_rate=round(float(y.mean()),4),
 note='LightGBM binary, P(not adopted within 100 days). Trained on PetFinder.my Adoption Prediction starter data; CV grouped by RescuerID.')
json.dump(out,open('site/model.json','w',encoding='utf-8'),separators=(',',':'),ensure_ascii=False)
# cek konsistensi evaluator JS-setara di Python
def ev(t,x):
    while isinstance(t,list):
        f,th,dl,l,r=t; v=x[f]; t=l if (v<=th) else r
    return t
xs=X.values[:200]; raw=np.array([sum(ev(t,x) for t in out['trees']) for x in xs]); pp=1/(1+np.exp(-raw))
print('max diff vs lgb',float(np.abs(pp-m.predict_proba(X.iloc[:200])[:,1]).max()))
import os; print('model.json KB',round(os.path.getsize('site/model.json')/1024,1))
