// Optional correction for the size of the rescuer. Numbers from ml/size_calib.py (variant "bucket").
// Why: averaged over listings the model is well calibrated, but it says 33% for rescuers with ONE listing when 44% waited,
// and 21% for rescuers with more than 100 when 12% waited. Fitted on out-of-fold predictions and tested on rescuers it
// had not seen. model.json is unchanged; without an answer the plain model estimate is used.
// The list for sponsor funds uses it too (ml/fund_order_v5d.py).
export const SIZES = ['1', '2-5', '6-20', '21-100', '101+'];
const A = 0.4303, B = 0.8616;
const OFFSET = { 1: 0, '2-5': -0.5025, '6-20': -0.892, '21-100': -0.8224, '101+': -1.3928 };
export const isSize = (s) => SIZES.includes(s);
export function sizeCorrected(p, size) {
  if (!isSize(size)) return p;
  return 1 / (1 + Math.exp(-(A + B * Math.log(p / (1 - p)) + OFFSET[size])));
}
