# Contract: Between the Site and Medusa

## Who talks to whom

- The browser talks only to the site. The site's server talks to Medusa over the server's own network. **Medusa's shop addresses (`/store`, `/auth/customer`) are not reachable from the internet.**
- Medusa's publishable key stays on the site's server.
- The customer's sign-in token and the cart id are in cookies that scripts cannot read ([Cookies and storage](#cookies-and-storage)).
- The site passes the visitor's address in `x-visitor-ip`, for the limits on attempts. Medusa trusts it only together with the secret `x-site-key`. This also counts for the machine addresses that the site passes on: `proxy.ts` first removes both headers from **every** incoming request, and then sets them itself on **every** rewrite to Medusa. Without that all callers count as one visitor, and ten wrong secrets would close Telegram for everybody.
- A Server Action or route on the site checks its input with the shared schema, calls one address below, and returns a `CartView`, an `OrderView` or a `ShopProblem`.
- Every address that reads a customer uses `requireCustomer` (P03): Medusa's `authenticate`, and then the token's moment against `sessions_valid_after` in the database. Medusa itself does not end a token before its time. For **Medusa's own** addresses `/store/customers/me` and everything below it, P03's middleware does the same check, because Medusa's route only uses `authenticate` (read in `store/customers/middlewares.js`).
- An address for a guest **or** a customer, such as `GET /pickup`, `GET /orders/:id` and `POST /reviews`, has the role `Access.GuestOrCustomer` in its rule. The middleware does the same check, and a session that ended elsewhere counts as a guest instead of a refusal.

## Medusa's own addresses: closed unless on this list

A middleware refuses every address under `/store` that is not listed here. That matters even inside the server's network: Medusa's `GET /store/orders/:id` gives a whole order to anyone who knows its id, without signing in (read in `store/orders/middlewares.js`), and `POST /store/carts/:id/promotions` goes around our amounts (M9).

| Open, Medusa's own | Used for |
| --- | --- |
| `GET /store/products`, `/store/products/:id`, `/store/product-categories`, `/store/product-tags` | Reading the menu |
| `GET /store/regions` | Start of a cart |
| `GET` and `POST /store/customers/me` | Name and phone. The site's schema does not pass `metadata` on |
| `GET`, `POST`, `DELETE /store/customers/me/addresses` | Addresses |

**Closed and replaced:** everything under `/store/carts`, `/store/orders`, `/store/payment-collections`, `/store/shipping-options`, `/store/returns`, `/store/search`, `POST /store/customers`, and for customers all of `/auth/customer/*`, `/auth/verification/*` and `/auth/token/refresh`. A token from those would go around our limits and our linking of accounts; the addresses under `/account` replace them. **Closed, not used:** collections, currencies, locales, types, variants, options, return reasons, payment providers.

## Own addresses

All under `/store/shop`. "Limit" names the line in the inventory's "Limits on attempts".

### Menu, search and settings

| Address | Does | Part | Used by | Limit |
| --- | --- | --- | --- | --- |
| `GET /menu` | Everything the menu needs in one answer: `Menu` | P11 | P11, P12, P15, P23, P24, P25 | |
| `GET /dishes/:address`, `GET /packages/:address` | One dish or package with related ones and reviews. With a valid preview code also a draft, never cached | P11 | P11, P25 | Product options |
| `GET /settings` | `SiteSettings` | P03 | P05, P06, P12, P13, P15, P23, P26 | |
| `GET /status` | `ShopStatus`. With the header `x-order-pass`, set only by the site's server, the answer is for that visitor alone and is never kept | P13 | P05, P11, P13, P23 | |
| `GET /search` | Medusa's own search on PostgreSQL, only when Algolia does not answer | P15 | P15 | Own search |
| `POST /search/words` | Counts a word of the search page in `search_word`: day, word, number of results | P15 | P15 | Own search |
| `POST /reviews` | Review that waits for approval: `CustomerReview`, or `GuestReview` without a signed-in customer, with the hidden field `trap`. `orderKey` is the order's `access_key`, from the private page or the review link. Always answers `{ received: true }`, also for a wrong key or a filled `trap`; it never tells whether the review is marked. Refusals: `details_missing`, and `not_found` for a dish that is not on the site | P11 | P11 | Product review |
| `POST /stock-alerts` | Asks for a stock alert | P11 | P11 | Site form |
| `POST /stock-alerts/confirm`, `/stock-alerts/stop` | Confirms or stops it, with the code of the mail | P20 | P20 | Site form |

### Cart and checkout

| Address | Does | Part | Used by | Limit |
| --- | --- | --- | --- | --- |
| `POST /cart` | Makes a cart, at the first dish, package or remembered offer. A signed-in customer who has an open cart gets that one, so an account never has two; the site also asks this at sign-in without a guest cart | P12 | P12, P14 | Cart start |
| `GET /cart/:id` | `CartView`. When its order is not paid yet, or ended before the shop received it, the same `CartView` with `openOrder`; when its order was received, `cart_already_ordered` with the private address | P12 | P12, P13 | |
| `POST /cart/:id/dishes`, `/cart/:id/lines/:line`, `/cart/:id/lines/:line/remove`, `/cart/:id/lines/:line/restore` | Lines | P12 | P11, P12 | Cart change |
| `POST /cart/:id/packages`, `/cart/:id/packages/:key`, `/cart/:id/packages/:key/remove` | Packages. Undo of a removed package: the address for restoring a line, with the package's key | P12 | P11, P12 | Cart package for adding, Cart change for changing and removing |
| `POST /cart/:id/visit` | Keeps the cart longer: the visitor looked at it on its last day | P12 | P12, P13 | Cart change |
| `POST /cart/:id/coupon`, `/cart/:id/coupon/remove`, `/cart/:id/welcome` | Coupon and welcome offer | P12 | P12, P13 | Cart coupon |
| `POST /cart/:id/points` | Points | P12 | P12, P13 | Cart change |
| `POST /cart/:id/join` | At sign-in | P12 | P14 | |
| `POST /cart/:id/details` | Contact, time, note, way and method of paying | P13 | P13 | Cart change |
| `POST /cart/:id/place` | `place-order`, then `start-payment`. Input: expected total, agreed changes, key of the page, the owner's pass when there is one, `PayMethod`, for a card Mollie's card token, `OrderOrigin` and `OrderMeasuring`, both read from the cookies by the site's server. Returns the order's private address and, for online, Mollie's pay address | P13 | P13 | Checkout submit |
| `GET /pickup` | Days and times for this cart | P13 | P13 | Pickup slots |

The card token is used once. It is never stored, logged or sent to Sentry.

#### How long a cart lives

One moment decides: `keptUntil`, which Medusa writes on the cart itself. The cookie ends at that moment and the clean-up removes nothing before it, with one hour in between.

- Making a cart and every change of it set the moment to now plus `ordering.cartDays`, or `ordering.cartDaysAccount` for a cart of an account.
- A look on the last day does the same, through `POST /cart/:id/visit`.
- The moment never becomes earlier, so fewer days in the settings count for new promises only.
- A cart with an order goes when that order goes. The cart that opens an unpaid order again is a cart like any other.

**The cart after ordering.** As today, the dishes stay in the cart until the order is received. As long as the order waits for payment or its payment expired, and also when it ended before the shop received it (cancelled, or closed by `reopen-cart` itself), `GET /cart/:id` gives the normal `CartView` with `openOrder`: the private address and until when the time is held. Medusa cannot change a cart that became an order, so a change to it is refused with `cart_already_ordered`, and the site first opens it again through `POST /orders/:id/change`. It does that by itself only when nobody is paying any more: the last attempt failed, was cancelled or expired, or the time to pay is over. While the payment is still open, also in another tab or on another device, `reopen-cart` refuses with `cart_already_ordered` unless `cancelsOrder` is true, and the site sends that only after the customer said yes to "Je hebt een bestelling die je nog niet hebt betaald. Wil je die annuleren en je winkelmandje aanpassen?" or pressed "Bestelling wijzigen". From the press on the order button the checkout saves nothing of the form any more. Only when the order is received does the site empty both cookies.

**Ordering is off.** Cart, checkout and account stay open and say so. Changing the cart works; `place` answers `ordering_off`.

**The owner's test order.** While ordering is off, the owner can place one real order through the checkout (`ordering.pass` in [admin-api.md](admin-api.md#staff-actions)):

| Step | What | Part |
| --- | --- | --- |
| 1 | The owner presses "Eén testbestelling toestaan" and confirms. The dashboard shows a link to `/afrekenen/testbestelling/?code=` that works for 60 minutes. Medusa's Caching Module keeps only a hash of the code, with the person | P28 |
| 2 | The page asks for one press, moves the code into the cookie `__Host-mino_order_pass` and goes to the menu. Another visitor never gets it, and no cached page changes | P13 |
| 3 | `GET /status`, asked with the pass and never from the cache, answers this visitor that ordering is on. The order buttons, "Naar afrekenen" in the cart and the checkout follow that answer | P13 (the answer); P11, P12, P13 (the buttons) |
| 4 | `POST /cart/:id/place` sends the pass. `place-order` skips only the question "is ordering on"; every other check stays | P02 |
| 5 | The pass is used up when the order exists, not when the page opens. So a reload or a refused checkout does not lose it, and a second order is refused with `ordering_off` | P02, with `useOrderPass` of P28 |

### One order

`:id` is the visible number. Each address needs the key of the private page, or the signed-in owner of the order. Anything else gives `not_found`.

| Address | Does | Part | Limit |
| --- | --- | --- | --- |
| `GET /orders/:id?key=` | `OrderView` | P13 | |
| `POST /orders/:id/pay`, `/orders/:id/way` | Pay again with a method, other way of paying | P13 | Reorder |
| `POST /orders/:id/cancel` | Cancel, only in `waiting_for_payment` or `payment_expired` | P13 | Reorder |
| `POST /orders/:id/change` | "Bestelling wijzigen", in the same two states, and for the cart of an order that ended before the shop received it, which is not closed again. An unpaid order is refused with `ordering_off` while ordering is off, so it can still be paid. `reopen-cart` reads the payment at Mollie first, puts the same lines, choices, packages, coupon, points and details in a new cart and closes the unpaid order, without a mail. Answers with the `CartView` and the new line per old line; paid meanwhile: the order. A payment that comes in afterwards is paid back by itself (M3) | P13 | Reorder |
| `POST /orders/:id/returned` | Back from Mollie: `settle-payment` at once | P13 | |
| `POST /orders/:id/withdraw` | Request to withdraw. Off at the start, switch `ordering.withdrawalEnabled` | P13 | Site form |
| `POST /orders/:id/again` | Order again, for guests and customers. Sets the origin `reorder_link` when it came from a link | P14 | Reorder; a second click within 10 seconds gets the first answer |
| `POST /orders/:id/review-question?key=` | Answers `{ ask: true }` only the first time for an order that is received: then the page may ask for a review at Google. Fills "Asked for a Google review at" of `order_record` | P13 | |
| `GET /orders/:id/receipt?key=` | Receipt as PDF, never cached | P18 | |

### Account

| Address | Does | Part | Limit |
| --- | --- | --- | --- |
| `POST /account/sign-in` | With a password | P14 | Login ip, Login user |
| `POST /account/sign-out` | Ends this one session, so a copied token stops working. The customer's other devices stay signed in | P14 | |
| `POST /account/link` | Asks a sign-in link | P14 | Magic link ip, Magic link ip day, Magic link email |
| `POST /account/link/look`, `/account/link/use` | What a link is for; uses it. Looking changes nothing | P14 | |
| `POST /account/google/start`, `/account/google/finish`, `/account/google/disconnect` | Google | P14 | Google sign in ip on `finish` |
| `POST /account/password` | Asks a link for a password | P14 | Lost password ip, Lost password identifier |
| `POST /account/password/set`, `/account/password/change` | By link; with the current password | P14 | Login user on `change` |
| `POST /account/email`, `/account/email/confirm`, `/account/email/undo` | Change of address, its confirmation and its undo | P14 | Email change, Magic link email |
| `GET /me`, `POST /me`, `GET /me/orders`, `GET /me/points` | Account, name to show, orders, points | P14 | |
| `POST /me/messages`, `/me/pickup-time` | Message choices, preferred time | P14 | |
| `POST /me/claim` | Adds earlier guest orders. With an address that is not confirmed it sends the link first | P14 | Magic link email |
| `GET` and `POST /me/dishes`, `GET` and `POST /me/allergens` | Saved dishes; allergens to avoid with consent | P11 | Cart change |
| `GET /postcode` | Address by postcode | P14 | Postcode |
| `POST /privacy`, `/privacy/confirm` | Asks a copy or erasing; confirms it with the code of the mail | P14 | Site form |
| `POST /privacy/file` | The file with the own data, with the code of the mail, for 7 days | P21 | Site form |
| `POST /mailbox/confirm` | The shop's new mailbox counts from now on, with the code of the mail | P20 | Site form |

`Register ip` and `Account mail total` count inside the workflows of P14.

### Forms, newsletter and refusals

| Address | Does | Part | Limit |
| --- | --- | --- | --- |
| `GET /requests/challenge`, `POST /requests/start` | Spam check; the moment a visitor without scripts started | P22 | Form start |
| `POST /requests` | Catering or contact | P22 | Site form |
| `POST /newsletter` | Newsletter | P22 | Site form |
| `POST /newsletter/confirm` | The link in the mail | P22 | |
| `POST /refusals` | Stop link of review requests and reminders (P20), refusal of measuring with Google's visitor number (`refuse-measuring` of P26) | P20 | Measuring refusal |

Every limit of the inventory, with its number and what happens without a counter, is one table in `packages/shared/src/limits.ts` (P03), on `rate-limiter-flexible` with Redis. Two limits are new in that table:

| Limit | Number | Without counter | Counts |
| --- | --- | --- | --- |
| Page password | 10 in 15 minutes | Refuse | Wrong tries on the site (P06) |
| Own search | 300 in 1 hour | Let through | `GET /search`, `POST /search/words` (P15) |

The site counts the first itself, on the same Redis, with the same table and the same `LimitCounters` of `packages/observability`. `POST /monitoring` on the site passes error reports of a browser on to our own address at Sentry, without the address of the visitor. It refuses a report of more than 1 MB and has no limit per visitor: Sentry's tunnel has none, and Sentry limits what our address may send. A refresh that a dashboard page makes by itself is not counted under "Admin personal data": the page sends the header `x-own-refresh: 1`, which counts it under "Admin own refresh" (120 in 1 minute) instead, and never skips the check of the person.

### What is sent and answered

Site and routes use the same schemas of `packages/shared/src/shapes/`; nobody writes a second one. The file stands behind the name when it is not `cart.ts`, `order.ts`, `catalogue.ts` or `pickup.ts`.

- **Body.** Where a shape belongs to a workflow (`AddDishInput`, `PlaceOrderInput` and so on), the site leaves out `actor`, `channel`, every id that stands in the address, and `overTheLimit`. The route puts these over the body, never the other way round, and then checks the whole with the workflow's schema.
- **Key of an action.** `key` in the body, `ActionInput` in `answers.ts` when nothing else is sent. **Key of an order**: `key` in the address, on every address under `/orders/:id`. It is left out for the signed-in owner.
- **Question in the address.** An empty choice is left out. The schemas read text and fill in what is missing.
- **Refusal.** `Refusal` in `answers.ts`: `{ code, values }`, and at a cart also `cart` with the present `CartView`. `isProblem(answer)` in the same file tells it from an answer, also in the browser.
- **Nothing to tell.** `Received` in `answers.ts`: `{ received: true }`.

**How long the site waits.** 45 seconds for `/cart/:id/place` and for every `POST` of an order (`/pay`, `/way`, `/change`, `/cancel`, `/returned`, `/withdraw`, `/review-question` and `/again`), because a lock may take 30 seconds and Mollie 10. All others 10 seconds.

**No answer is `busy`.** The site gives that code when Medusa does not answer in time, or answers something it cannot read. It then means "unknown", never "failed": what was asked may still have happened. The caller asks again with **the same** `key`, and gets the first answer when it did happen. A new `key` is only for a new wish of the customer.

| Address | Sends | Answers |
| --- | --- | --- |
| `GET /menu`, `/settings`, `/status` | | `Menu`, `SiteSettings` in `site-settings.ts`, `ShopStatus` |
| `GET /dishes/:address`, `/packages/:address` | `?code=`, the preview code | `DishPage`, `PackagePage` |
| `GET /search` | `?word=&kind=`, `SearchQuestion` in `search.ts` | `SearchFound` in `search.ts` |
| `POST /search/words` | `SearchWordInput` in `search.ts` | `Received` |
| `POST /stock-alerts` | `StockAlertInput` in `own-dishes.ts` | `Received` |
| `POST /stock-alerts/confirm`, `/stock-alerts/stop`, `/mailbox/confirm` | `CodeInput` in `answers.ts` | `Received` |
| `POST /cart`, `/cart/:id/join` | `ActionInput` | `CartAnswer`: the cart's id with its `CartView`. After joining it can be another id, that of the account's cart: the site puts it in the cookie and goes on with it |
| `POST /cart/:id/dishes`, `/lines/:line`, `/packages`, `/packages/:key`, `/coupon`, `/coupon/remove`, `/points`, `/details` | `AddDishInput`, `ChangeLineInput`, `AddPackageInput`, `ChangePackageInput`, `AddCouponInput`, `RemoveCouponInput`, `SetPointsInput`, `SetDetailsInput` | `CartView` |
| `POST /cart/:id/lines/:line/remove`, `/lines/:line/restore`, `/packages/:key/remove`, `/welcome`, `/visit` | `ActionInput` | `CartView` |
| `POST /cart/:id/place` | `PlaceOrderInput` | `PlacedOrder` |
| `GET /pickup` | `?cart=`, the cart's id | `PickupForCart` in `checkout.ts`: days, the time this cart holds, the time to choose beforehand, and the reason when there is none |
| `GET /orders/:id` | `?key=` | `OrderView` |
| `POST /orders/:id/pay`, `/way` | `RetryPaymentInput`, `ChangeWayOfPayingInput` | `PlacedOrder` |
| `POST /orders/:id/cancel`, `/withdraw` | `ActionInput` | `OrderView` |
| `POST /orders/:id/returned` | Nothing | `OrderView` |
| `POST /orders/:id/change` | `ReopenCartInput` in `checkout.ts`: `cancelsOrder` is the yes of the customer | `ChangedOrder` in `checkout.ts`: `ReopenedCart`, or `OrderView` when it was paid meanwhile |
| `POST /orders/:id/review-question` | Nothing | `ReviewQuestion` in `checkout.ts` |
| `POST /orders/:id/again` | `OrderAgainInput` in `checkout.ts` | `OrderedAgain` in `checkout.ts` |
| `GET /orders/:id/receipt` | `?key=&document=`, the id of an `OrderReceipt`; without it the newest receipt | PDF |
| `POST /account/sign-in` | `PasswordSignInInput` in `sign-in.ts`, as all shapes of `/account` | `SignedIn`: token, until when the cookie stays (empty: until the browser closes), new account or not |
| `POST /account/link`, `/link/look`, `/link/use` | `SignInLinkInput`, `CodeInput`, `CodeInput` | `Received`, `LinkView`, `SignedInByLink`: with `addedOrders`, and `passwordCode` when a password from before the address was proven was removed, also one from the old shop |
| `POST /account/google/start`, `/finish`, `/disconnect` | `GoogleStartInput`, `GoogleFinishInput`, nothing | `GoogleStart`, `GoogleFinished`: after signing in with the same `passwordCode`, `Received` |
| `POST /account/password`, `/password/set`, `/password/change` | `PasswordLinkInput`, `SetPasswordInput`, `ChangePasswordInput` | `Received`, `Session`, `Session` |
| `POST /account/email`, `/email/confirm`, `/email/undo` | `EmailChangeInput`, `CodeInput`, `CodeInput` | `Received`, `EmailChanged`: the same `passwordCode`, `EmailUndone` |
| `GET /me`, `POST /me` | `POST`: `DetailsInput` in `account.ts` | `Account` in `account.ts` |
| `GET /me/orders`, `/me/points` | `?search=&kind=&page=`, `OwnOrdersQuestion`; `?kind=&page=`, `PointsQuestion`; both in `account.ts` | `OwnOrders`, `OwnPoints` in `account.ts` |
| `POST /me/messages`, `/me/pickup-time`, `/me/claim` | `MessageChoices`, `PreferredTime` in `account.ts`, `ActionInput` | `SavedMessages`, `PreferredTime`, `ClaimedOrders` in `account.ts` |
| `GET` and `POST /me/dishes` | `POST`: `SaveDishInput` in `own-dishes.ts` | `SavedDishes` in `own-dishes.ts` |
| `GET` and `POST /me/allergens` | `POST`: `SaveAllergensInput` in `own-dishes.ts` | `OwnAllergens` in `own-dishes.ts` |
| `GET /postcode` | `?postcode=&number=&addition=`, `PostcodeQuestion` in `addresses.ts` | `FoundAddress` in `addresses.ts` |
| `POST /privacy`, `/privacy/confirm` | `PrivacyInput` in `privacy.ts`, `CodeInput` | `PrivacyAsked` in `privacy.ts` |
| `POST /privacy/file` | `CodeInput` | The file, as HTML or JSON: the kind that `accept` names |
| `GET /requests/challenge`, `POST /requests/start` | Nothing | `SpamChallenge` in `spam-check.ts`, `Received` |
| `POST /requests`, `/newsletter` | `RequestInput` in `requests.ts` | `Received`, `NewsletterAnswer` in `newsletter.ts` |
| `POST /newsletter/confirm` | `CodeInput` | `NewsletterAnswer` |
| `POST /refusals` | `RefusalInput` in `refusals.ts` | `Received` |
| `/store/customers/me` and its addresses | `AddressInput` in `addresses.ts`, with Medusa's own field names | `CustomerAnswer`, `AddressesAnswer`, `RemovedAddress` in `addresses.ts` |

`POST /internal/order-pass` takes `CodeInput` and answers `OrderPassState` in `checkout.ts`.

## Cooling-off period

FR-022 asks for a text that is right per kind of dish. The rule stands once, in `coolingOff(lines)` in `packages/shared` (P02), and `CartView` and `OrderView` hold its answer.

| Dish | Answer |
| --- | --- |
| `dish_details.packaged` is "no", or empty and the kind of its category is not `drinks` | Fresh: no cooling-off period |
| `dish_details.packaged` is "yes", or empty and the kind is `drinks` | Sealed drink or packaged goods: the period counts |

The answer for a cart or order is `none`, `part` with the names of the dishes, or `all`. P13 writes the text for each, P10 has the field at the dish.

## Settings for the site

`GET /settings` gives only these fields. A new field of a group stays private until it is added here.

| Group | Fields for the site |
| --- | --- |
| `company`, `hours`, `restaurant`, `pickup`, `points` | All |
| `ordering` | On or off, when it opens again (`reopensAt`), limits, ways and methods of paying, deposit mode, pickup note, saved addresses, withdrawal, how many days a cart is kept (`cartDays`) and with an account (`cartDaysAccount`) |
| `welcome` | On or off, minimum, percentage or amount, end date, and the code as it is typed. The code is public on the welcome page. It is absent when the offer is off, expired or without a coupon |
| `reviews` | Google's review link |
| `newsletter`, `messages` | Whether the newsletter is on; whether `stock_alert_confirm` is on, and whether the confirmation of an order goes out by mail (`confirmsByMail`) and by SMS (`confirmsBySms`: that message is on **and** SMS works). The checkout and the order page name only what goes out |
| `google` | Tag Manager id, measurement id, customers' client id, Merchant Center number |
| `search` | On or off, application id, search key, **name of the list that is in use now** |
| `errors` | Browser address, shares, environment |
| `keys` | Google Maps key, place and place name; Mollie's profile number and whether Mollie is in test mode |
| `services` | Whether SMS works (`sms`: switched on and the key of Bird is filled in) and whether the address search works (`addressSearch`: both keys of Postcode.eu are filled in). Never a key (C45) |

## Fresh data

| Data | How long the site may keep it |
| --- | --- |
| Cart, order, points, pickup times, sign-in | Never |
| Dishes, choices, packages, settings, hours, status | Until Medusa reports a change to `POST /internal/refresh` on the site (shared secret, names of the tags), and never longer than 60 seconds |
| Pages | Until Payload saves, and never longer than 60 seconds |

Never longer than 60 seconds counts as long as Medusa or Payload answers. When one is silent, the last answer stays, so that the pages stay.

The 60 seconds are the safety net for "within one minute" (story 6), also while two versions of the site run during a release. The cart and `place-order` always read the current price and stock, so an old page can never sell for an old price. The internal addresses of both programs are in [machine-addresses.md](machine-addresses.md#internal-addresses).

## Cookies and storage

The complete list. The cookie page (P26) shows it, and P26's clearing uses the same names. A part that needs another one adds it here first. "Session" means until the browser closes. Cookies with `__Host-` are `Secure`, for the whole address and for that address only. All are `SameSite=Lax`.

### Cookies of the shop's address

| Name | Purpose | Period | Read by scripts | Kind | Part |
| --- | --- | --- | --- | --- | --- |
| `__Host-mino_cart` | Which cart belongs to this visitor. Emptied when its order is received | Until `CartView.keptUntil`, see [How long a cart lives](#how-long-a-cart-lives) | No | Functional | P12 |
| `__Host-mino_order_pass` | The owner's own test order while ordering is off | 60 minutes, or until the order exists | No | Functional | P13 |
| `mino_cart_count` | Number of items and a changing mark, for the header and other tabs | Same | Yes | Functional | P12 |
| `__Host-mino_welcome` | The visitor opened the welcome page, so the offer goes on their cart. The server sets it with that page itself, not for a robot or a page that is loaded ahead; the script sets it only when a page that was loaded ahead is shown. Its random value is the key of the action, so it counts once | As long as a cart: `ordering.cartDays`, with an account `ordering.cartDaysAccount`, or until the offer is on the cart | Yes | Functional | P12 |
| `__Host-mino_told_coupons` | The coupons that fell away at signing in and were told then, so the cart does not say it again on that visit | 30 minutes | No | Functional | P12 |
| `__Host-mino_customer` | Keeps a customer signed in | 14 days with "Ingelogd blijven", otherwise session, at most 2 days | No | Functional | P14, written through `server/session.ts` |
| `mino_signed_in` | Tells the page that somebody is signed in, so a guest causes no request. Holds only `1` | Same as `__Host-mino_customer` | Yes | Functional | P14, written with it through `server/session.ts` |
| `__Host-mino_account_link` | Holds the code of a link from a mail, so it leaves the address bar | Until the link is used, at most 1 hour | No | Functional | P14 |
| `__Host-mino_google_state` | Ties a sign-in with Google to this browser | 20 minutes | No | Functional | P14 |
| `mino_messages` | What changed in the cart at signing in (a coupon that fell away) or by ordering again, and the answer to a dish that was ordered without scripts, so the next page can say it. Never in an address | Until shown, at most 10 minutes; without scripts 5 seconds | Yes | Functional | P14 |
| `mino_page_<page id>` | Opens a page behind a password | 10 days | No | Functional | P06 |
| `mino_cookies` | The cookie choice | 1 year | Yes | Functional | P26 |
| `mino_map` | Allows the map | 1 year | Yes | Marketing | P26 |
| `mino_analytics_flash` | Counts a sign-in, new account, review or order again after a new page | 2 minutes | Yes | Statistics | P26 |
| `mino_origin` | Where a visit came from | Session | Yes | Statistics | P26 |
| `_ga`, `_ga_*` | Google Analytics | 2 years | Yes | Statistics | P26 |
| `_clck`, `_clsk` | Clarity | 1 year, 1 day | Yes | Statistics | P26 |
| `_ALGOLIA` | Visitor token of Algolia | 6 months | Yes | Statistics | P26 |
| `mino_algolia_attribution` | The last 20 clicked dishes with their search | 14 days | Yes | Statistics | P26 |

`mino_consent` is not in the list, because the shop never writes it. It holds the choice a visitor made in the old shop. The first visit takes that choice over in `mino_cookies` and removes `mino_consent`.

### Only for staff

| Name | Purpose | Period | Part |
| --- | --- | --- | --- |
| `__Host-staff` | Session in the content admin | 10 hours | P06 |
| `__Host-staff_state` | Ties the hand-over from the dashboard to this browser | 10 minutes | P06 |
| `__Host-mino_preview` | The preview code of one dish | 1 hour | P06 |
| `__prerender_bypass` | Next.js' own preview mode | Session | P06 |
| `payload-*` | Language and theme of Payload's admin | 1 year | P06 |
| `__Host-medusa` | Session on the staff address | 10 hours | P03 |
| `lng`, `medusa_admin_theme`, `notificationsLastReadAt` | Medusa's own dashboard, in the browser's store: language, light or dark, which notices were read. `lng` may also be a cookie until the browser closes | Until cleared | P03 |
| `medusa_preload_error_reloaded_at` | Medusa's own dashboard, in the tab: stops it from loading again and again | Until the tab closes | P03 |

### Storage in the browser

| Name | Where | Purpose | Period | Part |
| --- | --- | --- | --- | --- |
| `mino-checkout-draft` | Tab | What was typed in the checkout, until the server has it | Until the order, or the tab closes | P13 |
| `mino-order-again-<number>` | Tab | The key of a link to order again, so that Back or a reload orders once | Until the dishes are in the cart, or the tab closes | P14 |
| `mino-form-draft` | Tab | What was typed in an account form when the session ended | 1 hour, or the tab closes | P14 |
| `mino-tv-theme-choice`, `mino-tv-print`, `mino-tv-last-download` | Browser | Choices on the page Menu TV | Until cleared | P24 |
| `AlgoliaObjectQueryCache` | Browser | Which search led to a clicked result. Written by Algolia's own library, only after a yes to statistics; a refusal removes it | Until refused or cleared | P26 |
| `sentryReplaySession` | Tab | Keeps a Sentry recording together, only after a yes to statistics | Until the tab closes | P29 |

No other storage is used. A private page sets no cookie for measuring.

**Scripts of others.** The checkout loads Mollie's own script `js.mollie.com/v1/mollie.js` for the card fields, only when the customer chooses the card. Its frames belong to Mollie. Nothing that stores a cookie or browser data was found in Mollie's own files on 26 December 2026. It is checked once more in Mollie's test mode before going live; what is found comes here and on the cookie page. The map, Tag Manager, Clarity, Algolia's clicks and Google customer reviews load only as the cookie choice allows.

## Search

The browser asks Algolia directly with the search-only key, as today. Clicks are measured only after consent. Medusa's Search Module keeps both lists up to date:

| List | Provider | Holds | Used |
| --- | --- | --- | --- |
| `site` | `algolia`, our own provider on Medusa's `AbstractSearchProviderService` (P15) | Dishes, packages, pages and articles | Always, when `search.enabled` is on |
| `dishes` | Medusa's own `search-postgres`, in Dutch | Dishes and packages | When Algolia does not answer within 2 seconds. Pages then come from Payload's search collection |

**Why a provider and not an own subscriber.** Read on 26 December 2026 in Medusa 2.25.5 and its documentation. Medusa has an official guide for an own Search Module provider, and calls its older Algolia guide deprecated. The three things we need fit in it:

| Need | How it fits |
| --- | --- |
| Synonyms | `settings.provider_options.algolia` of the index definition; the provider sets them when it makes a list |
| Parts of words | Algolia's own splitting of Dutch compound words: `decompoundedAttributes` for `nl`, with the special dish words in its dictionary for compounds. Own fields only for what that cannot do: joined forms, kinds of meat, and the PostgreSQL list |
| Best-seller order | The field `sales_rank` of `dish_details` and `package_details`, with Algolia's own ranking in `provider_options` |

What Medusa then does for us: starts at events, fills a new list next to the old one and changes over at once, keeps the old list when a rebuild fails, and rebuilds when the settings change.

| Agreement | Detail |
| --- | --- |
| Event | Both definitions name `shop.dish.changed` in `events` |
| Name of the list | Medusa gives each rebuild an own name (`..._v2`). The provider returns that name in `provider_metadata.index` of a search. P15's `readSearchList` reads it, and `GET /settings` gives it to the browser |
| Name in front | `index_prefix` holds the environment, and is never the old shop's |
| Keys | The provider reads them with `readKey` at each call, so new keys count without a restart. The Search Module gives a provider no access to our settings by itself. Without a key, when search is off, or when `mayLeave` says no, it answers "succeeded" and sends nothing |
| Asking a list | Through the Search Module itself, by the name of the list. Our own search gives ids; cards come from the menu |
| Something failed | The job `outside-copies` starts a partial `reindex` with `since`, every 5 minutes. It also compares the pages |
| Partial rebuild | `seed` with `filters` or `catchup.since` gives what changed, and a `delete` for each dish, package or page that may no longer be found. A site that gives no answer deletes nothing |
| Too few records | Only at a full rebuild: `seed` stops with an error when it finds far fewer records than the list holds. The old list stays, and `search_refresh_refused` goes out |
| When a full rebuild starts | 05:00, and at `shop.settings.changed` when `search.enabled` goes on or the application or a key changes, because nothing was sent before that |

Searching the Algolia list from the site's server and browser goes through Algolia's own client, not through Medusa.
