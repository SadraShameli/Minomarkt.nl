# Plan P27: Google Services

**Spec**: [spec.md](spec.md) | **Overall plan**: [../001-nextjs-shop/plan.md](../001-nextjs-shop/plan.md) | **Date**: 2026-12-26

## Summary

One client for Google with one stored permission. One job turns the menu page into Google's menu format, checks what stands there, and replaces it. One subscriber sends a changed dish to Merchant Center, and P04's list of outside copies knows what was sent and when.

Read in the current code: `src/ThirdParty/Google/{OAuth,Http,BusinessProfile}`, `src/ThirdParty/ACF/Blocks/MenuBook/MenuBookCategoryFetcher.php`, `src/ThirdParty/Woo/ProductOptions/CatalogPrices.php`, `src/Cli/GoogleMenuSyncCommand.php`, `docs/google-menu-sync.md`. Merchant Center is filled today by the plugin Google for WooCommerce; its public source was read for ids and fields (`WCProductInputAdapter.php`, `MapiProductInputsService.php`).

## What is used first

| Need | Used | Checked and refused |
| --- | --- | --- |
| Signing in at Google, new tokens, sending | `google-auth-library` 11.4.1: `OAuth2Client` with PKCE, `request` | The whole `googleapis` package: much larger (research.md, section 2) |
| Menu on the profile | Google's address `accounts.locations/updateFoodMenus` through that client | `@googleapis/mybusinessbusinessinformation` (140,915 downloads) has the location but not the menus |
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
workflows/google/               connect.ts, finish-connect.ts, sync-menu.ts, build-menu.ts,
                                menu-price.ts, menu-labels.ts, send-product.ts, build-product.ts, removed-products.ts
jobs/google-menu.ts
subscribers/merchant/           dish-changed.ts
api/admin/shop/google/          connect/route.ts, callback/route.ts, menu/route.ts
api/rules/google.ts             P03 made it empty for this part
admin/components/google/        connection.tsx, menu-preview.tsx
admin/i18n/google.ts
shop/apps/web/src/app/internal/menu-book/route.ts
shop/tests/browser/google/
```

**Asked from the lead**: `google-auth-library` in the Medusa app, exact, and nothing else.

## The connection

| Step | What |
| --- | --- |
| 1 | The owner presses "Verbind Google" (P28's page, our part `connection.tsx`). `POST /admin/shop/google/connect` answers Google's address |
| 2 | Before that, a random state and a PKCE code are stored in Redis for 10 minutes: only hashes of the state and the session, with the person and the fingerprint of the client |
| 3 | Google sends the owner back to `GET /admin/shop/google/callback` on the staff address. State, session, person and fingerprint must fit; they are used once |
| 4 | The code is exchanged. The lasting token, the permissions really given and the fingerprint are saved encrypted in the group `google` |
| 5 | Back to the settings page, which shows each permission |

| Permission | For |
| --- | --- |
| `https://www.googleapis.com/auth/business.manage` | Menu here, profile figures (P19) |
| `https://www.googleapis.com/auth/analytics.readonly` | Visitors (P19) |
| `https://www.googleapis.com/auth/webmasters.readonly` | Search figures (P19) |
| `https://www.googleapis.com/auth/content` | Merchant Center. New: today the plugin has its own connection |

`googleClient(permission)` is the only way to Google for P19 and this part. It refuses when the permission is missing, the client changed, or the shop is not live. The fingerprint is a hash of client id, secret and address of the shop, so a copied database never uses the connection. Access tokens stay in memory. A call stops after 30 seconds. Errors name the action and the status, never the answer's text or a token.

An ended connection gives one alert "Verbind Google opnieuw" per day at most, to the owner. Its text is P20's kind "keys that cannot be used".

## The menu on Google

`google-menu` runs every hour and, as today, sends the whole menu each time, because someone may have changed it at Google.

| Step | What | When it does not fit |
| --- | --- | --- |
| 1 | Settings on, both numbers filled in, live shop, lock `google-menu` | Skipped, and "Status" says why |
| 2 | Read the menu page's categories from the site, dishes and prices from Medusa, and build | Stops, alert with the dish or category |
| 3 | `GET mybusinessbusinessinformation.googleapis.com/v1/locations/<id>?readMask=name,metadata`: right location and `canHaveFoodMenus` | Stops, alert |
| 4 | `GET mybusiness.googleapis.com/v4/accounts/<id>/locations/<id>/foodMenus`: at most one menu, and its `sourceUrl` is our menu page, with or without the slash | Stops, alert "controleer met de hand" |
| 5 | `PATCH` the same address with `updateMask=menus` | Tried again the next hour |
| 6 | The answer has the right name and one menu. Fingerprint and time in `outside_copy`, service `business_profile` | Counts as failed |

**Alerts** go out once, when a run fails after one that worked, and not again each hour.

### From the menu page to Google

| Google's field | From |
| --- | --- |
| Menu name, `sourceUrl` | Title and address of the menu page of the setting "Menupagina" |
| Sections | The block "Menu book" of that page: its chosen categories and order, then every category that is not in the list, without the ones that are not shown on the menu. A category with a parent is named "Parent: Name", unless both are equal. Empty ones stay away |
| Items | Dishes in the order of the page; published, not hidden, no preorder. A dish that is switched off stays, as now |
| `displayName` | Name, 140 characters; with a choice "Name (choice)", where the name is cut and never the choice |
| `description` | The short text of the dish, plain, 1,000 characters. Language `nl` |
| `price` | `currencyCode` EUR, `units` whole euros, `nanos` the cents times ten million. Including VAT, from Medusa's price of today |
| `dietaryRestriction` | `VEGETARIAN`, `VEGAN`, `HALAL`, `GLUTEN_FREE`, only when the dish has that diet |
| `spiciness` | `MEDIUM` with the tag "Pittig" |
| `options` | The other answers of the group that drives the price |

**The price with required choices.** Of the required groups, the one with the largest difference in price drives it. The dish is its cheapest answer, the others are options, cheapest first. Every other required group counts with its cheapest available answer. When no group changes the price there are no options. A required group with a condition, with several answers, or without an available answer has no single price: step 2 stops and names the dish. No dish of today has that.

Allergens and stock are not sent, as now.

### Reading the menu page

The block's fields are in Payload, the job is in Medusa. The site answers `GET /internal/menu-book` with the internal key: title, address, and the list of category ids with the dish ids that were chosen by hand (G1). The page must be published and hold exactly one such block. Texts and prices always come from Medusa.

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

No shipping, because the shop has none. Prices are the basic price of the dish, as the plugin sends today. Packages were never sent and are not sent. Fields that someone filled in inside the plugin are not in the inventory (G5).

| Moment | Does |
| --- | --- |
| `shop.dish.changed` | Builds the entry. Same fingerprint as in `outside_copy`: nothing. Otherwise insert, which replaces the old entry |
| Not published, hidden or removed | Delete, and the row in `outside_copy` is closed |
| Job `outside-copies`, every 5 minutes | Rows with an error, after 5, 10, 20 and 40 minutes and then every hour; rows older than 25 days |
| Hourly, first step of the job `google-menu`, also when the menu itself is switched off | Compares the list of dishes with `outside_copy`, for a change that came in another way |

- `versionNumber` is the time of the change in Medusa. Google answers 409 to an older one, which counts as done.
- At most 10 calls at once; 429 and 5xx wait as Google asks.
- Google accepts the entry first and judges it afterwards. The state per dish is read in the first hourly run of each day (`products.get`) and shown under "Status" (P28) as a number of refused dishes with Google's reason.
- Entries belong to a data source of the kind API. It is found by language and label, or made at the first send. Its name is kept in the settings. The plugin's old source must be ended first, or each dish stands there twice: that is one line for the evening (G4).

## Numbers that stay the same (FR-060)

| Where | Form | Source |
| --- | --- | --- |
| Statistics (P26) | `<id>` | `metadata.google_id` of the dish |
| Merchant Center | `gla_<id>` | Same |
| Statistics, a package | `bundle_<id>` | The old number of the package, or Medusa's id for a new one |
| Structured data (P25) | As P25 writes it | Same fields |

`google_id` is the old number. A dish made after the switch gets Medusa's own id there, as P10 fixed, so it can never meet an old number. A dish without it is not sent and gives an alert.

## For other parts

| Function | For |
| --- | --- |
| `googleClient(permission)`, `connectionState()` | P19 (figures), P28 (status) |
| `GoogleConnection`, `GoogleMenuPreview` | P28's settings page |
| `sync-menu` with `previewOnly` | P28's command `google-menu` |

## Limits and faults

| Fault | Handling |
| --- | --- |
| Google silent or full | Waits and tries again; the shop never waits for Google, because everything runs in the worker |
| Permission taken away | One alert, jobs skip until the owner connects again |
| The site does not answer for the menu page | The run stops, the menu at Google stays, next hour again |
| Wrong shape in an answer | zod refuses it; counts as a fault with status and action |
| Two workers | Turn in `job_run`, lock `google-menu`, one row per dish |

## Constitution check

- [x] Owner constraints: C1, C2 to C4 (tables above), C6, C7 and C37 (nothing sent, nothing tried), C25 (inside Medusa's dashboard), C27 (Dutch, no ids or secrets in this repository), C34 (Google menu is on at the start).
- [x] Live only: `googleClient` refuses elsewhere; settings from a copy cannot change that.
- [x] Customer data: none. Only dishes, prices and pages go to Google here.
- [x] One source: names and prices from Medusa, the choice of categories from Payload.

## Not proven

| Point | Checked by |
| --- | --- |
| That Google's sign-in comes back with Medusa's session cookie on the staff address | Final round, with the owner's word for the real client |
| That the new data source takes over the entries of the plugin under the same ids | On the evening, after the plugin's source is ended; shown by reading one entry back |

## Contract points

Reported to the lead. The tasks count on the proposed text.

| | Point |
| --- | --- |
| G1 | `content.md`: Medusa cannot read which categories the menu page shows |
| G2 | `admin-api.md`: no addresses and no staff action for connecting Google and the preview |
| G3 | `data-model.md`: the settings of `google` miss Merchant's number and data source |
| G4 | `switch-plan.md`: ending the plugin's connection with Merchant Center; `plan.md`: what only the owner can give misses Google |
| G5 | `inventory.md`: fields filled in inside Google for WooCommerce, and local stock for the shop's address |
| G6 | `roadmap.md`: P19 uses `googleClient` and does not wait for P27; P27 itself also waits for P02, P06 and the block of P24. P28's plan counts three permissions as one connection |
| G7 | `events-and-messages.md`: nobody owns the job `outside-copies` |
