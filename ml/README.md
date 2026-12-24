# Model tests

- `reproduce.py`: runs both tests below in a separate folder from the competition's `train.csv` (not included).
- `holdout_v6.py`: test on held-out rescuers. The rules were written first: `PRAREG-ML-V6.md`. Our results: `hasil_v6/`.
- `fund_order_v5d.py`: order of the list for sponsor funds, plain against size-corrected estimate. Rule: `hasil_v5d/RULE.md`. Our results: `hasil_v5d/`.
- `export_browser.py` (features and trees of `model.json`), `textflags.py` (keyword features), `browser_oof.npy` (its out-of-fold scores, one per row of `train.csv`), `size_calib.py`, `make_fixtures.py`, `quickform_v5.py`: the scripts named in the main README. They expect our working folder and are here to be read.

Rescuers in the held-out test had been used in our earlier cross-validation, so it is not a clean first look.

Checked 25 December 2026 on Windows with numpy 2.5.2, pandas 3.0.5, scikit-learn 1.9.1, lightgbm 4.7.0: `reproduce.py` in an empty folder gives the same `TABLES.md` and `fund_order.json`. Other versions may differ in the last digits. Not run on Linux or Mac yet.
