# Plan P02: Money

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Example carts**: [carts.md](carts.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

**Contracts it follows**: [workflows.md](../001-nextjs-shop/contracts/workflows.md), [hooks.md](../001-nextjs-shop/contracts/hooks.md), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md), [data-model.md](../001-nextjs-shop/data-model.md), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md). The rules are M1 to M19 in [money-rules.md](../001-nextjs-shop/money-rules.md).

Nothing here was run. It was read on 26 December 2026 in the packages of Medusa 2.25.5, `@mollie/api-client` 4.7.0, WooCommerce 11.4.1 and today's shop code. The final round proves it (C29, C37).

## What Medusa does, and what we add

| Need | Medusa, used as it is | Ours, and why |
| --- | --- | --- |
| Cart, lines, prices | Cart module, `addToCartWorkflow`, `updateLineItemInCartWorkflow`, `deleteLineItemsWorkflow`, `refreshCartItemsWorkflow` | Choices, packages, limits: Medusa has none |
| If a coupon counts | Promotions with their rules and dates | The amount of every discount (M9, M10) and the use per person (M15) |
| Order | `completeCartWorkflow`, order module | State, own page key, fixed line amounts |
| Payment | Payment collection, session, payment, capture, refund | Provider for Mollie, every attempt in an own table (M1) |
| Refund | `refundPaymentWorkflow` | State at Mollie, division over payments, VAT rows |
| Cancel | `cancelOrderFulfillmentWorkflow`, `cancelOrderWorkflow` | The order of work around it (M6) |
| Order change | Medusa's order edit | Discounts, choice stock, difference (M13) |
| Ready, picked up | Fulfilment with pickup | Preparing, not picked up, delay, move |
| Stock | Inventory items and reservations | Stock of choices, freeing at the end of a hold |
| VAT | Tax region, rates, rule per dish | The percentage by date (FR-053) |
| Locks | Locking Module on Redis | Names and order of the locks |
| First set-up of a shop | Migration scripts, which `db:migrate` runs once | The content of that script |

No package is added outside [research.md](../001-nextjs-shop/research.md), section 5: `zod`, `date-fns`, `@date-fns/tz`, `libphonenumber-js`, `@mollie/api-client`.

## Files

All under `shop/`. **A** and **B** are the two builders.

```text
packages/shared/src/                     A   (mode.ts is P01's, limits.ts is P03's)
├── values/          fixed values, ORDER_STEPS, staff actions, message kinds
├── shapes/          one file per subject: catalogue, choices, cart, amounts, pickup, order,
│                    refund, receipt, staff, people, requests, measuring, report, site-settings
├── choices/         which groups show, and checking an answer
├── settings/        one schema per group, with its start values, and groups.ts
├── problems.ts, events.ts, dates.ts, phone.ts, cooling-off.ts
packages/money/src/                      A
├── cents.ts, divide.ts, vat.ts, discounts.ts, packages.ts, points.ts
├── calculate-amounts.ts, refund-amounts.ts, change-amounts.ts, index.ts
apps/medusa/src/
├── modules/         17 modules, each with models/, migrations/, service.ts, index.ts   B
│   ├── mollie/      payment provider                                                   B
│   ├── vat/         tax provider                                                       A
│   └── index.ts     the list that medusa-config.ts reads                               B
├── links/           B
├── migration-scripts/shop-base.ts      B
├── lib/             locks.ts, problem.ts, person-key.ts                                 B
├── workflows/
│   ├── hooks/       A, except complete-cart.ts (B) and payment-refunded.ts (A)
│   ├── cart/, vat/, catalogue/   A
│   ├── place/       B     place-order, repair, stock, amounts, points and coupon steps
│   ├── payments/    B
│   ├── refunds/     A     refund-order, refund-by-hand, book-refund, cancel-order
│   ├── orders/      A     order steps, change, enter, contact
│   └── stock/       B     choice-stock.ts, dish-stock.ts
├── jobs/            B     expire-holds, end-unpaid, sync-payments, repair-orders; A  check-prices
├── api/wp-json/mollie/v1/webhook/, api/rules/money.ts, subscribers/payments/   B
└── start-data/      B     150-orders.ts; the catalogue with coupons, 110 to 149, is P10's
tests/
├── carts/           B     the example carts, their runner, the reader of the current shop
├── money/           A and B, tests against a started Medusa
└── load/ordering.js B
```

The modules `documents`, `printing`, `people`, `reviews`, `requests`, `staff`, `telegram` are made here with tables and Medusa's generated functions only. After the merge of group 1 their service belongs to P18 (`documents`, `printing`), P14 (`people`), P21 (`reviews`), P22 (`requests`), P03 (`staff`) and P17 (`telegram`). The services of `dish`, `choices` and `packages` go to P10, the one of `system` to P03 for settings and P04 for messages and jobs. A new column stays P02's work and goes through the lead. `packages/shared` has no `index.ts`: its `package.json` opens each file by its own path, so two parts never change one list.

## Functions of other parts that are called

They are imported by path and name. No task waits for them: the paths are fixed in [between-parts.md](../001-nextjs-shop/contracts/between-parts.md), and nothing is type checked before the final round. This breaks the circle "P03 and P04 wait for the tables, the workflows need P03 and P04".

| Function | Path under `apps/medusa/src/` | Part |
| --- | --- | --- |
| `queueMessage`, `raiseAlert` | `workflows/messages/queue-message.ts`, `raise-alert.ts` | P04 |
| `defineJob` | `lib/jobs/run-job.ts` | P04 |
| `listen` | `lib/listen.ts` | P04 |
| `isReached`, `countAttempt` | `api/limits/count.ts` | P03 |
| `logAction` | `workflows/access/log-action.ts` | P03 |
| `readSettings`, `readKey` | `modules/system/settings/read.ts` | P03 |
| `mayLeave` | `packages/shared/src/mode.ts` | P01 |

## Who makes which workflow

Every table of [workflows.md](../001-nextjs-shop/contracts/workflows.md) names the maker of each workflow. This part makes the rows with P02:

| Section of workflows.md | Of this part |
| --- | --- |
| Cart, Ordering and paying, `cancel-order` and refunds, Changing and entering orders, Stock of choices | All |
| Order steps | All, with `stop-ordering` and `start-ordering`, except `set-day-hours` (P28) and `add-note` (P16) |
| Dishes and customers | `set-vat-rate`. P10 gets the steps `require-vat-rate`, `write-price-change` and `write-version` |

What other parts build on: P10 on those three steps, P21 on the points service with lots, P19 on `set-vat-rate`, for which it builds the address `/tax/rates`, P28 on `stop-ordering` and `start-ordering`, for which it builds the address `/ordering`, P13 on `coolingOff`.

The addresses under `/store/shop` and `/admin/shop` belong to P12, P13, P14 and P16. The only address of P02 is Mollie's.

## Amounts

`calculateAmounts` in `packages/money` is pure: no database, no clock, no floating point. Every step works in whole cents or in whole fractions. Rules A1 to A12, each with the code of today that proves it:

| # | Rule | Today |
| --- | --- | --- |
| A1 | Gross of a line = (dish price + prices of its choices) x amount | `ProductOptionsPipeline::applyPriceDeltas` |
| A2 | Order of discounts: amount per product, percentages, then fixed amounts and points. Within a kind: **the order in which they were added** (M10) | `sort_coupons_callback`, `class-wc-cart-totals.php`, with "sequential" on |
| A3 | Amount per product: amount x pieces, never more than what is left of the line | `apply_coupon_fixed_product` |
| A4 | Percentage: per line rounded **down** on what the earlier discounts left. Then the percentage of the whole, rounded **half down**; the missing cents go one per piece, dearest dish first, equal prices in cart order | `apply_coupon_percent`, `apply_coupon_remainder`, `wc_round_discount` |
| A5 | Fixed amount and points: the amount divided by the pieces of all lines with a price, rounded down, per piece, at most what is left; repeat with the rest; the last cents one per piece in the order of A4 | `apply_coupon_fixed_cart` |
| A6 | Package: counts per copy, only when every dish of it is there. Saving = basic price minus the price by its rule, rounded half up to cents, never negative. Extra prices of choices stay outside | `BundleDiscount::fromBundle`, `BundlePriceMode`, `PackageCart::isComplete` |
| A7 | The saving is divided over the lines of that copy in proportion to their basic prices with `divideAmount`. What does not fit goes to other lines of the copy, then to other lines. The total never goes below zero | `get_fees_from_cart`, the part "Negative fees" |
| A8 | VAT of a line: amount after coupons and points x rate / (100 + rate), rounded half down. VAT of a package saving: per copy and rate on the exact share, rounded half down, and taken off that rate. That VAT is divided over the lines of the copy with that rate by `divideAmount`, so the VAT of the lines adds up to the VAT per rate | `round_line_tax`, `BundleDiscount::roundTaxes` |
| A9 | Deposit `off`: nothing. `separate`: an own line with 0% VAT, outside every discount. `included`: it stays part of the dish price, is shown as its own amount, and discounts count on the whole price as today | `DepositFee::addFee` with `false` for taxable |
| A10 | Points earned: (total - deposit) x points per euro, rounded to 6 places, then `floor` or `round` | `PointsCalculator` |
| A11 | Points spent: worth rounded down to cents; at least the minimum; at most the maximum on dishes with VAT, before discounts, without deposit; points taken = discount really given / value of a point, rounded up | `LoyaltyRedemption`, `LoyaltyRedeemCap`, `LoyaltyDiscountAmount` |
| A12 | Total = the sum of the lines. Per rate: net = base + VAT. Per line and per rate add up to the same totals | FR-008 |

`divideAmount(amount, weights)` is the only function that divides cents: whole part first, then one cent each to the largest rest, equal rests in the order given.

**A8 when cents moved.** When A7 moves cents to a line with another rate, VAT counts on the cents really taken from each rate. The current shop does not do this. Example carts 84 and 85 show it, and it goes on the owner's list of differences.

**Refund.** `refundAmounts` gets the saved line amounts and what was refunded before. A piece of a line gives its share; the last piece gives what is left. A free amount is divided over the rates and over goods and deposit in proportion to what is left. All refunds together always equal the order, per rate. Points: earned and spent follow the refunded part of the total, rounded to a whole point (`OrderLedgerReconciler::targetFor`).

**Medusa's own totals** are never read for an amount. They are not rounded: in 10 of 60 combinations of a full discount, the sum in the way of `getLineItemTotals` left 0.00000000000000000001 euro instead of zero. So every comparison with Medusa is made after rounding to cents.

## Cart notes

Medusa has no fields for these. They are one zod schema, `CartNotes`, in the cart's `metadata.shop`: chosen time (day, start, end), way and method of paying, points wanted, `discountOrder` (codes and the word `points`, in the order they were added), remembered welcome offer, removed lines for the undo with the coupons of that moment, confirmed that they collect it, notice of review requests, measuring choice, note.

- Medusa copies cart metadata to the order. `place-order` moves the note to `order_note` and the rest to `order_record`, and leaves the order's metadata empty, so erasing a person has one place less.
- Name and phone stand on the cart's address, email on the cart, as [data-model.md](../001-nextjs-shop/data-model.md) says.
- A change of notes without a price writes only the cart (`updateCartsStep`) and does not calculate again, for the speed of SC-004.

## Locks

`lib/locks.ts` has `withOrderLock`, `withCartLock` (Medusa's `acquireLockStep` and `releaseLockStep`) and `underSmallLock` (`locking.execute`).

- `acquireLockStep` does not wait unless told to. So every call has `timeout: 30`, `ttl: 120`. A second click waits, reads again, and gets `already_done`.
- `ownerId` is made inside a `transform`, as Medusa does in `create-payment-session.js`. Outside it, all runs would share one id.
- No workflow of ours starts another one that locks the same thing, except as a step. As a step Medusa's lock step skips itself; ours does the same, because it is the same step.
- Small locks: 30 seconds to wait, 10 to hold, renewed by itself.

## Errors between workflows

Medusa turns an error into plain data when it passes from an inner to an outer workflow (`serializeError` keeps the fields, not the class). So a `ShopProblem` is thrown as a `MedusaError` with `code: "shop:<code>"` and its values as JSON in the message. `readProblem(error)` recognises it by that code. Nobody uses `instanceof`.

## Mollie

`modules/mollie/client.ts` is the only file that imports `@mollie/api-client`.

| Subject | Agreement |
| --- | --- |
| Time | The client has no setting for it and tries a 5xx answer three times. So each call races with 10 seconds. After that the result is `no_answer`, never "failed", because the request may still arrive |
| Keys | `mino-pay:<attempt id>`, `mino-refund:<refund record id>`, `mino-return:<attempt id>` |
| Finding back | Each payment and refund has its key in Mollie's `metadata`. Mollie forgets a key after an hour. So before a refund is sent, the provider reads the refunds of that payment and takes the one with the same key. For a payment that stays `creating` longer than 50 minutes the job looks in Mollie's list the same way. A card payment without an answer is never sent again, because its token works once and is not stored: the job looks in the list at once, and when our key is not there the attempt is `failed` |
| Refund number | The provider adds `{ key: number }` to `refunds` in the data it returns. Medusa stores that as `payment.data`. `refund-order` reads it from there and fills `refund_record` |
| Closing | Our step `close-attempt` closes at Mollie itself and writes `canceled` or `replaced`. Medusa throws away what a provider answers to `deletePayment`, so the provider's own closing is only a second safety |
| Where it may go | `mayLeave` of P01: pretend Mollie in `local`, only a `test_` key in `test` |

**Refund that got no answer.** Medusa blocks the same key for 15 minutes while its row is `pending` (`PENDING_REFUND_RECOVERY_MS`). The job tries again after that. The order shows "requested" in the meantime, without an alert in the first 20 minutes.

## What a payment means

One pure function, `decidePayment`, answers for M3. Input: our attempt, the order's state, what is open, Mollie's payment.

| Payment at Mollie | Order | Answer |
| --- | --- | --- |
| Paid, right amount, euro | Waiting or expired | Book, with the alert `late_payment` for a time that is full or impossible. Expired: take place, stock, coupon and points again, over the limit when needed, with an alert |
| Same, from an older attempt | Waiting or expired | Book this one, close the other |
| Same | Received, to be paid in the shop | Book, cancel the cash payment, tell staff not to collect (`paid_online_after_all`) |
| Paid, amount of an open difference | Any open state | Book on the difference |
| Paid | Already paid, or an old amount of a replaced attempt | Pay back, tell staff (`payment_sent_back`) and customer (`payment_returned`) |
| Paid | Cancelled | The same |
| Paid | Cancel requested | Book it. The state stays, and `sync-payments` starts the cancel again, which refunds it |
| Paid, any other difference in amount or currency | Any | Show, do not book (`payment_check`) |
| Failed, cancelled, expired | Waiting | Mark the attempt; the hold goes on until its end |
| Open, pending | Any | Nothing |
| Unknown number | None | Save, answer 200, nothing else |

## Stock

- A dish without a number has `manage_inventory` off and no reservation.
- `make-ready` first adds a missing reservation with `allow_backorder`: Medusa refuses to fulfil a dish that got a stock number after the order was placed.
- Expiry removes the reservations of the order lines; a late payment and a new attempt make them again.
- Lines are changed only in `waiting_for_payment`, `received` and `preparing`. After "ready" Medusa does not let an amount go below what was fulfilled; then a refund is the way.

## After an order change

Medusa's `createOrUpdateOrderPaymentCollectionWorkflow` leaves three cases open. `change-order` closes them right after the confirm:

| Case | What stays behind in Medusa | We do |
| --- | --- | --- |
| Cash order becomes zero | The approved cash payment of the old amount | Cancel that collection |
| Unpaid difference becomes zero or negative | The collection with the old difference | Cancel it, close its attempt; pay back when negative |
| No difference in cents, a rest far below a cent in Medusa | A new collection for that rest | Cancel it |

## Checked against Medusa 2.25.5

Paths are in `@medusajs/core-flows/dist` unless another package is named. "Yes" means that Medusa works this way. "No" means that an earlier text counted on it; the contracts now say the other way, and the tasks follow them.

| Point | Right | Source |
| --- | --- | --- |
| A workflow as a step skips its lock | Yes. Its waiting time is 0 without `timeout` | `locking/steps/acquire-lock.js:28`, `33` |
| Order: VAT, coupons, `afterPromotionsApplied`, amount to pay | Yes | `cart/workflows/refresh-cart-items.js:176`, `207`, `227`, `232` |
| A changed amount deletes the sessions | Yes | `cart/workflows/refresh-payment-collection.js:89`, `114` |
| Only the refresh reaches `afterPromotionsApplied` | Yes | Same file |
| `updateCartPromotionsWorkflow` `validate` can refuse every other start | **No** | `cart/workflows/create-carts.js:226` starts it for every new cart |
| `updateCartWorkflow` `validate` sees `promo_codes` | **No** | `cart/workflows/update-cart.js:19` takes them out before line 220 |
| `completeCartWorkflow` lists only `validate` | Yes | `cart/workflows/complete-cart.js:555`, `584`, `599` |
| `pending_authorization` makes an order without a payment | Yes | `payment/steps/authorize-payment-session.js:38` |
| Nothing to pay needs no session | Only when Medusa's total is exactly zero | `cart/steps/validate-cart-payments.js:28` |
| `updatePaymentSession` replaces all data and takes a state | Yes, in the module. The ready step does not pass the state | `payment/dist/services/payment-module.js:198` to `212`; `payment-collection/steps/update-payment-session.js:27` |
| A waiting session cannot be replaced | Yes | `payment-collection/steps/validate-payment-sessions-deletable.js:35` |
| `deletePayment` can tell the caller `cannot_close` | **No** | `payment/dist/services/payment-module.js:217` |
| `processPaymentWorkflow` books once | Yes | `payment/workflows/process-payment.js:120`, `137`; `order/steps/add-order-transaction.js:32` |
| `refundPaymentWorkflow` has a hook and a key, `refundPaymentsWorkflow` has not | Yes | `payment/workflows/refund-payment.js:139`, `212`; `refund-payments.js:77` |
| Medusa's own key is the id of its refund row | Yes | `payment/dist/services/payment-module.js:611` |
| Cancel refunds what is left and hides an error | Yes | `order/workflows/cancel-order.js:107`, `payment/steps/refund-payments.js:16` |
| Cancel refuses an open fulfilment | Yes | `order/workflows/cancel-order.js:48` |
| A second reservation on a line breaks a cancel | Yes | `order/workflows/cancel-order-fulfillment.js:87` |
| Every dish change removes written discounts | Yes | `order/workflows/compute-adjustments-for-preview.js:139` |
| The confirm updates or makes the payment collection | Yes, with three open cases, see above | `order/workflows/create-or-update-order-payment-collection.js:80` to `104` |
| A tax provider can look up `vat_rate` | **Not by itself**: providers live in the Tax Module's own container | `tax/dist/services/tax-provider.js:30` |
| `setTaxLineContext` in three workflows reaches the provider | Yes, as `additional_context` | `tax/steps/get-item-tax-lines.js:43` |
| `productVariantsUpdated` sees every price change | **No** | `product/workflows/update-products.js:332` writes prices itself |
| A deposit line can stand without a dish record | **No** | `cart/steps/validate-shipping.js:53`, `tax/dist/services/tax-module-service.js:189`, `198` |

## Hooks

One file per row of [hooks.md](../001-nextjs-shop/contracts/hooks.md), one handler per hook.

| Hook | File | Task |
| --- | --- | --- |
| `completeCartWorkflow` `validate` | `complete-cart.ts` | P02-T037 |
| `refreshCartItemsWorkflow` `afterPromotionsApplied` | `refresh-cart.ts` | P02-T022 |
| `updateCartPromotionsWorkflow` `setPromotionContext`, `validate` | `promotion-context.ts` | P02-T023 |
| `addToCartWorkflow` `validate`, `updateLineItemInCartWorkflow` `validate`, `updateCartWorkflow` `validate`, `createCartWorkflow` `validate` | `cart-lines.ts` | P02-T024 |
| `refundPaymentWorkflow` `paymentRefunded` | `payment-refunded.ts` | P02-T046 |
| `upsertTaxLinesWorkflow`, `updateTaxLinesWorkflow`, `updateOrderTaxLinesWorkflow` `setTaxLineContext` | `tax-day.ts` | P02-T025 |
| `createProductsWorkflow` `productsCreated`, `updateProductsWorkflow` `productsUpdated` | `products.ts` | P02-T026 |
| `updateProductVariantsWorkflow` `productVariantsUpdated`, `createProductVariantsWorkflow` `productVariantsCreated` | `prices.ts` | P02-T026 |

## Settled with the lead

The twenty faults that this part found are settled. The contracts now say what the tasks do.

| Subject | Stands in |
| --- | --- |
| The marker for a new coupon code, `promo_codes`, the tax day passed by the hook, `force_refresh`, prices written by `productsUpdated` | [hooks.md](../001-nextjs-shop/contracts/hooks.md) |
| Waiting 30 seconds for a lock, `ownerId` inside a `transform`, no answer from Mollie after 10 seconds, `close-attempt`, a session for nothing to pay, trying a refund again after 15 minutes, finding a refund by its key, cancelling payment collections with nothing open | [workflows.md](../001-nextjs-shop/contracts/workflows.md) |
| Fixed amounts and points in the order in which they were added | M10 in [money-rules.md](../001-nextjs-shop/money-rules.md) |
| Deposit as a variant of "Statiegeld" with rate 0, `email_key` and `phone_key` on `order_record` | [data-model.md](../001-nextjs-shop/data-model.md) |
| P02 merges types and tables first and waits for no function of P03 or P04; a maker per workflow; `shop-base.ts` for every shop | [roadmap.md](../001-nextjs-shop/roadmap.md), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md) |
| `@mollie/api-client` stays: it is Mollie's own and the most used. It is in maintenance mode, and its successor is too young. Only `modules/mollie/client.ts` imports it | [research.md](../001-nextjs-shop/research.md) |

## Limits and faults

| Fault | Handling |
| --- | --- |
| Two clicks on "order" | Cart lock, then the existing order is returned. An order without an attempt still gets one |
| Crash between Medusa's order and our record | `repair-orders`, every minute, after 3 minutes |
| Crash between our record and Mollie | The order waits without an attempt; the page offers to pay; the hold ends by itself |
| Mollie does not answer | Payment: the row stays `creating`, the same key again; a card payment is only looked up. Refund: `requested`, looked up first |
| Mollie message lost, double or out of order | State is always read at Mollie; `sync-payments` every 5 minutes |
| Error in the `paymentRefunded` hook | Medusa takes back its own rows, not the money. The same key gives a replay, so `book-refund` can be repeated and writes each row once |
| Redis away | No lock, so no order, payment or refund. The customer reads the general sentence, nothing is half done |
| Settings changed while ordering | `place-order` reads fresh settings and compares the total |
| Summer and winter time | Days and times through `dates.ts`, stored in UTC |
| 50 people at once | Small locks per day, coupon and customer; k6 script |

## Constitution and constraints

| Rule | Where kept |
| --- | --- |
| C1 | Every line in a task; a script counted lines, rules, hooks, workflows and tables |
| C2 to C4 | "What Medusa does, and what we add"; own code only with a reason |
| C6, C7, C29, C37 | Tests stand next to the code and are run by nobody before the final round. No task starts a check or a trial |
| C8 | Two builders and a second reader, "Order" in tasks.md |
| C10, C26 | Medusa, Mollie, Bun |
| C13, C36 | Tables have `old_id` where old records come in; no import code here |
| C19 | Refund, enter and change take a `StaffPerson` with the role owner and refuse any other |
| C20 | Tables carry the dates that the clean-up needs |
| C22 | The second reader's findings are fixed before the merge (T021, T061, T062) |
| C27 | Invented prices and people only |
| C33 | `decidePayment` |
| C34 | Start values of the settings |

## Not proven yet

| Point | Checked in | If it fails |
| --- | --- | --- |
| Amounts equal the current shop | Final round, money check 4 and the carts next to the current shop | `packages/money` only |
| Payment, refund and cancel at Mollie | Money checks 1 to 3, 6, 8 | `modules/mollie`, `workflows/payments`, `workflows/refunds` |
| Places and stock with many people | Money check 5, k6 | `modules/pickup`, `hooks/complete-cart.ts` |
| Undo of a nested workflow after a late error | Money check 2 | `workflows/place` |
