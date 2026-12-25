# PawPage

A help page and picture card for people caring for one rescued cat or dog, to send on WhatsApp. Built for the Kaggle "PetFinder.my - AI Fur Good" hackathon.

- A small model, trained on the public PetFinder.my starter data, estimates which pets are likely to wait more than 100 days for adoption.
- A separate demo shows how sponsoring could work: a page with small, concrete goals (a week of food, a vaccine, sterilisation), a live progress bar and a shareable "I sponsored" card.
- Donor loop: a WhatsApp share text prefilled in English or Bahasa Malaysia, a sponsor wall (first name + initial only), and templated milestone updates ("vaccination done") the rescuer posts once a goal is funded, with a 1080×1920 update card.
- The model runs in the visitor's browser. There is no inference server.
- Payments are simulated (sandbox only). No data is taken from the live PetFinder.my site.

Status: working prototype (December 2026). Static site live at https://tekun.github.io/pawpage/ (GitHub Pages); the Cloudflare Worker API is written and tested only in Node, with a fake KV store; it has never been deployed.

## Run locally

No build step. Serve the folder with any static server, for example `python -m http.server 8080`, then open http://localhost:8080. (Opening the files directly with `file://` does not work, because ES modules and `fetch('model.json')` need HTTP.)

- `index.html`: public list (five synthetic demo pets plus pages made in this browser), newest first, then by name. No score, no risk label. Pages made here have a delete button.
- `create.html`: six questions, what the pet needs, then the page, the WhatsApp link, the picture card and a text for adoption sites. The estimate is optional and shows no percentage until four more questions are answered (`ml/quickform_v5.py`).
- `fund.html`: list for sponsor funds, the only list sorted by the estimate (corrected for rescuer size when given; tested in `ml/fund_order_v5d.py`).
- `shared.html#…`: a page opened from a share link. The data is in the URL fragment; always labelled not verified, no payment. "Ask the sender" opens WhatsApp with a question ready; the link holds no phone number, so the reader picks the chat.
- `about.html`: how the estimate works (CV AUC, base rate), limits, privacy and what is simulated.
- `pet.html?id=…`: sponsor page, simulated checkout, a 1080×1920 "I sponsored" card, and the simulated rescuer-verification flow.

Tests: `npm install` (jsdom, used by the tests that open a page; without it they are skipped) then `node --test` (Node 20+). `test/fixtures.json` holds 6 synthetic rows (no competition data) with features and probabilities computed in Python by `ml/make_fixtures.py` using the same `feats()` code as training; the tests check the JS model returns the same values.

## Layout

| Path | What |
|---|---|
| `model.json` | LightGBM trees (from `ml/export_browser.py`) |
| `js/i18n.js` | EN/BM text dictionary (BM is a draft, native review needed) |
| `js/breeds.js` | breed choices from `breed_freq` (shown as numbers; the names are not included) |
| `js/model.js` | features (same as `feats()` in Python, incl. the EN/BM story keyword flags listed in `model.json`) and tree scoring |
| `js/sharelink.js`, `js/shared.js` | share links without a server: write, strict read, text scrubbing; the page that shows them (textContent only, strict CSP) |
| `js/sharebox.js`, `js/listing.js` | the "send it" box (link, picture card); text for adoption sites and the question to the sender |
| `js/order.js`, `js/fund.js` | public order (never uses the score); list for sponsor funds |
| `js/deletebox.js` | delete a page from this browser: confirmation and removal (links already sent keep working) |
| `js/sizecalib.js` | optional correction by rescuer size (tested in `ml/size_calib.py`; `model.json` unchanged) |
| `js/config.js` | illustrative goal prices (SPCA Selangor published fees; shelters replace them with their own vet invoice), 1:1 match, limits, `API_BASE` |
| `js/store.js` | persistence: localStorage (default demo) or the Worker API |
| `js/validate.js`, `js/campaign.js`, `js/ahash.js` | shared by browser and Worker: validation, gift maths, photo aHash |
| `js/donorloop.js` | shared: sponsor wall names, milestone update templates and checks, WhatsApp text and `wa.me` link |
| `worker/` | Cloudflare Worker + KV API and a `wrangler.toml` template (not deployed) |
| `cost.md` | hosting cost per 1,000 users |

## Worker (optional, not deployed)

```
cd worker
npx wrangler kv namespace create PETS   # put the id into wrangler.toml
npx wrangler deploy
```
Then set `API_BASE` in `js/config.js` to the Worker URL. Endpoints: `POST /api/pets`, `GET /api/pets`, `GET /api/pets/:id`, `POST /api/pets/:id/sponsor`, `POST /api/pets/:id/verify`, `POST /api/pets/:id/update` (page creator only). Each action uses one KV write. Free KV allows 1,000 writes per day.

## How the model was tested, and what failed

- Test: 3,065 listings from 1,105 rescuers, kept out while the model was fitted. AUC (0.5 = guessing, 1 = perfect) was 0.756 (95% interval 0.705 to 0.795). A simple logistic regression got 0.735, age alone 0.672.
- **Failed:** by the rule we wrote before the test, the model does not clearly beat the simple logistic regression. Its AUC was higher (+0.021, interval +0.005 to +0.035), but among the 20% of listings ranked highest, the share that really waited was not clearly higher (+1.1 points, interval -3.1 to +6.3).
- Not a clean first look: these rescuers had been used in our earlier cross-validation. The test covers the training recipe; the shipped `model.json` was then trained on all rows.
- The order of the fund list helps rescuers with one listing (63% instead of 42% of their long waits reached) and hurts those with more than 20 (23% instead of 46%). Overall there is no clear gain (42% against 41%).

Rules, scripts and full results: [`ml/README.md`](ml/README.md).

## Honesty notes

- Long-stay risk is an estimate from historical public listings (before 2019), not a judgement of any animal. Changes are shown whether they lower or raise the estimate; vaccination, deworming and sterilisation are never tips. Correlation, not causation.
- Demo pets are synthetic. Payments, matching and rescuer verification are simulated and labelled as such.

## Licence

Code: MIT (`LICENSE`). The competition data is not included and has its own rules on Kaggle. `model.json` and `ml/browser_oof.npy` were computed from that data.
