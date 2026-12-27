# Quickstart: Starting and Checking the New Shop

**Plan**: [plan.md](plan.md) | **Rule**: C6 in [owner-constraints.md](owner-constraints.md)

The command names below are fixed now and made by P01. Everything runs with Bun.

## While building: start and look

Needed: Bun 1.5.0 and Docker. Run from `shop/`.

| Command | Does |
| --- | --- |
| `bun install` | Installs all parts |
| `bun run local` | Starts PostgreSQL, Redis, Medusa, the worker, the site and the render container, with invented dishes, customers and orders |
| `bun run local:empty` | The same with an empty shop |
| `bun run mails` | Shows every mail, SMS and Telegram text |
| `bun run printer` | A pretend printer for the connector |

Payments use Mollie's test mode only in the final round. While building, a pretend Mollie on the own computer answers paid, failed, expired, late, double or not at all, chosen on its page. It is for looking at screens and proves nothing about money.

Tests, lint, format, type check and test builds are blocked by the hook until the final round.

## The final round

Only after every line of the whole project is written, refactored and merged, and after the owner's word. `bun run final-round` starts everything side by side where it can and gives one report. A fault stops nothing: every step has a longest time, and the report names all faults at once. A step in which no test ran is red. After fixes only the failed parts run again (`--failed`), then the whole round once more. What a person checks is ticked with `--done <step> "what you saw"`; until then the round is not green.

**Which shop is tested.** GitHub builds the images of the commit. The round starts its own shop from them, with the settings of the local start: `SHOP_MODE=local`, the pretend Mollie, kept messages and the gateway on `localhost`. It has its own compose project and a new database with the invented data, and is removed afterwards. Parts 1, 6, 8 to 12 and 14 run against it. Only the money checks at Mollie itself (2) and part 7 need Mollie's real test mode and take their settings from `shop/.env.release`. What the computer needs stands in the [README](../../shop/README.md#checks-and-the-final-round), and `bun infra/final-round/ready.ts` looks at it. For part 7 those are the addresses of a shop in the mode `test`, from the same image.

| # | Part | Passes when |
| --- | --- | --- |
| 1 | Release image, built once by GitHub | The four programs start from it, answer, and say the commit of the round. This image goes live |
| 2 | Money checks of [technical-direction.md](technical-direction.md). **At Mollie itself, in test mode** (`tests/money/real`): paying, failing, cancelling, expiring and paying again; three messages of one payment; paying after the hold ended; an odd amount with a coupon; a part refund and then a cancel; a refund made at Mollie; the difference of a dearer and a cheaper change; paying online for an order that would be paid in the shop. The amounts are read back at Mollie. **With the pretend Mollie** what test mode cannot do on command: no answer, a refund that is refused, waits or fails later, a chargeback and its reversal, a payment that stays under way; and what Mollie decides nothing about: a worker that is killed, 50 people at once | All as described there |
| 3 | The 112 example carts (SC-002) | Every amount equals the current shop to the cent, except the VAT of carts 84 and 85. The owner approves the three cases of [differences.md](differences.md) in writing; the other two cases are in none of the 112 carts |
| 4 | Bun's own type check, lint and format, Stylelint, Knip | No finding |
| 5 | Unit tests, and tests of modules and workflows against a started Medusa with an empty database, all with Vitest | All green |
| 6 | Browser tests: every customer and staff flow, on phone and computer, in Chromium and WebKit. If WebKit does not start on Bun: the same flows by hand in Safari on an iPhone and a Mac | All green, or every flow walked through and written down |
| 7 | 50 people ordering at once (SC-006) | No lost or double order, no overbooked time, no server error |
| 8 | Speed (SC-004, SC-005). `infra/final-round/page-speed/` visits the home page, `/producten/`, `/menu/`, a dish and the empty cart five times, first and repeated, as a phone. The round first measures today's shop, then the new one, on the same computer, and compares the middle visits. On a computer with another processor than the server the images are emulated: a time that is good counts, one that is too high is measured again on the server. The round has invented dishes, so the pages are measured again at the rehearsals with `MOVED_SHOP_ADDRESS` | Cart and checkout twice as fast; page measures good; no page slower than today beyond the noise of today's readings |
| 9 | Keyboard, screen reader, WCAG 2.2 AA with `@axe-core/playwright` (SC-013) | No finding |
| 10 | Every old address (SC-008), also the 22 redirects and what Search Console knows. The round has invented dishes, so the whole list is opened at the rehearsals: `old-addresses.spec.ts` with `MOVED_SHOP_ADDRESS` against the shop with the moved data | Right page, at most one redirect |
| 11 | Structured data per page type | No errors at Google's check |
| 12 | Everything closed that must be closed: addresses of Medusa, `/static` and the rest on the staff address, other people's orders, roles, limits | Refused, and written down |
| 13 | On the server: a bad version, a backup of Dokploy that is made and put back (C47), a day under load within the memory limits; the first release with the change from `test` to `live`, with invented data and the keys of test accounts; the worker that stops before the new one starts; the restart button; a photo of 19 MB through the site | Within the limits of FR-083 and FR-085, no restart that nobody asked for, steady memory. After the first release every program says `live`, pages lose their `noindex`, and a new job runs at its first turn |
| 14 | The unchanged print connector with a pretend printer: once, uncertain, changed order, two connectors, wrong key | As in [machine-addresses.md](contracts/machine-addresses.md) |

### Who runs what

The round is split over at most 20 agents side by side. The money checks start first, because their faults take longest to repair. Agents share the computer or the server, so what measures speed or load runs alone, after everything else.

| Order | Agents | Parts of the table |
| --- | --- | --- |
| First | 1 | 1: the image, then everything else uses it |
| At once after it | 4 | 2 and 3: money checks 1 and 2, 3 and 4, 5 and 6, 7 and 8 with the example carts. Each with its own database and its own test payments |
| Next to them | 3 | 4: types; lint with format and Stylelint; Knip |
| Next to them | 4 | 5: unit tests, and the tests against a started Medusa in three groups |
| Next to them | 6 | 6 and 9: browser tests by part, with the check for WCAG in each |
| Next to them | 2 | 10, 11, 12 and 14 |
| Alone, one after the other | 1 | 7, 8 and 13: load, speed and the server |

The tasks and their order are in [tasks.md](tasks.md). A finding goes to the agent of that part. After the fixes the failed parts run again, then the whole round once more.

### Flows the browser tests follow

Each is one story of [spec.md](spec.md), with its scenarios:

1. Order a dish with a required choice and a paid extra; pay online; the order page says paid.
2. The same with paying in the shop, without an email address: the order page says that no message comes and gives the link to keep, and staff read that they must call. With a key of Bird the SMS is queued instead.
3. A payment that fails, is paid again, and is paid after the hold ended. The dishes stay in the cart, and "Bestelling wijzigen" opens them again.
4. Two people take the last place, and the last portion.
5. A package, a coupon with each of its conditions, points and the welcome offer; each refusal with its text.
6. A preorder dish, and one for another day.
7. New order to picked up, delayed, not picked up, and cancelled with a refund, in the dashboard and in Telegram; several orders at once; a wrong step put right.
8. Refund one dish; enter an order; change a paid order.
9. Print, print again, and a printer that does not answer.
10. New account, sign-in link, Google, another email address and its undo, order again, saved dishes, allergens.
11. The owner's ten everyday changes.
12. Cookie choices, and what is loaded after each.
13. Catering, contact and newsletter.
14. The six menu designs and their files.

## Looked at by people

| What | Who |
| --- | --- |
| Every page type next to the current shop, phone and computer (SC-007) | Owner |
| A full day of test orders (SC-009) | Staff |
| Every mail on a phone, in light and dark | Lead |
| The inventory, line by line (SC-014) | Lead, then owner |
| A real receipt from the shop's own printer | Owner |
| Safari on a real iPhone and a Mac: the 14 flows when WebKit did not run, otherwise the first five | Lead |

## Only on the owner's word

A copy of the live data, everything on the server or with DNS, every deploy, the date of the switch, one real payment on the evening, messages to real customers, a push that deploys, signing in at Google with the real account, and deleting old data.
