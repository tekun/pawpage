# PawPage hosting cost per 1,000 users

Short answer: **RM0 / $0 per 1,000 users**. The site is static and runs on **GitHub Pages** (free). The model runs in the visitor's browser and a shared page travels inside its own link, so there is no server to pay for.

An optional server (Cloudflare Worker + KV) is written but **not deployed**. Its free limits are listed further down; there the first limit would be KV writes (1,000 per day).

GitHub limits were checked on 24 Dec 2026, Cloudflare prices and limits on 16 Dec 2026. **Verify again before quoting them**; free limits change.

## What runs today: GitHub Pages

| GitHub Pages limit | Per 1,000 users | Headroom |
|---|---|---|
| 100 GB per month of traffic (soft limit) | at most about 0.4 GB, if each of 3,000 page views were a first visit to the form | about 250,000 users a month even then |
| 1 GB per published site | the site is under 1 MB | large |
| 10 builds per hour (soft limit) | none; only a new release needs a build | large |
| Rate limits may apply (HTTP 429), no number given | not tested | unknown |

GitHub does not allow Pages to be used to run an online business, or for sensitive transactions such as card numbers. That fits this demo, where payments are simulated. Real payments would need another host; the files can move to any static host unchanged.

## Assumptions (per 1,000 monthly users)

| Item | Assumption | Note |
|---|---|---|
| Page views | 3 per user = 3,000 | landing + pet page + one more |
| Static transfer | first visit, gzip: 41 KB for the front page, 61 KB for a sponsor page, 41 KB for a shared link, 127 KB for the form (the only common page that loads the 60 KB model); then kept by the browser for 10 minutes | measured on 25 Dec 2026 from this repo: each page's own files, compressed one by one, 1 KB = 1,000 bytes |
| Shelters creating a page | 5% = 50 | 1 KV write each |
| Simulated gifts | 20% of users = 200 | 1 KV write each (gift aggregated into the pet record) |
| Milestone updates (templated, by the page creator) | at most 2 per funded goal; not counted in the ~250 below, it adds at most a few dozen | 1 KV write each |
| Pet page reads from API | 2,000 | 1 KV read each |
| List requests | 1,000 | served from a 60 s in-memory cache; at most 1 KV list per isolate per minute |
| Stored data | up to ~370 KB per page with 3 photos (each photo capped at 120 KB) | text-only pages are ~3 KB |

## If the optional server were used: Cloudflare free tier

| Resource | Free limit (to verify) | Per 1,000 users | Headroom |
|---|---|---|---|
| Static assets (Pages / Workers static assets) | requests free and unlimited; 25 MiB per file, 20,000 files | 3,000 page views, 41–127 KB first load | not a constraint |
| Worker requests | 100,000 / day | ~3,000 / month | large |
| Worker CPU | 10 ms per request | validation + one JSON parse; aHash is computed in the browser | should fit; measure with `wrangler tail` |
| KV reads | 100,000 / day | ~2,000 / month | large |
| KV writes | **1,000 / day** | ~250 / month | fine on average; **a busy day with more than ~1,000 gifts + new pages would fail** |
| KV list | 1,000 / day | at most 1 per isolate per minute when the list is used | watch this if many isolates run; can move the index to one key |
| KV storage | 1 GB | 50 pages × 370 KB ≈ 18 MB | ~2,700 photo pages fit in 1 GB |
| Same-key writes | 1 per second per key | two gifts to the same pet in one second: the second can fail or overwrite | acceptable for a demo; see below |

So 1,000 users would cost nothing there either. On the free tier, the write limit allows roughly 1,000 actions (new pages + gifts) per day, about 30,000 per month.

## Why the store is designed this way

- **Share links need no server at all:** without the Worker, the link itself carries the page (up to 2,000 characters), so sharing uses no KV reads or writes.
- **WhatsApp sharing and the sponsor wall cost nothing:** the share text and `wa.me` link are built in the browser, and the wall is computed from the gifts already in the pet record.
- **One write per action.** A gift updates the pet's own record (totals plus the last 50 gifts) instead of writing a separate gift key, so a gift costs 1 write, not 2–3.
- **No writes for rate limiting.** The per-IP limit is kept in Worker memory (6 writes/min, 120 reads/min per IP per isolate). It is best effort. For a hard limit, use Cloudflare's Rate Limiting binding or Turnstile.
- **The duplicate-photo index costs no writes.** Each pet's aHashes are stored in the KV key's metadata (< 1 KB) and read with `list`.
- Photos are resized in the browser to 480 px JPEG (max 120 KB) before upload.

## When it would cost money (to verify)

- Workers Paid starts at **$5 per month** and includes 10 million requests, 1 million KV writes and 10 million KV reads per month. Beyond that: $0.30 per million requests, $5 per million KV writes, $0.50 per million KV reads, $0.50 per GB-month of storage.
- At $5 per month, 1 million writes ≈ 1 million gifts or new pages. That is about **$0.005 per 1,000 users** if 1 million users each make one action, i.e. still effectively zero per 1,000 users.
- Real payments: a licensed payment provider charges a per-transaction fee (not included here, varies by provider and method). Payments in this demo are simulated.

## Money raised against cost: a scenario, not a result

No real gift has been made through PawPage, so nothing here is measured. The share of users who give and the size of a gift are **assumptions**. The fee is Stripe Malaysia's list price for a domestic card, 3% + RM1.00 per charge (checked 24 Dec 2026), used only as an example; no provider has been chosen.

| Of 1,000 users | Average gift | Raised | Provider fee | Hosting | Left for the pets |
|---|---|---|---|---|---|
| 1% give (10) | RM15 | RM150 | RM14.50 | RM0 | RM135.50 |
| 3% give (30) | RM15 | RM450 | RM43.50 | RM0 | RM406.50 |
| 5% give (50) | RM15 | RM750 | RM72.50 | RM0 | RM677.50 |
| 3% give (30) | RM50 | RM1,500 | RM75.00 | RM0 | RM1,425.00 |

The fee, not hosting, is the real cost: about 10% of a RM15 gift and 5% of a RM50 gift. PawPage takes no share. Today friends pay the vet or the rescuer directly, so no fee applies.

## Known limits of the KV design

- KV is eventually consistent (changes can take up to about 60 seconds to appear in other locations). Progress bars may lag on other devices.
- Two gifts to the same pet in the same second can race. A live version should use a Durable Object per pet (or D1) for gift totals.

## Sources (verify before publishing)

Checked 24 Dec 2026:

- GitHub Pages limits: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- Stripe Malaysia pricing: https://stripe.com/en-my/pricing

Checked 16 Dec 2026:

- Workers pricing and static assets: https://developers.cloudflare.com/workers/platform/pricing/
- Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- KV limits: https://developers.cloudflare.com/kv/platform/limits/
- KV pricing: https://developers.cloudflare.com/kv/platform/pricing/
