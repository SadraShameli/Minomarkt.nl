# Tasks P02: Money

**Input**: [spec.md](spec.md), [plan.md](plan.md), [carts.md](carts.md), [cart-amounts.md](cart-amounts.md) | **Rules**: `shop/CLAUDE.md`, [money-rules.md](../001-nextjs-shop/money-rules.md), [owner-constraints.md](../001-nextjs-shop/owner-constraints.md)

- All paths are under `shop/`. `medusa/` stands for `apps/medusa/src/`.
- **A** and **B** are the two builders, **R** is the second reader. R writes no code of this part.
- `[P]` can run next to the other `[P]` tasks whose waits are done. Two tasks share a file only when one waits for the other.
- Everything waits for P01-T003. "Waits for" names tasks of this part without a part in front, and tasks of other parts with their part. The exact waits of all parts are in [roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits).
- **Other parts and this one**: another part starts as soon as the exact task it waits for is merged into `nextjs-shop-build`. The amounts (T014 to T017) are used by others only after T021. Only the step from `nextjs-shop-build` to `nextjs-shop` waits for T062. A finding of T061 is changed in every user of it in the same merge.
- Tests are written in the task of their code, in a file next to it with `.test.ts`. Nobody runs them (C6). "Done when" is judged by reading.
- "Lines" are the exact names in [coverage.md](../001-nextjs-shop/coverage.md). "Rules" are numbers of money-rules.md.
- Every workflow that staff can start ends with `logAction`, also when it refuses, and takes the action's key. Every workflow that changes an order sends its event of events-and-messages.md after it is finished, and queues its message with the key named there.
- A task about paying, refunding, cancelling or changing follows its paths in plan.md, "Every path, step by step": the rows, states and calls there are the test.
- A gap in a contract stops the task and goes to the lead.

## Order

| Group | A | B | Merged as |
| --- | --- | --- | --- |
| 1 Types and tables | T001 to T005, T063 | T006 to T011, T013 | First merge. It is used by 15 parts |
| 2 Amounts | T014 to T017 | T018 to T020 | Second merge, after R has done T021 |
| 3 Cart; places, stock, Mollie | T022 to T031, then T055 | T012, T032 to T037 | Third merge |
| 4 Orders and money | T046, T064, then T047 to T054, T065 | T038 to T045 | Fourth merge |
| 5 Proof | T058 | T057, T059, T060 | |
| 6 Second reading | T062 | R: T061 | Last merge. After it `nextjs-shop-build` goes to `nextjs-shop` |
| 7 Start data | | T056, as soon as P10-T028 is merged | Own merge, read by R |

Longest chain, 16 tasks: T001, T002, T014, T015, T016, T017, T055, T038, T046, T064, T047, T049, T045, T059, T061, T062. Whoever has a task of this chain does it first.

## Group 1: Types and tables

- [x] **P02-T001** (A) Fixed values and order steps
  - **Files**: `packages/shared/package.json`, `packages/shared/src/values/order.ts`, `values/catalogue.ts`, `values/people.ts`, `values/requests.ts`, `values/staff-actions.ts`, `values/message-kinds.ts`, `values/order-steps.ts`, `values/order-steps.test.ts`
  - **Lines**: FR-025
  - **Rules**: M6, M16, M18
  - **Builds**: every name of the table "Fixed values" in shared-types.md, except `ShopMode` (P01), as `as const` objects with a type of the same name: `OrderState`, `PayState`, `WayToPay`, `PayMethod`, `Role`, `Channel` (`site`, `dashboard`, `telegram`, `system`), `PriceRule`, `DepositMode`, `VatDay`, `ChoiceKind`, `TermKind`, `DishUnit`, `PointsKind`, `PointsExpiry`, `PointsMaximum`, `PointsRounding`, `ConsentKind`, `MeasuringChoice`, `FormKind`, `RequestBox`, `RequestAction`, `SignupState`, `JobState`, `PaperLayout`, `OrderSource`, `ChatTopic`, `MessageChannel`, `MessageState`, `StaffAction`, `MessageKind`, `AlertKind`, `ReportKind`, `CoolingOff`, `RefundPurpose`. `StaffAction` has one value per row of "Staff actions" in admin-api.md. `MessageKind`, `AlertKind` and `ReportKind` have one per name in the tables of events-and-messages.md. Every other column with fixed values in data-model.md has a list with those values. The package has no `index.ts`; `package.json` opens each file by its path. `ORDER_STEPS` is the table "Order states" of money-rules.md, and `CORRECT_STEPS` the three steps back that only `correct-step` may take. `payState(paid, refunded, chargedBack)` calculates `PayState`.
  - **Waits for**: nothing
  - **Done when**: every step in the table is in the map, and the test names every step that is not allowed

- [x] **P02-T002** (A) Shapes that parts exchange
  - **Files**: `packages/shared/src/shapes/catalogue.ts`, `shapes/choices.ts`, `shapes/cart.ts`, `shapes/amounts.ts`, `shapes/pickup.ts`, `shapes/order.ts`, `shapes/refund.ts`, `shapes/receipt.ts`, `shapes/staff.ts`, `shapes/people.ts`, `shapes/requests.ts`, `shapes/measuring.ts`, `shapes/report.ts`, `shapes/site-settings.ts`, `shapes/coupon.ts`, `shapes/shapes.test.ts`
  - **Lines**: FR-024
  - **Rules**: M8, M9
  - **Builds**: zod schemas with their types for every row of "Main shapes" in shared-types.md. Dishes: `Dish`, `DishCard`, `Menu`, `ChoiceGroup`, `LineChoices`, `Package`, `PackageLine`. Cart: `CartView`, `CartNotes` (plan "Cart notes"), `Amounts`, `TotalChange`. `CouponConditions`, with a maximum not below the minimum. Pickup: `ShopStatus`, `PickupDay`, `PickupTime`. Orders: `OrderView`, `OrderForStaff` with the allergens per line, `OrderAgain`, `RefundPreview`, `ChangePreview`, `Receipt` with today's `receiptDataSchema` unchanged inside. The rest: `ReportView`, `StaffPerson`, `PersonForStaff`, `RequestForms`, `RequestInput`, `RequestForStaff`, `OrderOrigin`, `OrderMeasuring`, `BrowserEvent` with the 23 events and their details from the plan of P26, `SiteSettings` with only the fields of store-api.md. The column "Made by" there says which part fills a shape. Amounts end in `Cents`. The input schema of every workflow of this part stands with its subject. Texts have the lengths of today.
  - **Waits for**: T001
  - **Done when**: no shape has a loose text where a fixed value exists, and no `any`

- [x] **P02-T003** [P] (A) Problems, events, dates and phone numbers
  - **Files**: `packages/shared/src/problems.ts`, `events.ts`, `dates.ts`, `dates.test.ts`, `phone.ts`, `phone.test.ts`
  - **Lines**: FR-016
  - **Rules**: M12
  - **Builds**: `ShopProblem` with every code of shared-types.md and the values of each code. `ShopEvent` with name and content of every `shop.` event in events-and-messages.md: ids and names of fields only, never a value of a person or a key. `dates.ts`: day in Europe/Amsterdam, moment of a day and time, adding minutes and days, all with `@date-fns/tz`. `phone.ts`: a number in one form, 06 and +31 the same.
  - **Waits for**: T001
  - **Done when**: the tests have both clock changes and the hour that comes twice

- [x] **P02-T004** [P] (A) Settings with their start values
  - **Files**: `packages/shared/src/settings/company.ts`, `hours.ts`, `restaurant.ts`, `ordering.ts`, `pickup.ts`, `points.ts`, `welcome.ts`, `reviews.ts`, `newsletter.ts`, `messages.ts`, `telegram.ts`, `printing.ts`, `google.ts`, `search.ts`, `errors.ts`, `keys.ts`, `running.ts`, `groups.ts`, `settings.test.ts`, all in `settings/`
  - **Lines**: Paying, Mollie, Order limits, VAT, Deposit
  - **Rules**: M10
  - **Builds**: `Settings.<group>`: one schema per group of data-model.md, with the live values of inventory.md. `groups.ts` maps the name of a group to its schema. The fields are the tables "Every setting" in the plan of P28 and the table "Settings" in data-model.md. `ordering` holds: on or off, `waysToPay` (online and cash) and `payMethods` (iDEAL and card), 100 items, 20 of one dish, 50 kg, deposit `off`, `separate` or `included`, `vatDay` as `order_day` or `pickup_day` (`order_day` at the start, as today), `lowStockAt` 2, `cartDays` 2 and `cartDaysAccount` 7, `withdrawalEnabled` off. `pickup` holds 15 minutes, 5 orders, 30 minutes to prepare, 7 days, hold of 15 minutes (5 to 1440). `running` holds `jobsStopped`. `messages` holds `shopMailbox`; `newsletter` holds `brevoTemplateId`; `google` holds `tagManagerId`, `measurementId`, `measurementSecret`, `merchantAccountId`, `merchantDataSource`, `refreshToken` and `permissions`; `keys` holds `mollieKey`, `mollieProfileId`, `lettermintKey`, `lettermintTeamKey` and `lettermintSigningSecret`. `welcome` holds no page. Bancontact, Apple Pay and PayPal are values that are off. Phone, address and keys have no value in the code.
  - **Waits for**: T001
  - **Done when**: every live value of the five lines is in a start value, every field of data-model.md "Settings" exists, and the shop's own address, numbers and keys are not in the code

- [x] **P02-T005** [P] (A) Rules of dish choices
  - **Files**: `packages/shared/src/choices/visible-groups.ts`, `choices/check-choices.ts`, `choices/check-choices.test.ts`
  - **Lines**: FR-024
  - **Rules**: M9
  - **Builds**: the rules of `OptionValidator`, for browser and server: which groups show after an answer, also in a chain; one answer in a single group; required, minimum (only counted when something is chosen or the group is required), maximum with 0 as none; answers of hidden groups are dropped; an answer that is off or gone is named; allergens to avoid. It returns name, price and id of each answer, or a `ShopProblem` per group. Price: own price of the dish, else of the group.
  - **Waits for**: T002
  - **Done when**: every branch of today's `OptionValidator` has a test

- [x] **P02-T006** [P] (B) Tables for dishes, choices and packages
  - **Files**: `medusa/modules/dish/`, `medusa/modules/choices/`, `medusa/modules/packages/`, each with `models/`, `migrations/`, `service.ts`, `index.ts`
  - **Lines**: FR-013, FR-053
  - **Rules**: M10, M19
  - **Builds**: `dish_details`, `dish_term`, `price_change`, `catalogue_version`; `choice_group`, `choice`, `dish_choice_group`, `dish_choice`; `package_details`, `package_item`, with exactly the fields of data-model.md, also `packaged`, the own low limit, at most one per order, the note for the mails, `off_until`, `off_by`, `publish_at`, `sales_rank`, `deposit_cents`, and the search title and description of a dish and a package. Models with Medusa's data language, services from `MedusaService`. `price_change` has no function to change or delete.
  - **Waits for**: T001, P01-T005
  - **Done when**: every field of data-model.md is there, with an index for each way it is looked up

- [x] **P02-T007** [P] (B) Tables for pickup, coupons and points
  - **Files**: `medusa/modules/pickup/models/`, `pickup/migrations/`, `pickup/index.ts`, `medusa/modules/pickup/service.ts`, `medusa/modules/coupons/models/`, `coupons/migrations/`, `coupons/index.ts`, `medusa/modules/coupons/service.ts`, `medusa/modules/points/models/`, `points/migrations/`, `points/index.ts`, `medusa/modules/points/service.ts`
  - **Lines**: FR-012
  - **Rules**: M14, M15
  - **Builds**: `pickup_booking`, `pickup_day`, `coupon_rule`, `coupon_use`, `points_entry`. Unique rules on active rows only: a booking per cart and per order; a coupon use per cart and promotion, and per order and promotion. `points_entry` has a unique key, and its link to the order may become empty after 7 years. `coupon_rule` has every condition, with `allowed_emails` encrypted by `cipher.ts` of P03. An empty `hold_until` means for good. The three services start with Medusa's generated functions, so Medusa starts after the first merge; T032 to T034 add the rest.
  - **Waits for**: T001, P01-T005
  - **Done when**: the database itself refuses a second active booking for one cart

- [x] **P02-T008** [P] (B) Tables for orders, payments and the ledger
  - **Files**: `medusa/modules/orders/`, `medusa/modules/payments/models/`, `payments/migrations/`, `payments/service.ts`, `payments/index.ts`, `medusa/modules/ledger/models/`, `ledger/migrations/`, `ledger/index.ts`, `medusa/modules/ledger/service.ts`
  - **Lines**: FR-024, FR-027, FR-050, FR-053
  - **Rules**: M1, M8
  - **Builds**: with exactly the fields of data-model.md: `order_record`, with `email_key` and `phone_key` for finding earlier orders of a person, `OrderMeasuring`, "wants an account", "withdrawal asked at" and "handed over together with others", `order_state_change`, `order_note`, `order_line_amount` with what was refunded of each amount; `mollie_payment`, `mollie_message`, `cash_payment`, `refund_record` with its purpose, `chargeback`; `amount_row` with the booked day and the tax day, `vat_rate`. `mollie_payment` has the method (`PayMethod`), the state `pending` and the outcome. Unique: Mollie's number of a payment, the stored key of a refund, Mollie's refund number with the purpose, one `cash_payment` per order that was not taken back, one `amount_row` per source, kind, rate and part. `net = gross - package - coupon - points = base + vat` is a check in the table. A trigger refuses to change `amount_row` and `order_state_change`, and to delete them before the 7 years of their order are over. `vat_rate` starts with 900 and 2100.
  - **Waits for**: T001, P01-T005
  - **Done when**: a wrong sum or a second equal row is refused by the database

- [x] **P02-T009** [P] (B) Tables for documents, printing, people, reviews and requests
  - **Files**: `medusa/modules/documents/`, `medusa/modules/printing/`, `medusa/modules/people/`, `medusa/modules/reviews/`, `medusa/modules/requests/`, each with `models/`, `migrations/`, `service.ts`, `index.ts`
  - **Lines**: FR-050
  - **Rules**: M8
  - **Builds**: `document`; `print_station`, `print_job`, `print_job_event`; `customer_profile`, `saved_dish`, `one_time_link`, `message_refusal`, `blocked_address`, `newsletter_signup`, `stock_alert`, `privacy_request`; `review`, `review_request`; `form_request`, `form_request_event`. With exactly the fields of data-model.md, such as `sessions_valid_after` and the time of the consent for allergens on `customer_profile` (an empty time means that the consent is still to be asked), all nine kinds of `one_time_link`, and state per source, attempts and file on `privacy_request`. Tables and Medusa's generated functions only.
  - **Waits for**: T001, P01-T005
  - **Done when**: the parts that own these subjects can add their functions without a new table

- [x] **P02-T010** [P] (B) Tables for staff, Telegram and the system
  - **Files**: `medusa/modules/staff/models/`, `staff/migrations/Migration<timestamp>.ts`, `staff/service.ts`, `staff/index.ts`, `medusa/modules/telegram/`, `medusa/modules/system/models/`, `system/migrations/Migration<timestamp>.ts`, `system/service.ts`, `system/index.ts`
  - **Lines**: FR-050
  - **Rules**: M11, M12
  - **Builds**: `staff_member`, `staff_account`, `action_log`, `confirmation`; `telegram_chat`, `telegram_card`, `telegram_session`, `telegram_update`; `setting`, `setting_version`, `message`, `job_run` with "complete", `report_file` with its content encrypted and its end, `outside_copy`, `search_word`. `staff_member` has an email address, `sessions_valid_after` and "removed at", and its user may be empty. `message` has values, state, lease, place, result and number at the service. Unique: the key of `message`, job with turn, bot with chat, chat with order, bot with Telegram's number of a message, a Telegram user, service with subject of `outside_copy`. P03 adds the lock on `action_log` in its own migration.
  - **Waits for**: T001, P01-T005
  - **Done when**: P03, P04 and P19 find every field that data-model.md names

- [x] **P02-T011** (B) Links and the list of modules
  - **Files**: `medusa/links/`, one file per link, `medusa/modules/index.ts`
  - **Lines**: FR-024
  - **Rules**: M1
  - **Builds**: Medusa links from own tables to product, variant, promotion, customer, order, payment (also from `cash_payment`), refund, reservation and user. `modules/index.ts` exports the list with options that `medusa-config.ts` reads: the 17 modules, and `generateCustomDisplayId` of the order module, so a moved order keeps its number. T012 adds the two providers. The lead puts the one line in `medusa-config.ts`.
  - **Waits for**: T006, T007, T008, T009, T010
  - **Done when**: `query.graph` can go from an order to its record, amounts, payments and booking

- [x] **P02-T012** (B) First set-up of a shop
  - **Files**: `medusa/migration-scripts/shop-base.ts`, `medusa/migration-scripts/shop-base.test.ts`, `medusa/modules/index.ts`
  - **Lines**: Paying, VAT, Deposit
  - **Rules**: M14, M15, M17
  - **Builds**: the payment provider for Mollie and the tax provider in the list of modules. Then what every shop needs, also the live one, once and without a second copy: store in euro with prices with VAT; region NL with country NL, taxes on, and the providers `pp_system_default` and Mollie; tax region NL with our provider, a low and a high rate without a default; sales channel; stock location with the shop's address; pickup as fulfilment with one way for €0.00 and one shipping profile; publishable key; hidden products "Keuzes" and "Statiegeld", the second with one variant without VAT rule for `separate`. Medusa's own workflows make all of it.
  - **Waits for**: T011, T025, T035
  - **Done when**: an empty database can take an order after this script and one dish

- [x] **P02-T013** [P] (B) Locks, errors, person keys
  - **Files**: `medusa/lib/locks.ts`, `medusa/lib/problem.ts`, `medusa/lib/person-key.ts`, `medusa/lib/locks.test.ts`, `medusa/lib/problem.test.ts`, `medusa/lib/person-key.test.ts`
  - **Lines**: FR-025
  - **Rules**: M5, M15
  - **Builds**: `withOrderLock`, `withCartLock`, `underSmallLock`, and `readProblem(error)`: plan "Locks" and "Errors between workflows". `personKeys({ email, phone })` gives the keyed hashes for `email_key` and `phone_key` as data-model.md says: HMAC-SHA256 with the key of the old shop, over the email address without outer spaces and in small letters, and over the phone number as `+31...`. The key is a secret of the environment and never in the code, so old refusals keep working. The function is not in `packages/shared`, because the browser loads that package. Lock names as in workflows.md.
  - **Waits for**: T003
  - **Done when**: a problem from a workflow inside a workflow is still the same problem, and a second click waits instead of failing

- [x] **P02-T063** [P] (A) Cooling-off period per kind of dish
  - **Files**: `packages/shared/src/cooling-off.ts`, `packages/shared/src/cooling-off.test.ts`
  - **Lines**: base for FR-022 (P13)
  - **Rules**: none; the rule is "Cooling-off period" in store-api.md
  - **Builds**: `coolingOff(lines)`, which answers `{ answer, dishes }` with `CoolingOff`: `none`, `part` with the names of the dishes, or `all`. A dish is sealed or packaged when `dish_details.packaged` is "yes", or when it is empty and the kind of its category is `drinks`. Every other dish is fresh. `CartView` (P12) and `OrderView` (P13) hold the answer; P13 writes the text; P10 has the field at the dish.
  - **Waits for**: T002
  - **Done when**: the test has each of the three values of `packaged` for a drink and for a dish, and a mixed cart names only its sealed dishes

## Group 2: Amounts

- [x] **P02-T014** (A) Cents, dividing and VAT
  - **Files**: `packages/money/package.json`, `packages/money/src/cents.ts`, `divide.ts`, `vat.ts`, `cents.test.ts`, `divide.test.ts`, `vat.test.ts`
  - **Lines**: FR-008, VAT
  - **Rules**: M9
  - **Builds**: euros to cents and back for Medusa and Mollie ("12.45"), with a refusal of more than two decimals and a separate function that rounds Medusa's unrounded totals. `divideAmount`. VAT inside a price with half-down rounding on whole fractions, no floating point.
  - **Waits for**: T002
  - **Done when**: `divideAmount` always gives back exactly the amount, also with weights of zero

- [x] **P02-T015** (A) Discounts and packages
  - **Files**: `packages/money/src/discounts.ts`, `packages.ts`, `discounts.test.ts`, `packages.test.ts`
  - **Lines**: FR-008, FR-012, FR-013
  - **Rules**: M9, M10
  - **Builds**: rules A2 to A7 of the plan, each function named after its rule's subject: per product, percentage, fixed amount, saving of a package, dividing it, moving what does not fit. A2 to A4 also with a maximum number of items and with only the lines that `checkCoupon` names.
  - **Waits for**: T014
  - **Done when**: each rule can be read next to the PHP function that the plan names, and the tests have K1, K3 to K5, K7, K8 and K11 of carts.md

- [x] **P02-T016** (A) Points and `calculateAmounts`
  - **Files**: `packages/money/src/points.ts`, `calculate-amounts.ts`, `index.ts`, `points.test.ts`, `calculate-amounts.test.ts`
  - **Lines**: FR-008, FR-009, FR-012, Deposit
  - **Rules**: M9, M10, M15
  - **Builds**: rules A1 and A8 to A12: gross, package, coupon, points, net, base and VAT per line and per rate, deposit in its three modes, points earned and spent, and the amount for the minimum of a coupon. The answer is `Amounts`.
  - **Waits for**: T015
  - **Done when**: lines, rates and total agree for every input that the tests make at random

- [x] **P02-T017** (A) Amounts of refunds and changes
  - **Files**: `packages/money/src/refund-amounts.ts`, `change-amounts.ts`, `move-amounts.ts`, `refund-amounts.test.ts`, `change-amounts.test.ts`, `move-amounts.test.ts`
  - **Lines**: FR-009, FR-049
  - **Rules**: M7, M8, M13
  - **Builds**: rules R1 to R4 of the plan. `refundAmounts`: lines, a free amount, everything; rows per rate and per part; points earned and spent that follow; division over payments, newest first. What we owe because the order became cheaper goes first, with the purpose `difference` and without rows; only refunds with the purpose `order` count as refunded before. `changeAmounts` gives the difference between two `Amounts` as rows. `openRows` gives the rows for `reversed`, newest first, as data-model.md says. `moveAmounts` gives lines and rows with a new percentage within the same gross amount.
  - **Waits for**: T016
  - **Done when**: any row of refunds that ends with "everything" adds up to the order, per rate and part; a cheaper order that is then refunded in full ends at zero (path 14); a change after a refund takes only what was left (paths 46 and 47); an unpaid difference is taken back exactly (path 13)

- [x] **P02-T018** [P] (B) Example carts 1 to 67
  - **Files**: `tests/carts/schema.ts`, `tests/carts/dishes.ts`, `tests/carts/lines.ts`, `tests/carts/coupons.ts`, `tests/carts/welcome.ts`, `tests/carts/points.ts`
  - **Lines**: SC-002
  - **Rules**: M9, M10, M15
  - **Builds**: carts 1 to 67 of carts.md, with the amounts of cart-amounts.md, and `steps` written by following today's code. A step that ends at another amount goes to the lead.
  - **Waits for**: T002
  - **Done when**: another person can follow every expected cent, and builder A has not opened cart-amounts.md before T017 is written

- [x] **P02-T019** [P] (B) Example carts 68 to 112
  - **Files**: `tests/carts/packages.ts`, `tests/carts/deposit.ts`, `tests/carts/limits.ts`, `tests/carts/refunds.ts`
  - **Lines**: SC-002, FR-009, FR-013, Order limits
  - **Rules**: M10, M13
  - **Builds**: carts 68 to 112 in the same way, with `difference` and both amounts at 84 and 85, and `onlyNew` where carts.md says so.
  - **Waits for**: T002
  - **Done when**: all 112 numbers of carts.md exist once

- [x] **P02-T020** (B) Comparing the carts
  - **Files**: `tests/carts/index.ts`, `tests/carts/carts.test.ts`, `tests/carts/current-shop.php`, `tests/carts/compare.ts`
  - **Lines**: SC-002
  - **Rules**: M10
  - **Builds**: the test that gives each cart to `calculateAmounts`; a script for the current shop on the lead's computer that fills a cart with invented dishes, reads line, discount, VAT and total, and cleans up after itself; the comparison of the three with one list of differences. The script refuses to start outside a local shop.
  - **Waits for**: T018, T019
  - **Done when**: the list of differences can go to the owner as it is

- [x] **P02-T021** (R) Second reading of the amounts
  - **Files**: none; findings go to A and B
  - **Lines**: SC-002, FR-008
  - **Rules**: M9, M10
  - **Builds**: reads `packages/money` line by line next to WooCommerce 11.4.1 and today's code; works out 30 carts alone, with every kind of discount, before opening cart-amounts.md; reads all tables next to data-model.md.
  - **Waits for**: T011, T017, T020
  - **Done when**: every finding is fixed and read again

## Group 3: Cart, places, stock and Mollie

- [x] **P02-T022** (A) Our amounts in Medusa's cart
  - **Files**: `medusa/workflows/cart/read-cart.ts`, `medusa/workflows/cart/apply-amounts.ts`, `medusa/workflows/hooks/refresh-cart.ts`, `medusa/workflows/cart/apply-amounts.test.ts`
  - **Lines**: FR-008, FR-012
  - **Rules**: M9, M10
  - **Builds**: `applyAmounts` in the hook `afterPromotionsApplied`: reads the cart again; today's price of dish and choices, own price per dish, offer; package rows; coupons that Medusa left on the cart, in `discountOrder`; points wanted; runs `calculateAmounts`; writes changed line prices; replaces all line adjustments with ours: `is_tax_inclusive: true`, whole cents, `code` and `promotion_id` only for a coupon, a description for points and package. Keeps the deposit line equal to the dishes. Its undo puts prices and adjustments back. `readCart` gives Medusa's cart with our rows, for the calculation. The `CartView` for the site is `readCartView` of P12.
  - **Waits for**: T011, T013, T016
  - **Done when**: Medusa's total of the cart, rounded to cents, is always ours

- [x] **P02-T023** (A) When a coupon counts
  - **Files**: `medusa/workflows/hooks/promotion-context.ts`, `medusa/workflows/cart/check-coupon.ts`, `medusa/modules/orders/paid-before.ts`, `medusa/workflows/cart/check-coupon.test.ts`
  - **Lines**: FR-012
  - **Rules**: M9, M15
  - **Builds**: `setPromotionContext` gives `shop_coupons`: the ids of the promotions of this cart for which `checkCoupon` finds no problem. The one rule on every promotion is `shop_coupons` `in` its own id; the name is a constant for P21. `validate` compares the codes of the start with the codes on the cart: a new code needs the marker of `add-coupon`, `restore-line` or the remembered offer in `additional_data`. So a new cart and every refresh pass, and Medusa's own coupon address does not. `checkCoupon` answers with the right problem: unknown, not yet or no longer valid, minimum, maximum, used up, used by this person, stands alone, `coupon_not_on_offer`, `coupon_not_for_these`, `coupon_not_for_all`, `coupon_email`. It also gives the lines on which the coupon counts and the maximum number of items, for `calculateAmounts`. Amounts are dishes with VAT at today's prices, before discounts, without deposit. Per kind of coupon as in M15: a percentage or an amount per product skips a dish that does not count, a fixed amount is refused. Addresses: those of the account and of the checkout, small letters, `*` for any text, and an `email_key` for an erased person; without an address the coupon waits with `coupon_email` and `missing`. The welcome offer is also refused for anyone with an earlier paid order. `paidBefore(person)` finds those by account, `email_key` or `phone_key` in `order_record`, without the order at hand; T038 and T043 use it too.
  - **Waits for**: T013, T016, T033
  - **Done when**: scenario 47 holds, each refusal has its own code and a test, K1 to K11 of carts.md stand in the tests, a coupon leaves the cart by itself when a change breaks its condition, and a start from Medusa's own address with a new code is refused

- [x] **P02-T024** (A) Guards on Medusa's cart workflows
  - **Files**: `medusa/workflows/hooks/cart-lines.ts`, `medusa/workflows/hooks/cart-lines.test.ts`
  - **Lines**: FR-008
  - **Rules**: M9, M17
  - **Builds**: the four `validate` hooks: `addToCartWorkflow`, `updateLineItemInCartWorkflow`, `updateCartWorkflow`, `createCartWorkflow`. A line needs our marker for checked choices in `additional_data`. Another region or currency is refused. `promo_codes` is refused at making a cart; at changing one Medusa has already taken them out, so the hook of T023 refuses them.
  - **Waits for**: T013
  - **Done when**: no way through Medusa puts a line or code in a cart without our checks

- [x] **P02-T025** (A) VAT by date
  - **Files**: `medusa/modules/vat/index.ts`, `modules/vat/service.ts`, `modules/vat/service.test.ts`, `medusa/modules/ledger/service.ts`, `medusa/workflows/hooks/tax-day.ts`, `medusa/workflows/vat/set-vat-rate.ts`, `medusa/workflows/vat/set-vat-rate.test.ts`
  - **Lines**: FR-053, VAT
  - **Rules**: M8, M9
  - **Builds**: the hook `setTaxLineContext` in `upsertTaxLinesWorkflow`, `updateTaxLinesWorkflow` and `updateOrderTaxLinesWorkflow` finds the tax day by `ordering.vatDay` and passes the day and both percentages from `vat_rate`. The provider picks by the class of the rule (`low`, `high`), gives no VAT line to the hidden product "Statiegeld", whose id the hook passes too, and stops with an error for any other dish without a rule. For an existing order the day is that of the order, never today. `set-vat-rate`, owner only, action `tax.rate`, started by P19's address: a rate from a day after today; an entry with a day that has come is never changed. The ledger service gets the reading of rates and sums, without a way to change rows.
  - **Waits for**: T008, T013
  - **Done when**: an order keeps its rate when it is changed after a new rate came in

- [x] **P02-T026** [P] (A) Versions and price history
  - **Files**: `medusa/workflows/hooks/products.ts`, `medusa/workflows/hooks/prices.ts`, `medusa/workflows/catalogue/write-price-change.ts`, `medusa/workflows/catalogue/write-version.ts`, `medusa/workflows/catalogue/require-vat-rate.ts`, `medusa/jobs/check-prices.ts`, `medusa/workflows/catalogue/write-price-change.test.ts`
  - **Lines**: FR-008
  - **Rules**: M9
  - **Builds**: `createProductsWorkflow` `productsCreated` and `updateProductsWorkflow` `productsUpdated` write the version, and the prices too, because Medusa's change of a product writes prices without the variant hook. `updateProductVariantsWorkflow` `productVariantsUpdated` and `createProductVariantsWorkflow` `productVariantsCreated` write `price_change`, only when price or offer differs from the last row. `requireVatRate`, `writePriceChange` and `writeVersion` are the steps for P10. `requireVatRate` refuses publishing without a rule; P10's route calls it. `check-prices` compares every hour. Each sends `shop.dish.changed`.
  - **Waits for**: T006, T013
  - **Done when**: a price that changes in any way of the dashboard leaves one row

- [x] **P02-T027** (A) Making a cart, and its details
  - **Files**: `medusa/workflows/cart/make-cart.ts`, `medusa/workflows/cart/set-details.ts`, `medusa/workflows/cart/write-notes.ts`, `medusa/workflows/cart/set-details.test.ts`
  - **Lines**: FR-016, Paying
  - **Rules**: M5, M17
  - **Builds**: `make-cart`: region NL, the shop's address with country NL, the one pickup way with price 0, the customer when signed in. `set-details`: name, phone, email, note, chosen time, way and method of paying, consents, each part alone so a reload loses nothing; only ways that are on. The time is not held yet. When `ordering.vatDay` is `pickup_day` and the day changes, it starts the refresh with `force_refresh`, because Medusa keeps old VAT lines otherwise. Without an effect on the price only the cart is written.
  - **Waits for**: T012, T022
  - **Done when**: the cart passes every check that Medusa does at completing

- [x] **P02-T028** (A) Dishes in the cart
  - **Files**: `medusa/workflows/cart/add-dish.ts`, `change-line.ts`, `remove-line.ts`, `restore-line.ts`, `check-line.ts`, `check-limits.ts`, `check-line.test.ts`, `check-limits.test.ts`, all in `workflows/cart/`
  - **Lines**: FR-008, FR-016, Order limits
  - **Rules**: M5, M9, M19
  - **Builds**: `add-dish`, `change-line`, `remove-line`, `restore-line`. Each locks the cart, then (also while ordering is off, as store-api.md says): dish published and not off, choices (T005), allergens to avoid, stock of dish and choices with what is in the cart already (not for a dish that may go below zero), limits with dishes in packages, a dish of which only one may be in an order (`too_many_of_dish` with 1), preorder deadline and one preorder day. One line per dish with the same choices; the same choices again raise the amount. `change-line` with other choices keeps the place in the cart. A removed line can be put back with its choices and the coupons of that moment, and is checked again. All limits are checked together at `place-order` as well.
  - **Waits for**: T005, T022, T023, T024
  - **Done when**: every refusal has its code and changes nothing in the cart

- [x] **P02-T029** (A) Packages in the cart
  - **Files**: `medusa/workflows/cart/add-package.ts`, `change-package.ts`, `remove-package.ts`, `medusa/workflows/cart/package-lines.ts`, `package-lines.test.ts`
  - **Lines**: FR-013, Order limits
  - **Rules**: M9, M10
  - **Builds**: `add-package`, `change-package`, `remove-package`. Each copy has its own key on its lines (`metadata.package`), so savings count per copy. Copies with the same choices show as one row with an amount. All or nothing: a dish that is off refuses the whole with its name. Raising the amount repeats the choices; lowering takes the last copies away. A removed package can be put back as a whole.
  - **Waits for**: T028
  - **Done when**: no path leaves half a package behind

- [x] **P02-T030** (A) Coupon, points and welcome offer
  - **Files**: `medusa/workflows/cart/add-coupon.ts`, `remove-coupon.ts`, `set-points.ts`, `remember-welcome.ts`, `apply-remembered.ts`, `apply-remembered.test.ts`
  - **Lines**: FR-012
  - **Rules**: M9, M15
  - **Builds**: `add-coupon` and `remove-coupon` through `refreshCartItemsWorkflow` with the full list of `promo_codes` and the marker, never `updateCartPromotionsWorkflow`. `discountOrder` keeps the order of adding. `set-points`: signed in, points on, minimum, maximum, balance minus what is held; nothing is held yet. `remember-welcome`: keeps the offer in the notes; after each change of the cart it is added when it qualifies and no other coupon is there; when Medusa drops it below the minimum it stays remembered; it is forgotten after an order or when the customer removes it.
  - **Waits for**: T023, T028, T034
  - **Done when**: scenarios 5 and 6 can be followed in the code

- [x] **P02-T031** [P] (A) Joining carts at sign-in
  - **Files**: `medusa/workflows/cart/join-carts.ts`, `medusa/workflows/cart/join-carts.test.ts`
  - **Lines**: FR-012
  - **Rules**: M5, M9
  - **Builds**: `join-carts`: both carts locked, in the order of their ids. Lines, packages, notes, removed lines and remembered offer of the guest go to the account's cart; equal lines are added up. What passes a limit or is off is kept and named as a problem, not dropped. Coupons are checked again for the person. Medusa's `transferCartCustomerWorkflow` when the account has no cart.
  - **Waits for**: T029, T030
  - **Done when**: nothing of either cart is gone without being named

- [x] **P02-T032** [P] (B) Pickup times and places
  - **Files**: `medusa/modules/pickup/service.ts`, `modules/pickup/times.ts`, `modules/pickup/count.ts`, `modules/pickup/times.test.ts`, `modules/pickup/count.test.ts`
  - **Lines**: FR-016, SC-006
  - **Rules**: M14
  - **Builds**: today's `SlotEngine`: hours per weekday, days with other hours, closed days, time to prepare rounded up to the next time from opening, days ahead, only the preorder day when there is one. Counting: the most overlapping bookings at any moment inside the time, own booking left out. States free, full, not offered. Functions `take`, `free`, `move`, `giveOrder`, `extend`, and `keep`, which takes the end of the hold away when the order is received, all under the lock `pickup:<day>`, with "over the limit" and person. A hold that ended does not count, also before the job has freed it.
  - **Waits for**: T003, T007, T013
  - **Done when**: a place that was kept still counts a day later; the tests give the answers of today's code for overlap, a last time that does not fit, and both clock changes

- [x] **P02-T033** [P] (B) Coupon use per person
  - **Files**: `medusa/modules/coupons/service.ts`, `medusa/modules/coupons/service.test.ts`
  - **Lines**: FR-012
  - **Rules**: M15
  - **Builds**: `countUse(promotion, person)` over account, `email_key` and `phone_key` together, each order once; `take` with the cart as key and an end time, `giveOrder`, `use` (from `held` to `used`, without an end), `giveBack`, `takeAgain`, all under the lock `coupon:<promotion id>`; the total limit in the same place. Medusa's own limits stay empty.
  - **Waits for**: T007, T013
  - **Done when**: the same person with another spelling of the address or phone number counts as one

- [x] **P02-T034** [P] (B) Points with lots
  - **Files**: `medusa/modules/points/service.ts`, `modules/points/lots.ts`, `modules/points/lots.test.ts`, `modules/points/service.test.ts`
  - **Lines**: FR-012
  - **Rules**: M15, M16
  - **Builds**: today's `LoyaltyLotLedger` and `LoyaltyAccount`: balance is the sum of final entries, free to spend is that minus what is held; lots with expiry, oldest first; a debt is paid by later points; giving back goes to the lots it came from. Functions `hold`, `finish` (from `held` to `final`, without an end), `giveBack`, `earn`, `reverse`, `add` (by hand, with an optional order and expiry date), `expiringBy`, `nextExpiry`, all with a unique key under the lock `points:<customer id>`. Expiry `never`, `rolling`, `inactivity`. `hold` refuses when it is too little; only a late payment may go below zero.
  - **Waits for**: T007, T013
  - **Done when**: the same key twice gives one entry, and the balance always equals the history

- [x] **P02-T035** [P] (B) Mollie
  - **Files**: `medusa/modules/mollie/client.ts`, `modules/mollie/provider.ts`, `modules/mollie/index.ts`, `modules/mollie/schemas.ts`, `modules/mollie/client.test.ts`, `modules/mollie/provider.test.ts`
  - **Lines**: Mollie, Paying, FR-068
  - **Rules**: M2, M4, M6, M7
  - **Builds**: plan "Mollie". The provider as in the table of workflows.md: `initiatePayment` and `updatePayment` without a call; `authorizePayment` gives `pending_authorization` or `captured`; `capturePayment` without a call; `refundPayment` refuses a key without `mino-`, looks for a refund with the same key first, and answers `queued`, `refused` or `no answer` apart; `getWebhookActionAndData` always "not supported". Mollie gets order number, amount, return and message address, method when chosen, and in `metadata` our ids only: no name, address or phone number. Answers pass a schema.
  - **Waits for**: T008, T013, T014
  - **Done when**: no path sends money for a key of Medusa itself, and "no answer" can never be read as "failed"

- [x] **P02-T036** [P] (B) Stock of dishes and choices
  - **Files**: `medusa/workflows/stock/choice-stock.ts`, `medusa/workflows/stock/dish-stock.ts`, `medusa/workflows/stock/choice-stock.test.ts`
  - **Lines**: SC-006
  - **Rules**: M19
  - **Builds**: `hold-choice-stock`, `use-choice-stock`, `free-choice-stock`: reservations with `external_id` from order line and choice, never `line_item_id`, under Medusa's locks per stock item. For dishes: free the reservations of an order, make them again per line, and add a missing one before "ready", with `allow_backorder` for a late payment, for that case, and for a dish whose owner allows ordering below zero. Giving back at a refund per line and amount. For a step back from ready to preparing the stock of choices goes up and is held again. Alerts `stock_low` at the dish's own limit, else at `ordering.lowStockAt`, `stock_out` at zero, and `stock_below` when an order took more than there was. This part alone raises them.
  - **Waits for**: T011, T013
  - **Done when**: every step can run twice with the same result, and its undo gives back exactly what it took

- [x] **P02-T037** (B) Taking place, coupon and points at the checkout
  - **Files**: `medusa/workflows/hooks/complete-cart.ts`, `medusa/workflows/payments/take-again.ts`, `medusa/workflows/hooks/complete-cart.test.ts`, `medusa/workflows/payments/take-again.test.ts`
  - **Lines**: FR-016, SC-006
  - **Rules**: M14, M15, M18, M19
  - **Builds**: `completeCartWorkflow` `validate`: nothing when the cart has an order; otherwise the place, each coupon and the points, in the order of the locks, with the cart as key and an own end time of 5 minutes. Undo frees all three. The hold until the end of the payment is set when the order exists. Refusals: `time_full`, `time_not_offered`, `coupon_used`, `points_too_few`. `take-again`, the step for an order that lost them: place, stock of dishes and choices, coupon use and points, only what is not held any more, with a new hold, for good, or over the limit with an answer that says so. T039, T041 and T043 use it.
  - **Waits for**: T022, T032, T033, T034, T036
  - **Done when**: a failure in any later step of Medusa leaves nothing taken, and `take-again` twice takes everything once

## Group 4: Orders and money

- [x] **P02-T038** (B) State, record and amount rows of an order
  - **Files**: `medusa/workflows/place/change-state.ts`, `place/save-order-record.ts`, `place/save-line-amounts.ts`, `place/write-amount-rows.ts`, `place/order-received.ts`, `place/read-order-money.ts`, `medusa/modules/orders/history.ts`, `medusa/workflows/place/write-amount-rows.test.ts`, `place/change-state.test.ts`
  - **Lines**: FR-024, FR-050
  - **Rules**: M8, M12, M16
  - **Builds**: steps that others use. `change-state` asks `ORDER_STEPS`, writes `order_state_change` with person, channel, time and reason, and answers `already_done` with who did it. `order_record` with an access key of 32 random bytes; `order_line_amount` with names, choices, rate and cents of that moment. `write-amount-rows` for all seven kinds: `sale`, `change`, `refund`, `refund_failed`, `chargeback`, `chargeback_reversed`, `reversed`, each with its booked day and the tax day by the table "Tax day" in data-model.md. `order-received`: state; `keep`, `use` and `finish`, so no hold is left on place, coupon and points; sale rows, pending points, the message `order_confirmed` (`order_received_short` when that one is off, `order_confirmed_sms` without a usable address), the alert `order_new` and the event `shop.order.received`, once per order. An order that waits for payment sends `shop.order.waiting`. When the welcome offer is on an order of someone who already paid another, this step alone writes the note for staff in `order_note` and raises `welcome_twice`; P17 only shows it on the card, and nothing is cancelled. `readOrderMoney`: paid, back, on the way, left to refund and open, exactly as in data-model.md, from our own tables; a payment that was sent back by itself and its refund count nowhere. Existing rows are accepted.
  - **Waits for**: T008, T011, T013, T017, T023, T034, T055
  - **Done when**: each step can run again after a crash without a second row, mail or event; the place of an order that was paid after 3 minutes is still taken after an hour; ledger = paid - back + open in a test for every path of the plan

- [x] **P02-T039** (B) Placing an order
  - **Files**: `medusa/workflows/place/place-order.ts`, `place/check-before-order.ts`, `place/payment-session.ts`, `place/finish-order.ts`, `medusa/jobs/repair-orders.ts`, `medusa/workflows/place/place-order.test.ts`
  - **Lines**: FR-008, FR-024, FR-025, Paying, Order limits
  - **Rules**: M4, M5, M9, M12, M14, M17
  - **Builds**: `place-order`, steps 1 to 8 of workflows.md, with its whole input: cart, expected total, chosen time, way of paying, agreed changes, key of the page, the owner's pass, `PayMethod`, Mollie's card token, `OrderOrigin`, `OrderMeasuring`. The card token is passed on to `start-payment` and never stored, logged or sent to Sentry. Origin and measuring go on `order_record`. Before the order: ordering on (a stop counts for the site, not for the owner's own entry, and not with a pass for which `orderPassWorks` says yes; `useOrderPass` once the order exists), details, attempts limit, limits, preorder, fresh prices, choices and VAT, always through a refresh with `force_refresh`, coupons for this person; another total gives `total_changed` with the changes. A Mollie session for online, `pp_system_default` for cash **and for nothing to pay**, because Medusa's unrounded total can be a tiny rest above zero. Note and consents go to `order_note` and `order_record`, and the order's metadata is emptied. Choice stock, order id on booking, coupon use and points, hold until. An order that exists already is returned, with its open attempt. `repair-orders`, every minute: orders older than 3 minutes without a record, under the cart's lock, with `take-again` for what was freed or given away meanwhile, over the limit with the alert `late_payment`.
  - **Waits for**: T027, T028, T036, T037, T038
  - **Done when**: scenarios 10, 27, 43 and 45 and paths 1, 36, 37 and 38 can be followed in the code

- [x] **P02-T040** (B) Starting a payment
  - **Files**: `medusa/workflows/payments/start-payment.ts`, `payments/close-attempt.ts`, `payments/cash-payment.ts`, `payments/start-payment.test.ts`, `payments/cash-payment.test.ts`
  - **Lines**: FR-025, Mollie
  - **Rules**: M1, M3, M4
  - **Builds**: `start-payment`: under the order's lock; an open attempt with the right amount is returned; otherwise a row `creating` with its key, the call, number and pay address, then the module's `updatePaymentSession` with old and new data, amount, currency and state together. The ready step of Medusa does not pass the state, so this is an own step. The attempt keeps the method; a card payment gets the card token. No answer: the row stays, the job repeats the call with the same key. A card payment is not repeated, because its token works once: the job looks for our key in Mollie's list, and when it is not there the attempt is `failed`. `close-attempt`: asks Mollie if it can be closed, closes it, marks `canceled`, or `replaced` when it cannot. Also used for the difference after a change: that one has a session on the collection that Medusa made at the change. For an order that is to be paid in the shop: our own row and the payment at Mollie only, no session, no hold, no change of state. `cash-payment.ts`: `close-cash-payment` as in the plan, "After an order change", and `collectCash`, which records the open amount with `capturePaymentWorkflow` or `markPaymentCollectionAsPaid`, and in `cash_payment`.
  - **Waits for**: T035, T039
  - **Done when**: there is no moment at which a payment exists at Mollie and not in our table, and after `close-cash-payment` the old amount can never be recorded

- [x] **P02-T041** (B) Booking a payment
  - **Files**: `medusa/workflows/payments/settle-payment.ts`, `payments/decide-payment.ts`, `payments/return-payment.ts`, `payments/decide-payment.test.ts`, `payments/settle-payment.test.ts`
  - **Lines**: FR-025, FR-026, FR-068
  - **Rules**: M1, M3, M5, M12, M18
  - **Builds**: `decidePayment`, the table "What a payment means" of the plan. `settle-payment`: reads Mollie, decides, and books with `processPaymentWorkflow` as a step after the paying attempt is on the session; an order that was to be paid in the shop first loses its cash payment (`close-cash-payment`) and gets a Mollie session, in received, preparing, ready and not picked up; in the last case a new `sale` follows. When Medusa cannot take the payment, because cash was recorded there before a step was put back, it is booked in our own tables only. An expired order goes through `take-again`, over the limit when needed, with the alert `late_payment`. A cash order that was paid online gives `paid_online_after_all`. `pending` at Mollie queues `order_on_hold`, `failed` queues `payment_failed` and raises `order_failed`. The locked run only decides and saves the outcome; `return-payment` starts when the lock is free, also when `hand-over` or a job started it. It pays back through `sendRefund` with the key `mino-return:` and source `system`, without rows in the ledger; it sends the message `payment_returned` to the customer, and the alert `payment_sent_back`. A shown payment gives the alert `payment_check` once. A payment that comes in while the state is "cancel requested" is booked with its `sale` when there is none, without confirmation, kitchen receipt or points; T045 starts the cancel again.
  - **Waits for**: T040, T064
  - **Done when**: every row of that table has a test, also for a message that comes twice, and paths 1 to 5, 10, 28, 29, 34 and 45 can be followed

- [x] **P02-T042** [P] (B) Mollie's message
  - **Files**: `medusa/api/wp-json/mollie/v1/webhook/route.ts`, `medusa/api/rules/money.ts`, `medusa/workflows/payments/handle-message.ts`, `medusa/subscribers/payments/mollie-message.ts`, `medusa/workflows/payments/handle-message.test.ts`
  - **Lines**: FR-068, Mollie
  - **Rules**: M1, M2, M11
  - **Builds**: `POST /wp-json/mollie/v1/webhook`: takes only a payment number of the right form, saves `mollie_message`, answers 200, also for an unknown number, and 503 only when saving failed, so Mollie sends it again. After saving it sends `shop.mollie.message`; the subscriber starts `handle-message` in the worker, and `sync-payments` takes what was left open. A number that is not in our table is looked up once at Mollie; without our ids in it nothing happens. The rules file, made empty by P03, names this address and its proof. It works for payments of the old shop too, because their rows are moved in.
  - **Waits for**: T041, P03-T005
  - **Done when**: the answer for a known, unknown and made-up number is the same

- [x] **P02-T043** [P] (B) Paying again, and another way of paying
  - **Files**: `medusa/workflows/payments/retry-payment.ts`, `payments/change-way-of-paying.ts`, `payments/retry-payment.test.ts`, `payments/change-way-of-paying.test.ts`
  - **Lines**: FR-025, FR-026, Paying
  - **Rules**: M4, M18
  - **Builds**: `retry-payment`: only while unpaid; an expired order first goes through `take-again` with a new hold, or is refused with the reason; a time that is too close is refused; the welcome offer is refused when the person has paid another order meanwhile. Then `close-attempt` and `start-payment`. `change-way-of-paying` to the shop: `take-again` first when the order had expired, then the attempt is closed, the waiting session set to cancelled, cash approved at once and the order received. To online, for a cash order in received, preparing or ready: only `start-payment`. State, sale and cash payment stay, there is no hold, and a customer who stops halfway changes nothing.
  - **Waits for**: T041
  - **Done when**: paths 5 and 7 to 10 can be followed; no path brings a received order back to "waiting for payment" or "payment expired"

- [x] **P02-T044** [P] (B) End of the hold
  - **Files**: `medusa/workflows/payments/expire-hold.ts`, `payments/end-unpaid.ts`, `medusa/jobs/expire-holds.ts`, `medusa/jobs/end-unpaid.ts`, `medusa/workflows/payments/expire-hold.test.ts`
  - **Lines**: Unpaid orders get "payment expired" when the hold ends, with the mail "Geannuleerd, niet betaald", and are cancelled after their pickup time
  - **Rules**: M18, M19
  - **Builds**: `expire-hold`, every minute: asks Mollie first and books when paid; closes the attempt; no answer means wait, with the alert `payment_check` after 15 minutes; frees place, dish and choice stock, coupon use and points; state "payment expired"; one mail "Geannuleerd, niet betaald" (`order_unpaid`) with the link, by SMS `order_cancelled_sms` without a usable address, and the alerts `order_failed` and `order_cancelled`. Bookings, uses and points of a checkout that never became an order are freed too, but only when Medusa's link `order_cart` has no order for that cart; otherwise `repair-orders` has them. An order with an open attempt that is to be paid in the shop never expires. `end-unpaid`, every 15 minutes: cancels after the pickup time through `cancel-order`, without a second mail. An open difference on a paid order never expires it. A portion of a dish or choice that a checkout without an order still holds is freed by the same job, so all four have an end when a checkout stops halfway.
  - **Waits for**: T041, T049
  - **Done when**: a payment that comes in at the last second is booked, not lost, and paths 6, 9 and 37 can be followed

- [x] **P02-T045** (B) Comparing with Mollie
  - **Files**: `medusa/workflows/payments/sync-payments.ts`, `medusa/jobs/sync-payments.ts`, `medusa/workflows/payments/sync-payments.test.ts`
  - **Lines**: FR-026, FR-027, Mollie
  - **Rules**: M1, M2, M6, M7, M8
  - **Builds**: `sync-payments`, every 5 minutes, per order, each piece of work in its own locked run and never a workflow with a lock inside another: messages that were not handled; attempts that are open or `creating`; refunds that are not done; payments with the outcome `paid_back` without a refund, and orders that we owe money because they became cheaper, without a refund on the way or a refusal; and Mollie's lists of refunds and chargebacks, for what was made outside the shop, back to the start of the last complete turn minus 24 hours (180 days when there is none), whatever is known already on the way. Every chargeback without "reversed on" is read again once an hour. An outside refund gets a `refund_record` with source `mollie_screen` and the alert `outside_refund`; what we owe because of a cheaper order is `difference`, the rest `order`, in two records when it is both. A refund that fails later gets the opposite of the rows it wrote, the alert `refund_failed`, and can be tried again with a new record. A chargeback that is reversed gets its own row. Refunds that wait for Mollie's hour are sent after it, those without an answer after 15 minutes, with the same key. Then the first run of a cancel that is not finished starts for each order in "cancel requested", except when Mollie refused: that needs the owner. Stops after 4 minutes; `job_run` then says "not complete", and the next turn reads back to the same moment.
  - **Waits for**: T042, T046, T049
  - **Done when**: every lost message is found by the next turn, every row stands on the day it happened, and paths 15, 21 to 23, 25, 26 and 28 can be followed

- [x] **P02-T046** (A) Booking refunds and chargebacks
  - **Files**: `medusa/workflows/hooks/payment-refunded.ts`, `medusa/workflows/refunds/book-refund.ts`, `refunds/book-chargeback.ts`, `refunds/book-refund.test.ts`
  - **Lines**: FR-009, FR-027, FR-050
  - **Rules**: M7, M8
  - **Builds**: `paymentRefunded` goes through every refund in the payment, because the hook does not pass the key itself and a key that is tried again brings an older row back. It books each `refund_record` with one of those keys and without rows. `book-refund` for the purpose `order`: amount rows per rate, part and discount; points earned and spent in proportion; the event `shop.refund.changed`. For the purpose `difference`, and for a payment that was sent back by itself: no rows, only the event. It accepts a replay and rows that exist. `refund_failed` writes the opposite of the rows that exist. `book-chargeback`: rows on the day it happened, the alert `chargeback`, state unchanged, the amount can no longer be refunded.
  - **Waits for**: T038
  - **Done when**: an error halfway can be repeated with the same key without a second row, and paths 14 and 21 leave the right rows

- [x] **P02-T064** (A) The one way money goes back
  - **Files**: `medusa/workflows/refunds/send-refund.ts`, `refunds/send-refund.test.ts`
  - **Lines**: FR-025, FR-027, FR-050
  - **Rules**: M5, M6, M7, M8
  - **Builds**: `sendRefund`, the only function that sends money, in the three kinds of runs of workflows.md: save the records, send each in its own run, keep the answer. It is a plain function around workflows that are started with `throwOnError: false`, so an error is an answer and undoes nothing of the caller. Never started while a lock on the order is held, and never a step of another workflow: the caller starts it after its own run (workflows.md, "What follows on a lock"). Division over payments, newest first, and over the purposes. `refundPaymentWorkflow` as a step, or straight to Mollie with `book-refund` after it when Medusa does not know the payment or has less left on it than we do before this refund; then every record of that payment goes that way. The share per line is saved with the record, with its coupon codes. `readLines` gives no codes, because `order_line_amount` has none: take `coupons` of every line, and `refundedCoupons` from the saved shares, before `refundAmounts` is called. The codes stand on Medusa's line adjustments. Without them the next change of the order is refused. Answers: accepted, waiting for Mollie's hour, refused, no answer. When a refund is refused or fails later, the step that writes the failure uses `giveBackRefund` of `packages/money`: it takes the saved share off `order_line_amount` again and, when the order moved to another VAT percentage meanwhile, gives the `reversed` and `sale` rows that bring the share to the new percentage, with this refund as their source; without a move it gives no rows. A new try after a refusal or a late failure is a new record that names the old one. A payment that goes back by itself takes the same way with its own key.
  - **Waits for**: T035, T046
  - **Done when**: a refused refund leaves everything that was saved before it, no path sends money without a stored key, and paths 3, 15, 20, 21 and 23 can be followed

- [x] **P02-T047** (A) Refunding
  - **Files**: `medusa/workflows/refunds/preview-refund.ts`, `refunds/refund-order.ts`, `refunds/refund-order.test.ts`
  - **Lines**: FR-009, FR-025, FR-050
  - **Rules**: M5, M7, M8, M19
  - **Builds**: `refund-order`, owner only: preview of lines, a free amount or all, with VAT per rate, points and stock, and a key; doing it uses that key and refuses `changed_meanwhile`. Never more than what is left after refunds and chargebacks. It closes an unfinished order change, which would make Medusa's refund fail, and then calls `sendRefund`. The preview names what is still owed because of a cheaper order apart. All that is left before pickup starts `cancel-order`; a refund of a difference never does. After "ready" the person chooses if the dish goes back into stock.
  - **Waits for**: T064
  - **Done when**: scenarios 31 and 32 and paths 19 to 23 can be followed

- [x] **P02-T048** [P] (A) Money given back by hand
  - **Files**: `medusa/workflows/refunds/refund-by-hand.ts`, `refunds/refund-by-hand.test.ts`
  - **Lines**: FR-050
  - **Rules**: M6, M7
  - **Builds**: `refund-by-hand`, owner only: for a payment in the shop through `refundPaymentWorkflow` on `pp_system_default`, which sends no money, so Medusa's sums agree; for an online payment only in our tables. State "done" at once, with person, reason and day. For a cancel that was refused it starts `finish-cancel`.
  - **Waits for**: T049
  - **Done when**: a cancel afterwards sends nothing for that amount; paths 24 and 32

- [x] **P02-T049** (A) Cancelling
  - **Files**: `medusa/workflows/refunds/cancel-order.ts`, `refunds/finish-cancel.ts`, `refunds/cancel-order.test.ts`
  - **Lines**: FR-025, FR-026
  - **Rules**: M5, M6, M12, M19
  - **Builds**: the three runs of workflows.md, each with its own lock. Run 1, `cancel-order`: save "cancel requested" with person, reason and cause; close an unfinished order change; close the open payment; free place, choice stock, coupon use and spent points; stop waiting prints through the event; as its last step `cancelOrderFulfillmentWorkflow`, because that cannot be undone. Run 2: `sendRefund` for what is left. Run 3, `finish-cancel`: `reversed` rows for what is still open; state, message, `shop.order.ended`; as its last step Medusa's `cancelOrderWorkflow`, which frees the dish stock and whose own refund our provider refuses. The customer hears it once, at run 3. The cause `changed` (from `reopen-cart`) sends no message and no alert. An order that had been received: `order_cancelled` (`order_cancelled_short` when that one is off). An order that was never received: `order_unpaid` for its last attempt, and nothing when that attempt already gave it, so the final cancel of an expired order is silent (M18). Without a usable address `order_cancelled_sms` follows the same two cases. For staff it raises `order_cancelled`, once per order. A refused or unanswered refund: the order stays "cancel requested", with the alert `refund_failed`; the state by itself gives no alert. Only waiting for Mollie's hour: no alert, and `sync-payments` ends it. A customer may cancel only while unpaid; staff in every state that `ORDER_STEPS` allows.
  - **Waits for**: T036, T040, T047
  - **Done when**: it can start again from every run and step, a refused refund leaves run 1 as it was, scenarios 29, 30 and 33 and paths 27 to 32 can be followed, and the test has a received order that gives one mail, an unpaid order cancelled by the customer that gives one, and an expired order that `end-unpaid` cancels without a second one

- [x] **P02-T050** [P] (A) Preparing and ready
  - **Files**: `medusa/workflows/orders/start-preparing.ts`, `orders/make-ready.ts`, `orders/make-ready.test.ts`
  - **Lines**: FR-025
  - **Rules**: M5, M16, M19
  - **Builds**: `start-preparing`. `make-ready`: adds a missing reservation, `createOrderFulfillmentWorkflow` for all lines with the deposit, `use-choice-stock`, state, messages `order_ready` and `order_ready_sms`. A fulfilment that exists already is used and not made again. Both answer `already_done` with person and time.
  - **Waits for**: T036, T038
  - **Done when**: a dish that got a stock number after the order can become ready

- [x] **P02-T051** (A) Handing over, and not picked up
  - **Files**: `medusa/workflows/orders/hand-over.ts`, `orders/record-cash.ts`, `orders/not-picked-up.ts`, `orders/hand-over.test.ts`
  - **Lines**: FR-025, FR-026, Paying
  - **Rules**: M5, M6, M16, M19
  - **Builds**: `hand-over` for one or several: closes an open online payment first and books it when it was paid; money that must go back goes after the lock is free; `record-cash` through `collectCash` of T040, for exactly the amount that `readOrderMoney` calls open, with person and time, also for an open difference; `markOrderFulfillmentAsDeliveredWorkflow`, or `markFulfillmentAsDeliveredWorkflow` when Medusa's lines were delivered before a step was put back; points final; the message `order_finished`. Several: each order in its own lock, those that no longer qualify are named, and each one gets "handed over together with others" on `order_record`, also when only one is left. `not-picked-up`: only after the pickup time; frees the time, keeps the dish stock; points by FR-015; an open link is closed; `reversed` rows for what is still open, for every order. Picked up after all: a new sale row for exactly what was reversed, unless an online payment wrote it already, points taken again, a shortage shown.
  - **Waits for**: T041, T050
  - **Done when**: money check 8 and paths 11 to 13, 16, 17 and 33 to 35 can be followed in the code

- [x] **P02-T052** [P] (A) Delay, move, days, stop and start
  - **Files**: `medusa/workflows/orders/delay-order.ts`, `orders/move-order.ts`, `orders/close-day.ts`, `orders/reopen-day.ts`, `orders/switch-ordering.ts`, `orders/move-order.test.ts`, `orders/switch-ordering.test.ts`
  - **Lines**: FR-016
  - **Rules**: M5, M8, M14
  - **Builds**: `delay-order`: 15 minutes later when that lies in the hours, is not past and has a place; queues `order_delayed_sms`. `move-order`: any offered time; a full one after a second confirmation, saved as over the limit with person; a preorder keeps its day unless the owner confirms. When `ordering.vatDay` is `pickup_day` and the tax day changes, the percentage of the new day counts: first the booking moves, then `updateOrderTaxLinesWorkflow` for the whole order, `moveAmounts` for `order_line_amount`, `reversed` rows for the whole balance on the old day and `sale` rows on the new one, both with this move as their source. A receipt that exists is then replaced by P18 at `shop.order.changed`. `close-day` with reason and person, and the orders of that day; `reopen-day`. `stop-ordering` and `start-ordering` are the only way to change `ordering.enabled`: under a fresh read of the setting, with a `setting_version`, person, the reason when it is given, and `already_done` the second time. A stop counts for the site only; the owner may still enter an order, and a placed order can still be paid. P28 builds the address and the switch. `close-day`, `reopen-day`, `stop-ordering` and `start-ordering` send `shop.settings.changed`; delay and move send `shop.order.changed`.
  - **Waits for**: T025, T032, T038
  - **Done when**: a delay asked twice at once moves the order once, and after a stop `place-order` refuses the site with `ordering_off` and lets the owner's entry through; scenario 42 and path 40

- [x] **P02-T053** (A) Changing an order
  - **Files**: `medusa/workflows/orders/preview-change.ts`, `orders/change-order.ts`, `orders/settle-difference.ts`, `orders/change-order.test.ts`
  - **Lines**: FR-049, FR-050
  - **Rules**: M13, M19
  - **Builds**: `change-order`, owner only, in `waiting_for_payment`, `received` and `preparing`: preview with key; `close-attempt`, and `close-cash-payment` for a cash order; Medusa's order edit (`beginOrderEditOrderWorkflow`, `orderEditAddNewItemWorkflow`, `orderEditUpdateItemQuantityWorkflow`) with today's price for new dishes and the old price for existing ones; choice stock; our discounts on every line as `ITEM_ADJUSTMENTS_REPLACE`, written last; `confirmOrderEditRequestWorkflow`. Coupons and points stay, also below the minimum; an incomplete package loses its saving. A piece that was refunded cannot be removed, and a line never becomes less than what was refunded of it (R3). `changeAmounts` gets three things. The saved lines, each with `dishId`, `packageKey` (the key of its package copy, or null; both also for a line that an earlier change removed), what was refunded of it, `coupons` (the cents per code of the whole line, from Medusa's line adjustments; a coupon with a maximum number of items needs them), and `refundedCoupons`: the cents per coupon code, added up from the lines saved with each refund of the order, because `order_line_amount` has no codes; without them it refuses. The package savings of the order as it was. The whole new order as for a cart, with the refunded pieces still on their lines, the contents of each package copy, and the points and the value of a point of the order. A line of which something was refunded keeps its line and price; other choices become a new line, in the same package copy when it stood in one. Never `carry_over_promotions`. Then the three cases of the plan "After an order change". `change` rows and new line amounts. Then: unpaid online, a payment for the new amount, or received at zero; cash, nothing more: `record-cash` takes the new amount at pickup; paid, a link or paying at pickup for more, `sendRefund` with the purpose `difference` for less, after the workflow is finished. A refused refund leaves the change as it is. An amount to pay online queues `payment_link`; when the owner ticks that the customer gets the new details, `order_details` goes out. An error cancels the edit.
  - **Waits for**: T036, T040, T043, T047
  - **Done when**: money check 6 and scenarios 23 and 24 can be followed for more, less, zero and equal, with paths 11, 12, 14 to 18, 41, 46 and 47

- [x] **P02-T065** [P] (A) Putting a wrong step right
  - **Files**: `medusa/workflows/orders/correct-step.ts`, `orders/correct-step.test.ts`
  - **Lines**: FR-050
  - **Rules**: M5, M16, M19
  - **Builds**: `correct-step`, owner only, action `order.correct_step`, with a reason: one step back by `CORRECT_STEPS`, as the table in money-rules.md, "Order states". Ready to preparing: `cancelOrderFulfillmentWorkflow`, stock of choices held again. Picked up to ready: `updateFulfillmentWorkflow` with `delivered_at: null`, `cash_payment` taken back with person and reason, points pending. No rows in the ledger, no message; `shop.order.changed`. Refused with `not_possible_now` when money was already given back for a cash order. The messages, the review request and `purchase` of the first time are not sent again at the next step, because their keys are the same.
  - **Waits for**: T036, T051
  - **Done when**: scenario 37 and paths 42 and 43 can be followed, and after every step back every normal step is possible again

- [x] **P02-T054** [P] (A) Entering an order, and contact details
  - **Files**: `medusa/workflows/orders/enter-order.ts`, `orders/change-contact.ts`, `orders/enter-order.test.ts`
  - **Lines**: FR-049, FR-050
  - **Rules**: M5, M17
  - **Builds**: `enter-order`, owner only: a cart through `make-cart`, `add-dish`, `add-package`, `add-coupon`, `set-points`, `set-details`, then `place-order` with the owner as person and channel `dashboard`, also while online ordering is stopped; a full time after a confirmation; paid in the shop or by a link, which queues `payment_link`. `change-contact`: name, phone, email with `updateOrderWorkflow`, under the order's lock, with the old and new field names in the log, not the values.
  - **Waits for**: T031, T039, T040
  - **Done when**: an entered order cannot be told from one of the site, except by its channel and person

- [x] **P02-T055** (A) Points of an order
  - **Files**: `medusa/workflows/orders/order-points.ts`, `orders/order-points.test.ts`
  - **Lines**: FR-012
  - **Rules**: M6, M15, M16, M18
  - **Builds**: today's `OrderLedgerReconciler` as one function. It gets state, paid or not, refunded part and settings from the caller, so it waits for no order workflow. From those it gives what an order should have earned and spent, and writes the difference with a key per cause. Pending until pickup, value of a point as saved on the order, taken back after a cancel by the setting. Used at received, picked up, not picked up, refund, change, cancel, expiry, late payment and a step that is put back: then what was earned is pending again. Alerts `points_short` and `points_negative`, and `points_failed` or `points_skipped` when an entry could not be written or the lock was not free.
  - **Waits for**: T017, T034
  - **Done when**: every state of `OrderLifecycleClassifier` has a test with the same answer as today

## Group 5: Proof

- [x] **P02-T057** (B) Setting for the workflow tests
  - **Files**: `tests/money/setup.ts`, `tests/money/shop.ts`, `tests/money/mollie.ts`, `tests/money/together.ts`
  - **Lines**: SC-006
  - **Rules**: M2
  - **Builds**: for Vitest: an empty database, a started Medusa as server and as worker, dishes and people for tests, paying and refusing in Mollie's test mode, sending a message twice, late or not at all, stopping the worker halfway, and starting many requests at one moment. It refuses a live key.
  - **Waits for**: T042, P01-T013, P01-T017
  - **Done when**: a test of T058 or T059 needs no set-up of its own

- [x] **P02-T058** (A) Money checks 1 to 4
  - **Files**: `tests/money/1-order-and-pay.test.ts`, `tests/money/2-messages.test.ts`, `tests/money/3-cancel-and-refund.test.ts`, `tests/money/4-rounding.test.ts`
  - **Lines**: SC-002, FR-025, FR-026, FR-027
  - **Rules**: M1, M2, M3, M4, M6, M7, M8, M9, M10, M12
  - **Builds**: checks 1 to 4 of technical-direction.md, with scenarios 9 to 17, 29 to 33, 39 to 41, 44 and 46 of the spec, and after every step the sum ledger = paid - back + open. Check 4 puts the example carts through a real cart and order.
  - **Waits for**: T020, T045, T048, T057
  - **Done when**: each scenario number stands in the name of a test

- [ ] **P02-T059** [P] (B) Money checks 5 to 8
  - **Files**: `tests/money/5-last-place.test.ts`, `tests/money/6-order-change.test.ts`, `tests/money/7-choices.test.ts`, `tests/money/8-pay-in-the-shop.test.ts`, `tests/money/9-expiry-and-vat.test.ts`
  - **Lines**: SC-006, FR-049, FR-053
  - **Rules**: M5, M11, M13, M14, M15, M16, M17, M18, M19
  - **Builds**: checks 5 to 8, scenarios 18 to 28, 34 to 38, 42, 43, 45 and 48, the same sum after every step, and a test that Medusa's own cancel, refund and coupon workflows started directly send no money and change no amount.
  - **Waits for**: T044, T045, T052, T053, T054, T057, T065
  - **Done when**: each scenario number stands in the name of a test

- [x] **P02-T060** [P] (B) Fifty people at once
  - **Files**: `tests/load/ordering.js`, `tests/load/check-after.ts`, on the shared base of P01-T019
  - **Lines**: SC-006
  - **Rules**: M5, M14, M19
  - **Builds**: a k6 script on the addresses of store-api.md, with the site key: 50 people fill a cart and order at the same moment, for times with few places and a dish with few portions, half online and half in the shop. Afterwards a check: no order lost or double, no time over its limit, no portion too many, no server error.
  - **Waits for**: T044, P01-T019
  - **Done when**: the check counts orders, bookings, reservations and payments against each other

## Group 6: Second reading

- [ ] **P02-T061** (R) Second reading of everything
  - **Files**: none; findings go to A and B
  - **Lines**: FR-025, FR-026, FR-050
  - **Rules**: M1, M2, M3, M4, M5, M6, M7, M8, M9, M10, M11, M12, M13, M14, M15, M16, M17, M18, M19
  - **Builds**: reads each workflow line by line next to the source of Medusa 2.25.5 and its Stripe provider: order of steps, fields, locks, undo. For each step the question "what if it stops here". Follows all 47 paths of the plan in the code, with their rows, states and calls. Checks the table "Checked against Medusa" again, and the four checklists.
  - **Waits for**: T055, T058, T059, T060, T065
  - **Done when**: every rule has a verdict with file and line

- [ ] **P02-T062** (A) Fixing the findings and handing over
  - **Files**: the files named in the findings, each by its own builder
  - **Lines**: FR-050
  - **Rules**: M5
  - **Builds**: every finding, also the smallest (C22), then R reads the changes. A finding in something that another part already uses is changed there in the same merge. The lead gets the list of workflows with their input and problems, and the list of differences for the owner. After this merge the lead takes `nextjs-shop-build` over into `nextjs-shop`.
  - **Waits for**: T061
  - **Done when**: R has no finding left

## Group 7: Start data

T056 is merged after P10-T028, and so after T062. T061 does not wait for it.

- [ ] **P02-T056** [P] (B) Start data for looking at the shop
  - **Files**: `medusa/start-data/150-orders.ts`
  - **Lines**: SC-002
  - **Rules**: M1
  - **Builds**: the loader for orders in every state, with their points, from the invented lists of P01. Dishes, terms, choices, packages and coupons are there already: P10 loads them with the numbers 110 to 149 (P10-T028). Orders are made through `place-order` and the order steps, with the pretend Mollie.
  - **Waits for**: T049, T051, T052, P01-T012, P01-T013, P10-T028
  - **Done when**: every order state can be seen after one local start, a second start adds nothing, and R has read it at its own merge
