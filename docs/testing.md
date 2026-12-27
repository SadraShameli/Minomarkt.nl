# Testing

| Command | Runs |
| --- | --- |
| `bun run check` | Types, lint, format, stylelint and knip |
| `bun run test` | The unit tests of the apps and packages |
| `bun run test:integration` | Workflows against a started Medusa, and Telegram |
| `bun run test:money` | Paying, refunds and rounding. `tests/money/kills` stops a program before every write and takes hours; `tests/money/real` needs internet and `MOLLIE_TEST_KEY`, and fails without it. For a part: `bun run test:money tests/money/<name>` |
| `bun run test:e2e` | The browser. Starts the shop and the pretend Mollie and Telegram when they do not run yet |
| `bun run test:load tests/load/<name>` | 50 people at once, with k6. First `cart.js` and `checkout.ts`, then `bun tests/load/fill-stock.ts`, `ordering.js` and `bun tests/load/check-after.ts` |

The last four need `docker compose up -d --wait` and a `.env`; the browser and load tests also a filled shop: `bun run db:migrate` and `bun run seed`. The integration and money tests make their own databases beside it and remove them. Once: `bunx --bun --no-install playwright install chromium`.

The pretend services stand in `tests/fakes/`. `bun run fakes` starts Mollie on port 4100, Telegram on 4200, and Google and Brevo on 4300. The first two have a page to choose what they answer.

## What no test proves

- Safari on an iPhone and a Mac: order, pay, sign in and change the cart. Apple Pay shows only where it works.
- Order, pay and sign in with VoiceOver or NVDA.
- Mollie's own pages, with a real test key: iDEAL and a card.
- A receipt from the real printer, with the name and the amounts, also after the computer was restarted.
- The six menu designs on the screens in the shop, and one print of each.
- One page of every kind in Google's test for rich results.
- On the server: `www.` and the second domain, four certificates, and 404 for `/store`, `/static` and `/internal` at the staff address.
- On the server: a build that fails keeps the old version, going back one version works, and a copy of Dokploy can be put back.
- Read the lines marked "look" in [inventory-check.md](../specs/030-data-move/inventory-check.md) and try each one.
