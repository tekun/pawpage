# Rule for the order of the list for sponsor funds (25 Dec 2026, written before running `ml/fund_order_v5d.py`)

**Question.** Should the list sort by the estimate corrected for rescuer size (as in `site/js/sizecalib.js`) instead of the plain estimate?

**Already known when this was written.** The judge's figures (one-listing share of the top 20%: 35% to 57%; share of their long stays reached: 42% to 63%), and from `size_calib_result.json` (nested): overall share of long stays reached 40.9% to 42.3%. So this is a check of a result we expect, not a blind test. `holdout.json` holds related numbers; they were not read first.

**Order compared.** Same pets, one top 20% over all of them. A = plain estimate. B = logistic correction on the logit of the estimate plus five size groups. No tuning; ties count as random order.

**Test 1 (decides).** Split of `PRAREG-ML-V6.md`. Model, breed frequencies and correction use the development rescuers only (correction fitted on their out-of-fold estimates). Scored on the 1,105 held-out rescuers. These rows were used in earlier work, so it is not a pristine test.
**Test 2 (decides).** Stored `browser_oof.npy`, all 14,993 listings. The correction is fitted on four fifths of the rescuers and applied to the fifth (5 groups by rescuer, seed 0).

**Measure.** Share of long stays that fall in the top 20%. Difference B minus A, 95% interval from 2,000 paired resamples of rescuers.

**Use B only if, in both tests:**
1. overall: the interval is not entirely below 0, and the point difference is not below -1.0 point;
2. one-listing rescuers: the lower limit of the difference is above 0.
Otherwise keep A.

**Always reported:** both orders for all rescuers, one-listing rescuers, large rescuers (more than 20 listings) and rescuers with more than 100; share of the top 20% that is one-listing; share of the picked that waited.
**Descriptive, does not decide:** the judge's own calculation (app coefficients, fitted on the same rows); the ten-answer form; size missing for a random half of rescuers; and all large rescuers leaving the question open (missing size = plain estimate).
**Known in advance:** B moves places from large to one-listing rescuers almost by construction. Size here is counted in the data; in the app it is what the rescuer says.
