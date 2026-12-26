# Data Model: New Minomarkt Shop

**Plan**: [plan.md](plan.md) | **Rules**: [money-rules.md](money-rules.md) | **Contracts**: [contracts/](contracts/)

Medusa's own tables come first. An own table exists only where Medusa has no field for it; the reason per part is in [research.md](research.md). The names below are fixed: no agent renames or adds a table without the lead.

## Rules for every table

| Rule | Detail |
| --- | --- |
| Money | Own tables keep whole cents in columns that end in `_cents`. Medusa keeps euros with decimals. Only `packages/money` converts between them |
| VAT rate | In hundredths of a percent: 900 is 9%, 2100 is 21% |
| Time | Moments in UTC. A pickup or report day is text, `2027-01-09`, in the time zone Europe/Amsterdam |
| People in keys | `email_key` and `phone_key` are a keyed hash of the cleaned email address or phone number. They keep a limit or refusal working after the person's data is erased |
| Old records | Medusa's own records keep the old number in `metadata.old_id`, own tables in `old_id` |
| Active rows | "Unique while active" means a unique index on only the rows that are not freed or given back |
| Who may write | Only the module that owns the table, and only through the workflows in [contracts/workflows.md](contracts/workflows.md) |
| Links | Own tables point to Medusa records through Medusa's module links, never through a copy of the data |

## What Medusa keeps

| Subject | Medusa's record | Agreement |
| --- | --- | --- |
| Dish | Product with one variant | The variant holds price, stock and product number. The product id that Google knows is in `metadata.google_id` |
| Offer price with dates | Price list | The "was" price comes from `price_change` |
| Category, tag such as "Pittig" | Product category, product tag | Short name, place on the home page and "do not show here" in the category's `metadata` |
| Price and stock of a choice | Variant of one hidden product, "Keuzes" | Never shown, searched or sold by itself |
| Package | Product of the type "pakket", with status, photo and address | Never a line in a cart; its dishes are |
| Stock | Inventory item and reservation | No number means unlimited: `manage_inventory` is off. Reservations of choices have an `external_id`, never an order line id ([why](contracts/workflows.md#stock-of-choices)) |
| Cart | Cart and line items | One line per dish with the same choices. The choices are in the line's `metadata.choices` (schema `LineChoices`), the package in `metadata.package` |
| Discounts in a cart or order | Line adjustments, including VAT, in amounts of whole cents | `code` is filled only for a coupon. Points and package discounts have none, so Medusa does not count them as coupon use |
| Deposit | Its own line, next to the dish | `metadata.kind` is `deposit` |
| Order | Order, with contact details on its address | Name and phone are the address of the customer who collects; country NL (M17). Medusa's visible number goes on after the highest old one |
| Payment, refund | Payment collection, session, payment, capture, refund | Next to our own payment table (M1) |
| Ready and picked up | Fulfilment, pickup type | |
| Coupon | Promotion, with campaign dates | Its limits in Medusa stay empty (M15) |
| Customer, address | Customer and customer address | Label in `address_name` |
| Sign-in, second step | Auth identity | |
| Staff | User | The role is in our own table |
| Sent mail, SMS and Telegram | Notification, with a unique key | See [contracts/events-and-messages.md](contracts/events-and-messages.md) |
| VAT | Tax region NL with a low and a high rate, and one rule per dish | No rate for "everything else". The percentage comes from `vat_rate`. A dish without a rule cannot be published |

## Own tables, by module

Each module is a folder in `shop/apps/medusa/src/modules/`.

### `dish`

| Table | Fields |
| --- | --- |
| `dish_details`, one per product | usage text, `deposit_cents`, preorder day, order until, unit (piece or kilo), hidden from the list, texts above related dishes (title, text, button), allergens checked, `off_until`, `off_by`, `publish_at` |
| `dish_term` | kind (`allergen`, `ingredient`, `diet`), name, address, description, drawing, position, `old_id`. Linked to dishes; allergens and one ingredient also to choices |
| `price_change` | subject (variant), `price_cents`, `offer_cents`, valid from, valid to. Written at every price change; never changed |
| `catalogue_version` | subject (dish or package), number, full content, person, time. For looking back and restoring; the last 50 stay |

### `choices`

| Table | Fields |
| --- | --- |
| `choice_group` | title, help text, kind (`single`, `multiple`), required, minimum, maximum (0 is no maximum), shown only when (group and choices), position |
| `choice` | group, label, short text, variant (price and stock), default, available, `off_until`, position |
| `dish_choice_group` | dish, group, position |
| `dish_choice` | dish, choice, and only what differs for this dish: available, `price_cents`, label, own variant for own stock, `off_until` |

### `packages`

| Table | Fields |
| --- | --- |
| `package_details`, one per product of the type "pakket" | subtitle, square photo, price rule (`sum`, `percent`, `fixed_discount`, `fixed_price`), value |
| `package_item` | package, dish, amount, position |

### `pickup`

| Table | Fields |
| --- | --- |
| `pickup_booking` | day, starts at, ends at, `cart_id`, `order_id`, `hold_until`, state (`active`, `freed`), over the limit, person. Unique while active, per cart and per order |
| `pickup_day` | day, closed, opens, closes, reason, person |

Weekly hours are a setting. Counting works as in M14: overlapping active bookings, under one lock per day.

### `coupons`

| Table | Fields |
| --- | --- |
| `coupon_rule`, one per promotion | `minimum_cents`, stands alone, times per person, times in total, is the welcome offer, note for staff |
| `coupon_use` | promotion, `cart_id`, `order_id`, customer, `email_key`, `phone_key`, state (`held`, `used`, `given_back`), `hold_until`. Unique while active, per cart and promotion, and per order and promotion |

### `points`

| Table | Fields |
| --- | --- |
| `points_entry` | customer, order, kind (`earned`, `redeemed`, `reversed`, `restored`, `expired`, `manual`), cause, points (plus or minus), state (`pending`, `held`, `final`, `void`), `cart_id`, `hold_until`, value of a point in hundredths of a cent, expires at, reason, person, unique key |

The balance is the sum of the final entries. What can be spent is that sum minus what is held. Nothing stores a balance.

### `orders`

| Table | Fields |
| --- | --- |
| `order_record`, one per order | state (see below), visible number, access key of the private page, way of paying (`online`, `cash`), channel (`web`, `staff`), origin, `hold_until`, preorder day, ordered with notice of review requests, objected to them, confirmed that they collect it, cookie choice and measuring ids (90 days), placed / received / picked up / ended at |
| `order_state_change` | order, from, to, person or system, channel, time, reason |
| `order_note` | order, text, person, visible to the customer |
| `order_line_amount` | order, line, amount, name and choices at that time, VAT rate, `gross_cents`, `package_cents`, `coupon_cents`, `points_cents`, `net_cents`, `vat_cents`, refunded amount and cents |

### `payments`

| Table | Fields |
| --- | --- |
| `mollie_payment` | Mollie's number (unique), order, Medusa's session and payment, attempt number, method, `amount_cents`, state (`creating`, `open`, `paid`, `failed`, `canceled`, `expired`, `replaced`), what it is for (`order`, `difference`), key sent to Mollie, pay address, can be closed, outcome (`none`, `booked`, `paid_back`, `shown`), times |
| `mollie_message` | Mollie's number, received, handled, attempts, error (90 days) |
| `refund_record` | order, payment, Medusa's refund, Mollie's refund number, `amount_cents`, way (`online`, `by_hand`), stored key (unique), state (`requested`, `waiting`, `at_mollie`, `done`, `failed`), source (`staff`, `system`, `mollie_screen`), lines, reason, person, times |
| `chargeback` | Mollie's number (unique), payment, `amount_cents`, on, reversed on |

### `ledger`

| Table | Fields |
| --- | --- |
| `amount_row` | order, kind (`sale`, `change`, `refund`, `refund_failed`, `chargeback`, `chargeback_reversed`, `reversed`), source id, VAT rate, part (`goods`, `deposit`), `gross_cents`, `package_cents`, `coupon_cents`, `points_cents`, `net_cents`, `base_cents`, `vat_cents`, booked on (day). Unique per source, kind, rate and part. Never changed or deleted |
| `vat_rate` | class (`low`, `high`), rate, valid from (day), person. Never changed after its day |

`amount_row` is the only source for reports, the tax report, receipts of refunds and the comparison with Mollie. `net = gross - package - coupon - points = base + vat`, per row. The sale is written when the order is received; an order change writes the difference; a refund or chargeback writes its share (M8). Orders that never were received write nothing.

`reversed` takes back what is still open in the ledger and was never paid: when an order is cancelled (after its refunds and chargebacks), and when an order that was to be paid in the shop is not picked up. If that one is picked up after all, a new `sale` row follows, with that step as its source. An order that was paid online and not picked up stays a sale: the money stays (FR-015). The report joins the order for the other dates (FR-045, FR-053).

### `documents`

| Table | Fields |
| --- | --- |
| `document` | number (unique per kind), kind (`receipt`, `refund_receipt`, `invoice`), order, refund, buyer's company data, content, fingerprint, made on. Never changed; erasing personal data replaces name and contact only |

### `printing`

| Table | Fields |
| --- | --- |
| `print_station` | id (UUID, kept from the old shop), name, paper (`a4`, `thermal`), hash of the key, last seen, on, message |
| `print_job` | id (UUID), `request_id` (unique), order, station, state (`held`, `queued`, `claimed`, `submitting`, `submitted`, `failed`, `uncertain`, `cancelled`), attempt, hash of the lease, lease until, receipt with fingerprint, message, printer's number |
| `print_job_event` | job, state, attempt, time, message, person |

### `people`

| Table | Fields |
| --- | --- |
| `customer_profile`, one per customer | allergens to avoid with the time and text of the consent, preferred pickup time, choice per kind of message, refused measuring |
| `saved_dish` | customer, dish. Unique together |
| `one_time_link` | kind (`sign_in`, `email_change`, `email_undo`, `set_password`, `claim_orders`, `newsletter`, `privacy`, `stock_alert`), hash of the code, subject, target, expires at, used at |
| `message_refusal` | `email_key` or `phone_key`, kind (`review`, `newsletter`, `reminder`), key in the stop link, time |
| `blocked_address` | `email_key`, reason (does not exist, complaint), time, released by |
| `newsletter_signup` | contact, state, attempts, next attempt, consent text and time |
| `stock_alert` | dish, email address, confirmed, sent |
| `privacy_request` | kind (`copy`, `erase`), contact, state, waits for open orders, person, result |

### `reviews`

| Table | Fields |
| --- | --- |
| `review` | dish, order line (for a real buyer), customer, name, stars, text, state (`waiting`, `approved`, `refused`), answer, person, times, `old_id` |
| `review_request` | order (unique), due, sent, state |

### `requests`

| Table | Fields |
| --- | --- |
| `form_request` | form (`catering`, `contact`, `newsletter`), box (`active`, `doubtful`, `spam`, `trash`), read, closed at, assigned to, revision, name, email, phone, answers, page, key against repeats, last touched |
| `form_request_event` | request, action, person, time |

### `staff`

| Table | Fields |
| --- | --- |
| `staff_member`, one per user | role (`owner`, `staff`), name, on |
| `staff_account` | staff member, Telegram user id (unique) |
| `action_log` | person, role, channel (`dashboard`, `telegram`, `system`), action, subject, result (`done`, `refused`, `cancelled`, `expired`, `failed`), details without personal data, time. The database itself refuses to change or delete a row younger than its period |
| `confirmation` | hash of the code, action, content, person, expires at, used at |

### `telegram`

| Table | Fields |
| --- | --- |
| `telegram_chat` | chat id, label, topics, events, forms, silent, on |
| `telegram_card` | chat, order, message id, fingerprint of the content. Unique per chat and order |
| `telegram_session` | key, content, expires at (for grammY's conversations) |

### `system`

| Table | Fields |
| --- | --- |
| `setting` | group (unique), content, encrypted keys. Schemas in `packages/shared` |
| `setting_version` | group, content without keys, person, time |
| `message` | unique key, kind, channel, receiver, subject, due at, sent at, attempts, last error. Written together with the change it reports, so nothing is lost in a crash |
| `job_run` | job, turn (unique together), started, finished, result, error |
| `outside_copy` | service (`algolia`, `merchant`, `business_profile`, `brevo`), subject, fingerprint, sent at, error |
| `search_word` | day, words, results, times. No visitor |

## States of an order

The table in [money-rules.md](money-rules.md#order-states) is the only list of states and steps. In code it is one map in `packages/shared`, `ORDER_STEPS`, and every workflow asks that map. The values: `waiting_for_payment`, `payment_expired`, `received`, `preparing`, `ready`, `picked_up`, `not_picked_up`, `cancel_requested`, `cancelled`.

## Settings

Stored in Medusa in `setting`, one group each, starting with the values in [inventory.md](inventory.md): `company`, `hours`, `restaurant`, `ordering` (on or off, limits, paying), `pickup`, `points`, `welcome`, `reviews`, `newsletter`, `messages` (each on or off), `telegram`, `printing`, `google`, `search`, `errors`, `keys`. The groups that describe pages (packages page, footer, error pages, links to pages) are in Payload.

## What Payload keeps

| Collection or global | Fields |
| --- | --- |
| `pages`, `articles` | Title, address, blocks, photo, topic, drafts, planned publishing, versions, search title and description, password |
| `topics`, `questions`, `quotes`, `logos` | As in inventory.md, "Fields per kind of content" |
| `media`, with folders | One original without location data, alternative text, old address |
| `menus` | Main, footer and legal, with items and pictures |
| `menu-designs` | The six designs with their settings |
| `redirects`, `unknown-addresses` | From, to, kind; address, times, last seen (90 days) |
| Globals `site`, `packages-page`, `footer`, `error-pages`, `page-links` | The page settings of inventory.md |

Every block of inventory.md, "Page blocks" (26), is one Payload block with the same fields. A block that shows dishes stores Medusa ids only.

## How long data stays

| Data | Period | Done by |
| --- | --- | --- |
| Orders, payments, refunds, amounts, documents, points of an order | 7 years after the end of the year in which the order was finished; then the order is deleted | Job "clean-up", 04:00 |
| Form requests | 1 year after closing; untouched for 1 year closes by itself | Same |
| Internet addresses, measuring ids, Mollie messages, error data, unknown addresses, search words | 90 days | Same |
| Print receipts | Content 90 days, the event list as long as the order | Same |
| Telegram cards with personal data | Made anonymous 90 days after the order ended, as far as Telegram allows changing them | Same |
| Action log | 7 years, holds no personal data | Same |
| Used or expired links, confirmations, sessions | 7 days | Same |
| Carts | As long as today: the period in `ordering` | Same |
| Accounts, saved dishes, allergens | Until the customer deletes them | Customer or staff |
| Backups | 35 days | Backup tool |

Erasing a person (FR-030, FR-050) removes name, contact details, notes and allergens everywhere, and at Brevo, Algolia and Lettermint as far as they hold them. Amounts, VAT and dishes stay.
