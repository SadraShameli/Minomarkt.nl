# Implementation Plan: P19 Reports and VAT

**Spec**: [spec.md](spec.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Waits for**: P02, P03, P04, P27-T001; per task in [roadmap.md](../001-nextjs-shop/roadmap.md)

## Summary

One set of functions reads the figures. The dashboard, Telegram and the files show their result and calculate nothing. Amounts come from `amount_row`; names and pieces from `order_line_amount`; dates and states from the order's own records.

## What is used first

| Need | Used | Source |
| --- | --- | --- |
| Reading over modules | Medusa's Query (`query.graph`) over the module links | Medusa documentation, "Query" |
| Adding up | PostgreSQL, inside the service of the module `ledger` and of `orders` | No sums in the browser |
| Dashboard pages | `defineRouteConfig` from `@medusajs/admin-sdk`; `DataTable`, `ActionMenu`, `RouteDrawer`, `SectionRow` from `@medusajs/dashboard/components`; `Container`, `Heading`, `Tabs`, `Select`, `DatePicker`, `Table`, `Badge`, `Alert`, `Button` from `@medusajs/ui` | Read in the package `@medusajs/dashboard` 2.25.5: these exports are public since 2.21.0 |
| Charts | `recharts` 3.11.3 | research.md: Medusa's own set has no chart |
| Google Analytics | `@google-analytics/data` 7.4.1, `batchRunReports` | Google's own package |
| Search Console | `@googleapis/searchconsole` 11.1.0, `searchanalytics.query` | Same |
| Business profile | Google's address `businessprofileperformance.googleapis.com/v1/locations/<id>:fetchMultiDailyMetricsTimeSeries`, through `googleClient` of P27 (`google-auth-library`) | The package `@googleapis/businessprofileperformance` is little used (C3) and does one call. Today's code calls the same address |
| Mollie's list | `@mollie/api-client` 4.7.0: lists of payments, refunds and chargebacks. The shop's normal key may read them; newest first ([list payments](https://docs.mollie.com/reference/list-payments)) | Settlements need another key ([list settlements](https://docs.mollie.com/reference/list-settlements)), so payouts and costs are not in the comparison; no requirement asks for them |
| Table file | `json-2-csv`, which Medusa itself uses for its export of orders and products | Read in `@medusajs/core-flows` 2.25.5 |
| PDF and image | Render container, one HTML layout | P01, constitution |
| Timed reports | `defineJob` with a Dutch time | [P04](../005-messages-base/plan.md) |
| Sending | `queueMessage` | P04 |

Refused before, with numbers in research.md: medusa-analytics-studio, Agilo, RSC-Labs, Metabase. Medusa has no report for VAT.

## Files

```text
shop/apps/medusa/src/
├── workflows/reports/read/
│   ├── period.ts              period, comparison, Dutch days, closed periods
│   ├── order-facts.ts         per order: day, state, origin, way of paying, notes
│   ├── money-facts.ts         per order and period: sums of amount_row, received, open
│   ├── staff-figures.ts, morning.ts, evening.ts
│   ├── owner-figures.ts, google/{analytics,search,profile}.ts
│   ├── points.ts, deposits.ts, preorders.ts, reviews.ts, search-words.ts
│   ├── order-export.ts        one line per order, for the file
│   ├── standard/<report>.ts   one file per standard report
│   ├── tax.ts                 only amount_row
│   └── mollie.ts              comparison
├── workflows/reports/         make-report.ts, make-tax-report.ts, send-report.ts, table-file.ts, stored-file.ts,
│                              file-layout.tsx and file-layout.css: the layout of a report file
├── jobs/                      morning-report.ts, evening-report.ts, google-figures.ts
├── api/admin/shop/figures/    route.ts, file/route.ts, owner/route.ts, requests/[name]/route.ts,
│                              standard/[name]/route.ts
├── api/admin/shop/tax/        route.ts, file/route.ts, mollie/route.ts, rates/route.ts
├── api/rules/reports.ts
└── admin/
    ├── routes/cijfers/        page.tsx with tabs, parts next to it
    ├── routes/btw/            page.tsx, parts next to it
    └── i18n/reports.ts
shop/tests/browser/reports/
```

"Btw" also holds the rates with a start date. That block and its address `GET` and `POST /tax/rates` (`tax.rate`, owner, with confirmation) are made here; the workflow `set-vat-rate` and the reading of `vat_rate` are P02's (FR-053).

A report as a Telegram message is P17's (`packages/emails/src/chat/report.ts`). The render service is P01's and gets ready HTML through `POST /pdf` and `POST /image`, so this part puts no file there. The layout is written in Tailwind and compiled with Tailwind's own command to one stylesheet, as the receipts of P18 (C11). The line for that command goes to the lead, who owns `package.json`.

## One shape for every report

Every read function returns the same shape, `ReportView`: title, name of the date, what is in it, made on, and blocks with rows. A block is `figures` (label, value, earlier values), `table` (columns and rows), `bars` or `text`. A value has a kind (`cents`, `count`, `percent`, `text`, `day`), so each place writes it in its own way. It stands in `packages/shared` ([shared-types.md](../001-nextjs-shop/contracts/shared-types.md#main-shapes)).

So P17 shows any report with one function, and the files have one layout. A report has no HTML and no ready text for an amount.

## The functions

| Function | Input | Role checked by the caller | Used by |
| --- | --- | --- | --- |
| `readStaffFigures` | Period, compare | Staff only for today | Page, `/cijfers`, `/vandaag`, files |
| `readMorningReport`, `readEveningReport` | Moment | Staff | Jobs, `/ochtend`, `/avond`, page |
| `readOwnerFigures` | Day, week or month, today | Owner | Job, `/analyse`, page |
| `readPointsFigures` | Days, or what expires | Owner | `/puntenstats`, page |
| `readDeposits` | Category or none, period | Staff | `/statiegeld`, page |
| `readPreorders` | Today | Staff | `/preorders`, page |
| `readReviewFigures` | Moment, period | Staff | `/reviews`, page |
| `readSearchWords` | 1 to 90 days | Owner | Page "Cijfers", files |
| `readOrderExport` | Period, date, states; 500 orders at a time | Owner | The file with all orders |
| `readStandardReport` | Name, period, date, compare, sorting | Owner | Page, files |
| `readTaxReport` | Period | Owner | Page "Btw", files |
| `compareWithMollie` | Period | Owner | Page "Btw" |

Names and files are fixed in [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#shared-read-functions). For "what is off" the morning report uses `readAvailability` of P10.

The role is checked in the route, the command or the job, with `figures.download`, `figures.period` and `tax.download`. A function that gets a period that staff may not see is never called: `periodAllowed(role, period)` is one function for all callers.

## The tax day

FR-053 wants one date for rate and report. `amount_row` holds its own tax day, so a closed quarter never changes when an order moves. P02 writes it by the rules in [data-model.md](../001-nextjs-shop/data-model.md#ledger):

| Row | Tax day |
| --- | --- |
| `sale` | The order's tax day by `ordering.vatDay` at the moment of writing |
| `change` | The later one of the order's tax day and the booked day, so a change never touches a quarter that has passed |
| `refund`, `refund_failed`, `chargeback`, `chargeback_reversed` | The booked day |
| `reversed` | The tax day of the sale it takes back when that day is still to come, else the booked day |

When an order moves over a tax day while `ordering.vatDay` is the pickup day, P02 writes `reversed` on the old day and `sale` on the new day. `tax.ts` reads only this column, so with the answer "besteldag" nothing else changes.

## How the figures are read

1. `money-facts.ts` lets PostgreSQL add up `amount_row` per order, kind, part and rate for a set of orders or for a period. Nothing is kept: a report is always fresh. The table has indexes on `booked_on`, tax day and order.
2. `order-facts.ts` reads the orders of a period through Medusa's Query, 500 at a time.
3. Money received, given back and still open comes from `readOrderMoney` of P02 and nowhere else, so an order with online and cash money is right (M13). Cash is `cash_payment` that was not taken back.
   A `reversed` row that a later `sale` of the same order follows on is one move, not a loss: `money-facts.ts` has one function that pairs them, used by every report outside the tax report. The tax report shows both, each on its own day.
4. "At the same time of day" filters on placed at, before adding up.
5. The check of FR-052 has two parts, both to the cent. **Sums:** per order in code against PostgreSQL. **Sources:** the rows of an order against what the order itself says, so a row that was written twice or never is found too:

| Rows of one order, of all days | Must equal |
| --- | --- |
| All rows together, net and VAT | `order_line_amount` of now, less what was refunded of each line, less chargebacks that are not reversed |
| All rows together, net, of an order that is cancelled or not picked up | What was paid less what went back: `mollie_payment` (`booked`), `cash_payment`, `refund_record` of both purposes, chargebacks |
| `refund`, `refund_failed` | Accepted refunds in `refund_record` with purpose `order` that did not fail later, for payments with outcome `booked` |

   A refund with purpose `difference` belongs to the row `change` and must have no rows of its own. This follows M8 as the second review corrected it.

## Google

- `googleClient(permission)` of P27 (`lib/google/client.ts`) gives a signed-in Google client or a refusal. This part asks for `analytics.readonly`, `webmasters.readonly` and `business.manage`. Each permission works by itself, so one that is missing empties only its own block.
- Property, Search Console site and location come from the setting group `google`.
- Last complete day: Analytics yesterday; Search Console the newest day in the past 10 days; business profile the newest day in the past 14 days. As today.
- The business profile gives a week or month only when each day has figures; else "Nog niet volledig".
- Each answer is checked with a schema and kept for a day in Redis, per source, kind of period and day. A fault is not kept.

## Files that staff download

| Format | How | Limit |
| --- | --- | --- |
| PDF | Render container, A4, pages numbered, a heading stays with its first row | |
| PNG | Same layout as one long image | 12,000 pixels high; longer: "Kies PDF" |
| Table | CSV with `;`, UTF-8 with the mark that Excel needs, decimal comma, `preventCsvInjection` on | Above 10,000 rows in the background |

The file is made from the `ReportView` that was shown, asked again with the same period. The name is `mino-<report>-<period>.<ext>`. A download is written in the action log; the report's content is not.

A file of the background is stored in the table `report_file` of P02, not on a disk: person, kind, name, type of file, state (`working`, `ready`, `failed`), the file encrypted with the function of the settings (P03's `cipher.ts`), and its end after 24 hours. `GET /figures/file` answers such a request with the id. `GET /figures/file?id=` gives the state, and then the file, only to the person who asked and only while they still have the role; everyone else gets `not_found`. P29-T019 deletes the rows whose end has passed. A turn that was stopped halfway is started again by the engine; a row that is still `working` after 30 minutes says "Mislukt. Probeer het opnieuw." The order export goes this way always, other files above 10,000 rows. The largest file is 50 MB; a larger one asks for a shorter period.

## Jobs

| Job | When | Does |
| --- | --- | --- |
| `morning-report` | 09:00 | `send-report` for the morning report |
| `google-figures` | After `morning-report` | Day; on Thursday also week; on the 4th also month |
| `evening-report` | 21:00 | `send-report` for the evening report |

`google-figures` starts when `morning-report` is finished, also when that one was late. A missed job still runs within one hour. On the day of the switch they run by the command of switch-plan.md. Which sources fail is written in `job_run`; a failed source does not make the job fail.

## Limits and faults

| Fault | Handling |
| --- | --- |
| Google refuses the sign-in | Block "Niet beschikbaar. Verbind Google opnieuw" with the page; the job's row says so; no alert every day |
| Google is slow | 10 seconds per call, which this part asks of `googleClient`, then "Niet beschikbaar" |
| Mollie slow or down | 10 seconds per page of its list; no half comparison |
| Mollie's list is long | Read newest first until a payment is older than the period with a margin of 31 days, because a payment can be made before the period and paid in it |
| Render container down | The table file still works; PDF and PNG say "Probeer het later opnieuw" |
| Sums differ (FR-052) | Shown on the page and in the file. `make-tax-report` raises `figures_differ`, once per period and difference; `GET /tax` starts the same workflow without a file, so the alert has one place |
| Too long a period | At most 10 years; the choice stops at the first order |
| A report asked twice at once | Two readings, no lock: nothing is written |

## Contracts

[data-model.md](../001-nextjs-shop/data-model.md) (`ledger`, `orders`, `payments`, `pickup`, `points`, `reviews`), [workflows.md](../001-nextjs-shop/contracts/workflows.md), [admin-api.md](../001-nextjs-shop/contracts/admin-api.md) (`figures.*`, `tax.download`, `tax.rate`, `GET /figures/requests/search-words`, `GET /figures/file?id=`, pages "Cijfers" and "Btw"), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) (keys, jobs, `ReportKind`, `figures_differ`), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md).

## Own code, and why

| Own code | Why |
| --- | --- |
| Tax report | Medusa has none and its refunds have no VAT (M8). Searches in research.md, section 1 |
| Staff figures | Pickup day, kitchen states, cash at pickup: Medusa does not know them |
| Standard reports | Medusa's dashboard has lists and an order export, no reports |
| Comparison with Mollie | No plugin; the rules are ours |
| Turning Google's answers into our figures | Google's packages only fetch them |
| The file with all orders | Medusa's own export needs its File Module, which puts the file at a public address, and has no pickup time, package, points or VAT per rate |
| Search words | Algolia's own figures are not in the free plan and miss our own search; the table `search_word` counts both |

## Constitution check

- [x] Money exact: whole cents, added by PostgreSQL, one source, two ways of adding compared.
- [x] Existing solutions first: table above.
- [x] Medusa's dashboard with Medusa's own components, in Dutch (C25). Charts are the one exception, with the reason.
- [x] No red: chart and badge colours are Medusa's neutral, green, blue and orange.
- [x] Privacy: only the customers report, "Bestellingen" and the file with all orders hold names; they are for the owner and logged, and a stored file is encrypted and gone after 24 hours. Search words have no visitor.
- [x] Nothing dropped: all 26 report lines are in the tasks.
- [x] Tests written, not run (C6, C7). No figures of the real shop in code, tests or this folder.
