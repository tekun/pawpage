# PawPage hosting cost per 1,000 users

Short answer: **RM0 / $0 per 1,000 users** on Cloudflare's free plans, as long as the daily limits below hold. The first limit we would hit is **KV writes (1,000 per day)**.

Prices and limits were checked on 16 Dec 2026 against the Cloudflare pages listed at the end. **Verify again before quoting them**; free-tier limits change.

## Assumptions (per 1,000 monthly users)

| Item | Assumption | Note |
|---|---|---|
| Page views | 3 per user = 3,000 | landing + pet page + one more |
| Static transfer | first visit, gzip: 38 KB for the front page, 57 KB for a sponsor page, 40 KB for a shared link, 124 KB for the form (the only common page that loads the 61 KB model); cached after | measured from this repo, sum of each page's own files |
| Shelters creating a page | 5% = 50 | 1 KV write each |
| Simulated gifts | 20% of users = 200 | 1 KV write each (gift aggregated into the pet record) |
| Milestone updates (templated, by the page creator) | at most 2 per funded goal; not counted in the ~250 below, it adds at most a few dozen | 1 KV write each |
| Pet page reads from API | 2,000 | 1 KV read each |
| List requests | 1,000 | served from a 60 s in-memory cache; at most 1 KV list per isolate per minute |
| Stored data | up to ~370 KB per page with 3 photos (each photo capped at 120 KB) | text-only pages are ~3 KB |

## Usage against the free tier

| Resource | Free limit (to verify) | Per 1,000 users | Headroom |
|---|---|---|---|
| Static assets (Pages / Workers static assets) | requests free and unlimited; 25 MiB per file, 20,000 files | 3,000 requests, 38–124 KB first load | not a constraint |
| Worker requests | 100,000 / day | ~3,000 / month | large |
| Worker CPU | 10 ms per request | validation + one JSON parse; aHash is computed in the browser | should fit; measure with `wrangler tail` |
| KV reads | 100,000 / day | ~2,000 / month | large |
| KV writes | **1,000 / day** | ~250 / month | fine on average; **a busy day with more than ~1,000 gifts + new pages would fail** |
| KV list | 1,000 / day | at most 1 per isolate per minute when the list is used | watch this if many isolates run; can move the index to one key |
| KV storage | 1 GB | 50 pages × 370 KB ≈ 18 MB | ~2,700 photo pages fit in 1 GB |
| Same-key writes | 1 per second per key | two gifts to the same pet in one second: the second can fail or overwrite | acceptable for a demo; see below |

So 1,000 users cost nothing. On the free tier, the write limit allows roughly 1,000 actions (new pages + gifts) per day, about 30,000 per month.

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

## Known limits of the KV design

- KV is eventually consistent (changes can take up to about 60 seconds to appear in other locations). Progress bars may lag on other devices.
- Two gifts to the same pet in the same second can race. A live version should use a Durable Object per pet (or D1) for gift totals.

## Sources (checked 16 Dec 2026; verify before publishing)

- Workers pricing and static assets: https://developers.cloudflare.com/workers/platform/pricing/
- Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- KV limits: https://developers.cloudflare.com/kv/platform/limits/
- KV pricing: https://developers.cloudflare.com/kv/platform/pricing/
