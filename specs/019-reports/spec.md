# P19 Reports and VAT

## What this part does

Staff see today's sales. The owner sees every period, the visitors and Google's figures, and downloads the figures for the VAT return. Every amount in the tax report comes from the fixed rows in `amount_row` and nowhere else. The morning and evening report arrive by themselves.

This part reads. It changes no order, payment or point.

## Dates

Every report names its date in its first line (FR-045). There are four, and no report mixes them.

| Name on the screen | Meaning                                                                                                                                                                                                                                                                     | Source                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Afhaaldag          | The day of the pickup time. After a cancel: the last time the order had                                                                                                                                                                                                     | Last row of the order in `pickup_booking`, field day                                    |
| Besteldag          | The day the customer placed the order                                                                                                                                                                                                                                       | `order_record`, placed at, in Dutch time                                                |
| Boekdag            | The day the amount was booked: the sale when the order was received (paid, or placed when paying in the shop), a refund or chargeback on its own day                                                                                                                        | `amount_row.booked_on`                                                                  |
| Btw-dag            | The day that counts for VAT: besteldag or afhaaldag, by the setting `ordering.vatDay` (the bookkeeper's answer, FR-053). An order change counts on the later one of the order's tax day and the day of the change. A refund, chargeback or correction counts on its own day | The tax day that is stored with the row, see [The tax day](#the-tax-day), "The tax day" |

Under the date each report says in one line what is in it: "Met statiegeld en btw. Zonder onbetaalde en geannuleerde bestellingen. Terugbetalingen staan apart."

## Staff figures

Date: **afhaaldag**, as today. An order is in it from the moment it is received. Never received orders (waiting for payment, payment expired) are never in it.

"Counting orders" are all orders of the period that are not cancelled and not refunded completely. An order that was not picked up counts, as today.

| Figure                       | Line                               | Definition                                                                                                                                                                                                                                                                                    | Source                                                                        |
| ---------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Bestelwaarde                 | Staff: sales                       | Sum of `net_cents` of the rows `sale` and `change` of the counting orders, with a `reversed` row that a later `sale` of the same order follows on (moved to another tax day, or picked up or paid after all). So no order counts twice. With VAT and deposit, after discounts, before refunds | `amount_row`                                                                  |
| Bestellingen                 | Staff: orders                      | Number of counting orders. "Totaal" also counts cancelled ones                                                                                                                                                                                                                                | `order_record`                                                                |
| Gemiddeld                    | Staff: sales                       | Bestelwaarde divided by Bestellingen, rounded to a cent; no orders gives €0,00                                                                                                                                                                                                                | The two above                                                                 |
| Betaald                      | Staff: sales                       | Money received for the orders of the period: booked online payments and cash recorded at pickup that was not taken back by "Een stap terug". Refunds are not taken off                                                                                                                        | `mollie_payment` with outcome `booked`; `cash_payment`                        |
| Terugbetaald                 | Staff: sales                       | Rows `refund` minus rows `refund_failed` of the orders of the period, as a positive amount, also of cancelled orders                                                                                                                                                                          | `amount_row`                                                                  |
| Teruggehaald door de bank    | Staff: sales                       | Rows `chargeback` minus `chargeback_reversed`; shown only when it is not zero                                                                                                                                                                                                                 | `amount_row`                                                                  |
| Nog te ontvangen             | Staff: sales                       | "Open" of `readOrderMoney`, when that is above zero                                                                                                                                                                                                                                           | [data-model.md](../001-nextjs-shop/data-model.md), "What an order still owes" |
| Meest bestelde gerechten     | Staff: best-selling dishes         | Pieces per dish of the counting orders. Dishes in a package count as dishes, a deposit does not. Top 3 in Telegram and in the evening report, the whole list in the dashboard. A tie: by name                                                                                                 | `order_line_amount`, name of that time                                        |
| Drukste uren                 | Staff: busiest hours               | Counting orders per hour in which the pickup time starts, "17:00 tot 18:00". Top 3 in Telegram, all hours in the dashboard                                                                                                                                                                    | `pickup_booking`                                                              |
| Eerste en laatste afhaaltijd | Staff: busiest hours               | The earliest and latest pickup time of the day                                                                                                                                                                                                                                                | `pickup_booking`                                                              |
| Per dag                      | Staff: figures per day             | Bestellingen and Bestelwaarde per afhaaldag, also days with nothing                                                                                                                                                                                                                           | As above                                                                      |
| Herkomst                     | Staff: order source                | Counting orders per origin, the 14 kinds of `OrderSource`, most first                                                                                                                                                                                                                         | `order_record`, origin                                                        |
| Betaalmethode                | Staff: payment method              | Counting orders and Bestelwaarde per way of paying: iDEAL, card, other method by name, or "Betalen bij afhalen". An order that was paid online after choosing cash counts as online                                                                                                           | `mollie_payment.method`, `order_record` way of paying                         |
| Afhandeling                  | Staff: outcome                     | Number picked up, not picked up, cancelled, ready with the time passed, not ready with the time passed; and new, in preparation, ready                                                                                                                                                        | `order_record`, state; `pickup_booking`                                       |
| Met een opmerking            | Staff: orders                      | Orders with a note of the customer or of staff. A note that the system wrote counts only when staff must act on it                                                                                                                                                                            | The order's note, `order_note`                                                |
| Contant ontvangen            | Staff: cash received and still due | Cash recorded at pickup, minus refunds that were given by hand for those orders                                                                                                                                                                                                               | `cash_payment`; `refund_record` with way `by_hand`                            |
| Nog contant te ontvangen     | Staff: cash received and still due | "Nog te ontvangen" of orders whose way of paying is cash                                                                                                                                                                                                                                      | As above                                                                      |

### Which orders count

| State of the order                    | Bestelwaarde, dishes, hours, origin, way of paying | "Totaal" | Betaald, Terugbetaald |
| ------------------------------------- | -------------------------------------------------- | -------- | --------------------- |
| Waiting for payment, payment expired  | No                                                 | No       | No                    |
| Received, preparing, ready, picked up | Yes                                                | Yes      | Yes                   |
| Not picked up                         | Yes, as today                                      | Yes      | Yes                   |
| Cancel requested                      | Yes, until it is cancelled                         | Yes      | Yes                   |
| Cancelled                             | No                                                 | Yes      | Yes                   |
| Everything refunded                   | No                                                 | Yes      | Yes                   |
| Partly refunded                       | Yes, for the full value; the refund stands apart   | Yes      | Yes                   |

An order that was paid in two ways, for example online with a difference in the shop, has both amounts in "Betaald". Under "Betaalmethode" it stands once, with its first paid way, and its whole value. "Contant ontvangen" has only the cash part. A payment that was sent back because it was double or did not belong to the order is in no figure (M8). An order that was changed counts with its value of now.

Equal numbers stand in order of the name, and for hours in order of time. An erased person is "Verwijderde klant", an unknown origin "Onbekend", a dish without a category "Zonder categorie".

### Comparison

| Screen                        | Compared with                                                                                                                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Today, and the morning report | Yesterday and the same weekday last week, **at the same time of day**: only orders placed before that time count. The line says "Geboekt tegen 14:30, vergeleken met hetzelfde tijdstip" |
| Evening report                | All of yesterday and the same weekday last week                                                                                                                                          |
| 7 days, 30 days, own period   | The equally long period just before                                                                                                                                                      |
| Every period in the dashboard | Also the same period last year: 364 days earlier, so weekdays match                                                                                                                      |
| Total                         | Nothing                                                                                                                                                                                  |

A difference is shown in percent of Bestelwaarde and in number of orders. When the earlier amount is zero, no percentage is shown.

### Who sees what

| Period                                               | Role                                        |
| ---------------------------------------------------- | ------------------------------------------- |
| Today, with morning and evening report               | Staff                                       |
| 7 days, 30 days, total, own period                   | Owner                                       |
| Visitors, Google search, business profile            | Owner                                       |
| Points                                               | Owner; staff see points per customer in P21 |
| Deposits, preorders, reviews                         | Staff                                       |
| Standard reports, tax report, comparison with Mollie | Owner                                       |
| Zoekwoorden, and the file with all orders            | Owner                                       |

This is today's division, also in Telegram.

## The two daily reports

|                         | Morning report, 09:00                                                                                                                                                                                                                                                                                      | Evening report, 21:00                                                                                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title                   | "Goedemorgen · 9 jan 2027"                                                                                                                                                                                                                                                                                 | "Dagrapport bestellingen · 9 jan 2027"                                                                                                                                                                                                          |
| Holds                   | Pickup hours of today, or that pickup is closed; orders so far with their value; comparison at the same time; busiest hours; notes; orders of the coming two hours, the first three by number and time; what is off on the website (at most 15 names, then "en n meer") with the reminder for Thuisbezorgd | Bestelwaarde, orders, average; paid, refunded, still to receive; comparison; outcome; busiest hours; notes; "Afsluiten": cash received after refunds, cash still due, orders that are still open; top 3 dishes; value per way of paying; origin |
| On a day without orders | "Nog geen bestellingen voor vandaag."                                                                                                                                                                                                                                                                      | "Er waren vandaag geen bestellingen om in dit rapport op te nemen."                                                                                                                                                                             |
| Goes to                 | Every chat that is on, topic "Rapporten", silent                                                                                                                                                                                                                                                           | Same                                                                                                                                                                                                                                            |
| Once by                 | Key `report:morning:<day>:<chat>`                                                                                                                                                                                                                                                                          | Key `report:evening:<day>:<chat>`                                                                                                                                                                                                               |

Both can be opened at any time, in Telegram and in the dashboard, and then show the present moment.

On a closed day both reports still come: the morning report says "Vandaag is afhalen gesloten" and the reason when there is one. They come once per chat and day, also after a restart. A report that was missed still comes within one hour after its time, later that day it does not. 09:00 and 21:00 are Dutch times, also on the days the clock changes. Who sends them around the switch stands in [switch-plan.md](../001-nextjs-shop/switch-plan.md).

## Owner figures

Always about a closed period. **Day**: yesterday, or the last day a source has complete. **Week**: Monday to Sunday before this week. **Month**: the month before this one. Compared with: day: the day before, the same weekday last week, 364 days earlier; week: the week before and 364 days earlier; month: the month before and the same month last year.

| Block                            | Line                                                      | Figures                                                                                                                                                                                                                                               | Source                           |
| -------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Websitebestellingen op afhaaldag | Owner: day; Owner: week and month with orders             | Bestellingen, Bestelwaarde                                                                                                                                                                                                                            | As in "Staff figures"            |
| Websitebezoek (Google Analytics) | Owner: visitors                                           | Bezoekers (`activeUsers`), Bezoeken (`sessions`); visits per channel: business profile (campaign starts with `gbp_`), Thuisbezorgd (source holds "thuisbezorgd"), Google zoeken (source google, medium organic), direct, overig. Tested in this order | Google Analytics Data API        |
| Google zoeken (Search Console)   | Owner: Google search and Google business profile together | Klikken, Vertoningen, the three words with most clicks                                                                                                                                                                                                | Search Console API               |
| Google-bedrijfsprofiel           | Same                                                      | Weergaven (four kinds added: maps and search, phone and computer), Routeverzoeken, Klikken op bellen, Websiteklikken                                                                                                                                  | Business Profile Performance API |

A source that has no complete figures for the period, or does not answer, shows "Niet beschikbaar" with the reason. The other blocks still come. A missing comparison shows a dash. A figure from Google is kept for one day.

**By itself**, after the morning report: yesterday every day, the past week on Thursday, the past month on the 4th. Only to the owners' own chats. The keys are `report:google_day:<day>:<chat>`, and the same with `google_week` and `google_month`.

## Reports on request

| Report           | Line                  | Figures                                                                                                                                                                                                                                                                                                                    | Date                              | Source                                                         |
| ---------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------- |
| Punten           | On request: points    | Per kind (gespaard, ingewisseld, teruggedraaid, teruggeboekt, vervallen, correctie) the points and number of entries over 1 to 365 days; open points: the sum of all balances above zero, times the value of a point today; customers with a balance; top 5; next expiry per customer within 30 days; customers below zero | Day of the entry                  | `points_entry`, state `final`                                  |
| Statiegeld       | On request: deposits  | The setting; dishes with a deposit per amount; per category the dishes without one; for a period: deposit sold, given back, and its VAT                                                                                                                                                                                    | Dishes: now. Amounts: boekdag     | `dish_details.deposit_cents`; `amount_row` with part `deposit` |
| Voorbestellingen | On request: preorders | Per pickup day from today and per dish: pieces ordered minus refunded, pieces still to prepare (received or in preparation), order until, left, sold out or closed                                                                                                                                                         | Afhaaldag                         | `dish_details`, `order_line_amount`, stock                     |
| Beoordelingen    | On request: reviews   | Requests sent today and in 7 days; orders that can get one now; skipped orders per reason; whether the mail is on; reviews that wait; new reviews and average stars over a period                                                                                                                                          | Day of sending; day of the review | `review_request`, `review`, the rule of P20                    |

| Zoekwoorden | What visitors look for (new line, asked in the fourth review) | Two lists over 1 to 90 days: words that were searched most, and words that gave no result, each with the number of times, the number of results of the last time and the last day | Day of the search | `search_word`: words of the search page, no visitor |

**Statiegeld** shows per dish: price, deposit, price without deposit, number of choice groups. With a category chosen it also lists that category's dishes without a deposit, and counts them.

**Zoekwoorden** has 30 days at the start, pages of 50, and a table file. The search log keeps 90 days, so an older period cannot be chosen. No word is searched yet: "Er is in deze periode nog niets gezocht."

The reasons for skipping are those of today: not picked up, no usable address, closed together with others, objected (a stored state that nothing writes any more), stopped, asked recently, nothing to ask.

## Standard shop reports

Every report has a period (today, yesterday, this and last week, month, quarter, year, own), a comparison (period before, same period last year), sorting, columns to hide, and a table file. The date is boekdag, and can be changed to besteldag or afhaaldag. The chart shows one figure per hour, day, week, month, quarter or year, whichever fits the period.

| Report         | Line                                 | Columns                                                                                                                                      | Source                                                          |
| -------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Omzet          | Standard shop reports: orders        | Date, orders, gross sales, given back, discounts (package, coupon, points apart), net sales, VAT, deposit, total                             | `amount_row`                                                    |
| Bestellingen   | Standard shop reports: orders        | Date, number, state, customer, new or returning, dishes, pieces, coupons, net sales, origin, way of paying                                   | `order_record`, `order_line_amount`, `amount_row`, `coupon_use` |
| Gerechten      | Standard shop reports: dishes        | Dish, product number, pieces, net sales, orders, category, choices with their pieces and value                                               | `order_line_amount`                                             |
| Categorieën    | Standard shop reports: categories    | Category, pieces, net sales, dishes, orders. A dish in two categories counts in both; the total counts it once                               | `order_line_amount`, today's category of the dish               |
| Kortingscodes  | Standard shop reports: coupons       | Code, orders, discount given, made on, last day, kind                                                                                        | `coupon_use`, `order_line_amount`, promotion                    |
| Klanten        | Standard shop reports: customers     | Name, account or guest, last active, since, email, phone, orders, total spent, average. Address fields only when the customer filled them in | Medusa's customers, `order_record`, `amount_row`                |
| Voorraad       | Standard shop reports: stock and tax | Dish or choice, product number, on or off, number; filter: low, sold out                                                                     | Medusa's stock, `dish_details`, `dish_choice`                   |
| Btw per tarief | Standard shop reports: stock and tax | Rate, base, VAT, orders                                                                                                                      | `amount_row`                                                    |

Definitions of the columns with money, all from `amount_row` or `order_line_amount`:

| Column       | Definition                                                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bruto omzet  | `gross_cents` of part `goods`, rows `sale` and `change`, with a `reversed` that a later `sale` follows on. With VAT, before discounts             |
| Kortingen    | `package_cents`, `coupon_cents` and `points_cents` of the same rows, each apart                                                                   |
| Teruggegeven | `net_cents` of the rows `refund`, `refund_failed`, `chargeback`, `chargeback_reversed`, and of `reversed` when no `sale` follows, with their sign |
| Netto omzet  | `base_cents` of all rows of part `goods`: after discounts and refunds, without VAT                                                                |
| Btw          | `vat_cents` of all rows                                                                                                                           |
| Statiegeld   | `net_cents` of part `deposit`                                                                                                                     |
| Totaal       | `net_cents` of all rows                                                                                                                           |

## The file with all orders

Medusa's own export of orders is closed, because it puts the file at a public address ([admin-api.md](../001-nextjs-shop/contracts/admin-api.md)). The button "Bestellingen downloaden" on "Cijfers" replaces it, for the owner. They choose a period, the date (besteldag, afhaaldag or boekdag) and which states.

| Columns                                                                                     | From                                           |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Number, placed at, state, pickup day and time, picked up at                                 | `order_record`, `pickup_booking`               |
| Name, phone, email, account or guest, note of the customer                                  | The order                                      |
| Dishes in one cell: amount, name, choices, package                                          | `order_line_amount`                            |
| Origin, way of paying, Mollie's number, coupons                                             | `order_record`, `mollie_payment`, `coupon_use` |
| Gross, package discount, coupon, points, deposit, total, VAT per rate, refunded, still open | `amount_row`                                   |

The file is a table, always made in the background, stored encrypted, and gone after 24 hours. Only the person who asked can download it, from the same page: "Je bestand wordt gemaakt", then "Downloaden". Making and downloading it are both in the action log, without a name of a customer. An order of an erased person has "Verwijderde klant" and no phone, email or note. A report about dishes with a period is the page "Gerechten"; this file has one line per order.

## The tax report

Page "Btw", owner only. Period: day, month, quarter or own period. Date: **btw-dag**.

| Block                     | Rows                                                  | Figures                                                                                      |
| ------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Omzet per tarief          | One per VAT rate that occurs, goods and deposit apart | Bruto, package discount, coupon, points, netto with VAT, base, VAT: rows `sale` and `change` |
| Terugbetaald              | Same                                                  | Rows `refund` and `refund_failed`                                                            |
| Teruggehaald door de bank | Same                                                  | Rows `chargeback` and `chargeback_reversed`                                                  |
| Vervallen                 | Same                                                  | Rows `reversed`: cancelled before it was paid, or not picked up and not paid                 |
| Totaal                    | Same                                                  | Sum of the four blocks: **base and VAT to declare**                                          |
| Per betaalmethode         | iDEAL, card, other, cash, still open                  | Netto with VAT; adds up to the total                                                         |
| Bestellingen              |                                                       | Number of orders with a sale row, number of refunds                                          |

Rules:

1. Amounts are added in whole cents and never calculated again. No VAT is taken from a total.
2. The page checks each order that has a row in the period without looking at the rows: what the order costs now, less what was refunded of it and what the bank took back, with the VAT, must equal all its rows together. It asks this of the same function as the book (`leftOfLines`, M8), so an order that became cheaper while a bank has its money is right at every moment. What the bank took must equal the rows `chargeback` and `chargeback_reversed`. For an order that is cancelled or not picked up, the money that was really kept, less what still has to go back, must equal its rows. The refunds that arrived must equal the rows `refund` and `refund_failed`. Equal: "Klopt: n bestellingen en n terugbetalingen". Not equal: the difference and the orders are shown, the download carries the warning, and the owners get the alert `figures_differ` (FR-052).
3. A rate that changed inside the period gives two rows, one per rate. A refund always has the rate of its sale.
4. A quarter that has passed gives the same figures every time it is opened, because rows are never changed. A correction is a new row on its own day and is named under "Correcties na afloop" when it belongs to an order of an earlier period.
5. An order that was erased keeps its amounts (FR-050).
6. A refund of a difference after an order change writes no row of its own: the row `change` already took the amount off. It is counted in "number of refunds" and named apart, so nobody looks for a second amount.
7. A deposit has its own row with rate 0 until the bookkeeper decides otherwise.
8. When the check fails, the figures stay visible under a warning with the orders, and every file has the same warning on its first page or first line.
9. The file says: the shop's name, KvK and VAT number, period, btw-dag, made on and by whom, whether the comparison was equal.

Files: PDF for reading, table with one line per block and rate, and a table with one line per `amount_row` with order number, day, kind, rate and amounts. No name, phone or address in any of them.

### What the bookkeeper still answers

| Question                                          | Changes here                                                             | Until then                |
| ------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------- |
| Does VAT follow the day of ordering or of pickup? | The setting `ordering.vatDay`. New rows get the other day, old rows stay | Day of ordering, as today |
| VAT on a deposit                                  | The rate of the part "Statiegeld" in P02                                 | No VAT, as today          |
| Is a receipt enough, or is an invoice needed?     | Nothing in the figures; P18 has the document                             | A receipt                 |

## The VAT percentages

On the page "Btw", owner only. A table shows each class (low, high) with its percentages and the day from which each counts. "Percentage wijzigen" asks the class, the new percentage and the first day, which is after today. The confirmation shows old and new, and says that earlier orders keep their VAT. A percentage whose day has come can no longer be changed. The workflow is `set-vat-rate` of P02.

## Comparison with Mollie

On the page "Btw", for the same periods. It compares our payments, refunds and chargebacks with what Mollie reports, by Mollie's number, on Mollie's day.

| Result                                            | Shown as                                                                                                                                             |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Same number, amount and state                     | Counted                                                                                                                                              |
| At Mollie, not here                               | "Alleen bij Mollie", with amount and day                                                                                                             |
| Here, not at Mollie                               | "Alleen in de shop"                                                                                                                                  |
| Other amount or state                             | Both values                                                                                                                                          |
| Paid at Mollie and paid back by itself (C33)      | "Automatisch terugbetaald", outside the sales                                                                                                        |
| Online sales of the ledger against Mollie's total | The difference, with the reason when it is one of: other day, open refund, money given back by hand, money the bank returned that must still go back |

Moved payments are in it too, because they stand in the same table (M1). A difference opens the order. The comparison is made when the page asks for it and again by "Vernieuwen"; Mollie not answering gives "Mollie antwoordt niet" and no half result.

## Scenarios

1. **Given** a cash order of today that is ready, **When** staff open the figures, **Then** its value is in Bestelwaarde and in "Nog contant te ontvangen"; after pickup it is in "Contant ontvangen".
2. **Given** a paid order of two rates with a package discount, **When** one dish is refunded in the next month, **Then** this month's tax report does not change and the next month shows the refund with the VAT that is stored in its rows.
3. **Given** a cancelled paid order, **When** the owner opens the period of both, **Then** sale and refund are both visible and the total is zero.
4. **Given** a VAT rate that changes on 1 March, **When** the owner opens the first quarter, **Then** both rates have their own row.
5. **Given** a quarter, **When** the three months are added up, **Then** they equal the quarter to the cent.
6. **Given** three past quarters of the old shop, **When** they are compared with a calculation straight from the old orders, **Then** all amounts are equal and every difference with the old reports is explained (SC-012).
7. **Given** Google Search Console has no figures for yesterday, **When** the morning figures are sent, **Then** its block shows the last complete day with its date, and the others show yesterday.
8. **Given** Thursday the 4th, **When** the morning report was sent, **Then** owners get day, week and month, in that order.
9. **Given** a staff member, **When** they ask for last month in any way, **Then** it is refused and written down.
10. **Given** the server was down at 21:00 and starts at 21:40, **When** the job runs, **Then** the evening report still comes once; at 22:10 it does not come any more.
11. **Given** a payment that is missing here, **When** the owner compares January with Mollie, **Then** it stands under "Alleen bij Mollie".
12. **Given** a download as PDF, image or table, **When** it is opened, **Then** it shows the same amounts as the screen at the moment of asking.
13. **Given** a new percentage from the first day of next month, **When** the owner confirms it twice, **Then** it is in the table once, and orders before that day keep their VAT.

14. **Given** visitors who searched for a word without a result, **When** the owner opens "Zoekwoorden", **Then** the word stands in the second list with the number of times.
15. **Given** the owner asks for the file with all orders of a year, **When** it is ready, **Then** only they can download it, and after 24 hours it is gone.
16. **Given** an order made cheaper after paying, **When** the difference has gone back, **Then** the sale is lower once and the check says "Klopt".

## Edge cases

- Midnight and the clock change: a day is a Dutch day, also with 23 or 25 hours. "Same time of day" uses the clock on the wall.
- An order moves to another pickup day: the staff figures follow the new day. The tax report follows the rule of the ledger.
- An order is changed after paying: the row `change` counts on its own boekdag, and for VAT never earlier than that day.
- An order without a pickup time (some old orders) is only in the total and in reports by besteldag or boekdag. The page says how many there are.
- An old order whose dish no longer exists keeps its name in the dishes report, without a category: "Zonder categorie".
- The owner figures go to the own chats of the owners with the bot, never to a group, because a group can hold staff. In a group an owner opens them with `/analyse`, and only they see the answer.
- A period of several years: the page shows a table per month and stays within the time of a normal page. A table file of more than 10,000 lines is made in the background and offered when it is ready, for 24 hours, only to the person who asked.
- A cell in a table file that starts with `=`, `+`, `-` or `@` and is text gets a sign in front, so it can never run as a formula.
- No orders at all in a period: zeros in the tax report, one sentence in the others.

## The tax day

FR-053 wants one date for rate and report. `amount_row` holds its own tax day, so a closed quarter never changes when an order moves. P02 writes it by the rules in [data-model.md](../001-nextjs-shop/data-model.md#ledger):

| Row                                                            | Tax day                                                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `sale`                                                         | The order's tax day by `ordering.vatDay` at the moment of writing                                            |
| `change`                                                       | The later one of the order's tax day and the booked day, so a change never touches a quarter that has passed |
| `refund`, `refund_failed`, `chargeback`, `chargeback_reversed` | The booked day                                                                                               |
| `reversed`                                                     | The tax day of the sale it takes back when that day is still to come, else the booked day                    |

When an order moves over a tax day while `ordering.vatDay` is the pickup day, P02 writes `reversed` on the old day and `sale` on the new day. `tax.ts` reads only this column, so with the answer "besteldag" nothing else changes.

## Own code, and why

| Own code                                  | Why                                                                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Tax report                                | Medusa has none and its refunds have no VAT (M8).                                                                                           |
| Staff figures                             | Pickup day, kitchen states, cash at pickup: Medusa does not know them                                                                       |
| Standard reports                          | Medusa's dashboard has lists and an order export, no reports                                                                                |
| Comparison with Mollie                    | No plugin; the rules are ours                                                                                                               |
| Turning Google's answers into our figures | Google's packages only fetch them                                                                                                           |
| The file with all orders                  | Medusa's own export needs its File Module, which puts the file at a public address, and has no pickup time, package, points or VAT per rate |
| Search words                              | Algolia's own figures are not in the free plan and miss our own search; the table `search_word` counts both                                 |
