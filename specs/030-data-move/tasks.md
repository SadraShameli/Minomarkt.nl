# Tasks: P30 Moving the Data

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

The lead does this part. Scripts, copies and reports stand in the private folder, outside git, and have no tests (C36). "Row" is the row in [data-move.md](../001-nextjs-shop/contracts/data-move.md). Until the owner gives the word for a copy of the live data, everything runs on the invented old shop. `[P]` means: can run side by side with the other `[P]` tasks whose waits are met. A number with L is a task in the overall [tasks.md](../001-nextjs-shop/tasks.md).

## Ground

- [x] **P30-T001** [P] Prepare the private folder and the invented old shop.
  - Files: private `copy/`, `write/run`, `export/run`
  - Holds: the examples of the try-out read again; the invented shop made larger with every kind of the plan's table: folders, all blocks, package orders, both VAT rates, open orders, refusals, prints, staff log
  - Lines: FR-075
  - Waits for: nothing
  - Done when: each of the 18 rows has at least three invented records, one of them difficult
- [x] **P30-T002** [P] Write the base that every script uses.
  - Files: private `write/base`, `export/base`, `compare/base`
  - Holds: empty databases from a template; events, messages, jobs and outside calls closed; the report read, written, skipped with the reason; a list from old to new number; stop at the first unknown thing; a list of every table, option and extra field in the copy, so one that the plan's table does not name stops the run
  - Lines: FR-075, FR-076
  - Waits for: P30-T001, P01-T005, P01-T009, P02-T001, P02-T002, P02-T003, P02-T004, P02-T005, P02-T006, P02-T007, P02-T008, P02-T009, P02-T010, P02-T011, P02-T012, P02-T013, P06-T017
  - Done when: an empty run gives an empty report, and a run that tries to send something stops
- [x] **P30-T003** [P] Keep the list of emergency changes in the current shop.
  - Files: `specs/030-data-move/emergency-changes.md`
  - Holds: date, what, why it was an emergency, and where it is taken over: branch `nextjs-shop`, the data, or both. Every merge to `release` since the start of the branch is in it
  - Lines: FR-088
  - Waits for: nothing
  - Done when: the list equals the history of `release` on the evening, at step 1, and every line has its place in the new shop. No other task waits for this one: it goes on until then

## Export and writers

Each task makes one export and one writer.

- [x] **P30-T004** [P] Settings, opening hours, closed days (row 1).
  - Files: private `export/01`, `write/01`
  - Holds: also, from the prepared shop, `google.refreshToken`, `google.permissions`, `google.measurementSecret`, the new key of Lettermint and the VAT number (and the keys of Bird and Postcode.eu, if there ever are any, C45), read and written with the same `SETTINGS_KEY`; Mollie's live key, stored and not used in `test`; `running.jobsStopped` on, `ordering.enabled` off and `ordering.reopensAt`
  - Lines: Closed days, days with other hours, all settings
  - Waits for: P30-T002, P03-T023
  - Done when: each setting of the inventory, also the ones under "Also in use, missing above" and the fields of data-model.md "Settings", is written or named as "not used any more"; the chosen pages stand in Payload's `page-links`; the values equal "Live values"; and every key and permission of the prepared shop can be read back
- [x] **P30-T005** [P] Photos with folders, logos and drawings (row 2).
  - Files: private `export/02`, `write/02`
  - Lines: Pages, articles, questions, menus, photos with folders, menu designs, legal texts
  - Waits for: P30-T002
  - Done when: every folder has its parent and photos, no file holds location data, and a second run copies only new files
- [x] **P30-T006** Terms, categories, dishes, stock, deposits and preorders (row 3).
  - Files: private `export/03`, `write/03`
  - Holds: also the fields filled in inside Google for WooCommerce, from the list of L004, and the old number in `metadata.google_id`; WooCommerce's standard category does not move, its address goes to `/producten/` (P25)
  - Holds: also "off until tomorrow" of a dish as `off_until`; a dish with its reviews switched off and a tag with an own description stop the run, by "Fields that are easy to miss" in data-move.md
  - Lines: Dishes, choices, stock, packages, categories, allergens, ingredients, diets, preorders, deposits
  - Waits for: P30-T004, P30-T005, L004, P10-T003
  - Done when: each dish has its VAT rate, its order in the list, and the number that Google knows
- [x] **P30-T007** Prices with their dates (row 3).
  - Files: private `export/03-prices`, `write/03-prices`
  - Holds: read from the kept database copies of the last 30 days, one after the other
  - Lines: Every price with the dates it was valid, as far as the backups of the last 30 days show it
  - Waits for: P30-T006
  - Done when: each dish has a price without a gap from the oldest copy until now, and the report says from which day
- [x] **P30-T008** Choice groups and packages (rows 4 and 5).
  - Files: private `export/04`, `write/04`, `export/05`, `write/05`
  - Holds: also the allergens and the linked ingredient of every choice, and "off until tomorrow" of a choice; a surcharge below zero stops the run, by "Fields that are easy to miss" in data-move.md
  - Lines: Dishes, choices, stock, packages, categories, allergens, ingredients, diets, preorders, deposits
  - Waits for: P30-T006, P10-T006, P10-T012
  - Done when: group, dish and own price per dish give the same price as the old shop for every choice of every dish
- [x] **P30-T009** Pages, articles, questions, quotes, logos, menus, designs and legal texts (row 6).
  - Files: private `export/06`, `write/06`, `write/06-legal`, `write/legal`, `compare/06-legal`
  - Holds: one mapping per block of the 26; drafts, passwords, planned dates; the two new legal texts of P29 take the place of the old ones, once, with their converter and comparison in the private folder (C57)
  - Lines: Pages, articles, questions, menus, photos with folders, menu designs, legal texts; Quotes, partner logos, preferred pickup times, personal refusal of measuring
  - Waits for: P30-T005, P30-T008, P29-T021
  - Done when: every text, link and photo of the old page is found back, and an unknown block stops the run
- [x] **P30-T010** Redirects, former addresses and search titles (row 6).
  - Files: private `export/06-addresses`, `write/06-addresses`
  - Holds: the 22 redirects stand in [the plan of P25](../025-findability/plan.md)
  - Holds: also every `_wp_old_slug` in the database, of which that plan names the 26 that Google knows, and its 12 "New redirects at the switch"
  - Holds: also every address in a printed QR code, by "Addresses on printed QR codes" in data-move.md
  - Lines: Redirects, former addresses of pages and categories, and the addresses of printed QR codes; Search titles and descriptions per page and category, and the origin of orders
  - Waits for: P30-T009
  - Done when: no redirect leads to another redirect, and the list for the check of SC-008 is made from it
- [x] **P30-T011** Customers with everything of their account (row 7).
  - Files: private `export/07`, `write/07`
  - Holds: same address in another spelling stops the run; Google sign-in; old password hash; open links that are still valid, with their old hash; the billing address as default when the address book has none; saved allergens with an empty time of consent
  - Lines: Customers, addresses, sign-in methods, saved dishes, allergens to avoid, message choices; Quotes, partner logos, preferred pickup times, personal refusal of measuring
  - Waits for: P30-T008, P14-T001, P14-T002
  - Done when: the old hash and the Google number stand where the sign-in providers read them, staff accounts do not become customers, and the rehearsal signs in with both
- [x] **P30-T012** Coupons with their use (row 8).
  - Files: private `export/08`, `write/08`
  - Holds: the end of a coupon moves as the exact moment, never as a day. WordPress ends a date at 00:00 of that day and the bot at 23:59:59; the new screen shows the last day on which the code still counts
  - Lines: Coupons with use per person
  - Waits for: P30-T011
  - Done when: someone who used the welcome offer is refused by account, by email and by phone, and each difference with the old counter is explained
- [x] **P30-T013** Orders (row 9).
  - Files: private `export/09`, `write/09`
  - Holds: the table "Order states" of the plan; lines with choices, package and deposit; notes for staff and customer; history; origin; other collector; access key; "wants an account" always off, whatever the old order says; line amounts from the old order; `email_key` and `phone_key`; an old order without a package mark is recognised as `PackageRecognition` does today, by the title of the discount and its dishes
  - Holds: also the note the customer wrote (`_mino_pickup_notes`), handed over together (`_mino_bulk_closed`) and the measuring numbers; an open order whose stock of choices must be checked by hand stops the run, by "Fields that are easy to miss" in data-move.md
  - Lines: Orders with their numbers, notes, history, refunds and payment references; Name and phone of another collector on old orders, and form fields that new forms no longer ask; Search titles and descriptions per page and category, and the origin of orders
  - Waits for: P30-T011, P30-T012
  - Done when: each order that adds up in the old shop is equal to the cent, and each that does not has a written decision
- [x] **P30-T014** [P] Payments, refunds and amounts (row 10).
  - Files: private `export/10`, `write/10`
  - Holds: Medusa's payment, capture and refund records without a provider; `mollie_payment`, `refund_record`, `chargeback`, `amount_row` with booked day and tax day, for a sale the day of ordering; `cash_payment` for every old order that was paid in the shop and picked up
  - Holds: also `refund_record.updated_at` with the day of the refund, so no old order counts as changed
  - Lines: Orders with their numbers, notes, history, refunds and payment references; FR-077
  - Waits for: P30-T013
  - Done when: an old payment can be found by Mollie's number, what is left to refund is right, and Mollie was only read
- [x] **P30-T015** [P] Points (row 11).
  - Files: private `export/11`, `write/11`
  - Holds: also a run of the nightly check of points over the moved orders, which may add no entry: orders the old shop gave no points earn none later
  - Lines: Points with every entry, expiry and balances that do not count yet
  - Waits for: P30-T013
  - Done when: balance, points that do not count yet and next expiry are equal for every customer
- [x] **P30-T016** [P] Reviews, refusals, consent, signups and stock alerts (row 12).
  - Files: private `export/12`, `write/12`
  - Holds: the old key for the hashes as a secret of the environment, and the plan's comparison of hashes; for open signups the hash of the whole old `mino_nieuwsbrief` code, made inside the old shop
  - Holds: also the shop's answer to a review with its moment, and confirmed, sent and stopped of a stock alert
  - Lines: Marketing opt-outs with the key that makes them usable, newsletter consent, signups waiting for confirmation, stock alerts; reviews, also those waiting for approval
  - Waits for: P30-T013
  - Done when: every refusal stops the same people as before, and a stop link and a newsletter link of an old mail work
- [x] **P30-T017** [P] Form requests (row 13).
  - Files: private `export/13`, `write/13`
  - Holds: the moment of closing is the last change of the old request, or the day of the move when there is none; the page it was sent from
  - Lines: Form requests; Name and phone of another collector on old orders, and form fields that new forms no longer ask
  - Waits for: P30-T002
  - Done when: box, read, assigned, closed and every answer are equal, also of fields that no form has any more
- [x] **P30-T018** [P] Staff, Telegram and the action log (row 14).
  - Files: private `export/14`, `write/14`
  - Holds: roles, accounts, chats, topics, chosen events; the log without personal data in its details; order cards that are still shown. From the prepared shop: users with the same id, sign-in identities with the password, factors and recovery codes, `staff_member` and `staff_account`, by the plan's "The prepared shop"
  - Lines: staff and their Telegram accounts; the staff action log
  - Waits for: P30-T013
  - Done when: each person has the same role and chats as now, nobody stands there twice, someone who set password and second step in the prepared shop signs in with both after a run from empty, and the number of each order card is equal
- [x] **P30-T019** [P] Print stations and prints (row 15).
  - Files: private `export/15`, `write/15`
  - Lines: printer stations and print history
  - Waits for: P30-T013
  - Done when: number and key hash of each station are equal, and only a print that was waiting for an open order still waits
- [x] **P30-T020** [P] "Already sent" marks and receipts (rows 16 and 17).
  - Files: private `export/16`, `write/16`, `export/17`, `write/17`
  - Holds: also the marks of the ready message and of statistics, with the keys and subjects by "Fields that are easy to miss" in data-move.md
  - Lines: "already sent" marks of messages, prints and statistics
  - Waits for: P30-T014, P30-T016, P30-T019
  - Done when: each old mark has its new key, by the list in events-and-messages.md, and an old receipt holds the old amounts
- [x] **P30-T021** [P] Open orders and the counter (row 18).
  - Files: private `write/18`, `write/open-orders`, `export/unpaid`
  - Holds: Mollie asked for every unpaid order, result in a list next to the copy; pickup booking, reservations of dish and choice, coupon use, state, open payment with its session, review request that is due; counter past the highest number of all posts plus 1,000
  - Lines: FR-076, FR-077
  - Waits for: P30-T014, P30-T015
  - Done when: an open old order can be paid, refunded, moved, made ready and handed over in the new shop, and the next number is higher than every old one

## Comparison and way back

- [x] **P30-T022** [P] Write the comparison.
  - Files: private `compare/`, `reports/`
  - Holds: the plan's table; own queries on both sides; differences by old number; one line at the end, green or red; the VAT per quarter for P19
  - Lines: FR-075, SC-003
  - Waits for: P30-T002
  - Done when: ten faults put in on purpose, one per kind, are all found
- [ ] **P30-T023** Write the way back.
  - Files: private `back/read`, `back/write`, `back/compare`
  - Holds: everything of the plan's "Way back": first every finished `erase` request again, then orders, payments, refunds, points, coupon use, refusals, requests, customers and stock, prices, offers and availability, closed days and hours, signups and reviews; the list of customers with a new password; the list of what does not come along; what is already in the old shop is not written twice; a form for way back 2, without orders, that may run while the old shop is open
  - Lines: FR-081
  - Waits for: P30-T021
  - Done when: invented orders made in the new shop, in every state, stand in the old one with the same number and cents; an erased customer and an erased guest are gone there too; a changed price, a dish that is off, a closed day, a signup and a review are there; and no hook or mail ran
- [x] **P30-T024** [P] Write the closing of the old shop.
  - Files: private `evening/close-old`, `evening/open-old`, `evening/closed-page`
  - Holds: closed page with the hour of opening, stop for jobs, wait for running ones, 503 for everything, also Mollie; and the opposite
  - Lines: FR-078
  - Waits for: P30-T001
  - Done when: in the invented old shop no visit, job or message changes a row after closing, and opening again leaves the data as it was

## Before the evening

- [x] **P30-T025** Write the evening down.
  - Files: `specs/030-data-move/evening.md`, private `evening-private.md`
  - Holds: the 24 steps of switch-plan.md under the same numbers, each with command, time, person who decides, how "good" looks and what to do when it fails; the change of `SHOP_MODE` to `live` (step 12), the first release at the new server's address (step 13), what is cleaned after `test` (step 14), the connection of Telegram and the end of the old plugin at Merchant Center (step 17), the owner's order (step 20); the three ways back with their steps, also `SHOP_MODE` back to `test`, "Auto Deploy" off and "connect Merchant Center again"; the list "only one shop acts"
  - Lines: FR-079, SC-010
  - Waits for: P30-T022, P30-T023, P30-T024, P28-T043, P29-T016
  - Done when: a second reader can follow it without asking, and the public file holds no address, name or number
- [ ] **P30-T026** Run the move early on a copy of the live data, on the owner's word.
  - Files: private `copy/`, `reports/early`
  - Holds: only the move and the comparison, as soon as the tables are fixed, without the evening and without the way back; its result stays on as the first prepared shop; the questions that only real data can show: orders that do not add up, addresses in two spellings, unknown blocks, states and settings
  - Lines: FR-074, FR-075, FR-076
  - Waits for: P30-T004 to P30-T022, L005, P03-T023, P04-T002
  - Done when: the comparison is green, each decision about an old record is written down, and the time per step is known
- [ ] **P30-T027** First rehearsal on a copy of the live data, on the owner's word.
  - Files: private `reports/first`, `specs/030-data-move/evening.md`
  - Holds: the whole evening by the steps of switch-plan.md, without changing address records or the live shop, and in the mode `test` from beginning to end; the first release with its check at the new server's address; images from P01-T023; two runs from empty, the second one with staff, second step, keys and Google's connection taken over from the first; sign-in with an old password and with Google; a paired station with its old key; an old order card; all jobs on for a day in the mode `test` without a second message, print or statistic; new orders of every kind; the owner's test order with its link while ordering is off; the three ways back, the second with a form request, a signup, a new account and an erasing that came in before ordering opened, the third with an erased customer, a changed price and a closed day; time of every step
  - Holds: `tests/e2e/findability/old-addresses.spec.ts` with `MOVED_SHOP_ADDRESS`, the address of the shop with the moved data, through the server in front
  - Lines: FR-074, FR-075, FR-076, FR-077, FR-078, FR-081, SC-003
  - Waits for: P30-T025, P30-T026, L005, L031
  - Done when: both runs are equal and green, and each surprise has a changed script or step
- [ ] **P30-T028** [P] Second rehearsal, with a new copy.
  - Files: private `reports/second`, `specs/030-data-move/evening.md`
  - Holds: the same as the first, from the final text of the evening, with someone who reads along; the times "at most" and "ready by" of switch-plan.md next to the measured ones, and the last moment to go back fixed. Its result stays on as the prepared shop
  - Lines: FR-074, FR-075, FR-076, FR-077, FR-078, FR-081, SC-003, SC-010
  - Waits for: P30-T027
  - Done when: green without a change to a script or step. With a change, another rehearsal follows
- [ ] **P30-T029** [P] Prove certificates and mail, on the owner's word.
  - Files: `specs/030-data-move/evening.md`
  - Holds: certificates for every address through the DNS check; shop mail from the new sender arrives at the large providers with SPF, DKIM and DMARC right for Lettermint, Brevo and the mailbox; the mailbox still gets mail; shorter waiting time of the address records; periods at the outside services as in P29
  - Lines: FR-079
  - Waits for: P30-T028, P29-T026
  - Done when: each is seen from outside, days before the evening, with date and result in the file
- [ ] **P30-T030** [P] Check the inventory line by line.
  - Files: `specs/030-data-move/inventory-check.md`
  - Holds: every line of coverage.md with where it was seen: page, test, report or rehearsal; open lines stop the launch
  - Lines: FR-087, SC-014
  - Waits for: P30-T027
  - Done when: no line is open and the owner has approved the list
- [ ] **P30-T031** [P] Prepare staff.
  - Files: private `reports/staff`
  - Holds: in the prepared shop: invitation, password, second step and Telegram number of each person, whose address stands in `TEST_RECEIVERS`; one more run from empty on a copy, after which the same password and second step still work; what they do there besides is lost, and they know it; the computers of the shop: the start command of the connector
  - Lines: staff and their Telegram accounts, printer stations and print history
  - Waits for: P30-T028
  - Done when: each person signed in once in the prepared shop and once after that extra run, and a test receipt came out

## The evening and after

- [ ] **P30-T032** Do the evening, on the owner's word and date.
  - Files: `.github/workflows/deploy-theme.yml` (no start by a push), private `reports/evening`
  - Holds: `evening.md`, step 1 to 24. First a last look at `emergency-changes.md`: it equals the history of `release`, and every line is in the new shop. The change of the old deploy; all counts and the comparison; `live` and the first release; the owner's order; the missed jobs in the order of switch-plan.md; after the opening the branch merged into `release`, from which Dokploy then builds with "Auto Deploy" on
  - Lines: FR-074, FR-076, FR-077, FR-078, FR-079, SC-003, SC-010
  - Waits for: P30-T028, P30-T029, P30-T030, P30-T031, L036
  - Done when: the comparison is green, Mollie accepted the refund of the owner's order, all open payments of both shops are booked, and ordering opened between 21:00 and 12:00 the next day by the owner's word
- [ ] **P30-T033** [P] Keep the way back ready for 7 days.
  - Files: private `reports/week`
  - Holds: every day the way back run on a copy, with its comparison; payments of the old shop that came in; addresses that were not found
  - Lines: FR-081, FR-077
  - Waits for: P30-T032
  - Done when: seven days are green, or the owner has gone back
- [ ] **P30-T034** [P] Make the kept copy.
  - Files: private `kept-copy/`: `make.ts`, `lock.sh` and the guide `LEES-MIJ.txt`
  - Holds: what the plan's "The kept copy" names; a short guide for the owner to read it, and to erase one person in it
  - Lines: FR-080
  - Waits for: P30-T032
  - Done when: the owner has opened it on an own computer and found an old order, and it stands at two places apart from the old hosting, before that hosting ends. Only then the copy of the evening is thrown away
- [ ] **P30-T035** Clean up on day 8, on the owner's word.
  - Files: `.github/workflows/deploy-theme.yml` (removed), private folder (deleted), the prepared databases on the server (deleted)
  - Lines: FR-075, FR-081
  - Waits for: P30-T033, P30-T034
  - Done when: no script, copy or private note is left, except the kept copy, and the old shop's connections to Telegram and Brevo are withdrawn; that to Google is only removed from the old shop, never withdrawn, because the new shop uses the same token

## Order

| Together | Tasks |
| --- | --- |
| First | T001, T003 |
| After P02-T001 to T013 and P06-T017 | T002; T024 waits for T001 only |
| Then | T004, T005, T017, T022 |
| Then, by one person in this order | T006, T007, T008, T009, T010, T011, T012, T013 |
| Then | T014, T015, T016, T018, T019 |
| Then | T020, T021, then T023, then T025 |
| As soon as T004 to T022 are done | T026. T003 goes on until the evening |
| After L031, the final round | T027, then T028 and T030, then T029 and T031 |
| Last | T032, then T033 and T034, then T035 |
