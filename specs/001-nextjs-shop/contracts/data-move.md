# Contract: Moving the Old Data

**Rules**: C13, C20, C36 | FR-074 to FR-081 | **Evening**: [switch-plan.md](../switch-plan.md)

The lead does this once, with small scripts. They are kept outside git, next to the private copies, and thrown away after day 8. Nothing of it is part of the shop.

## How

1. A copy of the old database and photos on the lead's own machine or the new server. Never in git, never in a message.
2. Empty databases for Medusa and Payload, with only their tables and the settings. Then what was **prepared** is taken over, see below.
3. The scripts read the copy and write through Medusa's and Payload's own functions in the order below, with every event, message, print job and call to another service switched off.
4. The comparison: counts, and per order total, VAT per rate, discount and refunds to the cent. One difference stops everything.
5. A mistake means: fix the script, empty, start again. Nothing is repaired by hand in the new database.

**What was prepared before the evening.** Each run starts from empty databases, also the real one. Without more care that would wipe what staff and owner set up beforehand. So there is always one **prepared shop**: the newest run that finished, which stays on in the mode `test`. The first is the result of the early run, where the keys and Google are filled in; the last is the result of the second rehearsal, where staff come in. From its database the scripts take over, always with the same encryption keys of the environment, because without those nothing can be read:

| Taken over | From | Written by |
| --- | --- | --- |
| Users with the same id, their sign-in identities with the password, and the factors and recovery codes of the second step | Medusa's `user` and `auth` tables | P30-T018 |
| `staff_member` and `staff_account`, joined with the staff of the old shop on the email address. The prepared row wins for role, name and "on"; nobody stands there twice | Module `staff` | P30-T018 |
| Google's lasting token and permissions (`google.refreshToken`, `google.permissions`), when they were connected again in the prepared shop. Otherwise they come from the old shop, see [evening.md](../../030-data-move/evening.md#the-connection-with-google). The mark in `permissions.fingerprint` is made again in every run | `setting`, group `google` | P30-T004 |
| New keys that the old shop does not have: Lettermint, `google.measurementSecret`, and the shop's VAT number. Also those of Bird and Postcode.eu, only when they are there: both parts stay switched off without a key (C45) | `setting`, groups `keys`, `google`, `company` | P30-T004 |

Everything else comes from the old shop. An own query compares the prepared rows with the new ones afterwards. The prepared database is put aside and kept until day 8. Both rehearsals practise this too: the first with the real keys and two invented members of staff, the second with what is there.

**Mollie's live key** comes from the old shop. The move writes it encrypted, and in the mode `test` no program may use it: the page refuses to *type* it there, and `mayLeave` refuses to *use* it. It counts from the moment the mode is `live`.

Two rehearsals and the real evening use the same scripts. Working on a copy of the live data waits for the owner's word; until then invented data is used.

## What goes where

| Order | Old | New |
| --- | --- | --- |
| 1 | Settings, opening hours, closed days | `setting`, `pickup_day`. See "Logos and social links". The moment at which somebody closed a day becomes `pickup_day.created_at` and `closed_at`. Keys are read inside the old shop, because they are locked with WordPress' own salts, and locked again in the new one |
| 2 | Photos with folders, logos, drawings | Payload `media` |
| 3 | Terms, categories, tags, dishes, prices, stock, deposits, preorders | Medusa products, `dish` module, `price_change` with the dates the backups show. See "Old dates stay". The link above related dishes (`fallbacks_fallback_related_link`) keeps all three values: title in `related_button`, url in `related_address`, as an address of the new site when it points to the shop itself, and target `_blank` in `related_new_tab` |
| 4 | Choice groups and their use per dish | `choices` module, products "Keuzes" |
| 5 | Packages | Products of the type "pakket" with the old number in `metadata.google_id`, `packages` module. Their old dates stay, too |
| 6 | Pages, articles, questions, quotes, menus, designs, redirects, old addresses, search titles | Payload |
| 7 | Customers, addresses, sign-in methods, message choices, allergens, saved dishes, preferred times | Medusa customers, `people` module. Passwords: the old hash with a small sign-in provider that checks it once and saves a new one. Google's account number per customer. Open undo links with their old hash. The billing address becomes the default address when the address book has none. Addresses are made one after the other in their old order, because the account shows them by their number; saved dishes get rising times in their old order, because `saved_dish` has no place. Allergens move with an empty time of consent; they keep warning, and P14 asks at the next account visit |
| 8 | Coupons with use per person | Promotions, `coupon_rule`, `coupon_use` |
| 9 | Orders with notes, history, origin, other collector, order key | Medusa orders with the old number and dates, `orders` module, line amounts from the old order, not calculated again. The old order key becomes the key of the private page. The mark `_mino_account_opt_in` is dropped, so nobody gets an account or a mail they do not expect. The origin moves as its kind; its detail only for orders of the last 90 days. States: see "Order states" in the plan of P30 |
| 10 | Payments, refunds, their numbers at Mollie | Medusa payments, `mollie_payment`, `cash_payment`, `refund_record`, `amount_row` |
| 11 | Points, also pending ones | `points_entry`; the balance per customer must be equal |
| 12 | Reviews, review requests, refusals, newsletter consent, open signups, stock alerts | `reviews`, `people`. A review may have no stars. For open signups the hash of `newsletter` followed by the whole old `mino_nieuwsbrief` code is stored, as `hashLinkCode` makes it, made inside the old shop, because the code is signed with WordPress' key. Refusals: the old hash, see `email_key` in data-model.md |
| 13 | Form requests | `requests`. See "Form requests and newsletter signups" |
| 14 | Staff, Telegram accounts and chats, action log | Medusa users, `staff`, `telegram` |
| 15 | Print stations and history | `printing`, with station id and key hash unchanged |
| 16 | "Already sent" marks of messages, prints and statistics | `message` and `outside_copy`, with the same keys the new shop would use |
| 17 | Receipts | `document` for orders of which a receipt can still be asked. The old shop stores no receipt: it makes one from the order each time. So the document is made from the moved order, with the old amounts |
| 18 | Counter of order numbers | Past the highest number of all posts and orders, plus 1,000: WordPress numbers both in one row, and the way back must never meet a used number |

**Nothing to move: refused measuring.** The old shop keeps that choice only in the visitor's own cookie `mino_consent`, not in its database. Someone who refuses only loses the measuring numbers of their orders there, and those orders move without them. The new shop reads the same cookie.

**Logos and social links.** The header and the footer show two different drawings, both files of the theme in `assets/images/logos/`:

| Old | New |
| --- | --- |
| Header: `mino-logo-header.webp`, without an edge. `mino-logo-600.webp` is the same drawing, larger | `company.logo` in Medusa, from `mino-logo-600.webp` |
| Footer: `mino-logo-footer-840.webp`, with its white edge | `largeLogo` of the Payload global `footer` |
| Icon `map-pin` of a row in `options_socials_socials` | `map` in `company.socials[].icon` |

An empty `largeLogo` shows the logo of the header.

**The short name of a category.** Whoever writes `metadata.home_name` writes the name of the category in `metadata.home_name_of` as well; without it the first new name does not empty the short name. A field that is empty in the old shop is left out of the `metadata`, not written as `null`: else `category-upkeep` writes the row again, and with it `updated_at`.

**The two legal texts** do not come from the old shop. They stand with the private scripts, in `write/legal`, and the move puts them into Payload once, as the rich text of the pages that the old shop chose for privacy and cookies (C57). The converter stands there too. From then on the owner edits them in Payload, and no release writes them again:

| In the file | In the text of the page |
| --- | --- |
| First paragraph, all in `<em>` | Stays the first paragraph, all in italics: the page shows it as the introduction |
| `<details>`, one or more in a row | One block `accordion` with `useQuestions` off and an item per `<details>`: `summary` is the question, the rest the answer. No title, text, photo or button |
| `<div data-block="cookie-list">` | Block `cookie-list` |
| `<div data-block="consent-switches">` | Block `consent-switches` with the anchor `toestemming`, to which the privacy page links |

Every row reports: read, written, skipped with the reason. Two customers with the same address in another spelling stop the move and are reported.

### Fields that are easy to miss

Found by the check of every line (L017). Each has its place here, and its writer in the tasks of P30.

| In the old shop | In the new shop | Rule |
| --- | --- | --- |
| Allergens and linked ingredient of a choice (`options_<n>_allergens`, `options_<n>_ingredient`) | The link between `choice` and `dish_term` | Without it a customer gets no warning for that choice. Compared per choice |
| "Off until tomorrow" of a dish or choice, `_mino_availability_pause_<key>` with token, end and version | `off_until` of `dish_details` or `choice` | Only when the old shop would switch it on again itself: it is still off, its stock is not counted, and a choice still has the name of then. Otherwise it stays off without an end. The old shop has no such pause per dish and choice, and keeps no person, so `off_by` stays empty |
| Closed or not, `is_handled` | `form_request.closed_at` | The old shop has no moment of closing. It gets the moment of the last change (`updated_at`), which is never before the closing. When that is missing too: the day of the move. So the clean-up of one year never deletes a request too early |
| Page a request was sent from, `source_url` | `form_request.page` | Only the path, without `?` and what follows |
| `_mino_ready_dispatched` | `message` with the key `order:<id>:order_ready` | See "Messages the old shop already sent" |
| `_mino_printed_at`, `_mino_print_pending` | Nothing of their own | The prints of row 15 say it already |
| `_mino_ga_order_placed_sent`, `_mino_ga_purchase_sent` | `outside_copy`, service `google_analytics`, subject `<id>:order_placed` or `<id>:purchase`, with `sent_at` | Must be there before the jobs start: `outside-copies` looks 3 days back and would count the order twice |
| `_mino_algolia_conversion_sent` | `outside_copy`, service `algolia_orders`, subject `<id>`, with `sent_at` | The same |
| `_mino_ga_client_id`, `_mino_ga_session_id`, `_mino_ga_consent`, `_mino_algolia_user_token`, `_mino_algolia_measuring_allowed`, `_mino_algolia_attribution` | `order_record.measuring` | Only of the last 90 days. The Algolia token and clicks only when measuring was allowed. Without these an order that is open on the evening is not counted when it is picked up |
| `_mino_loyalty_managed`, `_mino_loyalty_erased` | No field | Orders that the old shop gave no points may not earn them later. `expire-points` checks each night every order that changed in the last 7 days, also by `updated_at` of `refund_record`. So that date gets the old day of the refund. The comparison runs that check on the moved orders and expects no new entry |
| `_mino_bulk_closed` | `order_record.handed_over_together` | Such an order gets no review request |
| `_mino_pickup_notes` | `order_note` with `from_customer` | The note the customer wrote at the checkout |
| `_mino_option_stock_review` | No field | An open order that has it stops the move and is named: someone checks the stock of its choices in the old shop first. On an old order it is dropped |
| `_mino_account_link_pending` | No field | Dropped, as `_mino_account_opt_in` |
| `_mino_auto_refunded` | No field | The refund itself moves with row 10 |
| Answer of the shop, a comment below the review | `review.answer`, `answered_at` | More than one answer stands below each other |
| Stock alert: confirmed, sent, stopped | `stock_alert.confirmed_at`, `sent_at`, `stopped_at` | An alert that was sent or stopped is never sent again |
| Addresses in printed QR codes | The redirects and former addresses of row 6 | See "Addresses on printed QR codes" |

**What the new shop does not have.** The public pages show none of these three, but a hidden dish or a choice that is off can still have one. The move stops, names the record and goes on only with a written decision.

| Found | Decision |
| --- | --- |
| A choice with a surcharge below zero, also as its own price at one dish | Its new price, zero or more |
| A dish with its reviews switched off | Reviews are open |
| A tag with an own description that is not the shop's own sentence | The text is dropped |

### Search texts and redirects

| Old | New, in Payload |
| --- | --- |
| Search title and description of a page or article | `meta.title`, `meta.description` of `pages`, `articles` |
| Search title and description of a topic of the knowledge base | `meta.title`, `meta.description` of `topics` |
| "noindex" set by hand at a page, article or topic | `meta.outOfGoogle: true`. Not for cart, checkout, account and the menu board: those are kept out by the site itself |
| A redirect with 301 or 308 | `redirects`, `type: '308'` |
| A redirect with 302, 303 or 307 | `redirects`, `type: '307'` |
| An address that answers 410 | `redirects`, `to: { type: 'gone' }`, without `type` |
| An address that answers 404 by a rule | Nothing: the new site does that by itself |

A redirect that goes through another one is temporary when one of the two is.

### Addresses on printed QR codes

Printed once and spread, so they must work as long as a bag or flyer is around. The list is `content/qr-codes/2026-10-27/qr-codes.csv`, with the pictures beside it. All six open `/welkom/`, each with `utm_source=qr`, `utm_campaign=welkom` and its own `utm_medium`:

| Printed on | `utm_medium` |
| --- | --- |
| Bag for delivery through Thuisbezorgd | `tas-thuisbezorgd` |
| Bag for pickup | `tas-afhalen` |
| Counter | `toonbank` |
| Pizza box | `pizzadoos` |
| Window poster | `raamposter` |
| Flyer | `flyer` |

- `/welkom/` moves as the page chosen at "Welkomstpagina" and keeps its address. If the owner renames it, the redirect made by itself must keep the part behind `?`, or orders lose where they came from.
- The menu design with the folded card has a QR code too. It is drawn from the setting for the delivery address and opens another website, so nothing moves for it. Receipts carry no QR code.
- No redirect of the old shop is for a printed code. The two tagged links of the Google profile open `/` and `/menu/`; they are links, not printed.
- `tests/e2e/findability/addresses.json` has the six with the source `printed_codes`.

### Staff who are a customer too

Nothing of them stays behind. A member of staff who also has something as a customer becomes a customer beside the staff account, moved like every other one, with the same old password. "Something" is: an order, a points entry, a saved dish, an address in the address book, the newsletter choice, a Google sign-in, allergens, or a preferred pickup time. Staff without any of that get no customer account. The report names the number of each one, and why.

### Ordinary old cases with an agreed result

| In the old shop | In the new shop |
| --- | --- |
| A code that is deleted or in the bin, used in an order | The order keeps its discount. The use does not move, because there is no code to count it for |
| Points of an erased customer, which have no owner any more | Do not move. The report gives their number and their sum |
| Paid in the shop, picked up, and refunded later | Paid and refunded. That it was picked up follows from the day of completion, its history, or points that were earned |
| Never paid, and yet with a refund | No money went back, so the refund does not move, and the report names it. When the order is still open, the move stops for a decision |
| A payment that Mollie does not know | Counts as expired, but only when the same key did answer for another payment |
| Paid in a way that does not exist any more | A decision says "cash" or "online"; the payment stands there without the name of a method |
| A number of Mollie that begins with `ord_` | The number of its payment (`tr_`) when the order has it. Without it a refund goes by hand |
| An address in another country | Moves with that country |
| An open order with a dish that was never taken off the stock | The order holds its pieces, so that many fewer are free than the old shop showed |
| A refund without lines | Its VAT is divided over the rates in proportion to what was left of the order. The report names it |

### Old dates stay

The sitemap and the menu give Google `updatedAt` of each dish, package and category (P25-T014). It is the newest of the dates below, so one row with the day of the move makes everything look changed. Every program that saves a row also sets its date. So these dates are written as the very last step, with one plain SQL statement per table, after photos, links, prices and choice groups:

| Date in the new shop | Filled with |
| --- | --- |
| `product.updated_at` of dishes and packages | `post_modified_gmt` of the old product or package |
| `product_category.updated_at` | WordPress keeps no date of a category: the newest old date of its dishes, or the oldest date of all dishes when it has none |
| `updated_at` of terms, choice groups, choices, their use per dish, and the dishes in a package | The old date of the group or package they came from. When the old shop has none: the oldest date of the dishes that use them |
| `valid_from` and `valid_to` of a price | The real days of the change, as in row 3. When the start is not known: the old date of the dish, never the day of the move |
| `catalogue_version.saved_at` | The move leaves no version with the day of the move: a version it makes gets the old date of its dish or package |
| `refund_record.updated_at` | The day of the refund. With the day of the move the nightly check of points takes every refunded old order for a changed one |
| `updatedAt` of pages and articles in Payload | `post_modified_gmt`, for the same reason |
| `updatedAt` of the global `packages-page` in Payload | The newest old date of the packages; the sitemap uses it for `/pakketten/` |

The comparison reads `GET /menu` and `/sitemap.xml` afterwards. No date may be later than the newest old one; one that is stops the move, as every other difference.

### Messages the old shop already sent

The job `reminders` and the job `order-alerts` look at every order that is still to come, also a moved one. They send nothing when a row with their key is in `message`. So P30 writes a row, with state `sent`, for each mark at an open order. `<id>` is the id of the order in Medusa.

| Mark in the old shop | `key` | `kind`, `channel`, `place` |
| --- | --- | --- |
| `_mino_pickup_reminder_sent` | `order:<id>:order_reminder:first` | `order_reminder`, `email`, none |
| `_mino_staff_prep_alerted` | `alert:order_due:<id>:dashboard` | `order_due`, `dashboard`, `dashboard` |
| `_mino_staff_overdue_alerted` | `alert:order_overdue:<id>:<start of the pickup time, as toISOString() writes it>:dashboard` | `order_overdue`, `dashboard`, `dashboard` |

`subject` is `order:<id>`; `sent_at` and `due_at` are the moment in the mark; `values`, `receiver` and `person` stay empty. When the action log moves too, and it has an `order.move` of this order with `newStart` more than 4 hours after its own time (60 minutes for `order_due`), the id of the last such row stands in the place of `first`, and between `<id>` and `dashboard` for `order_due`. No row is needed for review requests: `send-review-requests` leaves an order without a row in `review_request` alone when it has `metadata.old_id`.

### Marks that were already sent

Each mark of the old shop gets the row the new shop itself would have made, with the same key, so nothing goes out twice. `<id>` is the id of the moved order in Medusa. A row in `message` has the state `sent`, the old moment in `sent_at` and no receiver; a row in `outside_copy` has `sent_at` and no next attempt. Where the old shop keeps only yes, the moment is the one on which the order was placed.

| Mark in the old shop | Row in the new shop | Key or subject | Made in the new shop by |
| --- | --- | --- | --- |
| `_mino_pickup_reminder_sent` | `message`, `order_reminder` | `order:<id>:order_reminder:first`; for an order that was moved more than 4 hours ahead, the id of that line in the log in place of `first` | `order-messages/send-reminders.ts` |
| `_mino_ready_dispatched` | `message`, `order_ready` | `order:<id>:order_ready`; for an order that was ready, went back and was ready again, `order:<id>:order_ready:<id of the change just before it>` | `orders/complete-ready.ts` |
| `_mino_staff_prep_alerted` | `message`, `order_due` | `alert:order_due:<id>:dashboard`; for one that was moved more than 60 minutes ahead `alert:order_due:<id>:<that line in the log>:dashboard` | `jobs/order-alerts.ts` |
| `_mino_staff_overdue_alerted` | `message`, `order_overdue` | `alert:order_overdue:<id>:<start of the pickup time in UTC, as 2026-12-26T16:00:00.000Z>:dashboard` | `jobs/order-alerts.ts` |
| `_mino_review_request_outcome` = `sent` | `message`, `review_request`, and `review_request` of the order | `order:<id>:review_request` | `review-requests/send-review-requests.ts` |
| `_mino_ga_order_placed_sent` | `outside_copy`, `google_analytics` | `<id>:order_placed` | `measuring/send-order-event.ts` |
| `_mino_ga_purchase_sent` | `outside_copy`, `google_analytics` | `<id>:purchase` | `measuring/send-order-event.ts` |
| `_mino_algolia_conversion_sent` | `outside_copy`, `algolia_orders` | `<id>` | `measuring/send-algolia-order.ts` |
| `_mino_printed_at`, `_mino_print_pending` | None: the prints of row 15 say it | | |

For the two alerts the row of the dashboard is enough: the job looks only for that one before it tells Telegram and the mailbox.

### Form requests and newsletter signups

The new shop compares these fields with new forms (P22), so P30 fills them for every moved request:

| Field | Filled with |
| --- | --- |
| `repeat_key` | `personKeys` of `lib/person-key.ts`: the phone number for `catering`, the email address for `contact` and `newsletter`. Without it an address that signed up before counts as new |
| `email`, `phone` | The address without spaces and in small letters; the number through `cleanPhone`. Also from fields that are no longer asked, so a person is found by them |
| `answers` | Under the new `name` of the field. A field that only old requests have keeps its old number as name, such as `"3"`; `RequestForms` has its label |
| `created_at`, `last_touched_at` | The moments of the old shop |

Every newsletter request gets its row in `newsletter_signup` with the state of the old shop, also the ones that ended. An invitation of an account that was not confirmed yet becomes a signup without a request. The subject of every moved `newsletter` link is the id of its signup, and its `code_hash` is made with `hashLinkCode('newsletter', <whole old code>)`. No event is written for a moved request, because the job `newsletter-signups` takes a request with a fresh event and without a signup for a lost one, and would send a mail.

## What was learned with invented orders

60 old orders in, 10 new ones back, both run twice from empty: every total, VAT amount and refund equal to the cent, no mail sent.

- **Number:** Medusa's order module gets the option `generateCustomDisplayId` that returns the given `custom_display_id`. Without it the number reads back empty; the comparison checks this for every order.
- **Tax day:** `amount_row` gets the tax day that today's rule gives: the day of ordering.
- **VAT:** Medusa calculates VAT again when it reads an order. With the plain rate of 9% or 21%, 10 of 41 ordinary orders differed by a cent, and all 19 with a package discount differed. So the tax line gets the exact rate (old VAT divided by the amount without VAT), and the real rate and the old cents in its `data`. Our reports use `amount_row`.
- **Another collector:** name and phone of somebody else who collects go to `metadata.collector` (`{ name, phone }`) on the shipping address of the order. The address itself holds the customer.
- **Refunded orders:** Medusa lowers an order's total after a refund. The comparison therefore counts the refund back.
- **Received:** `order_record.received_at` is filled for every old order that the old shop received, also when it was cancelled later: the moment it was paid, or placed when it was to be paid in the shop. Without it a cancelled order is missing in "Totaal" of the reports, because it then looks like one that was never received. It stays empty for an order that was never paid and never received.
- **Payments:** written straight as payment, capture and refund records, so no provider is called.
- **Passwords:** the old password works once and is then replaced by a new hash. A password that the old shop made by itself (`default_password_nag` of the user is on) does not move: nobody knows it, and with it the customer would be asked to replace a password they never had.
- **Confirmed address:** `customer_profile.confirmed_email` gets the address in small letters only when all three are true: `mino_confirmed_email` of the user is the same as the user's present address, no password moves with the account, and no Google connection moves with it. In every other case it stays empty. The old shop left a password and a Google connection alone when an address was confirmed, so its mark does not say that they belong to the owner of the address. The first link by mail then removes both and ends every session (P14, scenarios 12 and 13).
- **Number of a customer in the old shop:** goes to `metadata.old_customer_number` of the customer in Medusa. `erase-person` (P21) copies it to `privacy_request.old_customer_number` before the customer goes, because the way back finds the person in the old shop with it. A customer without this number is found there by `email_key` or `phone_key` only.
- **Google accounts of customers:** one sign-in identity per connection, with the provider `google`, Google's account number as `entity_id`, `customer_id` in `app_metadata`. `user_metadata` stays empty: the old shop does not keep which address Google had confirmed. So the connection works until a link confirms the customer's address for the first time, and is removed then (P14).
- **Back to WooCommerce:** all order hooks are switched off during the script, also the one that counts sales per dish (`ProductSales`), or dishes get wrong sales numbers.

The scripts of this try-out are with the private copies, as a start.

## Open orders on the evening

Orders that are not finished also get their pickup booking, stock, coupon use, state and, if they are not paid, their payment at Mollie with a Medusa session, so they can be paid, refunded and handed over in the new shop.

## Going back

For 7 days a second small script can write everything that changed in the new shop to the old one, with the same numbers and with its mails off. It is rehearsed with the move.

| Written back | How it is found |
| --- | --- |
| New orders, payments, refunds, points, coupon use, refusals, requests, customers, and changed states of older orders | By number; what is there already is not written twice |
| Newsletter signups and who stopped, reviews with their answer | By `old_id`, or new |
| Prices, offers, stock numbers and what is off | Every dish and choice by `old_id`, compared with the old shop |
| Closed days and days with other hours, opening hours, and ordering on or off | Per day |
| Every erasing that was finished | Each done `privacy_request` of the kind `erase` is done again in the old shop, first of all. The request keeps the old customer number, `email_key` and `phone_key`; these find the person, because name and address are gone in the new shop |

Not written back, and named in the report: changed texts and photos of pages and dishes, packages, choice groups and other settings. The owner gets that list and decides before going back.

## After the switch

The readable copy of the old order and tax data, with the comparison, goes to the owner's own storage for the legal period (FR-080): locked, in the bucket at Backblaze and on the owner's Mac, see [the kept copy](../../030-data-move/plan.md#the-kept-copy). Then the working copies are deleted, on the owner's word.
