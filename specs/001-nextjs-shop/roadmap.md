# Roadmap: New Minomarkt Shop

**Plan**: [plan.md](plan.md) | **Every line and its part**: [coverage.md](coverage.md)

This file divides the shop into parts. It is not a list of phases: **all parts are needed before the switch** (C1, C12). Each part gets its own folder in `specs/` with a short spec that points here, a plan, checklists and tasks.

## Rules

- A requirement and an inventory line belong to exactly one part, the one that must finish it. Other parts may help; the contracts say how.
- A part starts when the parts it waits for are merged. It waits for nothing else.
- A part writes its own unit and browser tests, and runs none.
- A part that finds something missing in a contract stops, tells the lead, and goes on when the contract is changed.
- A part is finished when all its lines in coverage.md are built, its pages can be seen on the local shop, and the lead has read and merged it.

## Foundation

| Part | Folder | Builds | Waits for |
| --- | --- | --- | --- |
| P01 Base | `002-base` | Folder, Bun workspaces, rules, local start with invented data, images, `infra/` | |
| P02 Money | `003-money` | `packages/shared`, `packages/money`, 100 example carts, all modules with their tables, hooks, cart workflows, Mollie, place, pay, cancel, refund, change, order steps, VAT by date | P01 |
| P03 Access | `004-access` | Lists of open routes, roles, confirmations, action log, limits, store of settings with versions and encryption | P01, tables of P02 |
| P04 Messages base | `005-messages-base` | `queueMessage`, providers for mail, SMS and Telegram, jobs, events, live connection | P01, tables of P02 |
| P05 Design base | `006-design-base` | Tailwind theme, fonts, all shadcn parts, header, footer, toasts, drawings and motion | P01 |
| P06 Content base | `007-content-base` | Payload with collections, folders, sign-in, `server/shop.ts`, `server/content.ts`, cache and refresh | P01, P03 |

## Parts side by side

| Part | Folder | Builds | Waits for |
| --- | --- | --- | --- |
| P10 Catalogue | `010-catalogue` | Dashboard pages and widgets for dishes, terms, choices, packages, offers, stock, availability, versions, import and export | P02, P03, P06 |
| P11 Menu and dish | `011-menu` | Menu, categories, allergen and ingredient pages, filters, dish page and window, packages, allergen warnings | P02, P05, P06 |
| P12 Cart | `012-cart` | Cart, limits, coupon, points, welcome offer, extras, undo, joining at sign-in | P02, P05 |
| P13 Checkout and order page | `013-checkout` | Details, pickup time, paying, private order page, paying again, legal information | P02, P05 |
| P14 Account | `014-account` | Sign-in in all ways, account pages, addresses, order again, saved dishes, claiming orders, own privacy | P02, P03, P05 |
| P15 Search | `015-search` | Algolia with synonyms and best-seller order, search window and page, fallback | P02, P05 |
| P16 Orders for staff | `016-staff-orders` | Pickup board, order page, steps, delay, move, days, refund, enter and change | P02, P03, P04 |
| P17 Telegram | `017-telegram` | All commands, cards, topics, alerts in chat, menus | P02, P03, P04 |
| P18 Printing and receipts | `018-printing` | Queue, stations, connector's addresses, receipt, invoice, print page | P02, P03 |
| P19 Reports and VAT | `019-reports` | All figures, morning and evening report, tax report, comparison with Mollie, files, Google's figures | P02, P03, P04 |
| P20 Mail and SMS texts | `020-messages` | Every mail, SMS and its moment and conditions, reminders, test sending | P04, P05 |
| P21 Customers for staff | `021-customers` | Finding customers, points, coupons, reviews, review requests, privacy requests, erasing | P02, P03, P04 |
| P22 Requests and newsletter | `022-requests` | Catering, contact and newsletter forms, spam check, handling by staff, Brevo | P03, P04, P05 |
| P23 Pages | `023-pages` | All page blocks and pages: home, shop, catering, about, contact, articles, questions, legal, errors | P05, P06 |
| P24 Menu designs | `024-menu-designs` | Six designs for TV and print, their settings and files, menu book | P02, P05, P06 |
| P25 Being found | `025-findability` | Titles, structured data, sitemap, redirects, old addresses, feeds, text for AI services | P06 |
| P26 Cookies and measuring | `026-measuring` | Cookie notice, Tag Manager, browser and server events, order origin, map permission | P05, P06 |
| P27 Google services | `027-google` | Google menu, Merchant Center, connection with Google | P03, P04 |
| P28 Settings and status | `028-settings` | Settings pages, staff, log, status of jobs and connections, tools | P03, P04 |
| P29 Running | `029-running` | Backup and restore, watching, error reports, release and way back, search for secrets, clean-up of old data | P01, P04 |
| P30 Moving the data | `030-data-move` | The lead's throwaway scripts, rehearsals, comparison, way back | Tables of P02 to P06 |

The final round and the evening of the switch are in the overall `tasks.md` of this folder.

## What a part's folder holds

| File | Holds |
| --- | --- |
| `spec.md` | Short: what the part does for customers and staff, its lines from coverage.md, its scenarios with "given, when, then", its edge cases. It points to the overall spec and never repeats or changes a rule |
| `plan.md` | The files it makes, what it uses from Medusa, Payload and shadcn first, which contracts it follows, own code with its reason, how each of its limits and faults is handled |
| `tasks.md` | Numbered tasks, `P11-T001` and on. Each names its files, its lines from coverage.md, what it waits for, and when it is done. Tasks with `[P]` can run side by side. Test tasks stand next to the code they test |
| `checklists/<subject>.md` | Questions that check whether the spec is complete and clear, per subject that matters for the part, such as money, access, design, privacy |

Rules for these files: every line of the part in coverage.md is in at least one task, by its exact name; no file of another part is in a task; no "later", "optional", "if there is time" or "for now"; no task that runs a test, lint, format, type check or build; a gap in a contract is reported to the lead and not solved inside the part. The private examples in the project's `trials/` folder may be used as a start.

## Files that more than one part would touch

| File | Owner | Others |
| --- | --- | --- |
| `middlewares.ts`, `ADMIN_RULES`, limits | P03 | Each part has an own file with its rules in `api/rules/` |
| `medusa-config.ts`, `proxy.ts`, `turbo.json`, packages | Lead | Ask the lead |
| `packages/shared`, `packages/money`, hooks | P02 | Ask the lead |
| Dish card, price, availability badge | P11 | Used from `features/menu` |
| Choice window | P11 | Used by P12 and P14 |
| Account and order page frames | P14, P13 | Parts put their own section in it |
| Dashboard texts in Dutch | Each part, own file in `admin/i18n/` | |
| Widgets on Medusa's order page | P16 | Printing (P18) and messages (P20) deliver a section |
| Widgets on Medusa's customer page | P21 | |

## At most 20 agents

The foundation runs with 6 agents, P02 with 2 of them and a second reader. After that 21 parts are ready to start. The lead does P30, so 20 agents have one part each. Whoever finishes early reads another part's work against its lines in coverage.md, or takes over a group of tasks from the largest parts: P11, P13, P16, P17, P20 and P23.
