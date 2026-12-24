"""Re-run the held-out test and the fund-list test in a separate folder.

    python ml/reproduce.py path/to/train.csv work_folder

train.csv is the file of the 2018-19 Kaggle competition "PetFinder.my Adoption Prediction" (not included here).
Needs numpy, pandas, scikit-learn, lightgbm. The two test scripts are unchanged copies of the ones we ran; this file only
builds the folder layout they expect and, outside Windows, replaces the Windows call they use to read free memory.
"""
import os, shutil, subprocess, sys
if len(sys.argv) != 3: sys.exit(__doc__)
here = os.path.dirname(os.path.abspath(__file__)); csv, work = map(os.path.abspath, sys.argv[1:])
for f in ('data', 'site', 'site-v6', 'ml/hasil_v6', 'ml/hasil_v5d'): os.makedirs(os.path.join(work, f), exist_ok=True)
shutil.copy(csv, os.path.join(work, 'data', 'train.csv'))
shutil.copy(os.path.join(here, '..', 'model.json'), os.path.join(work, 'site-v6', 'model.json'))
for f in ('holdout_v6.py', 'fund_order_v5d.py', 'export_browser.py', 'textflags.py', 'browser_oof.npy'): shutil.copy(os.path.join(here, f), os.path.join(work, 'ml', f))
shim = '' if os.name == 'nt' else '''import ctypes, types
def _mem(p): p._obj.av = 8 * 2**30
ctypes.windll = types.SimpleNamespace(kernel32=types.SimpleNamespace(GlobalMemoryStatusEx=_mem))
'''
for f in ('holdout_v6.py', 'fund_order_v5d.py'):
    p = os.path.join(work, 'ml', f)
    code = shim + f'import runpy, sys; sys.argv = [{p!r}]; sys.path.insert(0, {os.path.dirname(p)!r}); runpy.run_path({p!r}, run_name="__main__")'
    print('==', f, flush=True); subprocess.run([sys.executable, '-c', code], check=True, cwd=work)
print('Done. Compare', os.path.join(work, 'ml', 'hasil_v6', 'TABLES.md'), 'with ml/hasil_v6/TABLES.md')
