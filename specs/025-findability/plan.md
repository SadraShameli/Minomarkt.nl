# Plan: P25 Being Found

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

"Read" below means: read in the source or documentation of Next.js 16.5.3, Payload 3.97.0 or Medusa 2.25.5, in the current code (`src/ThirdParty/Seo`, `src/Schema`, `src/Addresses`), or on the public pages of the live shop, on 26 December 2026. Nothing was run (C37).

## Contracts it follows

[machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md) ("Addresses for visitors"), [content.md](../001-nextjs-shop/contracts/content.md) (cache names, one door per system), [store-api.md](../001-nextjs-shop/contracts/store-api.md) ("Fresh data"), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) (`shop.address.changed`, Medusa's own events), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md) (`/internal/addresses`, `/internal/moved`, `answerFor`).

## What is used first

| Need | Ready function | What we add |
| --- | --- | --- |
| Title, description, canonical, robots, social media | Next.js `generateMetadata` | One function per type of page |
| Sitemap with dates and photos | `app/sitemap.ts` | Which pages |
| Robots file | `app/robots.ts` | The closed addresses |
| Structured data | A `script` as Next.js' own guide describes, with the types of `schema-dts` | What stands in it |
| Redirects the owner manages | `@payloadcms/plugin-redirects`, placed by P06 | Targets in Medusa, one step |
| Permanent redirect before the page starts | Next.js Proxy with status 308 | The lookup |
| Feed | The package `feed` 6.0.0 (1,417 stars, 10.3 million downloads a month, MIT, since 2013), in a route handler | The articles |
| Text file, change-password | Route handlers of Next.js | The content |
| Pages of a renamed page | Payload's hooks | Making and freeing redirects |
| Renamed dishes and categories | Medusa's events `product.updated`, `product-category.updated`, `product-tag.updated` (read: `utils/core-flows/events.d.ts`) | Remembering the old address |

next-seo and next-sitemap were refused in research.md: Next.js does it. Next.js makes no news feed; its docs point to a route handler. No screen of its own, so no shadcn.

## Files

```text
apps/web/src/
├── features/addresses/      index.ts, resolve.ts, address-book.ts, fixed-addresses.ts, old-photo.ts, unknown.ts
├── features/findability/    index.ts, titles.ts, descriptions.ts, metadata.ts, structured-data.tsx, structured-data/
├── content/plugins/moved-addresses.ts
├── app/internal/addresses/, app/internal/moved/
└── app/                     sitemap.ts, robots.ts, llms.txt/, feed/, .well-known/change-password/, wp-content/uploads/
apps/medusa/src/subscribers/addresses/moved.ts, jobs/moved-addresses.ts
tests/e2e/findability/
```

`proxy.ts` belongs to the lead. This part gives it one function, `answerFor(request)`, and the lead calls it.

## Decisions

### The 22 redirects of today

Read on the live shop on 26 December 2026 (L002), all switched on and permanent. The move (P30) puts them in the collection `redirects`; where the target is a dish, category, term or page, as that thing and not as a typed address. No target is itself an old address, so each is one step.

| Old address | Goes to |
| --- | --- |
| `/about/` | `/over-ons/` |
| `/afhalen/` | `/producten/` |
| `/products/` | `/producten/` |
| `/supermarkt/` | `/winkel/` |
| `/vlees/` | `/winkel/` |
| `/ingredient/gehakt/` | `/ingredient/rundergehakt/` |
| `/ingredient/parmesan/` | `/ingredient/parmezaan/` |
| `/pakketten/bbq-sharing-box/` | `/pakketten/` |
| `/product-category/barbecue-pizzas/` | `/product-category/barbecue-pizza-s/` |
| `/product-category/speciale-pizzas/` | `/product-category/speciale-pizza-s/` |
| `/product/chicken-pesto-pizza/` | `/product/mino-chicken-pesto-special/` |
| `/product/feta-mushroom-delight-pizza/` | `/product/pizza-mushroom-delight/` |
| `/product/meat-lovers/` | `/product/pizza-meat-lover/` |
| `/product/mino-king-kebab-speciaal/` | `/product/mino-king-kebab-special/` |
| `/product/pizza-barbecue-garlic-kebab/` | `/product-category/barbecue-pizza-s/` |
| `/product/pizza-cheese-lovers/` | `/product/mino-cheese-lover-special/` |
| `/product/pizza-kalf-kebab/` | `/product-category/vlees-pizza-s/` |
| `/product/pizza-mino-bbq/` | `/product-category/barbecue-pizza-s/` |
| `/product/pizza-pepperoni-2/` | `/product/pizza-dubbele-pepperoni/` |
| `/product/pizza-the-frickky-chickky/` | `/product/mino-chicken-pesto-special/` |
| `/product/pizza-tonnano/` | `/product/mino-tuna-special/` |
| `/product/pizza-tuna/` | `/product/mino-tuna-special/` |

### Old names of dishes

WordPress also remembers the old name of a dish and sends visitors on by itself, or guesses a name that begins the same. These are not among the 22. Google knows 26 of them, read on the live shop on 26 December 2026. The move (P30) takes them over as redirects to the dish, together with every other `_wp_old_slug` in the database:

| Old address | Goes to |
| --- | --- |
| `/product/aa-drink-330ml/` | `/product/aa-drink-330-ml/` |
| `/product/baklava-100-gram/` | `/product/baklava-100-g/` |
| `/product/calzone-barbecue-mino-special/` | `/product/calzone-mix-special/` |
| `/product/calzone-gyros-speciaal/` | `/product/calzone-full-of-chicken/` |
| `/product/calzone-king-kebab/` | `/product/calzone-king-doner-kebab/` |
| `/product/carbonara-america/` | `/product/pizza-carbonara-america/` |
| `/product/chocomel-250ml/` | `/product/chocomel-250-ml/` |
| `/product/coca-cola-330ml/` | `/product/coca-cola-330-ml/` |
| `/product/coca-cola-zero-sugar-330ml/` | `/product/coca-cola-zero-sugar-330-ml/` |
| `/product/fanta-cassis-330ml/` | `/product/fanta-cassis-330-ml/` |
| `/product/fanta-exotic-330ml/` | `/product/fanta-exotic-330-ml/` |
| `/product/fanta-orange-330ml/` | `/product/fanta-orange-330-ml/` |
| `/product/fanta-strawberry-kiwi-330ml/` | `/product/fanta-strawberry-kiwi-330-ml/` |
| `/product/kalfspareribs-500g/` | `/product/kalfsspareribs-schotel-500-g/` |
| `/product/kapsalon-shoarma-klein/` | `/product/kapsalon-lamsshoarma/` |
| `/product/mino-chicken-pesto/` | `/product/mino-chicken-pesto-special/` |
| `/product/pizza-barbecue-di-mama/` | `/product/pizza-pepperoni-di-mama/` |
| `/product/pizza-creamy-gyros/` | `/product/pizza-rodos-gyros/` |
| `/product/pizza-double-peperoni-and-cheese/` | `/product/pizza-dubbele-pepperoni/` |
| `/product/pizza-double-salami-and-cheese/` | `/product/pizza-dubbele-salami/` |
| `/product/pizza-peperoni/` | `/product/pizza-dubbele-pepperoni/` |
| `/product/pizza-salami/` | `/product/pizza-dubbele-salami/` |
| `/product/red-bull-energy-drink-spring-edition-250ml/` | `/product/red-bull-spring-edition-250-ml/` |
| `/product/shoarma-schotel/` | `/product/lamsshoarma-schotel/` |
| `/product/shoarma/` | `/product/lamsshoarma/` |
| `/product/turkse-pizza-shoarma/` | `/product/turkse-pizza-lamsshoarma/` |

### New redirects at the switch

These 12 answer 404 in the old shop. FR-058 asks a redirect for them, so they are new at the switch: the move (P30) makes them, as redirects to the dish, category or ingredient itself. A dish goes to its successor when the menu has a plain one, else to its category. Which dish was which was read in the catalogue of 22 October 2026. The classic pizzas were divided over kinds later, so those go to their kind, as `/product/pizza-kalf-kebab/` does today.

| Old address | Goes to |
| --- | --- |
| `/ingredient/jalapeno-peper/` | `/ingredient/jalapeno-pepers/` |
| `/product/mino-barbecue-speciaal/` | `/product-category/speciale-pizza-s/` |
| `/product/mino-cheese-lovers-special/` | `/product/mino-cheese-lover-special/` |
| `/product/mino-feta-delight-special/` | `/product-category/speciale-pizza-s/` |
| `/product/mino-gyros-special/` | `/product/mino-creamy-gyros-special/` |
| `/product/mino-meatlovers-speciaal/` | `/product-category/speciale-pizza-s/` |
| `/product/mino-steek-speciaal/` | `/product/mino-steak-special/` |
| `/product/mino-vegetarian-special/` | `/product-category/speciale-pizza-s/` |
| `/product/pizza-di-papa/` | `/product-category/barbecue-pizza-s/` |
| `/product/pizza-full-of-tuna/` | `/product-category/tonijn-pizza-s/` |
| `/product/pizza-kalfsdoner-kebab/` | `/product-category/vlees-pizza-s/` |
| `/product/wrap-roast-beef/` | `/product-category/wraps-en-broodjes/` |

### Old addresses without a page

**The 30 old addresses under `/afhalen/`.** `/afhalen/` itself goes to `/producten/`, as one of the 22. The other 29 were pages about a neighbourhood or village (akersloot, alkmaar-centrum, alkmaar-west, alkmaar-zuid, bergen, broek-op-langedijk, castricum, daalmeer-koedijk, de-mare, de-rijp, egmond-aan-den-hoef, egmond-aan-zee, egmond-binnen, heerhugowaard, heiloo, huiswaard, limmen, noord-scharwoude, oterleek, oudorp, overdie, schermerhorn, schoorl, sint-pancras, stompetoren, uitgeest, ursem, vroonermeer, zuid-scharwoude). The owner had them taken away on 22 December 2026, on purpose. They have no page that replaces them, so they answer 404, as in the old shop: Google reads a redirect to a page about something else as a page that is not there.

### Double slashes

Next.js answers an address with `//` itself, with 308 to the address without them, before the proxy runs (read in 16.5.3: `server/lib/router-utils/resolve-routes.js`; its documentation does not name it, and there is no setting for it). An old address with double slashes would take two steps then. On the server it does not come that far: Traefik takes double slashes out before it passes a request on (`sanitizePath`, on by default since v3.3.6). So nobody may switch that off. The local shop has no Traefik, so there it is two steps.

### Why the lookup is in the proxy

Next.js cannot change the status any more once it has started sending. A redirect that a page decides late becomes a page with "200" that moves in the browser, and a late `notFound()` gives 200 as well (read: Next.js docs, `guides/streaming.md`). Google would see "page found". The documentation names the proxy as the place to decide earlier.

`answerFor` gives one of four answers:

| Answer | Then |
| --- | --- |
| Page | Next.js goes on |
| Moved to another address | 308 to the full new address, with slash and with the old question mark part |
| Moved for a while: one of the steps is a temporary redirect | 307 to the full new address |
| Gone for good: a redirect with the target "Nergens, dit is voorgoed weg" | The error page of P23 with status 410, and no note in "Onbekende adressen" |
| Never there, or its target is not live | The error page of P23 with status 404 |
| Not ours: files, `/admin`, `/api`, `/internal`, machine addresses, the old addresses of the account and `/wp-admin/admin-post.php`, which `next.config.ts` sends on, and the old addresses that another part answers itself (`/bestelling-ontvangen/...`, links with `mino_`) | Untouched |

Everything that changes an address is worked out before the answer is sent: capitals, double slashes, the missing slash, the redirect, a second redirect. So there is always one step.

### The address book

The proxy keeps a list of all addresses in memory: pages, articles, dishes, packages, categories, tags, terms, and redirects. The proxy cannot use the cache of the pages itself, so it asks the site's own `GET /internal/addresses` with `x-site-key`, which reads both doors through the cache, so it follows the same refresh as the pages. The list is taken again every 10 seconds when someone asks. An address that is not in the list makes it look again at once, but at most once a second. So a new page never gives a 404 for longer than a second, and invented addresses cost nothing. If the list cannot be made, the old one stays. At a start without a list, every address goes through to Next.js, and nobody gets a wrong 404.

The size is small: about 115 dishes, 98 ingredients, 14 allergens and some dozens of pages, so no database question or filter technique is needed.

### Redirects point to a thing, not to an address

A redirect made by itself holds "page 12" or "category X at Medusa". Its address is read at the moment of answering. So two renames in a row need no repair and give one step. Only a redirect that the owner makes can hold a typed address.

| Moment | What happens |
| --- | --- |
| A live page or article gets another address | A redirect from the old one to that page |
| It becomes a draft or is deleted | Its redirects stay, and answer 404 as long as it is not live |
| Something goes live on an address with a redirect | That redirect is switched off, not deleted |
| A dish, package, category or tag gets another address | A subscriber in Medusa compares the address with the last one it reported, kept in `metadata.reported_address`, and tells the site through `POST /internal/moved`. A tag has no address of its own at Medusa; it is made from its name, as in WordPress |
| A term gets another address | `save-term` of P10 sends `shop.address.changed` with kind, id, old and new address. The same subscriber passes it on in the same way |
| The site gives no answer, or an event got lost | The reported address is not changed. The job `moved-addresses`, every hour, compares every dish, package, category, tag and term with its reported address and sends what differs again |

Order when more than one fits: a page that is live, a redirect of a person, a redirect made by itself or by the move, the fixed table below.

### Fixed table of old WordPress addresses

| Old address | Now |
| --- | --- |
| `/category/...`, `/tag/...`, and addresses with only a year, month or day | `/kennisbank/`, as today |
| `/kennisbank-onderwerp/<topic>/` | `/kennisbank/?_kb_category=<topic>`, as today |
| `/product-category/<parent>/<category>/` | `/product-category/<category>/` |
| `.../page/<number>/` | The list with `?_paged=<number>`; elsewhere the page itself |
| The address of WooCommerce's standard category, which holds dishes without a category and is never shown | `/producten/`, as today |
| `/comments/feed/`, `/pakketten/feed/`, `/product-category/<category>/feed/`, `.../feed/` | `/feed/` |
| `/page-sitemap.xml`, `/product-sitemap.xml`, `/product_cat-sitemap.xml`, `/product_tag-sitemap.xml`, `/mino_bundle-sitemap.xml`, `/mino_knowledge_base-sitemap.xml` | `/sitemap.xml` |
| `/?p=<number>`, `/?page_id=<number>`, `/?post_type=...&p=<number>` | The record with that old number |
| `/wp-content/uploads/<year>/<month>/<file>` | The photo, see below |

`?add-to-cart=<number>` is ignored and shows the page, because a link may never change a cart by itself. Addresses of WordPress itself (`/wp-admin/` except the link to order again, `/wp-login.php`, `/xmlrpc.php`, `/wp-json/` outside the machine addresses, `/author/`) give 404.

### Old photos

Google Images, old mails and other websites point to `/wp-content/uploads/`. The file name is looked up in the hidden field `oldAddress` of P06, after taking off `-300x200` and the folder `mino-avif/<number>/`. Found: 308 to the photo. Several hundred names are too many for the list in memory, so a route does this, which reads through the cache.

### Unknown addresses

Written by the proxy after the answer has gone out, so the visitor waits for nothing. Stored: the path without what stands after `?`, at most 300 signs; times; first and last seen. Not stored: addresses of WordPress itself and well-known attack names, anything with an `@`, and more than 60 new ones per minute or 2,000 in all; then the ones seen once and longest ago go first. After 90 days they go (P06, clean-up).

### Titles and descriptions

Taken over from `Metadata.php` and the live pages:

| Page | Title | Description |
| --- | --- | --- |
| With own search texts | Exactly those | Exactly those |
| Dish | "<name> bestellen in <city>" | "<name>. <short text>. Bestel online bij <shop> in <place>, <city> en haal je eten op.", at most 160 signs, cut between words |
| Category, "Pittig" | Name | First 30 words of its text; without text, today's sentence |
| Term | Name | Today's sentence for allergen, ingredient or diet |
| Packages page | Its title setting, or "Pakketten en maaltijddeals" | Its setting, or today's sentence |
| Package | Name | First 30 words of its text; without text, its dishes with amounts |
| Article, page | Name | Summary, or the first 30 words of the text |
| Search | "Zoekresultaten voor “<words>”" | None |
| Not found | "Pagina niet gevonden" | None |

"| <shop>" is added when the whole stays within 60 signs. A second page of a list gets "| Pagina 2" and its own canonical address. Filters and `utm_` parts are never in the canonical address. The front page uses its own title for social media too.

### Social media and icons

Title, description, address, language and photo for Open Graph, and the large card for X. Photo: the page's own, then the standard one of the global `site`. The logo and the photo of the business in the structured data are `company.logo` and `restaurant.photo` of the settings. Its address is that of `next/image` at a width of 1200, which gives JPEG to a program that does not ask for WebP or AVIF, with the real width and height next to it. The live pages that were read (menu and an article) have title, description, address and card, but no photo, so the photo is more than today, as FR-059 allows. Icons come from the global `site`.

### Structured data

One `@graph` per page, made on the server, with the types checked by `schema-dts`. `<` is written as `\u003c`, as Next.js' guide asks.

| Page | Nodes |
| --- | --- |
| Every page | Organization (with Chamber of Commerce number, contact, profiles, both parts of the business), WebSite |
| Home | Restaurant |
| Menu, and a page with the menu book | Restaurant with Menu, sections and every dish with price, availability, diet and photo |
| Dish | Product with offer, reviews and score, Restaurant, breadcrumb |
| Package | Product with offer and the price of the dishes apart, Restaurant, breadcrumb |
| Packages page, category, tag, order page | CollectionPage with ItemList of what is shown, Restaurant, breadcrumb |
| Shop | GroceryStore with the shop's own hours, breadcrumb |
| Catering | Service, Restaurant, breadcrumb |
| Article | Article, breadcrumb |
| Page with questions, not a legal page | FAQPage with the questions on the page |
| Contact | ContactPage with title, text, dates and photo, Restaurant, breadcrumb |
| About | AboutPage with title, text, dates and photo, Restaurant, breadcrumb |
| Legal pages | Restaurant, breadcrumb. Their folds are blocks `accordion` too, but no questions, so never FAQPage |
| Cart, checkout, account, search, order page, 404, page with a password | None of our own |

Rules of today that stay: the `@id` of each node, so Google keeps knowing them; the lowest price with the required choices; "sold out", "in stock" and "preorder" from the same state as the page; pickup only; no person as author. No returns for fresh food, as today. Today that also stands at sealed drinks, which is not true (FR-022): when `coolingOff` of `packages/shared` says "sealed" for a dish, its offer says 14 days, handed back in the shop. Changed on purpose: closed days and days with other hours are added to the opening hours, because Medusa has them.

The breadcrumb in the data and the one on the page come from one function, which P11 and P23 use as well. As today: a dish has Home, the order page and its first category in front; a category also the ones above it; the welcome page has the title of its opening; the home page has none. On the page the current page itself is left out as soon as there are two links in front of it, in the data it always stands.

### Sitemap and robots

**Topics of the knowledge base** have no page of their own: `/kennisbank/?_kb_category=<topic>` is the list with a choice. Without search texts of its own its head stays that of the list, as today. With a search title or description it has its own head and canonical address, and it is in the sitemap when an article stands in it. "Niet in Google" makes it `noindex`.

One sitemap: far below the 50,000 addresses for which a second is needed. `lastModified` is the date of the content, never of today. `robots.txt` closes `/cart/`, `/afrekenen/`, `/account/`, `/admin`, `/api/` except the photo files, `/voorbeeld/`, `/*?s=` and `/*?add-to-cart=`, and names the sitemap. Allergen, ingredient and diet pages are not closed there: a search engine must be able to read that they are `noindex`. Outside the mode `live` everything is closed and every answer says `noindex` (P01).

### The list for SC-008

`tests/e2e/findability/addresses.json` has per old address what must happen: the page itself, the one new address, or gone with the reason. `join-addresses.ts` makes it from the public sitemap, the redirects of today and the new ones at the switch above, the public links in mails, on printed codes and on the television, and the export of Search Console that the lead hands over. It asks the old shop what each address answers, one step at a time, removes doubles, and stops at an entry with `key=`, `token`, `@`, a long number or a private page, because the repository is public. After `?` only `utm_` parts stay.

Photos and filter addresses are not in it: they are no pages. `unknown.spec.ts` and `old-filter-addresses.spec.ts` test them with invented data. The unit test `old-addresses.test.ts` runs the shop's own rules over the whole list. `old-addresses.spec.ts` opens it in a shop that has the moved data, so at the rehearsals of P30: it needs `MOVED_SHOP_ADDRESS`.

## Limits and faults

| What | Handling |
| --- | --- |
| The proxy fails in our code | The request goes on to Next.js; the error goes to Sentry |
| Two redirects point to each other | Refused when saving; `resolve` also stops after 5 steps and answers 404 |
| A renamed thing while the site is being released | Both versions read the same database; the older one follows within 10 seconds |
| Very long menu in structured data | About 115 dishes; built once and cached with the page |

## Own code, and why

| Own code | Searched | Why not ready |
| --- | --- | --- |
| Lookup in the proxy | Next.js guide "Managing redirects at scale"; Payload's website template, which redirects inside the page | The guide expects a fixed file; the template decides too late |
| Redirect after a rename | "payload redirect rename", "medusa handle redirect" (research.md): nothing established | |
| List of unknown addresses | "payload 404 log" (research.md): nothing | |
| Structured data | next-seo (refused), SmartCrawl stops with WordPress | The nodes describe this shop |

## Constraints this part must show

| Constraint | Where |
| --- | --- |
| C1 | Tables of old addresses, titles and nodes: each has its line of today |
| C2 to C4 | "What is used first", "Own code" |
| C6, C7, C37 | Tests stand in the tasks and are not run |
| C13 | Old numbers, photos and redirects keep working |
| C27 | Food first: the restaurant is the first node, the shop the second. No personal data in the list |

## Where the contracts settle it

| Subject | Contract |
| --- | --- |
| `GET /internal/addresses`, `POST /internal/moved` | between-parts.md, "Internal addresses" |
| `metadata.reported_address` | data-model.md, "What Medusa keeps" |
| `answerFor(request)`, called by the lead in `proxy.ts` (L010) | between-parts.md, "From other parts" |
| `/diet/<name>/`, old photos, the topic address as a redirect, the fixed table | machine-addresses.md, "Addresses for visitors" |
| `shop.address.changed` | events-and-messages.md, "Events" |
| `feed` | research.md, section 5; the lead installs it (L008) |
| The 22 redirects of today | Above, "The 22 redirects of today" (L002 is done) |
| The list of Search Console | The lead's task L003 |
| The job `moved-addresses` | events-and-messages.md, "Jobs" |
