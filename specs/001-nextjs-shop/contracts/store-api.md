# Contract: Between the Site and Medusa

## Who talks to whom

- The browser talks only to the site. The site's server talks to Medusa over the server's own network. **Medusa's shop addresses (`/store`, `/auth/customer`) are not reachable from the internet.**
- Medusa's publishable key stays on the site's server.
- The customer's sign-in token and the cart id are in cookies that scripts cannot read (`HttpOnly`, `Secure`, `SameSite=Lax`).
- The site passes the visitor's address in `x-visitor-ip`, for the limits on attempts. Medusa trusts it only together with the secret `x-site-key`.
- A Server Action or route on the site checks its input with the shared schema, calls one address below, and returns a `CartView`, an `OrderView` or a `ShopProblem`.

## Medusa's own addresses: closed unless on this list

A middleware refuses every address under `/store` that is not listed here. That matters even inside the server's network: Medusa's `GET /store/orders/:id` gives a whole order to anyone who knows its id, without signing in (read in `store/orders/middlewares.js`), and `POST /store/carts/:id/promotions` goes around our amounts (M9).

| Open, Medusa's own | Used for |
| --- | --- |
| `GET /store/products`, `/store/products/:id`, `/store/product-categories`, `/store/product-tags` | Reading the menu |
| `GET /store/regions` | Start of a cart |
| `POST /store/customers`, `GET` and `POST /store/customers/me` | Account |
| `GET`, `POST`, `DELETE /store/customers/me/addresses` | Addresses |
| `/auth/customer/*`, `/auth/verification/*`, `/auth/token/refresh` | Password, Google, sign-in link, confirming an address |

**Closed and replaced:** everything under `/store/carts`, `/store/orders`, `/store/payment-collections`, `/store/shipping-options`, `/store/returns`, `/store/search`. **Closed, not used:** collections, currencies, locales, types, variants, options, return reasons, payment providers.

## Own addresses

All under `/store/shop`. "Limit" names the line in the inventory's "Limits on attempts".

| Address | Does | Limit |
| --- | --- | --- |
| `GET /menu` | Everything the menu needs in one answer: dishes with choices, terms, categories, packages | |
| `GET /dishes/:address`, `GET /packages/:address` | One dish or package with related ones and reviews | Product options |
| `GET /status` | Open or closed, pickup and shop hours, last time to order, ordering on or off | |
| `POST /cart`, `GET /cart/:id` | Make and read | Cart |
| `POST /cart/:id/dishes`, `/lines/:line`, `/lines/:line/remove`, `/lines/:line/restore` | Lines | Cart |
| `POST /cart/:id/packages`, `/packages/:key`, `/packages/:key/remove` | Packages | Bundle |
| `POST /cart/:id/coupon`, `/coupon/remove`, `/welcome` | Coupon and welcome offer | Coupon |
| `POST /cart/:id/points` | Points | Cart |
| `POST /cart/:id/details` | Contact, time, note, way of paying | Cart |
| `POST /cart/:id/join` | At sign-in | |
| `POST /cart/:id/place` | `place-order`, then `start-payment`. Returns the order's private address and, for online, Mollie's pay address | Checkout submit |
| `GET /pickup` | Days and times for this cart | Pickup slots |
| `GET /orders/:id?key=` | Private order page: needs the key, or the signed-in owner. A wrong key gives the same answer as an unknown order | |
| `POST /orders/:id/pay`, `/way`, `/cancel`, `/again` | Pay again, other way of paying, cancel while unpaid, order again | Reorder |
| `POST /orders/:id/returned` | Back from Mollie: `settle-payment` at once | |
| `GET /me`, `/me/orders`, `/me/points`, `/me/dishes`, `POST /me/dishes`, `/me/allergens`, `/me/messages`, `/me/claim`, `/me/reorder` | Account | Reorder |
| `POST /account/link`, `/account/email`, `/account/email/undo`, `/account/password` | Sign-in link, change of address and undo, password by link | Magic link, email change, lost password |
| `POST /reviews`, `/requests`, `/newsletter`, `/stock-alerts`, `/privacy` | Review, forms, newsletter, stock alert, copy or erase | Review, site form, form start |
| `POST /refusals` | Stop link, refusal of measuring | Measuring refusal |
| `GET /postcode` | Address by postcode | Postcode |
| `GET /search` | Medusa's own search on PostgreSQL, only when Algolia does not answer | |

Every limit of the inventory, with its number and what happens without a counter, is one table in `packages/shared/limits.ts`, on `rate-limiter-flexible` with Redis.

## Fresh data

| Data | How long the site may keep it |
| --- | --- |
| Cart, order, points, pickup times, sign-in | Never |
| Dishes, choices, packages, settings, hours | Until Medusa reports a change to `POST /internal/refresh` on the site (shared secret, names of the tags), and never longer than 60 seconds |
| Pages | Until Payload saves, and never longer than 60 seconds |

The 60 seconds are the safety net for "within one minute" (story 6), also while two versions of the site run during a release. The cart and `place-order` always read the current price and stock, so an old page can never sell for an old price.

## Search

The browser asks Algolia directly with the search-only key, as today. Clicks are measured only after consent. Sending dishes to Algolia is a subscriber in Medusa.
