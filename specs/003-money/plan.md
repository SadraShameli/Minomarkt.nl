# Plan P02: Money

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Example carts**: [carts.md](carts.md), [cart-amounts.md](cart-amounts.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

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
| Cancel | Medusa's steps that undo a fulfilment, `cancelOrderWorkflow` | The order of work around it (M6) |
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
├── calculate-amounts.ts, refund-amounts.ts, change-amounts.ts, move-amounts.ts, index.ts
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
│   ├── payments/    B     also take-again.ts, cash-payment.ts
│   ├── refunds/     A     send-refund, refund-order, refund-by-hand, book-refund, cancel-order, finish-cancel
│   ├── orders/      A     order steps, a step back, change, enter, contact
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
| `orderPassWorks`, `useOrderPass` | `modules/system/order-pass.ts` | P28 |

## Who makes which workflow

Every table of [workflows.md](../001-nextjs-shop/contracts/workflows.md) names the maker of each workflow. This part makes the rows with P02:

| Section of workflows.md | Of this part |
| --- | --- |
| Cart, Ordering and paying, `cancel-order` and refunds, Changing and entering orders, Stock of choices | All, except `reopen-cart` (P13) |
| Order steps | All, with `stop-ordering` and `start-ordering`, except `set-day-hours` and `make-order-pass` (P28) and `add-note` (P16) |
| Dishes and customers | `set-vat-rate`. P10 gets the steps `write-price-change` and `write-version`, and `readVatClasses` |

What other parts build on: P10 on those three steps, P21 on the points service with lots, P19 on `set-vat-rate`, for which it builds the address `/tax/rates`, P28 on `stop-ordering` and `start-ordering`, for which it builds the address `/ordering`, P13 on `coolingOff`.

The addresses under `/store/shop` and `/admin/shop` belong to P12, P13, P14 and P16. The only address of P02 is Mollie's.

## Amounts

`calculateAmounts` in `packages/money` is pure: no database, no clock, no floating point. Every step works in whole cents or in whole fractions. Rules A1 to A12, each with the code of today that proves it:

| # | Rule | Today |
| --- | --- | --- |
| A1 | Gross of a line = (dish price + prices of its choices) x amount | `ProductOptionsPipeline::applyPriceDeltas` |
| A2 | Order of discounts: amount per product, percentages, then fixed amounts and points. Within a kind: **the order in which they were added** (M10), but a coupon with a maximum number of items comes after one without, and a smaller maximum before a larger one | `sort_coupons_callback`, `class-wc-cart-totals.php`, with "sequential" on |
| A3 | Amount per product: amount x pieces, never more than what is left of the line. With a maximum number of items: at most the price of one piece, x the pieces that still count | `apply_coupon_fixed_product` |
| A4 | "Dearest first" is the price per piece before every discount, equal prices in cart order; the lines are also gone through in this order when a coupon has a maximum number of items. Percentage: per line rounded **down** on what the earlier discounts left. With a maximum number of items it counts on that share of the line: left / pieces x the pieces that still count. Then the percentage of the whole, rounded **half down**; the missing cents go one per piece, dearest dish first, equal prices in cart order | `apply_coupon_percent`, `apply_coupon_remainder`, `wc_round_discount` |
| A5 | Fixed amount and points: the amount divided by the pieces of all lines that have something left, rounded down, per piece, at most what is left; repeat with the rest; the last cents one per piece in the order of A4 | `apply_coupon_fixed_cart` |
| A6 | Package: counts per copy, only when every dish of it is there. Saving = basic price minus the price by its rule, rounded half up to cents, never negative. Extra prices of choices stay outside | `BundleDiscount::fromBundle`, `BundlePriceMode`, `PackageCart::isComplete` |
| A7 | The saving is divided over the lines of that copy in proportion to their basic prices with `divideAmount`. What a line cannot take, because less is left, goes to the other lines of that copy, divided with `divideAmount` in proportion to what is left on them, and what still remains to the lines outside the copy in the same way. Copies go in the order of the cart. The total never goes below zero | `get_fees_from_cart`, the part "Negative fees" |
| A8 | VAT of a line: amount after coupons and points x rate / (100 + rate), rounded half down. VAT of a package saving: per copy and rate on the exact share, rounded half down, and taken off that rate. In a rate from which a package saving was taken, the VAT that remains is divided over all lines of that rate by `divideAmount`, in proportion to their net amounts. So the VAT of the lines adds up to the VAT per rate, and a line without anything left has none. A rate without anything left has no VAT | `round_line_tax`, `BundleDiscount::roundTaxes` |
| A9 | Deposit `off`: nothing. `separate`: an own line with 0% VAT, outside every discount. `included`: it stays part of the dish price, and discounts count on the whole price as today. `depositCents` then only tells how much deposit is in the price: it is information for the screen and for the points (A10), and is never added to the total. Carts 92 and 93 show it | `DepositFee::addFee` with `false` for taxable |
| A10 | Points earned: (total - deposit) x points per euro, rounded to 6 places, then `floor` or `round` | `PointsCalculator` |
| A11 | Points spent: worth rounded down to cents; at least the minimum; at most the maximum on dishes with VAT, before discounts, without deposit; points taken = discount really given / value of a point, rounded up | `LoyaltyRedemption`, `LoyaltyRedeemCap`, `LoyaltyDiscountAmount` |
| A12 | Total = the sum of the lines. Per rate: net = base + VAT. Per line and per rate add up to the same totals | FR-008 |

`divideAmount(amount, weights)` is the only function that divides cents: whole part first, then one cent each to the largest rest, equal rests in the order given.

**A8 when cents moved.** When A7 moves cents to a line with another rate, VAT counts on the cents really taken from each rate. For such a copy the VAT per rate is that of the cents taken from it, rounded half down, instead of that of the exact share. The current shop does not do this: it can leave a minus in one rate. Example carts 84 and 85 show it. The difference can be more than 30 cents per rate. On the owner's list of differences: 84 has today €0.10 and -€0.01, new €0.10 and €0.00; 85 has today €0.13 and -€0.02, new €0.11 and €0.00.

**When discounts take nearly everything**, the current shop limits the package saving on amounts without VAT and can end some cents off. In about 3,800 random carts that happened 23 times. In 20 of them 1 cent stays to pay where nothing should be left, in two others 2 and 41 cents, and once nothing where 4 cents should be left. No cart of the 112 has it. The new shop takes exactly what the saving is, never below zero. This stands on the same list.

**Exactly half a cent in a package saving.** A6 rounds it up, always. The current shop calculates `base - base x (1 - percent)` with floating point and then rounds, so it sometimes ends 1 cent lower: 10% of €8.45 is €0.84 today and €0.85 here. This also happens in ordinary carts. No cart of the 112 has it. This stands on the same list, and so do the next two.

**Percentages that floating point cannot hold**, such as 29, 35, 57 and 58%: `floor` in `apply_coupon_percent` can end 1 cent lower on a line today. The missing cent then goes to the dearest dish, so the total stays equal and the VAT can differ by 1 cent.

**A separate deposit and a package saving.** Today the package saving may also take off the deposit, because its limit counts all fees that came before it. Here the deposit stays outside every discount (A9).

**Conditions of a coupon.** `checkCoupon` says for each coupon if it counts and for which lines. `calculateAmounts` gets those lines and calculates A3 and A4 only on them. A fixed amount always counts on all lines (M15). Examples K1 to K11 in [carts.md](carts.md#conditions-of-a-coupon).

**Refunds, changes and a new percentage.**

| # | Rule |
| --- | --- |
| R1 | Pieces of a line: the share is pieces / pieces that are left. Gross, package, coupon, points and VAT are each what is left of them x the share, rounded half up; net is gross minus the three discounts. The last piece gives everything that is left |
| R2 | A free amount is divided over all lines, also the deposit, by `divideAmount` in proportion to the net that is left. Per line the share is that amount / the net that is left; package, coupon, points and VAT follow it, rounded half up, and gross is net plus the three discounts. The whole net of a line gives everything that is left |
| R3 | A change: **what was refunded is frozen.** Its gross, discounts, net and VAT stay as they were booked. Only the rest is calculated again, as a cart in which the refunded pieces never were, with the coupons and points that stand on the order. A line is its refunded part plus its new rest. After a refund of a free amount the pieces stay: the rest of a line is its new gross minus the gross that was refunded, and a package saving or an amount per product counts for the same part of it. A coupon with a fixed amount and points give the rest only what the refunded part did not use, so nobody gets them twice; a maximum on points counts on the whole order, with the refunded part. A coupon with a maximum number of items counts the refunded pieces that had it: the rest gets the maximum minus those. The discount stands spread over a line, so refunding 1 of 4 pieces of which 2 counted uses half a piece. When cents leave it open how many had it, the lower number counts, and the rest never gets it on fewer pieces than are booked on it now. When a refund fails, money can stand on a line without pieces: it stays there as it was, until it is refunded again. The saving that was booked on the dishes that stay in a package copy stays as booked, as long as the change takes no dish out of that copy; a refunded dish counts as present. The same dish with other choices counts as still there. Only when the change itself takes a dish out does the saving go, for what is left of the copy. A copy of which nothing was refunded is calculated as in a cart. A line of which something was refunded keeps its price; other choices become a new line. The rows are new minus old per rate and part; a row of only zeros is not written. A refunded piece stays on its line and cannot be removed (`not_possible_now`), and Medusa's amount of the line never goes below it. A dish that is removed after a free amount was refunded becomes exactly its refunded part (paths 46 and 47, examples 113 to 115) |
| R4 | A new percentage after a move: gross and discounts stay. Per line the VAT of what is left is net x rate / (100 + rate), rounded half down |

The share of a refund is calculated and saved when its record is written, and counts as refunded in `order_line_amount` from that moment. When the refund fails, it is given back. So two refunds that run after each other never take the same cents, also when the first has no answer yet.

**A refund that fails after a move.** The move keeps the share of that refund at the old percentage. `giveBackRefund` takes the share off "refunded" again. When the percentage of its line changed since, it also gives the rows that bring the share to the percentage of now: `reversed` at the old one and `sale` at the new one, with the same net, so every rate ends at zero after a full refund.

So all refunds together always equal the order, per rate, in every order of pieces and amounts. A script checked this on 4,000 random rows of refunds.

**Money of a refund.** The part that we owe because the order became cheaper goes back first, with the purpose `difference` and without rows. Only what was refunded with the purpose `order` counts as "refunded before". Points: earned and spent follow the refunded part of the total, first rounded to six places as today, and then to a whole point (`OrderLedgerReconciler::targetFor`, `OrderLifecycleClassifier::refundedFraction`).

**Medusa's own totals** are never read for an amount. They are not rounded: in 10 of 60 combinations of a full discount, the sum in the way of `getLineItemTotals` left 0.00000000000000000001 euro instead of zero. So every comparison with Medusa is made after rounding to cents.

## Cart notes

Medusa has no fields for these. They are one zod schema, `CartNotes`, in the cart's `metadata.shop`: chosen time (day, start, end), way and method of paying, points wanted, `discountOrder` (codes and the word `points`, in the order they were added), remembered welcome offer, removed lines for the undo with their places and the coupons of that moment, `handledActions` (the last 50 keys with their answer, so the same key changes nothing the second time), confirmed that they collect it, notice of review requests, measuring choice, note.

- Medusa copies cart metadata to the order. `place-order` moves the note to `order_note` and the rest to `order_record`, and leaves the order's metadata empty, so erasing a person has one place less.
- Name and phone stand on the cart's address, email on the cart, as [data-model.md](../001-nextjs-shop/data-model.md) says.
- A change of notes without a price writes only the cart (`updateCartsStep`) and does not calculate again, for the speed of SC-004.

## Locks

`lib/locks.ts` has `withOrderLock`, `withCartLock` (Medusa's `acquireLockStep` and `releaseLockStep`) and `underSmallLock` (`locking.execute`).

- `acquireLockStep` does not wait unless told to. So every call has `timeout: 30`, `ttl: 120`. A second click waits, reads again, and gets `already_done`.
- `ownerId` is made inside a `transform`, as Medusa does in `create-payment-session.js`. Outside it, all runs would share one id.
- No workflow of ours starts another one that locks the same thing, except as a step. As a step Medusa's lock step skips itself; ours does the same, because it is the same step.
- **Money goes out only after the lock is free.** A workflow that is started from inside a locked one waits for its own lock and fails. So the locked run decides and saves, and answers what must follow; when it has released the lock, the function that started it runs `sendRefund`, `cancel-order` or `finish-cancel`. That holds for `settle-payment`, `change-order`, `hand-over` and `sync-payments`.
- Small locks: 30 seconds to wait, 10 to hold, renewed by itself.

## Errors between workflows

Medusa turns an error into plain data when it passes from an inner to an outer workflow (`serializeError` keeps the fields, not the class). So a `ShopProblem` is thrown as a `MedusaError` with `code: "shop:<code>"` and its values as JSON in the message. `readProblem(error)` recognises it by that code. Nobody uses `instanceof`.

## Mollie

`modules/mollie/client.ts` is the only file that imports `@mollie/api-client`.

| Subject | Agreement |
| --- | --- |
| Time | The client has no setting for it and tries a 5xx answer three times. So each call races with 10 seconds. After that the result is `no_answer`, never "failed", because the request may still arrive |
| Keys | `mino-pay:<attempt id>`, `mino-refund:<refund record id>`, `mino-return:<attempt id>:<number of the try>` |
| Finding back | Each payment and refund has its key in Mollie's `metadata`. Mollie forgets a key after an hour. So before a refund is sent, the provider reads the refunds of that payment and takes the one with the same key. For a payment that stays `creating` longer than 50 minutes the job looks in Mollie's list the same way. A card payment without an answer is never sent again, because its token works once and is not stored: the job looks in the list at once, and when our key is not there the attempt is `failed` |
| Refund number | The provider adds `{ key: number }` to `refunds` in the data it returns. Medusa stores that as `payment.data`. `sendRefund` reads it from there and fills `refund_record` |
| Closing | Our step `close-attempt` closes at Mollie itself and writes `canceled` or `replaced`. Medusa throws away what a provider answers to `deletePayment`, so the provider's own closing is only a second safety |
| Where it may go | `mayLeave` of P01: pretend Mollie in `local`, only a `test_` key in `test` |

**Refund that got no answer.** Medusa blocks the same key for 15 minutes while its row is `pending` (`PENDING_REFUND_RECOVERY_MS`). The job tries again after that. The order shows "requested" in the meantime, without an alert in the first 20 minutes.

## What a payment means

One pure function, `decidePayment`, answers for M3. Input: our attempt, the order's state, what is open, Mollie's payment.

| Payment at Mollie | Order | Answer |
| --- | --- | --- |
| Paid, right amount, euro | Waiting or expired | Book, with the alert `late_payment` for a time that is full or impossible. Expired: take place, stock, coupon and points again, over the limit when needed, with an alert |
| Same, from an older attempt | Waiting or expired | Book this one, close the other |
| Same | Received, preparing or ready, to be paid in the shop | Cancel the cash payment, book, tell staff not to collect (`paid_online_after_all`). The sale stands already |
| Same | Not picked up, and never paid | The same, and a new `sale` for what was reversed. The state stays |
| Paid, right amount | Picked up, paid in the shop | Pay back, tell staff and customer |
| Paid, amount of an open difference | Any open state | Book on the difference |
| Paid | Already paid, or an old amount of a replaced attempt | Pay back, tell staff (`payment_sent_back`) and customer (`payment_returned`) |
| Paid | Cancelled | The same |
| Paid | Cancel requested, and not paid before | Book it, and write the `sale` when there is none, without confirmation, kitchen receipt or points. The state stays, and `sync-payments` starts the cancel again, which refunds it |
| Paid, any other difference in amount or currency | Any | Show, do not book (`payment_check`) |
| Failed, cancelled, expired | Waiting | Mark the attempt; the hold goes on until its end |
| Open, pending | Any | Nothing |
| Unknown number | None | Save, answer 200, nothing else |

## Stock

- A dish without a number has `manage_inventory` off and no reservation. "May go below zero" is Medusa's `allow_backorder`; "low" counts from the dish's own limit, else from `ordering.lowStockAt`.
- `make-ready` first adds a missing reservation with `allow_backorder`: Medusa refuses to fulfil a dish that got a stock number after the order was placed.
- Expiry removes the reservations of the order lines; a late payment and a new attempt make them again.
- Lines are changed only in `waiting_for_payment`, `received` and `preparing`. After "ready" Medusa does not let an amount go below what was fulfilled; then a refund is the way.

## After an order change

Medusa's `createOrUpdateOrderPaymentCollectionWorkflow` leaves three cases open. `change-order` closes them right after the confirm. A cash order needs a step before it: `close-cash-payment` cancels the payment with `cancelPaymentStep({ paymentIds })`, reads `canceled_at` back, because that step only logs an error, and sets the collection to `not_paid`. Then Medusa changes the amount of that same collection instead of making a new one. If the change fails after this, nothing is lost: `record-cash` takes the open amount through `markPaymentCollectionAsPaid`.

| Case | What stays behind in Medusa | We do |
| --- | --- | --- |
| Cash order becomes zero | The collection, with nothing open | Cancel that collection |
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
| Medusa cancels the old cash payment at a change | **No**: `ids` is passed where the step reads `paymentIds` | `payment-collection/workflows/cancel-payment-collection.js:60`, `payment/steps/cancel-payment.js:13` |
| A cash payment that is not cancelled can still be recorded later | Yes | `payment/dist/services/payment-module.js:364` |
| `markPaymentCollectionAsPaid` takes an open difference in cash | Yes, only for a collection that is `not_paid` | `order/workflows/mark-payment-collection-as-paid.js:29` |
| A session can be replaced after its payment was cancelled | Yes | `payment-collection/steps/validate-payment-sessions-deletable.js:41` |
| A step that fails undoes the whole workflow around it | Yes | `orchestration/dist/transaction/transaction-orchestrator.js:512` |
| Cancelling a fulfilment can be undone | **No**: its last step has no undo | `order/workflows/cancel-order-fulfillment.js:261` |
| Medusa counts a refund as done when Mollie accepts it, and refuses more than what is left by its own sum | Yes | `payment/dist/services/payment-module.js:473`, `payment/workflows/refund-payment.js:32` |
| A key that is tried again brings its old row back | Yes, so the newest refund can be another one | `payment/dist/services/payment-module.js:585` |
| A refresh without `force_refresh` makes new VAT lines for the whole cart | **No**, only for the lines passed to it | `cart/workflows/refresh-cart-items.js:172` |
| VAT lines of an order can be made again | Yes, without `item_ids` for the whole order | `order/workflows/update-tax-lines.js` |
| A delivered fulfilment can be cancelled | **No**, but `updateFulfillmentWorkflow` takes `delivered_at: null`, and then it can | `fulfillment/dist/services/fulfillment-module-service.js:788`, `types/dist/workflow/fulfillment/update-fulfillment.d.ts` |
| An order line can be delivered twice | **No**: the second time stops with an error | `order/dist/utils/actions/deliver-item.js:31` |
| A list from `setPromotionContext` works with the operator `in` | Yes; without a coupon that counts the list is `none`, because an empty one gives invalid SQL (tried in a started Medusa) | `promotion/dist/utils/validations/promotion-rule.js`, `compute-actions/build-promotion-rule-query-filter-from-context.js` |
| A second reservation on a line breaks a cancel | Yes | `order/workflows/cancel-order-fulfillment.js:87` |
| Every dish change removes written discounts | Yes | `order/workflows/compute-adjustments-for-preview.js:139` |
| The confirm updates or makes the payment collection | Yes, with three open cases, see above | `order/workflows/create-or-update-order-payment-collection.js:80` to `104` |
| A tax provider can look up `vat_rate` | **Not by itself**: providers live in the Tax Module's own container | `tax/dist/services/tax-provider.js:30` |
| `setTaxLineContext` in three workflows reaches the provider | Yes, as `additional_context` | `tax/steps/get-item-tax-lines.js:43` |
| `productVariantsUpdated` sees every price change | **No** | `product/workflows/update-products.js:332` writes prices itself |
| A deposit line can stand without a dish record | **No** | `cart/steps/validate-shipping.js:53`, `tax/dist/services/tax-module-service.js:189`, `198` |

## Every path, step by step

One order in every path: a dish of €19.50 and a Soup of €5.50, together €25.00 with 9% VAT (€1.61 + €0.45 = €2.06). One more Soup makes that line €11.00 with €0.91, so its change is €5.50 with €0.46. "Paid", "Back", "Open" and "Ledger" are the sums of `readOrderMoney`. A script added up every step: **ledger = paid - back + open**, and nobody gets back more than was paid. "None" under Ledger: no sale was written yet; Open is then what the customer has to pay.

After the last step of a cancel the ledger is zero and nothing is open. A builder follows the path of the own task, and the second reader follows all of them (T061).

| Path | Step | State after | Workflows and calls | Rows in `amount_row`: net (VAT) | Ledger | Paid | Back | Open |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **First online payment; the button pressed twice.** The second press waits for the cart lock and gets the same order and attempt. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Second press | `waiting_for_payment` | `place-order` step 1: returns the order. No call to Mollie | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
| 2 | **Paid again after a failure.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "failed" | `waiting_for_payment` | `settle-payment`: attempt 1 `failed`; the hold goes on | None | None | 0.00 | 0.00 | 25.00 |
|  | Pay again | `waiting_for_payment` | `retry-payment`, `start-payment`: attempt 2 in the same session of Medusa | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
| 3 | **Two attempts both paid.** The payment that goes back stands on neither side. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Pay again; Mollie cannot close attempt 1 | `waiting_for_payment` | `close-attempt`: attempt 1 `replaced`; `start-payment`: attempt 2 | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Attempt 1 is paid too | `received` | `settle-payment`: `paid_back`; `sendRefund` with `mino-return:`, straight to Mollie, 25.00 back; `payment_returned`, `payment_sent_back` | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Later: staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Run 2 | `cancel_requested` | `sendRefund` 25.00, `order`: `refundPaymentWorkflow`, Mollie accepts, hook `book-refund` | `refund` -25.00 (-2.06) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 4 | **Late payment on an expired order.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | 15 minutes pass | `payment_expired` | `expire-hold`: Mollie, read and close; frees place, stock, coupon, points | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `take-again`, over the limit when full, alert `late_payment`; `processPaymentWorkflow`; `order-received`. Tax day: the later of order day and today | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
| 5 | **Expired hold, paid again online.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | 15 minutes pass | `payment_expired` | `expire-hold`: Mollie, read and close; frees place, stock, coupon, points | None | None | 0.00 | 0.00 | 25.00 |
|  | Pay again | `waiting_for_payment` | `retry-payment`: `take-again` with a new hold, or refused; `start-payment` | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
| 6 | **Expired hold, then never paid.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | 15 minutes pass | `payment_expired` | `expire-hold`: Mollie, read and close; frees place, stock, coupon, points | None | None | 0.00 | 0.00 | 25.00 |
|  | Pickup time passes, run 1 | `cancel_requested` | `end-unpaid`: `cancel-order`; everything is free already | None | None | 0.00 | 0.00 | 25.00 |
|  | Run 3 | `cancelled` | `finish-cancel`, `cancelOrderWorkflow`; no second mail | None | None | 0.00 | 0.00 | 0.00 |
| 7 | **Online to paying in the shop, while waiting.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Change to the shop | `received` | `change-way-of-paying`: `close-attempt`; session `canceled`; `createPaymentSessionsWorkflow` with `pp_system_default`; authorize; `order-received` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
| 8 | **Online to paying in the shop, after it expired.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | 15 minutes pass | `payment_expired` | `expire-hold`: Mollie, read and close; frees place, stock, coupon, points | None | None | 0.00 | 0.00 | 25.00 |
|  | Change to the shop | `received` | `change-way-of-paying`: `take-again` without a hold, or refused; then as path 7 | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
| 9 | **Cash order, online tried and stopped.** Also in preparing and ready. The customer orders, to pay in the shop | `received` | `place-order` with `pp_system_default`; `order-received` empties `hold_until` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
|  | "Nu online betalen" | `received` | `change-way-of-paying`: `start-payment`, own row only. No session, no hold, cash payment stays | None | 25.00 | 0.00 | 0.00 | 25.00 |
|  | The customer stops; Mollie says "expired" | `received` | `settle-payment`: attempt `expired`. Nothing else | None | 25.00 | 0.00 | 0.00 | 25.00 |
| 10 | **Cash order, paid online after all.** Same in preparing and ready. The customer orders, to pay in the shop | `received` | `place-order` with `pp_system_default`; `order-received` empties `hold_until` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
|  | "Nu online betalen" | `received` | `start-payment`, own row only | None | 25.00 | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `close-cash-payment`, `createPaymentSessionsWorkflow` with Mollie, `updatePaymentSession`, `processPaymentWorkflow`; alert `paid_online_after_all`. No second sale | None | 25.00 | 25.00 | 0.00 | 0.00 |
| 11 | **Order change up, paid online, collected.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner adds a Soup | `received` | `change-order`: order edit, own discounts, confirm (Medusa makes a collection of 5.50); `start-payment` for the difference, no hold | `change` 5.50 (0.46) | 30.50 | 25.00 | 0.00 | 5.50 |
|  | The link is paid | `received` | `settle-payment`: `processPaymentWorkflow` on that collection | None | 30.50 | 30.50 | 0.00 | 0.00 |
|  | Picked up | `picked_up` | `hand-over`: `markOrderFulfillmentAsDeliveredWorkflow`; points final | None | 30.50 | 30.50 | 0.00 | 0.00 |
| 12 | **Order change up, difference paid at pickup.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner adds a Soup | `received` | As path 11 | `change` 5.50 (0.46) | 30.50 | 25.00 | 0.00 | 5.50 |
|  | Picked up | `picked_up` | `hand-over`: `close-attempt` of the link; `record-cash` 5.50: `markPaymentCollectionAsPaid` | None | 30.50 | 30.50 | 0.00 | 0.00 |
| 13 | **Order change up, never picked up, then collected after all.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner adds a Soup | `received` | As path 11 | `change` 5.50 (0.46) | 30.50 | 25.00 | 0.00 | 5.50 |
|  | Not picked up | `not_picked_up` | `not-picked-up`: `close-attempt`; frees the time | `reversed` -5.50 (-0.46) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Picked up after all | `picked_up` | `hand-over`: new `sale` of what was reversed; `record-cash` 5.50; `markOrderFulfillmentAsDeliveredWorkflow` | `sale` 5.50 (0.46) | 30.50 | 30.50 | 0.00 | 0.00 |
| 14 | **Order change down, paid online, later a full cancel.** The refund of the difference writes no rows. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner removes the Soup | `received` | `change-order`; confirm: Medusa owes 5.50 | `change` -5.50 (-0.45) | 19.50 | 25.00 | 0.00 | -5.50 |
|  | The difference goes back | `received` | `sendRefund` 5.50, `difference`: `refundPaymentWorkflow`, Mollie accepts; hook: no rows | None | 19.50 | 25.00 | 5.50 | 0.00 |
|  | Staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 19.50 | 25.00 | 5.50 | 0.00 |
|  | Run 2 | `cancel_requested` | `sendRefund` 19.50, `order` | `refund` -19.50 (-1.61) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 15 | **Order change down, the refund fails later, then a cancel.** Medusa still counts 5.50 as refunded, so it has 19.50 left where we have 25.00. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner removes the Soup | `received` | `change-order` | `change` -5.50 (-0.45) | 19.50 | 25.00 | 0.00 | -5.50 |
|  | The difference goes back | `received` | `sendRefund` 5.50, `difference` | None | 19.50 | 25.00 | 5.50 | 0.00 |
|  | Mollie fails it days later | `received` | `sync-payments`: record `failed`, alert `refund_failed`. No opposite rows: it wrote none | None | 19.50 | 25.00 | 0.00 | -5.50 |
|  | Staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 19.50 | 25.00 | 0.00 | -5.50 |
|  | Run 2 | `cancel_requested` | `sendRefund` 25.00: first 5.50 `difference`, then 19.50 `order`. Medusa has only 19.50 left on this payment, so both go straight to Mollie; `book-refund` ourselves | `refund` -19.50 (-1.61) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 16 | **Order change on a cash order, up.** The customer orders, to pay in the shop | `received` | `place-order` with `pp_system_default`; `order-received` empties `hold_until` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
|  | The owner adds a Soup | `received` | `change-order`: `close-cash-payment` (`cancelPaymentStep` with `paymentIds`, collection to `not_paid`); confirm: Medusa sets that collection to 30.50 | `change` 5.50 (0.46) | 30.50 | 0.00 | 0.00 | 30.50 |
|  | Picked up | `picked_up` | `record-cash` 30.50: `markPaymentCollectionAsPaid`. The old 25.00 cannot be recorded any more | None | 30.50 | 30.50 | 0.00 | 0.00 |
| 17 | **Order change on a cash order, to zero.** For example every dish replaced by a Gift. The customer orders, to pay in the shop | `received` | `place-order` with `pp_system_default`; `order-received` empties `hold_until` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
|  | The owner makes the total zero | `received` | `change-order`: `close-cash-payment`; confirm; `cancelPaymentCollectionWorkflow` for the collection with nothing open | `change` -25.00 (-2.06) | 0.00 | 0.00 | 0.00 | 0.00 |
|  | Picked up | `picked_up` | `record-cash`: nothing open, nothing recorded | None | 0.00 | 0.00 | 0.00 | 0.00 |
| 18 | **Order change while waiting for payment.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | The owner removes the Soup | `waiting_for_payment` | `close-attempt`; `change-order`; `start-payment` 19.50. No rows: there is no sale yet | None | None | 0.00 | 0.00 | 19.50 |
|  | Mollie says "paid" | `received` | `settle-payment`; `order-received` | `sale` 19.50 (1.61) | 19.50 | 19.50 | 0.00 | 0.00 |
| 19 | **Refund of a line or an amount.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Picked up | `picked_up` | `hand-over` | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner refunds the Soup | `picked_up` | `refund-order`, `sendRefund` 5.50, `order`: `refundPaymentWorkflow`; hook `book-refund`; points follow | `refund` -5.50 (-0.45) | 19.50 | 25.00 | 5.50 | 0.00 |
| 20 | **Refund refused, then tried again.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner refunds the Soup; Mollie refuses | `received` | `sendRefund`: record `failed`, alert `refund_failed`. Medusa takes back its own rows | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Tried again | `received` | `sendRefund` with a new record and key | `refund` -5.50 (-0.45) | 19.50 | 25.00 | 5.50 | 0.00 |
| 21 | **Refund without an answer, another refund in between.** The hook looks at every refund, so A is not missed. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Refund A of 5.50, no answer | `received` | `sendRefund`: A stays `requested`; its share of the Soup is saved, so B cannot take it | None | 25.00 | 25.00 | 0.00 and 5.50 on the way | 0.00 |
|  | Refund B of 3.00 | `received` | `sendRefund`: accepted, booked | `refund` -3.00 (-0.25) | 22.00 | 25.00 | 3.00 and 5.50 on the way | 0.00 |
|  | A again after 15 minutes | `received` | `sync-payments`: same record and key. The provider first looks at Mollie. Hook: A has no rows yet, so A is booked | `refund` -5.50 (-0.45) | 16.50 | 25.00 | 8.50 | 0.00 |
| 22 | **Refund that waits for Mollie's hour.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Refund of 3.00 | `received` | `sendRefund`: accepted | `refund` -3.00 (-0.24) | 22.00 | 25.00 | 3.00 | 0.00 |
|  | A second 3.00 within the hour | `received` | `sendRefund`: `waiting`, no alert, no call | None | 22.00 | 25.00 | 3.00 and 3.00 on the way | 0.00 |
|  | After the hour | `received` | `sync-payments`: sent and booked | `refund` -3.00 (-0.24) | 19.00 | 25.00 | 6.00 | 0.00 |
| 23 | **Refund that fails later.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner refunds the Soup | `received` | `sendRefund`, booked | `refund` -5.50 (-0.45) | 19.50 | 25.00 | 5.50 | 0.00 |
|  | Mollie fails it days later | `received` | `sync-payments`: record `failed`, opposite rows, alert `refund_failed` | `refund_failed` 5.50 (0.45) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Run 2 | `cancel_requested` | `sendRefund` 25.00: Medusa has only 19.50 left, so straight to Mollie; `book-refund` ourselves | `refund` -25.00 (-2.06) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 24 | **Refund by hand, then cancel.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner records 5.50 given back by hand | `received` | `refund-by-hand`: only our tables | `refund` -5.50 (-0.45) | 19.50 | 25.00 | 5.50 | 0.00 |
|  | Staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 19.50 | 25.00 | 5.50 | 0.00 |
|  | Run 2 | `cancel_requested` | `sendRefund` 19.50 | `refund` -19.50 (-1.61) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 25 | **Refund in Mollie's screens, after which one of ours.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | 10.00 refunded in Mollie's screens at 10:01 | `received` | Nothing yet | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Own refund of 5.50 at 10:02 | `received` | `sendRefund`, booked | `refund` -5.50 (-0.45) | 19.50 | 25.00 | 5.50 | 0.00 |
|  | The job of 10:05 | `received` | `sync-payments` reads back to the fixed moment, past our own refund; record with source `mollie_screen`, alert `outside_refund` | `refund` -10.00 (-0.83) | 9.50 | 25.00 | 15.50 | 0.00 |
| 26 | **Chargeback, and its reversal weeks later.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | A bank takes 25.00 back | `received` | `sync-payments`: `book-chargeback`, alert `chargeback`; state stays | `chargeback` -25.00 (-2.06) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | The bank gives it back | `received` | `sync-payments` reads open chargebacks again every hour | `chargeback_reversed` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
| 27 | **Cancel while unpaid.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | The customer cancels, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | None | 0.00 | 0.00 | 25.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; `order_unpaid` once | None | None | 0.00 | 0.00 | 0.00 |
| 28 | **Cancel while unpaid, and the payment comes in meanwhile.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Run 1; Mollie cannot close the payment | `cancel_requested` | `cancel-order`: attempt `replaced`. Run 3 not started yet | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `cancel_requested` | `settle-payment` books with a sale, no confirmation, kitchen receipt or points; state stays | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Run 2 | `cancel_requested` | `sync-payments` starts `sendRefund` 25.00 | `refund` -25.00 (-2.06) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 29 | **Payment for an order that is cancelled already.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | The customer cancels, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | None | 0.00 | 0.00 | 25.00 |
|  | Run 3 | `cancelled` | `finish-cancel` | None | None | 0.00 | 0.00 | 0.00 |
|  | Mollie says "paid" | `cancelled` | `settle-payment`: `paid_back`; `sendRefund` with `mino-return:`; no rows | None | None | 0.00 | 0.00 | 0.00 |
| 30 | **Cancel in received, preparing, ready or not picked up, paid online.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Run 2 | `cancel_requested` | `sendRefund` 25.00, `order`: `refundPaymentWorkflow`, Mollie accepts, hook `book-refund` | `refund` -25.00 (-2.06) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 31 | **Cancel of a cash order.** The customer orders, to pay in the shop | `received` | `place-order` with `pp_system_default`; `order-received` empties `hold_until` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
|  | Staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 25.00 | 0.00 | 0.00 | 25.00 |
|  | Run 3 | `cancelled` | `finish-cancel`, `cancelOrderWorkflow` cancels the cash payment | `reversed` -25.00 (-2.06) | 0.00 | 0.00 | 0.00 | 0.00 |
| 32 | **Cancel, and Mollie refuses the refund.** Run 1 stays saved. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Run 2: refused | `cancel_requested` | `sendRefund`: record `failed`, alert `refund_failed` | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner gives it back by hand | `cancel_requested` | `refund-by-hand` 25.00 | `refund` -25.00 (-2.06) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 33 | **Not picked up, and picked up later, cash.** The customer orders, to pay in the shop | `received` | `place-order` with `pp_system_default`; `order-received` empties `hold_until` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
|  | Not picked up | `not_picked_up` | `not-picked-up`: frees the time; points back | `reversed` -25.00 (-2.06) | 0.00 | 0.00 | 0.00 | 0.00 |
|  | Picked up after all | `picked_up` | `hand-over`: new `sale`; `record-cash` 25.00; points taken again | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
| 34 | **Not picked up, cash, then paid online.** The customer orders, to pay in the shop | `received` | `place-order` with `pp_system_default`; `order-received` empties `hold_until` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
|  | "Nu online betalen" in ready | `ready` | `start-payment`, own row only | None | 25.00 | 0.00 | 0.00 | 25.00 |
|  | Not picked up; Mollie cannot close it | `not_picked_up` | `not-picked-up`: attempt `replaced` | `reversed` -25.00 (-2.06) | 0.00 | 0.00 | 0.00 | 0.00 |
|  | Mollie says "paid" | `not_picked_up` | `settle-payment`: `close-cash-payment`, books, new `sale`; alert | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
| 35 | **Not picked up, paid online.** The money stays (FR-015). The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Not picked up | `not_picked_up` | `not-picked-up`: nothing is open, no rows | None | 25.00 | 25.00 | 0.00 | 0.00 |
| 36 | **Nothing to pay.** Order with points for the whole amount | `received` | `place-order` with `pp_system_default`; `order-received`. No Mollie. Rows with gross 25.00, points 25.00, net 0 | `sale` 0.00 (0.00) | 0.00 | 0.00 | 0.00 | 0.00 |
| 37 | **Crash between Medusa's order and our record.** `completeCartWorkflow` is done, then the server stops | no own record yet | Place, coupon and points are held for 5 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | After 6 minutes the job runs | no own record yet | `expire-holds`: Medusa's link cart to order exists, so nothing is freed | None | None | 0.00 | 0.00 | 25.00 |
|  | The next job | `waiting_for_payment` | `repair-orders`: record, order id on all three; `take-again` over the limit when something was taken meanwhile; hold of 15 minutes; the page offers to pay | None | None | 0.00 | 0.00 | 25.00 |
| 38 | **Crash between our record and Mollie.** `place-order` is done, then the server stops | `waiting_for_payment` | No attempt yet | None | None | 0.00 | 0.00 | 25.00 |
|  | The customer opens the page | `waiting_for_payment` | `retry-payment`, `start-payment` | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
| 39 | **Same message twice; two people at once.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The same message again | `received` | `settle-payment`: attempt is `booked` already. Nothing | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Two people press "In voorbereiding" | `preparing` | Order lock: one wins, the other gets `already_done` with the name | None | 25.00 | 25.00 | 0.00 | 0.00 |
| 40 | **Move over a tax day, pickup day counts, new rate 10%.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Moved from 30 December to 2 January | `received` | `move-order`: `move` of the booking; `updateOrderTaxLinesWorkflow`; `moveAmounts`; `reversed` with tax day 30 December, `sale` with 2 January | `reversed` -25.00 (-2.06), `sale` 25.00 (2.27) | 25.00 | 25.00 | 0.00 | 0.00 |
| 41 | **Change after the tax day was over.** Ordered 31 March for 3 April, order day counts. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | 2 April: the owner adds a Soup | `received` | `change-order`: tax day of the row is 2 April, the later one | `change` 5.50 (0.46) | 30.50 | 25.00 | 0.00 | 5.50 |
| 42 | **Wrong step put right, cash.** The customer orders, to pay in the shop | `received` | `place-order` with `pp_system_default`; `order-received` empties `hold_until` | `sale` 25.00 (2.06) | 25.00 | 0.00 | 0.00 | 25.00 |
|  | Picked up, by mistake | `picked_up` | `hand-over`: `record-cash`: `capturePaymentWorkflow`; delivered | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner puts it back | `ready` | `correct-step`: `updateFulfillmentWorkflow` with `delivered_at: null`; `cash_payment` taken back; points pending. No rows | None | 25.00 | 0.00 | 0.00 | 25.00 |
|  | Picked up for real | `picked_up` | `hand-over`: only our `cash_payment`; `markFulfillmentAsDeliveredWorkflow` | None | 25.00 | 25.00 | 0.00 | 0.00 |
| 43 | **Wrong step put right, then a cancel.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Picked up, by mistake | `picked_up` | `hand-over` | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner puts it back | `ready` | `correct-step`, as path 42 | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Staff cancel, run 1 | `cancel_requested` | The fulfilment can be undone again, because it is not delivered any more | None | 25.00 | 25.00 | 0.00 | 0.00 |
|  | Run 2 | `cancel_requested` | `sendRefund` 25.00, `order`: `refundPaymentWorkflow`, Mollie accepts, hook `book-refund` | `refund` -25.00 (-2.06) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |
| 44 | **"Bestelling wijzigen" on an unpaid order.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "failed" | `waiting_for_payment` | As path 2 | None | None | 0.00 | 0.00 | 25.00 |
|  | The customer presses it | `cancel_requested` | `reopen-cart` (P13): Mollie, read; new cart; `cancel-order` with the cause `changed` | None | None | 0.00 | 0.00 | 25.00 |
|  | Run 3 | `cancelled` | `finish-cancel` without mail or alert. Coupon and points go on the new cart | None | None | 0.00 | 0.00 | 0.00 |
| 45 | **Paid with another amount.** The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid", 20.00 | `waiting_for_payment` | `settle-payment`: `shown`, alert `payment_check` once. Nothing is booked | None | None | 0.00 | 0.00 | 25.00 |
| 46 | **Refund of a dish, then an order change.** What was refunded cannot be taken off again. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner refunds the Soup | `received` | `refund-order`, `sendRefund` 5.50, `order` | `refund` -5.50 (-0.45) | 19.50 | 25.00 | 5.50 | 0.00 |
|  | The owner wants to remove that Soup too | `received` | `change-order`: refused with `not_possible_now`, the piece was refunded | None | 19.50 | 25.00 | 5.50 | 0.00 |
|  | The owner adds a Soup | `received` | `change-order`: the line has 2 pieces, 1 of them refunded; `start-payment` for the difference | `change` 5.50 (0.45) | 25.00 | 25.00 | 5.50 | 5.50 |
| 47 | **Refund of an amount, then a dish removed.** The dish gives back only what was left on it. The customer orders, online | `waiting_for_payment` | `place-order`: refresh with `force_refresh`, `completeCartWorkflow` with the hook that takes place, coupon, points; `start-payment`: Mollie, make payment. Hold 15 minutes | None | None | 0.00 | 0.00 | 25.00 |
|  | Mollie says "paid" | `received` | `settle-payment`: `processPaymentWorkflow`; `order-received`: `keep`, `use`, `finish` | `sale` 25.00 (2.06) | 25.00 | 25.00 | 0.00 | 0.00 |
|  | The owner refunds 3.00 | `received` | `sendRefund`, `order`: 2.34 of it on the dish, 0.66 on the Soup | `refund` -3.00 (-0.24) | 22.00 | 25.00 | 3.00 | 0.00 |
|  | The owner removes the dish of 19.50 | `received` | `change-order`: 17.16 was left on it | `change` -17.16 (-1.42) | 4.84 | 25.00 | 3.00 | -17.16 |
|  | The difference goes back | `received` | `sendRefund` 17.16, `difference`: no rows | None | 4.84 | 25.00 | 20.16 | 0.00 |
|  | Staff cancel, run 1 | `cancel_requested` | `cancel-order`: `close-attempt`; frees everything; last the fulfilment is undone when it was ready | None | 4.84 | 25.00 | 20.16 | 0.00 |
|  | Run 2 | `cancel_requested` | `sendRefund` 4.84, `order` | `refund` -4.84 (-0.40) | 0.00 | 25.00 | 25.00 | 0.00 |
|  | Run 3 | `cancelled` | `finish-cancel`; last `cancelOrderWorkflow`, whose own refund the provider refuses | None | 0.00 | 25.00 | 25.00 | 0.00 |

**What the paths have in common**

- Path 30 is the same from received, preparing, ready and not picked up. From ready, run 1 also cancels the fulfilment.
- In every path with "Run 1", `cancel_requested` alone gives no alert and no message.
- With two payments, such as after path 11, `sendRefund` divides newest first: €30.50 back is €5.50 from the second and €25.00 from the first.
- When something follows on a workflow, such as a refund after a change, it starts after the lock is released.
- A path that stops halfway goes on through `sync-payments`, `repair-orders` or `expire-holds`.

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
| Crash between Medusa's order and our record | `repair-orders`, every minute, after 3 minutes. `expire-holds` leaves its place, coupon and points alone |
| Crash halfway a cancel | `sync-payments` starts the first run that is not finished |
| Crash halfway a step, a step back, a delay or a move | `repair-orders`, after 3 minutes, for orders of the last 3 days |
| A job of 4 minutes stops halfway | The turn is not complete, so the next one reads Mollie's lists back to the same moment |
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
| C22 | The second reader's findings are fixed before the step to `nextjs-shop` (T021, T061, T062) |
| C27 | Invented prices and people only |
| C33 | `decidePayment`, `sendRefund`, paths 3 and 29 |
| C34 | Start values of the settings |

## Not proven yet

| Point | Checked in | If it fails |
| --- | --- | --- |
| Amounts equal the current shop | Final round, money check 4 and the carts next to the current shop | `packages/money` only |
| Payment, refund and cancel at Mollie | Money checks 1 to 3, 6, 8 | `modules/mollie`, `workflows/payments`, `workflows/refunds` |
| Places and stock with many people | Money check 5, k6 | `modules/pickup`, `hooks/complete-cart.ts` |
| Undo of a nested workflow after a late error | Money check 2 | `workflows/place` |
| Mollie's lists of refunds and chargebacks come newest first | Money check 3 | `sync-payments` then reads them to the end |
| `updateFulfillmentWorkflow` really empties `delivered_at`, and a cancel works after it | Money check 8 | `correct-step`: Medusa's order then stays open and our state counts |
