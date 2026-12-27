# Data Model: New Minomarkt Shop

**Plan**: [plan.md](plan.md) | **Rules**: [money-rules.md](money-rules.md) | **Contracts**: [contracts/](contracts/)

Medusa's own tables come first. An own table exists only where Medusa has no field for it; the reason per part is in [research.md](research.md). The names below are fixed: no agent renames or adds a table without the lead. P02 makes every table in its first merge; the owner of each module's service is in [between-parts.md](contracts/between-parts.md#who-builds-what-in-medusa).

## Rules for every table

| Rule | Detail |
| --- | --- |
| Money | Own tables keep whole cents in columns that end in `_cents`. Medusa keeps euros with decimals. Only `packages/money` converts between them |
| VAT rate | In hundredths of a percent: 900 is 9%, 2100 is 21% |
| Time | Moments in UTC. A pickup or report day is text, `2027-01-09`, in the time zone Europe/Amsterdam |
| People in keys | `email_key` and `phone_key` are a keyed hash of the cleaned email address or phone number. They keep a limit or refusal working after the person's data is erased. Whether someone has ordered before is forgotten when they are erased. `email_key` is HMAC-SHA256 **with the old shop's key**, over the address without outer spaces and in small letters, so old refusals keep working. `phone_key` is made the same way over the number as `+31...`. One function: `personKeys` in `lib/person-key.ts` (P02). The key is a secret of the environment |
| Old records | Medusa's own records keep the old number in `metadata.old_id`, own tables in `old_id` |
| Active rows | "Unique while active" means a unique index on only the rows that are not freed or given back |
| Who may write | Only the module that owns the table, and only through the workflows in [contracts/workflows.md](contracts/workflows.md) |
| Links | Own tables keep the id of the Medusa record, never a copy of its data, and are read through the service of their module. A link in `links/` is made only when a query needs it. Medusa keeps the names of links per module, not per record: two different links into one module with one name give an empty answer without an error, so such a link gets its own name |
| Migrations | One first migration per module as long as the shop has never run: a change goes into that file and its snapshot, and every database starts empty. From the first real start on, a change is a new file. All modules share one migrations table, so a migration keeps Medusa's name `Migration<timestamp>.ts`. With an equal name in two modules the second one would be skipped |

## What Medusa keeps

| Subject | Medusa's record | Agreement |
| --- | --- | --- |
| Dish | Product with one variant | The variant holds price, stock and product number. Short text in `subtitle`, long text in `description`. Each image has Payload's number in `metadata.photo_id`. The product id that Google knows is in `metadata.google_id`: the old number, for a new dish Medusa's id. `metadata.reported_address`: the last address told to the site |
| Offer price with dates | Price list | The "was" price comes from `price_change` |
| Category, tag such as "Pittig" | Product category, product tag | In the category's `metadata`: `kind` (kind of dish, 11 values), `home_name`, `home_name_of` (the name of the category for which that short name was typed), `home_position`, `hidden_places`, `photo_id` with address, search title and description, `reported_address`. A tag has only `reported_address` |
| Price and stock of a choice | Variant of one hidden product, "Keuzes" | Never shown, searched or sold by itself |
| Package | Product of the type "pakket", with status, photo and address | Never a line in a cart; its dishes are. `metadata.google_id` as for a dish |
| Stock | Inventory item and reservation | No number means unlimited: `manage_inventory` is off. "May go below zero" is Medusa's own `allow_backorder` on the variant. Reservations of choices have an `external_id`, never an order line id ([why](contracts/workflows.md#stock-of-choices)) |
| Cart | Cart and line items | Our own notes in `metadata.shop` (schema `CartNotes`); `place-order` moves them to our tables and leaves the order's `metadata` empty. One line per dish with the same choices. The choices are in the line's `metadata.choices` (schema `LineChoices`), the package in `metadata.package` (schema `PackageLine`), with the price rule and full contents of that copy from when it was added. `metadata.position` is the place of the line in the cart: a removed line leaves its number free, so it can come back there |
| Discounts in a cart or order | Line adjustments, including VAT, in amounts of whole cents | `code` is filled only for a coupon. Points and package discounts have none, so Medusa does not count them as coupon use |
| Deposit | Its own line, next to the dish: a variant of a hidden product, "Statiegeld" | `metadata.kind` is `deposit`. One line per cart with amount 1 and all deposits together as its price; our own amounts keep the deposit per dish, with the `lineId` of that dish. Medusa refuses an order with a line without a product, and VAT rules hang on a product |
| Order | Order, with contact details on its address | Name and phone are the address of the customer who collects; country NL (M17). Medusa's visible number goes on after the highest old one |
| Payment, refund | Payment collection, session, payment, capture, refund | Next to our own payment table (M1) |
| Ready and picked up | Fulfilment, pickup type | |
| Coupon | Promotion, with campaign dates | Its limits in Medusa stay empty (M15). It has exactly one rule, the same for every coupon: `shop_coupons` `in` its own id. Our hook fills `shop_coupons` with the coupons whose own conditions hold ([hooks.md](contracts/hooks.md)) |
| Customer, address | Customer and customer address | Label in `address_name` |
| Sign-in, second step | Auth identity | |
| Staff | User | The role is in our own table |
| Sent mail, SMS and Telegram | Notification, with a unique key | See [contracts/events-and-messages.md](contracts/events-and-messages.md) |
| VAT | Tax region NL with a low and a high rate, and one rule per dish | No rate for "everything else". The percentage comes from `vat_rate`. A dish without a rule cannot be published |

Medusa's own tables get four indexes of ours, for finding people: the digits of the phone number on `order_address` and `customer` (with the extension `pg_trgm`, so a part of a number is found), and the address in small letters on `order` and `customer`. The migration script `search-indexes.ts` makes them, because it runs after the tables of every module. The script `job-indexes.ts` makes two more, so a job that runs every few minutes never reads the orders of years: on `order` only those that are not finished (`metadata.placing`; a moved order has `old_id` instead; with a statistic, because without it PostgreSQL thinks that nearly every order has it and reads them all), and on `reservation_item` only the pieces that are still held. `order-search-indexes.ts` does the same for finding orders: the words in the name and address of a customer and in the name of a dish, and the start time of a pickup booking. `expression-indexes.ts` makes what a model cannot describe, on tables of Medusa and of ours: the start of `external_id` on `reservation_item` (choices held for an order line), the key of an order that staff enter on `cart`, the customer on `auth_identity`, the visitor number on `order_record`, the orders in the details of `action_log`, and the numbers of one kind and year on `document`.

## Own tables, by module

Each module is a folder in `apps/medusa/src/modules/`.

### `dish`

| Table | Fields |
| --- | --- |
| `dish_details`, one per product | available (the switch "off" without an end), position, packaged (yes, no, or empty: by the kind of its category), usage text, `deposit_cents`, preorder day, order until, unit (piece or kilo), own low limit for the stock (empty: `ordering.lowStockAt`), at most one per order, note under the dish in the mails of a paid order, hidden from the list, texts above related dishes (title, text) with their button (`related_button`, `related_address`, `related_new_tab`), linked extras (dishes), allergens checked with person and time, `off_until`, `off_by`, `publish_at`, search title, search description, `sales_rank` |
| `dish_term` | kind (`allergen`, `ingredient`, `diet`), name, address, description, position, `reported_address`, `old_id`. Linked to dishes; allergens and one ingredient also to choices |
| `price_change` | subject (variant), `price_cents`, `offer_cents`, valid from, valid to. Written at every price change; never changed |
| `catalogue_version` | subject (dish or package), number, full content, person, time. For looking back and restoring; the last 50 stay |

### `choices`

| Table | Fields |
| --- | --- |
| `choice_group` | title, name for staff (two groups may have the same title), help text, kind (`single`, `multiple`), required, minimum, maximum (0 is no maximum), shown only when (group and choices), position, `old_id` |
| `choice` | group, label, short text, variant (price and stock), default, available, `off_until`, `off_by`, position, old short name |
| `dish_choice_group` | dish, group, position |
| `dish_choice` | dish, choice, and only what differs for this dish: available, `price_cents`, label, own variant for own stock, `off_until`, `off_by` |

### `packages`

| Table | Fields |
| --- | --- |
| `package_details`, one per product of the type "pakket" | subtitle, square photo, price rule (`sum`, `percent`, `fixed_discount`, `fixed_price`), value, position, `publish_at`, search title, search description, `sales_rank`. A package is switched off through its status or its dishes |
| `package_item` | package, dish, amount, position |

### `pickup`

| Table | Fields |
| --- | --- |
| `pickup_booking` | day, starts at, ends at, `cart_id`, `order_id`, `hold_until`, state (`active`, `freed`), over the limit, person, `last_move` (the last delay or move here: which, who, where, both times, the tax day of before; empty for an order from the old shop). Unique while active, per cart and per order |
| `pickup_day` | day, closed, closed_at (stays when the day gets other hours), opens, closes, reason, person |

Weekly hours are a setting. Counting works as in M14: overlapping active bookings, under one lock per day.

### `coupons`

| Table | Fields |
| --- | --- |
| `coupon_rule`, one per promotion | `minimum_cents`, `maximum_cents`, not with offers, only these dishes, only these categories, not these dishes, not these categories, `max_items` (empty: no limit), `allowed_emails`, stands alone, times per person, times in total, is the welcome offer, note for staff. Dishes and categories are lists of Medusa ids |
| `coupon_use` | promotion, `cart_id`, `order_id`, customer, `email_key`, `phone_key`, state (`held`, `used`, `given_back`), `hold_until`. Unique while active, per cart and promotion, and per order and promotion |

`allowed_emails` is stored encrypted, because the owner must be able to read the list again. An entry is an address in small letters, or a pattern with `*` for any text, such as `*@example.nl`, as WooCommerce allows today. When a person is erased, the address becomes its `email_key` and keeps counting. The address of the account and the one in the checkout are both compared.

`hold_until` in `pickup_booking`, `coupon_use` and `points_entry` is the end of a hold. **Empty means: for good.** Receiving an order empties it.

### `points`

| Table | Fields |
| --- | --- |
| `points_entry` | customer, order, kind (`earned`, `redeemed`, `reversed`, `restored`, `expired`, `manual`), cause, points (plus or minus), state (`pending`, `held`, `final`, `void`), `cart_id`, `hold_until`, value of a point in hundredths of a cent, expires at, reason, person, unique key. An entry by hand may have an order and an expiry date, both optional. The link to the order may become empty after 7 years; the entry stays |

The balance is the sum of the final entries. What can be spent is that sum minus what is held. Nothing stores a balance.

### `orders`

| Table | Fields |
| --- | --- |
| `order_record`, one per order | state (see below), visible number, access key of the private page, way of paying (`online`, `cash`), channel (`Channel`: `site` or `dashboard`), `email_key`, `phone_key`, origin (its kind stays; the detail, which names the site, 90 days), `hold_until`, preorder day, ordered with notice of review requests, objected to them, handed over together with others (gets no review request), `OrderMeasuring` (90 days), asked for a Google review at, wants an account, withdrawal asked at, placed / received / picked up / ended at |
| `order_state_change` | order, from, to, person or system, channel, time, `cause` (`CancelCause`; empty when the step is no cancel), reason. `person` holds an id and `reason` a fixed reason, never a name or free text: a row is never changed, so nothing in it can be erased |
| `order_note` | order, text, person, `from_customer` (the customer wrote it; `person` is then empty), visible to the customer |
| `order_line_amount` | order, line, amount, name and choices at that time, VAT rate, part (`goods`, `deposit`), `gross_cents`, `package_cents`, `coupon_cents`, `points_cents`, `net_cents`, `vat_cents`, `deposit_in_price_cents` (the deposit per piece inside the price, for an order sold while the deposit was "included"; 0 otherwise), and what was refunded of it: number of pieces, `gross_cents`, `package_cents`, `coupon_cents`, `points_cents`, `net_cents`, `vat_cents`. The next refund counts on what is left in each of them. A refund counts here from the moment its record is written, and is taken off again when it fails |

### `payments`

| Table | Fields |
| --- | --- |
| `mollie_payment` | Mollie's number (unique), order, Medusa's session and payment (both empty for an online attempt on an order that is to be paid in the shop, until it is paid), attempt number, method (`PayMethod`), `amount_cents`, state (`creating`, `open`, `pending`, `paid`, `failed`, `canceled`, `expired`, `replaced`), what it is for (`order`, `difference`), key sent to Mollie, pay address, outcome (`none`, `booked`, `paid_back`, `shown`), times |
| `mollie_message` | Mollie's number, received, handled, attempts, error (90 days) |
| `cash_payment` | order, Medusa's payment, `amount_cents`, received at, person (may be empty: a moved payment whose person is not known), and when the step was put back: taken back at, by, reason. At most one per order that was not taken back |
| `refund_record` | order, payment (`mollie_payment_id` or `cash_payment_id`: the id of our own row, never Mollie's number), Medusa's refund, Mollie's refund number (unique together with the purpose), purpose (`RefundPurpose`: `order`, `difference`), the change it belongs to, the record it tries again, `amount_cents`, way (`online`, `by_hand`), stored key (unique), state (`requested`, `waiting`, `at_mollie`, `done`, `failed`), source (`staff`, `system`, `mollie_screen`), lines, the pieces of dishes that went back into the stock with this refund (`stock_back`, also when the refund itself fails later), reason, person, times |
| `chargeback` | Mollie's number (unique), payment (`mollie_payment_id`: the id of our own row in `mollie_payment`), `amount_cents`, on, reversed on |

**Purpose of a refund.** `order`: the customer gets back a part of what the order costs. `difference`: the order became cheaper and the money for that goes back; the `change` rows stand in the ledger already. A refund of a payment with the outcome `paid_back` belongs to no sale. Only a refund with the purpose `order`, of a payment with the outcome `booked` or of cash, writes rows in `amount_row`. A new try after a refusal or a late failure is always a new record with a new key. Only a try after "no answer" uses the same record and key.

**What an order still owes.** One function, `readOrderMoney`, adds it up, and nobody else does:

| Name | Sum |
| --- | --- |
| Paid | `mollie_payment` with the outcome `booked`, and `cash_payment` that was not taken back |
| Back | `refund_record` of those payments that Mollie accepted or that was given by hand, both purposes, and `chargeback` that was not reversed |
| On the way | `refund_record` of those payments that is `requested` or `waiting` |
| Left to refund | Paid, minus back, minus on the way |
| Open | The sum of `net_cents` in `amount_row`, minus paid, plus back. More than zero: the customer still owes it. Less than zero: we owe it, because the order became cheaper. Before an order is received it is the total of the order |

So one sum holds after every step of every path: **ledger = paid - back + open**. A payment that was sent back by itself stands on neither side.

### `ledger`

| Table | Fields |
| --- | --- |
| `amount_row` | order, kind (`sale`, `change`, `refund`, `refund_failed`, `chargeback`, `chargeback_reversed`, `reversed`), source id, VAT rate, part (`goods`, `deposit`), `gross_cents`, `package_cents`, `coupon_cents`, `points_cents`, `net_cents`, `base_cents`, `vat_cents`, booked on (day), tax day (day). Unique per source, kind, rate and part. Never changed; deleted only with its order after 7 years |
| `vat_rate` | class (`low`, `high`), rate, valid from (day), person. Never changed after its day |

**Tax day.** It stands on the row itself, so a closed quarter never changes when an order moves.

| Row | Tax day |
| --- | --- |
| `sale`, the first one | The order's tax day by `ordering.vatDay`. When the payment came after the hold had ended: the later of that day and the booked day |
| `change`, and a `sale` that follows on `reversed` when an order is picked up or paid after all | The later of the order's tax day and the booked day |
| `refund`, `refund_failed`, `chargeback`, `chargeback_reversed` | The booked day |
| `reversed` | The tax day of the sale it takes back when that day is not over yet, otherwise the booked day |

So no row ever gets a tax day in a period that is over, and a report that was downloaded stays right.

An order that moves over a tax day while the pickup day counts writes `reversed` on the old day and `sale` on the new one, both with that move as their source, so the rows stay unique. `reversed` takes back what stands in the ledger for this order at that moment: sale, changes and refunds together. **The percentage of the new day counts.** The gross amount and every discount stay the same to the cent. Per line the VAT is calculated again over what was not refunded, rounded half down, and `order_line_amount` and Medusa's tax lines get the new rate. A receipt that exists is replaced by a new one. A separate deposit has rate 0 in `order_line_amount` and `amount_row`, and no row in `vat_rate`: today it has no VAT.

`amount_row` is the only source for reports, the tax report, receipts of refunds and the comparison with Mollie. `net = gross - package - coupon - points = base + vat`, per row. The sale is written when the order is received; an order change writes the difference; a refund with the purpose `order` or a chargeback writes its share (M8). A payment that comes in while its order is being cancelled writes the sale too, so its refund has something to take back. An order that was never received and never paid writes nothing.

`reversed` takes back what is still open in the ledger and was never paid: when an order is cancelled (after its refunds and chargebacks), and when an order is not picked up. That counts for every order: the whole sale of an order that was to be paid in the shop, and an unpaid difference of an order that was paid online. Which rows: from the newest `sale` or `change` back, each whole, until the open amount is reached. A last one that is only partly open is divided over its rates with `divideAmount`. If the order is picked up or paid after all, a new `sale` row follows for exactly what was reversed, with that step or payment as its source. What was paid online stays a sale: the money stays (FR-015). The report joins the order for the other dates (FR-045, FR-053).

### `documents`

| Table | Fields |
| --- | --- |
| `document` | number (unique per kind), kind (`receipt`, `refund_receipt`, `invoice`), order, refund, number it replaces (`replaces_number`), buyer's company data (`buyer_company`), content, fingerprint, made on. Never changed; erasing personal data replaces name and contact only. After a restore one row per kind, marked as deleted and without content, holds the number from which counting goes on |

### `printing`

| Table | Fields |
| --- | --- |
| `print_station` | id (UUID, given by the caller, kept from the old shop), name, paper (`a4`, `thermal`), hash of the key, last seen, on, message |
| `print_job` | id (UUID, given by the caller), `request_id` (unique), order, station, state (`held`, `queued`, `claimed`, `submitting`, `submitted`, `failed`, `uncertain`, `cancelled`), attempt, hash of the lease, lease until, receipt with fingerprint, message, printer's number (`printer_number`). One job in hand (`claimed` or `submitting`) per station |
| `print_job_event` | job, state, attempt, time, message, person |

### `people`

| Table | Fields |
| --- | --- |
| `customer_profile`, one per customer | display name, confirmed email address, `sessions_valid_after`, last sign-in (`last_sign_in_at`, written by `finish-sign-in`), allergens to avoid with the time and text of the consent (an empty time means: moved, consent still to be asked by P14; "no" deletes them), preferred pickup time, choice per kind of message, newsletter consent with text and time, refused measuring |
| `saved_dish` | customer, dish. Unique together |
| `one_time_link` | kind (`sign_in`, `email_change`, `email_undo`, `set_password`, `claim_orders`, `newsletter`, `privacy`, `stock_alert`, `shop_mailbox`), hash of the code (`code_hash`, unique), subject, target, expires at, used at. A `newsletter` link has no end and may be used again: the state of the signup decides |
| `message_refusal` | `email_key` or `phone_key`, kind (`review`, `newsletter`, `reminder`), key in the stop link (`stop_key`), time |
| `blocked_address` | `email_key`, reason (does not exist, complaint), time, released by |
| `newsletter_signup` | request, contact, `email_key`, list, state (`SignupState`), attempts, next attempt, last answer of Brevo, consent text and time, `old_id` (unique) |
| `stock_alert` | dish, email address, confirmed, sent, stopped |
| `privacy_request` | kind (`copy`, `erase`), contact, state (`asked`, `confirmed`, `waiting`, `working`, `done`, `failed`), waits for open orders (`waits_for_orders`), person, state per source (`source_states`), attempts, next attempt, answered at (`done_at`; the clean-up counts from it), file (encrypted; for a copy the data, for erasing who it is about until it is done) and its end, result without contact (for erasing the number of orders, and the numbers of those that came from the old shop, for its kept copy). It keeps the customer's number in the old shop (`old_customer_number`), `email_key` and `phone_key` after erasing, so the way back can repeat it |

### `reviews`

| Table | Fields |
| --- | --- |
| `review` | dish, order line (for a real buyer; unique, so one line gives one marked review), customer, `email_key` (of a guest, so their review can be found for a copy or erasing; the address itself is not kept), name (empty when a customer has none), stars (1 to 5; empty only for a moved review that had none), text, state (`waiting`, `approved`, `refused`), answer, person, times (`received_at`, `decided_at`, `answered_at`), `old_id` (unique) |
| `review_request` | order (unique), due, sent, state |

### `requests`

| Table | Fields |
| --- | --- |
| `form_request` | form (`catering`, `contact`, `newsletter`), box (`active`, `doubtful`, `spam`, `trash`), read, closed at, assigned to, revision, name, email, phone, answers, page, key against repeats (`repeat_key`), last touched. The time of sending is `created_at`; the data move fills it in |
| `form_request_event` | request, action, person, time |

### `staff`

| Table | Fields |
| --- | --- |
| `staff_member` | user (empty until the invitation is accepted; unique), email address, role (`owner`, `staff`), name, on, `sessions_valid_after`, last sign-in (`last_sign_in_at`, written at most once per session), removed at. A removed row stays, so the log keeps the name |
| `staff_account` | staff member, Telegram user id (unique) |
| `action_log` | key of the action (`key`, unique; a repeat writes no second row), person, role, channel (`dashboard`, `telegram`, `system`), action, subject, result (`done`, `refused`, `cancelled`, `expired`, `failed`), details without personal data, time. The database itself refuses to change or delete a row younger than its period |
| `confirmation` | hash of the code (`code_hash`, unique), action, subject (may be empty), content, person, expires at, used at |

### `telegram`

| Table | Fields |
| --- | --- |
| `telegram_chat` | bot, chat id (unique together), label, topics, events, forms, silent, on, last fault |
| `telegram_card` | chat (`chat_id` is the id of our own row in `telegram_chat`, not Telegram's number), order, message id, fingerprint of the content. Unique per chat and order |
| `telegram_session` | key (unique), content, expires at (for grammY's conversations; also long button arguments, 7 days) |
| `telegram_update` | bot and Telegram's number (unique together), content, received, handled, attempts, error (7 days) |

### `system`

| Table | Fields |
| --- | --- |
| `setting` | group (unique), content, encrypted keys. Schemas in `packages/shared` |
| `setting_version` | id (names the version in the address), group, content without keys, person, reason that the owner typed (`reason`, may be empty), time |
| `message` | unique key, kind, channel, place, receiver, subject, person, values (encrypted, emptied after sending), keys of the people named in the values (`about`, to find them again), state (`MessageState`), result (such as `no_address`), due at, lease until, sent at, number at the service (`service_number`), attempts, last error. Written together with the change it reports, so nothing is lost in a crash |
| `job_run` | job, turn (unique together), started, finished, complete (yes, or stopped halfway), result, error. Also holds the numbers of Lettermint's reports, with the job `mail-events` and the number as turn. `clean-up` removes rows after 90 days |
| `report_file` | kind, name, type of file (`file_type`), content (encrypted), person who asked, state (`working`, `ready`, `failed`), made at, ends at (24 hours later). For report files and the order export that are made in the background (P19). Only the person who asked can open one |
| `outside_copy` | service (`algolia`, `algolia_orders`, `google_analytics`, `merchant`, `business_profile`, `brevo`), subject, fingerprint, sent at, attempts, next attempt, failing since (`failing_since`: the first failure after the last success, for the greatest age), lease until (`lease_until`: one sender at a time), asked again (`asked_again`: a second event came while it was being sent), error. Unique per service and subject |
| `search_word` | day, words (unique together), results, times. No visitor |

## States of an order

The table in [money-rules.md](money-rules.md#order-states) is the only list of states and steps. In code it is one map in `packages/shared`, `ORDER_STEPS`, and every workflow asks that map. The values: `waiting_for_payment`, `payment_expired`, `received`, `preparing`, `ready`, `picked_up`, `not_picked_up`, `cancel_requested`, `cancelled`.

## Settings

Stored in Medusa in `setting`, one group each, starting with the values in [inventory.md](inventory.md): `company`, `hours`, `restaurant`, `ordering` (on or off, limits, paying), `pickup`, `points`, `welcome`, `reviews`, `newsletter`, `messages` (each on or off), `telegram`, `printing`, `google`, `search`, `errors`, `keys`, `running`. The groups that describe pages (packages page, footer, error pages, links to pages, also the welcome page) are in Payload.

The fields of each group are the tables "Every setting" in the plan of P28. These fields come on top, because other parts need them:

| Field | Holds | Used by |
| --- | --- | --- |
| `ordering.waysToPay`, `ordering.payMethods` | Online and cash; iDEAL and card on, Bancontact, Apple Pay and PayPal off | P02, P13 |
| `ordering.vatDay` | `order_day` at the start, as today; the bookkeeper's answer changes it | P02, P19 |
| `ordering.lowStockAt` | From which stock number staff hear "low", for a dish without an own limit; 2, read from the live shop on 26 December 2026 | P02, P10 |
| `ordering.cartDays`, `ordering.cartDaysAccount` | 2 and 7 | P02, P12, P29 |
| `ordering.withdrawalEnabled` | Off | P13 |
| `ordering.reopensAt` | Day and time that visitors read while ordering is off; may be empty | P13, P28, P30 |
| `messages.shopMailbox` | The address for alerts; a new one counts after it is confirmed | P04, P20 |
| `newsletter.brevoTemplateId` | Number of the confirmation mail in Brevo | P22 |
| `google.tagManagerId`, `google.measurementId`, `google.measurementSecret` | Statistics | P26 |
| `google.merchantAccountId`, `google.merchantDataSource` | Merchant Center | P26, P27 |
| `google.refreshToken`, `google.permissions` | The connection: lasting token (key), each permission by itself | P27, P19 |
| `keys.mollieKey`, `keys.mollieProfileId` | Mollie's key and profile number; the key itself says test or live | P02, P13 |
| `keys.lettermintKey`, `keys.lettermintTeamKey`, `keys.lettermintSigningSecret` | Lettermint | P04 |
| `running.jobsStopped` | Stops all jobs during the switch and after a restore | P04, P29, P30 |

`welcome` has no page of its own: which page is the welcome page stands in `page-links` of Payload.

## What Payload keeps

| Collection or global | Fields |
| --- | --- |
| `pages`, `articles` | Title, address, blocks, photo, topic, summary (articles), drafts, planned publishing, versions, search title and description, password |
| `topics`, `questions`, `question-groups`, `quotes`, `logos` | As in inventory.md, "Fields per kind of content"; a quote also has a photo |
| `media`, with folders | One original without location data, alternative text or "only decoration", focus point, `oldAddress` |
| `menus` | Main, footer and legal, with items and pictures |
| `menu-designs` | The six designs with their settings |
| `redirects`, `unknown-addresses` | From, target (content, shop or own address), kind, made by, on; address, times, first and last seen (90 days) |
| `users` | Medusa's id and name only, hidden |
| `search` | One record per page and article, kept by Payload's search plugin |
| Globals `site`, `packages-page`, `footer`, `error-pages`, `page-links` | The page settings of inventory.md. `site` holds the icon and the standard picture for social media; logo and photo of the business are settings in Medusa |

Every block of inventory.md, "Page blocks" (26), is one Payload block with the same fields, and the ones that today's code has on top. A block that shows dishes stores Medusa ids only. Every collection has a hidden `oldId` (FR-074).

## How long data stays

| Data | Period | Done by |
| --- | --- | --- |
| Orders, payments, cash, refunds, amounts, documents, bookings, coupon use | 7 years after the end of the year in which the order was finished; then the order is deleted | Job "clean-up", 04:00 |
| Points entries | As long as the account. When an order goes after 7 years they lose the link to it, so the balance stays right (FR-031) | Same |
| Receiver in `message` and in Medusa's notification | 90 days, then emptied; key, kind and times stay with the order | Same |
| Form requests | 1 year after closing; untouched for 1 year closes by itself | Same |
| Internet addresses, measuring ids, the site that an order came from (`origin_detail`), Mollie messages, error data, unknown addresses, search words, runs of jobs with the numbers of Lettermint's reports (`job_run`) | 90 days | Same |
| Print receipts | Content 90 days, the event list as long as the order | Same |
| Telegram cards with personal data | Made anonymous 90 days after the order ended, as far as Telegram allows changing them | Same |
| Action log | 7 years. Holds the number of an order, request or customer, which points to one person while the account exists; no name, address or phone number | Same |
| Used or expired links, confirmations, sessions, saved Telegram messages | 7 days, except `newsletter` links, which stay as long as their signup | Same |
| Newsletter signups that were never confirmed | 30 days | Same |
| Stock alerts | 30 days after sending; 1 year when never sent | Same |
| Privacy requests | 1 year after the answer, or 1 year after asking when never confirmed; then contact and file go. Their file 7 days | Same |
| `message_refusal`, `blocked_address` | Stay: they hold a keyed hash only, and must keep working | |
| Reviews | Until the customer asks to remove them | Customer or staff |
| Carts | One hour after the moment on the cart, `keptUntil`: `ordering.cartDays` or `ordering.cartDaysAccount` after its last change | Same |
| Guest customers without an account, an order or a cart | After `ordering.cartDays` | Same |
| Addresses of an order or cart that no order or cart uses any more: Medusa makes a new row at a change and leaves the old one | 1 day | Same; `erase-person` at once |
| Accounts, saved dishes, allergens | Until the customer deletes them | Customer or staff |
| Report files made in the background | 24 hours | Same |
| Email addresses in the conditions of a coupon | As long as the coupon; the address of an erased person becomes its keyed hash | Owner; `erase-person` |
| Backups, at Backblaze in the European Union (C47) | Database normally at most 30 days, photos 14 days: Dokploy keeps a number of copies (48 of every hour, 30 of every night, 14 of the photos), and the store must not keep old versions | Dokploy's own backup |
| The kept copy of the old shop's orders, locked, at Backblaze and on the owner's Mac | 7 years from the end of the year, per year | The owner, by hand |

Erasing a person (FR-030, FR-050) removes name, contact details, notes and allergens everywhere, and at Brevo and Algolia as far as they hold them. Lettermint has no call to delete a message; what it holds goes by itself after 28 days. Amounts, VAT and dishes stay.
