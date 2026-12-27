# Contract: Public Addresses

## Three addresses of the shop

| Address | Goes to | Open from the internet |
| --- | --- | --- |
| The shop's own address | The site (Next.js with Payload) | Everything below |
| The staff address | Medusa, and the site for photos | Only `/app`, `/admin`, `/auth/user`, `/auth/session`, `/auth/token/refresh`, `/auth/mfa` and `/auth/verification`: the ones Medusa's dashboard calls. And, passed on to the site and only for reading, `/api/media/file/` with the name of one photo, because the address of a photo has no domain and Medusa's own screens ask it at the staff address |
| Inside the server's network | Medusa's `/store`, `/auth/customer` and `/internal`, the site's `/internal`, the render container, PostgreSQL, Redis | Nothing |

**Only what is in this table passes.** The server in front (Dokploy's own proxy) gets the list of paths for the staff address from the labels of `medusa` and `web` in `docker-compose.production.yml` and answers 404 for everything else, before Medusa sees it. That matters for `/static`: Medusa serves that folder before our own checks (read in `express-loader.js`). `/store`, `/internal`, `/hooks`, `/health` and `/static` are never on that list.

The real staff address is not written in this public repository. The internal addresses stand [below](#internal-addresses). Medusa's `/hooks/*` and `/cloud/*` are closed, and so is every address without a rule.

Addresses on the staff address that are ours stand under `/admin/shop`, also the live connection (`/admin/shop/live`) and the return from Google (`/admin/shop/google/callback`). There is no `/live`.

## Addresses for machines

The site passes these on to Medusa, except the ones that say "answered by the site", with a **rewrite in the site's proxy, never a redirect**, and with the two headers of [store-api.md](store-api.md#who-talks-to-whom) set by the site itself: the print connector refuses redirects, and Mollie, Telegram and Brevo keep the address they have. The body reaches Medusa unchanged.

| Address on the shop | From | Proof | Answer | Part |
| --- | --- | --- | --- | --- |
| `POST /wp-json/mollie/v1/webhook` | Mollie, for payments of the old **and** the new shop | The body holds only a payment number; the state is read at Mollie (FR-068) | 200 after the message is saved (M2), also for an unknown number, so nobody can test numbers. 503 only when saving failed, so Mollie sends it again | P02 |
| `POST /wp-json/mino/v1/print/connector/claim`, `heartbeat`, `begin`, `result` | Print connector | Headers `X-Mino-Print-Station` and `X-Mino-Print-Key`; the key is stored as SHA-256, as now, so paired stations stay paired | Schemas `claimSchema` and `okSchema`, unchanged, from `packages/print`. 401 for a wrong key, 409 for a step that is not possible, 503 when the database is gone | P18 |
| `GET /print/receipt-<paper>.css` | Print connector, through the address in the claim's answer | None needed, holds only styling | `text/css`, on the shop's own address. `<paper>` is `thermal` or `a4` | P18 |
| `POST /wp-json/mino/v1/telegram/webhook/<channel>` | Telegram | Telegram's secret header | 200 after the message is saved; 200 without work for an unknown channel; 401 for a wrong secret | P17 |
| `POST /wp-json/mino/v1/newsletter/brevo?token=` | Brevo | The secret in the address, as now | 200; 401 for a wrong secret; 503 when storing failed, so Brevo sends it again | P22 |
| `POST /api/mail-events` | Lettermint | Lettermint's signature over the unchanged body, so its rule keeps the raw body (`preserveRawBody`, P03) | 200 | P04 |
| `POST /api/afmelden?` | Mail programs, with one click | The key in the address | 200. Answered by the site | P20 |

One address for old and new Mollie payments is on purpose: payments that started in the old shop still arrive after the switch.

The print connector's rules stay: a lease of 120 seconds, stored as a hash; the fingerprint of the receipt; the states of `JobState`; an unanswered print is `uncertain` and never prints again by itself.

## Addresses for visitors

| Address | Page | Part |
| --- | --- | --- |
| `/`, `/menu/`, `/winkel/`, `/catering/`, `/over-ons/`, `/contact/`, `/privacybeleid/`, `/cookiebeleid/`, and every other page of Payload | Pages | P23 |
| `/producten/` | Order page | P11 |
| `/welkom/` | Welcome offer | P12 |
| `/menu-tv/` | Menu board | P24 |
| `/product/<dish>/` | Dish | P11 |
| `/product-category/<category>/`, `/product-tag/<tag>/` | Category, "Pittig" | P11 |
| `/allergen/<name>/`, `/ingredient/<name>/`, `/diet/<name>/` | Dishes with it; stay out of Google | P11 |
| `/pakketten/`, `/pakketten/<package>/` | Packages | P11 |
| `/kennisbank/`, `/kennisbank/<article>/` | Articles | P23 |
| `/cart/` | Cart | P12 |
| `/afrekenen/` | Checkout | P13 |
| `/afrekenen/order-received/<number>/?key=`, `/afrekenen/order-pay/<number>/?key=` | Private order page and pay link, as in old messages | P13 |
| `/afrekenen/testbestelling/?code=` | The owner's own test order while ordering is off: one button, then the menu. Another code or an old one shows the ordinary text that ordering is off. Never in Google | P13 |
| `/afrekenen/order-received/<number>/bon/?key=`, with `&document=<id>` for one document | The receipt as PDF | P18 |
| `/account/`, `/account/bestellingen/`, `/account/bestelgegevens/<number>/`, `/account/bewerken/`, `/account/voorkeuren/`, `/account/loyaliteit/`, `/account/verlanglijst/`, `/account/adres/` | Account | P14 |
| `/account/wachtwoord-vergeten/` (as now; `/account/lost-password/` goes there with its parameters), `/account/link/open`, `/account/link/`, `/account/google/`, `/account/opnieuw/` | Password, where a link in a mail arrives (it moves the code into a cookie), the page after it, return from Google, order again from a link | P14 |
| `/?s=` | Search. `proxy.ts` shows the page `/zoeken/` there with a rewrite, so the home page can come from the cache | P15 |
| `/nieuwsbrief/bevestigd/` | Result of the link in the newsletter mail | P22 |
| `/afmelden/` | Stop review requests or reminders; one button | P20 |
| `/voorraadmelding/` | Confirm or stop a stock alert; one button | P20 |
| `/winkelmail/` | Confirm the shop's new mailbox; one button, calls `POST /store/shop/mailbox/confirm` | P20 |
| `/mijn-gegevens/` | Download the copy of the own data with the code of the mail; one button for a file to read (HTML) and one for a file for other programs (JSON), both call `POST /store/shop/privacy/file` | P21 |
| `/menu-bestanden/<file>` | PNG or PDF of a menu design, without a slash at the end. For signed-in staff | P24 |
| `/menu-scherm/<design>?screens=&theme=` | Screens of a menu design without the frame, for everyone and for the render service | P24 |
| `/admin` | Payload, for the owner | P06 |
| `/staff/start`, `/staff/callback`, `/staff/leave` | Hand-over between dashboard and Payload. `/staff/start?return=<path>` comes back to that page of the site, such as Menu TV | P06 |
| `/voorbeeld/<collection>/<id>/`, `/voorbeeld/?code=&kind=&address=` | Preview of a page or article; of a dish or package, only with the owner's session or a preview code; never cached | P06 |
| `/api/<collection>/...` of Payload | One published photo by its name is open to everyone. Everything else only for the owner. `/api/media` stands outside the `matcher` of `proxy.ts`: where a proxy runs, Next.js keeps only the first 10 MB of a body and cuts off the rest without an error (read in `body-streams.js`), and a photo may be 20 MB | P06 |
| `/api/requests/challenge`, `/api/requests/start` | Spam check of the forms | P22 |
| `/api/measuring/refusal` | Refusing statistics | P26 |
| `/api/menu/dishes/<address>`, `/api/menu/packages/<address>` | `GET`: what the window of a dish or package needs, with the few settings it shows. Never kept by the browser; the site's server reads it through `readDish` and `readPackage`, and from the menu when the limit "Product options" is reached | P11 |

Payload's collections never have the names `requests`, `measuring`, `menu`, `afmelden` or `mail-events`.

| Special address | Does | Part |
| --- | --- | --- |
| `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/feed/` | As now, from the current content | P25 |
| `/.well-known/change-password` | To the account page for the password | P25 |
| `?_product_search=`, `_product_category`, `_product_ingredients`, `_product_allergens`, `_product_labels`, `_paged`, `_menu_search`, `_menu_labels`, `_bundle_search`, `_bundle_category` | Old filter addresses: read as before, one shared parser with the new ones | P11 |
| `_site_type` | Kind of result on the search page | P15 |
| `_kb_search`, `_kb_category` | Articles | P23 |
| `view`, `theme`, `print`, `selection` on Menu TV | Read as before | P24 |
| Addresses in printed QR codes with `utm_` parts | Keep working, count as `qr` | P26 |
| `mino_auth`, `mino_email_link`, `mino_email_undo` | Links in old messages: work until they expire, then explain what to do | P14 |
| `mino_nieuwsbrief` | Goes to `/nieuwsbrief/bevestigd/`; has no end of its own | P22 |
| `mino_review_optout` with `key`, for `GET` and `POST` | Goes to `/afmelden/`; a `POST` stops at once | P20 |
| `/wp-admin/admin-post.php?action=mino_reorder` | "Order again" in old mails: goes to `/account/opnieuw/` | P14 |
| `/account/orders/`, `/account/view-order/<number>/`, `/account/edit-account/`, `/account/edit-address/`, `/account/customer-logout/` | Old account addresses: go to the new ones. Signing out asks one press | P14 |
| `/bestelling-ontvangen/<number>/` | Goes to the private order page. Not in use on the live shop on 26 December 2026, where `/afrekenen/order-received/<number>/` answers; it stays for old links | P13 |
| `/kennisbank-onderwerp/<topic>/` | Redirect to `/kennisbank/?_kb_category=<topic>`, as today | P25 |
| `/wp-content/uploads/...` | Goes to the photo with that old address | P25 |
| The 22 redirects of now, and all old addresses of renamed pages | Collection `redirects`, in one step: 308 when lasting, 307 when temporary, 410 with the error page when the owner says it is gone for good | P25 |
| Other addresses of WordPress | The fixed table in `apps/web/src/features/addresses` | P25 |

Every page keeps its slash at the end; an address without it goes there permanently. That is done in `proxy.ts`, for pages only, with Next.js' `skipTrailingSlashRedirect` on. The usual `trailingSlash: true` would also redirect the machine addresses, and the print connector would stop. The full list for the check of SC-008 is made from the sitemap, the redirects, Search Console and the links in the mail templates.

## Internal addresses

All need the header `x-site-key` and answer 404 without it. None is reachable from the internet. `/health` is Medusa's own.

| Address | On | Does | Part | Used by |
| --- | --- | --- | --- | --- |
| `GET /internal/alive` | Site, render | The program runs. Asks no database | P01 | Health check of the containers |
| `GET /internal/state` | Site, Medusa, render | Commit of the image; the mode (`ShopMode`); whether database and Redis answer: `{ commit, mode, database, redis }`. Render gives only commit and mode. It can take 5 seconds | P01 | Health of a release |
| `POST /internal/refresh` | Site | `{ all: true }`, `{ names }`, or `{ event, content }` of `shop.dish.changed` and `shop.settings.changed`, so only the site knows the cache names. Answers 204 | P06 | P06's subscriber in Medusa, P28 (`refresh-site`) |
| `GET /internal/photos` | Site | Photos by name, folder or number, with address and alternative text | P06 | Medusa, for `GET /admin/shop/photos` (P10, P28) |
| `POST /internal/clean-up` | Site | Removes old unknown addresses and used up jobs of Payload, and passes on photos that Medusa missed. Answers `SiteCleanUp` of `shapes/site-clean-up.ts` | P06 | P29 |
| `GET /internal/addresses` | Site | All addresses of pages, dishes, packages, categories, tags, terms and redirects, and the welcome page while its offer is on | P25 | `proxy.ts`, through `answerFor` and `keepWelcomeVisit` (P12) |
| `POST /internal/addresses` | Site | One unknown address, to count it: `{ address }`, without what stands after `?` | P25 | `proxy.ts`, through `answerFor` |
| `POST /internal/moved` | Site | Old and new address of a dish, package, category, tag or term | P25 | P25's subscriber in Medusa |
| `GET /internal/search-pages` | Site | Page and article records for the search | P15 | P15 in Medusa |
| `GET /internal/menu-book` | Site | Title, address, category ids and hand-picked dish ids of the one block "Menu book" on the menu page; no categories means all of them. Or why there is none: no published page, no block, several blocks. `MenuBookAnswer` of `shapes/menu-book.ts` | P27 | P27 in Medusa |
| `GET /internal/menu-designs/:design` | Site | A menu design without the frame, for a picture or PDF | P24 | Render service |
| `POST /internal/staff/exchange` | Medusa | A code of the hand-over for the handle of the session. `ContentCodeInput`, answers `ContentHandle`, both in `shapes/content-staff.ts` | P03 | P06 |
| `POST /internal/staff/check` | Medusa | Is this person still on, with which role. `ContentHandle`, answers `ContentPerson` | P03 | P06, at every request of Payload |
| `GET` and `POST /internal/photos` | Medusa | Where a photo is used; starts `replace-photo` | P06 | P06 in Payload |
| `POST /internal/order-pass` | Medusa | A code of the owner's test order: does it still work, and until when | P28 | P13 |
| `POST /pdf`, `POST /image` | Render | From HTML or a path of the site itself, with paper size or pixels and scale. Waits for `data-ready`; `data-failed` gives an error with its text. HTML at most 10 MB, answer at most 40 MB, 20 seconds with the wait in the queue. `/pdf`: `{ html or path, paper: { widthMm, heightMm? } }`; `/image`: `{ html or path, size: { widthPx, heightPx? }, scale? }`, scale at most 4, at most 12,000 pixels per side after scaling. Without a height the file is as high as its content. Scripts run only in a path. Errors: `{ code, text }`, in `apps/render/src/schemas.ts` | P01 | P18, P19, P24 |

The worker loads no routes. Its state is the note that the job `worker-state` writes in Redis.
