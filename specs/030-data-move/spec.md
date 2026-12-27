# P30 Moving the Data

The lead moves everything from the old shop to the new one, once, with scripts that are thrown away (C36). Customers keep their account, orders and points. Staff find every order where they expect it. After the switch there is only forward (C60).

Nothing of it is part of the shop. The scripts and all private notes stand in **the private folder**, outside git, next to the copies.

What becomes what stands in [data-move.md](../001-nextjs-shop/contracts/data-move.md), the steps of the evening in [switch-plan.md](../001-nextjs-shop/switch-plan.md) and [evening.md](evening.md), the lines that a person still has to see in [inventory-check.md](inventory-check.md).

## Scenarios

1. **Given** a copy of the old shop and empty databases, **When** the scripts run twice, each time from empty, **Then** both results are the same, and each record is counted as read, written or skipped with a reason.
2. **Given** a moved order with a package discount, coupon, points, deposit and a partial refund, **When** it is compared, **Then** total, VAT per rate, each discount and each refund are equal to the cent.
3. **Given** a difference of one cent anywhere, **When** the comparison sees it, **Then** everything stops, the script is fixed, and the move starts again from empty.
4. **Given** two customers with the same address in another spelling, **When** the move reads them, **Then** it stops and names both, and the lead decides with the owner.
5. **Given** a customer with an old password, **When** they sign in for the first time, **Then** it works once with the old hash and is replaced by a new one.
6. **Given** someone who refused review requests in the old shop, **When** the new shop wants to send one, **Then** it is not sent.
7. **Given** an order for tomorrow that was paid in the old shop, **When** the new shop opens, **Then** staff see it with time, state and dishes, its place is taken, and it can be refunded.
8. **Given** a payment that was started in the old shop, **When** its message comes after the switch, **Then** the new shop books it on the right order, once.
9. **Given** a link in an old message to an order, a payment or a refusal, **When** it is opened after the switch, **Then** it works, or the page explains what to do.
10. **Given** the last copy has started, **When** a customer, a job or Mollie reaches the old shop, **Then** nothing changes there, nothing is sent, and Mollie gets 503.
11. **Given** a red comparison on the evening, **When** the owner decides to stop, **Then** the old shop is open again before 12:00 with its data unchanged.
12. **Given** staff who chose a password and second step in the prepared shop, **When** the evening is over, **Then** they sign in with the same password and the same app on their phone, without a new invitation.
13. **Given** Google that was connected in the prepared shop, **When** the evening is over, **Then** it is still connected, with the same permissions.
14. **Given** ordering that is still off on the evening, **When** the owner opens the link for one test order, **Then** a real order goes through the checkout, is paid and refunded, while every visitor still reads that ordering is off.
15. **Given** the old address records still count, **When** the first release checks itself, **Then** it looks at the new server and not at the old shop, and when something is wrong the new programs stop.

## Edge cases

| Case | What happens |
| --- | --- |
| A dish of an old order no longer exists | The order keeps name, choices and price of that time, without a link |
| An order without an email address, or without a customer | Moves as a guest order; the phone number stays searchable |
| An order state that the new shop does not have | The table "Order states" below decides; an unknown one stops the move |
| An order that waits for payment | Asked at Mollie first; moves with that result |
| A key in the old settings cannot be read outside the old shop | The export runs inside the old shop; a key that still cannot be read is named, and typed in by the lead or owner |
| A photo without a file, or a file without a photo | Named in the report; a page that uses it stops the move |
| Text in a page that no block knows | Stops the move; no text disappears silently |
| Allergens that a customer saved without a noted consent | They move and keep warning, and the customer is asked once at the next visit to the account (P14); "no" deletes them |
| Technical data older than 90 days | Not moved, counted as skipped with that reason |
| An emergency change in the old shop after a rehearsal | The history of `release` shows it; the next run takes it along |
| The internet or a computer fails during the evening | The evening goes on from the last finished step; the scripts start from empty |
| The evening takes too long | Every step of [switch-plan.md](../001-nextjs-shop/switch-plan.md) has a time at which it must be ready. The last moment to stop for the night is 08:45, more than 3 hours before 12:00; the measured times of the second rehearsal confirm or change it |
| A staff member did not finish the invitation before the evening | The invitation moves along and still works; the owner can send it again |
| A key or permission in the prepared shop stopped working | Seen at step 14 or 17, named on "Status", and typed in again. Ordering does not wait for Google |

## How a run goes

1. A copy of the old database and photos is put on the lead's computer or the new server. It waits for the owner's word; until then the invented old shop of the try-out is used.
2. The old shop starts from the copy with everything outside closed: no mail, no internet, no jobs.
3. The export writes one file per row of the table below. It checks itself first: each order must add up on its own.
4. New databases from the template. Mode `test` (P01), so nothing leaves. The bus for events is replaced during the script, and jobs are off with `running.jobsStopped`. Ordering is off, with `ordering.reopensAt`. Then what was prepared is taken over, see "The prepared shop".
5. The writers run in the order of the table. Each reports read, written, skipped with the reason.
6. The comparison reads both shops apart from the scripts that wrote, with own queries.
7. A mistake: fix the script, start again at 4. Nobody repairs the new database by hand.

## The prepared shop

A run starts from empty databases, also on the evening. What staff and owner did before it would be gone. So the newest run that finished stays on as the **prepared shop**, in the mode `test`, and the next run takes over its rows. The first one is the result of the early run (T026): there the keys, the VAT number and the connection with Google are typed in. After the second rehearsal staff come in too. The evening takes everything over from that one.

| What | Rule |
| --- | --- |
| Which rows | The table in [data-move.md](../001-nextjs-shop/contracts/data-move.md#how): users with their id, sign-in identities, factors and recovery codes; `staff_member` and `staff_account`; Google's token and permissions; the new keys and the VAT number |
| Keys of the environment | The same on the prepared shop and the live one: `SETTINGS_KEY`, the key of the second step, the secret of the sessions. A script first reads one setting and one factor back, and stops when that fails |
| Staff in both | The old shop's staff and the prepared staff are joined on the email address. The prepared row wins; someone who is only in the old shop gets a row without a user, and an invitation after the evening |
| Settings in both | The old shop wins for everything it has. The prepared shop only gives the fields of that table |
| Sessions | Not taken over: Redis starts empty, so everyone signs in once more |
| Changed in the prepared shop, and not in the table | Lost, and that is said to staff and owner beforehand: they only set up themselves there. Test orders and test texts do not come along |
| The prepared databases | Put aside on the evening, and deleted after the switch |

The first rehearsal practises this with the real keys and two invented members of staff, the second with whatever is there.

## What moves, and where it is today

Seen in the code on 26 December 2026. The number is the row in data-move.md.

| Row | In the old shop | Watch out for |
| --- | --- | --- |
| 1 | Options of ACF (`options_*`), WooCommerce and plugins; post type `mino_pickup_closure` | Keys are locked with WordPress' own salts, so read them inside the old shop. In the new one they are locked again, with the new main key. The pages chosen today, also the welcome page and "Over ons", go to Payload's `page-links`; logo and photo of the business to `company.logo` and `restaurant.photo` |
| 2 | `attachment`, folders of FileBird (`fbv`, `fbv_attachment_folder`), focus points, alternative texts, logos, drawings as SVG | Folders in folders; location data goes away; the old address stays findable |
| 3 | Products, `product_cat`, `product_tag`, allergens, ingredients, diets, product fields, order of lists, linked extras, id that Google knows | `metadata.google_id` must stay equal (FR-060). Prices with dates come from the backups of the last 30 days |
| 4 | `mino_option_group`, the choices per product, own price or stock per dish | The short name of a choice is in old orders and favourites |
| 5 | `mino_bundle` | Address, price rule, id for Google |
| 6 | Pages, posts and `mino_knowledge_base`, `faq`, `quote`, `logo`, menus, `mino_menu_design`, rows of the Redirection plugin, `mino_former_page_addresses`, `mino_former_category_addresses`, search titles (`_wds_title`, `_wds_metadesc`, `wds_taxonomy_meta`), topics | 26 blocks; drafts, passwords and planned dates; addresses of printed QR codes |
| 7 | `users` with role customer, `billing_*`, `mino_addresses`, `mino_wishlist`, `mino_preferences_*`, `mino_confirmed_email`, `social_users` (Google sign-in), open links `mino_link_*` | A Google sign-in keeps its Google number. The billing address becomes the default address when the address book has none. Links to undo a change of address move with their old hash. The old shop has no time or text of consent for saved allergens. See "Saved allergens" |
| 8 | `shop_coupon` with use per person | Use counts over account, email and phone (M15), so it is counted from the orders, and compared with the old counter |
| 9 | Orders with their fields `_mino_*`, notes, WooCommerce's origin fields, `_mino_order_origin`, `_mino_pickup_collector_name` and `_phone`, order key | The old order key becomes the access key, so old links work. The mark `_mino_account_opt_in` is dropped: "wants an account" stays off, so nobody gets an unexpected mail. Of the origin only the kind and its detail move. An order placed more than 90 days before the moment of the move gets the kind alone, because the new shop keeps the detail no longer than that (`KEEP_DAYS.technical`). No referrer address, campaign word or session value of WooCommerce goes anywhere else, also not in a note or metadata. The report counts the emptied ones |
| 10 | Mollie's number per order, refunds, `_mino_reported_payments` | Never call Mollie to pay or refund; only read |
| 11 | `mino_loyalty_entry`, a customer's older list `mino_loyalty_ledger`, points that do not count yet, value of a point per order | The older list only when it was not taken over yet (`_mino_loyalty_migrated`) |
| 12 | Reviews in comments, `_mino_review_request_*`, `mino_suppression`, `_mino_marketing_*`, `mino_newsletter_signups`, stock alerts of WooCommerce | See "Refusals" below. Refused measuring stands only in the visitor's cookie, so there is nothing to move. A review can have no stars. An open signup keeps its old link: the hash of `newsletter` and the whole old `mino_nieuwsbrief` code is made inside the old shop, because the code is signed with WordPress' own key |
| 13 | Table `mino_form_entries`, workflow fields | Fields that new forms do not ask stay readable |
| 14 | Staff in WordPress and in the Telegram settings, `mino_admin_action`, `mino_telegram_forum_topics`, `_mino_chat_messages` | Joined with the staff of the prepared shop, who set password and second step there before the evening |
| 15 | Tables `mino_print_stations`, `mino_print_jobs` | Station id and hash of the key unchanged |
| 16 | `_mino_pickup_reminder_sent`, `_mino_ready_dispatched`, `_mino_staff_*_alerted`, `_mino_printed_at`, `_mino_review_request_outcome`, `_mino_ga_*_sent`, `_mino_algolia_conversion_sent` | The new keys come from the list in events-and-messages.md |
| 17 | Nothing is stored: the old shop makes a receipt from the order each time | Made from the moved order, with the amounts of then and not from today's settings |
| 18 | Highest number over orders and all other posts, because WordPress gives both from one row of numbers | Plus 1,000, so no new order gets a number that the old shop used |

Choices with stock also have rows in `mino_option_allocations`: they become reservations for open orders only.

## Refusals

The old shop keeps no address of someone who refused, only a hash: HMAC with SHA-256 over the cleaned address, with an own key from the option `mino_suppression_hash_key`. The address cannot be found back. So the new `email_key` must use **the same key and the same cleaning**: spaces around it off, small letters (`personKeys`, `lib/person-key.ts` of P02). The old shop has such refusals for email only. The key moves as a secret of the environment, never in a file of the repository, and one task compares the hash of every known customer in both shops.

## Saved allergens

The old shop saves them without a moment of consent (seen in `src/Customer/Preferences.php`; only the newsletter has one). FR-003 allows saving only after clear consent, and FR-074 says everything moves. Leaving them out would silently take away a warning that people count on. So they move, without a time of consent, and keep warning. At the first visit to the account the customer is asked: yes writes time and text, no deletes them. This is decided, and it stands on the owner's list of differences. The question on the screen is built by P14.

## Order states

| Old | New |
| --- | --- |
| `processing` | `received` |
| `preparing` | `preparing` |
| `ready-pickup` | `ready` |
| `picked-up`, `completed` | `picked_up` |
| `no-show` | `not_picked_up` |
| `cancelled` | `cancelled` |
| `pending`, `on-hold`, `failed` | Asked at Mollie. Paid: `received`. Not paid: `waiting_for_payment` with its hold, `payment_expired` when that is over, `cancelled` when the pickup time has passed |
| `refunded` | `picked_up` when it was handed over, otherwise `cancelled`; the refund stands next to it |

The old shop keeps no moment of pickup: WooCommerce fills in a completed date only for `completed`, not for `picked-up`. So the moment, and whether a `refunded` order was handed over, come from the first status note that says so. A refunded order without any trace gets a written decision.

Medusa's own states follow the table in money-rules.md, also for old orders. So a picked-up order gets a delivered fulfilment, and is not "completed" in Medusa.

## Money

- Line amounts, VAT and discounts are taken from the old order and never calculated again. The tax line gets the exact rate, with the real rate and old cents in its `data` (data-move.md).
- `amount_row` gets sales, refunds and chargebacks on their own booked days, with the tax day that today's rule gives: the day of ordering for a sale, the booked day for a refund or chargeback, per VAT rate and for goods and deposit apart. The comparison adds these rows up against the old order.
- Orders of which the old parts do not add up are known before the first writer starts. Each gets a written decision of the lead, and of the owner when it changes an amount.

## The comparison

| What | Equal in |
| --- | --- |
| Customers, orders, refunds, points entries, coupons and their use, reviews, form requests, dishes, choices, packages, terms, pages, articles, questions, photos, redirects, log, prints | Number, and number per state |
| Every order | Number, day, state, total, VAT per rate, each discount, deposit, paid, refunded, way of paying, Mollie's number |
| Every customer | Balance, points that do not count yet, next expiry, sign-in methods, message choices |
| All together | Order value, refunds, VAT per rate per quarter (for SC-012), points |
| Refusals | Hash of every customer in both shops |
| Pages | Every text and link of a block found back in the new page |
| Quiet | No mail, SMS, Telegram message, print, call to Mollie or statistic during the run |

The result names records by their old number only. It stays in the private folder; this repository learns "green" or "red".
