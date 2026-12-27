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

Only after every line of the whole project is written, refactored and merged, and after the owner's word. It runs on the owner's PC and Mac, never on the server (C50), and no image comes from GitHub (C51). `bun run final-round` does the types first, then lint and format, then the unit tests, then the images, then everything that needs a running shop, and gives one report. The Mac does one thing at a time, at most 7 GB; the PC does as many next to each other as its memory allows. With `FINAL_ROUND_MACHINES=mac` everything runs on the Mac alone. A fault stops nothing: every step has a longest time, and the report names all faults at once. A step in which no test ran is red. After fixes only the failed parts run again (`--failed`), then the whole round once more. What a person checks is ticked with `--done <step> "what you saw"`; until then the round is not green.

**Which shop is tested.** The round builds the images of the commit on each computer that takes part, from the same two Dockerfiles as Dokploy. It starts its own shop from them, with the settings of the local start: `SHOP_MODE=local`, the pretend Mollie, kept messages and the gateway on `localhost`. It has its own compose project and a new database with the invented data, and is removed afterwards. Parts 1, 6 to 12 and 14 run against it. Only the money checks at Mollie itself (2) need Mollie's real test mode; its test key stands in `.env.release`. What the computers need stands in the [README](../../README.md#checks-and-the-final-round), and `bun infra/final-round/ready.ts` looks at it.

| # | Part | Passes when |
| --- | --- | --- |
| 1 | The images, built from the Dockerfiles that Dokploy uses | The four programs start from them, answer, and say the commit of the round. Dokploy builds the same commit again for the live shop |
| 2 | Money checks of [technical-direction.md](technical-direction.md). **At Mollie itself, in test mode** (`tests/money/real`): paying, failing, cancelling, expiring and paying again; three messages of one payment; paying after the hold ended; an odd amount with a coupon; a part refund and then a cancel; a refund made at Mollie; the difference of a dearer and a cheaper change; paying online for an order that would be paid in the shop. The amounts are read back at Mollie. **With the pretend Mollie** what test mode cannot do on command: no answer, a refund that is refused, waits or fails later, a chargeback and its reversal, a payment that stays under way; and what Mollie decides nothing about: a worker that is killed, 50 people at once | All as described there |
| 3 | The 112 example carts (SC-002) | Every amount equals the current shop to the cent, except the VAT of carts 84 and 85. The owner approves the three cases of [differences.md](differences.md) in writing; the other two cases are in none of the 112 carts |
| 4 | `bun install --frozen-lockfile` as the very first step, Bun's own type check, lint and format, Stylelint, Knip | No finding |
| 5 | Unit tests, and tests of modules and workflows against a started Medusa with an empty database, all with Vitest | All green |
| 6 | Browser tests: every customer and staff flow, on phone and computer, in Chromium and WebKit. If WebKit does not start on Bun: the same flows by hand in Safari on an iPhone and a Mac | All green, or every flow walked through and written down |
| 7 | 50 people ordering at once (SC-006) | No lost or double order, no overbooked time, no server error |
| 8 | Speed (SC-004, SC-005). `infra/final-round/page-speed/` visits the home page, `/producten/`, `/menu/`, a dish and the empty cart five times, first and repeated, as a phone. The round first measures today's shop, then the new one, on the same computer, and compares the middle visits. The PC measures when it takes part. The round has invented dishes, so the pages are measured again at the rehearsals with `MOVED_SHOP_ADDRESS` | Cart and checkout twice as fast; page measures good; no page slower than today beyond the noise of today's readings |
| 9 | Keyboard, screen reader, WCAG 2.2 AA with `@axe-core/playwright` (SC-013) | No finding |
| 10 | Every old address (SC-008), also the 22 redirects and what Search Console knows. The round has invented dishes, so the whole list is opened at the rehearsals: `old-addresses.spec.ts` with `MOVED_SHOP_ADDRESS` against the shop with the moved data | Right page, at most one redirect |
| 11 | Structured data per page type | No errors at Google's check |
| 12 | Everything closed that must be closed: addresses of Medusa, `/static` and the rest on the staff address, other people's orders, roles, limits | Refused, and written down |
| 13 | At Dokploy, on the owner's word and with no test program on the server: a bad version, a backup of Dokploy that is made and put back (C47), the first release with the change from `test` to `live`, with invented data and the keys of test accounts; the worker that stops before the new one starts; the restart button; a photo of 19 MB through the site. On the PC, never on the server: a day under load within the memory limits | Within the limits of FR-083 and FR-085, no restart that nobody asked for, steady memory. After the first release every program says `live`, pages lose their `noindex`, and a new job runs at its first turn |
| 14 | The unchanged print connector with a pretend printer: once, uncertain, changed order, two connectors, wrong key | As in [machine-addresses.md](contracts/machine-addresses.md) |
| 15 | The lines of [lines.md](../../infra/final-round/lines.md): what the agents could only prove by reading | Every line seen by a person and ticked |

### Who runs what

Only the lead starts the round, with one command. Agents start nothing: they get the log of a red part, repair it and commit.

| Order | Parts of the table | PC | Mac |
| --- | --- | --- | --- |
| 1 | 4: types | Yes | When it is alone |
| 2 | 4: lint, format, Stylelint, Knip | Next to each other | One at a time |
| 3 | 5: unit tests, in four pieces | Next to each other | One at a time |
| 4 | 1: the images | Yes | Yes, for its own processor |
| 5 | 3: the example carts | | Yes, next to the current shop |
| 5 | 2: what the job `repair-orders` makes of a program that stops before any write (`tests/money/kills`), one test at a time | Next to the others | Alone |
| 5 | 2 and 5: money, and the tests against a started Medusa in six pieces, each with its own database | Next to each other | One at a time |
| 5 | 6, 9 to 12 and 14: the browsers, each part with a shop of its own | One shop at a time | One at a time |
| 5 | 7 and 8: speed, then 50 people at once | Alone | Only when the PC does not take part |
| 6 | What a person ticks: the rest of 8 to 11, 13 and 15 | | |

A computer that is free takes the next part that may run there. The tasks and their order are in [tasks.md](tasks.md). A finding goes to the agent of that part. After the fixes only the failed parts run again, then the whole round once more.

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
