# Google presence (state on 29 okt 2026)

Everything Google shows about the business outside the site's own pages, what was changed on
29 okt 2026, and what is still open. Access and accounts are in `docs/google-access.md`.

The [December direct sales plan](direct-sales-plan.md) records the current ordering,
measurement, Business Profile and local listings priorities.

## Update on 4 November 2026

Business Profile API access is available. The shared OAuth integration is deployed and configured,
the owner completed consent, and menu sync is enabled. Google accepted 17 sections with 115 items;
an independent API read-back matched the website names, descriptions, prices and diet labels.
The existing cron worker completed a successful update at 14:05 Europe/Amsterdam.
The live API now reports the profile name as "Mino Grill & Toast". The history below records what
was observed on 29 October; it does not imply that the old name or pending API request is current.
See `docs/google-menu-sync.md` for the implementation, setup and verification scope.

## Google Business Profile

On 11 December 2026 the live profile had Catering as primary category (Supermarkt had moved to a
secondary one at an unrecorded date). The owner approved Afhaalrestaurant as primary the same day
and it was set through the Business Information API, with Catering moved to the secondary list. The
store code was empty and is now `minomarkt-alkmaar`. See [the direct sales plan](direct-sales-plan.md).

Profile: "Mino Markt & Grill Alkmaar", Europaplein 48, verified. Review and interaction
figures are kept outside the repository. It is managed as minomarkt@gmail.com (`authuser=5` in the owner's
Chrome).

| Field         | Before                                                                     | Now                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name          | Mino Markt & Grill Alkmaar                                                 | Unchanged: Google rejected "Mino Grill & Toast" (see below)                                                                                                            |
| Categories    | Supermarkt (primary), Catering                                             | Supermarkt (primary), Catering, Döner kebab-restaurant, Pizzeria, Afhaalrestaurant, Shoarma restaurant, Turks restaurant, Halal-restaurant, Slagerij, Snackbar         |
| Description   | "Mino Markt & Grill"                                                       | 605 characters on the shop, the grill (Mino Grill & Toast), the menu, pickup, Thuisbezorgd, the halal butcher, the DHL and Mondial Relay parcel point and free parking |
| Chat          | SMS to the landline 072 582 2100 (cannot receive SMS)                      | WhatsApp `https://wa.me/31684099940`                                                                                                                                   |
| Instagram     | instagram.com/minomarkt (97 followers, 3 posts)                            | instagram.com/mino_grill_pizza (532 followers, the account the site links)                                                                                             |
| Pickup hours  | 09:00 to 19:00 (the shop hours)                                            | 12:00 to 21:00 every day, the site's "Eten afhalen" hours                                                                                                              |
| Order links   | none                                                                       | minomarkt.nl `/menu/` for pickup (preferred, tagged `utm_campaign=gbp_bestellen`); Thuisbezorgd for delivery (preferred)                                               |
| Website link  | `https://minomarkt.nl/`, untagged, so GA4 counted profile visits as Direct | `https://minomarkt.nl/?utm_source=google&utm_medium=organic&utm_campaign=gbp_website` (set through the API on 17 dec 2026, pending Google review at the time)          |
| Holiday hours | none, Google kept asking                                                   | 24, 25, 26 and 31 dec 2026 and 1 jan 2027 open 09:00 to 21:00 (normal hours, confirmed by the owner)                                                                   |
| Parking       | free and paid lot, free and paid garage all "yes"                          | paid lot and paid garage set to "no". De Mare's own site: "Parkeren is altijd gratis", 1150 places, covered and on lots. Street parking left as it was                 |

Photos: the profile already has 25 owner photos from the photoshoot (storefront, shop, butcher,
grill, team, a kapsalon tray), each with thousands of views. Nothing was added. The 1254 by 1254
product images in the media library look generated, and several other library images are stock or
come from other websites (HelloFresh, a Belgian butcher), so none of those go on the profile.
Three storefront photos (DSC01121, DSC01123, DSC01242) show "MINO GRILL & TOAST" on the window
banners, which supports the name.

Menu: on 29 okt 2026 the menu editor accepted the first section and item twice (in two separate
sign-ins). Each time, the "Menu-item toevoegen", "Menugedeelte toevoegen" and item edit dialogs
then stopped drawing their form. Their RPC (`pAOPAb`) answers `[[2]]` instead of a form, while the
rest of the profile editor keeps working. The single item was removed both times so the profile
does not show a one-item menu. Meanwhile `/menu/` carries Menu structured data with all 17
sections and 115 items, and the Restaurant schema points to it with `hasMenu`, so Google can read
the full menu from the site. The menu data comes straight from WooCommerce (name, price, short
description, vegetarian from the diet taxonomy, Halal on all food). Prices go in without a decimal
comma ("16" or "8.50").

The primary category stays Supermarkt on purpose. Shop searches bring the most impressions to the
site (3.300 in 90 days against 1.278 for döner and shoarma and 951 for pizza), and Google had just
flagged a name change as an identity change. The food categories make the profile eligible for
food searches without that risk.

### The name

On 29 okt 2026 Google rejected the rename to "Mino Grill & Toast" as "Bedrijfsidentiteit gewijzigd"
(business identity changed). The appeal tool allows one appeal, and it asks for a business
registration document. The KvK register lists only "Mino Markt Alkmaar" (KvK 74978411,
eenmanszaak, activity "Detailhandel in Oosterse levensmiddelen"). An extract without the new name
would prove the opposite, so the appeal has not been filed yet.

To unblock it, the owner adds "Mino Grill & Toast" as a trade name at the KvK (and ideally the
takeaway activity). A business must register every trade name it uses publicly anyway. Then file
the appeal with the new extract.

### Reviews

The review request email already links to the profile's review form
(`https://g.page/r/CUrzk2jFtLwYEBM/review`, the same place ID as the link Google hands out now).
The owner answers reviews; nobody else posts replies in the business's name. One reply
was posted on 29 okt 2026 before that was agreed. Two recent 1-star reviews are waiting for the owner.

## Merchant Center (5891586415) and Google for WooCommerce

| Item                    | State                                                                                                                                                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business name           | "Mino Grill & Toast" (was the placeholder "Account 29Oct26")                                                                                                                                                                             |
| Customer service        | `https://minomarkt.nl/contact/`, minomarkt@gmail.com, +31 72 582 2100                                                                                                                                                                    |
| Website                 | minomarkt.nl verified and claimed                                                                                                                                                                                                        |
| Google Customer Reviews | Add-on added, agreement signed on 29 okt 2026. The plugin shows the survey opt-in on the order confirmation, only after marketing consent. The badge is off; `src/ThirdParty/Google/ReviewsConsent.php` keeps it off on every other page |
| Products                | 115 synced, all disapproved for missing shipping. The shop is pickup only and delivery runs through Thuisbezorgd, so there is no honest shipping rate. The shipping issue affects the standard online feed                               |
| Google Ads (9769009049) | Invitation accepted. Billing is not set up, so no ads can run. Adding billing is a budget decision for the owner                                                                                                                         |

The Customer Reviews agreement requires an accessible privacy policy and Google's own opt-in before
any survey email; both are in place.

The Netherlands free local listings add-on ("Gratis lokale vermeldingen") is enabled. On
15 December 2026, Merchant Center accepted both local inventory records for `minomarkt-alkmaar`
via the Merchant API. This one-time upload covered products 1417 and 1448. Local listing
approval and impressions remain unverified. See the [pilot details](direct-sales-plan.md#merchant-center-pilot).

## Search Console

Sitemap resubmitted on 29 okt 2026. Recrawl requested for `/`, `/winkel/`,
`/product-category/kapsalon/` and `/product-category/kip-pizza-s/`. A day later Google already
showed the new homepage title.

Index state of the 192 sitemap URLs (URL Inspection API, 29 okt 2026):

| State                                                                                 | URLs |
| ------------------------------------------------------------------------------------- | ---: |
| Indexed                                                                               |  151 |
| Unknown to Google (`/catering/`, `/welkom/`, four categories, several products)       |   20 |
| Discovered, not crawled (products)                                                    |   12 |
| Crawled, not indexed (calzone, drinken, kapsalon and salades categories, one product) |    5 |
| 404 or redirect at the last crawl in July to September, 200 now                       |    4 |

Index state of the 193 sitemap URLs on 17 dec 2026. All 193 return 200 with a self-referencing
canonical and no noindex. Google last read the sitemap index on 16 Dec and `page-sitemap1.xml` on
17 Dec, with no errors.

| State                                                                                | URLs |
| ------------------------------------------------------------------------------------ | ---: |
| Indexed                                                                              |  179 |
| Unknown to Google (`/catering/`, five products)                                      |    6 |
| Crawled, not indexed (two products, the `salades` category)                          |    3 |
| Discovered, not crawled (two products)                                               |    2 |
| 404 at the last crawl on 10 July, 200 now (`pizza-farmer-chicken`, `pizza-sunshine`) |    2 |
| Redirect at the last crawl on 12 Sep, 200 now (`pizza-meat-lover`)                   |    1 |

`/catering/` is linked from every page and listed in the page sitemap. The Search Console live test
on 17 dec 2026 found it fetchable and indexable, yet Google still had no record of it. Two indexing
requests for it that day failed with "Probeer het later opnieuw", after six successful requests
earlier the same day.

Structured data reports: no errors. Merchant listings warned on missing `shippingDetails` and
`hasMerchantReturnPolicy` (fixed in PR #34). Product snippets warn on missing `aggregateRating`
and `review`, which only goes away once products get reviews.

### Category pages (17 dec 2026)

From 17 Sep to 15 Dec 2026, local döner and pizza searches landed on the home page, not on a
category page: "doner de mare" at 4.2, "doner alkmaar" at 8.3, "turkse pizza alkmaar" at 8.8 and
"pizza alkmaar" at 35.6. Category pages ranked only for their own names, such as "kapsalon
bestellen" at 9.0.

URL Inspection on 17 dec 2026 found three category pages missing from the index. All three return
200 with a self-referencing canonical and no noindex:

| Page                                  | State                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------- |
| `/product-category/schotels/`         | Discovered, currently not indexed (the API reported it as unknown to Google) |
| `/product-category/barbecue-pizza-s/` | Not indexed; last crawled on 5 July 2026, when it returned 404               |
| `/product-category/calzone/`          | Crawled, currently not indexed                                               |

On 17 dec 2026 indexing was requested in the Search Console UI for these three pages. It was also
requested for `wraps-en-broodjes`, `kapsalon` and `turkse-pizza-s`, whose titles changed (below).
By 18:00 UTC that day Google had crawled and indexed `schotels` and `calzone` and recrawled
`kapsalon` and `turkse-pizza-s` (URL Inspection API, `lastCrawlTime`). The requests for
`barbecue-pizza-s` and `wraps-en-broodjes` were confirmed in the queue but not yet crawled.

The SmartCrawl titles of the categories that sell döner now include the word. They are stored per
term in the `wds_taxonomy_meta` option on production. To revert one, set its old title back.

| Category                  | Old title                                         | New title                                                |
| ------------------------- | ------------------------------------------------- | -------------------------------------------------------- |
| `wraps-en-broodjes` (197) | Wraps en broodjes in Alkmaar: Mino Grill & Toast  | Broodje döner en wraps in Alkmaar: Mino Grill & Toast    |
| `schotels` (201)          | Schotels bestellen in Alkmaar: Mino Grill & Toast | Döner- en shoarmaschotels in Alkmaar: Mino Grill & Toast |
| `kapsalon` (200)          | Kapsalon bestellen in Alkmaar: Mino Grill & Toast | Kapsalon döner bestellen in Alkmaar: Mino Grill & Toast  |
| `turkse-pizza-s` (198)    | Turkse pizza's in Alkmaar: Mino Grill & Toast     | Turkse pizza met döner in Alkmaar: Mino Grill & Toast    |

The term descriptions and meta descriptions were not changed.

## Changes on the site (29 okt 2026)

| Change                                                                                                                                                    | Where                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Offers say `doesNotShip` for NL and `MerchantReturnNotPermitted`                                                                                          | `src/Schema/OfferPolicy.php`, used by `ProductSchema` and `BundleOffer`               |
| Product titles "<name> bestellen in Alkmaar", brand added when it fits in 60 characters                                                                   | `Metadata::generatedTitle()`                                                          |
| Product meta descriptions: name, short description fitted to 160 characters, pickup call to action                                                        | `Metadata::productDescription()`; a custom SmartCrawl title or description still wins |
| Intro texts of all 17 menu categories rewritten (40 to 70 words, the real products, links to related categories, including the four Google had not found) | term descriptions on production; the old texts are not kept in the repository         |
| Search form with suggestions on the 404 page, so visitors on a dead link can find a dish                                                                  | `views/404.twig` (PR #37)                                                             |

## Open

- KvK trade name, then the single name appeal (owner).
- Google Ads billing and a budget, if the owner wants ads.
- Search Console: no more manual recrawls are needed; check the index table again in two weeks.

## Measure

- Search Console, Prestaties: clicks and CTR for product pages (titles changed) and for the queries
  "kapsalon alkmaar", "döner alkmaar", "turkse pizza alkmaar" and "pizza alkmaar".
- Search Console, four to six weeks after 17 dec 2026: the index state of `schotels`,
  `barbecue-pizza-s` and `calzone`, and the impressions of the four retitled category pages for
  "doner alkmaar" and "doner de mare".
- Business Profile, Prestaties: orders and website clicks, plus GA4 sessions with
  `utm_campaign=gbp_bestellen` (order link) and `utm_campaign=gbp_website` (website link).
- Merchant Center, Reviews: survey opt-ins after the first orders.
- Chat, analytics report: sent right after the 09:00 morning report by the same `wp mino schedule
run` cron, one message per period, from `AnalyticsDigest`. Sources: website orders by pickup day
  (`OrderAnalytics`), GA4 visitors, sessions and sessions per channel (`VisitorAnalytics`; campaign
  `gbp_*` counts as Business Profile, then Thuisbezorgd, google/organic, direct, other), Search
  Console clicks, impressions and the top three queries (`SearchAnalytics`), and Business Profile
  views, route requests, call clicks and website clicks (`ProfileAnalytics`).
    - Every day: each source's latest complete day (orders and GA4: yesterday; Search Console about
      two days back, in Pacific time; Business Profile about three days back) against the day
      before, the same weekday a week earlier and the same weekday a year earlier (364 days).
    - Thursday: the last Monday to Sunday week against the week before and the same week a year
      earlier.
    - The 4th: the previous calendar month against the month before and the same month a year
      earlier. Not the 1st, because Google's data lags about three days.
    - A source that is not configured, not connected, still incomplete for the period or failing
      shows one "Niet beschikbaar" line; the rest of the report still goes out. Results are cached
      for the day per source and period; failures are not cached.
    - Owners open it on demand with the `/analyse` chat command or the Analyse button on the sales
      numbers screen, with Dag, Week and Maand buttons; preview with `wp mino screen analytics
[d|w|m]`. A period that was not sent that morning is fetched live on first open, then cached
      for the day. The messages go to every Reports chat, which on 17 dec 2026 were three private
      chats, all owners.
    - Setup: Algemeen, Google, Rapportcijfers takes the GA4 property ID (481956241) and the Search
      Console property (`sc-domain:minomarkt.nl`). The Google Cloud project of the OAuth client needs
      the Google Analytics Data API and the Search Console API enabled, the connecting Google account
      needs read access to both properties, and Google must be reconnected so the connection carries
      the `analytics.readonly` and `webmasters.readonly` scopes.
    - Menu clicks (`BUSINESS_FOOD_MENU_CLICKS`) are left out: Google reported none for this location
      on any day from 1 July 2025 to 14 December 2026.
