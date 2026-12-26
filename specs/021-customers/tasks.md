# Tasks: P21 Customers for Staff

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Lines**: [coverage.md](../001-nextjs-shop/coverage.md)

Rules: `[P]` can run side by side with other `[P]` tasks of the same group once its own "waits for" is done. "Waits for" follows [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". Tests are written in the task and run by nobody before the final round (C6). Functions of other parts are called by the paths and names of [between-parts.md](../001-nextjs-shop/contracts/between-parts.md).

## Finding

- [ ] **P21-T001** Finding people: accounts and guests, name, email, phone in every way of typing, joined to one result per person
  - Files: `shop/apps/medusa/src/workflows/customers/read/find-people.ts`, `shop/apps/medusa/src/workflows/customers/read/find-people.test.ts`
  - Lines: FR-036; Find or download the data of a customer or guest
  - Waits for: P02-T001 to T011; P03-T003, T005
  - Done when: Scenario 1; at most 24; two spellings of an address are one person

- [ ] **P21-T002** [P] One person: contact, counts, balance, next expiry, orders, points history
  - Files: `shop/apps/medusa/src/workflows/customers/read/person.ts`, `shop/apps/medusa/src/workflows/customers/read/person-orders.ts`, `shop/apps/medusa/src/workflows/customers/read/points-history.ts`, `shop/apps/medusa/src/workflows/customers/read/person.test.ts`
  - Lines: FR-036; FR-031
  - Waits for: P02-T001 to T011; P03-T003, T005
  - Done when: Works for an account, a guest with an address and a guest with only a phone number

- [ ] **P21-T003** [P] Addresses for finding and their rules, with limits and log
  - Files: `shop/apps/medusa/src/api/admin/shop/people/find/route.ts`, `shop/apps/medusa/src/api/rules/customers.ts`, `shop/apps/medusa/src/api/admin/shop/people/find/route.test.ts`
  - Lines: FR-036; Find or download the data of a customer or guest
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T001, T002
  - Done when: No search word in an address or log; each opened person is one line in the log; the file with rules holds every address of the plan

- [ ] **P21-T004** [P] Widgets on Medusa's customer page: points, saved dishes, messages and blocked address, allergens
  - Files: `shop/apps/medusa/src/admin/widgets/customer-points.tsx`, `shop/apps/medusa/src/admin/widgets/customer-dishes.tsx`, `shop/apps/medusa/src/admin/widgets/customer-messages.tsx`, `shop/apps/medusa/src/admin/widgets/customer-allergens.tsx`, `shop/apps/medusa/src/admin/lib/customers/api.ts`, `shop/apps/medusa/src/admin/i18n/customers.ts`, `shop/apps/medusa/src/api/admin/shop/customers/[id]/address-block/route.ts`
  - Lines: FR-036; FR-031
  - Waits for: P02-T001 to T011; P03-T003, T005, T013; P21-T002, T003
  - Done when: Every row of the spec's table "One customer" shows, also empty, loading and with a fault; points, dishes and allergens stand in `customer.details`, messages in `customer.details.side`; only the owner can release an address

- [ ] **P21-T005** [P] Page "Klantgegevens" with search, a guest without an address, and the tab for data
  - Files: `shop/apps/medusa/src/admin/routes/klantgegevens/page.tsx`, `shop/apps/medusa/src/admin/routes/klantgegevens/parts/search.tsx`, `shop/apps/medusa/src/admin/routes/klantgegevens/parts/person.tsx`
  - Lines: FR-036
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T003
  - Done when: A guest without an account opens here, an account opens on Medusa's page; works with the keyboard

## Correcting an account

- [ ] **P21-T006** Correcting name, phone, email address and address book (add, change, delete, default), making an account for a guest, password link, signing out everywhere, disconnecting Google
  - Files: `shop/apps/medusa/src/workflows/customers/correct-customer.ts`, `shop/apps/medusa/src/workflows/customers/send-password-link.ts`, `shop/apps/medusa/src/workflows/customers/sign-out-everywhere.ts`, `shop/apps/medusa/src/api/admin/shop/customers/[id]/route.ts`, `shop/apps/medusa/src/api/admin/shop/customers/[id]/password-link/route.ts`, `shop/apps/medusa/src/api/admin/shop/customers/[id]/sign-out/route.ts`, `shop/apps/medusa/src/api/admin/shop/customers/[id]/addresses/route.ts`, `shop/apps/medusa/src/api/admin/shop/customers/[id]/addresses/[address]/route.ts`, `shop/apps/medusa/src/workflows/customers/correct-customer.test.ts`
  - Lines: Correct an account or send a password link; FR-036
  - Waits for: P02-T001 to T011; P03-T003, T005; P04-T002; P14-T003, T008, T009
  - Done when: Scenarios 13 and 16; an email address in use is refused; the address book has the checks of the account and always one default; the sixth password link of a day is refused; an account for a guest goes through `POST /customers/:id` with the id of the guest's customer record; a new account without a password queues `account_created_set_password`, a changed address `email_changed`; every action has its confirmation

- [ ] **P21-T007** [P] Widget "Account" with the owner's actions and the address book
  - Files: `shop/apps/medusa/src/admin/widgets/customer-account.tsx`
  - Lines: Correct an account or send a password link
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T004, T006
  - Done when: It stands in `customer.details.side`; old and new are shown before confirming; staff see the block without buttons; the button "Bestelling van een gast toevoegen" opens the window of T023, by its path

- [ ] **P21-T023** [P] Putting a guest's order on an account: the address, the question with the points, and the window behind the button in the widget "Account"
  - Files: `shop/apps/medusa/src/api/admin/shop/customers/[id]/orders/route.ts`, `shop/apps/medusa/src/api/admin/shop/customers/[id]/orders/route.test.ts`, `shop/apps/medusa/src/admin/components/customers/claim-order-drawer.tsx`
  - Lines: Put a guest's order on an account; FR-036
  - Waits for: P02-T001 to T011; P03-T003, T005, T013; P14-T013; P21-T003, T007
  - Done when: Scenario 18; it starts `claim-orders` of P14-T013 with the action `customer.claim`; the points stand in the question before anything changes; staff, an order of another account and an unknown number are refused; the same order twice changes nothing

## Points

- [ ] **P21-T008** Correcting points, with an optional order and an optional day of expiry
  - Files: `shop/apps/medusa/src/workflows/customers/correct-points.ts`, `shop/apps/medusa/src/api/admin/shop/customers/[id]/points/route.ts`, `shop/apps/medusa/src/workflows/customers/correct-points.test.ts`
  - Lines: Correct points; FR-031
  - Waits for: P02-T001 to T011, T034; P03-T003, T005
  - Done when: Scenarios 4 and 5; zero, too large, below zero, an unknown order and a day in the past are refused; a correction without a day never expires; Telegram can start the same workflow

- [ ] **P21-T009** [P] Points expiry in all three settings, and the job of 03:00, which first checks the points of the orders of the past 7 days
  - Files: `shop/apps/medusa/src/workflows/customers/expire-points.ts`, `shop/apps/medusa/src/jobs/expire-points.ts`, `shop/apps/medusa/src/workflows/customers/expire-points.test.ts`
  - Lines: Points expiry; Points; FR-031
  - Waits for: P02-T001 to T011, T034; P03-T003, T005; P04-T007; P21-T010
  - Done when: Scenario 6; a second start in one night books nothing; "never" books nothing but still checks the orders; a lost event is repaired; one customer that fails stops nobody

- [ ] **P21-T010** [P] Checking the points of an order after every event, repairing or raising the alert
  - Files: `shop/apps/medusa/src/workflows/customers/check-order-points.ts`, `shop/apps/medusa/src/subscribers/customers/order-points.ts`, `shop/apps/medusa/src/workflows/customers/check-order-points.test.ts`
  - Lines: FR-015; FR-031
  - Waits for: P02-T001 to T011, T055; P03-T003, T005; P04-T009
  - Done when: Each row of the spec's table "Points" has a test, with the live values and with a maximum, rounding up and "not taken back"; scenario 3; started twice gives the same

- [ ] **P21-T011** [P] Page "Punten": list with filters, history of one customer, correcting
  - Files: `shop/apps/medusa/src/workflows/customers/read/points-list.ts`, `shop/apps/medusa/src/api/admin/shop/points/route.ts`, `shop/apps/medusa/src/admin/routes/punten/page.tsx`, `shop/apps/medusa/src/admin/routes/punten/parts/correct.tsx`, `shop/apps/medusa/src/workflows/customers/read/points-list.test.ts`
  - Lines: FR-031; Correct points; Points
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T002, T003, T008
  - Done when: Scenario 2; the sum of the list equals the report of P19; staff have no button to correct

## Coupons

- [ ] **P21-T012** Coupons: making, changing, switching off and on, deleting one that was never used, with every condition of `CouponConditions`, on Medusa's promotion and campaign; Medusa's own addresses for writing run the same workflow
  - Files: `shop/apps/medusa/src/workflows/customers/save-coupon.ts`, `shop/apps/medusa/src/api/admin/shop/coupons/route.ts`, `shop/apps/medusa/src/api/admin/shop/coupons/[id]/route.ts`, `shop/apps/medusa/src/api/admin/shop/coupons/[id]/stop/route.ts`, `shop/apps/medusa/src/api/admin/promotions/route.ts`, `shop/apps/medusa/src/api/admin/promotions/[id]/route.ts`, `shop/apps/medusa/src/workflows/customers/save-coupon.test.ts`
  - Lines: Make a coupon; Switch off a coupon; Coupons
  - Waits for: P02-T001 to T011, T033; P03-T003, T005
  - Done when: Every rule of the spec's field table; the promotion has exactly one rule, `shop_coupons` `in` its own id, which P02's hook fills (data-model.md, "What Medusa keeps"); Medusa's own limits stay empty and no other rule is kept, also when Medusa's address is called by hand; a maximum below the minimum, an unknown dish and a wrong address are refused at their field; an error halfway leaves nothing; the coupon with the live conditions (10%, from € 15, once, alone) can be made

- [ ] **P21-T013** [P] Reading coupons: list, state, use per order
  - Files: `shop/apps/medusa/src/workflows/customers/read/coupons.ts`, `shop/apps/medusa/src/workflows/customers/read/coupons.test.ts`
  - Lines: Coupons
  - Waits for: P02-T001 to T011; P03-T003, T005
  - Done when: The five states follow from one function; scenario 7; use that was given back is shown as such

- [ ] **P21-T014** [P] "Kortingscodes" inside Medusa's page for promotions: our list, form and blocks, with the Dutch name
  - Files: `shop/apps/medusa/src/admin/widgets/coupon-list.tsx`, `shop/apps/medusa/src/admin/widgets/coupon-details.tsx`, `shop/apps/medusa/src/admin/widgets/coupon-use.tsx`, `shop/apps/medusa/src/admin/components/coupons/form.tsx`, `shop/apps/medusa/src/api/admin/shop/coupons/route.test.ts`
  - Lines: Make a coupon; Switch off a coupon; Coupons
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T003, T012, T013
  - Done when: Scenarios 8 and 17; every condition can be filled in and read back; `api/rules/customers.ts` gives P03 the hidden sections of `promotion.list` and `promotion.details` and hides the campaigns; the welcome coupon explains why it cannot be switched off; staff do not see the page

## Reviews

- [ ] **P21-T015** Reviews: service, decisions and answer, and the alert `review_new` at `shop.review.received`, also for one whose event was lost
  - Files: `shop/apps/medusa/src/modules/reviews/service.ts`, `shop/apps/medusa/src/subscribers/customers/review-received.ts`, `shop/apps/medusa/src/workflows/customers/approve-review.ts`, `shop/apps/medusa/src/workflows/customers/answer-review.ts`, `shop/apps/medusa/src/workflows/customers/read/reviews.ts`, `shop/apps/medusa/src/api/admin/shop/reviews/route.ts`, `shop/apps/medusa/src/api/admin/shop/reviews/[id]/route.ts`, `shop/apps/medusa/src/workflows/customers/approve-review.test.ts`
  - Lines: Approve or answer a review; Reviews
  - Waits for: P02-T001 to T011; P03-T003, T005; P11-T035
  - Done when: Scenarios 9 and 10; text, stars and name cannot be changed by any address; two decisions at once give `changed_meanwhile`; the event twice gives one alert

- [ ] **P21-T016** [P] Page "Beoordelingen"
  - Files: `shop/apps/medusa/src/admin/routes/beoordelingen/page.tsx`, `shop/apps/medusa/src/admin/routes/beoordelingen/parts/review.tsx`, `shop/apps/medusa/src/admin/routes/beoordelingen/parts/answer.tsx`
  - Lines: Approve or answer a review; Reviews
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T003, T015
  - Done when: Real buyers are marked and link to the order; the rule for refusing is on the page; staff read only

## Data of a person

- [ ] **P21-T017** The list of sources with personal data: finding, exporting and erasing, one file per source
  - Files: `shop/apps/medusa/src/workflows/customers/read/person-data.ts`, `shop/apps/medusa/src/workflows/customers/erase/index.ts`, `shop/apps/medusa/src/workflows/customers/erase/account.ts`, `shop/apps/medusa/src/workflows/customers/erase/people.ts`, `shop/apps/medusa/src/workflows/customers/erase/orders.ts`, `shop/apps/medusa/src/workflows/customers/erase/order-extras.ts`, `shop/apps/medusa/src/workflows/customers/erase/documents.ts`, `shop/apps/medusa/src/workflows/customers/erase/points.ts`, `shop/apps/medusa/src/workflows/customers/erase/reviews.ts`, `shop/apps/medusa/src/workflows/customers/erase/requests.ts`, `shop/apps/medusa/src/workflows/customers/erase/messages.ts`, `shop/apps/medusa/src/workflows/customers/erase/telegram.ts`, `shop/apps/medusa/src/workflows/customers/erase/outside.ts`, `shop/apps/medusa/src/workflows/customers/erase/carts.ts`, `shop/apps/medusa/src/workflows/customers/erase/coupons.ts`, `shop/apps/medusa/src/workflows/customers/erase/index.test.ts`
  - Lines: FR-030
  - Waits for: P02-T001 to T011; P03-T003, T005; P14-T016; P21-T001; P22-T016
  - Done when: Every row of the spec's two tables has its source; a test fails when a table with a name, address or phone number has none; a cancelled order can be erased; a customer with a password and Google has no sign-in identity left; Brevo goes through `forgetContact`, requests through `eraseRequestsOfPerson`, mail at Lettermint through `forgetReceiver`, measuring values and the visitor token at Algolia through `forgetMeasuring` of P26

- [ ] **P21-T018** [P] Making the data file as HTML and JSON, for staff and for a customer's link
  - Files: `shop/apps/medusa/src/workflows/customers/export-person.ts`, `shop/apps/medusa/src/api/admin/shop/people/export/route.ts`, `shop/apps/medusa/src/workflows/customers/export-person.test.ts`, `shop/apps/medusa/src/api/store/shop/privacy/file/route.ts`, `shop/apps/web/src/app/(site)/mijn-gegevens/page.tsx`, `shop/apps/web/src/app/(site)/mijn-gegevens/actions.ts`
  - Lines: FR-030; Find or download the data of a customer or guest
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T003, T017
  - Done when: Nothing of another person is in it; `privacy_copy_ready` is queued for a customer; the link in the mail opens `/mijn-gegevens/` with one button, which calls `POST /store/shop/privacy/file`; the customer's file can be opened again and again within the limit "Site form", also after a download that broke off, and is gone after 7 days

- [ ] **P21-T019** [P] Erasing with waiting for open orders, going on after a fault, mail and result; starting `export-person` or `erase-person` at `shop.privacy.confirmed`
  - Files: `shop/apps/medusa/src/workflows/customers/erase-person.ts`, `shop/apps/medusa/src/workflows/customers/release-waiting-requests.ts`, `shop/apps/medusa/src/subscribers/customers/order-finished.ts`, `shop/apps/medusa/src/subscribers/customers/privacy-confirmed.ts`, `shop/apps/medusa/src/jobs/privacy-requests.ts`, `shop/apps/medusa/src/api/admin/shop/people/erase/route.ts`, `shop/apps/medusa/src/api/admin/shop/people/requests/route.ts`, `shop/apps/medusa/src/workflows/customers/erase-person.test.ts`
  - Lines: FR-030; Erase the data of a customer or guest
  - Waits for: P02-T001 to T011; P03-T003, T005; P04-T002; P21-T003, T017, T018
  - Done when: a confirmed request from the site starts once; `privacy_erased` is queued before the address goes; after 7 days without success `erase_failed` goes out; scenarios 11, 12 and 14; a confirmed request whose event was lost starts within 15 minutes; stopped after each source and started again, the end is the same; amounts and VAT are equal before and after; the old customer number, `email_key` and `phone_key` stay on `privacy_request`

- [ ] **P21-T020** [P] Tab "Gegevens": what is found, choosing orders, downloading, erasing, requests that wait and their result
  - Files: `shop/apps/medusa/src/admin/routes/klantgegevens/parts/data.tsx`, `shop/apps/medusa/src/admin/routes/klantgegevens/parts/erase.tsx`, `shop/apps/medusa/src/admin/routes/klantgegevens/parts/requests.tsx`
  - Lines: FR-030; Find or download the data of a customer or guest; Erase the data of a customer or guest
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T005, T018, T019
  - Done when: For a guest the sentence "Bel het nummer eerst zelf terug" stands above the result and nothing can be downloaded or erased without the tick; the confirmation names the person; each source shows gewist, bewaard or nog niet gelukt; the reminder about the old copy is there

## Whole flows

- [ ] **P21-T021** [P] Browser tests: finding a guest by phone, correcting points, coupon, review, download, erasing with an open order, refused for staff
  - Files: `shop/tests/browser/customers/find.spec.ts`, `shop/tests/browser/customers/points.spec.ts`, `shop/tests/browser/customers/coupons.spec.ts`, `shop/tests/browser/customers/reviews.spec.ts`, `shop/tests/browser/customers/data.spec.ts`
  - Lines: FR-015; FR-030; FR-031; FR-036
  - Waits for: P01-T018; P02-T001 to T011; P03-T003, T005; P21-T004 to T020, T023
  - Done when: Written, not run. Every scenario of the spec is a named test here or next to its workflow

- [ ] **P21-T022** Reading the whole part against the spec and today's code (`src/Customer`, `src/ThirdParty/Loyalty`, `src/ThirdParty/Woo/CouponManager.php`, `src/ThirdParty/Woo/Reviews`); fixing what is missing
  - Files: The files above
  - Lines: FR-015; FR-030; FR-031; FR-036
  - Waits for: P02-T001 to T011; P03-T003, T005; P21-T001 to T021, T023
  - Done when: Every rule, field, state and refusal of the spec is in the code; the owner's list is complete

## Order

1. P21-T001, T002, T006, T008, T010, T012, T013 and T015 wait for no other task of this part, so they can be built side by side. T009 follows T010.
2. T003 opens the addresses; then the widgets and pages T004, T005, T007, T011, T014 and T016, and T023 after T007.
3. T017, T018, T019, T020, one after the other.
4. T021 and T022 last.
