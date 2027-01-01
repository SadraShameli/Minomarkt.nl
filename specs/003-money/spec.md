# P02 Money

## What it does

This part is the ground under all others. It has no page of its own.

- **For customers:** the price is right to the cent, one press gives one order, a payment is never lost and never taken twice, and money comes back by itself when it should.
- **For staff:** every order has one state with clear steps, a cancel brings the money back or says that it did not, and nobody can go around the rules.
- **For the owner:** refunds of a part, orders by phone and changes to an order keep the VAT right, and a new VAT rate starts on a chosen day.
- **For the other parts:** shared types, all tables, one function for amounts, one set of workflows, and the script that sets up every shop.

## Scenarios

**Amounts**

1. **Given** dishes with 9% and 21%, **When** the cart is calculated, **Then** the lines, the VAT per rate and the total agree to the cent.
2. **Given** a percentage coupon, an amount and points, **When** all three are on one cart, **Then** they are taken off in today's order and saved per line in whole cents.
3. **Given** a package next to a coupon, **When** the cart is calculated, **Then** the coupon counts on the full line prices, the package saving on the basic dish prices, and the total is never below zero.
4. **Given** a dish with a separate deposit, **When** a coupon and points are used, **Then** the deposit stays whole, is an own line with 0% VAT, and earns no points.
5. **Given** a cart below the minimum of the remembered welcome offer, **When** a dish is added that passes it, **Then** the offer comes by itself, and it leaves again when the dish is removed.
6. **Given** a person who used a coupon with a limit of one, **When** they order again with only the same phone number, **Then** it is refused before the order is made.
7. **Given** a package with a dish that is off, **When** a customer adds it, **Then** the whole package is refused with the name of that dish.
8. **Given** a preorder dish for Saturday, **When** a dish for Sunday is added, **Then** it is refused with the reason, and only times on Saturday are offered.

**Ordering and paying**

9. **Given** a placed order, **When** the price or name of a dish changes, **Then** the order keeps its own.
10. **Given** a filled checkout, **When** the customer presses the button twice, **Then** there is one order with one payment at Mollie.
11. **Given** a paid order, **When** Mollie's message comes three times and late, **Then** payment, kitchen receipt, confirmation and points happen once.
12. **Given** no answer from Mollie while a payment is made, **When** the job runs, **Then** the same payment is used and no second one exists.
13. **Given** a first attempt that failed and a second that is paid, **When** the first is paid after all, **Then** it is paid back by itself, and staff and customer are told.
14. **Given** a customer who changed to paying in the shop, **When** the older online payment is paid, **Then** the order is paid and staff are told not to collect.
15. **Given** a payment with another amount, **When** it arrives, **Then** nothing is booked and staff see it at once.
16. **Given** a refund made in Mollie's own screens or a chargeback, **When** the job sees it, **Then** it stands on the order and in the figures of the day it happened, the state stays, and that amount cannot be refunded again.
17. **Given** a made-up message on Mollie's address, **When** it arrives, **Then** the answer is 200, nothing changes, and nobody learns whether the number exists.
18. **Given** 50 people and one free place, **When** they order at the same moment, **Then** one gets it, 49 read that the time is full, and nobody sees a server error.
19. **Given** an unpaid order, **When** the hold ends, **Then** Mollie is asked first; then place, stock, coupon use and points are free, the state is "payment expired" and one mail goes out.
20. **Given** an expired order, **When** its pickup time passes without a payment, **Then** it is cancelled, without a second mail.
21. **Given** an expired order whose payment arrives late for a full time, **When** it is booked, **Then** the order goes on over the limit and staff get an alert.

**Changing, entering, VAT**

22. **Given** a customer on the phone, **When** the owner enters an order, **Then** it has the same place, coupon, points and amounts as an order from the site.
23. **Given** a paid order with a coupon, **When** the owner adds a dish, **Then** only the difference is open, the order stays valid, and the coupon stays.
24. **Given** a paid order, **When** the owner removes a dish of a package, **Then** the package saving goes, and the difference is paid back.
25. **Given** a wrong step, **When** it is corrected, **Then** a new entry with person, time and reason stands next to the old one.
26. **Given** a new rate from 1 January, **When** an order falls on or after that day, **Then** it gets the new rate, and older orders keep theirs.
27. **Given** an order with nothing to pay, **When** it is placed, **Then** it is received at once, without a payment at Mollie.
28. **Given** 20 pieces of a dish in the cart, **When** one more is added alone or in a package, **Then** it is refused with the limit.

**Cancelling and refunding**

29. **Given** a paid order, **When** staff cancel it, **Then** "cancel requested" is saved first, the open payment is closed, place and stock are freed, the money goes back once, and the order is cancelled when Mollie has accepted it.
30. **Given** Mollie refuses the refund, **When** staff cancel, **Then** the order shows "cancel requested" with an alert, and the owner can try again or record that it was paid back by hand.
31. **Given** an order with two payments, **When** a part is refunded, **Then** it comes from the newest first, each up to what is left.
32. **Given** a refund that was accepted and fails days later, **When** the job sees it, **Then** opposite rows are written, staff are told, and a new attempt is possible, also when the order is already cancelled.
33. **Given** an order with a refund of a part, **When** the rest is cancelled, **Then** the customer gets exactly the rest.

**Steps**

34. **Given** a ready order that nobody collects, **When** staff mark it not picked up, **Then** the time is freed, the dish stock is not given back, and points follow FR-015. **When** it is collected after all, **Then** all of that is set right.
35. **Given** two members of staff who press the same step, **When** both arrive, **Then** it happens once and the second reads who did it.
36. **Given** ten ready orders of which one was cancelled, **When** they are handed over together, **Then** nine are picked up and the tenth is named.

37. **Given** an order that was marked picked up by mistake, **When** the owner puts the step back with a reason, **Then** it is ready again, the cash counts as still to receive, earned points are pending, nothing is deleted, the customer hears nothing, and every next step, also a cancel, is possible.
38. **Given** a cash order that is ready, **When** the customer opens an online payment and stops, **Then** nothing changes; **When** the customer pays, **Then** staff are told not to collect.

**Money that adds up**

39. **Given** a paid order that became cheaper, **When** the difference is paid back, **Then** the figures go down once, and a later cancel ends at exactly zero.
40. **Given** a payment that was paid twice, **When** one goes back by itself, **Then** the figures and what is left to refund stay as with one payment.
41. **Given** a refund in Mollie's own screens just before one of ours, or a chargeback that is reversed weeks later, **When** the job runs, **Then** both are found.
42. **Given** the pickup day decides the VAT and a new rate from 1 January, **When** an order moves from 30 December to 2 January, **Then** it has the new rate within the same total, and the old day ends at zero.
43. **Given** the server stops between Medusa's order and ours and is back after 6 minutes, **When** the jobs run, **Then** the order still has its place, coupon and points.
44. **Given** a payment that comes in while the order is being cancelled, **When** it is booked, **Then** it is paid back, the customer gets no confirmation, and the figures end at zero.
45. **Given** a cart from before a new VAT rate, **When** it is ordered on or after that day, **Then** the order has the new rate.
46. **Given** a paid order with an unpaid difference, **When** it is not picked up, **Then** only that difference is taken back in the figures, on a day that is not in a closed period.

**Coupon conditions**

47. **Given** a coupon with a maximum amount, not for offers, for some dishes or categories, for some email addresses, or for a number of items, **When** a cart changes, **Then** it counts by the rules of the coupon, and a refusal names its own reason.

**A change after a refund**

48. **Given** a paid order of which a dish or an amount was refunded, **When** the owner changes the order, **Then** the refunded piece cannot be removed again, and a removed dish gives back only what was left on it.

## Edge cases

| Case                                                                | What happens                                                                                   |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| The customer sees a total, and a price changes                      | `total_changed` with the list of changes; nothing is ordered                                   |
| A price, choice or package disappears while in the cart             | The line is named and must be chosen again; the cart still opens                               |
| A coupon ends between adding and ordering                           | It leaves the cart, the total changes, the customer agrees again                               |
| Payment while a cancel is running                                   | The lock makes one wait. The payment is then refunded in the cancel                            |
| A coupon is only for some email addresses and none is filled in yet | It waits with `coupon_email`; at ordering it is refused without the right address              |
| Mollie cannot close an open payment                                 | It is marked as replaced; if it is paid, it is paid back                                       |
| A dish may go below zero                                            | It can still be ordered; staff get `stock_below`                                               |
| Second equal refund within an hour                                  | "Waiting", tried again after the hour, without an alert                                        |
| Money given back by hand, then a cancel                             | Our provider refuses Medusa's own refund, so nobody is paid twice                              |
| A stock number is set after the order was placed                    | "Ready" adds the missing reservation first                                                     |
| Points gone at the moment of ordering                               | Refused before the order, the cart stays                                                       |
| Points short when a late payment is booked                          | Balance below zero, shown to staff (FR-031)                                                    |
| A day is closed after orders were made                              | The orders stay; the workflow gives the list                                                   |
| The clock changes between hold and pickup                           | Moments are in UTC, days in Dutch time                                                         |
| Deposit set to "included"                                           | Works as today: discounts count on the whole price. The owner decides whether that stays (M10) |

## What Medusa does, and what we add

| Need                   | Medusa, used as it is                                                                                                      | Ours, and why                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Cart, lines, prices    | Cart module, `addToCartWorkflow`, `confirmVariantInventoryWorkflow`, `deleteLineItemsWorkflow`, `refreshCartItemsWorkflow` | Choices, packages, limits: Medusa has none                          |
| If a coupon counts     | Promotions with their rules and dates                                                                                      | The amount of every discount (M9, M10) and the use per person (M15) |
| Order                  | `completeCartWorkflow`, order module                                                                                       | State, own page key, fixed line amounts                             |
| Payment                | Payment collection, session, payment, capture, refund                                                                      | Provider for Mollie, every attempt in an own table (M1)             |
| Refund                 | `refundPaymentWorkflow`                                                                                                    | State at Mollie, division over payments, VAT rows                   |
| Cancel                 | `cancelOrderFulfillmentWorkflow`, `cancelOrderWorkflow`                                                                    | The order of work around it (M6)                                    |
| Order change           | Medusa's order edit                                                                                                        | Discounts, choice stock, difference (M13)                           |
| Ready, picked up       | Fulfilment with pickup                                                                                                     | Preparing, not picked up, delay, move                               |
| Stock                  | Inventory items and reservations                                                                                           | Stock of choices, freeing at the end of a hold                      |
| VAT                    | Tax region, rates, rule per dish                                                                                           | The percentage by date (FR-053)                                     |
| Locks                  | Locking Module on Redis                                                                                                    | Names and order of the locks                                        |
| First set-up of a shop | Migration scripts, which `db:migrate` runs once                                                                            | The content of that script                                          |

## Mollie

`modules/mollie/client.ts` is the only file that imports `mollie-api-typescript`.

| Subject         | Agreement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Time            | The client stops each request after 10 seconds (`timeoutMs`) and never repeats one by itself (`retryConfig`). After that the result is `no_answer`, never "failed", because the request may still have arrived                                                                                                                                                                                                                                                                                                         |
| Answers         | The client checks every answer with its own shape. An accepted payment, refund or page of a list that it does not recognise is read again with ours, from the text of the answer. So a number is kept, and one odd old row does not hide a whole list. Only when that fails too the result is `no_answer`. Lists are asked page by page, and only the start of the next page is taken from Mollie's link                                                                                                               |
| Keys            | `mino-pay:<attempt id>`, `mino-refund:<refund record id>`, `mino-return:<attempt id>:<number of the try>`                                                                                                                                                                                                                                                                                                                                                                                                              |
| Finding back    | Each payment and refund has its key in Mollie's `metadata`. Mollie forgets a key after an hour. So before a refund is sent, the provider reads the refunds of that payment and takes the one with the same key. For a payment that stays `creating` longer than 50 minutes the job looks in Mollie's list the same way. A card payment without an answer is never sent again, because its token works once and is not stored: the job looks in the list at once, and when our key is not there the attempt is `failed` |
| Refund number   | The provider adds `{ key: number }` to `refunds` in the data it returns. Medusa stores that as `payment.data`. `sendRefund` reads it from there and fills `refund_record`                                                                                                                                                                                                                                                                                                                                              |
| Closing         | Our step `close-attempt` closes at Mollie itself and writes `canceled` or `replaced`. Medusa throws away what a provider answers to `deletePayment`, so the provider closes nothing itself. A payment that Mollie cannot close and that is paid after all follows M3                                                                                                                                                                                                                                                   |
| Where it may go | `mayLeave` of P01: pretend Mollie in `local`, only a `test_` key in `test`                                                                                                                                                                                                                                                                                                                                                                                                                                             |

**Refund that got no answer.** Medusa blocks the same key for 15 minutes while its row is `pending` (`PENDING_REFUND_RECOVERY_MS`). The job tries again after that. The order shows "requested" in the meantime, without an alert in the first 20 minutes.

## What a payment means

One pure function, `decidePayment`, answers for M3. Input: our attempt, the order's state, what is open, Mollie's payment.

| Payment at Mollie                                | Order                                                | Answer                                                                                                                                                                            |
| ------------------------------------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paid, right amount, euro                         | Waiting or expired                                   | Book, with the alert `late_payment` for a time that is full or impossible. Expired: take place, stock, coupon and points again, over the limit when needed, with an alert         |
| Same, from an older attempt                      | Waiting or expired                                   | Book this one, close the other                                                                                                                                                    |
| Same                                             | Received, preparing or ready, to be paid in the shop | Cancel the cash payment, book, tell staff not to collect (`paid_online_after_all`). The sale stands already                                                                       |
| Same                                             | Not picked up, and never paid                        | The same, and a new `sale` for what was reversed. The state stays                                                                                                                 |
| Paid, right amount                               | Picked up, paid in the shop                          | Pay back, tell staff and customer                                                                                                                                                 |
| Paid, amount of an open difference               | Any open state                                       | Book on the difference                                                                                                                                                            |
| Paid                                             | Already paid, or an old amount of a replaced attempt | Pay back, tell staff (`payment_sent_back`) and customer (`payment_returned`)                                                                                                      |
| Paid                                             | Cancelled                                            | The same                                                                                                                                                                          |
| Paid                                             | Cancel requested, and not paid before                | Book it, and write the `sale` when there is none, without confirmation, kitchen receipt or points. The state stays, and `sync-payments` starts the cancel again, which refunds it |
| Paid, any other difference in amount or currency | Any                                                  | Show, do not book (`payment_check`)                                                                                                                                               |
| Failed, cancelled, expired                       | Waiting                                              | Mark the attempt; the hold goes on until its end                                                                                                                                  |
| Open, pending                                    | Any                                                  | Nothing                                                                                                                                                                           |
| Unknown number                                   | None                                                 | Save, answer 200, nothing else                                                                                                                                                    |

## Locks

`lib/locks.ts` has `withOrderLock`, `withCartLock` (Medusa's `acquireLockStep` and `releaseLockStep`) and `underSmallLock` (`locking.execute`).

- `acquireLockStep` does not wait unless told to. So every call has `timeout: 30`, `ttl: 120`. A second click waits, reads again, and gets `already_done`.
- `ownerId` is made inside a `transform`, as Medusa does in `create-payment-session.js`. Outside it, all runs would share one id.
- No workflow of ours starts another one that locks the same thing, except as a step. As a step Medusa's lock step skips itself; ours does the same, because it is the same step.
- **Money goes out only after the lock is free.** A workflow that is started from inside a locked one waits for its own lock and fails. So the locked run decides and saves, and answers what must follow; when it has released the lock, the function that started it runs `sendRefund`, `cancel-order` or `finish-cancel`. That holds for `settle-payment`, `change-order`, `hand-over` and `sync-payments`.
- Small locks: 30 seconds to wait, 10 to hold, renewed by itself.

## Checked against Medusa 2.25.5

Paths are in `@medusajs/core-flows/dist` unless another package is named. "Yes" means that Medusa works this way. "No" means that an earlier text counted on it; the contracts now say the other way, and the tasks follow them.

| Point                                                                                                    | Right                                                                                                                    | Source                                                                                                                    |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| A workflow as a step skips its lock                                                                      | Yes. Its waiting time is 0 without `timeout`                                                                             | `locking/steps/acquire-lock.js:28`, `33`                                                                                  |
| Order: VAT, coupons, `afterPromotionsApplied`, amount to pay                                             | Yes                                                                                                                      | `cart/workflows/refresh-cart-items.js:176`, `207`, `227`, `232`                                                           |
| A changed amount deletes the sessions                                                                    | Yes                                                                                                                      | `cart/workflows/refresh-payment-collection.js:89`, `114`                                                                  |
| Only the refresh reaches `afterPromotionsApplied`                                                        | Yes                                                                                                                      | Same file                                                                                                                 |
| `updateCartPromotionsWorkflow` `validate` can refuse every other start                                   | **No**                                                                                                                   | `cart/workflows/create-carts.js:226` starts it for every new cart                                                         |
| `updateCartWorkflow` `validate` sees `promo_codes`                                                       | **No**                                                                                                                   | `cart/workflows/update-cart.js:19` takes them out before line 220                                                         |
| `completeCartWorkflow` lists only `validate`                                                             | Yes                                                                                                                      | `cart/workflows/complete-cart.js:555`, `584`, `599`                                                                       |
| `pending_authorization` makes an order without a payment                                                 | Yes                                                                                                                      | `payment/steps/authorize-payment-session.js:38`                                                                           |
| Nothing to pay needs no session                                                                          | Only when Medusa's total is exactly zero                                                                                 | `cart/steps/validate-cart-payments.js:28`                                                                                 |
| `updatePaymentSession` replaces all data and takes a state                                               | Yes, in the module. The ready step does not pass the state                                                               | `payment/dist/services/payment-module.js:198` to `212`; `payment-collection/steps/update-payment-session.js:27`           |
| A waiting session cannot be replaced                                                                     | Yes                                                                                                                      | `payment-collection/steps/validate-payment-sessions-deletable.js:35`                                                      |
| `deletePayment` can tell the caller `cannot_close`                                                       | **No**                                                                                                                   | `payment/dist/services/payment-module.js:217`                                                                             |
| `processPaymentWorkflow` books once                                                                      | Yes                                                                                                                      | `payment/workflows/process-payment.js:120`, `137`; `order/steps/add-order-transaction.js:32`                              |
| `refundPaymentWorkflow` has a hook and a key, `refundPaymentsWorkflow` has not                           | Yes                                                                                                                      | `payment/workflows/refund-payment.js:139`, `212`; `refund-payments.js:77`                                                 |
| Medusa's own key is the id of its refund row                                                             | Yes                                                                                                                      | `payment/dist/services/payment-module.js:611`                                                                             |
| Cancel refunds what is left and hides an error                                                           | Yes                                                                                                                      | `order/workflows/cancel-order.js:107`, `payment/steps/refund-payments.js:16`                                              |
| Cancel refuses an open fulfilment                                                                        | Yes                                                                                                                      | `order/workflows/cancel-order.js:48`                                                                                      |
| Medusa cancels the old cash payment at a change                                                          | **No**: `ids` is passed where the step reads `paymentIds`                                                                | `payment-collection/workflows/cancel-payment-collection.js:60`, `payment/steps/cancel-payment.js:13`                      |
| A cash payment that is not cancelled can still be recorded later                                         | Yes                                                                                                                      | `payment/dist/services/payment-module.js:364`                                                                             |
| `markPaymentCollectionAsPaid` takes an open difference in cash                                           | Yes, only for a collection that is `not_paid`                                                                            | `order/workflows/mark-payment-collection-as-paid.js:29`                                                                   |
| A session can be replaced after its payment was cancelled                                                | Yes                                                                                                                      | `payment-collection/steps/validate-payment-sessions-deletable.js:41`                                                      |
| A step that fails undoes the whole workflow around it                                                    | Yes                                                                                                                      | `orchestration/dist/transaction/transaction-orchestrator.js:512`                                                          |
| Cancelling a fulfilment can be undone                                                                    | **No**: its last step has no undo                                                                                        | `order/workflows/cancel-order-fulfillment.js:261`                                                                         |
| Medusa counts a refund as done when Mollie accepts it, and refuses more than what is left by its own sum | Yes                                                                                                                      | `payment/dist/services/payment-module.js:473`, `payment/workflows/refund-payment.js:32`                                   |
| A key that is tried again brings its old row back                                                        | Yes, so the newest refund can be another one                                                                             | `payment/dist/services/payment-module.js:585`                                                                             |
| A refresh without `force_refresh` makes new VAT lines for the whole cart                                 | **No**, only for the lines passed to it                                                                                  | `cart/workflows/refresh-cart-items.js:172`                                                                                |
| VAT lines of an order can be made again                                                                  | Yes, without `item_ids` for the whole order                                                                              | `order/workflows/update-tax-lines.js`                                                                                     |
| A delivered fulfilment can be cancelled                                                                  | **No**, but `updateFulfillmentWorkflow` takes `delivered_at: null`, and then it can                                      | `fulfillment/dist/services/fulfillment-module-service.js:788`, `types/dist/workflow/fulfillment/update-fulfillment.d.ts`  |
| An order line can be delivered twice                                                                     | **No**: the second time stops with an error                                                                              | `order/dist/utils/actions/deliver-item.js:31`                                                                             |
| A list from `setPromotionContext` works with the operator `in`                                           | Yes; without a coupon that counts the list is `none`, because an empty one gives invalid SQL (tried in a started Medusa) | `promotion/dist/utils/validations/promotion-rule.js`, `compute-actions/build-promotion-rule-query-filter-from-context.js` |
| A second reservation on a line breaks a cancel                                                           | Yes                                                                                                                      | `order/workflows/cancel-order-fulfillment.js:87`                                                                          |
| Every dish change removes written discounts                                                              | Yes                                                                                                                      | `order/workflows/compute-adjustments-for-preview.js:139`                                                                  |
| The confirm updates or makes the payment collection                                                      | Yes, with three open cases, see above                                                                                    | `order/workflows/create-or-update-order-payment-collection.js:80` to `104`                                                |
| A tax provider can look up `vat_rate`                                                                    | **Not by itself**: providers live in the Tax Module's own container                                                      | `tax/dist/services/tax-provider.js:30`                                                                                    |
| `setTaxLineContext` in three workflows reaches the provider                                              | Yes, as `additional_context`                                                                                             | `tax/steps/get-item-tax-lines.js:43`                                                                                      |
| `productVariantsUpdated` sees every price change                                                         | **No**                                                                                                                   | `product/workflows/update-products.js:332` writes prices itself                                                           |
| A deposit line can stand without a dish record                                                           | **No**                                                                                                                   | `cart/steps/validate-shipping.js:53`, `tax/dist/services/tax-module-service.js:189`, `198`                                |
