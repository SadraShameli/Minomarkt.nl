# Implementation Plan: New Minomarkt Shop

**Branch**: `nextjs-shop` (built there; written on `docs/nextjs-spec`) | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Input**: The approved spec, [inventory.md](inventory.md), [money-rules.md](money-rules.md), [technical-direction.md](technical-direction.md), [owner-constraints.md](owner-constraints.md)

This is the one plan for the whole shop: how it is built up, what each part may count on, and the foundation. Each part gets its own short spec, plan and tasks through `roadmap.md` afterwards.

**Status**: final. The gaps that the writers of the parts found are worked in (26 December 2026). What the lead does himself is in [tasks.md](tasks.md), what people will notice in [differences.md](differences.md). There are no trials before building (C37); "Not proven yet" says where each open point is checked.

## Summary

One site for customers (Next.js, with Payload for the pages inside it) and one shop system behind it (Medusa, with its own dashboard for staff). The browser talks only to the site; the site talks to Medusa. Every change to money, points, stock, pickup times and orders goes through one set of workflows in Medusa, whoever starts it. An order exists first and is paid afterwards, so nobody can pay without an order. Old data moves once, with scripts that are thrown away.

## Technical Context

**Language and versions**: TypeScript 7.1.2, Bun 1.5.0, React 19.3.1, Next.js 16.5.3, Medusa 2.25.5, Payload 3.97.0. Every version is pinned exactly; the full list with sources is in [research.md](research.md), section 5.

**Main libraries**: as decided in [technical-direction.md](technical-direction.md). No agent adds one without the evidence of constitution VI.

**Storage**: PostgreSQL 18 with two databases, `medusa` and `payload`. Redis 8 for events, workflows, locks, sessions and limits; it saves to disk and never throws work away. Photos on a lasting disk. Only Medusa writes the first database, only Payload the second. See [data-model.md](data-model.md).

**Testing**: new unit tests in the `tests/` folder of the app or package, tests of modules and workflows against a started Medusa, both with Vitest, browser tests with Playwright and axe, load with k6. All run once at the end ([quickstart.md](quickstart.md)).

**Runs on**: Dokploy, six containers, and a seventh, `step`, only during a release. Browsers: the last two versions of Chrome, Safari, Firefox and Edge, and Safari on iOS from version 17.

**Speed**: cart and checkout at most 0.32 seconds where the old cart took 0.64 to 0.81 (SC-004); Google's three page measures "good" on a phone (SC-005); 50 people ordering at once without a fault (SC-006).

**Limits**: whole cents, no double payment or booking, no personal data in this repository, WCAG 2.2 AA, at most 5 minutes of data lost, open again within 2 hours.

**Size**: 89 requirements, 115 dishes, 12 packages, 15 pages, 26 page blocks, 6 menu designs, 33 Telegram commands, 37 staff actions in the inventory, 82 emails and 3 per form, 40 limits.

## How it fits together

```text
Customer's browser ──> site (Next.js + Payload) ──inside──> Medusa server ──> PostgreSQL, Redis
Mollie, Telegram, Brevo, Lettermint, print connector ──> site ──rewrite──> Medusa server
Staff's browser ──> staff address ──> Medusa server (dashboard)
Medusa worker: jobs, messages, Telegram, Google, Algolia ──> render container (PDF, image)
```

| Container | Runs | Memory limit to start with |
| --- | --- | --- |
| `web` | Next.js with Payload | 1.5 GB |
| `medusa` | Medusa server with dashboard | 1.5 GB |
| `worker` | Medusa worker: events, jobs, messages | 1 GB |
| `render` | Bun with `puppeteer-core` and Chromium; inside only | 1.5 GB |
| `postgres` | PostgreSQL 18 with pgBackRest | 2 GB |
| `redis` | Redis 8 | 0.75 GB |
| `step` | The image of `medusa` or `web`, only during a release: changes the tables and asks each program which version it runs. Serves nobody (P29) | 1 GB |

The final round sets the final limits. Images are built by GitHub Actions from `oven/bun:1.5.0-slim`, also in the build step, so there is no Node.js anywhere (C26).

### The contracts

| Contract | Fixes |
| --- | --- |
| [workflows.md](contracts/workflows.md) | Every change, its lock, its key, who may start it, and the way of paying |
| [hooks.md](contracts/hooks.md) | The one handler per Medusa hook |
| [shared-types.md](contracts/shared-types.md) | Fixed values, shapes, error codes |
| [store-api.md](contracts/store-api.md) | Site to Medusa |
| [admin-api.md](contracts/admin-api.md) | Roles, staff actions, dashboard pages, Telegram |
| [events-and-messages.md](contracts/events-and-messages.md) | Events, once-only messages, jobs, statistics |
| [machine-addresses.md](contracts/machine-addresses.md) | Every public address |
| [content.md](contracts/content.md) | Payload next to Medusa, cache, staff sign-in |
| [data-move.md](contracts/data-move.md) | Old to new |
| [between-parts.md](contracts/between-parts.md) | Functions that one part makes and another calls |

## Constitution Check

Checked before writing and again after the contracts.

- [x] **Owner constraints**: table below.
- [x] **Existing solutions first**: candidates and numbers per part in [research.md](research.md); what is left as own code in "Own code" below.
- [x] **Ready screens are used**: Medusa's dashboard is extended ([admin-api.md](contracts/admin-api.md)), Payload's admin is used as it is. shadcn per screen is in [technical-direction.md](technical-direction.md).
- [x] **Nothing dropped**: every requirement has a home, table below; every inventory line gets a part in `roadmap.md`.
- [x] **Money, stock, pickup times**: money-rules.md, [workflows.md](contracts/workflows.md), [hooks.md](contracts/hooks.md).
- [x] **The live shop keeps working**: its folder is not touched, its deploy ignores `shop/`; way back in [switch-plan.md](switch-plan.md).
- [x] **Customer data**: "How long data stays" in [data-model.md](data-model.md); old data never in git.
- [x] **One source of truth**: "Who owns what" in [content.md](contracts/content.md); schemas in [shared-types.md](contracts/shared-types.md).
- [x] **Look and words**: `shop/CLAUDE.md` and one Tailwind theme.
- [x] **Checks and authority**: [quickstart.md](quickstart.md).

| Constraint | Where this plan keeps it |
| --- | --- |
| C1 | "Requirements and their home"; every fallback below keeps the function, none removes it |
| C2, C4 | "Own code"; research.md |
| C3 | research.md, section 5: one complete table of every young or little used package with its reason, for which the owner gives one yes at the go; no package outside section 5 |
| C5 | technical-direction.md, "shadcn first"; `components/ui` holds shadcn's parts only |
| C6, C7 | quickstart.md; tasks.md, "The one test round"; the hook in `.claude/hooks`; no automatic check on GitHub besides the search for secrets |
| C8 | "Who builds what"; roadmap.md, with the exact waits, the build branch that keeps nobody waiting, and at most 20 agents per wave |
| C9 | The order of building below; no date is a reason to leave something out |
| C10 | "How it fits together" |
| C11 | `packages/theme`, made from the current colours and sizes before any page. Receipts too are written in Tailwind and compiled to one stylesheet per paper size with `@page` (P18), and mails through react-email's own `Tailwind` with the same theme (P20) |
| C12 | switch-plan.md |
| C13, C36 | data-move.md |
| C14 | One set of workflows for both, admin-api.md |
| C15 | Folder `shop/`, branch `nextjs-shop`, and `nextjs-shop-build` in front of it while the parts are built |
| C16 | Emergency changes go to `release` and are taken over in the new shop the same day |
| C17 | Lettermint sends; the mailbox's own records stay |
| C18 | events-and-messages.md, "Channel for a customer" |
| C19 | `order.refund`, `order.enter` and `order.change` are for the owner, in the dashboard only |
| C20 | data-model.md, "How long data stays" |
| C21 | `review_request`, `message_refusal`, notice in the checkout |
| C22 | Findings are listed per review and closed before the next step |
| C23, C24 | The questions for the owner are only the two lists under "What only the owner can give", asked in one go |
| C25 | admin-api.md; pages and widgets inside Medusa's dashboard |
| C26 | Bun images, `bunfig.toml`; no tool of the shop needs Node.js. Vitest, k6 and Playwright with Chromium ran on Bun on 26 December; Playwright's WebKit did not get that far, see "Not proven yet". Uptime Kuma, a ready program on the second server, runs on Node.js in its own container, with the owner's yes (C39) |
| C27 | `shop/CLAUDE.md`; gitleaks before every push. All texts say "je", also the legal pages, the cookie notice and the cookie list |
| C28 | Four consent signals to Tag Manager; no link between Analytics and Ads |
| C29, C37 | No trials; the money checks open the final round, and "Not proven yet" names the rest |
| C30 | `review`, with the order line for a real buyer |
| C31 | Only Google Analytics counts visitors. Clarity records visits after a yes to statistics and counts nothing for the shop ([owner-constraints.md](owner-constraints.md)) |
| C32 | The branch is added to the existing history |
| C33 | `settle-payment`, M3 |
| C34 | Start values of `setting` |
| C35, C45 | SMS provider for Bird, and the address search of Postcode.eu. Both are off until their key is in `setting`; nothing depends on them |

## Folder

```text
shop/
├── CLAUDE.md                  rules for this folder: Tailwind, no comments, types, colours, Bun
├── package.json, bunfig.toml, turbo.json, tsconfig.json
├── apps/
│   ├── medusa/
│   │   ├── medusa-config.ts
│   │   └── src/
│   │       ├── modules/       dish, choices, packages, pickup, coupons, points, orders, payments,
│   │       │                  ledger, documents, printing, people, reviews, requests, staff,
│   │       │                  telegram, system, and the providers mollie, lettermint, bird,
│   │       │                  telegram-chat, vat, sign-in-link, old-password,
│   │       │                  google-analytics, algolia
│   │       ├── links/
│   │       ├── workflows/     one folder per group of contracts/workflows.md, and hooks/
│   │       ├── telegram/      bot, commands and screens
│   │       ├── search/        the two definitions for Medusa's Search Module
│   │       ├── lib/           small tools for more than one group, such as google/ and locks
│   │       ├── api/           middlewares.ts, rules/, limits/, store/shop/, admin/shop/ with live/,
│   │       │                  internal/, wp-json/
│   │       ├── subscribers/   one folder per outside service, and outside-copies/
│   │       ├── jobs/
│   │       ├── migration-scripts/  what every shop needs once: region, VAT, pickup way
│   │       ├── start-data/    invented data, for the local shop only
│   │       ├── scripts/       commands for the server
│   │       └── admin/         routes/, widgets/, i18n/, components/
│   ├── web/
│   │   └── src/
│   │       ├── app/(site)/    pages; app/(payload)/ the content admin; proxy.ts the addresses
│   │       ├── blocks/        one folder per page block
│   │       ├── views/         the own design of each known page
│   │       ├── content/       collections, globals, access of Payload
│   │       ├── features/      menu, dish, cart, checkout, order, order-again, account, search, consent,
│   │       │                  requests, reviews, menu-designs, measuring,
│   │       │                  addresses, findability, pickup-status, receipt
│   │       ├── components/ui/ shadcn; components/ parts used by more than one feature
│   │       └── server/        shop.ts, content.ts, session.ts
│   └── render/                PDF and image
├── packages/
│   ├── shared/                contracts/shared-types.md, limits, dates
│   ├── money/                 calculateAmounts, divideAmount, cents and euros
│   ├── print/                 protocol, moved unchanged; receipt layout, styled in Tailwind
│   ├── connector/             the print connector, moved unchanged
│   ├── emails/                all mail, SMS and Telegram texts
│   ├── observing/             cleaning error reports, measuring slow pages
│   └── theme/                 Tailwind theme and fonts
├── tests/
│   ├── browser/               one folder per part, pages/ and fixtures shared
│   ├── carts/                 the 112 example carts with today's amounts
│   └── load/
└── infra/                     Dockerfiles, local compose, PostgreSQL with pgBackRest, release and restore scripts
```

**Who may use whom**: `packages/*` use no app. `web` never reads Medusa's database and `medusa` never Payload's. A feature uses another feature only through its `index.ts`. Modules in Medusa know no other module; workflows join them.

## Foundation, in this order

One small group builds this first, because everything else stands on it. The exact waits, down to the task, are in [roadmap.md](roadmap.md) and win over this table. A second agent then reads the money part line by line against Medusa's source.

| Step | What | Waits for |
| --- | --- | --- |
| F1 | Folder, Bun workspaces, configuration, `shop/CLAUDE.md`, local start with one command | |
| F2 | `packages/shared` and `packages/money`, with the 112 example carts written from the current code | F1 |
| F3 | `packages/theme`, all shadcn components, header, footer, basic page | F1 |
| F4 | Modules `dish`, `choices`, `packages`, `pickup`, `coupons`, `points`, `orders`, `payments`, `ledger`, `system`, `staff`, `people`, `reviews`, `requests`, `telegram`, `printing`, `documents`, with their tables and links. Of `printing`, `documents`, `people`, `reviews`, `requests` and `telegram` only the tables; the work belongs to their parts | F2 |
| F5 | Hooks and cart workflows | F4 |
| F6 | Mollie provider, `place-order` and the payment workflows | F5 |
| F7 | Cancel, refund, change, order steps, stock of choices | F6 |
| F8 | Routes with their lists, roles, action log, confirmations, limits | F4 |
| F9 | `queueMessage`, notification providers, `job_run`, live connection | F4 |
| F10 | Payload with collections, sign-in, `server/shop.ts` and `server/content.ts` | F1 |
| F11 | Images and invented start data for building. The release and restore scripts belong to P29 | F1 |

F3, F10 and F11 run next to F2 to F9. The second reading starts when F7 is done; parts that need no money (pages, menu designs, emails, search, redirects) start as soon as F3, F4 and F10 are there.

## Who builds what

| Rule | Detail |
| --- | --- |
| One folder, one owner | A task names its files; two agents never have the same file. Shared files (`middlewares.ts`, `medusa-config.ts`, `proxy.ts`, `packages/*`) belong to the lead or the foundation group; the full list is in roadmap.md |
| Migrations | Each Medusa module has its own, made by the part that owns the tables. Payload's are made once by the lead, when all fields are merged; locally Payload makes the tables itself |
| Lists instead of shared files | Commands, dashboard pages, page blocks, jobs, mail templates and settings are each one file in a folder, so adding one changes no other file |
| Contracts first | A change to a contract is made in the document, announced, and applied everywhere in the same merge |
| Tests with the code | Unit tests in `tests/` of the same app or package, browser tests in the part's own folder. Written, not run |
| Merging | The lead reads every branch and merges it into `nextjs-shop-build` as soon as it is read; a wait is met there. From there it goes to `nextjs-shop`, for the first time after the last reading of the money part (P02-T062) |

## Requirements and their home

| Requirements | Main home |
| --- | --- |
| FR-001 to FR-007 menu and dishes | Modules `dish`, `choices`, `reviews`, `people`; features menu, dish, search |
| FR-008 to FR-016 cart, prices, points | `packages/money`, hooks, modules `packages`, `coupons`, `points`; feature cart |
| FR-017 to FR-027 checkout and paying | `place-order` and payment workflows, modules `orders`, `payments`, `pickup`; features checkout, order |
| FR-028 to FR-031 customers | Module `people`, sign-in providers; feature account |
| FR-032 to FR-045 staff | admin-api.md, modules `staff`, `telegram`, `printing`; order steps; reports from `ledger` |
| FR-046 to FR-054 orders, refunds, tax | Refund and change workflows, `ledger`, `documents` |
| FR-055 to FR-061 content and Google | content.md, machine-addresses.md; features consent and measuring; subscribers Google and Algolia |
| FR-062 to FR-066 messages | events-and-messages.md, `packages/emails` |
| FR-067 to FR-073 security and privacy | Limits, `requireStaff`, erase and clean-up, gitleaks |
| FR-074 to FR-081 moving | data-move.md, switch-plan.md |
| FR-082 to FR-088 running | `infra/`, jobs, Uptime Kuma, deploy rules of the current shop |
| FR-089 tests | `tests/`, quickstart.md |

| Success criteria | Shown by |
| --- | --- |
| SC-001, SC-004, SC-005, SC-006, SC-013 | Final round: browser tests, measurements, k6, keyboard and screen reader |
| SC-002 | `tests/carts` |
| SC-003, SC-010 | Rehearsals and the evening, data-move.md |
| SC-007, SC-009, SC-014 | Pages approved by the owner, a day of test orders, the inventory checked line by line |
| SC-008 | The list of addresses, machine-addresses.md |
| SC-011 | Four weeks after the switch, in Google Analytics |
| SC-012 | Tax report against the old orders, after a rehearsal |

| Money rules | Built in |
| --- | --- |
| M1, M2, M3, M4, M7, M18 | Module `payments`, payment workflows |
| M5 | "Rules for every workflow" |
| M6, M8, M13, M16, M19 | Cancel, refund, change, order steps, stock of choices |
| M9, M10, M15 | `packages/money`, hooks, module `coupons` |
| M11, M12 | admin-api.md, events-and-messages.md |
| M14, M17 | Module `pickup`, hook `validate`, `place-order` |

## Own code, and why

What was searched and refused, with numbers, is in [research.md](research.md).

| Own code | Reason in one line |
| --- | --- |
| Mollie provider and payment table | No plugin handles an order that is not paid yet; the biggest has 33 stars |
| Provider for Algolia | Medusa's Search Module has an official way to write one, and none is ready. Synonyms, Algolia's own splitting of Dutch compound words and best-seller order fit in it ([research.md](research.md)) |
| `packages/money` | Medusa divides and rounds discounts differently, which moves cents and VAT |
| Pickup times and bookings | Medusa has none |
| Choice groups with conditions | Medusa's guide has only required text fields |
| Four price rules of packages | The guide knows one |
| Coupon use over account, email and phone | Medusa counts one attribute |
| Points history | The official example stores one total, without expiry or pending points |
| Cancel, refund and order steps around Medusa's | Medusa cancels also when the refund failed, and has no kitchen states |
| VAT provider | Medusa's rates have no start date |
| Safety nets after a failed event | Medusa's bus tries an event once, or as often as we set, and then forgets it ([events-and-messages.md](contracts/events-and-messages.md#when-a-listener-fails)) |
| Putting a wrong step right | Medusa has no action for it, and our states, cash and points are ours |
| Tax report and amount rows | Medusa's refunds have no VAT, and it has no report |
| Roles and action log | Medusa's own are paid |
| Dashboard pages | Medusa has no pickup board, printing, reports, requests or points. Its own screens for price lists are used, with widgets for what they lack, and its pages for promotions with our list and form in them; the plans of P10 and P21 give the reason per screen |
| Telegram commands and cards | The rules are this shop's; grammY does the transport |
| Print queue | The connector in the shop must keep working unchanged |
| Lettermint, Bird, sign-in link and old-password providers | Thin; Medusa has none for them |
| Versions of dishes and packages | Medusa keeps none, and FR-055 asks to restore |
| Page blocks, menu designs, drawings | The shop's own design |

## Not proven yet

| Point | Known already | Checked in | If it fails |
| --- | --- | --- | --- |
| Everything with money | Read from source | Final round, first | The fix stays in `packages/money` or module `payments` |
| Moving the data and back | Worked with invented orders, to the cent | The rehearsals | The script is fixed, and the move starts again from empty |
| Staff sign-in for Payload | Worked, with the way in content.md | Final round | |
| Print connector | Printed once, `uncertain` after a stop, wrong key refused | Final round | Our route changes, never the connector |
| Page addresses with a slash next to machine addresses without | Not finished | Final round, and visible at once when the site is started | `proxy.ts` handles the machine addresses itself |
| WebKit (Safari) in the browser tests | Playwright with Chromium ran on Bun; WebKit was not confirmed | Final round, at the first browser test | The lead walks through the same 14 flows by hand in Safari on a real iPhone and a Mac, and writes the result per flow in the report |
| Dokploy: the order "stop first", going back by itself, starting again after a normal stop, and running a command through its API | Read in its documentation and in the source of 0.32.0; nothing was run | Final round, part 13 | Our release script stops, starts and goes back itself, step by step |
| From `test` to `live`, with the first release | Text only | Final round, part 13, with invented data and the keys of test accounts; the same steps without the change in both rehearsals | The step is fixed and practised again before the owner gives the date |
| Restart button and `restart-watch.ts` | Text only | Final round, part 13 | Restarting through Dokploy's own panel, by the lead |
| A photo above 10 MB through the site | Read: Next.js cuts it off only where a proxy runs | Final round, with a photo of 19 MB | `experimental.proxyClientMaxBodySize` goes to 21 MB |
| pgBackRest: a scratch restore that sends nothing back | Read: `--archive-mode=off` is an option of its `restore` command | Final round, with the restore test | The scratch database starts with `archive_mode=off` in its own settings file |
| Design in Tailwind | Theme made from the current values; no page compared yet | The owner looks at pages as they finish | The theme is adjusted |
| Server: memory, load, bad version, restore | Nothing on Linux yet | Final round | Limits are changed; a larger server is the owner's choice |

## What only the owner can give

Asked once, together (L005). Nothing else is a question to the owner.

**At the go, in writing.** All four are answered with yes, on 26 and 27 December 2026 (C39, C42). They are not asked again.

| # | Question | What we advise |
| --- | --- | --- |
| 1 | In three cases an amount is not the same as today. **One:** a package with a discount in percent is sometimes 1 cent cheaper, because half a cent is always rounded in favour of the customer. Example: Soup and Mint tea with 10% off costs €7.61 today and €7.60 in the new shop. **Two:** in rare orders the VAT is divided differently over 9% and 21%, mostly by a few cents and sometimes by more than 30. The customer pays the same. Example orders 84 and 85 show it. The old shop puts the VAT at the wrong rate there. **Three:** when discounts take off nearly the whole price, the amount to pay can differ, mostly by 1 cent: in 23 of about 3,800 orders made at random, once by 41 cents. The exact amounts are in [differences.md](differences.md). Is this good? | Yes |
| 2 | The lines with **Your choice** in [differences.md](differences.md): do you want one of them differently? | As written. No answer means as written |
| 3 | Six packages and nine parts of Medusa, Payload and shadcn are young or little used. The complete list with the reason per package is in [research.md](research.md#every-young-or-little-used-package-c3). One yes for the whole list? | Yes. Most are the makers' own packages for services you chose |
| 4 | Uptime Kuma, the program that watches the shop, is ready made and runs on Node.js, in its own container on your second server. Everything of the shop itself runs on Bun. May it stay? | Yes. It is no part of the shop, and it is the most used one. Otherwise we write a small check ourselves |

**Later, each before its moment.**

| # | What | Needed before |
| --- | --- | --- |
| 5 | The bookkeeper's three answers: the date for VAT, VAT on deposits, receipt or invoice | The money part is finished, if possible. Until then today's rules count |
| 6 | The shop's VAT number | The first rehearsal, because every receipt shows it |
| 7 | Nothing: no accounts at Bird and Postcode.eu (C45). Both parts are off without a key | |
| 8 | Nothing for Google, as long as today's connection works in the rehearsal: it has every permission, and the new return address for customers was added on 27 December 2026. If Google refuses it, connect once more | The first rehearsal. The evening takes the connection over |
| 9 | The word for putting the code on GitHub, for the test round, for working on the server and with DNS, for a copy of the live data, for the date of the switch, for the one real order on the evening, and for every deploy | Each of these steps |

## Verification and Acceptance

[quickstart.md](quickstart.md) has every check, in two groups: what may be started while building, and the one round at the end. Nothing in this plan has been run as code; it was read from the source of Medusa 2.25.5, except what research.md, section 4, says was run.

## Complexity Tracking

| Decision | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Two databases | Medusa and Payload each change their own tables | One database makes every update of one a risk for the other |
| Order first, payment after | A payment must never exist without an order | Paying first loses money when making the order fails |
| Own amount rows next to Medusa's totals | Medusa calculates totals again at every read, without VAT per refund | Reports from Medusa's totals can change afterwards and differ by cents |
| `web` between Mollie, Telegram, the printer and Medusa | The addresses must stay on the shop's own address without a redirect | Opening Medusa to the internet makes more of it reachable |
| A container only for PDF and images | Chromium needs memory in bursts and must not touch the shop | Inside the worker it can stop messages and jobs |
