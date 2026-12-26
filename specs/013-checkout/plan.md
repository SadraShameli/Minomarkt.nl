# Plan P13: Checkout and Order Page

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

**Follows**: [workflows.md](../001-nextjs-shop/contracts/workflows.md) ("Ordering and paying"), [store-api.md](../001-nextjs-shop/contracts/store-api.md), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), [money-rules.md](../001-nextjs-shop/money-rules.md) M3, M4, M12, M13, M14, M17, M18, [between-parts.md](../001-nextjs-shop/contracts/between-parts.md)

This part changes no money and no booking itself. It reads, asks the workflows of P02 to act, and shows the answer.

## What is used first

| Need | Existing solution | Left for us |
| --- | --- | --- |
| Making an order, paying, cancelling | Workflows of P02 on Medusa's cart, order and payment modules | Routes that check who asks, and the texts |
| Days and times | `modules/pickup/times.ts` of P02 (P02-T032), one function for the list and for the check at ordering | Turning them into `PickupDay` for this cart and customer |
| Reading an order | Medusa's `query.graph` over order, own record, booking and payments | `readOrderView`: `OrderView` with what is possible now |
| Typing and checking | react-hook-form with zod, Server Actions, shadcn Field | Texts, focus on the first mistake |
| Typed card details | Mollie Components: Mollie's own script `js.mollie.com/v1/mollie.js`, as the live shop uses now | Putting the four fields in our Field |
| Phone numbers | `phone.ts` in `packages/shared` on `libphonenumber-js` | |
| Cooling-off period | `coolingOff(lines)` in `packages/shared` (P02); `CartView` and `OrderView` hold its answer | The text per answer |
| Amounts, coupon, points in "Jouw bestelling" | Exported by P12 | Place |
| Open or closed | `OpeningStatus` and `opening-text.ts` of P05 | The hint for today, and the answer `GET /status` |
| New state while the page is open | Next.js `router.refresh()` with a timer | When to ask. The live connection of the dashboard is for staff and asks a sign-in |
| Map | The map card of P26, with its permission | Place |

## Screens and shadcn

| Screen or part | From shadcn | Remark |
| --- | --- | --- |
| Checkout as a whole | Card for each part | shadcn has no ready block for a checkout; its list was read on 26 December 2026 |
| Details | Field, Input, Textarea | |
| Saved addresses, ways to pay | Radio Group inside Field with the look of a card | |
| Card fields | Field and Label around Mollie's fields | Own component, below |
| Day | Radio Group with tiles | The overall plan names Calendar and Toggle Group. At most 30 days are offered, today 7, and the design is a row of tiles. One choice out of a list is a radio group for a screen reader |
| Time | Native Select | As now; on a phone it opens the phone's own list. A full time is a disabled option with "(vol)" in its text |
| Collecting, review request | Checkbox | |
| Your order | Collapsible, Item, Separator, Badge | Beside on a computer |
| Coupon and points | From P12 | |
| Seller's details | Collapsible | |
| Last button | Button with Spinner | |
| Changes before ordering | Alert Dialog | It asks a decision; a Dialog could be closed by a press beside it |
| Refusals | Field error, or Toast that stays | Never red |
| Private page | Card, Badge, Item, Separator, Alert, Button | |
| Progress | `ol` with `aria-current="step"` in a Card | shadcn's Progress is a bar with a number. Four named steps are a list |
| Cancel | Alert Dialog | |
| Empty checkout, order not shown | Empty, Button | |

### Own components, and why

| Own component | Reason |
| --- | --- |
| `CardFields` | Card numbers may only be typed in Mollie's own frames. No component of shadcn or React from Mollie exists. The part only loads the script `js.mollie.com/v1/mollie.js`, only when the customer chooses the card, places four frames in Field, and asks for a token. It needs Mollie's profile number and whether Mollie is in test mode: both are in `GET /settings`, group `keys` |
| `CheckoutSteps` | Three links in the header that follow the page and show what is filled in. shadcn has no stepper. The dark shape moves with Motion's `layoutId`; what is in view comes from Motion's `useInView` |
| `OrderSteps` | Four steps of an order, see "Progress" |

## Files

Medusa files are under `shop/apps/medusa/src/`, web files under `shop/apps/web/src/`.

| Files | Holds |
| --- | --- |
| `workflows/checkout/` | Reading: status, pickup days, order view. Acting: only the request to withdraw |
| `api/store/shop/status/`, `pickup/`, `cart/[id]/details/`, `cart/[id]/place/`, `orders/[id]/` with `change/`, `pay/`, `way/`, `cancel/`, `returned/`, `withdraw/` | Routes. `orders/[id]/again/` is P14's |
| `api/rules/checkout.ts` | Their rules and limits (made empty by P03) |
| `features/checkout/` | The checkout and the shared parts for paying |
| `features/order/` | State table, private page, pay page, lines and amounts of an order |
| `features/pickup-status/` | Open or closed with the hint |
| `components/problem-text/checkout.ts` | Dutch texts for the codes of Ordering, Pickup and Payment |
| `app/(checkout)/afrekenen/` | Checkout and pay page, with the header of the checkout |
| `app/(site)/afrekenen/order-received/` | Private page, with the normal header and footer, as today |
| `app/(site)/bestelling-ontvangen/` | Old address of the private page: goes there |
| `app/(site)/afrekenen/testbestelling/`, `features/pickup-status/order-pass.ts` | The owner's own test order: page, cookie `__Host-mino_order_pass`, and `readOrderingForVisitor` |
| `blocks/checkout/` | Block with the fields Heading and Intro tekst |
| `shop/tests/e2e/checkout/` | Browser tests |

Doors for other parts: `features/order/index.ts` gives `orderState`, `OrderLines`, `OrderAmounts`, `OrderSteps` and `PayPart` to P14, and `OrderSlot` for the sections of P18 (receipt), P11 (review) and P26 (map, Google's question for a review). `features/pickup-status/index.ts` gives `PickupStatus` with the hint to P11, for the order page, and `readOrderingForVisitor` for its order buttons. Header, footer, home and contact pages use P05's `OpeningStatus` with the same answer of `GET /status`. `features/checkout/index.ts` gives nothing.

Direction, so no circle: `checkout` uses `cart`, `order`, `account` (sign-in card). `account` uses `order` and `order-again`. `order` uses `order-again`. Nothing uses `checkout`.

### Page addresses

| Address | Page |
| --- | --- |
| `/afrekenen/` | Checkout |
| `/afrekenen/order-received/<number>/?key=` | Private page. Mollie sends the customer back here too |
| `/afrekenen/order-pay/<number>/?key=` | Pay page |

All three: never cached, `noindex`. The last two are private addresses of P26: `Referrer-Policy: strict-origin`, no measuring, and they are opened and left with a full load through its `openPrivatePage`.

## How it works

### Keeping what is typed

Each field is sent to `POST /cart/:id/details` when it is left, and half a second after the last change of a choice. It stays in the tab as well, as today, so a reload within that half second loses nothing. The tab wins when it is newer. After the order both are emptied. The box for collecting is never kept. The copy in the tab is `mino-checkout-draft`, the only storage of this part.

### Ordering

1. The browser checks the schema. A mistake stops here.
2. Card: Mollie's script gives a token. A mistake in a card field stops here, and no order is made.
3. The Server Action calls `POST /cart/:id/place` with the total that was shown, the chosen time, the way and method, the box, the agreed changes, a key made when the page opened, the `PayMethod` and the token. The site's server adds `OrderOrigin` and `OrderMeasuring` from the cookies, through P26.
4. The answer is a `ShopProblem`, or the private address and, for paying online, where to go. The site goes there with a full load, only when the address is Mollie's or our own.
5. An answer that does not come is asked again with the same key. `place-order` then gives the order that exists.

### The cart until the order is received

Today the dishes stay in the cart until the order is paid (`tests/e2e/specs/paying.spec.ts`, "a failed payment leaves an unpaid order and the cart"). That stays:

- The two cookies of the cart go only when the order is received (rows 9 to 23): by the private page, or by `GET /cart/:id`, which then gives `cart_already_ordered`.
- Until then `GET /cart/:id` gives the normal `CartView` with `openOrder`: the private address and until when the time is held. So the number in the header and the page `/cart/` stay as they were. Medusa cannot change a cart that became an order, so the first change goes through `reopen-cart`.
- The same counts for an order that ended before the shop received it (cancelled, or closed by `reopen-cart` itself): its cart stays open with `openOrder`, and `reopen-cart` then leaves out step 4. So no dish is lost when the answer of `reopen-cart` never arrives.
- `/afrekenen/` opened with the back button goes to the private page. "Naar afrekenen" on the cart page starts `reopen-cart` and then opens the checkout.

`reopen-cart`, started by `POST /orders/:id/change`. It takes the lock of the order for steps 1 and 4 and that of the new cart for steps 2, 3 and 5, never both at once:

1. Read the payment at Mollie (`settle-payment`). Paid: answer with the order, stop.
2. Make a new cart. A browser that has another cart already keeps that one, and so does an account with an open cart: the dishes go into it, next to what is there.
3. Put in the same dishes, choices and packages at today's price, and name, phone, email, note, time and way to pay.
4. `cancel-order` with the cause `changed`. It closes the open attempt first; when Mollie cannot close it, M3 counts, and money that still arrives is paid back by itself. Then place, stock, coupon and points are free, no mail to the customer, no alert to staff, because the kitchen never had this order.
5. Put coupon, points and the remembered welcome offer on the new cart through the normal steps. What no longer applies is named as a change of the cart.
6. Answer the `CartView` with the new line per old line, so a change that was pressed on an old line lands on the right one.

When step 2 or 3 fails, nothing was closed. When step 4 fails, what was added to the cart goes out again and the order stays.

### Card token

The token works once and for a short time. It goes from the action to `start-payment` and to Mollie, and nowhere else: not in a table, log, Sentry or key. So when Mollie gave no answer, the job cannot repeat the call as it does for iDEAL. It looks for a payment with our key in Mollie's list. When there is none, the attempt becomes `failed`, and the customer pays again from row 3.

### Coming back from Mollie

The private page calls `returned` once, on the server, before it shows anything, when an online payment of the order is still open, in every state: also for an order that is paid in the shop, for a difference, and when the time to pay ended at Mollie. While row 1 or 2 is shown it asks again every 5 seconds for 2 minutes, then only with the button. While row 9 to 15 is shown it asks every 30 seconds when the page is visible. A change is read out once by a polite live region. No timer runs in a hidden tab.

### State of an order

`orderState(view)` in `features/order/order-state.ts` is the only place with the state table of the spec. It is pure: `OrderView` in, title, text, tone, drawing, steps and buttons out. What is *possible* (pay again, cancel, pay online) comes from the server in `OrderView`, never from a guess with the browser's clock.

### Withdrawing

`ask-withdrawal` takes a request once per order, while `ordering.withdrawalEnabled` is on, for an order that is received and not cancelled. Never when the order holds only fresh food (`coolingOff` is `none`). A request that comes more than 14 days after pickup is taken as well, as today: the mail and the alert to staff then say "Let op: de bedenktijd is voorbij.", and staff decide.

### Status

`GET /status` gives hours, days with other hours, days ahead, minutes of a time and of preparing, whether ordering is on, and the server's moment. The site may keep it 60 seconds. The text is decided in the browser each minute. With the owner's pass in the header `x-order-pass`, set only by the site's server from the cookie, it is asked fresh and never kept, and answers for that visitor alone.

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `checkout/_page.scss`, `_steps.scss` | P13-T014, T020 |
| `checkout/_slot-picker.scss` | P13-T017 |
| `checkout/_choice.scss`, `_payment.scss` | P13-T011 |
| `checkout/_card-fields.scss` | P13-T010 |
| `checkout/_dishes.scss` | P13-T018 |
| `checkout/_notices.scss` | P13-T019 |
| `checkout/_thanks.scss` | P13-T021 |

## Limits and faults

| What | Handling |
| --- | --- |
| Checkout submit, 5 in 30 minutes | Counts a try that passed all other checks, as now, so a typing mistake does not count. Text of the spec |
| Pickup slots, 120 an hour | The times that were read stay on the page |
| Reorder limit on `pay`, `way`, `cancel` (P03) | Message, the page stays |
| Counter does not work | Lets through, as in the inventory |
| Redis is down | No order can be made. The general sentence; everything typed stays |
| Medusa gives no answer | Checkout: texts of the spec. Private page: "We kunnen je bestelling nu niet laten zien. Probeer het over een paar minuten opnieuw. Je bestelling blijft gewoon staan." (new) |
| Mollie is down | Paying in the shop works. Online: row 1 with its second text |
| Mollie's script does not load in 10 seconds | Card is shown as not possible, the rest stays |
| Two tabs | The cart's lock and key give one order. The second tab goes to it |
| Hold ends while the pay page is open | Pressing checks again and gives row 5 to 7 |
| "Bestelling wijzigen" while the bank still checks | The page says "Je betaling wordt nog gecontroleerd. Wacht even, of annuleer eerst." (new), and nothing changes |
| Mail or SMS is down | The order and the page work; the message follows (P04) |

## Privacy and safety

- The key is compared in constant time. A wrong key, an unknown number and an order of somebody else give the same answer in the same shape.
- `orders/[id]` takes the visible number. The number alone gives nothing.
- `OrderView` holds nothing about staff: no internal note, person or reason.
- Name, phone, email, note and key never go to a measuring event, a log or Sentry. The events of the checkout hold only what today's hold.
- The checkout allows scripts and frames only from Mollie besides our own and the ones the cookie choice allows. `proxy.ts` writes this as a Content-Security-Policy with a new nonce per visit, in Next.js's own way (`lib/checkout-policy.ts`), on `/afrekenen/` and `/afrekenen/order-pay/`: the pages of the checkout's own layout, which always open with a full load. Tag Manager and Clarity are allowed until statistics are refused, Google's ads only after a yes to marketing, and on the private pay page neither. The header is about scripts, frames and workers only, so photos, reports to Sentry and other calls are not touched. Other pages have no nonce, so their caching stays
- The amount to pay is never taken from the browser; the total that was shown is only compared.

## Measuring

`begin_checkout`, `select_pickup_slot`, `add_payment_info`, `checkout_rejected`, `coupon_applied` and `coupon_rejected` start here with today's names and contents, through the function of P26. The private page and the pay page measure nothing, with the one exception of the next section. `order_placed` and `purchase` come from the server.

### Google's question for a review

Google customer reviews asks its question on the private page, only after a yes to marketing and only when the key is out of the address bar (events-and-messages.md, "Statistics"). P26 decides and loads it, in the slot of this page. This part keeps the page working without the key in the address: when P26 asks for it, the page takes the key out with `history.replaceState` and keeps it in the state of that entry of the browser's history. The buttons and the questions for a new state keep using it. After a reload of that address the page puts the key back from there. Nothing is stored in a cookie or in the browser's storage.

## Tests

Unit tests stand next to the code, tests of routes run against a started Medusa, browser tests are in `shop/tests/e2e/checkout/`. Nobody runs them before the final round (C6). While building, the pretend Mollie of P01 gives paid, failed, expired, late, double or no answer, for looking at the screens only. Card fields exist only at Mollie: in the final round they are tested in Mollie's test mode.

## Own code, and why

| Own code | Reason |
| --- | --- |
| `orderState` | The nine states of the shop with their payments; Medusa has no texts for customers |
| `CardFields`, `CheckoutSteps`, `OrderSteps` | See "Own components" |
| Hint "order before" | One sum and two sentences on top of `opening-text.ts` |
| Keeping a draft in the tab | A few lines on the browser's own storage; the server copy alone comes too late at a quick reload |

## Where the contracts settle it

| Subject | Contract |
| --- | --- |
| `PayMethod` and the card token; a card payment without an answer is not repeated, the job looks for our key in Mollie's list | workflows.md, `place-order` and `start-payment`; store-api.md, "Cart and checkout" |
| The fields of `OrderView` and `CartView`, the list `TotalChange` | shared-types.md |
| `cart_already_ordered` with the private address, `openOrder` in `CartView` | store-api.md, `GET /cart/:id`; shared-types.md, "`CartView`" |
| `POST /orders/:id/change` and `reopen-cart` | store-api.md, "One order"; workflows.md, "Ordering and paying" |
| The customer cancels only in `waiting_for_payment` or `payment_expired` | store-api.md, "One order"; workflows.md, `cancel-order` |
| `:id` is the visible number | store-api.md, "One order" |
| `GET /settings` with Mollie's profile number and test mode, ways and methods of paying | store-api.md, "Settings for the site" |
| `ask-withdrawal`, `ordering.withdrawalEnabled`, "withdrawal asked at" | workflows.md; data-model.md |
| `busy` and `invalid_email` | shared-types.md, "`ShopProblem`" |
| Measuring on the private page and its one exception | events-and-messages.md, "Statistics" |
| Mollie's script stores nothing, as far as its own files show. P26-T020 checks it once more in Mollie's test mode, before going live | store-api.md, "Scripts of others" |

## Constitution check

- [x] Owner constraints: C1 (ways to pay and withdrawing that are off are built), C5 (tables above), C6, C11 (same layout and tiles), C18 (email or SMS), C21 (notice and refusal), C27, C33 (row "paid twice"), C34 (live values in scenarios 2.1 and 5.2).
- [x] Existing solutions first: no new library. Mollie's script is the maker's own.
- [x] Money: only P02's workflows change something; this part shows their answer.
- [x] Customer data: "Privacy and safety".
- [x] One source: one state table, one function for times, texts per code in one file.
