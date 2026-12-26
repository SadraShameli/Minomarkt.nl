# Contract: Public Addresses

## Three addresses of the shop

| Address | Goes to | Open from the internet |
| --- | --- | --- |
| The shop's own address | The site (Next.js with Payload) | Everything below |
| The staff address | Medusa | Only `/app`, `/admin`, `/auth/user`, `/auth/session`, `/auth/token/refresh`, `/auth/mfa` and `/auth/verification`: the ones Medusa's dashboard calls |
| Inside the server's network | Medusa's `/store` and `/auth/customer`, the render container, PostgreSQL, Redis, the site's `/internal` | Nothing |

The real staff address is not written in this public repository.

## Addresses for machines

The site passes these on to Medusa with a **rewrite in the site's proxy, never a redirect**: the print connector refuses redirects, and Mollie, Telegram and Brevo should not need a new address if we go back. The body reaches Medusa unchanged.

| Address on the shop | From | Proof | Answer |
| --- | --- | --- | --- |
| `POST /wp-json/mollie/v1/webhook` | Mollie, for payments of the old **and** the new shop | The body holds only a payment number; the state is read at Mollie (FR-068) | 200 after the message is saved (M2), also for an unknown number, so nobody can test numbers |
| `POST /wp-json/mino/v1/print/connector/claim`, `heartbeat`, `begin`, `result` | Print connector | Headers `X-Mino-Print-Station` and `X-Mino-Print-Key`; the key is stored as SHA-256, as now, so paired stations stay paired | Schemas `claimSchema` and `okSchema`, unchanged, from `packages/print` |
| `GET /print/receipt-<paper>.css` | Print connector, through the address in the claim's answer | None needed, holds only styling | `text/css`, on the shop's own address |
| `POST /wp-json/mino/v1/telegram/webhook/<channel>` | Telegram | Telegram's secret header | 200 after the message is saved |
| `POST /wp-json/mino/v1/newsletter/brevo` | Brevo | The secret in the address, as now | 200 |
| `POST /api/mail-events` | Lettermint | Lettermint's signature | 200 |

One address for old and new Mollie payments is on purpose: after going back to the old shop, payments of the new one still arrive there ([switch-plan.md](../switch-plan.md)).

The print connector's rules stay: a lease of 120 seconds, stored as a hash; the fingerprint of the receipt; the states of `JobState`; an unanswered print is `uncertain` and never prints again by itself. Checked against the unchanged connector in trial 15.

## Addresses for visitors

| Address | Page |
| --- | --- |
| `/`, `/menu/`, `/producten/`, `/winkel/`, `/catering/`, `/over-ons/`, `/contact/`, `/welkom/`, `/menu-tv/`, `/privacybeleid/`, `/cookiebeleid/`, and every other page of Payload | Pages |
| `/product/<dish>/` | Dish |
| `/product-category/<category>/`, `/product-tag/<tag>/` | Category, "Pittig" |
| `/allergen/<name>/`, `/ingredient/<name>/` | Dishes with it; stay out of Google |
| `/pakketten/`, `/pakketten/<package>/` | Packages |
| `/kennisbank/`, `/kennisbank/<article>/`, `/kennisbank-onderwerp/<topic>/` | Articles |
| `/cart/`, `/afrekenen/` | Cart, checkout |
| `/afrekenen/order-received/<number>/?key=`, `/afrekenen/order-pay/<number>/?key=` | Private order page and pay link, as in old messages |
| `/account/`, `/account/bestellingen/`, `/bestelgegevens/`, `/bewerken/`, `/voorkeuren/`, `/loyaliteit/`, `/verlanglijst/`, `/adres/` | Account |
| `/?s=` | Search |
| `/admin` | Payload, for staff |

| Special address | Does |
| --- | --- |
| `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/feed/` | As now, from the current content |
| `/.well-known/change-password` | To the account page for the password |
| `?_product_search=`, `_product_category`, `_product_ingredients`, `_product_allergens`, `_product_labels`, `_paged` | Old filter addresses: read as before, one shared parser with the new ones |
| Addresses in printed QR codes with `utm_` parts | Keep working, count as `qr` |
| `mino_auth`, `mino_email_link`, `mino_email_undo`, `mino_nieuwsbrief`, the stop link of review requests | Links in old messages: work until they expire, then explain what to do |
| The 22 redirects of now, and all old addresses of renamed pages | Collection `redirects`, permanent, in one step |

Every page keeps its slash at the end; an address without it goes there permanently. That is done in `proxy.ts`, for pages only, with Next.js' `skipTrailingSlashRedirect` on. The usual `trailingSlash: true` would also redirect the machine addresses, and the print connector would stop. Being checked in trial 15. The full list for the check of SC-008 is made from the sitemap, the redirects, Search Console and the links in the mail templates.
