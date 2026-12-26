# Tasks: P13 Checkout and Order Page

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/`. Medusa files are under `apps/medusa/src/`, web files under `apps/web/src/`. `[P]` means: can run side by side with the other `[P]` tasks whose waits are met. Nobody runs a test, lint, format, type check or build.

All tasks wait for P02-T001 to T011. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits".

## Medusa

- [x] **P13-T001** [P] Give the status of pickup, store and ordering.
  - Files: `apps/medusa/src/workflows/checkout/read-status.ts`, `read-status.test.ts`, `apps/medusa/src/api/store/shop/status/route.ts`
  - Holds: hours of pickup and of "Winkel en pakketpunt" apart; days with other hours and closed days from today on; days ahead, minutes of a time and of preparing; ordering on or off, when it opens again; with the owner's pass whether it is on for this visitor (`orderPassWorks` of P28, by its path), and then never from a cache; the server's moment
  - Lines: FR-007; Shop and parcels; Pickup
  - Waits for: P03-T022
  - Done when: the test starts from the live values of the inventory, and a closed day changes pickup and not the store
- [x] **P13-T002** [P] Give the days and times for a cart.
  - Files: `apps/medusa/src/workflows/checkout/read-pickup-for-cart.ts`, `read-pickup-for-cart.test.ts`, `apps/medusa/src/api/store/shop/pickup/route.ts`
  - Holds: `modules/pickup/times.ts` of P02, nothing calculated twice; full times stay in the list; only the day of a preorder; none with two preorder days, with the reason; the time already held by this cart; the time to choose beforehand: the one on the cart, else the customer's preferred time on the first day that has it free, else the first free one
  - Lines: FR-019; Pickup
  - Waits for: P02-T032
  - Done when: scenarios 2.1 to 2.6 have tests, also for both changes of the clock, and the number of days equals the setting
- [x] **P13-T003** [P] Save the details and place the order.
  - Files: `apps/medusa/src/api/store/shop/cart/[id]/details/route.ts`, `cart/[id]/place/route.ts`, `cart/[id]/place/place.test.ts`
  - Holds: schemas from `packages/shared`; the address of the account for a signed-in customer; `set-details`; `place-order`, then `start-payment`; the `PayMethod` and the card token, which is kept nowhere; `OrderOrigin` and `OrderMeasuring` from the site; the private address in the answer; the owner's pass on to `place-order`, when the site sends one; the limit "Checkout submit" after the other checks
  - Lines: FR-017; FR-021
  - Waits for: P02-T039, P02-T040
  - Done when: each code of the table "Refusals when ordering" has a test, two presses give one order, and the test finds the token in no table and no log
- [x] **P13-T004** [P] Give an order to the one who may see it.
  - Files: `apps/medusa/src/workflows/checkout/read-order-view.ts`, `order-possibilities.ts`, `read-order-view.test.ts`, `order-possibilities.test.ts`, `apps/medusa/src/api/store/shop/orders/[id]/route.ts`
  - Holds: `readOrderView`; key in constant time, or the signed-in owner; `OrderView` with state, payment, last attempt, hold, time, what was late, open difference, refunds with their state, chargeback, points, receipts that exist, the answer of `coolingOff`, the allergens per line through `lineAllergens` of P11; what is possible now with the reason when not; names and prices of the moment of ordering
  - Lines: FR-018; FR-020
  - Waits for: P02-T038, P02-T046, P02-T063
  - Done when: a wrong key, a wrong number and another customer give the same answer, and every situation of the state tables can be made in the test
- [x] **P13-T005** Let the customer act on an order.
  - Files: `apps/medusa/src/api/store/shop/orders/[id]/pay/route.ts`, `apps/medusa/src/api/store/shop/orders/[id]/way/route.ts`, `apps/medusa/src/api/store/shop/orders/[id]/cancel/route.ts`, `apps/medusa/src/api/store/shop/orders/[id]/returned/route.ts`, `apps/medusa/src/api/store/shop/orders/[id]/actions.test.ts`
  - Holds: `retry-payment`, `change-way-of-paying`, `cancel-order` and `settle-payment` of P02, each after the check of T004; for a cash order that is paid online the state and the hold do not change; cancelling only in `waiting_for_payment` and `payment_expired`; the same method and token as T003
  - Lines: FR-018; FR-020; FR-021
  - Waits for: P13-T004, P02-T043, P02-T049
  - Done when: each button of the state tables has a test for "allowed" and for "not any more"
- [x] **P13-T006** [P] Build the request to withdraw.
  - Files: `apps/medusa/src/workflows/checkout/ask-withdrawal.ts`, `ask-withdrawal.test.ts`, `apps/medusa/src/api/store/shop/orders/[id]/withdraw/route.ts`
  - Holds: `ask-withdrawal`; the switch `ordering.withdrawalEnabled`, off at the start; once per order, with its moment on the order; note on the order; the message `withdrawal_received` through `queueMessage` and the alert `withdrawal` through `raiseAlert`, which sends the mail `shop_withdrawal`; the limit "Site form"; the order itself does not change
  - Lines: FR-018
  - Waits for: P13-T004, P04-T002
  - Done when: with the switch off the address does not exist for the customer, and two requests give one pair of messages
- [x] **P13-T007** Write the rules for the addresses of this part.
  - Files: `apps/medusa/src/api/rules/checkout.ts` (made empty by P03), `checkout.test.ts`
  - Lines: FR-017; FR-018
  - Waits for: P13-T001, P13-T002, P13-T003, P13-T005, P13-T006, P13-T028, P03-T005
  - Done when: every route file of this part has a rule and its limit by name

## Site: shared pieces

- [x] **P13-T008** [P] Write the texts per code.
  - Files: `apps/web/src/components/problem-text/checkout.ts`, `checkout.test.ts`
  - Holds: text and place (field, message, page) for the groups Ordering, Pickup and Payment and for `busy`
  - Lines: FR-017; FR-019
  - Waits for: nothing more
  - Done when: the test goes through all codes of these groups, so a new code without a text is noticed
- [x] **P13-T009** [P] Show open or closed with the hint.
  - Files: `apps/web/src/features/pickup-status/pickup-status.tsx`, `order-hint.ts`, `order-hint.test.ts`, `index.ts`
  - Holds: `PickupStatus` on `OpeningStatus` of P05; the hint from 75 minutes before the last moment, also on a day with other hours; the text when ordering is off; `daysAhead` for texts of the shop
  - Lines: The hint "order before ... for today" near closing time; FR-007
  - Waits for: P13-T001, P05-T022, P06-T016
  - Done when: the test has 18:59, 19:00, 20:14, 20:15 and 21:00 with the live values, a day with other hours, a closed tomorrow, and both changes of the clock
- [x] **P13-T010** [P] Build Mollie's card fields.
  - Files: `apps/web/src/features/order/pay/card-fields.tsx`, `mollie-script.ts`, `mollie-script.test.ts`
  - Holds: loading `js.mollie.com/v1/mollie.js` only when card is chosen, with the profile number and test mode of `GET /settings`; four frames with today's labels, sizes and letters; mistakes under the field and read out; asking a token; closing without moving the chosen way on the screen
  - Lines: FR-021
  - Waits for: P05-T006, P06-T016
  - Done when: without the script the card says it is not possible and the other ways work, and nothing typed there can be read by our page
- [x] **P13-T011** Build choosing a way to pay, and the last button.
  - Files: `apps/web/src/features/order/pay/pay-part.tsx`, `pay-choice.tsx`, `last-button.tsx`, `last-button.test.ts`, `order-conditions.tsx`, `cooling-off-text.ts`, `cooling-off-text.test.ts`, `seller-details.tsx`
  - Holds: Radio Group with the logos of today; the ways that are on, from the settings; button texts per situation; total above it; time, way and the text on the cooling-off period below it, by the table of the spec for `none`, `part` and `all`; the seller's details from the settings
  - Lines: FR-021; FR-022
  - Waits for: P13-T010, P05-T006
  - Done when: the button names paying in every situation in which money is due, a missing company field leaves no empty line, and the test has the text for each answer, with one, two and three names
- [x] **P13-T012** [P] Write the state table.
  - Files: `apps/web/src/features/order/order-state.ts`, `order-state.test.ts`, `order-examples.ts`
  - Holds: `orderState`; the 23 rows and "Next to the state", in the order of the spec with its two exceptions (8 before 5; 12 and 13 before 9, 10, 11 and 14); drawing and tone; steps; buttons; invented examples of every row, also an order to be paid in the shop with an online payment that is open and one that failed
  - Lines: FR-018
  - Waits for: nothing more
  - Done when: the test checks title, text and buttons of every row, and every pair of `OrderState` and `PayState` that can exist ends in a row
- [x] **P13-T013** [P] Build the lines, amounts and steps of an order.
  - Files: `apps/web/src/features/order/order-lines.tsx`, `order-amounts.tsx`, `order-steps.tsx`, `order-slot.tsx`, `index.ts`
  - Holds: `OrderLines`, `OrderAmounts` and `OrderSteps`; dishes and packages with choices, photo and price of that time; discounts, points, deposit, VAT per rate, refunds; four steps with `aria-current`, the drawings of the spec and the moment of ordering at the first one; package discounts inside the subtotal with the saving at the package, as in the cart, and as a line of their own only for an old order whose dishes do not say to which package they belong; the places for P18, P11 and P26; `index.ts` with every name of the plan's "Doors for other parts"
  - Lines: FR-018
  - Waits for: P13-T012, P02-T014, P02-T021, P05-T004 to P05-T009
  - Done when: an order with a package, a coupon, points, a deposit and a refund adds up on the page, and a dish that is gone has no link

## Site: the checkout

- [x] **P13-T014** [P] Build the frame of the checkout.
  - Files: `apps/web/src/app/(checkout)/layout.tsx`, `apps/web/src/features/checkout/checkout-header.tsx`, `checkout-steps.tsx`, `steps-done.ts`, `steps-done.test.ts`
  - Holds: an own root layout that is `PageBase` of P05 with the frame of the checkout inside. So the early script of P26, the providers of P11 and P12, the messages and the cookie notice are the same as on the site, and none of them is named here; logo, three links that go to their part and follow the page, a check when a part is filled in, with "ingevuld" for a screen reader; no navigation, bar or footer; the same steps without links on the pay page
  - Lines: FR-017
  - Waits for: P05-T019, P05-T035
  - Done when: it looks like today's on a phone and a computer, and at 320 pixels with large text the steps go to a second row
- [x] **P13-T015** [P] Keep what is typed.
  - Files: `apps/web/src/features/checkout/draft.ts`, `draft.test.ts`, `save-details.ts`
  - Holds: sending when a field is left, half a second after a choice; the copy in the tab; which of the two is newer; emptying after the order
  - Lines: FR-017
  - Waits for: P13-T003
  - Done when: the test reloads at every moment between typing and saving and loses nothing
- [x] **P13-T016** Build the details.
  - Files: `apps/web/src/features/checkout/details-part.tsx`, `saved-addresses.tsx`, `review-notice.tsx`, `schema.ts`, `schema.test.ts`
  - Holds: the fields of the spec; filling in from the account or the default address; saved addresses behind their setting, the default first, and the one that equals what is filled in chosen beforehand; the line with the address of a signed-in customer; the notice with "Liever niet"
  - Lines: FR-017
  - Waits for: P13-T008, P13-T015, P14-T017
  - Done when: the right keyboard opens for each field on a phone, the browser can fill them in, and a mistake is read out with its field
- [x] **P13-T017** Build choosing day and time.
  - Files: `apps/web/src/features/checkout/pickup-part.tsx`, `day-tiles.tsx`, `time-select.tsx`, `fresh-times.ts`, `fresh-times.test.ts`
  - Holds: tiles as a radio group; the list with "(vol)"; keeping the time when another day has it; reading again after 60 seconds or when the page comes back; a time that is gone, named under the list; the note of a preorder; no times left; the note field
  - Lines: FR-019; Pickup
  - Waits for: P13-T002, P13-T008, P13-T015
  - Done when: scenarios 2.2 and 2.4 to 2.7 can be seen, and the days can be chosen with the arrow keys
- [x] **P13-T018** Build your order beside it.
  - Files: `apps/web/src/features/checkout/summary.tsx`, `summary-dishes.tsx`
  - Holds: dishes and packages behind "Producten bekijken"; amount lines, coupon and points from P12; staying in view on a computer; the page does not jump when it opens
  - Lines: FR-022
  - Waits for: P13-T014
  - Done when: the amounts are those of the cart, to the cent, and change together with it
- [x] **P13-T019** Build ordering.
  - Files: `apps/web/src/features/checkout/checkout-form.tsx`, `place-order.ts`, `place-order.test.ts`, `collect-box.tsx`, `changes-window.tsx`, `safe-next.ts`, `safe-next.test.ts`
  - Holds: the five steps of the plan; one key per page; the box and when it is emptied; going to the first mistake; the window with changes; asking again after no answer; going only to Mollie's or our own address
  - Lines: FR-017; FR-021; FR-022
  - Waits for: P13-T003, P13-T011, P13-T016, P13-T017, P13-T018, P12-T012, P26-T001
  - Done when: every row of "Refusals when ordering" and "States" can be seen with invented answers, and nothing typed is lost in any of them
- [x] **P13-T020** Make the page and its block.
  - Files: `apps/web/src/app/(checkout)/afrekenen/page.tsx`, `apps/web/src/blocks/checkout/config.ts`, `checkout.tsx`, `apps/web/src/features/checkout/checkout-screen.tsx`, `empty-checkout.tsx`, `measure-checkout.ts`, `measure-checkout.test.ts`
  - Holds: the page `afrekenen` of Payload gives the block; fields Heading and Intro tekst; above the title the link "Winkelmandje" with an arrow back to the cart; the states empty, ordering off, already ordered; no cache, `noindex`, the allowed scripts; the events of the plan through `features/measuring` (P26); "Anchor" as at every block
  - Lines: Checkout; FR-017
  - Waits for: P13-T019, P06-T011
  - Done when: the block only places the feature, going back from Mollie shows the order, and the events hold what today's hold

## Site: the order

- [x] **P13-T021** Build the private page.
  - Files: `apps/web/src/app/(site)/afrekenen/order-received/[number]/page.tsx`, `apps/web/src/features/order/order-page.tsx`, `order-opening.tsx`, `order-cards.tsx`, `order-hidden.tsx`, `follow-order.tsx`, `follow-order.test.ts`
  - Holds: `returned` on the server first; the opening with drawing; cards of the spec; asking again as in the plan; the live region; both cookies of the cart emptied only when the order is received (rows 9 to 23), so in rows 1 to 8 the dishes stay available; the text on the cooling-off period; working on without the key in the address, as in the plan; the header with navigation, as today
  - Lines: FR-018; FR-020
  - Waits for: P13-T005, P13-T012, P13-T013, P05-T004 to P05-T009
  - Done when: every invented example can be seen, a reload without the key in the address shows the same order, no request goes to a measuring service, and the page works without scripts
- [ ] **P13-T022** Build the buttons of an order.
  - Files: `apps/web/src/features/order/order-buttons.tsx`, `cancel-order.tsx`, `withdraw-order.tsx`, `actions.ts`
  - Holds: P14's `OrderAgainButton` from row 9 on; "Bestelling wijzigen" and, in rows 5 to 8, "Opnieuw bestellen" through `POST /orders/:id/change`, then the cart; cancelling and withdrawing with a question first; a button that is no longer possible gives the new state instead of an error
  - Lines: FR-018
  - Waits for: P13-T005, P13-T006, P13-T021, P13-T028, P14-T030
  - Done when: each button of the table "What the buttons do" acts and shows its answer
- [x] **P13-T023** Build the pay page.
  - Files: `apps/web/src/app/(checkout)/afrekenen/order-pay/[number]/page.tsx`, `apps/web/src/features/order/pay-page.tsx`
  - Holds: `PayPart` with the last button; paying a difference; rows 5 to 8 when it is closed; going to the private page when nothing is due; ignoring old words in the address
  - Lines: FR-018; FR-021; FR-022
  - Waits for: P13-T005, P13-T011, P13-T013, P13-T014
  - Done when: a pay link of the old shop opens it without a sign-in, and each closed row can be seen

## Browser tests

- [ ] **P13-T024** Write the tests for ordering.
  - Files: `tests/e2e/checkout/ordering.spec.ts`, `pickup.spec.ts`, `under-two-minutes.spec.ts`, `checkout-page.ts`, `tests/load/checkout.ts`
  - Holds: stories 1 and 2; what today's own tests guard (`tests/e2e/specs/paying.spec.ts`): after a refusal every choice, the note and the box are still there, after opening the page again only the box is empty, also with another cart; the marked step follows the page; the chosen way to pay stays in place when the card fields close; window, cart, checkout and the saved order agree on one total; two browsers for the last place; the order at the pace of a person, 80 milliseconds per letter and one second per choice, on a phone, from the menu to the private page; the whole checkout with the keyboard
  - Measures: `tests/load/checkout.ts` does for the calls of the checkout what `tests/load/cart.ts` does for the cart: at most 0.32 seconds for 95 of 100 requests
  - Lines: SC-001; SC-004; FR-017; FR-019; FR-022; Pickup; Checkout
  - Waits for: P13-T020, P13-T021, P01-T018, P02-T057
  - Done when: the test measures the time and passes only under 2 minutes, and each scenario of the two stories is a named test or a unit test named in the file
- [ ] **P13-T025** Write the tests for paying and the private page.
  - Files: `tests/e2e/checkout/paying.spec.ts`, `card.spec.ts`, `order-page.spec.ts`, `order-page.ts`
  - Holds: story 3 in Mollie's test mode, card included; a failed payment that leaves the cart full, a change of an amount in that cart, "Bestelling wijzigen" after a payment that came in meanwhile; paying a cash order online and stopping halfway, after which the order is still received; an expired order that is changed to paying in the shop; story 4; every request of a private page looked at for measuring and for the key; both pages at 320 pixels with large text and with a screen reader's names
  - Lines: FR-018; FR-020; FR-021
  - Waits for: P13-T022, P13-T023
  - Done when: each scenario of the two stories is a named test or a unit test named in the file
- [x] **P13-T026** Write the tests for open or closed, and for the texts of FR-022 on other pages.
  - Files: `tests/e2e/checkout/status.spec.ts`, `honest-prices.spec.ts`
  - Holds: story 5 with a set clock, on the order page, home page, contact and footer; the text about reviews and the "was" price on P11's pages: shown only with 30 days of history, and then the lowest
  - Lines: FR-007; FR-022; Shop and parcels; The hint "order before ... for today" near closing time
  - Waits for: P13-T009
  - Done when: each text of the table "Open or closed" is in a test

- [x] **P13-T027** [P] Keep the old address of an order working.
  - Files: `apps/web/src/app/(site)/bestelling-ontvangen/[number]/route.ts`, `apps/web/src/app/(site)/bestelling-ontvangen/[number]/route.test.ts`
  - Holds: `/bestelling-ontvangen/<number>/` goes in one permanent step to `/afrekenen/order-received/<number>/`, with only the number and the key; never cached; no referrer
  - Lines: FR-018
  - Waits for: nothing more
  - Done when: the test covers an address with a key, without one, with other words, and a number that is not a number
- [ ] **P13-T028** Open the cart of an unpaid order again.
  - Files: `apps/medusa/src/workflows/checkout/reopen-cart.ts`, `reopen-cart.test.ts`, `apps/medusa/src/api/store/shop/orders/[id]/change/route.ts`
  - Holds: `reopen-cart` with the six steps of the plan; the check of T004 on who asks; only in `waiting_for_payment` and `payment_expired`; `make-cart`, `add-dish`, `add-package`, `set-details`, `add-coupon`, `set-points`, `settle-payment` and `cancel-order` of P02, which closes the open attempt itself; the locks of order and cart one after the other; the limit "Reorder"
  - Lines: FR-010; FR-018
  - Waits for: P13-T004, P02-T028, P02-T029, P02-T031, P02-T043, P02-T049
  - Done when: the test has a failed payment, one that is paid meanwhile, one that the bank still checks, two presses at once, a dish that went off, a coupon that may be used once, points, a package, a browser with another cart, and an error in each step; no mail or alert goes out, and no place, coupon use or point is lost

- [x] **P13-T029** Let the owner place one test order while ordering is off.
  - Files: `apps/web/src/app/(site)/afrekenen/testbestelling/page.tsx`, `apps/web/src/features/pickup-status/order-pass.ts`, `order-pass.test.ts`, `tests/e2e/checkout/test-order.spec.ts`
  - Holds: the page of the spec with one button; the press asks `POST /internal/order-pass` of P28 through the site's server and puts the code in `__Host-mino_order_pass`, `HttpOnly`, for the time that is left; `readOrderingForVisitor`, a Server Action that answers no at once without the cookie; the lead gives it to `VisitorProvider` of P11 as `readOrdering` in `slots.tsx`; the code goes along with `place` and with the state of the checkout; the cookie goes when the order exists; `noindex`, no referrer, no cache, no measuring
  - Lines: FR-017; FR-018
  - Waits for: P13-T001, P13-T003, P13-T009, P13-T020, P28-T043
  - Done when: the tests have a good, an old, a used and a wrong code, a reload before ordering, a second order, and a second browser that sees no button

## Side by side

| Group | Tasks |
| --- | --- |
| Start at once | T001, T002, T003, T004, T008, T010, T012, T014, T027 |
| After T004 | T005, T006, T028, then T007 |
| After T001 | T009, then T026 |
| After T012 | T013 |
| Checkout | T015 after T003; T016 and T017 next to each other after T015; T011 after T010; T018 after T014; then T019, T020, T024 |
| Order | T021 after T005 and T013; T023 next to it; then T022 and T025 |
| Last | T029 |

Two people fit well: one takes Medusa and the order (T001 to T007, T012, T013, T021 to T023), one the shared pieces and the checkout (T008 to T011, T014 to T020). The tests come at the end, one each.
