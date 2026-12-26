# Check G: Reports, Printing, Form Requests and Data that Moves

Lines 573 to 663 of [coverage.md](../coverage.md), read against [inventory.md](../inventory.md) and the code of the current shop. Judged by reading: nothing was started and no test was run. Files without a start stand in `shop/apps/medusa/src/`.

| Part | Lines | Built | Different on purpose | Open |
| --- | --- | --- | --- | --- |
| Reports | 27 | 27 | 0 | 0 |
| Printing | 13 | 13 | 0 | 0 |
| Form requests | 12 | 11 | 1 | 0 |
| Data that moves | 19 | 0 | 0 | 19 |

Of the 19 open lines, 11 are planned with all their fields and only wait for the scripts and the comparison. The other 8 miss a field or a list in the plan.

No code was repaired.

## Reports

All reports go through `workflows/reports/asked-report.ts`. The page "Cijfers" asks for them at `/admin/shop/figures`; Telegram asks the same function through its commands.

| Line | Main file | Result |
| --- | --- | --- |
| Staff: sales | `workflows/reports/read/staff-figures.ts` | built |
| Staff: orders | `workflows/reports/read/staff-figures.ts` | built |
| Staff: best-selling dishes | `workflows/reports/read/staff-figures.ts` | built |
| Staff: busiest hours | `workflows/reports/read/staff-figures.ts` | built |
| Staff: figures per day | `workflows/reports/read/staff-figures.ts` | built; per month above 92 days |
| Staff: order source | `workflows/reports/read/staff-figures.ts` | built |
| Staff: payment method | `workflows/reports/read/staff-figures.ts` | built |
| Staff: outcome | `workflows/reports/read/staff-figures.ts` | built |
| Staff: comparison with earlier periods | `workflows/reports/read/compare.ts` | built; last year is added |
| Staff: cash received and still due | `workflows/reports/read/money-facts.ts` | built; also in the evening report (`jobs/evening-report.ts`) |
| Owner: day | `workflows/reports/read/owner-figures.ts` | built; page, `/analyse` and `jobs/google-figures.ts` |
| Owner: week and month with orders | `workflows/reports/read/owner-figures.ts` | built |
| Owner: visitors | `workflows/reports/read/google/analytics.ts` | built; the same seven figures as today |
| Owner: Google search and Google business profile together | `workflows/reports/read/google/search.ts`, `profile.ts` | built |
| On request: points | `workflows/reports/read/points.ts` | built; page and `/puntenstats`, with what expires soon |
| On request: deposits | `workflows/reports/read/deposits.ts` | built; page and `/statiegeld`, also per category |
| On request: preorders | `workflows/reports/read/preorders.ts` | built; page and `/preorders` |
| On request: reviews | `workflows/reports/read/reviews.ts` | built; page and `/reviews` |
| On request: Zoekwoorden | `workflows/reports/read/search-words.ts` | built; the search page of the site counts each word (`workflows/search/count-search-word.ts`) |
| Standard shop reports: orders | `workflows/reports/read/standard/orders.ts` | built |
| Standard shop reports: dishes | `workflows/reports/read/standard/dishes.ts` | built |
| Standard shop reports: categories | `workflows/reports/read/standard/categories.ts` | built |
| Standard shop reports: coupons | `workflows/reports/read/standard/coupons.ts` | built |
| Standard shop reports: customers | `workflows/reports/read/standard/customers.ts` | built |
| Standard shop reports: stock and tax | `workflows/reports/read/standard/stock.ts`, `vat.ts` | built |
| Downloads: PDF | `workflows/reports/make-report.ts` | built; page and Telegram |
| Downloads: image and table file | `workflows/reports/make-report.ts`, `table-file.ts` | built; the table file is new, see "Report files also come as a table" in differences.md |

## Printing

| Line | Main file | Result |
| --- | --- | --- |
| Hold and release | `workflows/printing/handle-print-job.ts` | built; a new order makes a held job in `print-receipt.ts` |
| automatic release | `workflows/printing/print-receipt.ts` | built; only for a paid order, as today |
| pair and revoke a station | `workflows/printing/save-station.ts` | built; owner only, on the page "Bonnen" |
| default printer and paper size | `admin/routes/bonnen/print-settings.tsx` | built; settings group `printing` |
| station online or not | `admin/routes/bonnen/stations.tsx` | built; 45 seconds, as today |
| preview | `admin/routes/bonnen/receipt-preview.tsx` | built |
| test receipt | `api/admin/shop/printing/test/route.ts` | built; opens in the browser, as today |
| sound | `admin/routes/bonnen/announcements.ts` | built |
| retry | `workflows/printing/handle-print-job.ts` | built |
| cancel | `workflows/printing/handle-print-job.ts` | built |
| reprint | `workflows/printing/print-receipt.ts` | built; page, order and `/printer opnieuw` |
| and a check before an uncertain job is tried again | `workflows/printing/handle-print-job.ts` | built; asks to confirm, and the confirmation counts for that attempt only |
| The connector's code and the pairing of the computers in the shop | `shop/packages/connector/src/print-connector/main.ts` | built; all 13 files, and the four of the protocol in `shop/packages/print`, are byte for byte those of today. The four addresses and headers are the same. Changing the start command on the computers is P30-T031 |

## Form requests

Page "Aanvragen" (`admin/routes/aanvragen/`), addresses `/admin/shop/requests`, and `/formulieren` in Telegram. That only the owner changes a request, after a confirmation, stands in differences.md.

| Line | Main file | Result |
| --- | --- | --- |
| Read and unread with a count | `workflows/requests/read-requests.ts` | different on purpose; the number counts the same forms, but stands in the title of the page and no longer in the menu, because Medusa's menu cannot show one: `specs/022-requests/plan.md`, "Number of unread". Not yet in differences.md |
| inbox | `workflows/requests/request-views.ts` | built |
| doubtful | `workflows/requests/judge.ts` | built |
| spam and trash | `workflows/requests/handle-request.ts` | built |
| restore and delete for good | `workflows/requests/handle-request.ts` | built |
| assign | `workflows/requests/handle-request.ts` | built |
| unassign | `workflows/requests/handle-request.ts` | built |
| close and reopen | `workflows/requests/handle-request.ts` | built |
| search | `workflows/requests/read-requests.ts` | built; in the answers and the number, as today, and also name, email and phone in every spelling |
| filter by form and period | `admin/routes/aanvragen/page.tsx` | built |
| bulk changes | `api/admin/shop/requests/many/route.ts` | built; at most 50 at once |
| a repeated request is kept once | `workflows/requests/repeat.ts` | built |

## Data that moves

Every line has a task with a writer in [tasks.md of P30](../../030-data-move/tasks.md) and a row in [data-move.md](../contracts/data-move.md). All stay `open`, because the private scripts were not seen, and the comparison (P30-T022) and the first run on real data (P30-T026) are not done. P30-T002 keeps a list of every table, option and extra field and stops at one that the plan does not name. So a field below should stop a run and not vanish, but it still needs a decision.

"Ticked" is what tasks.md says of the writer.

| Line | Writer | Result |
| --- | --- | --- |
| Customers, addresses, sign-in methods, saved dishes, allergens to avoid, message choices | P30-T011, not ticked | open; planned with its fields |
| Marketing opt-outs with the key that makes them usable, newsletter consent, signups waiting for confirmation, stock alerts | P30-T016, not ticked | open; planned. Not named: the states of a stock alert, `confirmed_at`, `sent_at`, `stopped_at` |
| Orders with their numbers, notes, history, refunds and payment references | P30-T013, T014, T021, not ticked | open; planned. Not named: gaps 5 and 7 |
| "already sent" marks of messages, prints and statistics | P30-T020, not ticked | open; planned, but the new keys of most marks are written nowhere: gap 4 |
| Points with every entry, expiry and balances that do not count yet | P30-T015, not ticked | open; planned. Not named: gap 6 |
| Coupons with use per person | P30-T012, not ticked | open; planned with its fields |
| reviews, also those waiting for approval | P30-T016, not ticked | open; planned. Not named: the shop's answer to a review |
| Dishes, choices, stock, packages, categories, allergens, ingredients, diets, preorders, deposits | P30-T006, T008, ticked | open; planned. Not named: gaps 1 and 2 |
| Pages, articles, questions, menus, photos with folders, menu designs, legal texts | P30-T005 ticked, P30-T009 not | open; planned with its fields |
| Closed days, days with other hours, all settings | P30-T004, ticked | open; planned with its fields |
| Form requests | P30-T017, ticked | open; planned. Not named: gap 3 |
| the staff action log | P30-T018, not ticked | open; planned with its fields |
| staff and their Telegram accounts | P30-T018, not ticked | open; planned with its fields |
| printer stations and print history | P30-T019, not ticked | open; planned with its fields |
| Redirects, former addresses of pages and categories, and the addresses of printed QR codes | P30-T010, not ticked | open; planned. No document lists the addresses of the printed QR codes, so the check cannot name them |
| Name and phone of another collector on old orders, and form fields that new forms no longer ask | P30-T013 not ticked, P30-T017 ticked | open; planned with its fields |
| Quotes, partner logos, preferred pickup times, personal refusal of measuring | P30-T009, T011, not ticked | open; planned. The refusal stands only in the visitor's cookie, so nothing moves: written in data-move.md |
| Search titles and descriptions per page and category, and the origin of orders | P30-T010, T013, not ticked | open; planned with its fields |
| Every price with the dates it was valid, as far as the backups of the last 30 days show it | P30-T007, ticked | open; planned with its fields |

### What no task names

Gaps 1 to 3 belong to writers that are already ticked, so those have to be looked at again.

1. **Allergens and ingredient of a choice** (P30-T008, ticked). The choice group has them per choice; new is the link `links/choice-dish-term.ts`. Row 4 and the task only speak about price and short name. When they are lost, a customer gets no warning for that choice.
2. **"Off until tomorrow"** (P30-T006 and T008, ticked). `_mino_availability_pause_*` on a dish or choice, with the moment it goes on again. New: `off_until` of `dish_details`, `choice` and `dish_choice`. When only "off" moves, `jobs/return-availability.ts` never puts it on again. The switch is in the evening, when such a pause is likely.
3. **Moment on which a request was closed** (P30-T017, ticked). The old shop keeps only yes or no; the new one needs `closed_at`, and `workflows/running/clean-up/requests.ts` deletes one year after it. No rule says which moment to take; `updated_at` of the old row is the nearest. The page it was sent from (`source_url`, new `page`) is not named either.
4. **Keys of the marks that were already sent** (P30-T020). The task points to a list in events-and-messages.md, but that has only one general row, and data-move.md names three marks. Missing: `_mino_ready_dispatched`, `_mino_printed_at`, `_mino_ga_order_placed_sent`, `_mino_ga_purchase_sent` and `_mino_algolia_conversion_sent`. The row in `outside_copy` needs the subject `<order id>:<event>` for Google Analytics and `<order id>` for Algolia. When gap 5 moves without these rows, `jobs/outside-copies.ts` sends the orders of the last 3 days a second time.
5. **Measuring numbers of an order** (P30-T013). `_mino_ga_client_id`, `_mino_ga_session_id`, `_mino_ga_consent`, `_mino_algolia_user_token`, `_mino_algolia_attribution` and `_mino_algolia_measuring_allowed`. New: `order_record.measuring`. Without them an order that is open on the evening is not counted when it is picked up. data-move.md only speaks about people who refused.
6. **Orders that may not earn points** (P30-T014 and T015). The old shop leaves orders from before the points alone (`_mino_loyalty_managed`), and orders from before a customer's points were erased (`_mino_loyalty_erased`). The new shop has no such mark. `workflows/customers/expire-points.ts` checks every night the points of each order that changed in the last 7 days, also by `updated_at` of `refund_record`. When moved refunds get the day of the move there, old picked-up orders without an entry may still earn points. `refund_record` is missing under "Old dates stay". Read in the code, not tried.
7. **Smaller marks of an order** (P30-T013). `_mino_bulk_closed` (new `handed_over_together`), `_mino_pickup_notes` (the customer's note), `_mino_option_stock_review` (stock of choices must be checked by hand; no field for it in the new shop), `_mino_account_link_pending` and `_mino_auto_refunded`. The plan only says "their fields `_mino_*`".

### Fields that were looked at and need nothing

| Field | Why |
| --- | --- |
| `mino_print_layout`, `mino_print_autoprint`, `mino_print_station` | Covered by "Live values" in P30-T004: no station is paired. If one is paired before the evening, these three belong to the group `printing` |
| `_mino_telegram_messages` | The older form of `_mino_chat_messages`; P30-T018 moves every order card that is still shown |
| Weight, low limit, one per order, ordering beyond the stock, linked extras | In inventory.md, "Fields per kind of content", and in the plan as "product fields" |
| `is_tall` of a category | No design uses it, says the block Menu book itself |
| `_mino_sales_rank` | Counted again by `workflows/search/count-sales-rank.ts` |
| `_mino_print_pending`, `_mino_option_stock_managed`, `_mino_option_refund_restock` | Only steer the old shop's own work; prints and stock move from their own tables |
| `mino_brevo_invitation_template` | A remembered number; the new one is the setting `newsletter.brevoTemplateId` |
| `mino_newsletter_invited` | Becomes a signup without a request: data-move.md, "Form requests and newsletter signups" |
| `_mino_avif`, `_mino_photo_waiting`, `_mino_algolia_fingerprint`, `mino_schedule_*`, `*_schema` | Technical, made again by the new shop |
