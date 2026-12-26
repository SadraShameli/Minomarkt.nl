# Contract: Staff, Dashboard and Telegram

## Who gets in

- Staff sign in at Medusa's dashboard on its own address, with a password and a second step. What is open from the internet on that address is in [machine-addresses.md](machine-addresses.md).
- **One check for every channel.** `requireStaff(action)` in `modules/staff` reads the person, the role and "on" from the database at every request, never from the token. So a removed person or a changed role counts at the next click. Telegram and Payload use the same function.
- Without a second step a staff member reaches only the page that sets it up. Switching it off is refused; when a phone is lost, the owner resets it, and the person sets up a new one at the next sign-in.
- Medusa keeps an old session alive after a role change or removal, so our check stores the moment of that change and refuses every older session and token.
- Payload's admin accepts this sign-in ([content.md](content.md)).

## Closed unless on the list

A middleware on `/admin/*` refuses every address that is not in the table `ADMIN_RULES`: method, address, role, and what happens. A new address of a Medusa update or plugin is therefore closed until someone adds it.

| Medusa's own addresses | Staff | Owner |
| --- | --- | --- |
| Orders: list, one, changes, preview, export | Read | Read |
| Orders: cancel, complete, archive, transfer, credit lines, line items, fulfilments, payment sessions | Replaced or refused | Replaced or refused |
| Order edits and draft orders | Refused | Refused; the page "Bestelling invoeren" uses our workflows |
| Payments: capture, refund; payment collections: mark as paid; returns, exchanges, claims | Refused | Refund is replaced, the rest refused |
| Products, variants, categories, tags, options | Read | Read and write. The route refuses to publish a dish without a VAT rate (FR-008) |
| Price lists | Refused | Read; writing through `set-offer` |
| Stock, reservations | Read | Stock: read and write. Reservations: read |
| Promotions, campaigns | Refused | Read; writing through our coupon page |
| Customers, addresses, customer groups | Read | Read and write |
| Users, invites | Refused, except the own profile | Read and write, together with our role |
| Regions, tax regions and rates, sales channels, locations, shipping options, stores, API keys, currencies | Refused | Read. Percentages change through our tax page |
| Uploads | Refused | Refused: photos are in Payload |
| Notifications, workflow runs, search indexes | Refused | Read |
| Everything else: roles, audit logs, translations, gift cards, store credit, plugins, and what comes later | Refused | Refused |

"Replaced" means that our own route on the same address starts our workflow, so Medusa's own button still works and follows the money rules (M11). Buttons and menu items that a role may not use are hidden in the dashboard; hiding is never the protection. Hiding uses Medusa's own dashboard layouts, with one default per role, so its pages do not break on a refused part.

## Staff actions

Every row of the inventory's "Staff actions", with one `StaffAction`, one workflow and one address under `/admin/shop`. "Confirm" uses a code from the table `confirmation` that works once.

| Action | `StaffAction` | Role | Confirm | Address | Workflow | Telegram |
| --- | --- | --- | --- | --- | --- | --- |
| Switch a dish or choice on or off | `availability.set` | Staff | No | `POST /availability` | `set-availability` | Yes |
| Empty the caches | `system.refresh` | Owner | Yes | `POST /system/refresh` | `refresh-site` | Yes |
| Refresh the Telegram command list | `telegram.commands` | Owner | No | `POST /telegram/commands` | `telegram-setup` | Yes |
| Refresh the Telegram connection | `telegram.connect` | Owner | No | `POST /telegram/connect` | `telegram-setup` | Yes |
| Make a coupon | `coupon.make` | Owner | Yes | `POST /coupons` | `save-coupon` | Yes |
| Switch off a coupon | `coupon.stop` | Owner | Yes | `POST /coupons/:id/stop` | `save-coupon` | Yes |
| Change a form request | `request.handle` | Owner | Yes | `POST /requests/:id`, `/requests/many` | `handle-request` | Yes |
| Correct points | `points.correct` | Owner | Yes | `POST /customers/:id/points` | `correct-points` | Yes |
| Cancel an order, with refund | `order.cancel` | Staff | Yes | `POST /orders/:id/cancel` | `cancel-order` | Yes |
| Delay an order by 15 minutes | `order.delay` | Staff | No | `POST /orders/:id/delay` | `delay-order` | Yes |
| Add an order note | `order.note` | Staff | No | `POST /orders/:id/notes` | `add-note` | Yes |
| Change the order status | `order.step` | Staff | No | `POST /orders/:id/step` | `start-preparing`, `make-ready`, `hand-over`, `not-picked-up` | Yes |
| Mark several orders picked up | `order.hand_over_many` | Staff | Yes | `POST /orders/hand-over` | `hand-over` | Yes |
| Close a pickup day | `pickup.close` | Owner | Yes | `POST /pickup/days/:day/close` | `close-day` | Yes |
| Reopen a pickup day | `pickup.reopen` | Owner | Yes | `POST /pickup/days/:day/reopen` | `reopen-day` | Yes |
| Move an order to another time | `order.move` | Owner | Yes, once more for a full time | `POST /orders/:id/move` | `move-order` | Yes |
| Print a receipt again | `print.again` | Staff | No | `POST /printing/jobs` | `print-receipt` | Yes |
| Download a receipt | `receipt.download` | Staff | No | `GET /orders/:id/receipt` | `make-document` | Yes |
| Download sales figures | `figures.download` | Staff | No | `GET /figures/file` | `make-report` | Yes |
| See sales over a chosen period | `figures.period` | Owner | No | `GET /figures` | `make-report` | Yes |
| Refund one dish or an amount | `order.refund` | Owner | Yes | `POST /orders/:id/refund/preview`, `/refund` | `refund-order`, `refund-by-hand` | No |
| Enter or change an order by hand | `order.enter`, `order.change` | Owner | Yes | `POST /orders`, `/orders/:id/change/preview`, `/change` | `enter-order`, `change-order`, `change-contact` | No |
| Download the tax report | `tax.download` | Owner | No | `GET /tax/file` | `make-tax-report` | No |
| Find or download the data of a customer or guest | `person.export` | Staff | No | `POST /people/find`, `/people/export` | `export-person` | No |
| Erase the data of a customer or guest | `person.erase` | Staff | Yes | `POST /people/erase` | `erase-person` | No |
| Stop or restart online ordering | `ordering.switch` | Owner | Yes | `POST /ordering` | `stop-ordering`, `start-ordering` | No |
| Send an order mail again, or a note to the customer | `order.mail` | Staff | No | `POST /orders/:id/messages` | `send-order-message` | No |
| Approve or answer a review | `review.handle` | Owner | No | `POST /reviews/:id` | `approve-review`, `answer-review` | No |
| Correct an account or send a password link | `customer.correct` | Owner | Yes | `POST /customers/:id`, `/customers/:id/password-link` | `correct-customer` | No |
| Set stock numbers, or change a choice for one dish | `dish.stock`, `dish.choice` | Owner | No | `POST /dishes/:id/stock`, `/dishes/:id/choices` | `save-dish` | No |
| Pair or withdraw a printer station | `print.station` | Owner | Yes | `POST /printing/stations`, `/stations/:id/revoke` | `save-station` | No |
| Release, retry or cancel a print job | `print.job` | Staff | Only when uncertain | `POST /printing/jobs/:id/release`, `/retry`, `/cancel` | `handle-print-job` | No |
| Add, change or remove staff | `staff.change` | Owner | Yes | `POST /staff`, `/staff/:id` | `save-staff` | No |

More addresses, all with the same check: `GET /board` (pickup board), `/orders/search`, `/availability`, `/requests`, `/points`, `/reviews`, `/printing/board`, `/log`, `/status` (jobs, Telegram, printer, messages that keep failing); and for the owner `GET` and `POST /settings/:group`, `/choice-groups`, `/packages`, `/offers`, `/versions`, `/dishes/import`, `/dishes/export`, `/tax/rates`.

## Pages in Medusa's dashboard

Own pages (`src/admin/routes`) and widgets (`src/admin/widgets`), only with Medusa's own components, in Dutch.

| Page | Holds | Role |
| --- | --- | --- |
| Afhalen | Today's orders per time and state, next step, delay, note, print; free places and closing a day | Staff; closing and moving: owner |
| Bestelling invoeren | Enter and change an order | Owner |
| Bonnen | Queue, stations, preview, sound, test receipt | Staff; stations: owner |
| Beschikbaarheid | What is off, on or off until tomorrow, reminder for Thuisbezorgd | Staff |
| Cijfers | Sales, best dishes, busiest hours, comparison, points, deposits, preorders, reviews, downloads | Staff; own period, visitors and Google: owner |
| Btw | VAT per rate and period, comparison with Mollie, rates with a start date, download | Owner |
| Pakketten, Keuzes, Kortingscodes, Aanbiedingen | Catalogue parts Medusa lacks | Owner |
| Aanvragen | Form requests with table, filters and bulk bar | Staff read, owner handles |
| Beoordelingen, Punten | Approving and answering; history and correcting | Staff read, owner changes |
| Klantgegevens | Find, download, erase | Staff |
| Instellingen | Every group of settings, including opening hours, with earlier versions | Owner |
| Medewerkers, Logboek, Status | Staff, action log, jobs and connections | Owner |

| Widget | Place in Medusa's page |
| --- | --- |
| State with next steps, pickup time, payments at Mollie, refund, messages, prints, history | `order.details.before`, `order.details.after`, `order.details.side.before` |
| Terms, deposit, choices, photo from Payload, availability, preorder, versions | `product.details.after`, `product.details.side.before` |
| Points, saved dishes, message choices, blocked address, account actions | `customer.details.after`, `customer.details.side.before` |
| Short name and place on the home page, photo | `product_category.details.side.before` |
| Role and Telegram account | `user.details.after` |

New orders reach the open dashboard and the board through one live connection (server-sent events, as in Medusa's restaurant example), with a refresh every 10 seconds as the safety net.

## Telegram

- One address for messages from Telegram, on the shop's own domain, proven with Telegram's secret header.
- A message counts only from a `staff_account` that is on, in a `telegram_chat` that is on. Anything else gets no answer and one line in the log.
- The 33 commands of the inventory keep their names, texts and roles. Each command only reads through the same functions as the dashboard, and changes only through the workflows above.
- A button carries an action, a subject and a short code. A button on a card of the old shop has another form; it gets one answer that points to the current order (FR-037).
- Forms in several steps use grammY's conversations, with their state in `telegram_session`, so a restart loses nothing.
