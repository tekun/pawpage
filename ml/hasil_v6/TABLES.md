# Held-out rescuer test: tables written by ml/holdout_v6.py

```
{
 "split": {
  "dev": 11928,
  "dev_rescuers": 4490,
  "heldout": 3065,
  "heldout_rescuers": 1105,
  "heldout_largest_rescuer": 459,
  "heldout_one_listing": 745
 },
 "locked_before_heldout": {
  "best_baseline": "B3 simple logistic",
  "simplest_model": "B3 simple logistic"
 },
 "best_baseline_on_heldout": "B3 simple logistic",
 "verdict": {
  "B3 simple logistic": {
   "auc_lower_above_0": true,
   "prec20_lower_above_0": false
  }
 },
 "clearly_beats": false,
 "within_rescuer": {
  "rescuers": 22,
  "models": {
   "OURS": [
    0.7121,
    0.6493,
    0.7486
   ],
   "B1 age": [
    0.7628,
    0.6329,
    0.8152
   ],
   "B2 age+species+fee": [
    0.7631,
    0.6354,
    0.8163
   ],
   "B3 simple logistic": [
    0.6554,
    0.5942,
    0.6846
   ],
   "B4 heuristic": [
    0.686,
    0.5409,
    0.7277
   ]
  },
  "diff": {
   "OURS minus B1 age": [
    -0.0507,
    -0.1162,
    0.0672
   ],
   "OURS minus B2 age+species+fee": [
    -0.051,
    -0.1179,
    0.0675
   ],
   "OURS minus B3 simple logistic": [
    0.0567,
    0.0334,
    0.0859
   ],
   "OURS minus B4 heuristic": [
    0.026,
    -0.0182,
    0.1716
   ]
  }
 },
 "reliability_ours": [
  [
   0.0464,
   0.0521,
   307
  ],
  [
   0.0846,
   0.0784,
   306
  ],
  [
   0.1189,
   0.0977,
   307
  ],
  [
   0.1558,
   0.1536,
   306
  ],
  [
   0.198,
   0.2248,
   307
  ],
  [
   0.2539,
   0.2712,
   306
  ],
  [
   0.3298,
   0.3062,
   307
  ],
  [
   0.4213,
   0.3399,
   306
  ],
  [
   0.5306,
   0.5179,
   307
  ],
  [
   0.6972,
   0.6111,
   306
  ]
 ]
}
{"auc_diff_min_median_max": [-0.0033, 0.0118, 0.0227], "prec20_diff_min_median_max": [-0.014, 0.0202, 0.0555], "splits_auc_better": 18, "splits_prec20_better": 16}
```

### Development CV
|Model|AUC|Top-20% precision|Brier|
|---|---|---|---|
|B1 age|0.636|39.2%|0.1967|
|B2 age+species+fee|0.639|39.7%|0.1969|
|B3 simple logistic|0.737|56.5%|0.1738|
|B4 heuristic|0.607|40.3%|0.1989|
|L10 logistic, ten answers|0.731|55.6%|0.1754|
|T10 small trees, ten answers|0.736|56.7%|0.1737|
|T35 small trees, 35 features|0.742|57.0%|0.1725|
|OURS|0.744|57.3%|0.1720|

### Primary: held-out rescuers (n = 3065, 1105 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|B1 age|0.672 (0.614 to 0.718)|41.9% (35.5% to 49.2%)|31.6%|0.1859|0.079|27.9% / 26.5%|
|B2 age+species+fee|0.671 (0.626 to 0.708)|41.7% (34.8% to 49.0%)|31.4%|0.1866|0.077|28.0% / 26.5%|
|B3 simple logistic|0.735 (0.689 to 0.773)|55.3% (44.7% to 63.7%)|41.7%|0.1681|0.033|28.1% / 26.5%|
|B4 heuristic|0.610 (0.566 to 0.650)|43.8% (33.6% to 52.7%)|33.1%|0.1915|0.067|28.7% / 26.5%|
|L10 logistic, ten answers|0.737 (0.699 to 0.770)|55.3% (45.5% to 62.9%)|41.7%|0.1678|0.033|27.7% / 26.5%|
|T10 small trees, ten answers|0.746 (0.714 to 0.774)|56.4% (46.6% to 67.0%)|42.6%|0.1644|0.026|28.3% / 26.5%|
|T35 small trees, 35 features|0.758 (0.711 to 0.794)|58.1% (47.9% to 67.1%)|43.8%|0.1624|0.030|28.3% / 26.5%|
|OURS|0.756 (0.705 to 0.795)|56.4% (46.1% to 67.4%)|42.6%|0.1631|0.028|28.4% / 26.5%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS minus B1 age|+0.084 (+0.041 to +0.124)|+14.5 (+6.6 to +23.0)|-0.0227 (-0.0344 to -0.0110)|
|OURS minus B2 age+species+fee|+0.085 (+0.039 to +0.120)|+14.8 (+7.4 to +23.4)|-0.0234 (-0.0340 to -0.0115)|
|OURS minus B3 simple logistic|+0.021 (+0.005 to +0.035)|+1.1 (-3.1 to +6.3)|-0.0050 (-0.0104 to +0.0009)|
|OURS minus B4 heuristic|+0.147 (+0.113 to +0.174)|+12.6 (+6.2 to +19.3)|-0.0284 (-0.0382 to -0.0179)|
|OURS minus L10 logistic, ten answers|+0.019 (-0.005 to +0.036)|+1.1 (-3.9 to +7.3)|-0.0047 (-0.0108 to +0.0035)|
|OURS minus T10 small trees, ten answers|+0.011 (-0.021 to +0.034)|+0.0 (-5.4 to +3.5)|-0.0012 (-0.0077 to +0.0083)|
|OURS minus T35 small trees, 35 features|-0.001 (-0.013 to +0.008)|-1.6 (-5.3 to +2.6)|+0.0008 (-0.0030 to +0.0060)|

### One-listing rescuers (n = 745, 745 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|B1 age|0.539 (0.499 to 0.581)|40.5% (32.7% to 48.1%)|18.9%|0.2667|0.159|30.3% / 43.0%|
|B2 age+species+fee|0.541 (0.499 to 0.581)|38.8% (31.5% to 47.6%)|18.1%|0.2675|0.158|30.2% / 43.0%|
|B3 simple logistic|0.683 (0.643 to 0.718)|66.4% (59.1% to 74.5%)|30.9%|0.2331|0.111|31.8% / 43.0%|
|B4 heuristic|0.574 (0.533 to 0.613)|50.9% (43.0% to 58.9%)|23.7%|0.2590|0.131|29.9% / 43.0%|
|L10 logistic, ten answers|0.669 (0.630 to 0.706)|65.1% (57.0% to 73.2%)|30.3%|0.2372|0.114|31.6% / 43.0%|
|T10 small trees, ten answers|0.683 (0.645 to 0.718)|67.8% (60.4% to 75.8%)|31.6%|0.2317|0.111|31.9% / 43.0%|
|T35 small trees, 35 features|0.693 (0.656 to 0.729)|69.1% (62.4% to 76.5%)|32.2%|0.2287|0.108|32.1% / 43.0%|
|OURS|0.712 (0.675 to 0.748)|73.8% (65.1% to 79.9%)|34.4%|0.2231|0.103|32.7% / 43.0%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS minus B1 age|+0.172 (+0.126 to +0.221)|+33.3 (+22.5 to +41.3)|-0.0436 (-0.0567 to -0.0303)|
|OURS minus B2 age+species+fee|+0.171 (+0.126 to +0.219)|+35.0 (+23.5 to +42.3)|-0.0444 (-0.0577 to -0.0312)|
|OURS minus B3 simple logistic|+0.029 (+0.005 to +0.054)|+7.4 (-0.7 to +12.1)|-0.0100 (-0.0186 to -0.0019)|
|OURS minus B4 heuristic|+0.137 (+0.090 to +0.185)|+22.9 (+12.8 to +30.1)|-0.0359 (-0.0490 to -0.0232)|
|OURS minus L10 logistic, ten answers|+0.042 (+0.016 to +0.070)|+8.7 (+0.0 to +14.1)|-0.0141 (-0.0232 to -0.0053)|
|OURS minus T10 small trees, ten answers|+0.029 (+0.012 to +0.047)|+6.0 (-1.3 to +10.1)|-0.0085 (-0.0148 to -0.0025)|
|OURS minus T35 small trees, 35 features|+0.019 (+0.003 to +0.034)|+4.7 (-2.7 to +8.1)|-0.0055 (-0.0108 to -0.0003)|

### Rescuer size known (n = 3065, 1105 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|OURS + size|0.784 (0.723 to 0.834)|58.1% (51.5% to 65.4%)|43.8%|0.1548|0.025|28.0% / 26.5%|
|B3 + size|0.769 (0.706 to 0.820)|57.4% (49.5% to 62.4%)|43.3%|0.1602|0.018|27.8% / 26.5%|
|size alone|0.663 (0.532 to 0.770)|43.0% (39.3% to 46.4%)|32.4%|0.1824|0.034|27.8% / 26.5%|
|OURS|0.756 (0.705 to 0.795)|56.4% (46.1% to 67.4%)|42.6%|0.1631|0.028|28.4% / 26.5%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS + size minus B3 + size|+0.015 (+0.003 to +0.028)|+0.7 (-1.6 to +5.9)|-0.0054 (-0.0100 to -0.0015)|
|OURS + size minus size alone|+0.122 (+0.052 to +0.214)|+15.1 (+9.3 to +22.0)|-0.0276 (-0.0413 to -0.0172)|
|OURS + size minus OURS|+0.028 (+0.000 to +0.051)|+1.6 (-4.0 to +7.1)|-0.0083 (-0.0149 to -0.0007)|

### Rescuer size known, one-listing rescuers (n = 745, 745 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|OURS + size|0.712 (0.675 to 0.748)|73.8% (65.1% to 79.9%)|34.4%|0.2123|0.055|43.0% / 43.0%|
|B3 + size|0.683 (0.644 to 0.718)|67.1% (59.7% to 74.5%)|31.2%|0.2215|0.065|42.7% / 43.0%|
|size alone|0.500 (0.500 to 0.500)|43.0% (39.5% to 46.3%)|20.0%|0.2451|0.034|43.8% / 43.0%|
|OURS|0.712 (0.675 to 0.748)|73.8% (65.1% to 79.9%)|34.4%|0.2231|0.103|32.7% / 43.0%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS + size minus B3 + size|+0.029 (+0.004 to +0.055)|+6.7 (-1.3 to +12.1)|-0.0092 (-0.0173 to -0.0015)|
|OURS + size minus size alone|+0.212 (+0.175 to +0.248)|+30.9 (+22.6 to +36.2)|-0.0328 (-0.0442 to -0.0215)|
|OURS + size minus OURS|+0.000 (+0.000 to +0.000)|+0.0 (+0.0 to +0.0)|-0.0108 (-0.0175 to -0.0037)|

### Ten answers only (n = 3065, 1105 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|OURS, ten answers|0.761 (0.719 to 0.795)|56.6% (47.2% to 66.2%)|42.7%|0.1631|0.042|30.5% / 26.5%|
|L10 logistic, ten answers|0.737 (0.699 to 0.770)|55.3% (45.5% to 62.9%)|41.7%|0.1678|0.033|27.7% / 26.5%|
|T10 small trees, ten answers|0.746 (0.714 to 0.774)|56.4% (46.6% to 67.0%)|42.6%|0.1644|0.026|28.3% / 26.5%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS, ten answers minus L10 logistic, ten answers|+0.023 (+0.009 to +0.036)|+1.3 (-1.7 to +6.3)|-0.0047 (-0.0107 to +0.0000)|
|OURS, ten answers minus T10 small trees, ten answers|+0.015 (-0.005 to +0.035)|+0.2 (-3.3 to +2.4)|-0.0013 (-0.0054 to +0.0034)|

### Ten answers only, one-listing rescuers (n = 745, 745 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|OURS, ten answers|0.691 (0.654 to 0.728)|67.1% (58.4% to 74.5%)|31.2%|0.2248|0.083|35.8% / 43.0%|
|L10 logistic, ten answers|0.669 (0.630 to 0.706)|65.1% (57.0% to 73.2%)|30.3%|0.2372|0.114|31.6% / 43.0%|
|T10 small trees, ten answers|0.683 (0.645 to 0.718)|67.8% (60.4% to 75.8%)|31.6%|0.2317|0.111|31.9% / 43.0%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS, ten answers minus L10 logistic, ten answers|+0.022 (-0.001 to +0.045)|+2.0 (-5.4 to +8.7)|-0.0124 (-0.0207 to -0.0045)|
|OURS, ten answers minus T10 small trees, ten answers|+0.008 (-0.006 to +0.023)|-0.7 (-6.7 to +4.0)|-0.0069 (-0.0129 to -0.0011)|

### Keyword flags (n = 3065, 1105 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|OURS|0.756 (0.705 to 0.795)|56.4% (46.1% to 67.4%)|42.6%|0.1631|0.028|28.4% / 26.5%|
|OURS without keywords|0.740 (0.697 to 0.774)|54.3% (43.8% to 64.3%)|41.0%|0.1673|0.029|28.6% / 26.5%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS minus OURS without keywords|+0.016 (+0.002 to +0.029)|+2.1 (-0.3 to +4.3)|-0.0042 (-0.0075 to -0.0005)|

### Without stories that also appear in development data (n = 3015, 1087 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|OURS|0.756 (0.706 to 0.798)|56.1% (46.5% to 67.2%)|41.8%|0.1643|0.027|28.5% / 26.8%|
|B1 age|0.671 (0.613 to 0.717)|42.2% (35.9% to 49.1%)|31.4%|0.1873|0.080|27.9% / 26.8%|
|B2 age+species+fee|0.670 (0.624 to 0.704)|42.1% (35.4% to 49.3%)|31.3%|0.1879|0.079|28.1% / 26.8%|
|B3 simple logistic|0.735 (0.689 to 0.774)|55.7% (45.3% to 64.4%)|41.5%|0.1693|0.035|28.2% / 26.8%|
|B4 heuristic|0.607 (0.561 to 0.647)|44.1% (33.8% to 52.6%)|32.9%|0.1929|0.067|28.7% / 26.8%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS minus B1 age|+0.085 (+0.043 to +0.126)|+13.9 (+6.9 to +23.4)|-0.0229 (-0.0348 to -0.0121)|
|OURS minus B2 age+species+fee|+0.086 (+0.039 to +0.123)|+14.0 (+7.7 to +23.6)|-0.0236 (-0.0348 to -0.0126)|
|OURS minus B3 simple logistic|+0.021 (+0.005 to +0.035)|+0.3 (-3.3 to +6.3)|-0.0050 (-0.0103 to +0.0007)|
|OURS minus B4 heuristic|+0.149 (+0.115 to +0.176)|+12.0 (+6.6 to +19.4)|-0.0286 (-0.0392 to -0.0186)|

### Without the largest held-out rescuer (n = 2606, 1104 rescuers)
|Model|AUC (95%)|Top-20% precision (95%)|Top-20% recall|Brier|Calibration error|Predicted / observed|
|---|---|---|---|---|---|---|
|OURS|0.733 (0.697 to 0.765)|60.3% (51.6% to 68.8%)|39.0%|0.1826|0.032|30.5% / 30.9%|
|B1 age|0.644 (0.608 to 0.680)|43.0% (36.2% to 49.7%)|27.8%|0.2070|0.071|28.6% / 30.9%|
|B2 age+species+fee|0.655 (0.620 to 0.692)|42.6% (36.0% to 49.7%)|27.6%|0.2067|0.094|28.5% / 30.9%|
|B3 simple logistic|0.715 (0.680 to 0.747)|58.2% (51.7% to 64.9%)|37.6%|0.1875|0.028|29.7% / 30.9%|
|B4 heuristic|0.596 (0.561 to 0.635)|47.8% (40.7% to 53.5%)|30.9%|0.2104|0.058|28.8% / 30.9%|

|Difference|AUC|Top-20% precision, points|Brier|
|---|---|---|---|
|OURS minus B1 age|+0.089 (+0.042 to +0.131)|+17.2 (+10.1 to +24.6)|-0.0244 (-0.0364 to -0.0113)|
|OURS minus B2 age+species+fee|+0.078 (+0.033 to +0.118)|+17.7 (+10.4 to +25.1)|-0.0242 (-0.0359 to -0.0114)|
|OURS minus B3 simple logistic|+0.018 (+0.002 to +0.034)|+2.1 (-3.5 to +7.0)|-0.0049 (-0.0107 to +0.0017)|
|OURS minus B4 heuristic|+0.137 (+0.106 to +0.165)|+12.5 (+6.1 to +19.4)|-0.0278 (-0.0390 to -0.0163)|
