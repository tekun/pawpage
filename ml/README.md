# Model tests

To run both tests again, download `train.csv` from the Kaggle competition [PetFinder.my Adoption Prediction](https://www.kaggle.com/competitions/petfinder-adoption-prediction/data) (Kaggle account needed). It can be in any folder. Then, from the top folder of this repository:

```
pip install numpy==2.5.2 pandas==3.0.5 scikit-learn==1.9.1 lightgbm==4.7.0
python ml/reproduce.py path/to/train.csv work_folder
```

`work_folder` is created and gets a copy of `train.csv` and the results. It took a few minutes with Python 3.13 on Windows. On Windows the script stops if less than 350 MB of memory is free.

- `reproduce.py`: runs both tests below.
- `holdout_v6.py`: test on held-out rescuers. The rules were written first: `PRAREG-ML-V6.md`. Our results: `hasil_v6/`.
- `fund_order_v5d.py`: order of the list for sponsor funds, plain against size-corrected estimate. Rule: `hasil_v5d/RULE.md`. Our results: `hasil_v5d/`.
- `export_browser.py` (features and trees of `model.json`), `textflags.py` (keyword features), `browser_oof.npy` (its out-of-fold scores, one per row of `train.csv`), `size_calib.py`, `make_fixtures.py`, `quickform_v5.py`: the scripts named in the main README. They expect our working folder and are here to be read.

Words in these files: `hasil` = results (Indonesian); `PRAREG` = rules written before the test; `OURS` = the recipe of the shipped model; B1 to B4 = simple models to compare with; L10 and T10 = models using only the form's ten answers; T35 = smaller trees on all 35 features; `site/` = the top folder of this repository; "the judge" = our own AI-assisted review of the entry, not a judge of this competition. Result files of `size_calib.py` and `quickform_v5.py` are not included.

Rescuers in the held-out test had been used in our earlier cross-validation, so it is not a clean first look.

Checked 25 December 2026 on Windows with numpy 2.5.2, pandas 3.0.5, scikit-learn 1.9.1, lightgbm 4.7.0: `reproduce.py` in an empty folder gives the same `TABLES.md` and `fund_order.json`. Other versions may differ in the last digits. Not run on Linux or Mac yet.
