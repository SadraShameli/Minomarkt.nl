# Contract: Workflows

**Data**: [data-model.md](../data-model.md) | **Rules**: [money-rules.md](../money-rules.md)

The site, the dashboard, Telegram, jobs and Mollie's messages change data only through these workflows. Two channels never have their own version of a rule. A route, command or job does four things: check who it is, check the input with a schema from `packages/shared`, start the workflow, and turn the answer into text.

## Rules for every workflow

| Rule | Detail |
| --- | --- |
| Locks | The outermost workflow takes the locks. Medusa's own workflows run inside it as a step (`runAsStep`). **A Medusa workflow that runs as a step skips its own lock** (read in `acquire-lock.js`), so a workflow that wraps a cart workflow must lock the cart itself |
| Order of locks | Cart, order, pickup day, coupon, points of a customer. Always in this order, so two workflows never wait for each other |
| Names of locks | The cart id, the order id, `pickup:<day>`, `coupon:<promotion id>`, `points:<customer id>` |
| Time of a lock | 120 seconds for an order or cart. A call to Mollie stops after 10 seconds, so a cancel with several calls still fits. Every run passes its own `ownerId`, so a run that took too long can never release the lock of another. The three small locks are held only while counting and writing, with `locking.execute`, which also renews itself |
| Once | Every workflow that changes money, points, stock or messages gets a key. The same key again gives the same answer and changes nothing |
| Undo | Every step that writes has an undo step. A step that called Mollie does not undo by guessing: it leaves the row open and a job asks Mollie |
| Person | Every start has an actor: customer, guest, staff member, system. Staff actions write `action_log`, also when refused |
| Order states | Only through `ORDER_STEPS`. A step that is no longer possible gives `already_done` or `not_possible_now` with the current state |
| Events | Sent after the outermost workflow is finished, never halfway |
| Refusal | A `ShopProblem` with a code from [shared-types.md](shared-types.md), never a free text |

## Cart

All lock the cart and end with `applyAmounts` (see [hooks.md](hooks.md)).

| Workflow | Started by | Does |
| --- | --- | --- |
| `make-cart` | Site, `enter-order` | Region NL, the shop's address with country NL (M17) and the one pickup way with price 0. Medusa refuses to finish a cart without them |
| `add-dish` | Site, order again | Checks choices, stock, allergens to avoid, limits and preorder day. Then Medusa's `addToCartWorkflow` with the price from Medusa plus the choices |
| `change-line`, `remove-line`, `restore-line` | Site | Amount, other choices, undo of a removal |
| `add-package`, `change-package`, `remove-package` | Site | All dishes of a package as one. Refused with the name of the dish that is not available |
| `add-coupon`, `remove-coupon` | Site | Our own checks (M15), then Medusa's `refreshCartItemsWorkflow` with the new list of `promo_codes`. Not `updateCartPromotionsWorkflow` by itself: that one never reaches our amounts step |
| `set-points` | Site | How many points to spend; nothing is held yet |
| `remember-welcome` | Site, after the welcome page | Puts the offer on the cart when it qualifies and no other coupon is there |
| `join-carts` | Site, at sign-in | Guest cart into the account's cart; nothing is lost |
| `set-details` | Site | Name, phone, email, note, chosen time, way of paying. Survives a reload |

## Ordering and paying

### When a Mollie payment is made

Medusa calls a payment provider as soon as a cart gets a payment session. A Mollie payment made at that moment could be paid without an order. A payment made while the order is still being made could be paid while Medusa takes the order back. So:

1. Our provider's `initiatePayment` does **not** call Mollie. It returns `pending`.
2. `authorizePayment` returns `pending_authorization` as long as the session has no Mollie number. Medusa then makes the order without a payment.
3. Only after the order exists, `start-payment` makes the Mollie payment.

| Provider function | Does |
| --- | --- |
| `initiatePayment` | Nothing at Mollie; stores the session id |
| `authorizePayment` | No Mollie number: `pending_authorization`. With a number: reads the payment at Mollie; paid gives `captured`, everything else `pending_authorization` |
| `capturePayment` | Nothing at Mollie: iDEAL and card are taken at once |
| `cancelPayment`, `deletePayment` | Closes the payment at Mollie if Mollie allows it, and returns `closed` or `cannot_close`. The provider never writes our tables: the workflow that called it marks the attempt `canceled` or `replaced` |
| `refundPayment` | Makes the refund with the key Medusa passes on, and returns Mollie's refund number. **Refuses a key that does not start with `mino-`.** See "Cancel" below |
| `updatePayment` | Keeps what it is given. No call to Mollie |
| `getPaymentStatus`, `retrievePayment` | Reads Mollie |
| `getWebhookActionAndData` | Always "not supported": Medusa's own payment address stays unused (M2) |

### `place-order`

Input: cart, expected total, chosen time, way of paying, agreed changes, key from the page. Locks the cart.

| Step | What |
| --- | --- |
| 1 | The cart already has an order: return that order with its open payment attempt and stop. Pressing the button twice never starts a second attempt |
| 2 | Ordering is open, details are complete, the attempts limit is not reached |
| 3 | Prices, choices, stock and discounts again, with fresh data. Another total than the customer saw: stop with `total_changed` and the list of changes |
| 4 | Payment session at Medusa for the way of paying, `pp_system_default` for cash |
| 5 | Medusa's `completeCartWorkflow` as a step. Its `validate` hook takes the pickup place, coupon use and points ([hooks.md](hooks.md)) |
| 6 | Own order record, line amounts, order id on the booking, coupon use and points. `hold-choice-stock` (see below) |
| 7 | State: `received` for cash or nothing to pay, otherwise `waiting_for_payment` with the end of the hold |
| 8 | Messages of that state, written with the order |

After the workflow, `start-payment` runs when something must be paid online. Steps 6 to 8 do **not** use Medusa's hooks `beforePaymentAuthorization` and `orderCreated`: Medusa marks them internal and does not list them as usable. A crash between 5 and 6 is found by the job `repair-orders`, every minute. It looks only at orders older than 3 minutes without an own record, takes the cart's lock, looks again, and then does steps 6 to 8 through Medusa's link between order and cart. Steps 6 to 8 accept rows that already exist, so the job and a slow `place-order` never undo each other.

### Payment workflows

| Workflow | Started by | Locks | Does |
| --- | --- | --- | --- |
| `start-payment` | After `place-order`, `retry-payment`, `change-order` | Order | Writes the attempt with its own key as `creating`; makes the payment at Mollie with that key; writes number and pay address; sets them on Medusa's session with `updatePaymentSession`. That function replaces the session's whole `data` and does not add a key, so the caller passes the old data, the new data, amount, currency and state together. No answer from Mollie: the row stays `creating`, and the job repeats the call with the same key |
| `retry-payment` | Site, private order page | Order | M4 and M18: takes place, stock, coupon and points again if they were freed, closes the old attempt, then `start-payment` |
| `change-way-of-paying` | Site, staff | Order | M4: closes the open session or cash payment, makes the other |
| `settle-payment` | Mollie's message, return from paying, job | Order | Reads the payment at Mollie and follows M3. To book: puts the paying attempt on the session, then Medusa's `processPaymentWorkflow` as a step with "successful". That makes the payment, the capture and the order's transaction once, also when repeated: Medusa skips a transaction that exists. An amount that is owed after an order change is on the payment collection that Medusa made at the change, with the same step. Then state, sale rows, messages. Anything that may not be booked is paid back or shown, as M3 says |
| `record-cash` | Inside `hand-over` | The order's lock, from `hand-over` | Medusa's `capturePaymentWorkflow` on the cash payment |
| `expire-hold` | Job, every minute | Order | M18: first asks Mollie, then frees place, stock, coupon and points |
| `end-unpaid` | Job | Order | Cancels an unpaid order after its pickup time |
| `sync-payments` | Job, every 5 minutes | Per order | M2: all open payments, refunds that are not done, and chargebacks and refunds made at Mollie |

### `cancel-order` and refunds

| Workflow | Started by | Does |
| --- | --- | --- |
| `cancel-order` | Staff, customer while unpaid, `end-unpaid`, refund of everything before pickup | M6, in that order. Medusa's `cancelOrderWorkflow` runs last, after Mollie accepted every refund or the owner recorded it by hand. Then `reversed` rows for what is still open in the ledger |
| `refund-order` | Owner: lines, a free amount, or all | Shows first (`preview`), then does it with the key of that preview. Medusa's `refundPaymentWorkflow` with the key, once per payment. Not `refundPaymentsWorkflow`: it has no hook and no key. A payment that was not booked goes to Mollie directly (M7) |
| `refund-by-hand` | Owner | Records money given back in the shop, or after a refusal |
| `book-refund` | Medusa's `paymentRefunded` hook, `sync-payments` | Amount rows per VAT rate, points, document |
| `book-chargeback` | `sync-payments` | Amount rows on the day it happened, alert |

**Cancel, and Medusa's own refund.** `cancelOrderWorkflow` always tries to refund what Medusa thinks is left: captured minus Medusa's refunds. After a chargeback, a refund made in Mollie's own screens or money given back by hand, that is too much, and the customer would be paid twice. Medusa passes such a refund the key of its own refund row (`refund.idempotency_key ?? refund.id`), never ours. So the Mollie provider refuses every key without `mino-`. Medusa then writes the error to its log and finishes the cancel (`refund-payments.js` catches it). Money leaves only through `refund-order` and `refund_record`.

### Changing and entering orders

| Workflow | Started by | Does |
| --- | --- | --- |
| `change-order` | Owner | M13, in this order: preview; close the open payment; Medusa's order edit with the new lines; stock of choices; our discounts, written last **before** the confirm, because the confirm calculates the amount; Medusa's `confirmOrderEditRequestWorkflow`, which by itself updates or makes the payment collection (we never make a second one); for an open cash order a new cash payment on it; a `change` row; then pay or pay back the difference |
| `enter-order` | Owner | Makes a cart for the customer and starts `place-order` with the owner as person. So there is one way to an order, with the same place, coupon, points and amounts. Medusa's draft orders are not used |
| `change-contact` | Owner | Name, phone, email |

## Order steps

All lock the order, write `order_state_change`, and send the new state to dashboard, Telegram and customer.

| Workflow | Started by | Medusa inside |
| --- | --- | --- |
| `start-preparing` | Staff | None |
| `make-ready` | Staff | `createOrderFulfillmentWorkflow` |
| `hand-over`, also for several orders at once | Staff | Closes an open online payment first; `record-cash`; `markOrderFulfillmentAsDeliveredWorkflow`; points become final |
| `not-picked-up` | Staff, after the pickup time | None; frees the time |
| `delay-order` | Staff | None; moves the booking by 15 minutes when that is possible |
| `move-order` | Owner | None; a full time needs a second confirmation |
| `close-day`, `reopen-day` | Owner | None; shows the orders of that day |
| `stop-ordering`, `start-ordering` | Owner | None |

## Stock of choices

A choice with a stock number is a Medusa variant with its own inventory item. Its reservation does **not** get the order line's id, but `external_id` with order line and choice. Reason, read in `cancel-order-fulfillment.js`: with a second reservation on one line, Medusa stops with an error when a ready order is cancelled, or never gives that stock back.

Three steps in one file are the only ones that touch these reservations: `hold-choice-stock` (place, pay again, change), `use-choice-stock` (ready: number down, reservation gone) and `free-choice-stock` (expiry, cancel, change; after ready the number goes up again). Every workflow that calls Medusa's step for the dish calls ours next to it.

## Dishes and customers

| Workflow | Started by | Does |
| --- | --- | --- |
| `set-availability` | Staff | Off, off until tomorrow, on; for a dish, a choice, or a choice on one dish |
| `return-availability` | Job, 00:00 and every 15 minutes | What was off until tomorrow, unless someone changed it |
| `save-dish` | Owner | Refuses publishing without a VAT rate or checked allergens; saves the version |
| `set-vat-rate` | Owner | A percentage from a chosen day (FR-053) |
| `set-offer`, `end-offer` | Owner, job | Offer price with dates: Medusa's price list, together with `price_change` |
| `save-version`, `restore-version`, `publish-planned` | Owner, job | Versions and planned publishing of dishes and packages |
| `replace-photo` | Payload, owner | One new photo everywhere |
| `correct-points`, `expire-points` | Owner, job | With key and lock per customer |
| `claim-orders` | Customer | Guest orders with the confirmed address, and their points |
| `erase-person`, `export-person` | Staff, customer | Waits for open orders |
| `approve-review`, `answer-review` | Owner | |
| `take-request`, `handle-request` | Site, owner | Form requests |

## VAT by date

Medusa's tax rates say which dish has the low and which the high rate, through one rule per dish; there is no rate for "everything else", so a dish without a rate is noticed. The percentage itself has a start date in our table `vat_rate`. A small tax provider, Medusa's official way to add one, returns the percentage that counts on the tax day of the order: the day of ordering or the pickup day, by the setting `vat_day` (the bookkeeper's answer). The `setTaxLineContext` hook passes that day.

## Money in one place

`packages/money` has one function, `calculateAmounts`. It gets lines, rules and settings and returns every amount per line in whole cents: gross, package, coupon, points, net and VAT, and the totals per VAT rate. It reads no database and no clock. The cart, `place-order`, `change-order`, the preview of a refund, the old orders and the list of 100 example carts all use it. `divideAmount` in the same package is the only function that divides cents over lines or rates, with the rule for the last cent.
