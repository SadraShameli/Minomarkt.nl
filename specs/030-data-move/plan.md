# Plan: P30 Moving the Data

**Spec**: [spec.md](spec.md) | **Contract**: [data-move.md](../001-nextjs-shop/contracts/data-move.md) | **Evening**: [switch-plan.md](../001-nextjs-shop/switch-plan.md)

## Files

| Where | What |
| --- | --- |
| Private folder, outside git | `copy/` (database and photos of the old shop), `export/`, `write/`, `compare/`, `back/`, `reports/`, `evening-private.md`. Thrown away after day 8, on the owner's word |
| This folder | `evening.md` (every step of switch-plan.md with command, measured time and how good looks), `emergency-changes.md`, `inventory-check.md`. No name, address, number of customers or amount |
| `.github/workflows/deploy-theme.yml` | One change on the evening: no start by a push any more |

Nothing in `shop/`. The private examples of the first try-out are the start; they are read again before use, because they knew only orders, customers, dishes by name and points.

## What is used

| Need | Used | Source |
| --- | --- | --- |
| Reading the old shop | WordPress' and WooCommerce's own functions through WP-CLI, inside a copy of the old shop, so formats and keys are read by the code that wrote them | Private example; "Data move" in research.md |
| Writing shop data | Medusa's own services, started with `medusa exec`. They keep a given date and call no provider | data-move.md, "What was learned" |
| Writing pages | Payload's own functions in a script, and WordPress' own block reader for the texts | research.md, section 4 |
| Catalogue | Medusa's official WooCommerce guide as the pattern | research.md, section 4 |
| Order counter | PostgreSQL's own sequence | Private example |
| Old numbers | Option `generateCustomDisplayId` of Medusa's order module | data-move.md |
| Empty start | A PostgreSQL template database with only tables and settings | Private example |

Refused, with numbers, in research.md: ready migrators with 1 star to 67 downloads.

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
| The prepared databases | Put aside on the evening, and deleted on day 8 |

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
| 18 | Highest number over orders and all other posts, because WordPress gives both from one row of numbers | Plus 1,000, so the way back never meets a used number |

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

## The evening

The steps, their order, their times and what happens when one fails stand once, in [switch-plan.md](../001-nextjs-shop/switch-plan.md). `evening.md` has the same 24 numbers and gives each its command, the measured time from both rehearsals and how it looks when it is right. The version with addresses is private.

- **Closing the old shop** follows the pattern of `deployment/restore-database.sh`: the closed page with an end time far away, **and** the file that stops WP-CLI jobs, because the closed page alone does not stop them. Then wait until running jobs have ended. This is steps 4 and 5. The closed page gets a text with the hour at which ordering opens. It gives 503 to Mollie too.
- **The old deploy must not open it again.** `deploy-theme.yml` opens the shop at its end, and starts by every push to `release` outside the ignored folders. In step 2, before anything closes, its start by a push is taken out; the button stays until day 8. That change is in `.github/`, which starts no deploy.
- **Only one shop acts** (FR-078): jobs, mail, Telegram's connection, Brevo's messages and the printer's address are off in one before they go on in the other. Mollie needs no change, because the address stays the same.

- **From `test` to `live`** is steps 12 to 14, with the first release of P29-T016 in the middle. The rehearsals do the same and leave the mode on `test`, because a copy of real data may never run in `live` (FR-086). That the change itself works is seen in the final round, with invented data.
- **The first order is the owner's** (step 20), through the real checkout, with the pass of P28-T043.
- **Merchant Center** is disconnected from the old plugin in step 17. The way back connects it again.

## Way back

The three ways back, with their steps and times, stand in [switch-plan.md](../001-nextjs-shop/switch-plan.md#way-back). The script here is for the third, and for step 4 of the second: there it runs while the old shop is open, only for what visitors left between steps 16 and 22 (requests, signups and stops, new accounts, changed details, reviews, erasings), without orders.

It starts with the people who were erased. The new shop has no name or address of them any more. So a done `privacy_request` of the kind `erase` keeps three things that name nobody: the customer's number in the old shop, `email_key` and `phone_key`. The number names the record in the old shop. For a guest, and for orders without an account, the keyed hash finds it: the script makes the same hash of every address and number in the old shop and compares. Then the old shop's own erasing does the work.

After that the script reads the new shop and writes to the old one: customers, orders with the same numbers, payments, refunds, points, coupon use, refusals, requests, changed states of older orders, stock, prices and offers, what is off, closed days and days with other hours, opening hours, newsletter signups with their state, and reviews with their answer. What does not come along (texts, photos, packages, choice groups, other settings) it lists for the owner. All order hooks of WooCommerce are off, also the one that counts sales per dish. Customers with a new password get a link. The same comparison runs the other way. After day 7 going back is over; on day 8 the old deploy file goes, on the owner's word.

## The kept copy

For the legal period (C20): per year one table file with orders, lines, VAT, discounts, refunds and payments, the receipts, the result of the comparison, and a page that explains each column. Names and contact details stand in a separate file with the order number, so a request to erase can be done there without touching amounts. It is locked with a passphrase of the owner and stands at two places of the owner, apart from the old hosting.

- **Places (C47, no second server):** the folder `oude-winkel` in the bucket at Backblaze that Dokploy's backup uses already, and the owner's own Mac. The files are locked on the Mac before they go anywhere, so Backblaze and the server only ever hold what they cannot read.
- **Form:** per year two encrypted disk images of macOS (AES-256): `bedragen-<year>` without a name, and `namen-<year>`. A Mac opens them by itself, with only the passphrase. Inside are tables for Excel or Numbers and the receipts as one page for the browser, made from the moved orders.
- **Who:** only the owner. The passphrase stands in the owner's password manager and nowhere else: not in Dokploy, not on the server, not with an agent. The bookkeeper or the tax office gets the amounts of the year they ask for.
- **How long:** 7 years from the end of the year in which something last happened with the order (C20). Each year is its own pair of files, so the owner throws one pair away every January, at both places.
- **Erasing:** the dashboard names the numbers of the old orders of an erased person. The owner empties those lines in `namen-<year>`, locks it again and replaces it at both places. The bucket keeps no old versions.
- **Made** after the switch, from the exports of that evening, and only when the comparison of that evening has no difference.

## Limits and faults

| Fault | Handling |
| --- | --- |
| A run is too slow for the evening | Photos are copied days before, and on the evening only new ones; the first rehearsal measures every step |
| Old shop unreachable while copying | Nothing has changed yet: open again and choose another evening |
| Address records take long | The waiting time is lowered days before; the old server keeps answering 503 |
| Two shops send at once | The list "only one shop acts" is checked by two people reading along |
| The first release on the new server fails | It stops the four programs. No visitor has seen them; once more, or way back 1 |
| Staff cannot sign in after the move | The takeover is checked by its own query in step 8, and the owner signs in at step 14, before any visitor comes |
| Private data on a computer | Disk encryption, no cloud folder, no message; deleted after day 8 |

## Constraints that this part must show

| Constraint | Where |
| --- | --- |
| C12, SC-010 | "The evening" |
| C13, FR-074 | The table "What moves" covers all 19 lines; T004 to T021 |
| C16 | `emergency-changes.md` |
| C27 | Every step on live data, the server or address records waits for the owner's word |
| C34 | Settings are compared with "Live values" of the inventory |
| C36, C37 | No program, screen or test in the shop; the early run and the two rehearsals are the proof |
