# Plan: How the Shop Fits Together

One site for customers (Next.js, with Payload for the pages inside it) and one shop system behind it (Medusa, with its own dashboard for staff). The browser talks only to the site; the site talks to Medusa. Every change to money, points, stock, pickup times and orders goes through one set of workflows in Medusa, whoever starts it. An order exists first and is paid afterwards, so nobody can pay without an order.

What the shop must do stands in [spec.md](spec.md), what the owner decided in [owner-constraints.md](owner-constraints.md), and those win.

## Programs

```text
Customer's browser ──> site (Next.js + Payload) ──inside──> Medusa server ──> PostgreSQL, Redis
Mollie, Telegram, Brevo, Lettermint, print connector ──> site ──rewrite──> Medusa server
Staff's browser ──> staff address ──> Medusa server (dashboard)
Medusa worker: jobs, messages, Telegram, Google, Algolia ──> render (PDF, image)
```

| Program    | Runs                                                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `web`      | Next.js with Payload, compiled to one program with Bun AOT (C80)                                                                   |
| `medusa`   | Medusa server with dashboard                                                                                                       |
| `worker`   | Medusa worker: events, jobs, messages                                                                                              |
| `render`   | Bun with `puppeteer-core` and Chromium; inside only                                                                                |
| `database` | PostgreSQL 19 with two databases, copied by Dokploy's own backup (C47). Only Medusa writes `medusa`, only Payload writes `payload` |
| `redis`    | Events, workflows, locks, sessions and limits. It saves to disk and never throws work away                                         |

Dokploy builds all of it from the repository on the owner's server, set up as sadra.nl (C46, C51, C61). Everything runs on Bun (C26). Only the site is compiled: why the others are not, and how to deploy, stands in `docs/deployment.md`.

**Speed.** Cart and checkout answer in at most 0.32 seconds where the old cart took 0.64 to 0.81 (SC-004), Google's three page measures are "good" on a phone (SC-005), and 50 people can order at once (SC-006).

## Folder

```text
apps/
  medusa/src/   modules, links, workflows, api, jobs, subscribers, telegram, search, admin, cli, lib
  web/src/      app, blocks, views, content, features, components, server
  render/       PDF and image
packages/
  shared/       values, shapes, limits, dates and the mode of the shop
  money/        cents, euros and every division
  emails/       all mail, SMS and Telegram texts
  print/        receipt layout and the protocol of the connector
  observability/ log lines, error reports, figures, profiles and the counters of the limits
  theme/        Tailwind theme and fonts
scripts/        the logins of the site and Medusa in the database, for the deploy
tests/          integration, money, telegram, e2e, load and the fakes
docs/           deployment, testing, measuring
```

`packages/*` use no app. The site never reads Medusa's database and Medusa never Payload's. A feature uses another feature through its `index.ts`, or by its own path when the index would load server code in the browser or a whole screen on every page. Modules in Medusa know no other module; workflows join them.

## Contracts

| Contract                                                   | Fixes                                                                    |
| ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| [workflows.md](contracts/workflows.md)                     | Every change, its lock, its key, who may start it, and the way of paying |
| [hooks.md](contracts/hooks.md)                             | The one handler per Medusa hook                                          |
| [shared-types.md](contracts/shared-types.md)               | Fixed values, shapes, error codes                                        |
| [store-api.md](contracts/store-api.md)                     | Site to Medusa, cookies, how fresh data is                               |
| [admin-api.md](contracts/admin-api.md)                     | Roles, staff actions, dashboard pages, Telegram                          |
| [events-and-messages.md](contracts/events-and-messages.md) | Events, once-only messages, jobs, statistics                             |
| [machine-addresses.md](contracts/machine-addresses.md)     | Every public and internal address                                        |
| [content.md](contracts/content.md)                         | Payload next to Medusa, cache, staff sign-in                             |
| [data-move.md](contracts/data-move.md)                     | Old to new, until the switch                                             |

The tables stand in [data-model.md](data-model.md), the rules for money M1 to M19 in [money-rules.md](money-rules.md).

## Parts

The specs and contracts name a part by its number.

| Part | Spec                                                                  |
| ---- | --------------------------------------------------------------------- |
| P01  | [Base](../002-base/spec.md): modes, programs                          |
| P02  | [Money](../003-money/spec.md): amounts, orders, payments, stock       |
| P03  | [Access](../004-access/spec.md): roles, limits, log                   |
| P04  | [Messages base](../005-messages-base/spec.md): sending once, jobs     |
| P05  | [Design base](../006-design-base/spec.md): theme, frame, movement     |
| P06  | [Content base](../007-content-base/spec.md): Payload, photos, reading |
| P10  | [Catalogue](../010-catalogue/spec.md)                                 |
| P11  | [Menu and dish](../011-menu/spec.md)                                  |
| P12  | [Cart](../012-cart/spec.md)                                           |
| P13  | [Checkout and order page](../013-checkout/spec.md)                    |
| P14  | [Account](../014-account/spec.md)                                     |
| P15  | [Search](../015-search/spec.md)                                       |
| P16  | [Orders for staff](../016-staff-orders/spec.md)                       |
| P17  | [Telegram](../017-telegram/spec.md)                                   |
| P18  | [Printing and receipts](../018-printing/spec.md)                      |
| P19  | [Reports and VAT](../019-reports/spec.md)                             |
| P20  | [Mail and SMS texts](../020-messages/spec.md)                         |
| P21  | [Customers for staff](../021-customers/spec.md)                       |
| P22  | [Requests and newsletter](../022-requests/spec.md)                    |
| P23  | [Pages](../023-pages/spec.md)                                         |
| P24  | [Menu designs](../024-menu-designs/spec.md)                           |
| P25  | [Being found](../025-findability/spec.md)                             |
| P26  | [Cookies and measuring](../026-measuring/spec.md)                     |
| P27  | [Google services](../027-google/spec.md)                              |
| P28  | [Settings, status and commands](../028-settings/spec.md)              |
| P29  | [Running](../029-running/spec.md)                                     |
| P30  | [Moving the data](../030-data-move/spec.md), until the switch         |
| P31  | [Languages](../031-languages/spec.md)                                 |
| P32  | [Kept pages and fresh data](../032-kept-pages/spec.md)                |
| P33  | [Telemetry](../033-telemetry/spec.md): figures, alerts, profiles      |

## Decisions that shape everything

| Decision                                               | Why                                                                  | Why not simpler                                                        |
| ------------------------------------------------------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Two databases                                          | Medusa and Payload each change their own tables                      | One database makes every update of one a risk for the other            |
| Order first, payment after                             | A payment must never exist without an order                          | Paying first loses money when making the order fails                   |
| Own amount rows next to Medusa's totals                | Medusa calculates totals again at every read, without VAT per refund | Reports from Medusa's totals can change afterwards and differ by cents |
| `web` between Mollie, Telegram, the printer and Medusa | The addresses must stay on the shop's own address without a redirect | Opening Medusa to the internet makes more of it reachable              |
| A program only for PDF and images                      | Chromium needs memory in bursts and must not touch the shop          | Inside the worker it can stop messages and jobs                        |

## Packages, and what was searched

Every package that somebody chose (C4). Stars and downloads belong to the first name in a row. Read on 27 December 2026 from the npm registry, npm's downloads of 27 November to 26 December and GitHub; what was not taken was read on 26 December. The versions stand in the `package.json` files.

| Package                                                                                                                                                                                                                                              | For                                             | Searched, and why not                                                                                                                                   | First year | Stars   | Downloads a month |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------- | ----------------- |
| [`@medusajs/medusa`](https://www.npmjs.com/package/@medusajs/medusa) with `framework`, `core-flows`, `cli`, `admin-sdk`, `dashboard`, `ui`, `icons`                                                                                                  | The shop system and its dashboard               | The owner's choice (C10, C25)                                                                                                                           | 2020       | 37,935  | 1,434,332         |
| [`payload`](https://www.npmjs.com/package/payload) with `next`, `ui`, `db-postgres`, `richtext-lexical`, `translations`, `live-preview-react`, `plugin-seo`                                                                                          | Pages, photos and texts                         | The owner's choice (C10). next-seo and next-sitemap: Next.js and Payload do it                                                                          | 2015       | 46,403  | 6,587,997         |
| [`next`](https://www.npmjs.com/package/next)                                                                                                                                                                                                         | The site, and Tag Manager                       | The owner's choice (C10)                                                                                                                                | 2011       | 144,121 | 397,958,485       |
| [`react`](https://www.npmjs.com/package/react), [`react-dom`](https://www.npmjs.com/package/react-dom)                                                                                                                                               | Every screen, mail and receipt                  | Asked for by Next.js and Medusa                                                                                                                         | 2011       | 251,670 | 1,224,881,336     |
| [`mollie-api-typescript`](https://www.npmjs.com/package/mollie-api-typescript)                                                                                                                                                                       | Paying and refunding                            | `@mollie/api-client`: Mollie itself calls it in maintenance mode (C65). Seven Medusa plugins, 0 to 33 stars: none handles an order that is not paid yet | 2025       | 24      | 114,025           |
| [`next-intl`](https://www.npmjs.com/package/next-intl), [`use-intl`](https://www.npmjs.com/package/use-intl), [`@eloqnt/icu-minify`](https://www.npmjs.com/package/@eloqnt/icu-minify)                                                               | Eight languages                                 | No search: as in sadra.nl (C79). `icu-minify` is next-intl's own part (C91)                                                                             | 2020       | 4,406   | 44,258,399        |
| [`react-email`](https://www.npmjs.com/package/react-email), [`@react-email/ui`](https://www.npmjs.com/package/@react-email/ui)                                                                                                                       | Mails and their preview                         | `@react-email/components`: its older form (C91)                                                                                                         | 2016       | 20,103  | 35,498,625        |
| [`lettermint`](https://www.npmjs.com/package/lettermint)                                                                                                                                                                                             | Sending the shop's mail                         | Mail over SMTP: no protection against double sending                                                                                                    | 2025       | 12      | 197,228           |
| [`@getbrevo/brevo`](https://www.npmjs.com/package/@getbrevo/brevo)                                                                                                                                                                                   | Newsletter                                      | Brevo's hosted form: loses the design and the link with the account                                                                                     | 2023       | 123     | 1,531,235         |
| [`grammy`](https://www.npmjs.com/package/grammy), [`@grammyjs/conversations`](https://www.npmjs.com/package/@grammyjs/conversations), [`@grammyjs/auto-retry`](https://www.npmjs.com/package/@grammyjs/auto-retry)                                   | Telegram                                        | Telegraf: last release 2024. Medusa's Telegram plugins: 4 stars, or up to 600 downloads. grammY's menu plugin: the worker cannot send its menus         | 2021       | 3,831   | 13,369,437        |
| [`google-auth-library`](https://www.npmjs.com/package/google-auth-library), [`@google-analytics/data`](https://www.npmjs.com/package/@google-analytics/data), [`@googleapis/searchconsole`](https://www.npmjs.com/package/@googleapis/searchconsole) | Google figures and the menu at Google           | The whole `googleapis`: much larger. `@googleapis/businessprofileperformance`: 50,500 downloads                                                         | 2015       | 3,221   | 652,202,503       |
| [`algoliasearch`](https://www.npmjs.com/package/algoliasearch), [`react-instantsearch`](https://www.npmjs.com/package/react-instantsearch), [`search-insights`](https://www.npmjs.com/package/search-insights)                                       | Search, and its clicks after a yes              | Medusa's Algolia guide: deprecated. PostgreSQL alone: no synonyms. `@medusajs/instantsearch-adapter`: sends every search through Medusa                 | 2013       | 1,384   | 41,081,125        |
| [`shadcn`](https://www.npmjs.com/package/shadcn), [`@base-ui/react`](https://www.npmjs.com/package/@base-ui/react)                                                                                                                                   | Parts of a screen (C5, C11)                     | shadcn on Radix: no longer its default; its drawer uses vaul, last release 2024                                                                         | 2024       | 131,755 | 79,850,661        |
| [`sonner`](https://www.npmjs.com/package/sonner)                                                                                                                                                                                                     | Messages on the screen                          | First shadcn's Toast; sonner since 27 December 2026, as in sadra.nl                                                                                     | 2023       | 13,833  | 259,561,470       |
| [`embla-carousel-react`](https://www.npmjs.com/package/embla-carousel-react)                                                                                                                                                                         | Rows of dishes and reviews                      | Swiper: larger, not in shadcn                                                                                                                           | 2019       | 8,715   | 120,709,417       |
| [`motion`](https://www.npmjs.com/package/motion)                                                                                                                                                                                                     | Movement                                        | GSAP: own licence, larger                                                                                                                               | 2013       | 37,508  | 172,113,054       |
| [`lucide-react`](https://www.npmjs.com/package/lucide-react), [`simple-icons`](https://www.npmjs.com/package/simple-icons)                                                                                                                           | Icons, and the brands that lucide does not have | No search: lucide comes with shadcn and is in the sister projects                                                                                       | 2020       | 26,797  | 632,378,169       |
| [`tailwindcss`](https://www.npmjs.com/package/tailwindcss)                                                                                                                                                                                           | All styles                                      | The owner's choice (C11)                                                                                                                                | 2017       | 99,281  | 834,534,043       |
| [`react-hook-form`](https://www.npmjs.com/package/react-hook-form), [`@hookform/resolvers`](https://www.npmjs.com/package/@hookform/resolvers)                                                                                                       | Forms                                           | Payload's form builder: only checks that a value is not empty                                                                                           | 2019       | 44,966  | 288,877,643       |
| [`zod`](https://www.npmjs.com/package/zod)                                                                                                                                                                                                           | Checking everything from outside                | No search: Medusa's own choice too                                                                                                                      | 2020       | 44,723  | 2,030,561,589     |
| [`nuqs`](https://www.npmjs.com/package/nuqs)                                                                                                                                                                                                         | Filters in the address                          | InstantSearch's routing: ties the filters to Algolia                                                                                                    | 2023       | 10,937  | 36,014,692        |
| [`vanilla-cookieconsent`](https://www.npmjs.com/package/vanilla-cookieconsent)                                                                                                                                                                       | The cookie choice, without its screens          | c15t: heavier, and its browser-only mode is not advised for live use. klaro: last release 2024                                                          | 2021       | 5,829   | 3,388,976         |
| [`@vis.gl/react-google-maps`](https://www.npmjs.com/package/@vis.gl/react-google-maps)                                                                                                                                                               | The map                                         | Google's embed: not our colours                                                                                                                         | 2023       | 1,968   | 12,611,740        |
| Cloudflare Turnstile, its own script                                                                                                                                                                                                                 | Captcha on the public forms (C103)              | In the place of ALTCHA; no package needed                                                                                                               |            |         |                   |
| [`schema-dts`](https://www.npmjs.com/package/schema-dts)                                                                                                                                                                                             | Types of what Google reads                      | next-seo: Next.js does the rest                                                                                                                         | 2018       | 1,278   | 18,046,153        |
| [`date-fns`](https://www.npmjs.com/package/date-fns), [`@date-fns/tz`](https://www.npmjs.com/package/@date-fns/tz)                                                                                                                                   | Days and times                                  | `opening_hours`: 258 stars                                                                                                                              | 2014       | 36,673  | 528,429,757       |
| [`cron-parser`](https://www.npmjs.com/package/cron-parser)                                                                                                                                                                                           | The times of a job                              | No search: Medusa reads its own jobs with it                                                                                                            | 2012       | 1,501   | 152,651,184       |
| [`papaparse`](https://www.npmjs.com/package/papaparse)                                                                                                                                                                                               | Table files                                     | First `json-2-csv`; papaparse since 27 December 2026, as in sadra.nl                                                                                    | 2014       | 13,623  | 115,315,630       |
| [`qrcode.react`](https://www.npmjs.com/package/qrcode.react)                                                                                                                                                                                         | Codes on the printed menus                      | First `qrcode`; this one since 27 December 2026, as in shiftpilot                                                                                       | 2014       | 4,300   | 70,572,832        |
| [`libphonenumber-js`](https://www.npmjs.com/package/libphonenumber-js)                                                                                                                                                                               | Phone numbers                                   | No search written down                                                                                                                                  | 2016       | 3,010   | 200,796,911       |
| [`fflate`](https://www.npmjs.com/package/fflate)                                                                                                                                                                                                     | The ZIP of the menu files                       | No search written down                                                                                                                                  | 2020       | 3,155   | 770,753,354       |
| [`feed`](https://www.npmjs.com/package/feed)                                                                                                                                                                                                         | The news feed                                   | No search written down                                                                                                                                  | 2013       | 1,417   | 10,179,411        |
| [`sharp`](https://www.npmjs.com/package/sharp), [`svgo`](https://www.npmjs.com/package/svgo)                                                                                                                                                         | Photos and drawings                             | Payload asks for sharp, and only refuses a dangerous drawing: svgo cleans it                                                                            | 2013       | 32,966  | 783,371,022       |
| [`puppeteer-core`](https://www.npmjs.com/package/puppeteer-core)                                                                                                                                                                                     | PDF and images                                  | pdfmake, react-pdf, pdfkit: PDF only, so a second layout                                                                                                | 2018       | 96,008  | 153,557,644       |
| [`@napi-rs/keyring`](https://www.npmjs.com/package/@napi-rs/keyring), [`iconv-lite`](https://www.npmjs.com/package/iconv-lite)                                                                                                                       | The print connector, which moved unchanged      | node-thermal-printer: cannot say "uncertain". ipp: from 2018. PrintNode, Star CloudPRNT, QZ Tray: pairing again                                         | 2023       | 109     | 36,210,131        |
| [`rate-limiter-flexible`](https://www.npmjs.com/package/rate-limiter-flexible), [`redis`](https://www.npmjs.com/package/redis)                                                                                                                       | Limits on attempts                              | Medusa limits only second-step codes; its rate-limit plugin is archived                                                                                 | 2018       | 3,616   | 22,516,535        |
| [`pino`](https://www.npmjs.com/package/pino)                                                                                                                                                                                                         | Log lines                                       | No search: as in the sister projects (C40)                                                                                                              | 2016       | 18,339  | 359,991,323       |
| [`@sentry/bun`](https://www.npmjs.com/package/@sentry/bun), [`@sentry/nextjs`](https://www.npmjs.com/package/@sentry/nextjs)                                                                                                                         | Errors and slow pages                           | Pyroscope: needs its own server                                                                                                                         | 2023       | 8,819   | 11,588,405        |
| [`@t3-oss/env-core`](https://www.npmjs.com/package/@t3-oss/env-core), [`@t3-oss/env-nextjs`](https://www.npmjs.com/package/@t3-oss/env-nextjs)                                                                                                       | Checking the settings at the start              | No search: as in the sister projects (C40)                                                                                                              | 2023       | 4,029   | 25,948,667        |
| [`citty`](https://www.npmjs.com/package/citty), [`chalk`](https://www.npmjs.com/package/chalk), [`ora`](https://www.npmjs.com/package/ora)                                                                                                           | The commands (C64)                              | No search: as in the sister projects (C40)                                                                                                              | 2022       | 1,450   | 207,902,606       |
| [`recharts`](https://www.npmjs.com/package/recharts)                                                                                                                                                                                                 | Charts in the dashboard                         | Medusa's parts have no chart. medusa-analytics-studio (6 stars), Agilo (31), RSC-Labs (83). Metabase: one more server                                   | 2015       | 27,977  | 300,640,744       |
| [`vitest`](https://www.npmjs.com/package/vitest), [`@testing-library/react`](https://www.npmjs.com/package/@testing-library/react), [`happy-dom`](https://www.npmjs.com/package/happy-dom)                                                           | Tests of code and parts                         | Medusa's own test kit: only for Jest, and it did not start on Bun                                                                                       | 2021       | 17,696  | 866,190,933       |
| [`@playwright/test`](https://www.npmjs.com/package/@playwright/test), [`@axe-core/playwright`](https://www.npmjs.com/package/@axe-core/playwright), [`otplib`](https://www.npmjs.com/package/otplib)                                                 | Tests in the browser, WCAG, second step         | No search: as in the sister projects (C40)                                                                                                              | 2020       | 103,591 | 588,996,164       |
| [`typescript`](https://www.npmjs.com/package/typescript)                                                                                                                                                                                             | Types                                           | Medusa supports version 7 since 2.22.4                                                                                                                  | 2012       | 112,225 | 2,015,165,238     |
| [`stylelint`](https://www.npmjs.com/package/stylelint), [`stylelint-config-recommended`](https://www.npmjs.com/package/stylelint-config-recommended), [`knip`](https://www.npmjs.com/package/knip)                                                   | Styles and unused code                          | Bun has neither                                                                                                                                         | 2014       | 11,583  | 64,414,744        |

Not in the table, because another package brings or asks for them: `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css` and `react-day-picker` (shadcn), `@tanstack/react-query`, `react-i18next` and `react-router-dom` (Medusa's dashboard, in its versions), `react-is` (recharts), `graphql` (Payload), `@sentry/core`, `@testing-library/dom`, `postcss` and `@tailwindcss/postcss`, `server-only` (React), and all types.

Younger than two years or under a million downloads a month (C3): `lettermint`, `mollie-api-typescript`, `@googleapis/searchconsole` (523,129), `@grammyjs/conversations` (89,590), `@grammyjs/auto-retry` (247,840), `@base-ui/react`, `tw-animate-css`, `@eloqnt/icu-minify` and `@react-email/ui`. Each is the maker's own part of something the owner chose, or that part asks for it; C39, C65 and C91 allow them.

## Own code, and why

Per part it stands in the spec of that part. The large pieces:

| Own code                                       | Reason in one line                                                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mollie provider and payment table              | No plugin handles an order that is not paid yet; the biggest has 33 stars                                                                               |
| Provider for Algolia                           | Medusa's Search Module has an official way to write one, and none is ready                                                                              |
| `packages/money`                               | Medusa divides and rounds discounts differently, which moves cents and VAT                                                                              |
| Pickup times and bookings                      | Medusa has none                                                                                                                                         |
| Choice groups with conditions                  | Medusa's guide has only required text fields                                                                                                            |
| Four price rules of packages                   | The guide knows one                                                                                                                                     |
| Coupon use over account, email and phone       | Medusa counts one attribute                                                                                                                             |
| Points history                                 | The official example stores one total, without expiry or pending points                                                                                 |
| Cancel, refund and order steps around Medusa's | Medusa cancels also when the refund failed, and has no kitchen states                                                                                   |
| VAT provider                                   | Medusa's rates have no start date                                                                                                                       |
| Safety nets after a failed event               | Medusa's bus tries an event a set number of times and then forgets it ([when a listener fails](contracts/events-and-messages.md#when-a-listener-fails)) |
| Tax report and amount rows                     | Medusa's refunds have no VAT, and it has no report                                                                                                      |
| Roles and action log                           | Medusa's own are paid                                                                                                                                   |
| Dashboard pages                                | Medusa has no pickup board, printing, reports, requests or points                                                                                       |
| Telegram commands and cards                    | The rules are this shop's; grammY does the transport                                                                                                    |
| Print queue                                    | The connector in the shop must keep working unchanged                                                                                                   |
| Versions of dishes and packages                | Medusa keeps none, and FR-055 asks to restore                                                                                                           |
| Page blocks, menu designs, drawings            | The shop's own design                                                                                                                                   |
| Copies of photos on disk (`image-cache.ts`)    | Next.js keeps them in its own folder, and the compiled site cannot write there. Next.js has this official place for it                                  |
