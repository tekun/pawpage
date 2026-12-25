# Reference rows for the browser model test (site/test/fixtures.json).
# The 6 rows are SYNTHETIC (values made up here, not rows of the Kaggle train.csv), so the
# public site repo holds no competition data. Features come from the real feats() code in
# export_browser.py (extracted, not re-typed), with breed_freq taken from site/model.json,
# then scored with the same tree walk as export_browser.py.
import json, math, os
import pandas as pd, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
m = json.load(open(os.path.join(ROOT, 'site', 'model.json')))
src = open(os.path.join(ROOT, 'ml', 'export_browser.py'), encoding='utf-8').read()
sys.path.insert(0, os.path.join(ROOT, 'ml'))
from textflags import text_flags
ns = {'pd': pd, 'text_flags': text_flags, 'bf': pd.Series({int(k): v for k, v in m['breed_freq'].items()})}
exec(src[src.index('def feats'):src.index('X=feats(d)')], ns)  # defines feats(d) exactly as trained
feats = ns['feats']

YN = {'yes': 1, 'no': 2, 'unsure': 3}
GENDER = {'male': 1, 'female': 2, 'group': 3}
SYNTH = [  # form objects as the browser builds them
    dict(species='dog', ageMonths=96, breed1=307, gender='male', quantity=1, size=3, fur=1, health=2, fee=0, photoCount=1, videoCount=0,
         vaccinated='yes', dewormed='yes', sterilised='no', description='Old black dog, very calm. Limps a little.', name='Bobo', color1=1, color2=0, color3=0),
    dict(species='cat', ageMonths=3, breed1=265, gender='female', quantity=1, size=2, fur=2, health=1, fee=0, photoCount=5, videoCount=1,
         vaccinated='yes', dewormed='yes', sterilised='no', description=' '.join(['purr'] * 74) + '\n\tKiwi  loves　naps.', name='Kiwi', color1=5, color2=7, color3=0),
    dict(species='dog', ageMonths=2, breed1=307, gender='group', quantity=4, size=2, fur=1, health=1, fee=0, photoCount=8, videoCount=0,
         vaccinated='no', dewormed='unsure', sterilised='no', description='Four puppies found near a factory yard.', name=None, color1=3, color2=5, color3=1),
    dict(species='cat', ageMonths=48, breed1=None, gender='male', quantity=1, size=3, fur=3, health=1, fee=300, photoCount=0, videoCount=0,
         vaccinated='unsure', dewormed='unsure', sterilised='unsure', description='', name='Sultan', color1=6, color2=0, color3=0),
    dict(species='dog', ageMonths=24, breed1=179, gender='female', quantity=1, size=1, fur=2, health=3, fee=50, photoCount=3, videoCount=0,
         vaccinated='no', dewormed='yes', sterilised='yes', description='Small dog recovering from a leg injury. Gentle with children.', name='Mimi', color1=7, color2=2, color3=0),
    # story keyword flags: BM text, mixed case, CJK, accented and dotted-I characters
    dict(species='cat', ageMonths=6, breed1=266, gender='female', quantity=1, size=2, fur=1, health=1, fee=0, photoCount=2, videoCount=0,
         vaccinated='yes', dewormed='yes', sterilised='no', description='Anak KUCING yang sangat MANJA, sudah divaksin. Pandai guna Tandas. URGENT! 很可爱 İstanbul café FREE', name='Comel', color1=2, color2=0, color3=0),
]

def to_csv_row(f):
    return dict(Type=2 if f['species'] == 'cat' else 1, Name=f['name'], Age=f['ageMonths'], Breed1=f['breed1'] or 0, Gender=GENDER[f['gender']],
                Color1=f['color1'], Color2=f['color2'], Color3=f['color3'], MaturitySize=f['size'], FurLength=f['fur'],
                Vaccinated=YN[f['vaccinated']], Dewormed=YN[f['dewormed']], Sterilized=YN[f['sterilised']], Health=f['health'],
                Quantity=f['quantity'], Fee=f['fee'], VideoAmt=f['videoCount'], PhotoAmt=float(f['photoCount']),
                Description=f['description'] or None)  # empty CSV cell -> NaN, like pandas.read_csv

def ev(t, x):
    while isinstance(t, list):
        f, th, dl, l, r = t
        t = l if x[f] <= th else r
    return t

X = feats(pd.DataFrame([to_csv_row(f) for f in SYNTH]))
assert list(X.columns) == m['features']
rows = []
for i, f in enumerate(SYNTH):
    x = [float(v) for v in X.iloc[i].tolist()]
    p = 1 / (1 + math.exp(-sum(ev(t, x) for t in m['trees'])))
    print(f'synthetic {i}: p={p:.6f}')
    rows.append(dict(row=f'synthetic-{i}', form=f, features=x, prob=p))

out = os.path.join(ROOT, 'site', 'test', 'fixtures.json')
json.dump(dict(source='synthetic rows written for this test (no competition data)', features=m['features'], rows=rows), open(out, 'w', encoding='utf-8'), indent=1)
print('wrote', out)
