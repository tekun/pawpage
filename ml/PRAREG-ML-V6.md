# Pre-registration: held-out test of the PawPage risk model (24 Dec 2026)

Written and hashed before any result of this test was seen. The script `ml/holdout_v6.py` is hashed at the same time (`ml/hasil_v6/HASHES.txt`). Before hashing, the script was run only with labels shuffled at random (`SHUFFLE=1`), to find bugs. The timestamp is local; an outsider cannot verify it.

## What this test can and cannot prove
- **Not a pristine test set.** All 14,993 rows are `train.csv`. Earlier versions of the project scored every row in cross-validation. The features, the 12 keyword flags, the LightGBM settings and the size correction were settled after seeing those scores. The person writing this knows the earlier results (our CV AUC 0.749, age alone 0.643, heuristic 0.608; precision in the top 20% 57%).
- **No unseen labels exist here.** The disk holds only `train.csv`. The competition's own test file has no public labels, and downloads are not allowed. So nothing better is available.
- **What it still proves:** how models whose parameters, calibration and breed frequencies come only from the other rescuers score on rescuers they never met; and a paired comparison with baselines fixed in advance. The simple logistic model had not been run before.
- **What it cannot prove:** that the earlier design choices did not profit from these rows (probably a small bias in our favour), or that the result holds on another site or after 2019.
- **The deployed `model.json` cannot be tested on these rows**: it was trained on all of them. The test covers its recipe, refitted on development rescuers.

## Split
Held out if `int(sha256("pawpage-v6-holdout|" + RescuerID)[:8], 16) / 2^32 < 0.20`. One salt, not chosen among several. All listings of a rescuer stay on one side. Held-out rows are not used for fitting, feature choice, calibration, breed frequencies or thresholds.

## Target
`AdoptionSpeed == 4` (not adopted within 100 days).

## Models (fixed; no tuning)
- **OURS**: recipe of `ml/export_browser.py` (35 features, 300 trees, 15 leaves), no size correction.
- **B1 age**: logistic on log(1+age). Ranking = age alone.
- **B2 age + species + fee**: logistic on log(1+age), cat, log(1+fee).
- **B3 simple logistic**: raw form answers, no keywords: log(1+age) and its square, cat, male, group, mixed breed, vaccinated/dewormed/sterilised (yes, unknown), log(1+photos), log(1+story words), has name, log(1+quantity), log(1+fee), size, fur, health, video. Standardised, C = 1.
- **B4 heuristic**: age/12 minus photo count, turned into a probability by a logistic fit.

## Primary comparison
"Best baseline" = highest 5-fold grouped CV AUC on development rescuers only. If another baseline is better on the held-out set, that one is compared too, and the harder comparison decides.
1. AUC difference.
2. Precision among the top 20% by score (who should be shared first). Ties count as random order.

95% intervals: 2,000 paired bootstrap resamples of held-out rescuers, percentile method.

**"Clearly beats"** = both lower limits are above 0. If only one is, we say which. If neither, we say the model does not clearly beat the baseline. Everything else below is descriptive.

## Also reported, whatever it shows
- Brier, log loss, calibration error (10 equal-count bins), mean predicted against observed, for every model; recall in the top 20%.
- One-listing rescuers separately (the people we build for); their top 20% is taken within that group.
- Ranking inside one rescuer's own pets (rescuers with 10 or more listings): share of correctly ordered pairs.
- With rescuer size known: OURS + size-group correction (fitted on inner out-of-fold development predictions) against B3 + size groups and against size alone, so the correction does not flatter us either.
- The short form: OURS with the ten answers and form defaults, against a logistic model trained on only those ten answers.
- OURS without the 12 keyword flags, because they were chosen on all rows.
- Primary comparison again without held-out listings whose story text also appears in development data.
- Primary comparison again without the largest held-out rescuer. The shuffled-label run showed the split sizes (3,065 held-out listings, 1,105 rescuers) and that one rescuer owns 459 of them. The split was not changed because of this.
- Stability: 20 more hash splits (`pawpage-v6-repeat-01` to `-20`), OURS against B3: AUC and precision differences. These reuse the same rows; they show luck of the split, not new evidence.

## Proposing a simpler model
Chosen on development CV only, before the held-out metrics are computed. From simplest to most complex: B1; B2; L10 (logistic on the ten answers: B3 without fee, size, fur, health, video); B3; T10 (LightGBM, 100 trees, 4 leaves, learning rate 0.1, ten answers, no keywords); T35 (the same small trees on our 35 features); OURS.
Propose the simplest one whose development CV AUC is within 0.010 of OURS **and** whose top-20% precision is within 2 points. Then report its held-out result once. If only OURS qualifies, keep OURS. `model.json` is not changed either way.

## No second try
The held-out set is scored once. A crash may be fixed and logged; the split, models and rules may not change. A worse result is reported as it is.
