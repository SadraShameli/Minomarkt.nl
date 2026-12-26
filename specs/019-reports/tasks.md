# Tasks: P19 Reports and VAT

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Lines**: [coverage.md](../001-nextjs-shop/coverage.md)

Rules: `[P]` can run side by side with other `[P]` tasks of the same group once its own "waits for" is done. "Waits for" follows [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". Tests are written in the task and run by nobody before the final round (C6). All tests use invented amounts.

## Base

- [ ] **P19-T001** Periods: Dutch days, closed week and month, period before, same period last year, same time of day, who may see which period
  - Files: `shop/apps/medusa/src/workflows/reports/read/period.ts`, `shop/apps/medusa/src/workflows/reports/read/period.test.ts`
  - Lines: FR-045; Staff: comparison with earlier periods; See sales over a chosen period
  - Waits for: P02-T001 to T011; P03-T005
  - Done when: Right around midnight, both clock changes, the turn of the year and 29 February; staff get only today

- [ ] **P19-T002** [P] Facts per order: pickup day, placed, state, origin, way of paying, notes
  - Files: `shop/apps/medusa/src/workflows/reports/read/order-facts.ts`, `shop/apps/medusa/src/workflows/reports/read/order-facts.test.ts`
  - Lines: FR-044
  - Waits for: P02-T001 to T011; P03-T005; P19-T001
  - Done when: A cancelled order still has its last pickup day; an order without a time is counted apart

- [ ] **P19-T003** [P] Money per order and per period from the ledger; money received; open amount
  - Files: `shop/apps/medusa/src/workflows/reports/read/money-facts.ts`, `shop/apps/medusa/src/workflows/reports/read/money-facts.test.ts`
  - Lines: FR-052; Staff: cash received and still due
  - Waits for: P02-T001 to T011, T038, T046; P03-T005; P19-T001
  - Holds: pairs a `reversed` with the `sale` that follows on it; money through `readOrderMoney`
  - Done when: An order paid online with a difference paid at pickup is right in both ways of paying; a failed refund is taken off again; an order that moved over a tax day, one picked up after "not picked up", and one whose pickup was put back each count once

- [ ] **P19-T004** [P] Helpers that build a `ReportView`, with the line that names the date and what is in it
  - Files: `shop/apps/medusa/src/workflows/reports/read/view.ts`, `shop/apps/medusa/src/workflows/reports/read/view.test.ts`
  - Lines: FR-045
  - Waits for: P02-T001 to T011; P03-T005
  - Done when: A report without a date line cannot be built

## Staff and daily reports

- [ ] **P19-T005** Staff figures: value, orders, average, paid, refunded, still due, dishes, hours, days, origin, way of paying, outcome, notes, cash
  - Files: `shop/apps/medusa/src/workflows/reports/read/staff-figures.ts`, `shop/apps/medusa/src/workflows/reports/read/staff-figures.test.ts`
  - Lines: Staff: sales; Staff: orders; Staff: best-selling dishes; Staff: busiest hours; Staff: figures per day; Staff: order source; Staff: payment method; Staff: outcome; Staff: cash received and still due
  - Waits for: P02-T001 to T011; P03-T005; P19-T002 to T004
  - Done when: Each figure of the spec's table has a test with an invented day that holds every order state

- [ ] **P19-T006** [P] Comparison lines for today, evening, 7 and 30 days, own period
  - Files: `shop/apps/medusa/src/workflows/reports/read/compare.ts`, `shop/apps/medusa/src/workflows/reports/read/compare.test.ts`
  - Lines: Staff: comparison with earlier periods
  - Waits for: P02-T001 to T011; P03-T005; P19-T005
  - Done when: No percentage when the earlier amount is zero; today is compared at the same time of day

- [ ] **P19-T007** [P] Morning report and evening report
  - Files: `shop/apps/medusa/src/workflows/reports/read/morning.ts`, `shop/apps/medusa/src/workflows/reports/read/evening.ts`, `shop/apps/medusa/src/workflows/reports/read/daily.test.ts`
  - Lines: FR-044; Morning report; Evening report
  - Waits for: P02-T001 to T011; P03-T005; P19-T005, T006
  - Done when: Every row of the spec's table is there, also on a day without orders and on a closed day

- [ ] **P19-T008** [P] Sending a report once per chat and day; the jobs of 09:00 and 21:00
  - Files: `shop/apps/medusa/src/workflows/reports/send-report.ts`, `shop/apps/medusa/src/jobs/morning-report.ts`, `shop/apps/medusa/src/jobs/evening-report.ts`, `shop/apps/medusa/src/workflows/reports/send-report.test.ts`
  - Lines: FR-044; Morning report; Evening report
  - Waits for: P02-T001 to T011; P03-T005; P04-T002, T007; P19-T007
  - Done when: Scenario 10; the key is `report:<kind>:<day>:<chat>`; a second start on the same day sends nothing

## Owner figures

- [ ] **P19-T009** [P] Google Analytics: visitors, visits and channels
  - Files: `shop/apps/medusa/src/workflows/reports/read/google/analytics.ts`, `shop/apps/medusa/src/workflows/reports/read/google/analytics.test.ts`
  - Lines: Owner: visitors
  - Waits for: P02-T001 to T011; P03-T005; P19-T001, T004; P27-T001
  - Done when: Channels are tested in the order of the spec; an answer with another shape gives "Niet beschikbaar"

- [ ] **P19-T010** [P] Search Console and business profile
  - Files: `shop/apps/medusa/src/workflows/reports/read/google/search.ts`, `shop/apps/medusa/src/workflows/reports/read/google/profile.ts`, `shop/apps/medusa/src/workflows/reports/read/google/search.test.ts`, `shop/apps/medusa/src/workflows/reports/read/google/profile.test.ts`
  - Lines: Owner: Google search and Google business profile together
  - Waits for: P02-T001 to T011; P03-T005; P19-T001, T004; P27-T001
  - Done when: The last complete day is found; a week with a missing day is "Nog niet volledig"

- [ ] **P19-T011** Owner figures for day, week and month with comparisons, a day in Redis, each source by itself
  - Files: `shop/apps/medusa/src/workflows/reports/read/owner-figures.ts`, `shop/apps/medusa/src/workflows/reports/read/owner-figures.test.ts`
  - Lines: Owner: day; Owner: week and month with orders; Owner: visitors; Owner: Google search and Google business profile together
  - Waits for: P02-T001 to T011; P03-T005; P19-T005, T009, T010
  - Done when: Scenario 7; one source that fails leaves the others

- [ ] **P19-T012** [P] Job for the owner figures after the morning report
  - Files: `shop/apps/medusa/src/jobs/google-figures.ts`, `shop/apps/medusa/src/jobs/google-figures.test.ts`
  - Lines: Google figures to the owners, after the morning report: yesterday every day, the past week on Thursday, the past month on the 4th
  - Waits for: P02-T001 to T011; P03-T005; P19-T008, T011
  - Done when: Scenario 8; only the owners' own chats get them

## Reports on request

- [ ] **P19-T013** [P] Points report with what expires in 30 days
  - Files: `shop/apps/medusa/src/workflows/reports/read/points.ts`, `shop/apps/medusa/src/workflows/reports/read/points.test.ts`
  - Lines: On request: points
  - Waits for: P02-T001 to T011; P03-T005; P19-T004
  - Done when: The sum of the balances equals the sum of the final entries; held and pending points are not in it

- [ ] **P19-T014** [P] Deposits report
  - Files: `shop/apps/medusa/src/workflows/reports/read/deposits.ts`, `shop/apps/medusa/src/workflows/reports/read/deposits.test.ts`
  - Lines: On request: deposits
  - Waits for: P02-T001 to T011; P03-T005; P19-T003, T004
  - Holds: per dish price, deposit, price without deposit and number of choice groups; dishes without a deposit in the chosen category, with their number
  - Done when: With the deposit switched off it still lists the dishes and says that it is off; a dish without a price has no amount without deposit

- [ ] **P19-T015** [P] Preorders report
  - Files: `shop/apps/medusa/src/workflows/reports/read/preorders.ts`, `shop/apps/medusa/src/workflows/reports/read/preorders.test.ts`
  - Lines: On request: preorders
  - Waits for: P02-T001 to T011; P03-T005; P19-T002, T004
  - Done when: Refunded pieces are taken off; picked up orders are ordered but not "still to prepare"

- [ ] **P19-T016** [P] Reviews report
  - Files: `shop/apps/medusa/src/workflows/reports/read/reviews.ts`, `shop/apps/medusa/src/workflows/reports/read/reviews.test.ts`
  - Lines: On request: reviews
  - Waits for: P02-T001 to T011; P03-T005; P19-T004
  - Done when: Every reason for skipping has its Dutch name; it uses the same rule as the sending of P20

- [ ] **P19-T031** [P] Search words: most searched, and without a result
  - Files: `shop/apps/medusa/src/workflows/reports/read/search-words.ts`, `shop/apps/medusa/src/workflows/reports/read/search-words.test.ts`
  - Lines: On request: Zoekwoorden
  - Waits for: P02-T001 to T011; P03-T005; P19-T001, T004
  - Done when: Scenario 14; 91 days is refused; the same word in capitals is one word; no list shows a visitor

## Standard reports

- [ ] **P19-T017** Standard reports: sales and orders
  - Files: `shop/apps/medusa/src/workflows/reports/read/standard/sales.ts`, `shop/apps/medusa/src/workflows/reports/read/standard/orders.ts`, `shop/apps/medusa/src/workflows/reports/read/standard/orders.test.ts`
  - Lines: Standard shop reports: orders
  - Waits for: P02-T001 to T011; P03-T005; P19-T002 to T004
  - Done when: The columns of the spec; the total row equals the tax report's total for the same days when the setting is the booking day

- [ ] **P19-T018** [P] Standard reports: dishes and categories
  - Files: `shop/apps/medusa/src/workflows/reports/read/standard/dishes.ts`, `shop/apps/medusa/src/workflows/reports/read/standard/categories.ts`, `shop/apps/medusa/src/workflows/reports/read/standard/dishes.test.ts`
  - Lines: Standard shop reports: dishes; Standard shop reports: categories
  - Waits for: P02-T001 to T011; P03-T005; P19-T002 to T004
  - Done when: Choices are shown under their dish; a dish in two categories is counted once in the total; a removed dish keeps its name

- [ ] **P19-T019** [P] Standard reports: coupons and customers
  - Files: `shop/apps/medusa/src/workflows/reports/read/standard/coupons.ts`, `shop/apps/medusa/src/workflows/reports/read/standard/customers.ts`, `shop/apps/medusa/src/workflows/reports/read/standard/customers.test.ts`
  - Lines: Standard shop reports: coupons; Standard shop reports: customers
  - Waits for: P02-T001 to T011; P03-T005; P19-T002 to T004
  - Done when: Guests with the same address or phone are one customer; an erased person is "Verwijderde klant"

- [ ] **P19-T020** [P] Standard reports: stock and VAT per rate
  - Files: `shop/apps/medusa/src/workflows/reports/read/standard/stock.ts`, `shop/apps/medusa/src/workflows/reports/read/standard/vat.ts`, `shop/apps/medusa/src/workflows/reports/read/standard/stock.test.ts`
  - Lines: Standard shop reports: stock and tax
  - Waits for: P02-T001 to T011, T036; P03-T005; P19-T003, T004
  - Done when: Dishes and choices without a number are "Onbeperkt"; VAT per rate reads the same rows as the tax report

- [ ] **P19-T032** [P] Lines of the file with all orders
  - Files: `shop/apps/medusa/src/workflows/reports/read/order-export.ts`, `shop/apps/medusa/src/workflows/reports/read/order-export.test.ts`
  - Lines: Download sales figures; Downloads: image and table file
  - Waits for: P02-T001 to T011; P03-T005; P19-T001 to T003
  - Done when: One line per order with every column of the spec; an erased person has no name, phone, email or note; a year is read in parts of 500

## Tax and Mollie

- [ ] **P19-T021** Tax report from `amount_row` only, with the check of FR-052
  - Files: `shop/apps/medusa/src/workflows/reports/read/tax.ts`, `shop/apps/medusa/src/workflows/reports/read/tax.test.ts`
  - Lines: FR-051; FR-052; FR-045
  - Waits for: P02-T001 to T011; P03-T005; P19-T001, T003, T004
  - Holds: the two parts of the check in the plan, sums and sources
  - Done when: Scenarios 2 to 5 and 16; tests make a row wrong, write one twice and leave one out, and each time the difference is shown with its order

- [ ] **P19-T022** [P] Calculation of a past quarter for comparing with the old shop: one line per old order and refund, per rate
  - Files: `shop/apps/medusa/src/workflows/reports/read/tax-lines.ts`, `shop/apps/medusa/src/workflows/reports/read/tax-lines.test.ts`
  - Lines: SC-012
  - Waits for: P02-T001 to T011; P03-T005; P19-T021
  - Done when: The lead can lay its lines next to the list from the old orders in the rehearsal (P30); every difference has a place for its reason

- [ ] **P19-T023** [P] Comparison with Mollie
  - Files: `shop/apps/medusa/src/workflows/reports/read/mollie.ts`, `shop/apps/medusa/src/workflows/reports/read/mollie.test.ts`
  - Lines: FR-052
  - Waits for: P02-T001 to T011, T045; P03-T005; P19-T003, T004
  - Done when: Scenario 11; every row of the spec's table "Comparison with Mollie" has a test with a pretend Mollie; no half result

## Files, addresses and pages

- [ ] **P19-T024** Workflows for files: PDF, image and table; one layout as HTML for the render service; large tables in the background
  - Files: `shop/apps/medusa/src/workflows/reports/make-report.ts`, `shop/apps/medusa/src/workflows/reports/make-tax-report.ts`, `shop/apps/medusa/src/workflows/reports/table-file.ts`, `shop/apps/medusa/src/workflows/reports/stored-file.ts`, `shop/apps/medusa/src/workflows/reports/stored-file.test.ts`, `shop/apps/medusa/src/workflows/reports/file-layout.tsx`, `shop/apps/medusa/src/workflows/reports/file-layout.css`, `shop/apps/medusa/src/workflows/reports/table-file.test.ts`
  - Lines: Downloads: PDF; Downloads: image and table file; Download sales figures; Download the tax report
  - Holds: files of the background encrypted in `report_file` with person and end; the order export, always in the background
  - Waits for: P01-T007; P02-T001 to T011; P03-T005, T021; P19-T004, T021, T032
  - Done when: Scenarios 12 and 15; another person and a person who lost the role get nothing; after 24 hours the file is refused also when the clean-up has not run; a cell that looks like a formula is safe; the file is only for the person who asked; no name in a tax file; a difference of FR-052 raises `figures_differ` once

- [ ] **P19-T025** Addresses with their roles
  - Files: `shop/apps/medusa/src/api/admin/shop/figures/route.ts`, `shop/apps/medusa/src/api/admin/shop/figures/file/route.ts`, `shop/apps/medusa/src/api/admin/shop/figures/owner/route.ts`, `shop/apps/medusa/src/api/admin/shop/figures/requests/[name]/route.ts`, `shop/apps/medusa/src/api/admin/shop/figures/standard/[name]/route.ts`, `shop/apps/medusa/src/api/admin/shop/tax/route.ts`, `shop/apps/medusa/src/api/admin/shop/tax/file/route.ts`, `shop/apps/medusa/src/api/admin/shop/tax/mollie/route.ts`, `shop/apps/medusa/src/api/rules/reports.ts` (also with the rows of `/tax/rates`), `shop/apps/medusa/src/api/admin/shop/figures/route.test.ts`
  - Lines: See sales over a chosen period; Download sales figures; Download the tax report
  - Waits for: P02-T001 to T011; P03-T005; P19-T005, T011, T013 to T024, T031, T032
  - Holds: also `GET /figures/file?id=` and `GET /figures/requests/search-words`
  - Done when: Scenario 9 for every address, also search words and the order export; each download is in the log

- [ ] **P19-T026** [P] Page "Cijfers": tabs Vandaag, Periode, Bezoekers en Google, Punten, Statiegeld, Voorbestellingen, Beoordelingen, Zoekwoorden, Winkelrapporten; charts, comparison, downloads, "Bestellingen downloaden"
  - Files: `shop/apps/medusa/src/admin/routes/cijfers/page.tsx`, `shop/apps/medusa/src/admin/routes/cijfers/parts/today.tsx`, `shop/apps/medusa/src/admin/routes/cijfers/parts/period.tsx`, `shop/apps/medusa/src/admin/routes/cijfers/parts/owner.tsx`, `shop/apps/medusa/src/admin/routes/cijfers/parts/requests.tsx`, `shop/apps/medusa/src/admin/routes/cijfers/parts/standard.tsx`, `shop/apps/medusa/src/admin/routes/cijfers/parts/search-words.tsx`, `shop/apps/medusa/src/admin/routes/cijfers/parts/order-export.tsx`, `shop/apps/medusa/src/admin/routes/cijfers/parts/chart.tsx`, `shop/apps/medusa/src/admin/i18n/reports.ts`
  - Lines: FR-044; FR-045; See sales over a chosen period; Download sales figures
  - Waits for: P02-T001 to T011; P03-T005, T013, T016; P19-T025
  - Done when: Staff see only their tabs; each chart also has its table for a screen reader; loading, empty and fault are shown, and for a file of the background: busy, ready, failed and gone

- [ ] **P19-T027** [P] Page "Btw": report, check, comparison with Mollie, downloads
  - Files: `shop/apps/medusa/src/admin/routes/btw/page.tsx`, `shop/apps/medusa/src/admin/routes/btw/parts/report.tsx`, `shop/apps/medusa/src/admin/routes/btw/parts/check.tsx`, `shop/apps/medusa/src/admin/routes/btw/parts/mollie.tsx`
  - Lines: FR-051; FR-052; Download the tax report
  - Waits for: P02-T001 to T011; P03-T005; P19-T025, P03-T013, P03-T016
  - Done when: Day, month, quarter and own period; a difference stands above the figures and opens the order

- [ ] **P19-T030** [P] VAT percentages with their start day: the address and the block on the page "Btw", on top of `set-vat-rate` of P02
  - Files: `shop/apps/medusa/src/api/admin/shop/tax/rates/route.ts`, `shop/apps/medusa/src/api/admin/shop/tax/rates/route.test.ts`, `shop/apps/medusa/src/admin/routes/btw/parts/rates.tsx`
  - Lines: FR-051
  - Waits for: P02-T001 to T011; P03-T005; P19-T025, T027, P02-T025, P03-T013, P03-T016
  - Done when: Scenario 13; only the owner can read and change; `tax.rate` asks to confirm and is in the action log; a day that is not after today is refused

- [ ] **P19-T028** [P] Browser tests: staff today, owner period, tax report with refund, Mollie difference, all three files, refused period
  - Files: `shop/tests/browser/reports/figures.spec.ts`, `shop/tests/browser/reports/tax.spec.ts`
  - Lines: FR-044; FR-051; FR-052
  - Waits for: P01-T018; P02-T001 to T011; P03-T005; P19-T026, T027, T030
  - Done when: Written, not run. Scenarios 1 to 3, 9, 11, 12 and 14 to 16 are named tests

- [ ] **P19-T029** Reading the whole part against the spec, today's reports in `src/Order/OrderStatsCompiler.php`, `src/Admin/Screen` and `src/Analytics`; fixing what is missing
  - Files: The files above
  - Lines: FR-044; FR-045; FR-051; FR-052
  - Waits for: P02-T001 to T011; P03-T005; P19-T001 to T028, T030 to T032
  - Done when: Every figure of the spec has one function and one definition; the list for the owner is complete

## Order

1. P19-T001 and T004, then T002 and T003.
2. Side by side: staff figures (T005 to T008), Google (T009, T010), reports on request (T013 to T016, T031), standard reports (T017 to T020) with the order export (T032), tax and Mollie (T021 to T023).
3. T011 and T012 after the staff figures and Google. T024, T025, the pages T026 and T027, then T030, T028 and T029.
