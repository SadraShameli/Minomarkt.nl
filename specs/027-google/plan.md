# Plan P27: Google Services

**Spec**: [spec.md](spec.md) | **Overall plan**: [../001-nextjs-shop/plan.md](../001-nextjs-shop/plan.md) | **Date**: 2026-12-26

## Summary

One client for Google with one stored permission. One job turns the menu page into Google's menu format, checks what stands there, and replaces it. One subscriber sends a changed dish to Merchant Center, and P04's list of outside copies knows what was sent and when.

Read in the current code: `src/ThirdParty/Google/{OAuth,Http,BusinessProfile}`, `src/ThirdParty/ACF/Blocks/MenuBook/MenuBookCategoryFetcher.php`, `src/ThirdParty/Woo/ProductOptions/CatalogPrices.php`, `src/Cli/GoogleMenuSyncCommand.php`, `docs/google-menu-sync.md`. Merchant Center is filled today by the plugin Google for WooCommerce; its public source was read for ids and fields (`WCProductInputAdapter.php`, `MapiProductInputsService.php`).

## What is used first

| Need | Used | Checked and refused |
| --- | --- | --- |
| Signing in at Google, new tokens, sending | `google-auth-library` 11.4.1: `OAuth2Client` with PKCE, `request` | The whole `googleapis` package: much larger (research.md, section 2) |
| Menu on the profile | Google's address `accounts.locations/updateFoodMenus` through that client | `@googleapis/mybusinessbusinessinformation` (140,915 downloads) has the location but not the menus. Every call to Google's business profile goes through this one client, also the figures of P19, so `@googleapis/businessprofileperformance` is not used either |
| Dishes in Merchant Center | Merchant API v1, `productInputs` insert and delete, through that client | `@googleapis/merchantapi` (14,544 downloads in the past month) and `@google-shopping/products` (38,440, version 0.15): little used (C3), for two calls |
| Which dishes, when | Medusa's Product Feed guide as pattern, `shop.dish.changed`, `listen`, `outside-copy.ts`, `defineJob`, `raiseAlert` (P04) | A feed file that Google fetches: changes arrive after a day, today they arrive at once |
| Settings, encryption, versions | P03's store of settings, group `google` | |
| Screen | Medusa's own components in P28's settings page | |

## Own code, and why

| Own code | Reason |
| --- | --- |
| From dishes to Google's menu | Google's format; nothing ready for Medusa (research.md, section 2) |
| From a dish to Google's product | The guide gives a feed for other shops: without our ids, choices and deposit |
| Checks before replacing a menu | Google replaces the whole menu in one call, also one that someone made by hand |

## Files

All under `shop/apps/medusa/src/` unless another folder is named.

```text
lib/google/                     client.ts, connection.ts, permissions.ts, errors.ts
workflows/google/               start-google-connection.ts, finish-google-connection.ts, sync-google-menu.ts,
                                build-menu.ts, menu-price.ts, menu-labels.ts, send-product.ts, build-product.ts,
                                remove-product.ts, compare-products.ts
jobs/google-menu.ts
outside-copies/merchant.ts      what the job of P04 sends again
subscribers/merchant/           dish-changed.ts
api/admin/shop/google/          connect/route.ts, callback/route.ts, menu/route.ts
api/rules/google.ts             P03 made it empty for this part
admin/components/google/        connection.tsx, menu-preview.tsx
admin/i18n/google.ts
shop/apps/web/src/app/internal/menu-book/route.ts
shop/tests/e2e/google/
```

**The lead's work** (L008): `google-auth-library` in the Medusa app, exact, and nothing else.

## The connection

| Step | What |
| --- | --- |
| 1 | The owner presses "Verbind Google" (P28's page, our part `connection.tsx`). `POST /admin/shop/google/connect` starts `start-google-connection` and answers Google's address |
| 2 | Before that, a random state and a PKCE code are stored in Redis for 10 minutes: only hashes of the state and the session, with the person and the fingerprint of the client |
| 3 | Google sends the owner back to `GET /admin/shop/google/callback` on the staff address. State, session, person and fingerprint must fit; they are used once |
| 4 | `finish-google-connection` exchanges the code. The lasting token is saved encrypted as `google.refreshToken`, the permissions really given with the fingerprint in `google.permissions` |
| 5 | Back to the settings page, which shows each permission |

| Permission | For |
| --- | --- |
| `https://www.googleapis.com/auth/business.manage` | Menu here, profile figures (P19) |
| `https://www.googleapis.com/auth/analytics.readonly` | Visitors (P19) |
| `https://www.googleapis.com/auth/webmasters.readonly` | Search figures (P19) |
| `https://www.googleapis.com/auth/content` | Merchant Center. New: today the plugin has its own connection |

Each permission works by itself. One that is missing stops only its own work, and P28 shows the four apart with `connectionState`.

`googleClient(permission)` is the only way to Google for P19 and this part. P19 asks for a limit of 10 seconds per call. It refuses when the permission is missing, the client changed, or the shop is not live. The fingerprint is a hash of client id, secret and address of the shop, so a copied database never uses the connection. Access tokens stay in memory. A call stops after 30 seconds. Errors name the action and the status, never the answer's text or a token.

An ended connection raises `keys_unreadable` with "Verbind Google opnieuw" once, when it ends. The settings page and the report keep showing it.

## The menu on Google

The job `google-menu` runs every hour, starts `sync-google-menu` and, as today, sends the whole menu each time, because someone may have changed it at Google.

| Step | What | When it does not fit |
| --- | --- | --- |
| 1 | Settings on, both numbers filled in, live shop, lock `google-menu` | Skipped, and "Status" says why |
| 2 | Read the menu page's categories from the site, dishes and prices from Medusa, and build | Stops, alert with the dish or category |
| 3 | `GET mybusinessbusinessinformation.googleapis.com/v1/locations/<id>?readMask=name,metadata`: right location and `canHaveFoodMenus` | Stops, alert |
| 4 | `GET mybusiness.googleapis.com/v4/accounts/<id>/locations/<id>/foodMenus`: at most one menu, and its `sourceUrl` is our menu page, with or without the slash | Stops, alert "controleer met de hand" |
| 5 | `PATCH` the same address with `updateMask=menus` | Tried again the next hour |
| 6 | The answer has the right name and one menu. Fingerprint and time in `outside_copy`, service `business_profile` | Counts as failed |

**Alerts** are of the kind `google_failed` and go out once, when a run fails after one that worked, and not again each hour.

### From the menu page to Google

| Google's field | From |
| --- | --- |
| Menu name, `sourceUrl` | Title and address of the menu page: the page link "Menupagina" in `page-links` of Payload |
| Sections | The block "Menu book" of that page: its chosen categories and order, then every category that is not in the list, without the ones that are not shown on the menu. A category with a parent is named "Parent: Name", unless both are equal. The text of the category is the section's `description`, 1,000 characters, as now. Empty ones stay away |
| Items | Dishes in the order of the page; published, not hidden, no preorder. A dish that is switched off stays, as now |
| `displayName` | Name, 140 characters; with a choice "Name (choice)", where the name is cut and never the choice |
| `description` | The text of a card, by P11's function `dish-text.ts` ([011-menu/plan.md](../011-menu/plan.md)): the short text, or without one the names of the ingredients. Plain, 1,000 characters. Language `nl` |
| `price` | `currencyCode` EUR, `units` whole euros, `nanos` the cents times ten million. Including VAT, from Medusa's price of today |
| `dietaryRestriction` | `VEGETARIAN`, `VEGAN`, `HALAL`, `GLUTEN_FREE`, only when the dish has that diet |
| `spiciness` | `MEDIUM` with the tag "Pittig" |
| `options` | The other answers of the group that drives the price |

**The price with required choices.** Of the required groups, the one with the largest difference in price drives it. The dish is its cheapest answer, the others are options, cheapest first. Every other required group counts with its cheapest available answer. When no group changes the price there are no options. A required group with a condition, with several answers, or without an available answer has no single price: step 2 stops and names the dish. No dish of today has that.

Allergens and stock are not sent, as now.

### Reading the menu page

The block's fields are in Payload, the job is in Medusa. The site answers `GET /internal/menu-book` with the internal key: title, address, and the list of category ids with the dish ids that were chosen by hand ([between-parts.md](../001-nextjs-shop/contracts/between-parts.md#internal-addresses)). The page must be published and hold exactly one such block. Texts and prices always come from Medusa.

## Merchant Center

One entry per dish, API Merchant v1, language `nl`, feed label `NL`.

| Field | From |
| --- | --- |
| `offerId` | `gla_<metadata.google_id>`, exactly as the plugin made it |
| `title`, `description`, `link` | Name, long text or else the short one (plain, 5,000 characters), address of the dish |
| `imageLink`, `additionalImageLinks` | First photo, up to 10 others |
| `price` | The normal price including VAT, `amountMicros` and EUR |
| `salePrice`, `salePriceEffectiveDate` | A running or planned offer, with its dates |
| `availability` | `IN_STOCK` or `OUT_OF_STOCK`: switched off, sold out, or a choice that is required and has no answer |
| `productTypes` | Path of each category, "Parent > Name", at most 10 |

No shipping, because the shop has none. Prices are the basic price of the dish, as the plugin sends today. Packages were never sent and are not sent. The lead looked in the live shop on 26 December 2026 (L004, done): no dish has a field that someone filled in inside the plugin, such as brand, GTIN, colour or age group, and there are no mapping rules. So this table is complete, and the plugin's fields for clothes and sizes are not made.

| Moment | Does |
| --- | --- |
| `shop.dish.changed` | `send-product` builds the entry. Same fingerprint as in `outside_copy`: nothing. Otherwise insert, which replaces the old entry |
| Not published, hidden or removed | `remove-product`: delete, and the row in `outside_copy` is closed |
| Job `outside-copies`, every 5 minutes | Rows with an error, after 5, 10, 20 and 40 minutes and then every hour, without an end; rows older than 25 days. The rules stand in `outside-copies/merchant.ts`, made with `defineOutsideCopy` |
| Hourly, first step of the job `google-menu`, also when the menu itself is switched off | Compares every dish that may be sold with its fingerprint in `outside_copy`, and every row there with the dishes, and starts `send-product` or `remove-product` for what differs. This is the safety net when `shop.dish.changed` was lost, or a price changed in another way |

- `versionNumber` is the time of the change in Medusa. Google answers 409 to an older one, which counts as done.
- At most 10 calls at once; 429 and 5xx wait as Google asks.
- Entries of Merchant Center end after 30 days; ours are sent again at 25 days.
- Google accepts the entry first and judges it afterwards. The state per dish is read in the first hourly run of each day (`products.get`) and shown under "Status" (P28) as a number of refused dishes with Google's reason.
- Entries belong to a data source of the kind API. It is found by language and label, or made at the first send. The account is `google.merchantAccountId`; the name of the source is kept in `google.merchantDataSource`. The plugin's old source must be ended first, or each dish stands there twice: that is step 6 of the evening ([switch-plan.md](../001-nextjs-shop/switch-plan.md)).

## Numbers that stay the same (FR-060)

| Where | Form | Source |
| --- | --- | --- |
| Statistics (P26) | `<id>` | `metadata.google_id` of the dish |
| Merchant Center | `gla_<id>` | Same |
| Statistics, a package | `bundle_<id>` | The old number of the package, or Medusa's id for a new one |
| Structured data (P25) | As P25 writes it | Same fields |

`google_id` is the old number. A dish made after the switch gets Medusa's own id there, as P10 fixed, so it can never meet an old number. A dish without it is not sent and raises `google_failed`.

## For other parts

| Function | For |
| --- | --- |
| `googleClient(permission)`, `connectionState()` | P19 (figures), P28 (status) |
| `GoogleConnection`, `GoogleMenuPreview` | P28's settings page |
| `sync-google-menu` with `previewOnly` | P28's command `google-menu` |

## Limits and faults

| Fault | Handling |
| --- | --- |
| Google silent or full | Waits and tries again; the shop never waits for Google, because everything runs in the worker |
| Permission taken away | `keys_unreadable`, the work that needs it skips until the owner connects again |
| The site does not answer for the menu page | The run stops, the menu at Google stays, next hour again |
| Wrong shape in an answer | zod refuses it; counts as a fault with status and action |
| Two workers | Turn in `job_run`, lock `google-menu`, one row per dish |

## Constitution check

- [x] Owner constraints: C1, C2 to C4 (tables above), C6, C7 and C37 (nothing sent, nothing tried), C25 (inside Medusa's dashboard), C27 (Dutch, no ids or secrets in this repository), C34 (Google menu is on at the start).
- [x] Live only: `googleClient` refuses elsewhere; settings from a copy cannot change that.
- [x] Customer data: none. Only dishes, prices and pages go to Google here.
- [x] One source: names and prices from Medusa, the choice of categories from Payload.

## What staff read

| Moment | Text |
| --- | --- |
| Last run went well | "Google heeft de menukaart geaccepteerd: n categorieën, n gerechten", with the time |
| Preview | "Voorbeeld. Er is niets naar Google gestuurd: n categorieën, n gerechten" |
| Switched off, or a number missing | "De menukaart gaat niet naar Google: de koppeling staat uit" or "... de Google-instellingen zijn niet compleet" |
| Location does not fit | "De locatie is niet geschikt voor een Google-menukaart" |
| More than one menu | "Google heeft meerdere menukaarten. Controleer ze eerst met de hand" |
| Menu from another address | "De menukaart bij Google komt van een ander adres. Controleer die eerst met de hand" |
| Menu page is gone, has no block or two, or no dishes | "De menupagina ontbreekt, heeft niet precies één menublok of heeft geen zichtbare gerechten" |
| A dish without one price | "<gerecht> heeft geen vaste prijs voor Google", with a link to the dish |
| Choice name too long | "De keuzes van <gerecht> zijn te lang voor Google" |
| Google refuses or is silent | "Google: <actie> is mislukt (<code of 'geen verbinding'>). Controleer de rechten en verbind Google zo nodig opnieuw" |
| Already running | "De menukaart wordt al bijgewerkt. Probeer het later opnieuw" |

## Not proven

| Point | Checked by |
| --- | --- |
| That Google's sign-in comes back with Medusa's session cookie on the staff address | Final round, with the owner's word for the real client |
| That the new data source takes over the entries of the plugin under the same ids | On the evening, after the plugin's source is ended; shown by reading one entry back |

## Settled in the contracts

| Point | Answer |
| --- | --- |
| How Medusa reads the menu page | `GET /internal/menu-book`, made here ([between-parts.md](../001-nextjs-shop/contracts/between-parts.md#internal-addresses)) |
| Addresses and staff action | `google.connect`, `POST /google/connect`, `GET /google/callback`, `GET /google/menu` ([admin-api.md](../001-nextjs-shop/contracts/admin-api.md)) |
| Settings | `google.merchantAccountId`, `google.merchantDataSource`, `google.refreshToken`, `google.permissions` ([data-model.md](../001-nextjs-shop/data-model.md#settings)) |
| End of the plugin's connection, and connecting once more | [switch-plan.md](../001-nextjs-shop/switch-plan.md), step 6; the owner's fifth item in [plan.md](../001-nextjs-shop/plan.md) |
| Fields inside Google for WooCommerce | L004 is done: none are filled in |
| `googleClient` for P19 | P27-T001 is merged early ([roadmap.md](../001-nextjs-shop/roadmap.md)) |
| Job `outside-copies` | P04 owns the job, this part the file `outside-copies/merchant.ts` |
