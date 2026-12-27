# Tasks P16: Orders for Staff

**Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md) | Paths without a start are under `apps/medusa/src/`

Tests are written with the code and not run (C6, C7). `[P]`: can run side by side with other `[P]` tasks whose "waits for" is done. Every task waits for P02-T001 to T011 and for P03-T005, T007, T013 and T016. The other waits stand at each task, as in [roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits).

## Order

| Group | Tasks |
| --- | --- |
| Server and rules, side by side | T001, T002, T003, T004, T005, T007, T008, T009, T010 |
| Then, side by side | T006, T011, T012, T013, T016, T018 |
| Pages, side by side | T014, T015, T017, T019 |
| Last | T020, T021 |

## Tasks

### Server

- [x] **P16-T001 [P] Rules, texts and buttons per state**
  - Files: `api/rules/staff-orders.ts`, `admin/lib/orders/api.ts`, `admin/lib/orders/query-keys.ts`, `admin/lib/orders/actions-per-state.ts`, `admin/i18n/orders.ts`, `admin/components/orders/state-badge.tsx`
  - Does: every address of this part with its role; the buttons per state and role from `ORDER_STEPS` and the spec's table; all Dutch texts, badge colours without red; the texts of the spec's table for an empty list, waiting and faults; one client for all calls that turns each `ShopProblem` into the result of the plan's table
  - Lines: FR-032, Change the order status
  - Waits for: nothing
  - Done when: the function gives exactly the spec's table "Buttons per state" for every state and both roles
  - Tests: `actions-per-state.test.ts` with every cell of that table, `api.test.ts` with every refusal

- [x] **P16-T002 [P] One order for staff, with its history**
  - Files: `workflows/staff-orders/read/read-order.ts`, `workflows/staff-orders/read/history.ts`, `api/admin/shop/orders/[id]/route.ts`
  - Does: `readOrder` gives `OrderForStaff` with dishes, choices, allergens per line through `lineAllergens` of P11, amounts per line, VAT per rate, payments, refunds with their purpose, chargebacks, points of attention, contact, origin, notes; the points of the order (spent, expected, earned, given back); the objection to marketing; the allergens the customer avoids, with a mark at each line that holds one; the joined history, with points and the use of a coupon. Used by P17 too
  - Lines: FR-046
  - Waits for: P02-T038, P02-T046, P04-T012, P11-T037
  - Done when: all fields of the spec's table "Order page" come from this answer, and amounts come only from the saved rows
  - Tests: `read-order.test.ts` (old order with a gone dish, two rates, a line without checked allergens, a dish inside a package, a customer who avoids one of the allergens, a guest, an objection to marketing, points earned and given back, a difference that was refunded, a payment that was sent back by itself, erased person, late payment), `history.test.ts` (order of events, no double line)

- [x] **P16-T003 [P] Notes**
  - Files: `workflows/staff-orders/add-note.ts`, `api/admin/shop/orders/[id]/notes/route.ts`
  - Does: a staff note of 1 to 1,000 characters with person and time, under the order's lock, never visible to the customer, with an entry in the log without the text; then `shop.order.changed`
  - Lines: Add an order note
  - Waits for: P03-T003
  - Done when: the same key twice writes one note, and P17 can start the same workflow
  - Tests: `add-note.test.ts`

- [x] **P16-T004 [P] Finding orders**
  - Files: `workflows/staff-orders/read/find-orders.ts`, `api/admin/shop/orders/search/route.ts`
  - Does: `findOrders`: number, name, phone in both spellings, email, dish, day of ordering, pickup day and time, state and payment, alone and together, with pages and a total; without a filter all orders, newest first
  - Lines: FR-046
  - Waits for: nothing
  - Done when: each filter works alone and with each other filter, also on orders with an old number
  - Tests: `find-orders.test.ts` with one case per filter, three combinations, no result, and a term of one character

- [x] **P16-T005 [P] Pickup days**
  - Files: `workflows/staff-orders/read/pickup-days.ts`, `workflows/staff-orders/read/to-tell.ts`, `api/admin/shop/pickup/days/route.ts`, `api/admin/shop/pickup/days/[day]/route.ts`, `api/admin/shop/pickup/days/[day]/close/route.ts`, `api/admin/shop/pickup/days/[day]/reopen/route.ts`
  - Does: `readPickupDays`, `readPickupDay`, `readFreeTimes`, `readClosings` and `readToTell`: hours and places per time, closed days with reason and person, days with other hours; closing with the list of affected orders in the summary, reopening with the hours that count again; which customers still have to be told
  - Lines: Close a pickup day, Reopen a pickup day, FR-034
  - Waits for: P02-T032, P02-T052
  - Done when: scenarios 10 and 11 can be shown from these answers, and a moved order stays in the list until the customer is told
  - Tests: `pickup-days.test.ts` (both clock changes, day with other hours, held places), `to-tell.test.ts`

- [x] **P16-T006 [P] The board**
  - Files: `workflows/staff-orders/read/board.ts`, `api/admin/shop/board/route.ts`
  - Does: `readBoard`: today's orders per time with the figures on top, all open orders in the six groups with the filters of today, and which orders are ready to hand over
  - Lines: FR-032
  - Waits for: P16-T002
  - Done when: each group and filter gives the same orders as `OpenGroup` and `OpenFilter` in the current code
  - Tests: `board.test.ts` with an order at each border: just before and after the end, two hours ahead, yesterday, no time

- [x] **P16-T007 [P] Steps, a step back, several at once, delay and move**
  - Files: `api/admin/shop/orders/[id]/step/route.ts`, `api/admin/shop/orders/[id]/correct-step/route.ts`, `api/admin/shop/orders/steps/route.ts`, `api/admin/shop/orders/hand-over/route.ts`, `api/admin/shop/orders/[id]/delay/route.ts`, `api/admin/shop/orders/[id]/move/route.ts`
  - Does: checks `seenState` and `seenStart`, starts the workflow of the contract, and gives person and time with `already_done`. One step back for the owner through `correct-step`, with reason and confirmation. Preparing, ready, picked up or not picked up for up to 50 orders with one confirmation; every order through its own workflow, and every skipped order named with its reason. A full time gives a second confirmation
  - Lines: Change the order status, Change the status of several orders at once, Put a wrong step right, Mark several orders picked up, Delay an order by 15 minutes, Move an order to another time, FR-033, FR-034
  - Waits for: P02-T050, P02-T051, P02-T052, P02-T065
  - Done when: every row of "Two people at once" about steps, delay and move has its answer; scenarios 28 and 29 hold; a repeated confirmation does no order twice
  - Tests: `step.test.ts`, `correct-step.test.ts` (each pair of states, after a refund, twice at once), `steps.test.ts` (one skipped, a stop halfway), `hand-over.test.ts`, `delay.test.ts`, `move.test.ts`, each with two calls at the same time

- [x] **P16-T008 [P] Cancelling**
  - Files: `api/admin/shop/orders/[id]/cancel/route.ts`, `api/admin/shop/orders/cancel/route.ts`, `api/admin/orders/[id]/cancel/route.ts`
  - Does: the summary of the spec's "Cancelling", confirming, trying again from "cancel requested"; cancelling several orders with one confirmation that shows the number and the total that goes back per way of paying, each order through `cancel-order`, and an answer per order; and the route that replaces Medusa's, which without a code answers `needs_confirmation`, points to our button and starts nothing
  - Lines: Cancel an order, with refund, Cancel several orders at once, with refund, FR-032
  - Waits for: P02-T049
  - Done when: scenarios 12, 13 and 30 hold, and Medusa's address never reaches Medusa's own workflow
  - Tests: `cancel.test.ts` (paid, cash, nothing to pay, refused refund, twice at once, old code), `cancel-many.test.ts` (paid and cash together, one refused, one already cancelled, the total in the question)

- [x] **P16-T009 [P] Giving money back**
  - Files: `api/admin/shop/orders/[id]/refund/preview/route.ts`, `api/admin/shop/orders/[id]/refund/route.ts`, `api/admin/payments/[id]/refund/route.ts`
  - Does: preview and refund of lines, an amount or all; trying again; recording money given back by hand with day and reason; the route that replaces Medusa's, which without a code answers `needs_confirmation` and starts nothing
  - Lines: FR-047, FR-048, Refund one dish or an amount
  - Waits for: P02-T047, P02-T048
  - Done when: scenarios 16 to 20 hold, and an answer never shows an amount that the server did not calculate
  - Tests: `refund.test.ts` (one dish, amount over two rates, all before pickup, all after pickup, cash, two payments, too much, old preview, two owners at once)

- [x] **P16-T010 [P] Entering and changing**
  - Files: `api/admin/shop/orders/route.ts`, `api/admin/shop/orders/menu/route.ts`, `api/admin/shop/orders/[id]/change/preview/route.ts`, `api/admin/shop/orders/[id]/change/route.ts`
  - Does: preview and confirming of a new order through P02's `enter-order`, also while online ordering is stopped; the dishes, choices and packages to choose from; preview and saving of a change through `change-order`, and of name, phone and email through `change-contact`
  - Lines: Enter or change an order by hand
  - Waits for: P02-T053, P02-T054
  - Done when: scenarios 21 to 25 hold; an order that is not confirmed holds no place, coupon, points or stock
  - Tests: `enter-order-route.test.ts` (guest, customer, full time, coupon, points, allergen, sold out after the preview), `change-route.test.ts` (dearer, cheaper, equal, paid, cash, waiting, broken package, wrong state, changed meanwhile, phone only on this order)

- [x] **P16-T011 [P] What is hidden on Medusa's order page**
  - Files: `api/rules/staff-orders.ts`
  - Does: gives P03's layout for `order.details` the ten sections of the plan that are hidden for both roles, and the order of our widgets and those of P18 and P20; and for `order.list` the hidden table of Medusa, whose export button cannot be hidden by itself
  - Lines: FR-046
  - Waits for: P16-T001, P03-T015
  - Done when: every id exists in Medusa's `order-detail.tsx` or `order-list.tsx`, or in a widget of these parts
  - Tests: `staff-orders-layout.test.ts` compares the ids with the installed dashboard, so an update that renames one is noticed

### Screens

- [x] **P16-T012 [P] Card, buttons and cancel window**
  - Files: `admin/components/orders/order-card.tsx`, `admin/components/orders/order-actions.tsx`, `admin/components/orders/correct-step.tsx`
  - Does: the card of the spec and the buttons with their waiting, refused and done states; the cancel question and "Stap terugzetten…" with its reason and effects, with the server's lines through P03's `useConfirmedAction`. Built from `Container`, `Button` and `DropdownMenu`
  - Lines: FR-032, Change the order status, Cancel an order, with refund
  - Waits for: P16-T001, P16-T007, P16-T008
  - Done when: each state shows its own buttons per role, a button is off while it runs, and a refused step shows who did it
  - Tests: `order-actions.test.tsx`

- [x] **P16-T013 [P] Moving and contact windows**
  - Files: `admin/components/orders/move-drawer.tsx`, `admin/components/orders/contact-drawer.tsx`
  - Does: day and time with free places, old and new time, the second question for a full time, the sentence that the customer is not told; name, phone and email with their checks
  - Lines: Move an order to another time, Enter or change an order by hand, FR-034
  - Waits for: P16-T001, P16-T005, P16-T007, P16-T010
  - Done when: scenario 9 can be followed, and a time that became full stays visible with the reason
  - Tests: `move-drawer.test.tsx`, `contact-drawer.test.tsx`

- [x] **P16-T014 [P] Page "Afhalen": today and open**
  - Files: `admin/routes/afhalen/page.tsx`, `admin/routes/afhalen/board/today.tsx`, `admin/routes/afhalen/board/open.tsx`, `admin/routes/afhalen/hand-over/selection.tsx`, `admin/components/orders/several-orders.tsx`
  - Does: the two tabs, asking again every 5 seconds, the age of the list when the connection is gone, choosing orders with `CommandBar`: on "Openstaand" "Voorbereiden", "Klaar voor afhalen", "Opgehaald", "Niet opgehaald" and "Annuleren…", each with one confirmation that lists them; the answer with skipped orders. `several-orders.tsx` is also used by the list of T018
  - Lines: FR-032, FR-033, Mark several orders picked up, Delay an order by 15 minutes
  - Waits for: P16-T006, P16-T012, P04-T011
  - Done when: scenarios 1 to 8, 29 and 30 can be followed on a tablet and a computer, and a refresh keeps focus and choice
  - Tests: `selection.test.tsx`

- [x] **P16-T015 [P] Tab "Dagen"**
  - Files: `admin/routes/afhalen/days/days.tsx`, `admin/routes/afhalen/days/close-day.tsx`, `admin/routes/afhalen/days/affected-orders.tsx`
  - Does: places per time, closing with reason, reopening, the affected orders with phone, "Verzetten" and "Klant ingelicht"; staff read, the owner changes
  - Lines: Close a pickup day, Reopen a pickup day, FR-034
  - Waits for: P16-T003, P16-T005, P16-T013
  - Done when: scenarios 10 and 11 can be followed, and staff see no button they may not use
  - Tests: `affected-orders.test.tsx`

- [x] **P16-T016 [P] Refund window**
  - Files: `admin/components/orders/refund-modal/refund-modal.tsx`, `choose.tsx`, `reason-and-stock.tsx`, `check.tsx`, `by-hand.tsx` in the same folder
  - Does: the six steps of "Giving money back" in one `FocusModal`, each with its own refusals; going back keeps what was filled in, and any change asks a new preview
  - Lines: FR-047, FR-048, Refund one dish or an amount
  - Waits for: P16-T001, P16-T009
  - Done when: nothing can be confirmed that was not in the last preview, and VAT, points and stock stand above the button
  - Tests: `refund-modal.test.tsx` (lines, amount, all, stock not answered, old preview, cash)

- [x] **P16-T017 [P] Sections on the order page**
  - Files: `admin/widgets/order-status.tsx`, `admin/widgets/order-amounts.tsx`, `admin/widgets/order-payments.tsx`, `admin/widgets/order-customer.tsx`, `admin/widgets/order-notes.tsx`, `admin/widgets/order-history.tsx`
  - Does: the spec's sections from one shared query, with points of attention first and the allergens at each line; at "Klant" the allergens the customer avoids, bold and also above the dishes, and "Bezwaar marketing"; below the amounts the points of the order; each refund with the words of the spec's table. State, amounts and history in the zone `order.details`; payments, customer and notes in `order.details.side`
  - Lines: FR-046, FR-048, Add an order note
  - Waits for: P16-T002, P16-T011, P16-T012, P16-T013, P16-T016, P18-T017
  - Done when: scenarios 4, 13, 15, 28 and 31 can be followed, and the six widgets ask the server once
  - Tests: `order-payments.test.tsx` with every refund state, `order-status.test.tsx` with every point of attention

- [x] **P16-T018 [P] The list of orders with its search**
  - Files: `admin/widgets/order-search.tsx`
  - Does: in the zone `order.list`, in the place of Medusa's table: columns of the plan, search row, filters, pages and ticking rows with `DataTable`; the steps for several orders of T014; the button to the order export of P19; the choice stands in the address, so going back keeps it
  - Lines: FR-046
  - Waits for: P16-T001, P16-T004, P16-T014
  - Done when: scenarios 14 and 29 can be followed, no state of Medusa shows, and there is one list and no second export
  - Tests: `order-search.test.tsx`

- [x] **P16-T019 [P] Entering and changing: the pages**
  - Files: `admin/routes/bestelling-invoeren/page.tsx`, `admin/routes/bestelling-invoeren/[id]/page.tsx`, `admin/components/orders/order-form/customer.tsx`, `dishes.tsx`, `choices.tsx`, `pickup.tsx`, `payment.tsx` in `order-form/`, `admin/components/orders/change-compare.tsx`
  - Does: the four parts, the choice rules from `packages/shared`, the preview, the comparison of old and new with the one line about money, the choice between link and pickup, and the tick that sends the customer the new details (`order_details`)
  - Lines: Enter or change an order by hand
  - Waits for: P16-T010, P16-T013
  - Done when: scenarios 21 to 25 can be followed, only the owner can open both pages, and a refused save keeps what was typed
  - Tests: `choices.test.tsx`, `change-compare.test.tsx`

### Joining

- [x] **P16-T020 Buttons to the new pages, and the section of P20**
  - Files: `admin/widgets/order-status.tsx`, `admin/routes/afhalen/page.tsx`, `admin/widgets/order-messages-place.tsx`
  - Does: puts P20's `OrderMessages` on the order page; joins "Bestelling wijzigen…", "Terugbetalen…" and "Bestelling invoeren" to their screens for the owner, and removes anything the tasks left unused
  - Lines: FR-032, Refund one dish or an amount, Enter or change an order by hand
  - Waits for: P16-T014, P16-T015, P16-T017, P16-T019, P20-T015
  - Done when: every button of the spec's table opens its screen on the local shop, and no file of this part is unused

- [x] **P16-T021 Browser tests of a full day**
  - Files: `tests/e2e/staff-orders/day.spec.ts`, `two-people.spec.ts`, `refund.spec.ts`, `enter-and-change.spec.ts`, `days.spec.ts`, `roles.spec.ts`, `search.spec.ts` in the same folder
  - Does: writes one day of test orders from received to picked up, delayed, moved, not picked up, put back a step and cancelled; several orders at once; two browsers on one order; refunds; entering and changing; closing a day; every owner action sent by staff; search. Written, not run
  - Lines: SC-009, FR-032, FR-033, FR-034, FR-046, FR-047, FR-048
  - Waits for: P16-T018, P16-T020, P01-T018, P17-T013
  - Done when: each scenario of the spec has a test that names its number
