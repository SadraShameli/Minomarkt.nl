# Check B: requirements, success criteria and live values

Lines 56 to 148 of [coverage.md](../coverage.md) without the lines of P13: FR-046 to FR-089, SC-002 to SC-014 and 20 live values. The full text in [spec.md](../spec.md) was laid next to the code that does it. Checked by reading: no test, type check, lint or build was run, and no shop or browser was started. Only the search for secrets was run. The scripts of the data move are private and were not read; a line that rests on one is open. "Built" says that the code is there, not that it was seen working.

Everything of the shop stands under `shop/`. `M/` is `apps/medusa/src/`, `W/` is `apps/web/src/`.

**Open: 13 requirements, all 13 success criteria and 9 live values.** Of the criteria, 7 have their test ready and 6 have not. Most open lines wait for the move of the data (P30), for the owner, or for the final round. **Repaired: 3.**

## What is open

| What is missing | Lines | Task |
| --- | --- | --- |
| Moving pages, redirects, customers, coupons, orders, payments, points, reviews, staff, print stations, the marks "already sent" and open orders. The base, settings, photos, dishes, prices, choices, packages and form requests are ticked; their scripts are private and were not read here | FR-074, FR-075, FR-076, FR-077, SC-003, Coupons, Pages, Passwords, Staff | P30-T009 to T016, T018 to T021 |
| The move of dishes, choices, packages and photos, and closing the old shop, are ticked but were not read here. The lead made them, so another reader should look | FR-078, Packages, Dishes, Choice groups, Photos | P30-T005, T006, T008, T024 |
| The comparison of old and new, and the way back | FR-074, FR-081, SC-003, SC-012 | P30-T022, T023 |
| The evening is written with its commands in `specs/030-data-move/evening.md`. What waits is marked there with `WAITS`, and the measured times come from the rehearsals | FR-079, SC-010 | P30-T025 |
| Rehearsals, proof of certificates and mail, the kept copy | FR-079, FR-080, FR-081, SC-003 | P30-T026 to T029, T033, T034 |
| A day of test orders with staff. Its browser tests are written (`tests/e2e/staff-orders/`), not run | SC-009 | Final round, owner |
| The owner's approval of every page type and of the six designs. Both lists are ready: `pages-for-the-owner.md` and `designs-for-the-owner.md` | FR-057, SC-007 | P23-T037, P24-T026 |
| The VAT number of the shop is empty. The status page says so. Until the owner fills it in, receipts have no number and a full invoice is refused | FR-054, VAT number of the shop | Owner |
| The bookkeeper has not confirmed the VAT date. The spec wanted that before building; the day of the order counts now, as today | FR-053 | Owner |
| "No slower than today" is measured by no test or step for the home page and the menu; only Google's limits are | SC-005 | P11 or the final round |
| No restore was proven yet. The guide `infra/running.md` is finished | FR-083 | Final round part 13 |
| Proof that can only come from the final round, the rehearsals or the first weeks | SC-002, SC-004, SC-005, SC-006, SC-008, SC-011, SC-013 | Lead |

## Requirements

| Line | Main file | Result | Notes |
| --- | --- | --- | --- |
| FR-046 | `M/workflows/staff-orders/read/find-orders.ts` | built | Number, name, phone, email, dish, date, pickup time, state and payment. The order page holds items, amounts, VAT, payments, refunds, messages, prints and history |
| FR-047 | `M/workflows/refunds/preview-refund.ts` | built | Whole, per line or an amount, with VAT, points and stock before the yes. All that is left before pickup cancels; after pickup the state stays |
| FR-048 | `M/modules/mollie/client.ts` | built | `refundPayment` looks for a refund with the same key at Mollie before it makes one. No answer stays "requested". Cash goes through `refund-by-hand.ts` |
| FR-049 | `M/workflows/orders/plan-change.ts` | built | Entering in `enter-order.ts`, contact in `change-contact.ts`, time in `move-order.ts`, difference in `settle-difference.ts` |
| FR-050 | `M/api/rules/medusa-admin.ts` | built | Medusa's own addresses that change or remove an order are closed. A correction is a new row; erasing is in `M/workflows/customers/erase/` |
| FR-051 | `M/workflows/reports/read/tax.ts` | built | Page Btw: day, month, quarter, own period, and a file |
| FR-052 | `M/workflows/reports/read/tax-check.ts` | built | Sum per period, and the comparison with Mollie on the same page |
| FR-053 | `M/workflows/vat/set-vat-rate.ts` | open | Only a day after today. One setting decides the date of report and rate. The bookkeeper's answer is open The spec asks for that answer before building. |
| FR-054 | `M/workflows/documents/make-document.ts` | open | Receipt, refund receipt and invoice are built. The seller's VAT number is empty, so receipts miss it and a full invoice is refused |
| FR-055 | `W/content/collections/`, `M/workflows/catalogue/` | built | Edit, preview, publish, restore, order, folders, redirects, unknown addresses, reviews, import and export; copying of dishes and content. Repaired: a package could not be copied (0eace04d) |
| FR-056 | `M/workflows/requests/take-request.ts` | built | Both forms with their fields, receipt, doubtful ones, inbox actions, and the forms per Telegram chat |
| FR-057 | `W/app/(site)/` | open | Every page and all six designs with their files are built. The owner has not approved them. The catering page (P23-T022, T023) was read by another reader, see the last part |
| FR-058 | `W/features/addresses/resolve.ts` | built | One step to the end. 297 known addresses stand in `tests/e2e/findability/addresses.json`. The redirects themselves come with P30-T010 |
| FR-059 | `W/features/findability/` | built | Titles, descriptions, structured data, sitemap, social photo, `llms.txt`, change-password address, renames by `W/content/plugins/moved-addresses.ts` |
| FR-060 | `M/workflows/google/sync-product.ts` | built | Merchant Center gets `gla_` plus the old number; the events get the old number, and `bundle_` plus the old number for a package. The placed order and the sale at pickup are sent by the server, each once and only with the kept choice (`M/workflows/measuring/send-order-event.ts`). The old numbers come with the move. Private addresses are held back in `W/features/measuring/private-address.ts` |
| FR-061 | `W/features/consent/` | built | Refuse and accept are two equal buttons on the first card, nothing is chosen beforehand, and the choice of the old shop is read. The map opens with its own yes. No service for ads exists yet; an ad tag added later follows the marketing signals (C28, `docs/measuring.md`) |
| FR-062 | `packages/emails/src/messages/` | built | Mail with dark mode and plain text, SMS without an address, a switch per kind, sending again from the order. Mails that end with WordPress stand in `ended.ts` |
| FR-063 | `M/workflows/review-requests/judge.ts` | built | Notice, objection, delay, 7 days, pause, and stopping with one click |
| FR-064 | `M/workflows/messages/send-message.ts` | built | One key per event, five more tries, an alert, and "send again" on the status page |
| FR-065 | `M/workflows/messages/block-address.ts` | built | Sent through Lettermint. A bounce or complaint blocks the address, and the customer page shows it |
| FR-066 | `packages/emails/src/lib/sender.ts` | built | Answers go to the shop's own address. The mailbox and its records stay. The proof is P30-T029 |
| FR-067 | `packages/shared/src/limits.ts` | built | All 38 limits of today with the same numbers, and two new ones. Each one is used |
| FR-068 | `M/api/wp-json/` | built | Telegram, Brevo and the printer need their secret. A message of Mollie only starts reading the payment at Mollie |
| FR-069 | `M/telegram/access.ts`, `M/modules/staff/access/print-station.ts` | built | Linked person and approved chat. Own key per station, kept as a hash, can be withdrawn |
| FR-070 | `W/content/hooks/check-photo.ts` | built | Kind read from the content, size limit, written again as WebP without hidden data, scripts taken out of SVG. An order opens with its own key or the account Everybody else gets "not found". |
| FR-071 | `M/workflows/running/clean-up/` | built | Orders 7 years, requests 1 year, technical data 90 days, also Telegram, prints and the site. Dokploy keeps 48 hourly and 30 nightly copies of the databases and 14 of the photos (C47), see `infra/running.md`. Periods at other services are set by hand, see `infra/running.md` |
| FR-072 | `infra/legal/` | built | All 19 services of `services.ts` stand in the privacy text, and both texts say "je". Payload gets them with `legal-texts.ts` |
| FR-073 | `infra/secrets/pre-push` | built | The search runs before a push on the computer, and again at GitHub. `--all-files` looks at every file that is there now and finds nothing: invented values have one known form, and four public places of the current shop are named exceptions in the README there. Since then `tests/infra/local/project.test.ts` came in with four invented network ranges that the rules do not know |
| FR-074 | private scripts | open | See above |
| FR-075 | private scripts | open | Base ticked, most kinds missing |
| FR-076 | private scripts | open | Asking Mollie about unpaid orders is step 6 of `switch-plan.md`; the open orders are P30-T021 |
| FR-077 | `M/api/wp-json/mollie/v1/webhook/route.ts` | open | The old address of Mollie works. The old payments must first be moved (P30-T014) |
| FR-078 | private scripts | open | Closing and opening the old shop is ticked (P30-T024). Not read here |
| FR-079 | `specs/030-data-move/evening.md` | open | Plan and evening written, proof and measured times missing |
| FR-080 | none | open | P30-T034 |
| FR-081 | none | open | P30-T023 and T033 |
| FR-082 | `.github/workflows/deploy-theme.yml` | built | `shop/`, `specs/` and `.github/` start no deploy |
| FR-083 | `docker-compose.production.yml`, `infra/running.md` | built | Dokploy copies both databases every hour and the photos every night (C47); the entries are made once in the panel. Missing payments in `M/workflows/running/missing-payments.ts`. The proof is part 13 of the final round |
| FR-084 | `M/modules/system/status/collect.ts` | built | The shop's own alerts and Dokploy's notifications. Nothing watches from outside (C47) |
| FR-085 | `docker-compose.production.yml`, `infra/running.md`, `infra/docker/health.sh`, `infra/release/step.ts` | built | Saves, stops at a fault before the programs change, and gives a new copy visitors only when home page, menu, cart and checkout open; otherwise the old one stays (C51) |
| FR-086 | `packages/shared/src/mode.ts` | built | Without a setting the mode is `test`: only named receivers, only a test key, `noindex` on every answer |
| FR-087 | `specs/001-nextjs-shop/coverage.md` | open | Closes when no line is open |
| FR-088 | `specs/030-data-move/emergency-changes.md` | built | Empty: no emergency change was written down since 26 December 2026 |
| FR-089 | `infra/final-round/missing.ts` | built | Every part and every one of the 14 flows has a test, also cancelling a paid order in Telegram (`tests/telegram/cancel-paid.test.ts`). None was run. Repaired: flows 7, 10 and 11 (6ebee1eb) |

## Success criteria

"Ready" means that the measuring or test is written and part of the final round. The criterion stays open until it was run.

| Line | Main file | Result | Notes |
| --- | --- | --- | --- |
| SC-002 | `tests/carts/` | open, ready | 112 carts next to today's shop. The differences in carts 84 and 85, and in the amount to pay in rare cases, wait for the owner's written yes, see `differences.md` |
| SC-003 | none | open | P30 |
| SC-004 | `tests/load/cart.js`, `tests/load/checkout.ts` | open, ready | Measured against 0.32 seconds, half of the reading of 26 December. Today's shop must be measured again on the same day, by hand. Repaired: two steps had one name, so one result hid the other (fd0989c6) |
| SC-005 | `tests/e2e/menu/speed.spec.ts` | open, ready | Google's three measures for four pages. "No slower than today" is not in the test |
| SC-006 | `tests/load/ordering.js`, `check-after.ts` | open, ready | Counts lost and double orders afterwards |
| SC-007 | none | open | P23-T037 and P24-T026 |
| SC-008 | `tests/e2e/findability/old-addresses.spec.ts` | open, ready | Every address of the list, at most one redirect |
| SC-009 | `tests/e2e/staff-orders/day.spec.ts` | open, ready | The day with staff itself is still to come |
| SC-010 | `specs/001-nextjs-shop/switch-plan.md` | open | Closing planned at 21:10, opening before 12:00 |
| SC-011 | `docs/measuring.md` | open | After the launch. The two periods and the steps are written |
| SC-012 | `M/workflows/reports/read/tax-lines.ts` | open | The report per line next to the old one is built; the three quarters need the moved orders |
| SC-013 | `tests/e2e/design-base/accessibility.spec.ts` | open, ready | WCAG 2.2 AA by machine and keyboard. The screen reader is done by hand |
| SC-014 | `specs/001-nextjs-shop/inventory.md` | open | Closes with the last line, P30-T030 |

## Live values

Start values stand in `packages/shared/src/settings/`. "Built" means that the start value, or the function that takes over the value, is equal to the inventory. The settings themselves are moved by P30-T004, a private script that was not read here.

| Line | Main file | Result | Notes |
| --- | --- | --- | --- |
| Paying | `ordering.ts` | built | Online and in the shop; iDEAL and card on, the others off |
| Mollie | `M/modules/mollie/schemas.ts` | built | Only `tr_` payments |
| Order limits | `ordering.ts` | built | 100, 20 and 50 kg |
| VAT | `M/workflows/vat/set-vat-rate.ts`, `packages/money` | built | Prices with VAT, rounded per line. A new shop starts with 9% and 21% (`M/modules/ledger/migrations/`) |
| Coupons | `welcome.ts` | open | The rules are built. The one coupon and the welcome offer that points to it come with P30-T012; until then the offer is off |
| Points | `points.ts` | built | 1 per euro, down, €0.05, from 50, no maximum, never expire, taken back |
| Packages | `M/workflows/catalogue/save-package.ts` | open | The rules are built. Moving the 12 packages is ticked (P30-T008), not read here |
| Dishes | `M/workflows/catalogue/save-dish.ts` | open | Everything of a dish is built. Moving the 115 dishes is ticked (P30-T006), not read here |
| Choice groups | `M/workflows/catalogue/` | open | One or several answers, minimum, maximum and own price per dish are built. Moving the 18 groups is ticked (P30-T008), not read here |
| Deposit | `ordering.ts` | built | Off |
| Reviews | `reviews.ts` | built | New ones wait for approval, 12 hours, 30 days |
| Pages | `W/app/(site)/` | open | All have a place. Their content comes with P30-T009 and T010 |
| Photos | `W/content/collections/media.ts` | open | Uploading and folders are built. Moving the 367 files is ticked (P30-T005), not read here |
| Passwords | `M/modules/old-password/wordpress-hash.ts` | open | The `$wp` kind is read. The passwords come with P30-T011 |
| Staff | `M/modules/staff/`, `telegram.ts` | open | Roles, chats, events and forms are built. The three people and chats come with P30-T018 |
| Printing | `printing.ts` | built | No station, receipts wait for a release by hand |
| Newsletter, search, Google menu, error reports | `newsletter.ts`, `search.ts`, `google.ts`, `errors.ts` | built | All on. Without their keys they do nothing |
| SMS | `keys.ts` | built | Off until the key of Bird is filled in; no text promises an SMS (C45) |
| Address by postcode | `keys.ts` | built | Off until the key of Postcode.eu is filled in; the form does not search (C45) |
| VAT number of the shop | `company.ts` | open | Empty; the owner has to give it |

## Catering, order page and menu, read by another reader

The line Cateringpagina (P23) and the welcome of `/producten/` and `/menu/`, read on 27 December 2026 by an agent that did not build the catering page. Today's templates, styles and scripts were laid next to the new code. Both sites were then opened at 390, 800 and 1280, the new one with invented data. On the live site nothing was sent. No test, type check, lint or build was run.

| Part | Result | Notes |
| --- | --- | --- |
| Order of parts | equal | All three pages |
| Sizes | equal | Openings and request panel have the same height at 800 and 1280. On phones the menu opening differs only by the shorter invented text |
| Movement | equal | The openings by recording. Below the opening, and the platter that rolls in, only by reading: same times, distances and curves |
| Bar at the bottom | equal | Same place and size. At 1280 it was seen leaving and coming back. At 390 it was not seen coming back on the short invented page; its rules and numbers are the same in the code |
| Form with a mistake | equal | Same four faults, colour, size and first field, at all three widths |
| Form sent | built | Only in the new shop: "Bedankt!" and "We bellen je zo snel mogelijk." The live form was not sent; its texts were read in the code |

Repaired, and all looked at in a started shop:

- The state of the shop on the order page has its clock again, and the intro its sizes (fc2ab1cd)
- The search field of the menu asks "Waar ben je naar op zoek?" (85ccd743)
- The date field shows the calendar, on the same pixel as today (b22e969b)
- The buttons of the request forms, the newsletter and the filters are dark, not terracotta (30bc290c)
- Prices are written as today, "€16,00", by one function for all places (78a3819e). Looked at: cards, dish window, cart, menu, the local mails and an 80 mm receipt with an amount in the thousands
- The contact page no longer shows the hint about ordering (2677df5e)
- Three choices with a text stand below each other on a phone. They stood in three narrow columns that broke words

The invented catering page now has its buttons, questions and reviews, and the invented menu page its opening (5e3dfa96).

Not a difference: the numbers in the side list of the order page. Measured again on both sites, they stand at the same height, 15.75 pixels below the top of their row.

Not repaired: during the first local start all content pages answer 404 until the site is refreshed or the start has ended. It keeps the list of pages from before the invented data.
