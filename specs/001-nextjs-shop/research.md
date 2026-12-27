# Research: Existing Solutions First

**Spec**: [spec.md](spec.md) | **Constraints**: C2, C3, C4 in [owner-constraints.md](owner-constraints.md)

Read in source and official guides on 26 December 2026. What was run is in section 4. Everything else is checked in the final round (C29, C37). Downloads are per month from npm.

## 1. Ordering

| Part | Use | Checked and refused | Own code that is left, and why |
| --- | --- | --- | --- |
| Pickup places | Medusa's pickup as fulfilment method and its locks | Places as Medusa stock: needs the same own table, counts twice and fills the stock list; RSC booking plugin (15 stars, 219 downloads, no capacity); ticket-booking and restaurant examples (no times or holds) | A booking table with times, overlap, end of a hold and moving ([M14](money-rules.md)) |
| Dish choices | Medusa variants with own price and stock; Product Builder example | npm configurators (3D or one vendor); json-rules-engine (3,155 stars, too heavy for one "show if" rule) | Groups, minimum and maximum, conditions, defaults, allergen check |
| Packages | Bundled Products example with the `afterPromotionsApplied` hook | medusa-bundled-products (2 stars) | The four price rules |
| Coupons | Medusa promotions and campaigns | Medusa's own limit: counts one attribute and never the phone. Searched npm and GitHub for "medusa coupon limit", "promotion usage phone": nothing | One count over account, email and phone together ([M15](money-rules.md)), Dutch refusal texts |
| Welcome offer | Official First-purchase example | Asks for an account, so not for guests. Searched "first order discount guest": nothing for Medusa | Match by phone, remembering the offer |
| Deposit | Cart line without discount, with its own tax rule and the same shipping value as the dishes | No fee type in Medusa's cart | Keeping the line equal to the dishes |
| Points | Official Loyalty example: for the parts around it | `@medusajs/loyalty-plugin` (official, 133,676 downloads): gift cards and store credit, without expiry or pending points; @bitshaft plugin (1 star) | The history with pending, expiry and returns, modelled on the official plugin's transaction table. The example stores only one total |
| Order states | Medusa fulfilment, with "awaiting pickup" and "picked up"; status names and the live-update route from the official restaurant example | The example's own flow waits for a driver and has no dashboard page | The flow for "preparing", "ready" and "not picked up" |
| Cancel and refund | Medusa's refund workflow with a key | Medusa's own cancel: hides a failed refund | Own cancel workflow around Medusa's, refund state, VAT rows ([M5 to M8](money-rules.md)) |
| Mollie | Own Medusa payment provider on `@mollie/api-client`, modelled on Medusa's own Stripe provider, which already lets an order exist while it is being paid | Seven plugins, 0 to 33 stars: none does this correctly. One marks every payment as approved with an invented number | The provider, the payment table, closing the open payment before a new attempt, and handling failed and cancelled messages ([M1 to M4](money-rules.md)) |
| Paying in the shop | Medusa's built-in manual payment, captured at pickup | Nothing else needed | None |
| VAT rates | Medusa tax regions and rules | Avalara guide: a paid American service. Medusa's rates have no start date | A rate from a chosen date |
| VAT report | None in Medusa. Searched npm and GitHub for "medusa vat report", "medusa tax report", "medusa accounting export": only Polish invoice plugins and RSC analytics (83 stars, no tax) | RSC analytics | The report and the comparison with Mollie |
| Receipts and invoices | Official Invoice example, for numbering and storing only | Its step that marks invoices outdated and makes them again; RSC documents (92 stars, last release April 2025) | Layout in Dutch, 80 mm, a receipt that never changes afterwards |
| Sign-in | Medusa password, Google, email check, password reset and two-step sign-in; the official `phone-auth` example as the pattern for a sign-in link: one-time code, expiry and the message | Better Auth plugin (11 stars); @perseidesjs/auth-otp (archived) | Link by email on that pattern, undo of an email change, forcing two steps for staff |
| Old passwords | Bun itself: its own SHA-384 and `Bun.password.verify`, which checks every bcrypt hash of the kinds `$2a`, `$2b`, `$2x` and `$2y` (read in the source of Bun 1.5.0) | bcryptjs (87.7 million downloads): not needed next to Bun; phpass (23,000 downloads) and wordpress-hash-node (2016): too little used, and for older kinds that no customer has | A small provider that checks the old password once and saves a new one, for the one kind the live shop has: `$wp` (SHA-384 with key `wp-sha384`, then bcrypt) |
| Roles and action log | Medusa users and its user table | Medusa's own roles and log need the paid Enterprise licence; plugins have 0 to 11 stars | Small owner and staff roles, and the log |
| Reviews, saved dishes, order again, preorders | The official Medusa examples | Small plugins | Our own rules on top |
| The next turn of a job | cron-parser, which Medusa itself uses for its schedules | Medusa knows no Dutch time | The Dutch clock of the daily jobs |
| Limits on attempts | rate-limiter-flexible (3,614 stars, 22.8 million downloads) | Medusa limits only wrong second-step codes; its rate-limit plugin is archived | Which limit counts where |

The money rules that follow from this, with every Medusa fault behind them, are in [money-rules.md](money-rules.md).

### To test first, pages

1. A redirect or a missing page must be decided before Next.js starts sending, or Google sees "page found".
2. Redirects must be permanent (308), not temporary (307).
3. Algolia must not measure before the visitor agrees.
4. Uploaded photos keep their location data unless Payload is told to rewrite them.
5. Messages and the cookie cards on a phone, with the order bar and the keyboard open.
6. Motion on older phones, and with reduced motion on.

## 2. Staff, messages and printing

| Part | Use | Checked and refused | Own code that is left, and why |
| --- | --- | --- | --- |
| Telegram | grammY with its own conversations and auto-retry plugins, and buttons with grammY's own `InlineKeyboard`. The plugins have few stars, but are grammY's own and exist since 2021 and 2022. Medusa's official Slack guide as the pattern for order messages | grammY's menu plugin: a menu cannot be sent through `bot.api.sendMessage`, and the worker sends cards and alerts that way; Telegraf (last release 2024); Medusa Telegram plugins (4 stars, or up to 600 downloads) | One order card per chat that updates itself, approved chats, topics, a reply for buttons on old cards |
| Staff actions | Medusa workflows for cancel, refund, order change, coupons and stock | A second action layer in the bot | Workflows for delay, closing a day, moving a time, "off until tomorrow" and points; a confirmation that works once |
| Roles and action log | Medusa users | Medusa's own are Enterprise: paid | A small table with role and Telegram account, one check on the staff routes, one log table |
| Second sign-in step | Built into Medusa, with Dutch texts | Nothing else needed | Making it compulsory |
| Shop's print connector | Unchanged | node-thermal-printer (cannot tell "uncertain"); ipp (2018); PrintNode, Star CloudPRNT, QZ Tray (new pairing) | None new |
| Print queue and console | A page in Medusa's dashboard | Same as above | The queue and the four addresses the connector calls, plus the receipt's stylesheet, on the same address and path as now |
| Receipts and report files | One HTML layout for screen, connector and files; `puppeteer-core` only for downloads and images, because the connector makes its own PDF | pdfmake, react-pdf, pdfkit: PDF only, so a second layout | The templates |
| Order lists | Medusa's order pages; status names and live updates from the restaurant example | Till and kitchen projects (few users or no licence) | One pickup page |
| Reports | Medusa's totals with recharts, because Medusa's own component set has no chart | medusa-analytics-studio (6 stars), Agilo (31), RSC-Labs (83); Metabase (extra server, no shop rules) | One report service for dashboard, Telegram and files |
| Google figures and menu | Google's own packages for sign-in, Search Console and GA4. The figures and the menu of the business profile through `google-auth-library`, which calls any address of Google with the right permission | The whole googleapis package: much larger. `@googleapis/businessprofileperformance` (50,500 downloads): little used, and its two sister packages were refused for the same reason | Turning dishes into Google's menu format |
| Form requests | A page in Medusa's dashboard (C25), with Medusa's table, filters, bulk bar and its soft delete for the trash | Payload: saves three screen parts, but needs its own roles, log, Telegram link, erasing and second step. Its form builder does not check values on the server | Status, assignee, read mark, repeated request |
| Spam | ALTCHA, on our own server (1.8 million downloads) | Turnstile (visitor data to another company) | A failed check means "doubtful" |
| Mail | Medusa's notification module, `react-email` 6 (not the old `@react-email/components`) with its own `Tailwind` part, which turns the classes and values of `packages/theme` into inline styles and fills in the variables, so mails need no second list of colours (C11), and Lettermint's own package, which the owner already uses in two projects and which prevents double sending. The official Resend guide as the pattern | Mail over SMTP: no protection against double sending | A thin provider and the templates |
| SMS | Bird's web address, called from a Medusa SMS provider as the current shop does | Bird's own new package `@messagebird/sdk` (first published June 2026, 404,448 downloads, version 0.180.0) and its Medusa plugin (2,000 downloads): too young (C3). Its older official package `messagebird` (since 2014, 241,949 downloads, last release 4.0.2 of 11 December 2026): serves the maker's old web address, not the one of today | A thin provider |
| Newsletter | Brevo's own package, with Medusa's official Mailchimp guide as the pattern | Brevo's hosted form (loses the design and the link with the account) | Account link, stop messages, open signups |
| Timed jobs | Medusa scheduled jobs, with the official abandoned-cart guide as the pattern for reminders and review requests | pg-boss, BullMQ: a second system | Dutch time zone, catching up a missed daily job, messages left behind after a crash |

## 3. Pages and frontend

Most of the 38,756 script lines and 34,025 style lines are replaced or disappear. No library at all is needed for sitemap, robots, page titles, redirects, error pages, page speed measuring, scroll lock, number formats and most page transitions: Next.js and the browser do them.

| Part | Use | Checked and refused | Own code that is left, and why |
| --- | --- | --- | --- |
| Components | shadcn on Base UI (146.9 million downloads), its recommended base since July 2026 | shadcn on Radix: supported, but no longer the default; its drawer still uses vaul (last release December 2024) | None |
| Messages on screen | shadcn Toast on Base UI: stacking, swipe, undo | Sonner: a second system next to Base UI | Place above the order bar, the same message once, the tilted look in CSS |
| Cookie notice | vanilla-cookieconsent, its core without screens (5,828 stars, 3.4 million downloads) | c15t (heavier; its browser-only mode is not recommended for live use), klaro (2024) | Cards in shadcn, taking over the old choice, separate map permission |
| Cookie cards in steps | shadcn Card, Button and Progress together | shadcn Questionnaire: version 0.3, too young (C3); Carousel: no form logic | The step from card to card |
| Rows of dishes, reviews | shadcn Carousel on Embla | Swiper: larger, not in shadcn | None |
| Animation | CSS and Motion, which also sees when something comes into view | GSAP (own licence, larger); scroll-driven CSS (Safari 26 and Firefox 159 only) | The drawings and the home page scroll effects: unique to this shop |
| Dish window | shadcn Dialog and Drawer, with its own address through Next.js | vaul | Choice rules |
| Folding parts, menus, loading shapes | shadcn Accordion, Collapsible, Navigation Menu, Skeleton | The browser's own `details`: no height animation in Safari and Firefox | When the order bar hides |
| Filters | nuqs with shadcn | InstantSearch routing: ties filters to Algolia | Reading the old filter addresses |
| Forms | shadcn Field, react-hook-form, zod, Server Actions | Payload's form builder: only checks that a value is not empty | The schemas and texts |
| Search | Algolia behind Medusa's Search Module with an own provider, react-instantsearch 7.57.0 inside shadcn; the same module's PostgreSQL provider when Algolia is down. See "Algolia through the Search Module" below | Medusa's Algolia guide: deprecated since 2.21.1; the PostgreSQL provider alone: no synonyms or highlighting; `@medusajs/instantsearch-adapter` (since 2026, 138,538 downloads): sends every search through `/store/search`, which stays closed; small Algolia plugins | The provider, record fields, synonyms, best-seller order. Algolia itself splits Dutch compound words (`decompoundedAttributes` for `nl`, with an own dictionary for compounds); only joined forms, kinds of meat and the PostgreSQL list need our own word parts |
| Statistics | Tag Manager through Next.js' own package; Medusa's Analytics Module for orders | The small providers for Google that exist: `@variablevic/google-analytics-medusa` (3 stars, 12,691 downloads, since April 2025) and a GA4 plugin made for Medusa 2.5.1: too little used (C3), and neither asks for the visitor's consent | Consent before Tag Manager, no private links, one request to Google per order |
| Map | @vis.gl/react-google-maps (12.9 million) | Google's embed: not our colours | The pin |
| Content | Payload blocks, settings, drafts, versions, live preview | Nothing else needed: Payload has all of it | The field lists |
| Google data | Next.js metadata, schema-dts, Payload SEO plugin | next-seo, next-sitemap: Next.js does it | Mapping for menu, restaurant, packages |
| Redirects | Payload's redirects plugin with the redirect code of Payload's own website template, made permanent | Next.js' fixed list alone: the owner cannot edit it. Searched "payload 404 log", "payload redirect rename": nothing established | A Payload hook for renamed pages, a Medusa subscriber for renamed dishes and categories, the list of unknown addresses |
| Photos | `next/image` with AVIF makes all sizes; Payload keeps one original | Payload's sizes: a second set | None |
| Opening hours | The browser's own date functions, date-fns with @date-fns/tz | opening_hours (258 stars) | Dutch texts, closed days |
| TV and print menus | The current designs and their React code stay, their styling is rewritten in Tailwind (C11); `puppeteer-core` makes image and PDF, fflate the ZIP | Menu board projects (9 stars at most) | The six designs and fitting text in columns |

## 4. Data move, hosting and platform

| Part | Use | Checked and refused | Own code that is left, and why |
| --- | --- | --- | --- |
| Dishes, categories, stock | Medusa's official WooCommerce guide for the catalogue; it is a guide, not a ready importer | Magento example (older); small migrators (46 downloads, or from 2022) | Choices, allergens, deposits, packages. Photos go to Payload with the pages |
| Orders, customers, refunds, points | Medusa's own services, which keep a given date. Its WooCommerce guide, served to agents through Medusa's docs tool, focuses on the catalogue and says it can also support orders and customers: ask it first | The normal order workflow recalculates tax; the normal refund would call Mollie | One-time throwaway scripts (C36) |
| Old order numbers and VAT | Medusa's custom order number; old VAT amounts saved next to the tax line | Recalculating: can differ by a cent | Setting the counter past the highest old number |
| Pages and articles | Payload's own import functions and the official WordPress block reader | payload-wordpress-migrator (67 downloads), wp2payload (1 star) | One mapping per block |
| Repository | Medusa's starter layout with Turborepo, Next.js and Medusa side by side, installed with Bun | pnpm: refused by the owner (C26) | None. Bun is not in Medusa's documentation, but it is proven below |
| Payload next to Medusa | Medusa's Payload guide, without its copy of the dishes | Running Payload apart: a second website to host | None |
| Database and Redis | One PostgreSQL 18 with two databases; Redis | PostgreSQL 19: not documented yet by the backup tool | None |
| Releases and way back | Dokploy's Application type: starts the new version first and goes back when it is unhealthy | Dokploy Compose: no automatic way back | A short release script, from ShiftPilot. **Changed on 27 December 2026 (C51)**: the owner chose Compose, as at the other projects, and the script is gone. The plan of P29 says what that costs |
| Backup, 5 minutes at most | pgBackRest (4,565 stars) to storage outside the server | Dokploy's backup: a timed copy only; WAL-G: equal | A database image and a restore test |
| Is the shop up | Uptime Kuma (95,942 stars), with its push monitors for the jobs, and a small browser check, on another machine of the owner. It runs on Node.js in its own container, so the owner is asked (C26) | Checkly ($24 to $64 a month); Healthchecks.io: Uptime Kuma does the same | One check address |
| Limits on attempts | rate-limiter-flexible (22.8 million downloads) | Medusa has none, except on the second sign-in step | The table of limits |
| Leaked secrets | GitHub's push protection (on, checked) | TruffleHog | Rules for server addresses |
| Errors and slow pages | Errors through `@sentry/bun` with preload, and Payload's and Next.js' own parts. Speed tracing works on Bun with Sentry 11; the share of traces can change while running, a new key needs a restart | Pyroscope: needs its own server | Removing personal data |
| Tests | Vitest, Playwright, k6 for many orders at once. Modules and workflows are tested with Vitest against a started Medusa | Medusa's own test kit: only for Jest, and it did not start on Bun after several tries | The tests |

### Trial: Medusa with Bun, 26 December 2026

Medusa's official starter (2.25.5) with its lockfile and pnpm files replaced by Bun workspaces, Bun 1.5.0, Node.js 26.15.1, on a Mac with 24 GB.

| Bun layout | Needed | Backend build | Dashboard build | Most memory |
| --- | --- | --- | --- | --- |
| `isolated` | `publicHoistPattern = ["@medusajs/*"]` in `bunfig.toml` | 2.9 s | 3.8 s | 1.7 GB |
| `hoisted` | `ajv` 8 as a dependency of the Medusa app | 2.7 s | 3.6 s | 1.7 GB |

- Without those lines both builds stop, because one package is not found (`@medusajs/cloud/admin`, `ajv/dist/core`).
- Medusa's issue 17847 (version 2.22.4 with Bun) reported a dashboard build that ran out of memory. That did not happen here. Medusa closed it because Bun is not officially supported, so each Medusa update needs this build again before it goes live.
- Payload 3.97, Next.js 16.5.3 and Medusa 2.25.5 also install together with Bun, with GraphQL 16 and 17 side by side.
- Use `isolated`, because it keeps the two GraphQL versions apart.

### Trial: everything live on Bun, 26 December 2026

Bun 1.5.0 as the only runtime (`bun --bun`), production mode, on the same Mac, with PostgreSQL 18 and Redis 8 in temporary containers. No Node.js process ran.

| Part | Result | Memory |
| --- | --- | --- |
| Medusa 2.25.5: build with dashboard, create tables, make a staff user | Works | 2.0 GB while building |
| Medusa server: start, sign in, read orders, make a customer, open the dashboard | Works | 430 MB |
| Medusa worker: got an event from the server through Redis and ran its code | Works | 340 MB |
| Payload 3.97 in Next.js 16.5.3 with React 19.3.1: create tables, build, start, register, sign in | Works | 236 MB |
| 400 requests to Medusa, 40 at a time | All answered, no errors, 0.44 s on average | |

What it needs:

- `medusa-config.ts` uses `require`, not `import`, next to `module.exports`.
- Payload's own commands need `--disable-transpile`, because Bun reads TypeScript itself.
- `baseUrl` leaves `tsconfig.json` with TypeScript 6.

Not tried: Linux and Dokploy, a long run and our own modules. They are checked in the final round (C37).

### Short try-outs, 26 December 2026, stopped by the owner

With invented data, Bun 1.5.0, on a Mac. The owner stopped them (C37); this is what was finished.

| Subject | Result |
| --- | --- |
| Vitest, Playwright with a site it starts itself, trace and video, k6 | Work on Bun without Node.js, Playwright with Chromium. **WebKit in Playwright was not confirmed**: see "Not proven yet" in [plan.md](plan.md) |
| Medusa's Jest kit | Did not start on Bun: refused |
| Print connector, unchanged, through a rewrite to Medusa | Printed exactly once, also with two connectors; stopped halfway became `uncertain` and stayed so; wrong key 401; late answer after the 120 seconds 409. Changed order and slash handling not finished |
| Staff sign-in for Medusa and Payload | Works, see [content.md](contracts/content.md). The list of open addresses also held for double slashes, capitals and encoded letters |
| Photos | Payload keeps the location data of an upload unless it is told to rewrite the file; then it is gone and the photo stays upright |
| Folders | Folders in folders and moving work, but a folder can be put inside itself, and deleting one leaves its photos without a folder: both need a small check of ours |
| Moving orders in and back | Equal to the cent, see [data-move.md](contracts/data-move.md) |
| Tailwind theme | Made from the current values and measured from the live page; the comparison of a page was not finished |


## Settled after the parts were written

Read on 26 December 2026 in the packages of Medusa 2.25.5 and its documents. Nothing was run.

### Algolia through the Search Module

Medusa's [Algolia guide](https://docs.medusajs.com/resources/integrations/guides/algolia) is deprecated since 2.21.1. It names a [Search Module Provider](https://docs.medusajs.com/resources/references/search/provider) for Algolia as the way to go on. There is no ready one: the [list](https://docs.medusajs.com/resources/infrastructure-modules/search/providers) has PostgreSQL and Medusa's own cloud service. The guide for writing one is official. Can it do what the shop needs?

| Need | Answer | Where it was read |
| --- | --- | --- |
| Synonyms | Yes. The definition's `settings.provider_options` reaches `upsertIndex`, where the provider sends settings and synonyms to Algolia | `@medusajs/types`, `search/index-definition.d.ts` |
| Parts of words | Yes. Algolia splits Dutch compounds itself through the settings in `provider_options`; `seed` and `consume` are our own functions, so a record may hold any extra words besides | The same file; Algolia's guide on compound words |
| Best-seller order | Yes. The rank is a number in the record, and Algolia's own order stands in `provider_options` | The same file |
| Pages and articles | Yes. The `seed` of the list reads them from the site and yields them next to the dishes, so a rebuild keeps them. A changed page goes in through `upsertDocuments`, which takes documents "that no event describes, such as data coming from a third-party system" | `search/service.d.ts` |
| Replacing everything without a gap | Yes. `reindex` fills a new version and then changes over | The same file |
| The browser asks Algolia directly | Yes, with care. Each version has its own name at Algolia (`<name>_v3`), which changes with a new version. The provider gets the active name at every search and returns it in `provider_metadata.index`. P15's `readSearchList` reads it, and `GET /settings` gives it to the browser ([store-api.md](contracts/store-api.md), "Search"). The version before stays until the next build, so an open page keeps working | `@medusajs/search`, `utils/versions.js`; `search/result.d.ts` |

So the provider comes before an own subscriber (C2). It replaces our own sending, comparing of fingerprints and full refresh. There are two lists: `site` for Algolia, with dishes, packages, pages and articles, and `dishes` for PostgreSQL, without pages and articles. Each has its own `seed`. Left as own code: the provider, the words, and the clicks.

### Places of widgets in the dashboard

The endings `.before` and `.after` still show a widget, but their place is ignored: `getWidgetsForSections` in `@medusajs/dashboard` (`src/dashboard-app/dashboard-app.tsx`) cuts them off, and the guide in `@medusajs/admin-shared` says never to add new ones. Only `login.before`, `login.after` and `sidebar.settings.before` still mean what they say. So every widget uses the plain names, such as `order.details`, `order.details.side`, `order.list`, `product.details.side` and `customer.details`, and its place comes from Medusa's layout (P03-T015).

### Mollie's package

`@mollie/api-client` 4.7.0 calls itself "in maintenance mode" (`dist/types/Options.d.ts`). Its successor `mollie-api-typescript` (1.13.11, first published in 2025, 24 stars, 112,761 downloads a month) is too young (C3). The old one stays: it is Mollie's own and the most used (297 stars, 659,428 downloads). Only one file imports it, so changing later touches one file.

## Settled between the reports

- **Medusa's Payload guide** copies dishes into Payload. We use only its connection part, because nothing is stored twice.
- **InstantSearch:** version 8 is 12 days old, so start with the newest version 7: 7.57.0, of 14 December 2026.
- **"Preparing" and "ready":** the names and live updates come from Medusa's restaurant example; the flow is ours.
- **Receipts:** one HTML layout, because the connector needs HTML. The invoice example is used for numbering and storing.
- **Watching the shop:** free tools on another machine instead of a paid service.
- **Trials before building:** none any more (C37).

## Open

- **Photo folders** must work at launch: Payload's own folders, which can hold folders. Payload calls them beta, so its version is pinned and every update checks them first. Old folders move one to one.
- **Payload's admin** accepts Medusa's staff sign-in through Payload's own custom sign-in, so there is one staff account with one second step. `payload-totp` (170 stars) is refused (C3).
- **Error reporting settings** are stored in Medusa and read while running: sampling and removing personal data follow at once, a new key after a restart from the dashboard.
- **Way back after the switch:** a one-time script (C36), described in [switch-plan.md](switch-plan.md).

## 5. Numbers and sources

Every chosen package, read from the npm registry, npm's download figures for the past month and GitHub on 26 December 2026; the six that were missing here on 27 December. Stars count the whole repository, also when a package is one part of it.

| Package | Version, date | First year | Licence | Stars | Downloads a month |
| --- | --- | --- | --- | --- | --- |
| [algoliasearch](https://www.npmjs.com/package/algoliasearch) | 5.68.0, 2026-12-15 | 2013 | MIT | 1,384 | 41,801,169 |
| [altcha](https://www.npmjs.com/package/altcha) | 3.9.2, 2026-12-23 | 2023 | MIT | 2,996 | 1,769,344 |
| [altcha-lib](https://www.npmjs.com/package/altcha-lib) | 2.10.0, 2026-11-21 | 2024 | MIT | 121 | 2,685,324 |
| [@axe-core/playwright](https://www.npmjs.com/package/@axe-core/playwright) | 4.14.1, 2026-11-24 | 2021 | MPL-2.0 | 749 | 132,782,890 |
| [@base-ui/react](https://www.npmjs.com/package/@base-ui/react) | 1.10.0, 2026-12-18 | 2025 | MIT | 11,745 | 146,855,439 |
| [class-variance-authority](https://www.npmjs.com/package/class-variance-authority) | 0.7.1, 2024-11-26 | 2022 | Apache-2.0 | 6,931 | 385,371,820 |
| [cmdk](https://www.npmjs.com/package/cmdk) | 1.1.1, 2025-03-14 | 2020 | MIT | 13,523 | 218,231,347 |
| [cn](https://www.npmjs.com/package/cn) | 0.5.2, 2026-11-02 | 2013 | MIT | 1,843 | 124,345,264 |
| [date-fns](https://www.npmjs.com/package/date-fns) | 4.4.0, 2026-05-29 | 2014 | MIT | 36,673 | 535,596,663 |
| [@date-fns/tz](https://www.npmjs.com/package/@date-fns/tz) | 1.5.0, 2026-05-21 | 2024 | MIT | 36,673 | 201,013,748 |
| [embla-carousel-react](https://www.npmjs.com/package/embla-carousel-react) | 8.6.0, 2025-04-04 | 2019 | MIT | 8,694 | 121,508,125 |
| [feed](https://www.npmjs.com/package/feed) | 6.0.0, 2026-07-05 | 2013 | MIT | 1,417 | 10,317,740 |
| [fflate](https://www.npmjs.com/package/fflate) | 0.8.4, 2026-12-07 | 2020 | MIT | 3,153 | 773,925,882 |
| [@getbrevo/brevo](https://www.npmjs.com/package/@getbrevo/brevo) | 6.5.0, 2026-12-21 | 2023 | MIT | 123 | 1,546,504 |
| [@google-analytics/data](https://www.npmjs.com/package/@google-analytics/data) | 7.4.1, 2026-12-17 | 2020 | Apache-2.0 | 3,221 | 3,211,576 |
| [google-auth-library](https://www.npmjs.com/package/google-auth-library) | 11.4.1, 2026-12-14 | 2015 | Apache-2.0 | 3,221 | 659,065,284 |
| [@googleapis/searchconsole](https://www.npmjs.com/package/@googleapis/searchconsole) | 11.1.0, 2026-12-03 | 2021 | Apache-2.0 | 12,305 | 515,149 |
| [grammy](https://www.npmjs.com/package/grammy) | 1.48.1, 2026-12-25 | 2021 | MIT | 3,832 | 13,595,243 |
| [@grammyjs/auto-retry](https://www.npmjs.com/package/@grammyjs/auto-retry) | 2.0.2, 2024-07-30 | 2021 | MIT | 10 | 246,732 |
| [@grammyjs/conversations](https://www.npmjs.com/package/@grammyjs/conversations) | 2.1.1, 2025-11-20 | 2022 | MIT | 66 | 90,231 |
| [graphql](https://www.npmjs.com/package/graphql) | 16.12.0, 2025-11-01, for Payload; 17.1.0 is newest, 2026-11-04 | 2015 | MIT | 20,383 | 321,678,464 |
| [iconv-lite](https://www.npmjs.com/package/iconv-lite) | 0.7.3, 2026-07-03 | 2011 | MIT | 3,189 | 1,992,220,153 |
| [input-otp](https://www.npmjs.com/package/input-otp) | 1.5.0, 2026-08-18 | 2024 | MIT | 3,409 | 125,042,733 |
| [json-2-csv](https://www.npmjs.com/package/json-2-csv) | 5.7.4, 2026-12-22 | 2014 | MIT | 458 | 9,980,395 |
| [knip](https://www.npmjs.com/package/knip) | 6.58.0, 2026-12-23 | 2022 | ISC | 12,909 | 157,129,588 |
| [lettermint](https://www.npmjs.com/package/lettermint) | 3.4.0, 2026-12-02 | 2025 | MIT | 12 | 197,906 |
| [libphonenumber-js](https://www.npmjs.com/package/libphonenumber-js) | 1.13.19, 2026-12-17 | 2016 | MIT | 3,010 | 203,404,423 |
| [lucide-react](https://www.npmjs.com/package/lucide-react) | 1.96.0, 2026-12-23 | 2020 | ISC | 26,772 | 634,404,342 |
| [@medusajs/admin-sdk](https://www.npmjs.com/package/@medusajs/admin-sdk) | 2.25.5, 2026-12-25 | 2023 | MIT | 37,904 | 1,273,484 |
| [@medusajs/cli](https://www.npmjs.com/package/@medusajs/cli) | 2.25.5, 2026-12-25 | 2024 | MIT | 37,904 | 1,394,782 |
| [@medusajs/core-flows](https://www.npmjs.com/package/@medusajs/core-flows) | 2.25.5, 2026-12-25 | 2023 | MIT | 37,904 | 1,409,393 |
| [@medusajs/dashboard](https://www.npmjs.com/package/@medusajs/dashboard) | 2.25.5, 2026-12-25 | 2024 | MIT | 37,904 | 1,348,566 |
| [@medusajs/framework](https://www.npmjs.com/package/@medusajs/framework) | 2.25.5, 2026-12-25 | 2024 | MIT | 37,904 | 1,424,896 |
| [@medusajs/icons](https://www.npmjs.com/package/@medusajs/icons) | 2.25.5, 2026-12-25 | 2023 | MIT | 37,915 | 1,755,464 |
| [@medusajs/medusa](https://www.npmjs.com/package/@medusajs/medusa) | 2.25.5, 2026-12-25 | 2020 | MIT | 37,902 | 1,444,895 |
| [@medusajs/ui](https://www.npmjs.com/package/@medusajs/ui) | 4.3.12, 2026-12-25 | 2023 | MIT | 37,904 | 1,655,894 |
| [@mollie/api-client](https://www.npmjs.com/package/@mollie/api-client) | 4.7.0, 2026-11-27 | 2018 | BSD-3-Clause | 297 | 659,428 |
| [motion](https://www.npmjs.com/package/motion) | 15.0.3, 2026-12-15 | 2013 | MIT | 37,421 | 173,813,095 |
| [@napi-rs/keyring](https://www.npmjs.com/package/@napi-rs/keyring) | 2.1.3, 2026-12-14 | 2023 | MIT | 109 | 36,302,108 |
| [next](https://www.npmjs.com/package/next) | 16.5.3, 2026-12-17 | 2011 | MIT | 144,071 | 399,563,064 |
| [@next/third-parties](https://www.npmjs.com/package/@next/third-parties) | 16.5.3, 2026-12-17 | 2023 | MIT | 144,071 | 15,811,230 |
| [nuqs](https://www.npmjs.com/package/nuqs) | 2.10.3, 2026-11-10 | 2023 | MIT | 10,935 | 36,437,367 |
| [payload](https://www.npmjs.com/package/payload) | 3.97.0, 2026-12-16 | 2015 | MIT | 46,395 | 6,629,030 |
| [@payloadcms/db-postgres](https://www.npmjs.com/package/@payloadcms/db-postgres) | 3.97.0, 2026-12-16 | 2023 | MIT | 46,395 | 4,528,285 |
| [@payloadcms/live-preview-react](https://www.npmjs.com/package/@payloadcms/live-preview-react) | 3.97.0, 2026-12-16 | 2023 | MIT | 46,395 | 1,657,036 |
| [@payloadcms/next](https://www.npmjs.com/package/@payloadcms/next) | 3.97.0, 2026-12-16 | 2024 | MIT | 46,395 | 6,069,521 |
| [@payloadcms/plugin-redirects](https://www.npmjs.com/package/@payloadcms/plugin-redirects) | 3.97.0, 2026-12-16 | 2023 | MIT | 46,395 | 880,815 |
| [@payloadcms/plugin-search](https://www.npmjs.com/package/@payloadcms/plugin-search) | 3.97.0, 2026-12-16 | 2022 | MIT | 46,395 | 613,554 |
| [@payloadcms/plugin-seo](https://www.npmjs.com/package/@payloadcms/plugin-seo) | 3.97.0, 2026-12-16 | 2022 | MIT | 46,395 | 1,556,461 |
| [@payloadcms/richtext-lexical](https://www.npmjs.com/package/@payloadcms/richtext-lexical) | 3.97.0, 2026-12-16 | 2023 | MIT | 46,395 | 5,641,740 |
| [@payloadcms/translations](https://www.npmjs.com/package/@payloadcms/translations) | 3.97.0, 2026-12-16 | 2024 | MIT | 46,395 | 6,426,218 |
| [@payloadcms/ui](https://www.npmjs.com/package/@payloadcms/ui) | 3.97.0, 2026-12-16 | 2024 | MIT | 46,395 | 6,331,712 |
| [@playwright/test](https://www.npmjs.com/package/@playwright/test) | 1.66.1, 2026-12-17 | 2020 | Apache-2.0 | 103,490 | 594,106,604 |
| [postcss](https://www.npmjs.com/package/postcss) | 8.5.35, 2026-12-11 | 2013 | MIT | 29,013 | 1,962,276,866 |
| [puppeteer-core](https://www.npmjs.com/package/puppeteer-core) | 26.3.0, 2026-12-17 | 2018 | Apache-2.0 | 96,008 | 154,708,000 |
| [qrcode](https://www.npmjs.com/package/qrcode) | 1.5.4, 2024-08-05 | 2010 | MIT | 8,197 | 191,055,975 |
| [rate-limiter-flexible](https://www.npmjs.com/package/rate-limiter-flexible) | 11.9.0, 2026-12-20 | 2018 | ISC | 3,614 | 22,823,166 |
| [react](https://www.npmjs.com/package/react) | 19.3.1, 2026-10-14 | 2011 | MIT | 251,632 | 1,231,023,148 |
| [react-day-picker](https://www.npmjs.com/package/react-day-picker) | 10.0.3, 2026-12-13 | 2014 | MIT | 6,975 | 232,677,970 |
| [react-dom](https://www.npmjs.com/package/react-dom) | 19.3.1, 2026-10-14 | 2014 | MIT | 251,632 | 1,165,843,378 |
| [react-email](https://www.npmjs.com/package/react-email) | 6.11.23, 2026-12-23 | 2016 | MIT | 20,098 | 35,691,030 |
| [react-hook-form](https://www.npmjs.com/package/react-hook-form) | 7.94.0, 2026-12-18 | 2019 | MIT | 44,964 | 291,696,598 |
| [react-i18next](https://www.npmjs.com/package/react-i18next) | 18.0.1 chosen, as Medusa's dashboard has it; 18.0.5 is newest, 2026-12-25 | 2015 | MIT | 10,080 | 125,315,544 |
| [react-instantsearch](https://www.npmjs.com/package/react-instantsearch) | 7.57.0 chosen, 2026-12-14; 8.0.1 is newest, 2026-12-22 | 2016 | MIT | 4,066 | 3,540,001 |
| [react-is](https://www.npmjs.com/package/react-is) | 19.3.1, 2026-10-14 | 2017 | MIT | 251,655 | 2,153,410,250 |
| [react-resizable-panels](https://www.npmjs.com/package/react-resizable-panels) | 4.28.1, 2026-12-24 | 2022 | MIT | 5,505 | 141,620,704 |
| [react-router-dom](https://www.npmjs.com/package/react-router-dom) | 7.18.5 chosen, as Medusa's dashboard has it; 7.18.8 is newest, 2026-12-16 | 2016 | MIT | 56,673 | 252,337,147 |
| [react-zoom-pan-pinch](https://www.npmjs.com/package/react-zoom-pan-pinch) | 4.4.0, 2026-11-19 | 2019 | MIT | 1,980 | 16,960,492 |
| [recharts](https://www.npmjs.com/package/recharts) | 3.11.3, 2026-11-29 | 2015 | MIT | 27,971 | 302,915,875 |
| [redis](https://www.npmjs.com/package/redis) | 6.4.0, 2026-11-23 | 2010 | MIT | 17,603 | 100,209,431 |
| [schema-dts](https://www.npmjs.com/package/schema-dts) | 2.1.0, 2026-10-02 | 2018 | Apache-2.0 | 1,278 | 18,235,131 |
| [search-insights](https://www.npmjs.com/package/search-insights) | 2.17.3, 2024-11-18 | 2018 | MIT | 58 | 17,439,617 |
| [@sentry/bun](https://www.npmjs.com/package/@sentry/bun) | 11.29.0, 2026-12-21 | 2023 | MIT | 8,818 | 11,652,620 |
| [@sentry/nextjs](https://www.npmjs.com/package/@sentry/nextjs) | 11.29.0, 2026-12-21 | 2021 | MIT | 8,818 | 75,151,960 |
| [shadcn](https://www.npmjs.com/package/shadcn) | 4.24.1, 2026-12-04 | 2024 | MIT | 131,667 | 80,312,681 |
| [sharp](https://www.npmjs.com/package/sharp) | 0.35.6, 2026-11-28 | 2013 | Apache-2.0 | 32,967 | 783,919,443 |
| [simple-icons](https://www.npmjs.com/package/simple-icons) | 16.41.0, 2026-12-13 | 2017 | CC0-1.0 | 26,420 | 14,153,348 |
| [stylelint](https://www.npmjs.com/package/stylelint) | 18.3.0, 2026-12-23 | 2014 | MIT | 11,582 | 65,515,501 |
| [svgo](https://www.npmjs.com/package/svgo) | 4.1.0, 2026-08-24 | 2012 | MIT | 22,894 | 230,458,920 |
| [@t3-oss/env-nextjs](https://www.npmjs.com/package/@t3-oss/env-nextjs) | 0.13.11, 2026-03-22 | 2023 | MIT | 4,029 | 16,292,465 |
| [tailwindcss](https://www.npmjs.com/package/tailwindcss) | 4.3.5, 2026-11-06 | 2017 | MIT | 99,237 | 838,550,009 |
| [@tailwindcss/postcss](https://www.npmjs.com/package/@tailwindcss/postcss) | 4.3.5, 2026-11-06 | 2024 | MIT | 99,241 | 262,348,363 |
| [@tanstack/react-query](https://www.npmjs.com/package/@tanstack/react-query) | 5.107.1 chosen, as Medusa's dashboard has it; 5.108.10 is newest, 2026-12-25 | 2022 | MIT | 50,885 | 410,353,345 |
| [@testing-library/react](https://www.npmjs.com/package/@testing-library/react) | 16.3.3, 2026-08-27 | 2019 | MIT | 19,718 | 452,336,620 |
| [turbo](https://www.npmjs.com/package/turbo) | 2.11.17, 2026-12-17 | 2013 | MIT | 31,536 | 214,742,963 |
| [tw-animate-css](https://www.npmjs.com/package/tw-animate-css) | 1.5.0, 2026-12-15 | 2025 | MIT | 829 | 226,597,658 |
| [@types/bun](https://www.npmjs.com/package/@types/bun) | 1.5.0, 2026-12-19 | 2023 | MIT | 51,546 | 139,220,144 |
| [@types/google.maps](https://www.npmjs.com/package/@types/google.maps) | 3.67.1, 2026-12-04 | 2021 | MIT | 51,545 | 57,356,946 |
| [@types/react](https://www.npmjs.com/package/@types/react) | 19.3.4, 2026-12-14 | 2016 | MIT | 51,546 | 1,125,321,419 |
| [@types/react-dom](https://www.npmjs.com/package/@types/react-dom) | 19.3.0, 2026-09-09 | 2016 | MIT | 51,546 | 942,366,362 |
| [typescript](https://www.npmjs.com/package/typescript) | 7.1.2, 2026-12-17 | 2012 | Apache-2.0 | 112,202 | 2,028,191,356 |
| [vanilla-cookieconsent](https://www.npmjs.com/package/vanilla-cookieconsent) | 3.3.1, 2026-12-05 | 2021 | MIT | 5,828 | 3,437,122 |
| [@vis.gl/react-google-maps](https://www.npmjs.com/package/@vis.gl/react-google-maps) | 1.10.2, 2026-10-30 | 2023 | MIT | 1,968 | 12,852,636 |
| [vitest](https://www.npmjs.com/package/vitest) | 5.1.2, 2026-11-25 | 2021 | MIT | 17,686 | 870,587,416 |
| [zod](https://www.npmjs.com/package/zod) | 4.6.7, 2026-10-12 | 2020 | MIT | 44,714 | 2,046,689,930 |
| [happy-dom](https://www.npmjs.com/package/happy-dom) | 21.0.4, 2026-10-20 | 2019 | MIT | 4,817 | 175,844,414 |
| [eslint-plugin-better-tailwindcss](https://www.npmjs.com/package/eslint-plugin-better-tailwindcss) | 4.12.0, 2026-12-08 | 2025 | MIT | 883 | 12,628,753 |
| [otplib](https://www.npmjs.com/package/otplib) | 13.6.0, 2026-10-31 | 2014 | MIT | 2,321 | 23,300,162 |
| [@hookform/resolvers](https://www.npmjs.com/package/@hookform/resolvers) | 7.0.24 for the site, 6.0.0 for the dashboard, as Medusa has it | 2020 | MIT | 2,271 | 237,024,659 |
| [server-only](https://www.npmjs.com/package/server-only) | 0.0.1, 2022-09-03 | 2022 | MIT | From the makers of React | 154,485,713 |
| [babel-plugin-react-compiler](https://www.npmjs.com/package/babel-plugin-react-compiler) | 1.0.0, 2025-10-07 | 2024 | MIT | Part of React | 139,038,363 |
| [@types/qrcode](https://www.npmjs.com/package/@types/qrcode) | 1.5.6, 2025-10-24 | 2016 | MIT | 51,546 | 123,824,796 |

Services and programs: pgBackRest (4,565 stars, MIT), restic (38,229, BSD-2-Clause), Uptime Kuma (95,942, MIT), k6 (32,624, AGPL), PostgreSQL 18, Redis 8, Dokploy.

What the added packages are for:

| Package | For |
| --- | --- |
| `@axe-core/playwright` | The WCAG check in the browser tests; the axe rules themselves have 8,083 stars |
| `@testing-library/react`, `@testing-library/dom`, `happy-dom` | Tests of parts of a screen (`.test.tsx`) in Vitest, which P28 and other parts write |
| `@medusajs/ui`, `@medusajs/admin-sdk`, `@medusajs/dashboard`, `@medusajs/core-flows` | Own pages, widgets and workflows inside Medusa |
| Payload's `next`, `ui`, `db-postgres`, `richtext-lexical`, `translations`, `live-preview-react` | Payload inside the site, in Dutch, with previews |
| `@medusajs/icons`, `react-i18next`, `react-router-dom`, `@tanstack/react-query` | Icons, texts, links and reading data in our own pages of Medusa's dashboard. They have to be the ones the dashboard itself uses, in its version: a second copy would not share its language, its address and its kept data |
| `react-is` | recharts asks for it next to React, in the same version as React |
| `@types/google.maps` | The types of the map of Google, for `@vis.gl/react-google-maps` |
| `sharp`, `svgo` | Payload needs sharp to rewrite photos; svgo cleans a drawing, because Payload only refuses a dangerous one |
| `feed`, `json-2-csv` | News feed; table files. Medusa itself uses json-2-csv |
| `altcha-lib`, `search-insights` | The server's half of the spam check; Algolia's clicks after a yes |
| `simple-icons` | Brand icons of the social links: 13 of the 15 that the owner can choose. |
| `redis` | The counter of attempts. Medusa's framework asks for `^6.3.0`, so the app takes the same one |
| `@napi-rs/keyring`, `iconv-lite` | The print connector, which moves unchanged |
| `class-variance-authority`, `cn`, `tw-animate-css` | Come along with the shadcn parts that P05 installs, read from shadcn's own list for the style `base-nova` |
| `postcss`, `@tailwindcss/postcss`, `@types/bun`, `@types/qrcode` | Checks and building |
| `@hookform/resolvers` | Lets react-hook-form check a form with our zod schemas |
| `eslint-plugin-better-tailwindcss` | Refuses Tailwind classes that our theme does not have; `bun lint` loads it without ESLint, as in sadra.nl |
| `otplib` | Makes the second-step code in the browser tests, as in TradingBot |
| `server-only` | Stops the build when code of the server would reach the browser |
| `babel-plugin-react-compiler` | Next.js' setting `reactCompiler`, as in sadra.nl: React remembers results by itself |

- **Part of `@medusajs/medusa` itself**, so not listed apart: its modules for customers, notifications, analytics, search, locks, events and workflows on Redis, with `@medusajs/notification-local` and the PostgreSQL provider for search.
- **TypeScript 7.1.2 only.** Medusa supports it since 2.22.4 ([pull request 17660](https://github.com/medusajs/medusa/pull/17660)): `medusa build` runs its `tsc`. Medusa asks for `@typescript/typescript6` only for `ts-node`, with which Node.js reads `medusa-config.ts`. Bun reads TypeScript by itself, so neither `ts-node` nor `@typescript/typescript6` is installed. In development Medusa's command prints one warning that `ts-node` is missing, and goes on. We do not use `medusa build --bundle`, which would need it. Type checking is done by `bun check`.
- **Bun checks and formats** (`bun check`, `bun lint`, `bun fmt`), as in sadra.nl since December 2026. So ESLint, Prettier and `typescript-eslint` are not installed. Own rules are a small plugin in `lint/`, which `bunfig.toml` loads. Stylelint and Knip stay: Bun has neither.
- **`cacheComponents` of Next.js stays off**, unlike sadra.nl. Payload 3's admin still has open faults with it ([19954](https://github.com/payloadcms/payload/issues/19954), [19268](https://github.com/payloadcms/payload/issues/19268)). The site keeps answers of Medusa and Payload with tags and `revalidateTag`, as the plan of P06 says.
- **`@types/node` 26.6.12** stands only in `apps/web`: Next.js asks for it at its start.
- **One version per package**: a version that two or more packages use stands once, in the `catalog` of the root `package.json`, as in TradingBot.
- **recharts:** 3.11.3, only for the dashboard. shadcn's `chart` went out of the site, because no page used it.
- **GraphQL:** Payload asks for 16. Version 17 comes with Medusa's side; `isolated` keeps them apart.
- `sonner`, `next-themes`, `vaul` and `@shadcn/react` are not added: none of the parts that P05 installs brings them.

### Every young or little used package (C3)

C3 is hard: no young or little used package. Below stands **every** chosen package that was first published less than two years ago, or has fewer than one million downloads a month. No package outside this list falls under either line. The owner gives one yes for the whole list at the go (L005); without it the package goes out and its part is planned again. Numbers of 26 December 2026.

| Package | First published | Downloads a month | Stars | Used for | Why it stays |
| --- | --- | --- | --- | --- | --- |
| `lettermint` | May 2025 | 197,906 | 12 | Sending the shop's mail (P04) | The maker's own package for the mail service the owner chose (C17) and already uses in two projects. It holds the key against double sending and the check of the signature. The other way is calling the same web address with own code. Next to it, Bird's own package was refused although it has more downloads: it is from June 2026, had 180 versions in half a year, and the shop needs only two calls of it |
| `@grammyjs/conversations` | 2022 | 90,231 | 66 | Forms in several steps in Telegram (P17) | grammY's own plugin; grammY itself has 13.6 million |
| `@grammyjs/auto-retry` | 2021 | 246,732 | 10 | Waiting when Telegram asks for it (P04, P17) | The same |
| `@mollie/api-client` | 2018 | 659,428 | 297 | Paying and refunding (P02) | Mollie's own and its most used one. See "Mollie's package" |
| `@googleapis/searchconsole` | 2021 | 515,149 | 12,305 | Search figures (P19) | Google's own, one part of the package that everybody uses |
| `tw-animate-css` | March 2025 | 226,597,658 | 829 | Movement of the shadcn parts (P05) | shadcn's own style file names it |

**Parts of what the owner chose himself.** Medusa, Payload and shadcn (C10, C11) are made of many packages with the same version, maker and repository. These are the young or less used ones among them that the shop really uses:

| Package | Part of | First published | Downloads a month | Used for |
| --- | --- | --- | --- | --- |
| `@medusajs/search` | Medusa | Name from 2023, first real release August 2026 | 952,353 | The Search Module (P15) |
| `@medusajs/search-postgres` | Medusa | August 2026 | 907,508 | Our own search when Algolia does not answer (P15) |
| `@medusajs/analytics` | Medusa | May 2025 | 1,303,345 | `order_placed` and `purchase` (P26) |
| `@medusajs/caching`, `@medusajs/caching-redis` | Medusa | September 2025 | 1,303,117 and 1,299,696 | Codes that work once, and Medusa's own cache (P01, P03, P28) |
| `@payloadcms/plugin-redirects` | Payload | 2023 | 880,815 | Redirects (P25) |
| `@payloadcms/plugin-search` | Payload | 2022 | 613,554 | Search records of pages (P06, P15) |
| `@base-ui/react` | shadcn | December 2025 | 146,855,439 | The base under every shadcn part (P05) |
| `cn` | shadcn | Name from 2013, taken over by shadcn in August 2026 | 124,345,264 | Every shadcn part of today imports it |

Medusa also brings younger parts of itself along that the shop does not use directly, such as `@medusajs/bundler`, `@medusajs/audit` and `@medusajs/settings`. They belong to its one version and cannot be left out.

The Search Module is the youngest of all. It is Medusa's own answer to its Algolia guide, which it calls deprecated, and the site keeps working without it: customers ask Algolia directly, and the menu does not need the search.

Not under either line, but with few stars, so named here too: `altcha-lib` (121 stars, 2.7 million; the maker's own other half of ALTCHA), `search-insights` (58, no release since 2024, 17 million; Algolia's own, used today), `@napi-rs/keyring` (109, 36 million; the print connector uses it and must stay unchanged, FR-043), `json-2-csv` (458, since 2014, part of Medusa), `@getbrevo/brevo` (123, 1.5 million; Brevo's own), `feed` (1,417, since 2013).

**Programs in their own container:** Uptime Kuma (since 2021, 95,942 stars) is neither young nor little used, but its official image runs on Node.js, not on Bun. The owner allows that on the second server (C39).

Used for one thing: `@payloadcms/plugin-search` sends pages to Algolia, `libphonenumber-js` checks phone numbers, `qrcode` makes the codes on the print menus, `react-zoom-pan-pinch` is the viewer of the menu designs, `simple-icons` has the brand icons of the social links.

Official guides, all in [medusajs/examples](https://github.com/medusajs/examples): `product-builder`, `bundled-products`, `first-purchase-discount`, `loyalty-points`, `preorder`, `invoice-generator`, `product-reviews`, `wishlist-plugin`, `re-order`, `restock-notification`, `product-feed`, `phone-auth`, `resend-integration`, `slack-integration`, `mailchimp-integration`, `abandoned-cart`, `algolia-integration`, `payload-integration`, `sentry-integration`, `restaurant-marketplace`, `ticket-booking`. The ones checked are made for Medusa 2.14.0, so each is first brought to the installed version.

Legal pages read by the review: [cookies](https://www.autoriteitpersoonsgegevens.nl/themas/internet-slimme-apparaten/cookies/vuistregels-heldere-cookiebanners), [reviews](https://www.acm.nl/system/files/documents/acm-leidraad-bescherming-online-consument.pdf), ["was" prices](https://www.acm.nl/system/files/documents/acm-leidraad-prijsweergave-en-vergelijkingen.pdf), [keeping records](https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/ondernemen/administratie/hoelang-moet-u-gegevens-bewaren), [allergens](https://www.nvwa.nl/onderwerpen/voedselveiligheid/allergenen/allergenen-bij-onverpakte-levensmiddelen). For saved allergens only search excerpts could be read.
