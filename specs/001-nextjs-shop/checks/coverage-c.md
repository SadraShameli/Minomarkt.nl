# Check C: staff actions and Telegram commands

Lines 149 to 228 of [coverage.md](../coverage.md): 37 actions and 33 commands. Checked by reading, from the button or command to the workflow, with role, question and line in the action log. Nothing was run and nothing was seen in a browser or in Telegram. Dishes import (P10-T015) is left out: the reader made it.

**Open lines: none. Repaired: 4.**

Files are under `shop/apps/medusa/src/`.

## Staff actions

Role, question and channel stand in `modules/staff/access/actions.ts` and are the same in `api/rules/`. Every address calls `requireStaff` with its action, so a refusal is logged too.

| Line | Main file | Result | Where, who and log |
| --- | --- | --- | --- |
| Switch a dish or choice on or off | `workflows/catalogue/set-availability.ts` | built | Beschikbaarheid, dish page, `/uit` and `/aan`. Staff, no question, `availability.set` with name for the topic Log |
| Empty the caches | `workflows/system/refresh-site.ts` | built | Status and settings page, `/cache`, button in `/beheer`. Owner, question, `system.refresh`, also when the site gives no answer |
| Refresh the Telegram command list | `workflows/telegram/telegram-setup.ts` | built | Settings, tab Telegram. In the bot `/webhook` does it together with the connection, as today. Owner, `telegram.commands` |
| Refresh the Telegram connection | `workflows/telegram/telegram-setup.ts` | built | Settings, `/webhook`, button in `/beheer`. Owner, `telegram.connect` |
| Make a coupon | `workflows/customers/start-coupon.ts` | built | Kortingscodes, `/coupon nieuw`. Owner, question, `coupon.make` |
| Switch off a coupon | `workflows/customers/start-coupon.ts` | built | Page of the coupon, "Schakel uit" in the bot. Owner, question, `coupon.stop` |
| Change a form request | `workflows/requests/handle-request.ts` | built | Aanvragen, one or many, and the bot. Owner, question, `request.handle` per request |
| Correct points | `workflows/customers/correct-points.ts` | built | Punten, customer page, `/punten`. Owner, question with old and new balance, `points.correct` |
| Cancel an order, with refund | `workflows/staff-orders/confirm-cancel.ts` | built | Order card and page, the bot. Staff, question with the amount that goes back, `order.cancel` |
| Delay an order by 15 minutes | `workflows/orders/delay-order.ts` | built | Card, page, bot. Staff, no question, `order.delay`. Repaired: with SMS off nobody read that the customer must be called (82bf9fda) |
| Add an order note | `workflows/staff-orders/add-note.ts` | built | Order page, `/notitie`. Staff, no question, `order.note` without the text |
| Change the order status | `workflows/orders/staff-step.ts` | built | Card, page, bot. Staff, no question, `order.step` |
| Mark several orders picked up | `workflows/staff-orders/step-many.ts` | built | Afhalen, order list, `/opgehaald`. Staff, question, one line for all and one per order |
| Change the status of several orders at once | `workflows/staff-orders/step-many.ts` | built | Afhalen and order list, at most 50. Staff, question, `order.step_many` |
| Cancel several orders at once, with refund | `workflows/staff-orders/confirm-cancel.ts` | built | Same places. Staff, question with number and total, `order.cancel_many` |
| Put a wrong step right | `workflows/orders/correct-step.ts` | built | Menu of the order. Owner, reason and question, `order.correct_step`. Repaired: it did not count as personal data (d536fbed) |
| Close a pickup day | `workflows/orders/close-day.ts` | built | Afhalen, tab Dagen, `/sluiten`, `/afhalen`. Owner, question with the orders, `pickup.close` |
| Reopen a pickup day | `workflows/orders/reopen-day.ts` | built | Tab Dagen, closed day in the bot. Owner, question, `pickup.reopen` |
| Move an order to another time | `workflows/orders/move-order.ts` | built | Menu of the order, `/verzet`. Owner, question, a second one for a full time, `order.move` |
| Print a receipt again | `workflows/printing/print-receipt.ts` | built | Bonnen, order page, `/printer opnieuw`. Staff, no question, `print.again` |
| Download a receipt | `workflows/documents/render-document.ts` | built | Order page, receipt in the bot. Staff, no question, `receipt.download` |
| Download sales figures | `workflows/reports/make-report.ts` | built | Cijfers, `/cijfers`. Staff for today, `figures.download` |
| See sales over a chosen period | `workflows/reports/asked-report.ts` | built | Cijfers, tab Periode, "Periode…" in the bot. Owner. Seeing writes no line, as `actionToSee` only checks; the inventory asks none |
| Refund one dish or an amount | `workflows/staff-orders/confirm-refund.ts` | built | Menu of the order. Owner, preview and question, `order.refund` |
| Enter or change an order by hand | `workflows/staff-orders/confirm-enter.ts` | built | Bestelling invoeren; changing in `confirm-change.ts`. Owner, question, `order.enter` and `order.change` |
| Download the tax report | `workflows/reports/make-report.ts` | built | Btw. Owner, no question, `tax.download` |
| Find or download the data of a customer or guest | `workflows/customers/export-person.ts` | built | Klantgegevens. Staff, no question, `person.export`. Repaired: looking at a person without orders wrote no line (a57ca3c6) |
| Erase the data of a customer or guest | `workflows/customers/start-erasing.ts` | built | Klantgegevens. Staff, question, `person.erase`; waits for open orders |
| Stop or restart online ordering | `workflows/orders/switch-ordering.ts` | built | Settings, tab Bestellen. Owner, question, `ordering.switch` |
| Send an order mail again, or a note to the customer | `workflows/order-messages/send-order-message.ts` | built | Order page. Staff, no question, `order.mail` |
| Approve or answer a review | `workflows/customers/handle-review.ts` | built | Beoordelingen. Owner, no question, `review.handle` |
| Correct an account or send a password link | `workflows/customers/start-correcting.ts` | built | Customer page. Owner, question with old and new, `customer.correct`. Repaired: an account that changed after the question gave a general error (0eedb655) |
| Put a guest's order on an account | `workflows/customers/start-claiming.ts` | built | Customer page. Owner, question with the points, `customer.claim` |
| Set stock numbers, or change a choice for one dish | `workflows/catalogue/set-dish-stock.ts` | built | Dish page; choices in `save-dish-choices.ts`. Owner, no question, `dish.stock` and `dish.choice` |
| Pair or withdraw a printer station | `workflows/printing/save-station.ts` | built | Bonnen. Owner, question, `print.station` |
| Release, retry or cancel a print job | `workflows/printing/handle-print-job.ts` | built | Bonnen. Staff, question only when it is uncertain, `print.job` |
| Add, change or remove staff | `workflows/staff/change-staff.ts` | built | Medewerkers. Owner, question, `staff.change`; the last owner cannot go |

## Telegram commands

`handlers.ts` checks the role before a command or button opens. All names, old names and descriptions of today's `CommandCatalog.php` are in `command-list.ts`.

| Line | Main file | Result | Notes |
| --- | --- | --- | --- |
| /menu | `telegram/commands/menu.ts` | built | Staff. Also `/start` |
| /vandaag | `telegram/commands/vandaag.ts` | built | Staff. Old name `/today` works |
| /open | `telegram/commands/open.ts` | built | Staff. Old name `/pending` works |
| /bestelling | `telegram/commands/bestelling.ts` | built | Staff. With and without number |
| /zoek | `telegram/commands/zoek.ts` | built | Staff. Customers only for the owner, as today |
| /notitie | `telegram/commands/notitie.ts` | built | Staff. Without text the bot asks for it |
| /notities | `telegram/commands/notities.ts` | built | Staff. List, or one order |
| /opgehaald | `telegram/commands/opgehaald.ts` | built | Staff. Tick, check, question |
| /voorraad | `telegram/commands/voorraad.ts` | built | Staff. What is off, or everything |
| /uit | `telegram/commands/uit.ts` | built | Staff. Same search as `voorraad.ts`, item in `screens/availability-item.ts` |
| /aan | `telegram/commands/aan.ts` | built | Staff. Same as `/uit`; without a word what is off |
| /ochtend | `telegram/commands/ochtend.ts` | built | Staff. Old name `/dag` works |
| /avond | `telegram/commands/avond.ts` | built | Staff |
| /cijfers | `telegram/commands/cijfers.ts` | built | Staff. Staff see today, the owner every period. A table file is extra ([spec of P17](../../017-telegram/spec.md)) |
| /analyse | `telegram/commands/analyse.ts` | built | Owner. Day, week, month |
| /afhalen | `telegram/commands/afhalen.ts` | built | Staff. Also takes a date |
| /beheer | `telegram/commands/beheer.ts` | built | Owner. Every button of today |
| /sluiten | `telegram/commands/sluiten.ts` | built | Owner. Date and reason, question |
| /cache | `telegram/commands/cache.ts` | built | Owner. Question first |
| /webhook | `telegram/commands/webhook.ts` | built | Owner. Connection, commands and topics |
| /klant | `telegram/commands/klant.ts` | built | Staff. Every view is logged |
| /punten | `telegram/commands/punten.ts` | built | Owner. With everything typed straight to the question, otherwise a form |
| /coupon | `telegram/commands/coupon.ts` | built | Owner. `nieuw` opens the form, everything else the list |
| /verzet | `telegram/commands/verzet.ts` | built | Owner. Free times, or day and time typed |
| /printer | `telegram/commands/printer.ts` | built | Staff. `status` and `opnieuw` |
| /formulieren | `telegram/commands/formulieren.ts` | built | Staff. Days, folders, changes for the owner with a question |
| /preorders | `telegram/commands/preorders.ts` | built | Staff |
| /statiegeld | `telegram/commands/statiegeld.ts` | built | Staff. With a category |
| /reviews | `telegram/commands/reviews.ts` | built | Staff. Approving goes in the dashboard, as today |
| /puntenstats | `telegram/commands/puntenstats.ts` | built | Owner. 1 to 365 days |
| /wie | `telegram/commands/wie.ts` | built | Owner. Linked accounts per role |
| /log | `telegram/commands/log.ts` | built | Owner. By result, and also by order or person |
| /hulp | `telegram/commands/hulp.ts` | built | Staff. Only the commands of the own role |

## Is a refusal only a hidden button?

No, nowhere.

- **Dashboard**: `api/middlewares.ts` checks the role of every address before its code runs, and an address without a rule is closed. After that every writing address of the 37 actions checks its own `StaffAction` again, through `requireStaff`, `answerJobWork` or `startStaffChange`.
- **Confirmations**: `useConfirmation` checks the role again, and takes a question only from the person who asked it.
- **Telegram**: every command and screen checks its role on the server. Buttons for the owner check it when pressed and once more at the confirmation; a form that was open when somebody lost the role still changes nothing.
- **Medusa's own addresses**: staff may write only their own profile. Those that change orders, customers or money are closed or replaced.

## Decided after the check

- Searching people by name in Klantgegevens is logged like the search in Telegram: once per person and 10 minutes, without the words.
