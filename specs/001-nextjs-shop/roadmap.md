# Roadmap: New Minomarkt Shop

**Plan**: [plan.md](plan.md) | **Every line and its part**: [coverage.md](coverage.md)

This file divides the shop into parts. It is not a list of phases: **all parts are needed before the switch** (C1, C12). Each part gets its own folder in `specs/` with a short spec that points here, a plan, checklists and tasks.

## Rules

- A requirement and an inventory line belong to exactly one part, the one that must finish it. Other parts may help; the contracts say how.
- **Two branches.** The lead merges every branch into `nextjs-shop-build` as soon as it is read. A wait is met when the task is merged **there**. `nextjs-shop` gets what is in `nextjs-shop-build` for the first time after the last reading of the money part (P02-T062), and from then on after every merge (L051). No part waits for that step. Without the first branch every part that uses the money part would stand still until that reading.
- A task starts when the tasks it waits for are merged into `nextjs-shop-build`. It waits for nothing else. The table "Exact waits" is precise to the task and wins over words such as "P02", "Foundation" or "all tasks wait for" in the files of the parts.
- The amounts of P02 (T014 to T017) are used by other parts only after the second reader has read them (P02-T021). For everything else of P02 no part waits for its last reading (T061, T062). A finding of that reading is changed in every user of it in the same merge, before anything goes to `nextjs-shop`.
- Calling an address or a function that a contract or plan fixes needs no wait. Only seeing the page with real answers does.
- A part writes its own unit and browser tests, and runs none.
- A part that finds something missing in a contract stops, tells the lead, and goes on when the contract is changed.
- A part is finished when all its lines in coverage.md are built, its pages can be seen on the local shop, and the lead has read and merged it.

## Foundation

| Part | Folder | Builds | Waits for |
| --- | --- | --- | --- |
| P01 Base | `002-base` | Folder, Bun workspaces, rules, local start with invented data, images, the render service, `infra/` for the local start | |
| P02 Money | `003-money` | `packages/shared`, `packages/money`, 112 example carts, all modules with their tables, hooks, cart workflows, Mollie, place, pay, cancel, refund, change, order steps, VAT by date with `set-vat-rate`, and the one script that sets up every shop | P01. It merges its types and tables first and calls the functions of P03 and P04 by the paths in their plans, without waiting for them |
| P03 Access | `004-access` | Lists of open routes with the size of a body, the check of a customer on every address, roles, confirmations, action log, limits, store of settings with versions and encryption | P01, tables of P02 |
| P04 Messages base | `005-messages-base` | `queueMessage`, providers for mail, SMS and Telegram, jobs, events, the job `outside-copies`, live connection | P01, tables of P02, store of settings of P03 |
| P05 Design base | `006-design-base` | Tailwind theme, fonts, `PageBase` for the site and the checkout, all shadcn parts, header, footer, toasts, drawings and motion | P01; footer and layout also P06 |
| P06 Content base | `007-content-base` | Payload with collections, folders, sign-in, `server/shop.ts`, `server/content.ts`, `server/session.ts`, cache and refresh, `replace-photo` | P01; for looking at the sign-in P03 |

## Parts side by side

| Part | Folder | Builds | Waits for |
| --- | --- | --- | --- |
| P10 Catalogue | `010-catalogue` | Dashboard pages and widgets for dishes, terms, choices, packages, offers, stock, availability, versions, import and export | P02, P03, P06 |
| P11 Menu and dish | `011-menu` | Menu, categories, allergen and ingredient pages, filters, dish page and window, packages, allergen warnings, the menu card on `/menu/` | P02, P03, P05, P06, P15-T008 |
| P12 Cart | `012-cart` | Cart, limits, coupon, points, welcome offer, extras, undo, joining at sign-in | P02, P03, P05, P06, group A of P11 (T001 to T015) |
| P13 Checkout and order page | `013-checkout` | Details, pickup time, paying, private order page, paying again, legal information | P02, P03, P04, P05, P06, P14-T030 |
| P14 Account | `014-account` | Sign-in in all ways, account pages, addresses, order again, saved dishes, claiming orders, own privacy, asking once for consent for allergens that moved, making an account with a sign-in link for an order that carries that mark | P02, P03, P04, P05, P06, P13-T013 |
| P15 Search | `015-search` | Algolia with synonyms and best-seller order, search window and page, fallback | P02, P03, P05, P06, group A of P11 |
| P16 Orders for staff | `016-staff-orders` | Pickup board, order page, steps, delay, move, days, refund, enter and change | P02, P03, P04, P20-T015 |
| P17 Telegram | `017-telegram` | All commands, cards, topics, alerts in chat, menus | P02, P03, P04 |
| P18 Printing and receipts | `018-printing` | Queue, stations, connector's addresses, receipt, invoice, print page | P02, P03, P04, P05, P01-T007 |
| P19 Reports and VAT | `019-reports` | All figures, morning and evening report, tax report, comparison with Mollie, files, Google's figures | P02, P03, P04, P27-T001 |
| P20 Mail and SMS texts | `020-messages` | Every mail, SMS and its moment and conditions, reminders, review requests, test sending | P02, P04, P05 |
| P21 Customers for staff | `021-customers` | Finding customers, points, coupons, reviews, privacy requests, erasing | P02, P03, P04 |
| P22 Requests and newsletter | `022-requests` | Catering, contact and newsletter forms, spam check, handling by staff, Brevo | P02, P03, P04, P05, P06 |
| P23 Pages | `023-pages` | All page blocks and pages: home, shop, catering, about, contact, articles, questions, legal, errors | P05, P06; per page P02, P11, P13, P15, P22, P24, P25, P26 |
| P24 Menu designs | `024-menu-designs` | Six designs for TV and print, their settings and files; the page block of the menu book, which shows the card of P11 | P02, P05, P06, P01-T007, group C of P11 |
| P25 Being found | `025-findability` | Titles, structured data, sitemap, redirects, old addresses, feeds, text for AI services | P06, P11, P10-T004 |
| P26 Cookies and measuring | `026-measuring` | Cookie notice, Tag Manager, browser and server events, order origin, map permission, "half a card in view" | P02, P03, P04, P05, P06 |
| P27 Google services | `027-google` | Google menu, Merchant Center, connection with Google | P02, P03, P04, P06, P24-T002 |
| P28 Settings and status | `028-settings` | Settings pages, staff, log, status of jobs and connections, the block "Snelheidsmeting", the owner's own test order, tools | P03, P04; the commands (T032 to T037) also the parts whose work they start |
| P29 Running | `029-running` | Backup and restore, watching, error reports, the first release, release and way back, what the staff address lets through, search for secrets, clean-up of old data | T001 to T004 and T021 nothing; the rest P01, P04 and per task more |
| P30 Moving the data | `030-data-move` | The lead's throwaway scripts, what is taken over from the prepared shop, rehearsals, comparison, way back | Tables of P02, fields of P06, and the saving of P03, P10 and P14 |

The final round and the evening of the switch are in the overall `tasks.md` of this folder.

## What a part's folder holds

| File | Holds |
| --- | --- |
| `spec.md` | Short: what the part does for customers and staff, its lines from coverage.md, its scenarios with "given, when, then", its edge cases. It points to the overall spec and never repeats or changes a rule |
| `plan.md` | The files it makes, what it uses from Medusa, Payload and shadcn first, which contracts it follows, own code with its reason, how each of its limits and faults is handled |
| `tasks.md` | Numbered tasks, `P11-T001` and on. Each names its files, its lines from coverage.md, what it waits for, and when it is done. Tasks with `[P]` can run side by side. Test tasks stand next to the code they test |
| `checklists/<subject>.md` | Questions that check whether the spec is complete and clear, per subject that matters for the part, such as money, access, design, privacy |

Rules for these files: every line of the part in coverage.md is in at least one task, by its exact name; no file of another part is in a task; no "later", "optional", "if there is time" or "for now"; no task that runs a test, lint, format, type check or build; a gap in a contract is reported to the lead and not solved inside the part. The private examples in the project's `trials/` folder may be used as a start.

## Files with one owner

Two parts never change the same file. The first column belongs to the second; the others do what the third says.

| File | Owner | Others |
| --- | --- | --- |
| `middlewares.ts`, `api/rules/index.ts`, `ADMIN_RULES` | P03 | Each part has an own file with its rules in `api/rules/`. P03 makes it empty, then it belongs to the part |
| `packages/shared/src/limits.ts` | P03 | Ask the lead for a new limit |
| `packages/shared/src/mode.ts` | P01 | Every call to the outside asks `mayLeave` |
| Rest of `packages/shared`, `packages/money`, hooks, the list of modules | P02 | Ask the lead |
| Service of a module whose tables P02 makes | `staff` and the settings of `system` P03, `documents` and `printing` P18, `reviews` P21, `requests` P22, `people` P14, `telegram` P17 | P02 makes the tables and an empty service, and does not touch them after its first merge |
| `medusa-config.ts`, `proxy.ts`, `next.config.ts`, `turbo.json`, every `package.json` after P01-T003, `bun.lock` | Lead | A part hands over the exact lines. P02, P04, P05, P18 and P29 fill the `package.json` of their own package once, at their first task |
| `app/(site)/layout.tsx`, `app/(site)/slots.tsx`, `components/frame/page-base.tsx` | P05; after its merge the lead | Each part gives its piece for a named place. Through `PageBase` a place counts for the site and the checkout. The place `early` is the first script (P26), `providers` stands around all pages, for the visitor (P11) and the cart (P12) |
| `app/(checkout)/layout.tsx` | P13 | Only `PageBase` with the frame of the checkout; no place is named there |
| `app/(site)/page.tsx` | P01 makes an empty one, then P23 | |
| `server/shop.ts`, `server/content.ts`, `server/session.ts` | P06 | Used by all pages. P14 is the only one that writes the session |
| `payload.config.ts`, list maker, Payload's migrations | P06; migrations the lead | Blocks, globals, plugins and designs are one file each in a folder |
| `packages/emails` | P04; `src/layout`, `src/lib`, `src/samples` and `src/messages` P20; `src/chat` P17 | Queue by the name of the message |
| `packages/observing` | P29 | Every program starts it. P28's block "Snelheidsmeting" uses its functions for measuring |
| `packages/theme` | P05 | Ask the lead for a new value |
| `apps/render` | P01 | Used by P18, P19 and P24 |
| `infra/` | P01: `local`, `docker` with `restart-watch.ts`, `redis`, `start-data`, `final-round`; P29: the rest, and `docker/postgres.Dockerfile` | |
| `apps/medusa/src/start-data/` | 010 to 099 P01; 110 to 149, the catalogue with choices, packages and coupons, P10; 150 and on, the orders, P02 | P02 needs the dishes for its orders, so P02-T056 waits for P10-T028 |
| `scripts/shop/` | P28 | `mails.ts` belongs to P20 |
| `components/problem-text/` | One file per part in the folder: P12, P13, P14 | P11 uses the file of P12 |
| Dish card, price, availability badge, choice window, menu card | P11 | Used from `features/menu` |
| `features/measuring`, `features/consent`, `components/map` | P26 | Used by P11 to P15, P22 and P23. "Half a card in view" and the cookie `mino_algolia_attribution` are P26's; P11 calls the first, P15 sends the two events of Algolia. Private pages are opened and left with a full load, through `openPrivatePage` |
| `lib/google` | P27 | P19 asks `googleClient` for its permission. Each of the four permissions works on its own, and P28 shows them apart |
| The safety net after a failed event | Each part, in its own job | The list is the table "When a listener fails" in events-and-messages.md |
| Job `outside-copies` | P04 | One file per service: P15, P22, P26 and P27 |
| Account and order page frames | P14, P13 | Parts put their own section in it |
| Dashboard texts in Dutch | Each part, own file in `admin/i18n/` | P03 makes them empty |
| Widgets on Medusa's order page | P16 | Printing (P18) and messages (P20) deliver a section |
| Widgets on Medusa's customer page | P21 | |
| The two legal texts and the list of services in them | P29-T021 | The cookie notice and the cookie list are P26's. Both say "je" |
| `.github/workflows/` | P01 `shop-images.yml`; P29 the others; the old deploy P30 | |

## Exact waits

"All" is what every task of the part needs. The rows below it are what one task needs on top. Waits inside a part are in its own `tasks.md`. A number with L is a task of the lead in [tasks.md](tasks.md). A script made this table from the task files on 26 December 2026, after the repairs of the reviews: every task here exists, every wait of a task on another part is here, and all waits together have no circle.

The browser tests of every part need P01-T018. The evening and the rehearsals (P30-T027, T028 and T030 to T035) are in [tasks.md](tasks.md).

| Task | Waits for |
| --- | --- |
| **P01 Base**, all | Nothing |
| **P02 Money**, all | P01-T003 |
| P02-T006 to T010 | P01-T005 |
| P02-T042 | P03-T005 |
| P02-T056 | P01-T012, T013; P10-T028 |
| P02-T057 | P01-T013, T017 |
| P02-T060 | P01-T019 |
| **P03 Access**, all | P01-T005 |
| P03-T001 | P02-T001 |
| P03-T002 to T004, T012, T019 | P02-T010 |
| P03-T020, T027 | P02-T009 |
| P03-T022 | P02-T004, T010 |
| **P04 Messages base**, all | P01-T003, T005 |
| P04-T002 | P02-T001, T003, T010; P03-T022 |
| P04-T003, T004 | P03-T022 |
| P04-T006, T007 | P02-T010; P03-T022 |
| P04-T008 | P03-T005 |
| P04-T009 | P02-T003 |
| P04-T011 | P03-T004, T005 |
| **P05 Design base**, all | P01-T003, T006 |
| P05-T028 | P06-T002, T006, T010 |
| P05-T029 | P06-T017 |
| P05-T032 | L008 |
| **P06 Content base**, all | P01-T006, T009 |
| P06-T009 | P03-T005, T023 |
| P06-T016 | P02-T002, T004 |
| P06-T024 | P01-T018; P03-T017 |
| **P10 Catalogue**, all | P02-T001 to T011, T026, T036; P03-T005, T007, T012, T013, T023 |
| P10-T017 | P06-T001 |
| P10-T018 | P06-T006 |
| **P11 Menu and dish**, all | P02-T001 to T006 |
| P11-T002 | P02-T014, T021, T026, T036 |
| P11-T003 | P03-T005, T007 |
| P11-T004 | P06-T016 |
| P11-T005 | P02-T015, T021; P05-T004 to T009 |
| P11-T006, T007, T011 | P05-T004 to T009 |
| P11-T008 | P05-T011, T014 |
| P11-T009 | P05-T020 |
| P11-T012 | P05-T007 |
| P11-T015 | P05-T010 |
| P11-T020 | P05-T021, T026; P06-T017; P15-T008 |
| P11-T021 | P06-T011 |
| P11-T024 | P06-T018 |
| P11-T028 | P15-T008 |
| P11-T035 | P02-T009; P03-T005 |
| P11-T036 | P04-T002 |
| P11-T038 | P26-T001, T002 |
| P11-T040 | P01-T018; P05-T029; P12-T012 |
| **P12 Cart**, all | P02-T025, T027 to T031 |
| P12-T003 | P02-T063; P03-T005, T008 |
| P12-T009 | P06-T016 |
| P12-T012 | P11-T001 |
| P12-T013 | P05-T024 |
| P12-T014 | P05-T010 |
| P12-T016 | P05-T004 to T009; P11-T015 |
| P12-T019 to T021 | P05-T004 to T009 |
| P12-T022 | P11-T015 |
| P12-T025 | P14-T003 |
| P12-T028 | P11-T009 |
| P12-T029 | P26-T001 |
| **P13 Checkout**, all | P02-T001 to T011 |
| P13-T001 | P03-T022 |
| P13-T002 | P02-T032 |
| P13-T003 | P02-T039, T040 |
| P13-T004 | P02-T038, T046, T063 |
| P13-T005 | P02-T043, T049 |
| P13-T006 | P04-T002 |
| P13-T007 | P03-T005 |
| P13-T009 | P05-T022; P06-T016 |
| P13-T010 | P05-T006; P06-T016 |
| P13-T011 | P05-T006 |
| P13-T013 | P02-T014, T021; P05-T004 to T009 |
| P13-T014 | P05-T019, T035 |
| P13-T016 | P14-T017 |
| P13-T019 | P12-T012; P26-T001 |
| P13-T020 | P06-T011 |
| P13-T021 | P05-T004 to T009 |
| P13-T022 | P14-T030 |
| P13-T024 | P01-T018; P02-T057 |
| P13-T028 | P02-T028, T029, T031, T043, T049 |
| P13-T029 | P28-T043 |
| **P14 Account**, all | P02-T001 to T011; P03-T005, T007 |
| P14-T003 | P02-T031; P06-T004 |
| P14-T005 | P04-T002 |
| P14-T013 | P02-T034 |
| P14-T014 | P02-T028, T029 |
| P14-T015 | P03-T022 |
| P14-T017 | P05-T008, T019 |
| P14-T018 | P05-T006 |
| P14-T024 | P13-T013 |
| P14-T026 | P11-T015 |
| P14-T029 | P11-T033; P22-T013 |
| P14-T030 | P12-T012 |
| P14-T032 | P06-T011 |
| P14-T034 | P04-T007, T009 |
| **P15 Search**, all | P02-T001 to T011 |
| P15-T003 | P11-T002 |
| P15-T005 | P06-T017 |
| P15-T007 | P03-T005, T010 |
| P15-T008 | P06-T016 |
| P15-T009 | P04-T007, T009 |
| P15-T013 | P26-T005, T011 |
| P15-T014 | P05-T006, T011 |
| P15-T015 | P05-T010, T024 |
| P15-T016, T017 | P11-T015 |
| P15-T019 | P26-T001, T002 |
| **P16 Orders for staff**, all | P02-T001 to T011; P03-T005, T007, T013, T016 |
| P16-T002 | P02-T038, T046; P04-T012; P11-T037 |
| P16-T003 | P03-T003 |
| P16-T005 | P02-T032, T052 |
| P16-T007 | P02-T050 to T052, T065 |
| P16-T008 | P02-T049 |
| P16-T009 | P02-T047, T048 |
| P16-T010 | P02-T053, T054 |
| P16-T011 | P03-T015 |
| P16-T014 | P04-T011 |
| P16-T017 | P18-T017 |
| P16-T020 | P20-T015 |
| P16-T021 | P01-T018; P17-T013 |
| **P17 Telegram**, all | P02-T001 to T011; P03-T010, T012, T019 |
| P17-T004 | P04-T006 |
| P17-T012 | P04-T009; P16-T002 |
| P17-T013 | P02-T050 to T052 |
| P17-T014 | P02-T049; P18-T010 |
| P17-T016 | P16-T006 |
| P17-T017 | P16-T004 |
| P17-T018 | P16-T003 |
| P17-T019 | P02-T051 |
| P17-T020 | P10-T009 |
| P17-T021 | P19-T014, T015 |
| P17-T022 | P19-T007, T016 |
| P17-T023 | P19-T006, T011, T024 |
| P17-T024 | P19-T013 |
| P17-T025, T026 | P02-T052; P16-T005 |
| P17-T027 | P21-T001, T002, T008 |
| P17-T028 | P21-T012, T013 |
| P17-T029 | P18-T009, T010 |
| P17-T030 | P22-T007, T008 |
| P17-T031 | P28-T021, T025, T026, T028 |
| P17-T032 | P20-T001 |
| P17-T036 | P02-T055 |
| P17-T037 | P21-T015 |
| **P18 Printing**, all | P02-T001 to T011; P03-T005 |
| P18-T002 | P02-T014, T021 |
| P18-T004 | P05-T001 |
| P18-T009 | P01-T007 |
| P18-T010 | P02-T038; P03-T020 |
| P18-T011 | P03-T020 |
| P18-T012 | P04-T007, T009 |
| P18-T014 | P03-T013 |
| P18-T018 | P05-T005; P13-T004 |
| P18-T019 | P01-T014, T018 |
| **P19 Reports**, all | P02-T001 to T011; P03-T005 |
| P19-T003 | P02-T038, T046 |
| P19-T008 | P04-T002, T007 |
| P19-T009, T010 | P27-T001 |
| P19-T020 | P02-T036 |
| P19-T023 | P02-T045 |
| P19-T024 | P01-T007; P03-T021 |
| P19-T026, T027 | P03-T013, T016 |
| P19-T028 | P01-T018 |
| P19-T030 | P02-T025; P03-T013, T016 |
| **P20 Mail and SMS**, all | P04-T001 |
| P20-T001 | P03-T005 |
| P20-T002 | P05-T001 |
| P20-T005 | P02-T046, T047, T049 |
| P20-T006 | P18-T007 |
| P20-T012 | P02-T038, T052; P04-T007 |
| P20-T013 | P01-T018; P02-T051; P04-T007 |
| P20-T014 | P01-T018; P02-T036; P10-T008 |
| P20-T015 | P01-T018; P03-T013; P16-T002 |
| P20-T016 | P04-T003 |
| P20-T018 | P01-T015 |
| P20-T019 | P01-T018 |
| **P21 Customers**, all | P02-T001 to T011; P03-T003, T005 |
| P21-T004 | P03-T013 |
| P21-T006 | P04-T002; P14-T003, T008, T009 |
| P21-T008 | P02-T034 |
| P21-T009 | P02-T034; P04-T007 |
| P21-T010 | P02-T055; P04-T009 |
| P21-T012 | P02-T033 |
| P21-T015 | P11-T035 |
| P21-T017 | P14-T016; P22-T016 |
| P21-T019 | P04-T002 |
| P21-T021 | P01-T018 |
| P21-T023 | P03-T013; P14-T013 |
| **P22 Requests**, all | P02-T001 to T011; P03-T005, T010 |
| P22-T003 | P04-T002; P20-T001 |
| P22-T004 | P05-T006; P06-T016; P26-T001 |
| P22-T006 | P06-T011 |
| P22-T009 | P03-T013 |
| P22-T011 | P04-T007 |
| P22-T013 | P14-T011 |
| P22-T014 | P02-T051; P04-T009 |
| P22-T015 | P20-T010 |
| P22-T017 | P01-T018 |
| **P23 Pages**, all | P05-T004 to T009, T014 |
| P23-T001 | P06-T002, T011, T017, T018 |
| P23-T011 | P03-T022 |
| P23-T012 | P05-T029 |
| P23-T014, T028 | P11-T003 |
| P23-T015 | P11-T015; P26-T001 |
| P23-T017, T018 | P13-T009; P26-T013 |
| P23-T021 | P22-T004 |
| P23-T022 | P22-T004 to T006 |
| P23-T023 | P22-T006 |
| P23-T025 | P15-T008 |
| P23-T029 | P11-T008 |
| P23-T030 | P24-T002 |
| P23-T031 | P26-T007 |
| P23-T032 | P06-T021 |
| P23-T033 | P11-T003; P15-T015 |
| P23-T034 | P25-T009, T010, T013 |
| P23-T037 | P11-T042; P12-T032; P13-T026; P14-T033; P15-T021; P24-T026; P26-T020 |
| **P24 Menu designs**, all | P05-T004; P06-T010 |
| P24-T001 | P06-T014 |
| P24-T002 | P11-T026, T029 |
| P24-T005 | P06-T016; P11-T002 |
| P24-T006 | P05-T001 |
| P24-T021 | P01-T007; P03-T008 |
| **P25 Being found**, all | P06-T010 |
| P25-T001 | P06-T015 |
| P25-T002, T008 | P06-T017 |
| P25-T004 | P06-T011, T015 |
| P25-T005 | P04-T007; P10-T004 |
| P25-T006 | P06-T006 |
| P25-T010 | P11-T002 |
| P25-T012 | P11-T003, T034 |
| P25-T013 | P11-T026 |
| P25-T018 | L002, L003 |
| **P26 Measuring**, all | P01-T006; P02-T002 |
| P26-T006 | P05-T004 to T009 |
| P26-T007 | P05-T006; P06-T011 |
| P26-T008 | P05-T029 |
| P26-T013 | P05-T009, T010; P06-T011 |
| P26-T015 | P03-T022 |
| P26-T016 | P02-T038, T051; P04-T007, T009 |
| P26-T017 | P02-T038; P04-T007, T009 |
| P26-T018 | P02-T008; P20-T013 |
| P26-T020 | P01-T018 |
| **P27 Google**, all | P02-T001 to T011; P03-T022 |
| P27-T002 | P03-T005, T007 |
| P27-T004 | P06-T017; P24-T002 |
| P27-T005 | P11-T002 |
| P27-T006 | P04-T007, T009 |
| P27-T008 | P11-T002; L004 |
| P27-T009 | P10-T004 |
| P27-T010 | P01-T018 |
| **P28 Settings**, all | P03-T013, T023 |
| P28-T011 | P02-T052; P16-T005 |
| P28-T018 | P27-T002, T003 |
| P28-T019 | P20-T001 |
| P28-T020 | P02-T052 |
| P28-T021 | P06-T019 |
| P28-T022 | P03-T014; P04-T002, T007 |
| P28-T029 | P04-T012 |
| P28-T031 | P04-T007, T012 |
| P28-T032 | P10-T007 to T009; P15-T006, T011 |
| P28-T033 | P02-T052; P16-T002, T004; P17-T022; P18-T010; P20-T012, T013 |
| P28-T034 | P19-T013, T019; P21-T002, T008, T009, T013, T015; P22-T008, T015 |
| P28-T035 | P17-T022; P19-T007, T011, T014; P20-T018; P27-T006 |
| P28-T036 | P17-T011, T014, T020 to T025, T029 to T031 |
| P28-T037 | P06-T006, T017; P23-T031 |
| P28-T039 | P01-T018; P11-T020; P12-T023; P13-T020; P16-T014 |
| P28-T044 | P29-T022 |
| **P29 Running**, all | Nothing |
| P29-T005 | P01-T009 |
| P29-T008 | P02-T045; P04-T002 |
| P29-T009 | P04-T002, T007 |
| P29-T010 | P01-T003; P03-T022 |
| P29-T011 | P01-T005 to T007 |
| P29-T013 | P01-T007; P11-T031; P12-T023; P13-T020 |
| P29-T015 | P01-T022 |
| P29-T017 | P01-T023 |
| P29-T018 | P02-T008; P04-T007 |
| P29-T020 | P04-T010; P06-T022; P17-T015; P18-T006 |
| P29-T024 | P01-T004, T017, T018; P02-T057; P04-T013; P15-T009; P17-T004; P22-T010; P26-T016; P27-T001 |
| **P30 Data move**, all | Nothing |
| P30-T002 | P01-T005, T009; P02-T001 to T013; P06-T017 |
| P30-T004 | P03-T023 |
| P30-T006 | P10-T003; L004 |
| P30-T008 | P10-T006, T012 |
| P30-T009 | P29-T021 |
| P30-T011 | P14-T001, T002 |
| P30-T025 | P28-T043; P29-T016 |
| P30-T026 | P03-T023; P04-T002; L005 |
| P30-T029 | P29-T026 |

## Merging first

These are read and merged into `nextjs-shop-build` before everything else, one by one, because most other work hangs on them. The number is how many parts use the task directly.

| Order | Tasks | Why |
| --- | --- | --- |
| 1 | P01-T001, T003 to T006 | Nothing can be started or imported before |
| 2 | P02-T001 to T011, with T013 and T063 | Types and tables: used by 15 parts |
| 3 | P03-T001, T005, T007, T010, T022, T027 | Own rules file, open addresses, limits, settings: 14 parts |
| 4 | P04-T001, then P20-T001 | Every message kind, so other parts can queue. P20-T001 also has the rules of its addresses, so it comes after P03-T005 |
| 5 | P26-T001 | The event functions, called from every page |
| 6 | P27-T001 | Google's client, for P19 |
| 7 | P05-T004 to T009, then T010 and T035 | The shadcn parts in our look: every screen. Then the messages and the base of both layouts |
| 8 | P06-T010, T011, T016, T017 | Fields, pages, and the two doors to Medusa and Payload |
| 9 | P02-T014 to T017, after the second reader (T021) | Amounts |
| 10 | P11-T001 to T015 (group A) | Cards and windows for P12, P13, P14, P15 and P23 |
| 11 | P15-T008 | The search function for P11 and P23 |
| 12 | P04-T002, T007, T009 | Queue, jobs and events: 9 parts |
| 13 | P02-T038, T046, T064, T047, T049, T051, T052 | State, refunds, cancel, handing over, moving |
| 14 | P12-T012 | The cart on every page |

## At most 20 agents, wave by wave

The lead works next to them: merging, the shared files and P30. A wave starts when its gate is merged into `nextjs-shop-build`. An agent whose task still waits takes the next task of the same part that does not, and otherwise the open task with the longest road behind it.

| Wave | Gate | Agents | Total |
| --- | --- | --- | --- |
| 1 | None | P01 four; P29 up to three (T001 to T004 and T021, before anything is pushed); P02 one, as soon as P01-T003 is merged | 5 to 8 |
| 2 | P01-T001, T003 to T006 | P02 four; P01, P03 and P05 three each; P04 and P26 two each; P06 one; P20 one (T001, SMS, layout); P29 one, who is also the second reader of P02 (T021) | 20 |
| 3 | Merges 2, 3 and 7 above | P02 four; P05, P06 and P11 two each (P11 its group A); P03, P10, P13, P14, P15, P18, P19, P22 and P24 one each; P29 one, also the second reader | 20 |
| 4 | Third merge of P02 (T012, T022 to T037, T055), merges 8, 10 and 12 | P02, P11, P12, P14 and P19 two each; P10, P13, P15, P16, P17, P18, P20, P23 and P28 one each; P21 with P22 one. What is left of P03 to P06, P24, P26 and P29 goes to the first who is free | 20 |
| 5 | Fourth merge of P02 (T038 to T054, T064, T065) | Whoever is free takes a group of the largest open part. P28 gets at least three: it has the most tasks and otherwise ends alone. Then P17, P23, P25, P10, P11, P20 and P27; the second reader of P02 (T061) one, who wrote none of it | 20 |
| 6 | Every part merged, and `nextjs-shop` equal to `nextjs-shop-build` | Nobody builds. The lead's joining work, then the one test round ([tasks.md](tasks.md)) | 20 in the round |

Whoever finishes early reads another part's work against its lines in coverage.md, or takes over a group of tasks.

**How long it is.** Without P30 there are 739 building tasks. With 20 agents that is at least 37 rounds of one task each. A calculation that always gives the longest road first, with at most four agents in one part, needs 42. From round 5 on there are always more open tasks than agents, until the last rounds. So the amount of work decides the length, not the waits; the longest chain is 22 tasks.

## Critical path

Counted in tasks that must follow each other, from the waits above, on 26 December 2026. Whoever has a task of the first three does it before anything else.

| Chain | Tasks | Road |
| --- | --- | --- |
| Cart to the last look at the pages | 22 | P01-T001, T003; P02-T001, T002, T014, T015, T016, T022, T028, T029, T031; P12-T001, T004, T009, T012, T016, T017, T018, T023, T024, T032; P23-T037 |
| Cart to the guide of running | 22 | P01-T001, T003; P02-T001, T002, T014, T015, T016, T022, T028, T029, T031; P12-T001, T004, T009, T012, T016, T017, T018, T023; P29-T013, T014, T026 |
| The way back and the written evening (lead) | 22 | P01-T001, T003, T004, T005; P02-T010; P03-T002, T003, T004, T012, T013; P10-T001, T002, T003, T012; P30-T008, T011, T012, T013, T014, T021, T023, T025 |
| Tax report | 21 | P01-T001, T003; P02-T001, T002, T014, T015, T016, T017, T055, T038, T039, T040, T041, T042, T045; P19-T023, T025, T027, T030, T028, T029 |
| Early run of the data move (lead) | 21 | P01-T001, T003, T004, T005; P02-T010; P03-T002, T003, T004, T012, T013; P10-T001, T002, T003, T012; P30-T008, T011, T012, T013, T014, T020, T026 |
| Menu to Google | 21 | P01-T001, T003; P02-T001, T002, T014, T015, T016, T017, T021; P11-T005, T008, T009, T015, T026, T027, T029; P24-T002; P27-T004, T006, T007, T010 |
| Money to Telegram | 19 | P01-T001, T003; P02-T001, T002, T014, T015, T016, T017, T055, T038, T046; P19-T003, T005, T006, T007; P17-T022, T023, T040, T041 |
| Money itself, with its last reading | 18 | P01-T001, T003; P02-T001, T002, T014, T015, T016, T017, T055, T038, T039, T040, T041, T042, T045, T058, T061, T062 |

The first release does not stand on a long road any more: P29-T017 is ready after 9 tasks in a row, because P29-T016 no longer waits for the finished pages.

After the last merge follow, one after the other: joining (tasks.md, L015 to L020), the test round, the two rehearsals, the evening. No part shortens that.
