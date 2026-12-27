# Contract: Workflows

**Data**: [data-model.md](../data-model.md) | **Rules**: [money-rules.md](../money-rules.md)

The site, the dashboard, Telegram, jobs and Mollie's messages change data only through these workflows. Two channels never have their own version of a rule. A route, command or job does four things: check who it is, check the input with a schema from `packages/shared`, start the workflow, and turn the answer into text.

Every workflow is in one table of this file, with the part that makes it. The name is also its id in Medusa, so no two parts use the same name; the file may have a shorter one. Workflows that only one other workflow or function starts are in [Workflows inside another one](#workflows-inside-another-one). Files with only steps or helper functions of one part are not listed.

Some rows are a function in the file of that name, not a workflow. Some start more than one run or only read: `handle-message`, `end-unpaid`, `repair-orders`, `sync-payments`, `enter-order`, `export-dishes`, `forget-contact` (in `end-signups.ts`) and `clean-up`. For others a workflow gives nothing, because they have one step without undo, lock of a workflow or wait, and starting them again repairs a run that stopped: `send-message`, `block-address`, `forget-receiver`, `report-unreadable-key`, `sync-card`, `forget-card`, `forget-messages`, `refuse-measuring`, `send-order-event`, `send-algolia-order`, `sync-google-menu` and `sync-product`. They stand here because other parts start them in the same way.

## Rules for every workflow

| Rule | Detail |
| --- | --- |
| Locks | The outermost workflow takes the locks. Medusa's own workflows run inside it as a step (`runAsStep`). **A Medusa workflow that runs as a step skips its own lock** (read in `acquire-lock.js`), so a workflow that wraps a cart workflow must lock the cart itself |
| Lines or money of an order | An action on them takes `withWholeOrder`, not `withOrderLock`: it first finishes what stopped halfway on that order: a ready or a step back (a step back from picked up also when the cancel is already asked for), the last move or delay, a new contact, and a change of the order, which it finishes or throws away. So nobody waits for the job. **Money goes first**: what settles, expires, refunds, cancels or syncs takes `withMoneyFirst`. When a half step cannot be finished there, Sentry hears of it and the money goes on. Only a half step back from picked up and a half change of the order still stop it, because then the amount is not known. What nobody presses again is found by `repair-orders`, which starts the same steps with `finish-stopped-work`. Other actions on an order take `withOrderLock` |
| Order of locks | Request sender or address, cart, order, pickup day, coupon, points of a customer, document. Always in this order, so two workflows never wait for each other. Two locks of one kind: in the order of their names |
| What follows on a lock | A workflow that is started by itself does not share the lock of the one that started it: only a step does. So a locked run never starts `sendRefund`, `cancel-order` or `finish-cancel`. It saves what must follow and answers it; the outermost function starts that when the lock is free. A crash in between is found by `sync-payments` |
| Names of locks | See the table below |
| Waiting | Every lock waits at most 30 seconds. Medusa's step waits 0 seconds unless told otherwise, so a second click would get an error instead of `already_done`. After 30 seconds the answer is `busy` |
| Time of a lock | 120 seconds for an order or cart. A call to Mollie stops after 10 seconds, so a cancel with several calls still fits. Every run passes its own `ownerId`, made inside a `transform`, so a run that took too long can never release the lock of another. The small locks are held only while counting and writing, with `locking.execute`, which also renews itself |
| No answer from Mollie | Mollie's package has no setting for a time limit and repeats a 5xx answer by itself. Our client stops waiting after 10 seconds. That is "no answer", never "failed", because the request may still arrive |
| Once | Every workflow that changes money, points, stock or messages gets a key. The same key again gives the same answer and changes nothing |
| Work after an event | The bus tries a failed listener again, and a job finds what is still missing: the table "When a listener fails" in [events-and-messages.md](events-and-messages.md). So every workflow that an event starts can start twice |
| Undo | Every step that writes has an undo step. A step inside a workflow that fails undoes everything before it. So what must stay, such as "cancel requested" or a `refund_record`, is saved in an own run that is finished before the risky call starts. A step that called Mollie does not undo by guessing: it leaves the row open and a job asks Mollie |
| Person | Every start has an actor: customer, guest, staff member, system. Staff actions write `action_log`, also when refused |
| Order states | Only through `ORDER_STEPS`. A step that is no longer possible gives `already_done` or `not_possible_now` with the current state |
| Events | Sent after the outermost workflow is finished, never halfway |
| Refusal | A `ShopProblem` with a code from [shared-types.md](shared-types.md), never a free text |

| Lock | Used for |
| --- | --- |
| The cart id, the order id | Carts and orders |
| `pickup:<day>`, `coupon:<promotion id>`, `points:<customer id>` | The three small locks of the checkout |
| `coupon-code:<code>` | A new coupon |
| `address:<email_key>` | Sign-in, change of address, correcting an account, review requests |
| `document:<kind>` | Numbers of receipts, refund receipts and invoices |
| `request:<id>`, `request-sender:<form>:<key>`, `newsletter:<email_key>` | Form requests and the newsletter |
| `card:<order>:<chat>`, `telegram:<chat>:<user>` | One Telegram card; one person's messages after each other |
| `catalogue` | Saving dishes, choices, terms and packages. One lock for all, because they share groups, terms and the hidden product "Keuzes" |
| `entered-order:<key>` | One order that the owner enters, with the key of its confirmation |
| `google-menu` | One menu to Google at a time |

## Cart

All made by P02. All lock the cart and end with `applyAmounts` (see [hooks.md](hooks.md)).

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `make-cart` | Site, `enter-order` | Region NL, the shop's address with country NL (M17) and the one pickup way with price 0. Medusa refuses to finish a cart without them | P02 |
| `add-dish` | Site, `order-again` | Checks choices, stock, allergens to avoid, limits (also "at most one per order") and preorder day. Then Medusa's `addToCartWorkflow` with the price from Medusa plus the choices | P02 |
| `change-line`, `remove-line`, `restore-line` | Site | Amount, other choices, undo of a removal, also of a whole package | P02 |
| `add-package`, `change-package`, `remove-package` | Site | All dishes of a package as one. Refused with the name of the dish that is not available | P02 |
| `add-coupon`, `remove-coupon` | Site | Our own checks (M15), then Medusa's `refreshCartItemsWorkflow` with the new list of `promo_codes`. Not `updateCartPromotionsWorkflow` by itself: that one never reaches our amounts step | P02 |
| `set-points` | Site | How many points to spend; nothing is held yet | P02 |
| `remember-welcome` | Site, after the welcome page | Puts the offer on the cart when it qualifies and no other coupon and no points are there | P02 |
| `keep-cart` | Site, at a look on the last day | Changes nothing but the end of the cart, see [How long a cart lives](store-api.md#how-long-a-cart-lives) | P12 |
| `join-carts` | Site, at sign-in | Guest cart into the account's cart; nothing is lost | P02 |
| `set-details` | Site | Name, phone, email, note, chosen time, way and method of paying. Survives a reload. When the tax day changes with the chosen day, it refreshes the cart with `force_refresh`, because Medusa keeps the old VAT lines otherwise | P02 |

The cart keeps the order in which coupons and points were added (`discountOrder` in `CartNotes`); M10 needs it.

**What each answers.** The route reads `CartView` after the workflow; these answers say what the view cannot.

| Workflow | Answers |
| --- | --- |
| `make-cart`, `keep-cart`, `set-details`, `set-points` | `cartId` |
| `add-dish`, `change-line`, `restore-line` | `lineId`: the line that was made or raised. After restoring a package its first line |
| `add-package`, `change-package` | `packageKey`: the key of the first copy. Copies with the same choices, price and contents are one row, and the key of any of them means the whole row |
| `remove-line`, `remove-package` | `removedKey`, for `restore-line` |
| `add-coupon`, `remove-coupon`, `remember-welcome` | `code`, as it is stored |
| `join-carts` | `cartId`: **the cart to go on with**. That is the account's cart when it has one, otherwise the guest's |

**Once per key.** Every change of a cart carries the key of its action. The last 50 keys stand with their answer in `CartNotes.handledActions`, so the same key gives the same answer and changes nothing, also when it is pressed twice at once. `make-cart` has no cart to keep a key in: pressed twice it makes a second, empty cart.

**What stays in the cart.** `join-carts` checks no limit, stock or availability: what is off or above a limit is kept, and `CartView` names it. A coupon that waits for an email address stays without a discount. The remembered welcome offer is judged at every calculation: it comes by itself only while no code of the customer and no points are there. Once it is on the cart it counts as any other coupon.

**Points.** `set-points` refuses with `points_minimum`, `points_too_few` (more than what is free to spend, or points are off) and `points_maximum` (more than this cart can use, with the highest number as `maximum`). 0 takes the points off.

## Ordering and paying

### When a Mollie payment is made

Medusa calls a payment provider as soon as a cart gets a payment session. A Mollie payment made at that moment could be paid without an order. A payment made while the order is still being made could be paid while Medusa takes the order back. So:

1. Our provider's `initiatePayment` does **not** call Mollie. It returns `pending`.
2. `authorizePayment` returns `pending_authorization` as long as the session has no Mollie number. Medusa then makes the order without a payment.
3. Only after the order exists, `start-payment` makes the Mollie payment.

| Provider function | Does |
| --- | --- |
| `initiatePayment` | Nothing at Mollie; stores the session id |
| `authorizePayment` | No Mollie number: `pending_authorization`. With a number: reads the payment at Mollie; paid gives `captured`, everything else `pending_authorization`. No answer from Mollie stops with `payment_unanswered`, because Medusa would otherwise finish without booking anything |
| `capturePayment` | Nothing at Mollie: iDEAL and card are taken at once |
| `cancelPayment`, `deletePayment` | Nothing at Mollie. Medusa throws the answer away. **The workflow closes the payment first, through our own step `close-attempt`**, and marks the attempt `canceled` or `replaced` |
| `refundPayment` | First looks for a refund with the same key in Mollie's `metadata`. Then makes the refund with the key Medusa passes on, and keeps Mollie's number per key in the payment's data. **Refuses a key that does not start with `mino-`.** See "Cancel" below |
| `updatePayment` | Keeps what it is given. No call to Mollie |
| `getPaymentStatus` | The same as `authorizePayment`. Medusa never calls it |
| `retrievePayment` | Keeps what it is given. Medusa never calls it |
| `getWebhookActionAndData` | Always "not supported": Medusa's own payment address stays unused (M2) |

### `place-order`

Input: cart, expected total, chosen time, way of paying, agreed changes, key from the page, the owner's pass when there is one, `PayMethod`, for a card Mollie's card token, `OrderOrigin`, `OrderMeasuring`. Locks the cart. Made by P02.

| Step | What |
| --- | --- |
| 1 | The cart already has an order: return that order with its open payment attempt and stop. Pressing the button twice never starts a second attempt |
| 2 | Ordering is open (only asked for the site: the owner may enter an order while online ordering is stopped, and a pass for which `orderPassWorks` says yes skips only this question), details are complete, the attempts limit is not reached |
| 3 | Prices, choices, stock, VAT and discounts again, always through Medusa's refresh with `force_refresh`, so the percentage of the tax day counts, also in an old cart. Another total than the customer saw: stop with `total_changed` and the list of changes |
| 4 | Payment session at Medusa for the way of paying, `pp_system_default` for cash **and for nothing to pay**: Medusa's unrounded total can stay a tiny rest above zero, and then it asks a session |
| 5 | Medusa's `completeCartWorkflow` as a step. Its `validate` hook takes the pickup place, coupon use and points ([hooks.md](hooks.md)) |
| 6 | Own order record with origin and measuring, line amounts, order id on the booking, coupon use and points. `hold-choice-stock` (see below). `useOrderPass` when a pass was used |
| 7 | State: `received` for cash or nothing to pay, and then the end of the hold is taken away from place, coupon use (now `used`) and points. Otherwise `waiting_for_payment`, with the end of the hold on the order and on all three |
| 8 | Messages of that state, written with the order |

After the workflow, `start-payment` runs when something must be paid online. Steps 6 to 8 do **not** use Medusa's hooks `beforePaymentAuthorization` and `orderCreated`: Medusa marks them internal and does not list them as usable. A crash between 5 and 6 is found by the job `repair-orders`, every minute. It looks only at orders older than 3 minutes without an own record, takes the cart's lock, looks again, and then does steps 6 to 8 through Medusa's link between order and cart. When the place, coupon or points were freed meanwhile it takes them again with `take-again`, over the limit if needed, with the alert `late_payment`. `expire-holds` never frees a row whose cart has such a link. Steps 6 to 8 accept rows that already exist, so the job and a slow `place-order` never undo each other.

`place-order` runs in parts, because Medusa's active engine cannot put one condition inside another. All four are only started by the workflow named here; no route starts them.

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `order-cart` | `place-order`, for a cart without an order | Steps 2 to 8. Before step 5 it keeps amounts, origin and measuring in the cart's `metadata.placing`, so a repair calculates nothing again | P02 |
| `finish-order` | `order-cart`, `repair-order` | Steps 6 to 8, and empties the notes of cart and order | P02 |
| `receive-order` | `finish-order` | Step 7 and 8 for an order that is received at once | P02 |
| `repair-order` | Job `repair-orders` | The cart's lock, then `finish-order`, over the limit when needed | P02 |

`place-order` gets everything except the card token, which goes only to `start-payment`. It answers `PlacedOrder` with `mustStartPayment`: only then `start-payment` follows. A late payment skips a coupon whose rule was deleted.

### Payment workflows

| Workflow | Started by | Locks | Does | Made by |
| --- | --- | --- | --- | --- |
| `start-payment` | After `place-order`, `retry-payment`, `change-way-of-paying`, `change-order` | Order | For an order that is to be paid in the shop it only writes our own row and makes the payment at Mollie: no session at Medusa, no hold, no change of state. Otherwise it writes the attempt with method and its own key as `creating`; makes the payment at Mollie with that key; writes number and pay address; sets them on Medusa's session with `updatePaymentSession`. That function replaces the session's whole `data` and does not add a key, so the caller passes the old data, the new data, amount, currency and state together. No answer from Mollie: the row stays `creating`, and the job repeats the call with the same key. **A card payment is not repeated**, because its token works once and is not stored: the job looks for our key in Mollie's list, and when it is not there the attempt is `failed` | P02 |
| `retry-payment` | Site, private order page | Order | M4 and M18: `take-again` with a new hold if they were freed, closes the old attempt, then `start-payment` with the chosen method | P02 |
| `change-way-of-paying` | Site, private order page. No staff action | Order | M4. To the shop: `take-again` first when the order had expired, closes the attempt and the waiting session, makes the cash payment; the order is received. To online, from `received`, `preparing` or `ready`: only `start-payment`; state and cash payment stay until Mollie says "paid" | P02 |
| `handle-message` | Event `shop.mollie.message` | Order | Matches the saved message to an attempt and starts `settle-payment`. An unknown number is looked up once at Mollie; without our ids in it nothing happens | P02 |
| `settle-payment` | Mollie's message, return from paying, job | Order | Reads the payment at Mollie and follows M3. An expired order: `take-again` first. An order that is to be paid in the shop: `close-cash-payment`, then a session of Mollie on the same payment collection. To book: puts the paying attempt on the session, then Medusa's `processPaymentWorkflow` as a step with "successful". That makes the payment, the capture and the order's transaction once, also when repeated: Medusa skips a transaction that exists. An amount that is owed after an order change is on the payment collection that Medusa made at the change, with the same step. Then state, sale rows, messages. Anything that may not be booked is shown, or saved with the outcome `paid_back`; the money goes back through `sendRefund` when the lock is free, as M3 says | P02 |
| `save-mollie-message` | Mollie's address `/api/webhooks/mollie` | None | Saves the message before the answer 200 and sends `shop.mollie.message` | P02 |
| `record-cash` | Inside `hand-over` | The order's lock, from `hand-over` | Records exactly what `readOrderMoney` says is open, in `cash_payment` and at Medusa. An uncancelled cash payment of that amount: `capturePaymentWorkflow`. Otherwise, after a change or for an open difference: Medusa's `markPaymentCollectionAsPaid` on the newest open collection. That one accepts only `not_paid`, so an open link is closed first and a collection that says `awaiting` is set to `not_paid`. Captured before (a step was put back): only our own row | P02 |
| `expire-hold` | Job, every minute | Order | M18: first asks Mollie, then frees place, stock, coupon and points. For a checkout without an order: only when Medusa has no link between that cart and an order | P02 |
| `free-lost-order` | Job `expire-holds` | Order | An order of Medusa without an own record and without a link to its cart, so `repair-orders` cannot finish it: frees its stock and cancels it at Medusa | P02 |
| `end-unpaid` | Job | Order | Cancels an unpaid order after its pickup time | P02 |
| `repair-orders` | Job, every minute | Per order | What a program left behind when it died, after 3 minutes: an order without its own record (`repair-order`), a step of the last 3 days without its log line; an order of the last 3 days with a half step, a half move or a half contact (`finish-stopped-work`), and pieces of a refund that did not go back into the stock yet (`return-refunded-stock`) | P02 |
| `sync-payments` | Job, every 5 minutes | Per order | M2: all open payments, refunds that are not done, payments with the outcome `paid_back` without a refund, what we owe because of a cheaper order without a refund, cancels and changes of an order that are not finished, and chargebacks and refunds made at Mollie. Reads both lists of Mollie back to the start of the last complete turn (`job_run`) minus 24 hours, or 180 days when there is none; a turn that stopped halfway does not count. Without a key of Mollie, or with one that may not be used in this mode, both lists are left out as long as the shop has no online payment; with one, the job fails | P02 |
| `reopen-cart` | Site, private order page: "Bestelling wijzigen" | Order for the payment and the cancel, the new cart for its lines, never both at once | Only in `waiting_for_payment` and `payment_expired`, and for an order that ended before the shop received it: that one is not closed again. Refuses an unpaid order while ordering is off, and one that is still being paid unless the customer agreed (`cancelsOrder`). Reads the payment, puts dishes, choices, packages and details in a cart, closes the order with `cancel-order` and the cause `changed`, then puts coupon, points and welcome offer on the cart. | P13 |

### `cancel-order` and refunds

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `cancel-shop-order`, started with `startCancel` in `refunds/cancel-order.ts`; Medusa has a workflow `cancel-order` itself | Staff, also for several orders, each by itself; the customer in `waiting_for_payment` or `payment_expired`; `end-unpaid`; `reopen-cart`; refund of everything before pickup | Run 1 of the three below. The cause says who hears of it: `changed` sends no message and no alert | P02 |
| `finish-cancel` | `cancel-order`, `sync-payments`, `refund-by-hand` | Run 3 of the three below | P02 |
| `sendRefund` in `send-refund.ts` | `cancel-order`, `refund-order`, `change-order`, `settle-payment` for a payment that goes back, `sync-payments` | **The only function that sends money.** A function with separate runs, never a step in another workflow; see below | P02 |
| `refund-order` | Owner: lines, a free amount, or all | Shows first (`preview`), then does it with the key of that preview, through `sendRefund` with the purpose `order`. Everything that is left before pickup: `cancel-order` instead. A refund of a difference never leads to a cancel. What goes back into the stock is saved with the refund, and marked as done (`stock_back_at`) in the transaction that raises the stock of the dishes | P02 |
| `refund-by-hand` | Owner | Records money given back in the shop, or after a refusal. In "cancel requested" it then starts `finish-cancel` | P02 |
| `book-refund` | Medusa's `paymentRefunded` hook, `sendRefund` for a refund straight to Mollie, `sync-payments` | Purpose `order`: amount rows per VAT rate, and points. Purpose `difference`, or a payment that was sent back by itself: no rows. The hook passes no key, so it goes through every refund of the payment and books each record of ours without rows. The refund receipt is made by P18 when the refund is done | P02 |
| `book-chargeback` | `sync-payments` | Amount rows on the day it happened, alert. When the bank gives the money back for an order that is cancelled, a second alert asks to pay it back to the customer; the order then shows `money_back` and the refund button. Nothing goes back by itself | P02 |

**A cancel in runs.** One workflow would undo itself when Mollie refuses the refund, and "cancel requested" would be lost (read in `transaction-orchestrator.js`). Each run takes the order's lock itself.

| Run | Does |
| --- | --- |
| 1 `cancel-shop-order` | Saves `cancel_requested` with person, cause and the typed reason as a note, all at once, and nothing else. Sends `shop.order.changed`, so waiting prints stop. From here nobody can prepare, change or cancel the order again |
| 1b `free-cancelled-order` | A run of its own, safe to run twice, also from `sync-payments`. Closes the open attempt. Frees place, coupon use, spent points and stock of choices. Writes the log line of the cancel once. Last: an open fulfilment is undone in this order: `return-dish-stock`, which raises the stock and makes the reservation again in one transaction of the inventory module, `cancelOrderFulfillmentStep`, `cancelFulfillmentWorkflow`. Not with `cancelOrderFulfillmentWorkflow` around them, because it can refuse, and then no money goes back: it reserves without `allow_backorder`, so it stops when the stock is below zero, and it stops at a dish that got a stock number after ready. |
| 2 `sendRefund` | Only when something is left to refund. A refusal or no answer is saved on the record and stops here, with the alert `refund_failed` (for no answer after 20 minutes) |
| 3 `finish-cancel` | Only when nothing is on the way or refused and nothing is left. `reversed` rows for what is still open, state `cancelled`, message, alert `order_cancelled`, `shop.order.ended`. Last step: Medusa's `cancelOrderWorkflow` |

Every run accepts work that is done already. After a crash `sync-payments` starts the first run that is not finished. A payment that comes in between run 1 and 3 is booked with its sale, and run 2 then refunds it.

**`sendRefund(scope, { orderId, amountCents or lines, source, person, reason, changeId?, retryOf? })`**

1. Own run under the order's lock: reads `readOrderMoney`, refuses more than what is left, divides over the payments, newest first, and writes one `refund_record` per payment and purpose in the state `requested`, each with its key. What we owe because of a cheaper order comes first, as `difference`; the rest is `order`. This run is finished before anything is sent.
2. Per record an own run under the order's lock. Medusa's `refundPaymentWorkflow` as a step, with the key. Not `refundPaymentsWorkflow`: it has no hook and no key. Straight to Mollie, and then `book-refund` ourselves: when Medusa does not know the payment, or when Medusa has less left on that payment than we do before this refund, because Mollie failed an earlier refund that Medusa counts as done. Then every record of that payment goes this way.
3. The answer is saved in an own run: accepted `at_mollie`, waiting for Mollie's hour `waiting`, refused `failed`, with the alert before it is saved, no answer stays `requested`. No answer is tried again after 15 minutes with the same record and key, because Medusa may block that key until then. After a refusal or a late failure a new try makes a new record.

A payment that goes back by itself (M3) takes the same way with its own key, outside the sums of the order.

**Cancel, and Medusa's own refund.** `cancelOrderWorkflow` always tries to refund what Medusa thinks is left: captured minus Medusa's refunds. After a chargeback, a refund made in Mollie's own screens or money given back by hand, that is too much, and the customer would be paid twice. Medusa passes such a refund the key of its own refund row (`refund.idempotency_key ?? refund.id`), never ours. So the Mollie provider refuses every key without `mino-`. Medusa then writes the error to its log and finishes the cancel (`refund-payments.js` catches it). Money leaves only through `sendRefund` and its `refund_record`.

### Changing and entering orders

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `change-order` | Owner. Only in `waiting_for_payment`, `received` and `preparing`; after "ready" a refund is the way | M13, in this order: preview; close the open payment, for a cash order with `close-cash-payment`; Medusa's order edit with the new lines; stock of choices; our discounts, written last **before** the confirm, because the confirm calculates the amount; saves the whole plan in `metadata` of `order_change`, and `complete-change` does the rest from it, so a change that stopped halfway is finished later (`metadata` is emptied when the messages are out); `confirmOrderChange` of Medusa's order module; `move-dish-stock`, which checks only what the order takes extra; and Medusa's `createOrUpdateOrderPaymentCollectionWorkflow`, which updates or makes the payment collection (we never make a second one); **then we cancel a collection for which nothing is open any more, in whole cents**: Medusa leaves the old one when a cash order becomes zero or a difference turns negative, and can make one for a rest below a cent; a cash order gets no new cash payment, `record-cash` takes the new amount at pickup; a `change` row; then, after the workflow is finished, `start-payment` for more or `sendRefund` with the purpose `difference` for less | P02 |
| `enter-order` | Owner | Makes a cart for the customer and starts `place-order` with the owner as person and the channel `dashboard`. So there is one way to an order, with the same place, coupon, points and amounts. Medusa's draft orders are not used. `enterOrder` is a function with separate runs: the same key finds its cart again, and a refusal removes the cart. `previewEnteredOrder` gives the amounts and holds nothing. `queue-payment-link` sends the link | P02 |
| `queue-payment-link` | `enter-order`, `change-order` | Puts the message with the link to pay in the queue | P02 |
| `change-contact` | Owner | Name, phone, email. Not on a cancelled order. First the contact with `updateOrderWorkflow`; who did it and which fields stand in `metadata.contact_change` of the order, saved in the same write, without the contact itself. A change that is refused puts the earlier note back by itself: Medusa's undo adds to `metadata` and takes nothing out. Then `follow-contact-change`. After a stop in between the keys are still those of the old contact, so nobody claims the order with a half-saved one | P02 |

## Order steps

All lock the order, write `order_state_change`, and send the new state to dashboard, Telegram and customer.

| Workflow | Started by | Medusa inside | Made by |
| --- | --- | --- | --- |
| `start-preparing` | Staff | None | P02 |
| `make-ready` | Staff | The state and its log line first, then `complete-ready`: messages, choices, a missing reservation of a dish, `createFulfillmentWorkflow`, the link, `registerOrderFulfillmentStep`, and last `use-dish-stock`: the stock down and the reservation gone in one transaction. Every step looks at what is there, so it can run again. Not `createOrderFulfillmentWorkflow`: that lowers the stock and removes the reservation in two transactions, and Medusa keeps no history of a stock number, so after a stop in between nobody can see whether the pieces were taken | P02 |
| `hand-over`, also for several orders at once | Staff | Closes an open online payment first; `record-cash`; `markOrderFulfillmentAsDeliveredWorkflow`; points become final. For several, each order gets "handed over together with others" | P02 |
| `not-picked-up` | Staff, after the pickup time | None; closes an open link, frees the time, and writes `reversed` for what is still open, for every order | P02 |
| `correct-step` | Owner, with a reason | One step back, by `CORRECT_STEPS` ([money-rules.md](../money-rules.md#order-states)): ready to preparing with `undo-ready`, picked up to ready with `take-pickup-back`. The state and the note with the reason are saved together; the log line and one of these two follow. When it stops in between, `repair-orders` runs the same workflow again | P02 |
| `delay-order` | Staff | None; moves the booking by 15 minutes when that is possible. Who did it stands in `last_move` of the booking, saved together with the new time; then `follow-move` | P02 |
| `move-order` | Owner | None; a full time needs a second confirmation. Saved as with a delay; then `follow-move`. When `ordering.vatDay` is the pickup day and the tax day changes, the percentage of the new day counts: `updateOrderTaxLinesWorkflow`, new VAT in `order_line_amount` within the same amounts, `reversed` on the old day and `sale` on the new one, and a new receipt | P02 |
| `change-pickup-day` | Owner | None; shows the orders of that day | P02 |
| `set-day-hours` | Owner | None; shows the orders of that day | P28 |
| `make-order-pass` | Owner, while ordering is off | None; a link for one own test order | P28 |
| `stop-ordering`, `start-ordering` | Owner | None. The only way to change `ordering.enabled`; writes a version of the setting. `start-ordering` also empties `ordering.reopensAt` | P02 |
| `add-note` | Staff | None; writes `order_note` | P16 |

## Stock of choices

A choice with a stock number is a Medusa variant with its own inventory item. Its reservation does **not** get the order line's id, but `external_id` with order line and choice. Reason, read in `cancel-order-fulfillment.js`: with a second reservation on one line, Medusa stops with an error when a ready order is cancelled, or never gives that stock back.

Three steps in one file of P02 are the only ones that touch these reservations: `hold-choice-stock` (place, pay again, change), `use-choice-stock` (ready: number down, reservation gone) and `free-choice-stock` (expiry, cancel, change; after ready the number goes up again). A step back from ready to preparing is `free-choice-stock` and then `hold-choice-stock`. Every workflow that calls Medusa's step for the dish calls ours next to it.

## Dishes and customers

### Catalogue

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `set-availability` | Staff | Off, off until tomorrow, on; for a dish, a choice, or a choice on one dish | P10 |
| `save-dish` | Owner, job `publish-planned` | Refuses publishing without a VAT rate, a price, a category or an address; asks first when the allergens were not checked (FR-003) and when a new price ends an offer; writes the version | P10 |
| `copy-dish`, `set-dish-stock`, `save-dish-choices` | Owner | Copy as draft; stock number; choices of one dish | P10 |
| `save-choice-group`, `save-package`, `save-term`, `join-terms`, `save-category`, `save-order` | Owner | One subject each. `save-term` sends `shop.address.changed` when the address changes | P10 |
| `set-category-dishes` | Owner, on Medusa's page of a category | Puts dishes in a category or takes them out, with a version for each. Refused when a dish on the site would lose its last category | P10 |
| `remove-choice-group` | Owner | Deletes a choice group with its choices and their stock items. Refused with the names of the dishes that use it, or of the groups that wait on one of its choices | P10 |
| `remove-term` | Owner | Deletes an allergen, ingredient or diet. Refused with the names of the dishes and choices that use it; `join-terms` is the way for a double one | P10 |
| `mark-reported-addresses` | `reportMoved`: `shop.address.changed` and the job `moved-addresses` | Notes on a dish, package, category, tag or term which address the site knows, so a change is told once | P25 |
| `set-offer`, `end-offer` | Owner, job | Offer price with dates: Medusa's price list, together with `price_change` | P10 |
| `restore-version` | Owner | Puts an earlier version of a dish or package back, and answers which parts no longer exist and were left out. Stock numbers and what is off stay as they are now. Asks first when it publishes a dish whose allergens were not checked. There is no workflow that only saves a version: every workflow that changes a dish or package runs the step `write-version` | P10 |
| `import-dishes`, `export-dishes` | Owner | All rows or none; the file | P10 |
| `check-choice-stock` | Job | Compares orders with the reservations of choices and repairs with the three steps above | P10 |
| `set-vat-rate` | Owner | A percentage from a chosen day (FR-053) | P02 |
| `replace-photo` | Payload, owner | One new photo everywhere: product images, categories, packages, terms, and the settings `company.logo` and `restaurant.photo` | P06 |
| `refresh-search`, `count-sales-rank` | Jobs, `shop.settings.changed` with a new search key | A full rebuild through Medusa's own reindex; best-seller order of the last 90 days | P15 |

Two jobs of P10 have no workflow of their own. `publish-planned` starts `save-dish` and `save-package` through its function `publishPlanned`, dishes first. `return-availability`, at 00:00 and every 15 minutes, switches on what was off until tomorrow, unless someone changed it: `returnAvailability` does that under the lock of the catalogue.

### Customers and accounts

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `sign-in-with-password`, `use-sign-in-link`, `sign-in-with-google` | Site | The three ways to sign in | P14 |
| `finish-sign-in` | Only the three above | One end for all ways: linking, new account, limits, token | P14 |
| `ask-sign-in-link`, `ask-password-link` | Site | The link and its mail | P14 |
| `connect-google`, `disconnect-google` | Customer | Google at an account | P14 |
| `set-password`, `change-password` | Customer | By link; with the current one | P14 |
| `ask-email-change`, `confirm-email-change`, `undo-email-change` | Customer | New address, its confirmation, "this was not me" | P14 |
| `save-details`, `save-messages`, `save-pickup-time` | Customer | Details and preferences | P14 |
| `claim-orders` | Customer; the owner for one named order of a guest (`customer.claim`), with confirmation and the points shown first | Guest orders with the confirmed address, and their points. Not confirmed yet: sends the link first. An order of another account is refused | P14 |
| `ask-claim-link` | `claim-orders` of the customer, when the address is not confirmed yet | The link of the kind `claim_orders` and its mail `email_confirm`. Using it at `/account/link/use` notes the address as confirmed, signs in, and then adds the orders | P14 |
| `use-claim-link` | `/account/link/use` with a link of the kind `claim_orders` | Notes the address as confirmed and signs in; `claim-orders` follows by itself | P14 |
| `tell-staff-where-to-sign-in` | `ask-sign-in-link`, for the address of a staff member without a customer account | The mail `sign_in_link_staff`, without a link that signs in | P14 |
| `make-account-from-order` | Event `shop.order.received`, when the order has "wants an account" | A guest order whose customer asked for an account gets one, with the mail `sign_in_link_checkout`. An address that has an account already only marks the order for claiming | P14 |
| `order-again` | Site, for guests and customers | Into the current cart, today's prices, with `OrderAgain` as answer. Sets the origin `reorder_link` when it came from a link | P14 |
| `ask-privacy`, `confirm-privacy` | Site | Request for a copy or erasing; after confirming it sends `shop.privacy.confirmed` | P14 |
| `send-review`, `save-dish-for-customer`, `save-allergens`, `ask-stock-alert` | Site | Review that waits for approval, saved together with its alert `review_new`; heart; allergens with consent; stock alert | P11 |
| `ask-review-question` | Site, private order page | Answers once per received order that the page may ask for a review at Google, and notes the moment on the order | P13 |
| `ask-withdrawal` | Site, private order page | Request to withdraw, with its two mails. Changes nothing on the order | P13 |
| `correct-customer`, `send-password-link`, `sign-out-everywhere` | Owner | Corrections of an account | P21 |
| `correct-customer-address`, `remove-customer-address` | Owner | Adds, changes or removes an address of an account | P21 |
| `correct-customer-email` | Owner | Another email address: ends the open links and all sessions, and mails about it | P21 |
| `make-account-for-guest` | Owner | An account for a guest, with a link for a password by mail | P21 |
| `disconnect-google-by-staff` | Owner | Takes Google off an account and mails a link for a password | P21 |
| `correct-points`, `expire-points` | Owner, job | With key and lock per customer; by hand an order and an expiry date may be given | P21 |
| `check-order-points` | Events of an order | Compares the points of an order with what they should be, and repairs or gives an alert | P21 |
| `save-coupon` | Owner | Promotion, campaign and `coupon_rule` as one, with the one rule `shop_coupons` on the promotion. | P21 |
| `approve-review`, `answer-review` | Owner | Approved, refused or back to waiting; saves or removes the answer | P21 |
| `ask-to-erase-person` | Staff, with confirmation | Saves the request and sends `shop.privacy.confirmed`, so erasing by staff takes the same way as a customer's own request | P21 |
| `erase-person`, `export-person` | Staff; `shop.privacy.confirmed` | Waits for open orders, which the job `privacy-requests` looks at every 15 minutes. Removes every sign-in identity, because Medusa's own workflow removes only the first | P21 |
| `refuse-measuring` | Site, through `/refusals` | Removes the measuring values of every order with that visitor number | P26 |

**About `make-account-from-order`.** Today's shop has this moment (`GuestCheckout.php`: an order becomes paid and has the mark `_mino_account_opt_in`), but no screen of today sets the mark. So the function and its mail exist and nothing starts them, as now. Moved orders lose the mark, so nobody gets an account or a mail they do not expect.

### Requests and newsletter

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `take-request`, `handle-request` | Site, owner | Form requests | P22 |
| `signup`, `send-signup`, `confirm-signup` | Site, job, link in the mail | A newsletter signup until it is on the list | P22 |
| `set-newsletter` | Account (P14) | On or off for a customer. On answers `on`, `invited`, `busy` or `failed`, and leaves no signup waiting after the last two; off answers `null` | P22 |
| `opt-out` | Brevo's message | Cancels signups, switches the account off, writes `message_refusal` | P22 |
| `update-contact`, `forget-contact` | `shop.order.picked_up` with consent; `erase-person` | The contact at Brevo | P22 |
| `prepare-template` | Command | The confirmation mail in Brevo | P22 |

## Messages, staff and system

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `send-message` | `shop.message.queued`, job `messages` | Sends one row of `message` | P04 |
| `retry-message` | Owner, page "Status" | Sends a failed message again and writes the log | P04 |
| `block-address`, `release-address` | Lettermint's report, owner | `blocked_address`, also at Lettermint | P04 |
| `forget-receiver` | `erase-person`, `clean-up` | Empties receiver and values in `message` and Medusa's notification | P04 |
| `report-blocked-chat`, `clear-blocked-chat` | A Telegram message that is refused because the bot was blocked; the next one that arrives | One alert per time that a chat blocks the bot; takes the mark away again | P04 |
| `send-order-message` | Staff | Sends an order message again, or a note to the customer | P20 |
| `queue-refund-message` | `shop.refund.changed`, job `reminders` | One message per refund | P20 |
| `queue-staff-message` | Medusa's events for a new password and for verifying an email address of staff | The mail to a staff member | P20 |
| `send-reminders` | Job | Reminder before the pickup | P20 |
| `plan-review-request`, `send-review-requests` | `shop.order.picked_up`, job | Review requests with all their checks | P20 |
| `refuse-messages` | Site, through `/refusals` and `/api/afmelden` | Stops review requests or reminders for an address | P20 |
| `confirm-stock-alert`, `stop-stock-alert`, `send-stock-alerts` | Links in the mail, `shop.dish.changed` | Stock alerts | P20 |
| `change-mailbox` | `save-settings` | Asks the new address for the shop's alerts to confirm; the old one counts until then | P20 |
| `confirm-mailbox` | Link in the mail, `POST /store/shop/mailbox/confirm` | The new address counts; the old one hears it. Only the newest request works | P20 |
| `reset-second-step` | Owner | After a lost phone; ends every session | P03 |
| `save-settings` | Owner | One group with version, encrypted keys and the event | P03 |
| `report-unreadable-key` | Reading a setting whose key cannot be decrypted | One alert that the key must be typed again | P03 |
| `after-settings` | After `save-settings` | New webhook secret, `telegram-setup` for a new bot key, the alert `payment_way_on`, the address of the stock location | P28 |
| `save-chats` | Owner, `POST /admin/shop/telegram/chats` | The chats of the bots, saved apart from the settings of the bots; then `telegram-setup` | P28 |
| `refresh-site` | Owner | Empties caches | P28 |
| `invite-staff`, `invite-staff-again`, `link-invited-staff`, `save-staff`, `remove-staff` | Owner; accepted invitation | Staff with role and Telegram accounts. An invited person is linked only when no invitation is open for that address any more | P28 |
| `confirm-staff-email` | The staff member, with the code of the mail `staff_email_confirm` | The new address counts for signing in and for our row | P28 |
| `telegram-setup` | Owner, `after-settings` | Connection, commands and topics | P17 |
| `save-telegram-update` | Telegram's address | Saves a message before the answer 200 | P17 |
| `sync-card`, `repair-cards`, `forget-card` | Events of an order, job `order-alerts`, `clean-up` | The card of an order in a chat | P17 |
| `follow-membership` | Telegram says that the bot was removed from a chat or made administrator | Notes it at the chat, with an alert | P17 |
| `forget-messages` | `clean-up` | Takes personal data out of old Telegram messages | P17 |
| `move-chat` | Telegram says that a group has a new number | Changes the chat | P17 |
| `clean-up` | Job | Every period of data-model.md | P29 |
| `after-restore` | Command, after a restore | What must be right after a restore: jobs off, payments read again, caches empty | P29 |

## Printing and documents

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `print-receipt` | `shop.order.received`, staff | One job for a station | P18 |
| `handle-print-job` | Staff, events of an order | Release, retry, cancel; stops a job whose order changed | P18 |
| `claimNextJob`, `beginLeasedJob`, `finishLeasedJob`, `noteHeartbeat` in `printing/connector/` | The connector's four addresses | The connector's side of the queue. Functions, not workflows: the printing service does each in one transaction | P18 |
| `save-station` | Owner | Pair or withdraw | P18 |
| `make-document` | Received order, refund that is done, staff, customer | Receipt, refund receipt or invoice with its number, under `document:<kind>` | P18 |

## Reports, Google and statistics

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `make-report`, `make-tax-report` | Staff, owner | A file of a report; a large one and the order export go to `report_file` in the background | P19 |
| `send-report` | Jobs of 09:00 and 21:00 | A report to the chats, once per day | P19 |
| `send-order-event`, `send-algolia-order` | Events of an order, job `outside-copies` | `order_placed` and `purchase` to Google; the order to Algolia | P26 |
| `start-google-connection`, `finish-google-connection` | Owner | Sign-in at Google, each permission by itself. The return starts `finish-google-connection` through `finishConnection`, which also logs an attempt that was refused, cancelled or failed | P27 |
| `sync-google-menu` | Job, command | The menu on the business profile | P27 |
| `sync-product` | `shop.dish.changed`, jobs | A dish in Merchant Center: sent, or taken away | P27 |

## Workflows inside another one

No route, job or event starts these. They exist because Medusa cannot put one condition inside another, because a part must stay when what follows is refused, or because it needs a lock of its own. The inner workflows of `place-order` are at [`place-order`](#place-order).

| Workflow | Started by | Does | Made by |
| --- | --- | --- | --- |
| `restore-dish-version`, `restore-package-version` | `restore-version` | The part for a dish and the part for a package: leaves out what no longer exists, looks up photos by their number, and writes it | P10 |
| `put-attempt-on-session` | `start-payment`, `take-payment-at-medusa` | Number and state of the attempt on Medusa's payment session | P02 |
| `take-payment-at-medusa` | `settle-payment` | The paying attempt on the session, and then Medusa's `processPaymentWorkflow` | P02 |
| `close-cash-of-order`, `close-cash-for-change` | `settle-payment`; `change-order` | `close-cash-payment` when the order has an open cash payment | P02 |
| `end-hold`, `expire-checkout` | `expire-hold` | Frees the hold of an order that was not paid; that of a cart without an order | P02 |
| `resume-payments` | `sync-payments` | Goes on with attempts that stayed `creating` | P02 |
| `save-outside-refund`, `book-saved-refund`, `book-locked-chargeback` | `sync-payments` | A refund made at Mollie itself: saved, then booked with `book-refund`; a chargeback with `book-chargeback` | P02 |
| `end-refund` | `sync-payments` | What Mollie says about a refund at last: done or failed, with rows or alert | P02 |
| `save-refunds`, `save-return` | `sendRefund` | Step 1: the records, for an order and for a payment that goes back by itself | P02 |
| `send-one-refund`, `keep-refund-answer` | `sendRefund` | Steps 2 and 3, per record | P02 |
| `refund-by-hand-at-medusa`, `keep-refund-of-medusa` | `tellMedusa`, for `refund-by-hand` and `sync-payments` | Cash given back by hand, told to Medusa with `refundPaymentWorkflow`; then Medusa's order transaction when it is missing, with `addOrderTransactionStep`, and the id of that refund. `send-one-refund` writes a missing transaction too. Both take `withWholeOrder`, so a credit line that stopped halfway is thrown away first. Two runs, because the refund at Medusa cannot be undone when the second fails | P02 |
| `return-payment` | The function `returnPayment`, for a payment that may not be booked | Message to the customer and alerts, after `sendRefund` | P02 |
| `tell-cancel` | `finish-cancel` | Messages and alerts of a cancelled order | P02 |
| `book-difference-of-change`, `queue-order-details` | `change-order` | Medusa's payment collection of the difference and the state; the message with the changed order | P02 |
| `hand-over-order`, `leave-order-behind` | `hand-over`, `not-picked-up`, also for several orders | The step for one order, after an open payment was closed | P02 |
| `follow-move` | `delay-order`, `move-order`; `withWholeOrder` | Delay: the SMS. Then the VAT: when the day of the last sale row is not the present tax day, the rows and the VAT of the lines are written in one transaction, with the last sale as key. So it never books twice, and two moves after each other end right. Last the log line; without that line it runs again. An SMS with another time than the present one is not sent | P02 |
| `complete-ready`, `take-pickup-back`, `undo-ready` | `make-ready`, `correct-step`, `complete-half-step` | To ready: messages, stock and the fulfilment; picked up to ready: cash, place, points and `updateFulfillmentWorkflow` with `delivered_at: null`; ready to preparing: the stock of choices and dishes, and the fulfilment | P02 |
| `complete-half-step` | `withWholeOrder` | An order of which the state and the fulfilment do not match: finishes the ready or the step back that stopped | P02 |
| `return-refunded-stock` | `repair-orders` | The pieces of a refund that did not go back into the stock yet | P02 |
| `follow-contact-change` | `change-contact`; `withWholeOrder` | Removes the email when it was emptied, writes the keys on `order_record` and `coupon_use` from the contact that stands on the order, and last the log line; without that line it runs again | P02 |
| `finish-stopped-work` | `repair-orders`; `finishStoppedChange`, for `sync-payments` and the questions of the owner before a change, cancel or refund | Only the lock of `withWholeOrder`, which finishes everything that stopped; the difference of a change is settled after it | P02 |
| `refill-cart`, `add-old-discounts` | `reopen-cart` | The lines in the new cart; after the cancel, coupon, points and welcome offer | P13 |
| `begin-erasing-person` | `erase-person` | Takes the request for one run. With an open order it stays waiting; otherwise the mail about it is queued before the address is gone | P21 |
| `queue-log-line` | The step `log-action` | The line of a staff action in the topic "Log" of the Telegram group | P03 |
| `queue-receipt-mail` | `mailReceipt` of P18, at the events of an order | The mail with a receipt | P18 |
| `remove-old-cart`, `remove-old-order` | `clean-up` | One old cart; one old order, each under its lock | P29 |

## Steps that other parts put in their workflow

They are no workflows of their own: a step, or a function that puts several steps in the workflow that calls it (`apply-amounts` is `applyAmounts`, `close-cash-payment` is `closeCashPayment`, `take-again` is `takeAgain`). `raise-alert` is also a workflow, for a place that has none: `raiseAlertAlone`.

| Step | Made by |
| --- | --- |
| `queue-message`, `raise-alert` | P04 |
| `log-action` | P03 |
| `apply-amounts`, `close-attempt`, `close-cash-payment`, `take-again`, `hold-choice-stock`, `use-choice-stock`, `free-choice-stock`, `give-back-choice-stock`, `give-back-dish-stock`, `settle-order-points`, `write-price-change`, `write-version` | P02 |

## VAT by date

Medusa's tax rates say which dish has the low and which the high rate, through one rule per dish; there is no rate for "everything else", so a dish without a rate is noticed. The percentage itself has a start date in our table `vat_rate`. A small tax provider, Medusa's official way to add one, returns the percentage that counts on the tax day of the order: the day of ordering or the pickup day, by the setting `ordering.vatDay` (the bookkeeper's answer). A provider cannot reach our module `ledger`, so the `setTaxLineContext` hook reads `vat_rate` and passes the tax day and the percentage of each class; the provider only picks.

## Money in one place

`packages/money` has one function, `calculateAmounts`. It gets lines, rules and settings and returns every amount per line in whole cents: gross, package, coupon, points, net and VAT, and the totals per VAT rate. It reads no database and no clock. The cart, `place-order`, `change-order`, the old orders and the list of example carts all use it. `refundAmounts`, `changeAmounts` and `moveAmounts` in the same package do the same for refunds, changes and a new percentage. `divideAmount` in the same package is the only function that divides cents over lines or rates, with the rule for the last cent.
