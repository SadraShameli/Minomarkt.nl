# Technical Direction: New Minomarkt Shop

**Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

Input for `/speckit-plan`. "Decided" was chosen by the owner. "Proposed" was recommended in the conversation without an objection, and is checked in the final round (C37). Versions were read from the package registry on this date.

## Decided

| Subject | Choice |
| --- | --- |
| Framework | Next.js |
| Hosting | Dokploy |
| Shop system | **Medusa 2.25**. The most starred TypeScript shop system: 37,902 stars and 1.4 million downloads a month. Brings orders, order changes, draft orders, full and partial refunds, tax, coupons, customers, stock, export and a Dutch admin. MIT, except its Enterprise parts, which we do not use |
| CMS | Payload 3.97 for pages, articles, questions, photos and menus. Dishes, prices and stock live only in Medusa. Version 4 of Payload is a beta without a release date; move if it is stable before launch |
| Payments | Own Medusa payment provider on `@mollie/api-client`, modelled on Medusa's own Stripe provider. All Mollie plugins for Medusa have 0 to 33 stars and none handles an order that is not paid yet correctly. Mollie calls this package "in maintenance mode", but its successor is too young ([research.md](research.md)). The rules are in [money-rules.md](money-rules.md) |
| Live runtime | Bun, for Next.js with Payload, the Medusa server and the Medusa worker. The owner's choice (C26); sadra.nl already runs on it |
| Staff screens | Medusa's own dashboard in Dutch, on its own address. Dishes, stock, coupons, orders, refunds and customers are ready. What it lacks (pickup board, printing, reports, form requests, points) is added inside it as Medusa admin pages and widgets with Medusa's own components |
| Package manager | Bun, also for scripts and the live server |
| Styling | Tailwind and shadcn for every page before launch. Bootstrap and the current SCSS do not move |
| Data | Everything moves, once, by the AI lead with throwaway scripts that are not part of the shop (C36) |
| Repository | This one, on a long-lived branch until the switch |
| Launch | One switch, everything ready, target 9 January 2027. Nothing is ever dropped |
| Mail | Lettermint sends the shop's emails. A normal mailbox receives people's mail, so its MX records stay with the mailbox provider |

## Proposed

| Part | Choice | Reason |
| --- | --- | --- |
| App | Next.js 16.5, React 19.3, TypeScript, Bun workspaces and Turborepo, laid out like Medusa's own starter | Bun is the owner's choice (C26), as in the other projects. On 26 December Bun installed Medusa 2.25.5, Payload 3.97 and Next.js 16.5.3 together with Bun 1.5.0 |
| Database | One PostgreSQL 18 with a database for Medusa and one for Payload | Each system owns and migrates its own data. Version 18 is documented by the backup tool |
| Backup | Dokploy's own: both databases every hour and every night, the photos every night, to the place that the owner's other projects use. Redis saves to disk and never throws running work away | The owner wants no second server (C47). It loses at most one hour, where pgBackRest lost minutes |
| Limits, spam, secrets | rate-limiter-flexible, ALTCHA, GitHub push protection with gitleaks | Medusa limits only wrong second-step codes |
| Watching the shop | The shop's own alerts, health checks, and Dokploy's notifications | The owner wants nothing that watches from outside (C47) |
| Redis | For Medusa's sessions, events, locks and workflows | Needed by Medusa in production |
| Customer sign-in | Medusa's customer accounts with password and Google; the link by email is an own provider | One customer record, next to the orders |
| Staff sign-in | Medusa users for everything, with Medusa's built-in two-step sign-in; Payload accepts that sign-in | One account per person. Forcing the second step, and the link between Payload and Medusa, are ours |
| Checks on outside data | zod, shared by browser and server | 44,714 stars, 2 billion downloads a month |
| Customer forms | react-hook-form with zod | 44,964 stars, 292 million downloads a month |
| Customer pages | Server Components and Server Actions; the cart has a small store of its own (plan of P12, "Queue of changes") | No separate API or state library needed |
| Menu filters in the address | nuqs | 10,935 stars, 36 million downloads a month |
| Components | shadcn on Base UI, with the ready blocks first; lucide-react for icons | 131,667 stars; Base UI is shadcn's recommended base since July 2026. Its components are installed in the foundation by the list in the plan of P05, so every agent has them. That plan names each one that is left out, with the reason. Unused ones go out at the end. Brand icons come from `simple-icons` |
| Animation | CSS and Motion | Replaces the own card and motion code; only the shop's own drawings stay |
| Cookie notice | vanilla-cookieconsent, core only, with shadcn cards | 5,828 stars; remembers the choice and removes cookies |
| Maps | @vis.gl/react-google-maps | 12.9 million downloads |
| Tag Manager and order statistics | `@next/third-parties` and Medusa's Analytics Module | Official packages |
| Background work | Medusa's worker, scheduled jobs and events | Part of Medusa |
| Mail and SMS | Medusa's notification module, react-email, Lettermint's own package, and Bird's web address called directly | No limit of 100 mails a day. Bird's own package is too young. Mails are written in Tailwind through react-email's own `Tailwind`, with the values of `packages/theme` |
| Telegram | grammY with its conversations and auto-retry plugins; buttons with its own `InlineKeyboard` | Replaces most of the own transport code |
| Menu designs, PDF and image files | `puppeteer-core`, in its own container | 154.7 million downloads a month; the print connector makes its own PDF from the same HTML |
| Structured data | Next metadata, `schema-dts`, Payload SEO plugin | Replaces SmartCrawl and the own schema classes |
| Photos | Payload keeps one original without location data; `next/image` makes the sizes and AVIF | One owner of sizes. Replaces Smush and the own AVIF code |
| Dates | `date-fns` with `@date-fns/tz` | Keeps the shop's own time zone |
| Money and VAT sums | Medusa's own totals and tax lines, with discounts per line and VAT per rate saved in whole cents | Medusa does not round discounts to whole cents (issue 17630). Rules M8 to M10 in [money-rules.md](money-rules.md) |
| Settings to start | `@t3-oss/env-nextjs` | 4,029 stars, 16 million downloads a month |
| Checks, run once at the end | Vitest, Playwright with axe, k6, `bun check`, `bun lint`, `bun fmt`, Stylelint, Knip | As in sadra.nl; Medusa's own test kit needs Jest, which did not start on Bun |
| Stays | Algolia, Brevo, Mollie, Bird, Postcode.eu, Sentry, Tag Manager and GA4, Microsoft Clarity (through Tag Manager, after a yes to statistics, C31), Google customer reviews (own small script, only after a yes to marketing), Google APIs, print connector | Work today |

Left out: Payload's ecommerce plugin (beta, only Stripe listed, no refund code found), `@openprim/commerce-orders` (days old, 3 stars; refused by the owner), an own order system, Better Auth, Vendure (8,668 stars), EverShop (10,604 stars, 11,438 downloads a month), Sanity, Redux, Zustand, Three.js, Lenis and next-intl.

## What the choices mean for the plan

- **One repository.** Every push to `release` deploys the current shop. The new shop lives in the folder `shop/` on its own long-lived branch, which regularly takes over fixes from `release`. `deploy-theme.yml` ignores that folder and the spec files, and does not copy them to the live server. The old deploy stays until day 8 after the switch ([switch-plan.md](switch-plan.md)).
- **The repository is public.** Data for the move, exports and settings never enter git.
- **Rules.** The root `CLAUDE.md` demands BEM in SCSS and has WordPress rules. The new folder needs its own `CLAUDE.md` for Tailwind, with the same rules on colours, comments and types. shadcn's red "destructive" colour is replaced.
- **Who owns what.** Medusa owns dishes, prices, stock, carts, customers, orders, payments, refunds, tax and coupons. Payload owns page texts, articles, menus, the footer and every photo file (on a lasting disk of the server, with Dokploy's copy every night), and refers to a dish by its id. A dish in Medusa stores only the photo's address, chosen through a small own widget. Nothing is stored in both. Medusa also owns opening hours, closed days, pickup settings, points, reviews, form requests, print jobs, staff roles, the action log and every shop setting; Payload and the site read them. Keys the owner can change today are stored encrypted in Medusa, and environment files hold only what is needed to start.
- **Medusa first.** See the list below. The plan writes down why each piece of own code is needed.
- **Own rules as Medusa modules and workflows.** The website, the admin, Telegram and background work start the same workflows, such as cancel, refund and move pickup time.
- **Refunds.** Every refund passes Medusa's `idempotency_key`, which the Mollie provider sends on to Mollie. Mollie forgets a key after one hour, so a later retry first looks the refund up at Mollie. Cancelling, paying again, late payments and the rest follow [money-rules.md](money-rules.md).
- **Server.** Medusa runs as a server and a worker and asks for at least 2 GB of memory, next to Next.js with Payload, PostgreSQL and Redis. Bun ignores a memory limit of its own on Linux ([issue 34917](https://github.com/oven-sh/bun/issues/34917)), so each part gets a container limit with room to spare, a process limit, automatic restart and a memory alert.
- **Releases.** Dokploy builds the shop from the repository, from one compose file, as at the owner's other projects (C51). Database changes only add; removing comes one release later, so the previous version keeps working. A service of its own saves the data and another one changes the tables before the programs start. Going back is a "Revert" at GitHub that Dokploy builds. Compose stops the old programs before the new ones start, so each release closes the shop for a short time.
- **Timed work and events.** See M2, M7 and M12 in [money-rules.md](money-rules.md).
- **Staff dashboard.** Decided: Medusa's own, on a separate address, with its own sign-in. No own dashboard is built (C25). Its built-in buttons follow our roles and money rules (M11).
- **shadcn first, for the site's own screens.** Not for Medusa's or Payload's admin. Order: block, component, components together, own component with a reason. Expected use:

| Screen | From shadcn |
| --- | --- |
| Sign in, new account, forgotten password | `login` and `signup` blocks, Input OTP for the second step |
| Customer account | `sidebar` block, Tabs, Card, Item, Table, Pagination, Empty |
| Dish options | Drawer on a phone, Dialog on a computer, Radio Group, Checkbox, Field |
| Pickup time | Calendar, Toggle Group, Select |
| Cart and checkout | Sheet, Field, Input Group, Alert, Button, Spinner |
| Menu and filters | Navigation Menu, Sheet, Combobox, Checkbox, Badge |
| Packages and rows of dishes | Carousel, Card |
| Questions and page parts | Accordion, Tabs, Breadcrumb, Separator |
| Messages, waiting, removing | Toast, Skeleton, Tooltip, Alert Dialog |
| Cookie notice in steps | Card, Button, Progress |
| Contact, catering and newsletter forms | Field, Input, Textarea, Calendar, Button |
| Dish card | Card, Badge, Button |
| Order page with progress | Card, Progress, Badge |
| Error and empty pages | Empty, Button |
| Allergen warning | Alert, Badge |
| Giving review stars | Radio Group with star icons; shadcn has no rating part |
| Map | @vis.gl's map inside a Card; shadcn has no map |
| Menu book and menu board | Own designs, unique to this shop |

- **Emails.** The current designs are rebuilt with react-email in Tailwind, one shared layout with the shop's logo, colours and letter type from the same theme as the site. shadcn is not for emails: mail programs cannot show it. Lettermint sends all shop mail, Brevo only the newsletter, and the mailbox stays where people write to. Answers to shop mail go to that mailbox. The domain's mail records must name all three senders before the switch. One command shows and sends every mail as a test, as now.
- **Google ads later (C28).** Tag Manager gets the four consent signals Google asks for, with the three for advertising off until the visitor says yes to marketing. An ad tag can then be added in Tag Manager without changing the shop. Google Analytics gets no link with Google Ads: such a link would mean that all statistics need a yes first.
- **Fonts and scale.** The Tailwind theme is built from the current colour, type and spacing values, so the design stays the same.

## Medusa first, per part

Hard rule from the owner. "Guide" is an official Medusa tutorial with code that we extend instead of starting empty. The guides are made for Medusa 2.14.0, so each is first brought to 2.25.5. The plan checks each line against the installed version.

| Part | Medusa's own feature | What we still add, and why |
| --- | --- | --- |
| Dishes, categories, prices | Products, categories, price lists, admin, with its own screens where they work | Allergens, diets and deposit as linked fields: Medusa has no such fields |
| Dish choices | Products and variants as paid extras with their own price and stock; Product Builder guide | Groups, minimum and maximum, and conditions: the guide has only required text fields and extras with amount 1 |
| Packages | Bundled Products guide, promotions | The four price rules |
| Coupons | Promotions and campaigns, with Medusa's own screen and a widget where that works | One count per person over account, email and phone (M15); the conditions of today that Medusa lacks |
| Welcome offer | First-Purchase Discount guide | Match by phone number, remembered offer |
| Points | Loyalty Points guide for the parts around it | The history with expiry, pending points and returns, and our own discount step (M9, M10): Medusa divides and orders discounts differently |
| Preorders | Preorder guide, only its date field, because it charges later | Order deadline, limit, one pickup day for the whole order, paying at once |
| Pickup | Pickup as a fulfilment method, with "picked up" in the admin | An own booking table with the times, the count of overlapping orders and the end of a hold (M14): Medusa has no time slots, and counting places as stock would need the same table and more |
| Order status, notes, changes, manual orders | Orders, order edits and fulfilment; status names and live updates from the restaurant example | The flow for preparing, ready and not picked up (M16), and a Dutch page for manual orders that uses the same way to an order as the site: Medusa's own draft orders are not translated (issue 18527) and take no pickup time, coupon use or points |
| Cancel and refund | Refund workflow with refund reasons | The Mollie connection, our cancel around Medusa's, refund state and VAT per refund (M5 to M8), giving coupon use back |
| VAT | Tax regions, rates and prices including tax | Report per rate and period, a rate from a chosen date, and the VAT of each refund |
| Receipts and invoices | Invoice Generator guide for numbering and storing | One HTML layout in Dutch, for 80 mm, A4 and PDF, that never changes after it is made |
| Customers and sign-in | Customer accounts, email and password, Google, two-step sign-in; the phone-auth guide as pattern | Sign-in link on that pattern, old passwords |
| Order again, reviews, saved dishes | Re-order, Product Reviews and Wishlist guides | Our own rules on top |
| Stock and stock alerts | Inventory, reservations, Restock Notification guide | "Off until tomorrow" |
| Search | Medusa's Search Module, with an own provider for Algolia as its official guide describes; when Algolia does not answer, the same module's PostgreSQL provider in Dutch | The provider, synonyms and best-seller order as now. Dutch compound words are split by Algolia itself; own word parts only for joined forms, kinds of meat and PostgreSQL. Medusa's Algolia guide is deprecated since 2.21.1 |
| Content | The connection part of the Payload guide, not its copy of dishes | Page blocks |
| Google products | Product Feed guide | Google menu: other format |
| Mail and SMS | Notification module, Resend guide as pattern | Thin providers for Lettermint and Bird |
| Background work, events | Scheduled jobs, subscribers, workflows, abandoned-cart guide as pattern. The bus tries again as often as we set | Dutch time zone, catching up missed daily jobs, messages left behind after a crash, finding work of a listener that failed for good |
| Error reports | Sentry guide | Removing personal data before sending |
| Admin and staff | Medusa's dashboard in Dutch, with its official system for own pages and widgets | Pickup board, printing, reports, form requests and points, as pages inside it |
| Order export | None. Its built-in export is closed: without a File Module of our own it writes the file to a folder that anyone can open | The order export on the page "Cijfers", as a table file, with PDF and image for reports |
| Telegram, printing | Slack guide as pattern for staff messages; no printing | Both, on top of the same workflows. The small Telegram plugins are refused, see research.md |

Medusa's roles, action log and single sign-on need its paid Enterprise licence. We add our own small roles (owner and staff) and action log. The evidence for every line is in [research.md](research.md).

## No trials before building

The owner wants none (C37). What earlier short trials already showed is in [research.md](research.md), section 4. The rest is checked here:

| Subject | Checked in |
| --- | --- |
| Bun on Linux with memory limits, for a day and under load, with all packages | Final round, on the images built from the same Dockerfiles |
| Dokploy: a version that does not build, or whose tables do not change, leaves the old one running; a restore loses at most 5 minutes and is open within 2 hours | Final round, before the first rehearsal of the switch |
| Certificates through DNS, and mail arriving at the large providers | Days before the switch ([switch-plan.md](switch-plan.md)), on the owner's word |
| Moving the data and going back | The early run and the two rehearsals |
| The print connector, unchanged | Final round, with a pretend printer, then a real receipt in the shop |
| Every page next to the current shop | While building: the owner sees pages as they finish |

## Money checks in the final round

These run in the one test round, in Mollie's test mode, as new automatic tests written during the building. The shop does not go live before all of them pass.

| # | Check | Passes when |
| --- | --- | --- |
| 1 | Order first, then a Mollie test payment: it fails, is paid again, and the old payment is paid too | One paid order; the second payment is visible and refunded |
| 2 | Payment messages double, late, out of order and lost, with a restart halfway | The same end state every time; the job finds the lost ones |
| 3 | Cancelling while the customer pays; a refund that is refused, unanswered or queued | Money back once, or an alert |
| 4 | Rounding and VAT with a package, coupon, points, deposit, both rates and a partial refund, before and after pickup | Equal to the current shop to the cent |
| 5 | 50 people for the last place and portion, with server and worker apart | Exactly one gets it, and expiry frees it |
| 6 | Order change: unpaid, in the shop and paid, with a coupon and a package | The right open amount; discounts stay |
| 7 | Dish choices with conditions, own stock and price | They survive a change, a refund and ordering again |
| 8 | Paying in the shop, not picked up, picked up later, cancelled later | All of FR-033 works |

Because nothing is tried beforehand, the building guards against surprises:

- Every rule of [money-rules.md](money-rules.md) sits in one own module with one set of functions. Cart, checkout, dashboard, Telegram and reports call only those, so a fix stays in one place.
- That module is written first, by one small group, from Medusa's own source and its Stripe provider, not from memory. A second agent reads it line by line against that source before others build on it.
- The list of 112 example carts with the expected amounts (SC-002) is written next to it, from the current shop's code and, read-only, its settings.
- The test round starts with these checks, because their faults take longest to repair.

## Order of the remaining steps

This shop is too large for one task list, so it follows Spec Kit's own guides for large features: a "spec of specs" with a roadmap, and bounded runs with sub-agents.

1. Fix every finding of the independent review. Done.
2. The owner approves the spec (the clarify gate). It changed a lot after the first questions.
3. Complete the inventory from the live shop, read-only, and let the owner approve it (FR-087).
4. No trials (C37). Everything not proven yet is checked in the final round.
5. One plan for the whole: data model, contracts between the parts, shared types, and the foundation.
6. `roadmap.md`: every part with its scope, its requirements and inventory lines, what it waits for and its folder. Each requirement and each inventory line belongs to exactly one part.
7. Per part, in its own folder under `specs/`: a short spec that points to the roadmap, plan, checklists for its subjects, tasks, then analyze and converge until clean. Parts that do not wait for each other are written side by side.
8. Analyze and converge once more over all parts together, so nothing falls between two parts.
9. The second independent review of everything. Done; no third one follows (C38, see [owner-constraints.md](owner-constraints.md)).
10. The owner's go. Only then building, in bounded runs with sub-agents, then converge and implement until nothing is left, then the one test round. The overall `tasks.md` in this folder holds only the joining work, the one test round and the switch.

## How the work is divided

The owner wants up to 20 Opus 5.6 agents at medium effort, with the work planned ahead.

1. **Foundation first, by a few agents:** Medusa with its own modules, Payload, sign-in, the Mollie provider, design parts and test setup. One small group first fixes amounts and rounding, order states, the payment table, the order lock, the pickup booking, once-only events and roles, because cart, checkout, staff, Telegram, printing, points, reports and the data move all wait for these. The design parts, Payload's pages, the menu designs and redirects can start next to it. The lead writes the scripts for the data move there too (C36). The exact waits are in [roadmap.md](roadmap.md).
2. **Then side by side:** each agent owns one part with its own folder, such as menu, cart, checkout, account, staff orders, Telegram, printing, email, Google or content. Two agents never edit the same files.
3. **Tasks say so:** every task in `tasks.md` names its files, what it waits for and which agent group takes it.
4. **One lead** reviews and merges every branch, into `nextjs-shop-build` as soon as it is read, and from there into `nextjs-shop` after the last reading of the money part. Agent branches are called `nextjs-shop-<part>`, so the lock recognises them. Nobody runs a test, lint, format or type check while building.
5. **One test round at the very end:** after every line is written, refactored and merged, and before going live. It is split over many agents at once: lint, types, unit tests, and browser tests per part. The old shop's tests are not run.
6. **What makes this safe:** the foundation fixes the shared types and functions first, and each shared file has one owner. Medusa allows one handler per hook, so `validate`, `afterPromotionsApplied` and `setPromotionContext` each have one owner in the foundation. Payload's migrations are made once by the lead, when all fields are merged. A change is announced and applied to everything that uses it in the same merge, so parts fit together without test runs in between.
7. **The owner's steps run during the build:** pages are approved as they finish, and an early run of the data move starts as soon as the tables are fixed. The two full rehearsals follow the final round.
