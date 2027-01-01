# Testing

Before merging a PR, the agent runs `bun run check:pr` manually on the
current head on the local computer. Nothing triggers it on GitHub, in CI,
on commit or on push. It requires the local setup below, `SHOP_MODE=local`
and a Mollie test key. It checks the local database fixtures before starting. It runs the static
checks, unit, integration, money and browser suites, including the Mollie
test checkout and the simulator. The separate load exercise and live bank
approvals are outside this command.

| Command                               | Runs                                                                                                                                                                                                                                                |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run check`                       | Types, lint, format, stylelint and knip                                                                                                                                                                                                             |
| `bun run test`                        | The unit tests, without a database, network or build. One takes at most 10 seconds; one above 300 ms is named                                                                                                                                       |
| `bun run test:integration`            | Workflows against a started Medusa, and Telegram                                                                                                                                                                                                    |
| `bun run test:money`                  | Paying, refunds and rounding. `tests/money/kills` stops a program before every write and takes about 13 minutes; `tests/money/real` needs internet and `MOLLIE_TEST_KEY`, and fails without it. For a part: `bun run test:money tests/money/<name>` |
| `bun run test:e2e`                    | Builds the shop, then runs the browser on that build. For a part of the last build: `bun run test:browser tests/e2e/<name>`                                                                                                                         |
| `bun run test:load tests/load/<name>` | 50 people at once, with k6. First `cart.js` and `checkout.ts`, then `bun tests/load/fill-stock.ts`, `ordering.js`, `bun tests/load/check-after.ts` and `bun tests/load/fill-stock.ts away`                                                          |

The preflight of the release gate checks both migration histories, the
social photo, menu references and newsletter key. The build and Mollie
browser pass finish before the simulator and backend run in parallel. Both
must pass. Integration and money stay sequential because they share the
template. The browser only reads messages written under its current
Playwright output directory.

**Own databases.** The last four commands but the load start a PostgreSQL
and a Redis of their own, outside Docker, in a folder that is thrown away:
`tests/own-stores.ts`. A question to a database in Docker on a Mac takes up
to fifty times longer, and one order asks hundreds. The browser gets a copy
of the local databases and photos, so the development data stays as it is.
Install them once: `brew install postgresql@19 redis`.

The last four need `bun run compose up -d --wait` and a `.env`; the browser and load tests also a local shop with the data of the move: [spec.md](../specs/030-data-move/spec.md). Once: `bun run playwright install chromium`.

Integration and money files run in up to three independent forks. Each
uses a fresh PostgreSQL clone, a Redis database selected by Vitest pool
id and its own outside-service simulator. Start the server and worker
together. The two directions of the change crash matrix run in different
shops so repair jobs and forced lock cleanup cannot affect another case.
Keep the provider browser pass and whole-shop mutations serial.

Every test file belongs to exactly one of these commands: `tests/unit/test-scripts.test.ts`.

## The programs of the browser tests

- Playwright starts them from `tests/e2e/fixtures/own-programs.ts`: the pretend services, among them a receiver of error reports, the built Medusa, its worker, the render service and the compiled site, as the images start them. It stops them at the end.
- Three Medusa servers share the work behind one address, `tests/e2e/share-medusa.ts`: one alone keeps eight browsers waiting.
- Each checkout has twelve ports of its own, from 11000 to 18799. That file changes the addresses of `.env` for the programs and for the tests. A port that is taken stops the run; nothing that runs already is used.
- The keys come from `.env`; the databases, Redis, photos and messages are the own ones of the run. A development shop may keep running.
- `bun run test:e2e` builds the site with the address of that receiver. After a plain `bun run build` the test of the reports is skipped.
- Nothing needs the development server. With `SHOP_MODE=test` the pretend services stay away, for the test of Mollie's own card fields and the ones of the second step of staff.

## On which screen

Most customers have a phone. What looks or works differently on a computer
runs on both. What asks no screen runs once: the steps of the account and the
cart on the phone, the work of staff on the computer. Every page of the
account, the cart and the checkout is still walked and judged on both, in
`account/private-pages.spec.ts`. The two lists stand in `playwright.config.ts`.

Tests run with reduced motion, because a browser test waits half a second for
everything that moves. A test about movement switches it on itself.

## How a browser test waits

Never for a fixed time. For what appears, `expect` or `expect.poll`. For "nothing happens", first the thing that would have caused it: `knowsTheChoice` and `letTimePass` in `tests/e2e/measuring/visit.ts`, `openReady`, `isDrawn` and `hasMoved` in `tests/e2e/fixtures/ready.ts`. For time in the page `page.clock`, installed before the page opens; for time on the server its own record.

`tests/e2e/fixtures/accessibility.ts` is the same file in all projects of the owner. Never change it here.

## The shop that the browser tests use

- They know no name, price or text beforehand. They ask the running shop: `menu`, `pages` and `settings` in `tests/e2e/fixtures/`. What the shop does not have, or what a test changes, the test makes itself with `make` or `content`, and removes it.
- Staff, customers, orders and coupons are invented, with `example.test`. The two people who sign in are made at the start and removed at the end. No test opens or changes an order or account of a real customer, but lists of staff show them: what stands in `test-results/` after a failure stays on this computer.
- Ordering must be on. A moved shop starts with ordering off: switch it on under "Instellingen", "Online bestellen".
- The pretend Mollie takes only a key that starts with `test_`. The setup saves one and the end puts the moved key back. After a run that was broken off, the next run does that. The own mailbox and the VAT number of the shop must be filled in, the photo for shared links ("Standaardplaatje voor social media" under "Site" in Payload) must be chosen and the jobs must run ("Instellingen", "Onderhoud"). A newsletter form of the footer that is off, the setup switches on and the end off again; with `--no-deps` nothing does that. The tests of the settings connect a pretend Telegram bot, with the shop's own bots off, and put the setting back; the test of wrong secrets for a bot is skipped without one.
- The setup gives a pickup time room for 15 orders. In the evening all tests order for the next day, and would fill it.
- On another computer: a copy made by hand, never in git, with the menu, the coupon of the welcome offer, the pages with their photos, and the settings without keys. No people, orders, messages, reviews or staff. It needs the row of `MEDUSA_PUBLISHABLE_KEY` of the `.env` there.

The pretend services stand in `tests/fakes/`. `bun run fakes` starts Mollie, Telegram, and Google with Brevo, on the addresses in `.env`. The first two have a page to choose what they answer.

## Payment returns

The browser command runs the built checkout with the simulator. With
`MOLLIE_TEST_KEY` it first runs the return cases on both Chromium projects
against Mollie test mode, with no external mail or Telegram receivers.
The provider pass uses the same local build, restores the stored key and
does not record traces. Without a key the browser command reports the missing
provider coverage. The money command still requires the key. Neither pass
uses a live key or requires a human to approve a transaction.

For a loopback test shop, Mollie cannot call the webhook. Omit that URL only
in test mode. The payment return loads the actual order page, which asks
Mollie for the result. Replay notifications through the shop separately.
The money suite intentionally interrupts the return and exercises the
server-side notifications independently. Live network delivery of a webhook
is a separate production check.

## What no test proves

- Safari on an iPhone and a Mac: order, pay, sign in and change the cart. Apple Pay shows only where it works.
- Order, pay and sign in with VoiceOver or NVDA.
- Real bank and wallet authorization, including mobile app switching.
- A receipt from the real printer, with the name and the amounts, also after the computer was restarted. On a `tcp:` printer also one with a note in Arabic.
- The six menu designs on the screens in the shop, and one print of each.
- One page of every kind in Google's test for rich results.
- On the server: 404 for `/store`, `/static`, `/internal` and `/` at the staff address. `www.` and the second domain are Cloudflare's to send on.
- On the server: an address with double slashes, such as `//contact//`, goes to the right page in one step.
- On the server: a build that fails keeps the old version, and a copy of Dokploy can be put back.
- Read the lines marked "look" in [inventory-check.md](../specs/030-data-move/inventory-check.md) and try each one.

## Owner verification of live checkout

Run these checks only after the release is live. The owner makes each purchase
and decides on refunds. Tell the kitchen which orders are checks before paying.
Use the private dashboard to record the order number, method, result and time.
Keep links, customer details, tokens and provider screenshots out of Git.

| Method     | What to verify                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| iDEAL      | The bank selection or banking app opens and authorizes the payment.                                        |
| Card       | The hosted fields load. Complete any bank challenge.                                                       |
| Bancontact | Open the Belgian payment flow and approve it.                                                              |
| Apple Pay  | Use a supported device with a provisioned card. Check the wallet actually used in Mollie.                  |
| Google Pay | Select Google Pay on Mollie's card page with a supported wallet. Check the wallet actually used in Mollie. |
| Cash       | Confirm the order without a Mollie redirect. Check the outstanding amount before collecting it once.       |

For each online payment, compare the amount and method at Mollie and in the
dashboard. Verify the webhook was received and handled, one payment was booked,
and the order reached the kitchen once. For one payment, close the bank page
without returning to the site. Check that the webhook still completes the order.
For a separate unpaid attempt, reopen the order and use **Verder met betalen**.
Check the first unpaid warning after five to ten minutes, with no repeat for
the same reason on the next reconciliation. A pending bank check is excluded.

For each owner-approved refund check the provider's final refund status, the
matching entry in the order and the receipt. A queued refund is insufficient.
Record unavailable devices and untested methods separately. Leave PayPal out
while disabled. A method listed by the live API is only eligible for testing.

### Entry links and order access

Open checkout with HTTP and HTTPS, each with and without WWW. Confirm the
final address is the HTTPS shop and preserves the path, encoded values and
repeated tags. Use only invented parameters on HTTP. Always send private
order links over HTTPS. On the test shop put tracking parameters before and
after the access code, refresh the return page, and check the same order
appears. A second access code must never grant access. Check the browser Back
button after successful and interrupted payments.

### Mobile and connection changes

Use the same order number throughout a retry. Record the device, browser,
connection, method and outcome in private. Never record the checkout URL.

- Check Safari on iPhone and Chrome on Android, with both Wi-Fi and mobile
  data. Confirm the selected method opens the intended provider and that
  returning from the banking app opens the same order in the same language.
- Switch networks while the bank is open. If the return fails, restore the
  connection and open the order again. Check Mollie before pressing pay again.
  A completed payment must show one booking and one kitchen order.
- In the test environment interrupt the response after submitting checkout,
  reload, and resume the existing order. Check that repeated presses and a
  duplicate webhook result in one booking. Test blocked navigation and the
  return to the private order page separately from a bank decline.
- In a configured test chat and test mailbox, reopen an unpaid cart. Confirm
  staff can see contact details, notes, choices, payment and campaign on both
  channels. The customer should receive no cancellation email for this edit.
  Let another hold expire and check the unpaid card and shop email. Check
  provider delivery separately from inbox placement.
