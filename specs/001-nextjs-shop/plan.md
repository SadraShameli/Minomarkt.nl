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
  connector/    the print connector in the shop
  observability/ log lines, error reports and the counters of the limits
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

## Decisions that shape everything

| Decision                                               | Why                                                                  | Why not simpler                                                        |
| ------------------------------------------------------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Two databases                                          | Medusa and Payload each change their own tables                      | One database makes every update of one a risk for the other            |
| Order first, payment after                             | A payment must never exist without an order                          | Paying first loses money when making the order fails                   |
| Own amount rows next to Medusa's totals                | Medusa calculates totals again at every read, without VAT per refund | Reports from Medusa's totals can change afterwards and differ by cents |
| `web` between Mollie, Telegram, the printer and Medusa | The addresses must stay on the shop's own address without a redirect | Opening Medusa to the internet makes more of it reachable              |
| A program only for PDF and images                      | Chromium needs memory in bursts and must not touch the shop          | Inside the worker it can stop messages and jobs                        |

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
