# P27 Google Services

## What this part does

It keeps Google up to date by itself. The menu on the shop's Google profile follows the menu page, every hour. The dishes in Merchant Center follow each change of a dish. Both use one connection that the owner makes once with a button. The numbers by which Google knows the dishes stay the same, so nothing starts from zero there.

## Scenarios

### 1. The connection

1. **Given** the owner has filled in the client's id and secret, **When** they press "Verbind Google" and agree at Google, **Then** they come back to the settings and see per permission that it works.
2. **Given** the owner left out one permission at Google, **When** they come back, **Then** the page names what is missing, and what does have its permission keeps working.
3. **Given** a member of staff who is not the owner, **When** they open the address for connecting, **Then** it is refused and logged.
4. **Given** a connection that Google ended, or a changed client, **When** a job needs it, **Then** the job stops, staff get one alert "Verbind Google opnieuw", and nothing else in the shop is touched.
5. **Given** the answer of Google is opened a second time, in another browser or after 10 minutes, **When** it arrives, **Then** it is refused.

### 2. The menu on Google

1. **Given** the menu page, **When** the hour is over, **Then** Google has the same categories in the same order, with each dish's name, text, price, diets and "pittig".
2. **Given** a dish whose required choice changes the price, such as the size of a pizza, **When** the menu is sent, **Then** Google shows one dish with its choices and their prices, cheapest first, and not one dish per combination.
3. **Given** a preorder dish, a dish that is not published or one that is hidden from the list, **When** the menu is sent, **Then** it is not in it.
4. **Given** the profile holds more than one menu, or a menu that came from another address, **When** the job runs, **Then** nothing is overwritten and staff read what to check by hand.
5. **Given** the menu page is empty or cannot be read, **When** the job runs, **Then** the menu at Google stays as it is and staff get one alert.
6. **Given** the owner wants to see it first, **When** they ask for the preview, **Then** they see what would be sent, and nothing goes to Google.
7. **Given** a dish without a short text, **When** the menu is sent, **Then** Google shows its ingredients, the same text as the card on the site.

### 3. Merchant Center

1. **Given** a changed price, name, text, photo, category, offer or availability, **When** it is saved, **Then** Merchant Center has it within 5 minutes.
2. **Given** a dish that is switched off or sold out, **When** that happens, **Then** it is "out of stock" there; back on, it is "in stock".
3. **Given** a dish that is no longer published or is hidden from the list, **When** that is saved, **Then** it is removed there.
4. **Given** a dish that did not change for weeks, **When** its entry is 25 days old, **Then** it is sent again, because Google drops an entry after 30 days.
5. **Given** the first day after the switch, **When** all dishes are sent, **Then** each has the same id as before the switch and none stands there twice.
6. **Given** Google refuses one dish, **When** the others are sent, **Then** they arrive, and the refused one is shown with Google's reason.
7. **Given** the message about a changed dish got lost, **When** the next hour is over, **Then** Merchant Center has the change all the same.

### 4. Only the live shop

1. **Given** a computer of the builders, a test copy or a rehearsal, **When** any job of this part runs, **Then** nothing goes to Google, whatever the settings say.

## Edge cases

- A category has no dishes that may be shown: it is left out.
- A name or text is longer than Google allows: it is cut, the choice in brackets stays whole.
- A required choice group with a condition, with several answers or with no available answer: the menu cannot say its price. The job stops, the old menu stays, and staff read which dish it is.
- The menu changes while a job is running: one job at a time; the next hour sends the newest.
- Two changes of one dish shortly after each other: the newest wins at Google, also when they arrive in the other order.
- Google is down for a day: the shop works, the entries wait, and one alert goes out, not one per dish.
- A package: it has an id in the statistics and stands on Google's search pages, but it was never in Merchant Center or on the Google menu, and that stays so: today's plugin knows only dishes, and a package has no own number there.
- A new dish made after the switch: it gets an id that no old dish had.

## The connection

| Step | What                                                                                                                                                                                    |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | The owner presses "Verbind Google" (P28's page, our part `connection.tsx`). `POST /admin/shop/google/connect` starts `start-google-connection` and answers Google's address             |
| 2    | Before that, a random state and a PKCE code are stored in Redis for 10 minutes: only hashes of the state and the session, with the person and the fingerprint of the client             |
| 3    | Google sends the owner back to `GET /admin/shop/google/callback` on the staff address. State, session, person and fingerprint must fit; they are used once                              |
| 4    | `finish-google-connection` exchanges the code. The lasting token is saved encrypted as `google.refreshToken`, the permissions really given with the fingerprint in `google.permissions` |
| 5    | Back to the settings page, which shows each permission                                                                                                                                  |

| Permission                                            | For                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| `https://www.googleapis.com/auth/business.manage`     | Menu here, profile figures (P19)                              |
| `https://www.googleapis.com/auth/analytics.readonly`  | Visitors (P19)                                                |
| `https://www.googleapis.com/auth/webmasters.readonly` | Search figures (P19)                                          |
| `https://www.googleapis.com/auth/content`             | Merchant Center. New: today the plugin has its own connection |

Each permission works by itself. One that is missing stops only its own work, and P28 shows the four apart with `connectionState`.

`googleClient(permission)` is the only way to Google for P19 and this part. P19 asks for a limit of 10 seconds per call. It refuses when the permission is missing, the client changed, or the shop is not live. The fingerprint is a hash of client id, secret and address of the shop, so a copied database never uses the connection. Access tokens stay in memory. A call stops after 30 seconds. Errors name the action and the status, never the answer's text or a token.

An ended connection raises `keys_unreadable` with "Verbind Google opnieuw" once, when it ends. The settings page and the report keep showing it.

## Merchant Center

One entry per dish, API Merchant v1, language `nl`, feed label `NL`.

| Field                                 | From                                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `offerId`                             | `gla_<metadata.google_id>`, exactly as the plugin made it                                            |
| `title`, `description`, `link`        | Name, long text or else the short one (plain, 5,000 characters), address of the dish                 |
| `imageLink`, `additionalImageLinks`   | First photo, up to 10 others                                                                         |
| `price`                               | The normal lowest price including VAT, `amountMicros` and EUR                                        |
| `salePrice`, `salePriceEffectiveDate` | A running or planned offer with the same required answers, with its dates                            |
| `availability`                        | `IN_STOCK` or `OUT_OF_STOCK`: switched off, sold out, or a choice that is required and has no answer |
| `productTypes`                        | Path of each category, "Parent > Name", at most 10                                                   |

No shipping, because the shop has none. Prices are the lowest amount for which somebody can really buy the dish, so with the cheapest required answers, as on its card and page ([spec](../011-menu/spec.md#rules-worth-writing-down)): Google compares both and refuses a difference, and a price that nobody can pay is misleading. Packages were never sent and are not sent. The lead looked in the live shop on 26 December 2026: no dish has a field that someone filled in inside the plugin, such as brand, GTIN, colour or age group, and there are no mapping rules. So this table is complete, and the plugin's fields for clothes and sizes are not made.

| Moment                                                                                 | Does                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shop.dish.changed`                                                                    | `sync-product` builds the entry. Same fingerprint as in `outside_copy`: nothing. Otherwise insert, which replaces the old entry                                                                                                                           |
| Not published, hidden or removed                                                       | `sync-product`: delete, and the row in `outside_copy` is closed                                                                                                                                                                                           |
| Job `outside-copies`, every 5 minutes                                                  | Rows with an error, after 5, 10, 20 and 40 minutes and then every hour, without an end; rows older than 25 days. The rules stand in `outside-copies/merchant.ts`, made with `defineOutsideCopy`                                                           |
| Hourly, first step of the job `google-menu`, also when the menu itself is switched off | Compares every dish that may be sold with its fingerprint in `outside_copy`, and every row there with the dishes, and starts `sync-product` for what differs. This is the safety net when `shop.dish.changed` was lost, or a price changed in another way |

- `versionNumber` is the time of the change in Medusa. Google answers 409 to an older one, which counts as done.
- At most 10 calls at once; 429 and 5xx wait as Google asks.
- Entries of Merchant Center end after 30 days; ours are sent again at 25 days.
- Google accepts the entry first and judges it afterwards. The state per dish is read in the first hourly run of each day (`products.get`) and shown under "Status" (P28) as a number of refused dishes with Google's reason.
- Entries belong to a data source of the kind API. It is found by language and label, or made at the first send. The account is `google.merchantAccountId`; the name of the source is kept in `google.merchantDataSource`. The plugin's old source must be ended first, or each dish stands there twice: that is step 17 of the evening ([switch-plan.md](../001-nextjs-shop/switch-plan.md)).

## Numbers that stay the same (FR-060)

| Where                 | Form             | Source                                                      |
| --------------------- | ---------------- | ----------------------------------------------------------- |
| Statistics (P26)      | `<id>`           | `metadata.google_id` of the dish                            |
| Merchant Center       | `gla_<id>`       | Same                                                        |
| Statistics, a package | `bundle_<id>`    | The old number of the package, or Medusa's id for a new one |
| Structured data (P25) | As P25 writes it | Same fields                                                 |

`google_id` is the old number. A dish made after the switch has none: everywhere Medusa's own id of the dish counts then, so it can never meet an old number.

## Own code, and why

| Own code                        | Reason                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------ |
| From dishes to Google's menu    | Google's format; nothing ready for Medusa                                      |
| From a dish to Google's product | The guide gives a feed for other shops: without our ids, choices and deposit   |
| Checks before replacing a menu  | Google replaces the whole menu in one call, also one that someone made by hand |
