# Contract: Staff, Dashboard and Telegram

## Who gets in

- Staff sign in at Medusa's dashboard on its own address, with a password and a second step. What is open from the internet on that address is in [machine-addresses.md](machine-addresses.md).
- **One check for every channel.** `requireStaff(scope, auth, action?)` in `modules/staff` reads the person, the role and "on" from the database at every request, never from the token. So a removed person or a changed role counts at the next click. Telegram and Payload use the same function.
- Without a second step a staff member reaches only the page that sets it up. Switching it off is refused; when a phone is lost, the owner resets it, and the person sets up a new one at the next sign-in.
- Medusa keeps an old session alive after a role change or removal, so our check stores the moment of that change in `sessions_valid_after` and refuses every older session and token.
- Payload's admin accepts this sign-in ([content.md](content.md)).

## Closed unless on the list

A middleware refuses every address that is not in the table `ADMIN_RULES`: method, address, role, and what happens. A new address of a Medusa update or plugin is therefore closed until someone adds it. Each part has one file with its rows in `api/rules/`; the full table of Medusa's own addresses is in the plan of P03.

| Medusa's own addresses | Staff | Owner |
| --- | --- | --- |
| Setting up: `users/me`, `feature-flags`, `plugins`, `modules`, `layouts/:zone/configuration` | Read, also without a second step. Own name: write | Same |
| `GET /admin/stores` | Read, also without a second step: Medusa's menu stops with an error without it, before anyone reaches the page that sets the step up | Same |
| `DELETE /auth/mfa/factors/:id` | Only a second step of their own that was never finished: Medusa's page removes that one before it starts again. One that is on: refused | Same |
| `POST /admin/invites/accept` | Open to an invited person | |
| `GET /admin/stores/:id` | Read | Read |
| Orders: list, one, changes, preview | Read | Read |
| Every export and import of Medusa itself: orders, products, customers | Refused | Refused. Medusa writes such a file with its File Module. We set up none, and the one it then takes by itself puts the file under `/static`, open to anyone who knows the name (read in `local-file.js` and `express-loader.js`). Their buttons are hidden. The order export is on the page "Cijfers" (P19), dishes on the list of dishes (P10), a person on "Klantgegevens" (P21) |
| Orders: cancel | Replaced | Replaced |
| Orders: complete, archive, transfer, credit lines, line items, fulfilments, payment sessions | Refused | Refused |
| Order edits and draft orders | Refused | Refused; the page "Bestelling invoeren" uses our workflows |
| Payments: refund | Refused | Replaced |
| Payments: capture; payment collections: mark as paid; returns, exchanges, claims, return reasons | Refused | Refused |
| Payments, refund reasons | Refused | Read |
| Products, variants, categories, tags, options | Read | Read and write. The route refuses to publish a dish without a VAT rate (FR-008) |
| Product types | Read | Read |
| Price lists | Refused | Read and write in Medusa's own screens, called "Aanbiedingen" (P10). The addresses that write are P10's routes on the same address: they run `set-offer`, so overlap, "was" price and price history are always right |
| Stock, reservations | Read | Stock: read and write. Reservations: read |
| Promotions, campaigns | Refused | Read, in Medusa's own pages, called "Kortingscodes", which P21 fills with widgets. Its plan shows per screen why Medusa's form cannot be used. `POST /admin/promotions` and `POST` and `DELETE /admin/promotions/:id` are P21's routes: they run `save-coupon`, so Medusa's own limits stay empty (M15). Rules and campaigns: refused |
| Customers, addresses, customer groups | Read | Read. Create, change and delete are replaced by `correct-customer` and `erase-person`, or refused |
| Users, invites | Refused, except the own profile | Read. Inviting, changing and removing are replaced, together with our role |
| Regions, tax regions and rates, sales channels, locations, shipping options and profiles, price preferences, API keys, currencies | Refused | Read. Percentages change through our tax page |
| Uploads | Refused | Refused: photos are in Payload |
| Notifications, workflow runs, search indexes | Refused | Read |
| Everything else: roles, audit logs, translations, gift cards, store credit, and what comes later | Refused | Refused |

"Replaced" means that our own route stands on the same address. **It starts nothing without our confirmation**: without a code it answers `needs_confirmation` with a text that points to our button. Medusa's own buttons for it are hidden for both roles. So M11 holds, also for someone who calls the address by hand.

Buttons and menu items that a role may not use are hidden in the dashboard; hiding is never the protection. Medusa stores one default layout per page and not per role, so P03 answers `GET /admin/layouts/:zone/configuration` itself with one layout per role, and refuses to save another. On the order page the ten sections of Medusa that the plan of P16 names are hidden for both roles.

## Staff actions

Every row of the inventory's "Staff actions", and the ones that the requirements add. Each has one `StaffAction`, one workflow and one address under `/admin/shop`. "Confirm" uses a code from the table `confirmation` that works once, for 5 minutes. "Part" builds the address; the maker of each workflow is in [workflows.md](workflows.md).

| Action | `StaffAction` | Role | Confirm | Address | Workflow | Telegram | Part |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Switch a dish or choice on or off | `availability.set` | Staff | No | `POST /availability` | `set-availability` | Yes | P10 |
| Empty the caches | `system.refresh` | Owner | Yes | `POST /system/refresh` | `refresh-site` | Yes | P28 |
| Restart the programs, for a key that counts only then | `system.restart` | Owner | Yes | `POST /system/restart` | `restart` | No | P28 |
| Run one job once, also while all jobs are stopped | `job.run` | Owner | Yes | None: the command `jobs run` | None | No | P28 |
| Refresh the Telegram command list | `telegram.commands` | Owner | No | `POST /telegram/commands` | `telegram-setup` | Yes | P17 |
| Refresh the Telegram connection | `telegram.connect` | Owner | No | `POST /telegram/connect` | `telegram-setup` | Yes | P17 |
| Make a coupon, change it, switch it on again | `coupon.make` | Owner | Yes | `POST /coupons`, `/coupons/:id` | `save-coupon` | Yes, making | P21 |
| Switch off a coupon | `coupon.stop` | Owner | Yes | `POST /coupons/:id/stop` | `save-coupon` | Yes | P21 |
| Delete a coupon that was never used | `coupon.remove` | Owner | Yes | `DELETE /coupons/:id` | `save-coupon` | No | P21 |
| Change a form request | `request.handle` | Owner | Yes | `POST /requests/:id`, `/requests/many` | `handle-request` | Yes | P22 |
| Correct points | `points.correct` | Owner | Yes | `POST /customers/:id/points` | `correct-points` | Yes | P21 |
| Cancel an order, with refund | `order.cancel` | Staff | Yes | `POST /orders/:id/cancel` | `cancel-order` | Yes | P16 |
| Delay an order by 15 minutes | `order.delay` | Staff | No | `POST /orders/:id/delay` | `delay-order` | Yes | P16 |
| Add an order note | `order.note` | Staff | No | `POST /orders/:id/notes` | `add-note` | Yes | P16 |
| Change the order status | `order.step` | Staff | No | `POST /orders/:id/step` | `start-preparing`, `make-ready`, `hand-over`, `not-picked-up` | Yes | P16 |
| Change the status of several orders at once: preparing, ready or not picked up | `order.step_many` | Staff | Yes | `POST /orders/steps` | Per order: `start-preparing`, `make-ready`, `not-picked-up` | No | P16 |
| Put a wrong step right | `order.correct_step` | Owner | Yes, with a reason | `POST /orders/:id/correct-step` | `correct-step` | No | P16 |
| Cancel several orders at once, with refund | `order.cancel_many` | Staff | Yes: the number of orders and the total that goes back | `POST /orders/cancel` | `cancel-order`, per order | No | P16 |
| Mark several orders picked up | `order.hand_over_many` | Staff | Yes | `POST /orders/hand-over` | `hand-over` | Yes | P16 |
| Close a pickup day | `pickup.close` | Owner | Yes | `POST /pickup/days/:day/close` | `close-day` | Yes | P16 |
| Reopen a pickup day | `pickup.reopen` | Owner | Yes | `POST /pickup/days/:day/reopen` | `reopen-day` | Yes | P16 |
| Give a day other hours | `pickup.hours` | Owner | When orders fall outside the new hours | `POST /pickup/days/:day/hours` | `set-day-hours` | No | P28 |
| Move an order to another time | `order.move` | Owner | Yes, once more for a full time | `POST /orders/:id/move` | `move-order` | Yes | P16 |
| Print a receipt again | `print.again` | Staff | No | `POST /printing/jobs` | `print-receipt` | Yes | P18 |
| Download a receipt or an invoice | `receipt.download` | Staff | No | `GET /orders/:id/receipt`, `POST /orders/:id/invoice` | `make-document` | Yes, the receipt | P18 |
| Download sales figures | `figures.download` | Staff | No | `GET /figures/file` | `make-report` | Yes | P19 |
| See sales over a chosen period | `figures.period` | Owner | No | `GET /figures` with another period than today, `/figures/owner`, `/figures/standard/:name` | `make-report` | Yes | P19 |
| Refund one dish or an amount | `order.refund` | Owner | Yes | `POST /orders/:id/refund/preview`, `/orders/:id/refund` | `refund-order`, `refund-by-hand` | No | P16 |
| Enter an order by hand | `order.enter` | Owner | Yes, not for the preview | `POST /orders/preview`, `/orders` | `enter-order` | No | P16 |
| Change an order by hand | `order.change` | Owner | Yes | `POST /orders/:id/change/preview`, `/orders/:id/change` | `change-order`, `change-contact` | No | P16 |
| Download the tax report | `tax.download` | Owner | No | `GET /tax/file` | `make-tax-report` | No | P19 |
| Change a VAT percentage from a chosen day | `tax.rate` | Owner | Yes | `POST /tax/rates` | `set-vat-rate` | No | P19 |
| Find or download the data of a customer or guest | `person.export` | Staff | No | `POST /people/find`, `/people/export` | `export-person` | No | P21 |
| See personal data of one person, order or request | `person.view` | Staff | No | Every address with "view" below | None; one log row per person, subject and 10 minutes | Yes | P03 |
| Erase the data of a customer or guest | `person.erase` | Staff | Yes | `POST /people/erase` | `erase-person` | No | P21 |
| Stop or restart online ordering | `ordering.switch` | Owner | Yes | `POST /ordering` | `stop-ordering`, `start-ordering` | No | P28 |
| Open ordering for one own test order, while it is off for everyone else | `ordering.pass` | Owner | Yes | `POST /ordering/pass` | `make-order-pass` | No | P28 |
| Measure slow pages: start, stop, remove | `speed.measure` | Owner | Only removing | `POST /speed/start`, `/speed/stop`, `DELETE /speed/:id`, `DELETE /speed/all` for all of them | The functions of P29 in [between-parts.md](between-parts.md#from-other-parts) | No | P28 |
| Send an order mail again, or a note to the customer | `order.mail` | Staff | No | `POST /orders/:id/messages` | `send-order-message` | No | P20 |
| Try a message again that keeps failing | `message.retry` | Owner | No | `POST /messages/:id/retry` | `retry-message` | No | P28 |
| Approve or answer a review | `review.handle` | Owner | No | `POST /reviews/:id` | `approve-review`, `answer-review` | No | P21 |
| Correct an account and its addresses, send a password link, sign out everywhere, release a blocked email address | `customer.correct` | Owner | Yes | `POST /customers/:id`, `/customers/:id/password-link`, `/customers/:id/sign-out`, `/customers/:id/address-block`, `/customers/:id/addresses`; `POST` and `DELETE /customers/:id/addresses/:address` | `correct-customer`, `send-password-link`, `sign-out-everywhere`, `release-address` | No | P21 |
| Put a guest's order on an account | `customer.claim` | Owner | Yes, with the points that come along | `POST /customers/:id/orders` | `claim-orders` | No | P21 |
| Set stock numbers | `dish.stock` | Owner | No | `POST /dishes/:id/stock` | `set-dish-stock` | No | P10 |
| Change a choice for one dish | `dish.choice` | Owner | No | `POST /dishes/:id/choices` | `save-dish-choices` | No | P10 |
| Change anything else in the catalogue | `catalogue.edit` | Owner | When a dish is published whose allergens were not checked, and when a new price ends an offer | "Catalogue" below | "Dishes" in workflows.md | No | P10 |
| Pair or withdraw a printer station | `print.station` | Owner | Yes | `POST /printing/stations`, `/printing/stations/:id/revoke` | `save-station` | No | P18 |
| Release, retry or cancel a print job | `print.job` | Staff | Only when uncertain | `POST /printing/jobs/:id/release`, `/printing/jobs/:id/retry`, `/printing/jobs/:id/cancel` | `handle-print-job` | No | P18 |
| Add, change or remove staff; new link, password link, reset of the second step | `staff.change` | Owner | Yes | `POST /staff`, `POST` and `DELETE /staff/:id`, `POST /staff/:id/invite`, `/staff/:id/password-link`, `/staff/:id/second-step` | `invite-staff`, `save-staff`, `remove-staff`, `reset-second-step` | No | P28 |
| Change a setting, or put an earlier version back | `settings.change` | Owner | Only where the page warns | `POST /settings/:group`, `/settings/:group/versions/:id/restore` | `save-settings`, `restore-settings` | No | P03 |
| Connect Google | `google.connect` | Owner | No | `POST /google/connect` | `start-google-connection`, `finish-google-connection` | No | P27 |
| See or download the action log | `log.view` | Owner | No | `GET /log`, `/log/file` | None | Yes, seeing | P28 |

The points report, visitors, search words, Google, standard reports and every period other than today are for the owner. Staff may read the points of one customer. Staff see today, deposits, preorders and reviews. `periodAllowed(role, period)` of P19 decides, also in Telegram.

**What the person saw goes along.** An address that replaces what is stored takes `seen` and refuses with `changed_meanwhile` when someone else changed it meanwhile, at the question and again before writing. For a coupon, an address of a customer, an offer, the chats and a staff member it is the `savedState` of the read answer; for name and phone, the hours of a day and the answer to a review it is the value itself. Medusa's own addresses for coupons and offers do not know it: the first changes nothing by itself, the second is Medusa's page of price lists.

**Several orders at once.** One confirmation names the action and the orders. At most 50 orders in one go. After that each order goes through its own workflow, with its own lock, key and log row. An order that no longer qualifies is skipped and named; the others go on. When a refund is refused, that order stays "cancel requested" with its own alert, as with one order.

**Putting a wrong step right.** One step back, for a mistake: picked up to ready, ready to preparing, preparing to received. New rows take back the cash, points and used stock that the wrong step wrote; nothing is deleted. The customer gets no message, staff see it in the history with the reason. What Medusa cannot undo stays as it is there, and only our own state goes back ([money-rules.md](../money-rules.md#order-states)).

### More addresses

All under `/admin/shop`, with the same check. "View" writes `person.view` in the log.

| Address | Gives | Role | Part |
| --- | --- | --- | --- |
| `GET /me` | Own person, role, second step ready | Staff, also without a second step | P03 |
| `POST /confirmations/cancel` | Cancels a question, so the log shows it (FR-042) | Staff | P03 |
| `GET /content-link` | Address of the content admin, for the menu item "Inhoud" | Owner | P03 |
| `POST /content-link` | Code for the sign-in at the site, with the state of the site. Answers the address to go to. Payload itself lets only owners in | Staff | P03 |
| `GET /settings/:group`, `/settings/:group/versions` | Content without keys; earlier versions | Owner | P03 |
| `GET /live` | The live connection | Staff | P04 |
| `GET /photos` | Photos of Payload by name and folder | Owner | P06 |
| `GET /api/media/file/:file`, outside `/admin/shop` | Sends the browser on to the same photo on the site. Medusa's own lists ask the dashboard's address for it | Open: the photos are public | P06 |
| `GET /board`, `/orders/search`, `/orders/:id` | Board, search, `OrderForStaff`. View | Staff | P16 |
| `GET /orders/:id/messages` | What was sent about an order, with time, way and result; the messages that fit it now, each by mail, by SMS or not possible; and by which way a note goes. No address and no text of a message. `OrderMessagesView` in `workflows/order-messages/shapes.ts` | Staff | P20 |
| `POST /orders/preview` | `EnteredPreview`: the entered order with its amounts and whether the time is full. Saves nothing. This preview, that of a change and that of a refund count under no limit, like other reading | Owner | P16 |
| `GET /orders/menu` | Dishes, choices and packages for entering an order | Owner | P16 |
| `POST /orders/:id/delay` | `OrderForStaff` and `isTold`: whether the customer gets a text message about the new time. When it is `false`, the screen asks to call the customer | Staff | P16 |
| `GET /pickup/days`, `/pickup/days/:day` | Days with hours, places and customers still to tell | Staff | P16 |
| `GET /printing/board`, `/printing/test` | Jobs and stations; a test receipt | Staff | P18 |
| `GET /figures` | Sales figures. Staff get today only; `periodAllowed` refuses every other period with `not_allowed` | Staff | P19 |
| `GET /figures/requests/:name` | Points, deposits, preorders, reviews or `search-words` | Staff; points and search words: owner | P19 |
| `GET /figures/file?id=` | A report file or order export that was made in the background, only for the person who asked for it, for 24 hours | Staff; the order export: owner | P19 |
| `GET /speed`, `/speed/:id/file` | The measurements of slow pages with number and size, and what runs now; one as a file | Owner | P28 |
| `GET /tax`, `/tax/mollie`, `/tax/rates` | Tax report, comparison with Mollie, percentages with their start | Owner | P19 |
| `POST /people/find` | People by words, one person, or what is kept about an address. View, also for a search: without the words, once per 10 minutes as in Telegram | Staff | P21 |
| `GET /people/requests`, `/points`, `/reviews` | Privacy requests, points per customer, reviews. View | Staff | P21 |
| `GET /coupons`, `/coupons/:id` | Coupons | Owner | P21 |
| `GET /requests`, `/requests/:id`, `POST /requests/:id/read` | Requests; opening one marks it as read, for staff and owner, without a question. View | Staff | P22 |
| `GET /google/connect` | State of the connection with Google: each permission by itself, and the return address | Owner | P27 |
| `GET /google/callback`, `/google/menu` | Return from Google; preview of the Google menu | Owner | P27 |
| `GET /staff`, `/staff/:id` | Staff with accounts, second step, last sign-in and open invitation | Owner | P28 |
| `POST /staff/email/confirm` | A new address of oneself counts, with the code of the mail; for the page `/app/verify` | Staff | P28 |
| `GET /telegram/chats`, `POST /telegram/chats` | The chats of the bots; saving them is `settings.change` | Owner | P28 |
| `GET`, `POST` and `DELETE` of Medusa's own `/admin/invites`, `POST` and `DELETE /admin/users/:id` | Run the workflows of staff. An invitation is given without its token; an invitation from Medusa's own screen makes a staff member with the role `staff` | Owner | P28 |
| `GET /system/restart` | How far the restart of the programs is | Owner | P28 |
| `GET /status` | Jobs, Telegram, printer, connections, messages. Staff get only the messages that keep failing | Staff | P28 |

### Catalogue

All P10 and all for the owner, except the first two rows. Writing is `catalogue.edit`.

| Address | Does |
| --- | --- |
| `GET /availability` | What is off, and search. Staff |
| `GET /dishes`, `/dishes/:id`, `/packages`, `/packages/:id` | Reading. Staff |
| `POST /dishes`, `/dishes/:id`, `/dishes/:id/copy`, `/dishes/:id/preview` | Make, change, copy; the address of the preview on the site, for a dish and a package |
| `GET /dishes/export`, `POST /dishes/import/look`, `/dishes/import` | File out; look; do |
| `GET` and `POST /terms`, `/terms/:id`, `DELETE /terms/:id`, `POST /terms/:id/join` | Allergens, ingredients, diets |
| `GET` and `POST /choice-groups`, `/choice-groups/:id`, `DELETE /choice-groups/:id` | Choice groups |
| `POST /packages`, `/packages/:id`, `/packages/price` | Packages; the price while editing. The price counts under no limit; the screen asks at most once per half second and only when the dishes change |
| `GET` and `POST /offers`, `/offers/:id`, `DELETE /offers/:id` | Offer of one dish, from the widget "Aanbieding" at the dish. Several dishes at once: Medusa's price list addresses. `?dish=` or `?list=` gives those of one dish or one price list |
| `GET /price-history?list=` | Every earlier price and offer of the dishes in one price list, newest first |
| `GET` and `POST /categories/:id`, `POST /catalogue-order` | Extra fields of a category; order of a list: `{ ids, subject }` with every dish, every package or every term of one kind (`dish`, `package`, `allergen`, `ingredient`, `diet`) |
| `GET /versions`, `POST /versions/:id/restore` | Earlier versions |

An address that removes something uses `DELETE` on the same address and has the same row.

## Pages in Medusa's dashboard

Own pages (`src/admin/routes`) and widgets (`src/admin/widgets`), only with Medusa's own components, in Dutch.

| Page | Holds | Role | Part |
| --- | --- | --- | --- |
| Afhalen | Today's orders per time and state, next step, delay, note, print; free places and closing a day | Staff; closing and moving: owner | P16 |
| Bestelling invoeren | Enter and change an order | Owner | P16 |
| Bonnen | Queue, stations, preview, sound, test receipt, settings for printing | Staff; stations and settings: owner | P18 |
| Beschikbaarheid | What is off, on or off until tomorrow, reminder for Thuisbezorgd | Staff | P10 |
| Cijfers | Sales, best dishes, busiest hours, comparison, points, deposits, preorders, reviews, "Zoekwoorden", downloads and the order export | Staff: today, deposits, preorders, reviews. Owner: every other period, points, search words, visitors, Google, standard reports, order export | P19 |
| Btw | VAT per rate and period, comparison with Mollie, rates with a start date, download | Owner | P19 |
| Pakketten, Keuzes | Catalogue parts Medusa lacks | Owner | P10 |
| Aanbiedingen | Medusa's own pages for price lists, with our widgets | Owner | P10 |
| Kenmerken | Allergens, ingredients and diets | Owner | P10 |
| Kortingscodes | Medusa's own pages for promotions, with our list, details and form in them | Owner | P21 |
| Aanvragen | Form requests with table, filters and bulk bar | Staff read, owner handles | P22 |
| Beoordelingen | Approving and answering | Staff read, owner changes | P21 |
| Punten | Points per customer, history and correcting | Staff read, owner changes | P21 |
| Klantgegevens | Find, download, erase | Staff | P21 |
| Instellingen | Every group of settings, including opening hours, with earlier versions | Owner | P28 |
| Medewerkers, Logboek | Staff, action log | Owner | P28 |
| Status | Jobs and connections; messages that keep failing; the block "Snelheidsmeting" | Owner; staff: only the messages. Trying again: owner | P28 |
| Inhoud | Hands the owner over to Payload | Owner | P03 |

### Widgets

Use only the plain zone names below. Medusa 2.25.5 still accepts the old endings `.before` and `.after`, but takes them off and ignores the order they stand for (read in `dashboard-app.tsx`). The order of widgets is set in our layout per role.

| Widget | Zone | Part |
| --- | --- | --- |
| State with next steps, amounts, refund, history, messages | `order.details` | P16, with a section of P20 |
| Pickup time, payments at Mollie, customer, notes | `order.details.side` | P16 |
| Prints, receipts and invoice | `order.details` | P18 |
| Search on dish, phone, pickup time, state and payment | `order.list` | P16 |
| Actions above the list of dishes | `product.list` | P10 |
| Photos, price and VAT, offer, stock and availability, choices, terms, extras, texts, Google, versions, in this order | `product.details` | P10 |
| Showing, preorder | `product.details.side` | P10 |
| Points, saved dishes, allergens | `customer.details` | P21 |
| Message choices, blocked address, account actions | `customer.details.side` | P21 |
| Extra fields of a category | `product_category.details.side` | P10 |
| What a price list lacks | `price_list.details`, `price_list.details.side` | P10 |
| List of coupons; one coupon with its conditions and use | `promotion.list`; `promotion.details`, `promotion.details.side` | P21 |
| Role and Telegram account | `user.details` | P28 |
| To the page that sets up the second step | `topbar` | P03 |

The zones for price lists and promotions exist in Medusa 2.25.5 (named by the first review).

New orders reach the open dashboard and the board through one live connection, `GET /admin/shop/live` (server-sent events, as in Medusa's restaurant example), with a refresh every 10 seconds as the safety net.

## Telegram

- One address for messages from Telegram, on the shop's own domain, proven with Telegram's secret header. The message is saved in `telegram_update` before the answer 200.
- A message counts only from a `staff_account` that is on, in a `telegram_chat` that is on. Anything else gets no answer and one line in the log, except a stranger in a private chat, who gets only their own Telegram number.
- The 33 commands of the inventory keep their names, texts and roles. Each command only reads through the shared functions in [between-parts.md](between-parts.md#shared-read-functions), and changes only through the workflows above.
- A button carries an action, a subject and a short code, made with grammY's own `InlineKeyboard`. A button on a card of the old shop has another form; it gets one answer that points to the current order (FR-037).
- Forms in several steps use grammY's conversations, with their state in `telegram_session`, so a restart loses nothing.
