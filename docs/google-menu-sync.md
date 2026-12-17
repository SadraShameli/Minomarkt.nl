# Google Business Profile menu sync

The theme provides `wp mino google menu sync`. It is registered with the existing command registry
at a 60-minute interval. The existing `wp mino schedule run` worker runs it; do not add a second
server cron entry or a WordPress cron event. `wp mino schedule list` shows its next scheduled run.

Synchronization is disabled by default. No menu is published until the integration is configured,
enabled and running with `WP_ENVIRONMENT_TYPE=production`. Imported staging databases cannot publish,
even if their copied settings still enable synchronization.

## Configure

1. Enable the Google My Business API (`mybusiness.googleapis.com`) and My Business Business
   Information API (`mybusinessbusinessinformation.googleapis.com`) in the approved Cloud project.
   Account Management is useful for finding the account ID. Project approval alone does not enable
   the separate menu API. The two APIs checked on 4 November 2026 have quota 300 requests per minute.
2. Create one OAuth **Web application** client in that project. Its authorized redirect URI is
   `https://minomarkt.nl/wp-admin/admin-post.php?action=mino_google_callback`. Keep the consent
   application out of external Testing mode for ongoing use: Google normally expires its refresh
   tokens after seven days in that mode. An expired or revoked token requires fresh owner consent.
3. Under **Algemeen, Google, Verbinding**, save the OAuth client ID and client secret. Click
   **Verbind Google**, choose the profile owner's Google account and grant the requested Business
   Profile permission. Google redirects back to WordPress, which exchanges the code and stores the
   refresh token encrypted automatically. Do not obtain, copy or paste a refresh token yourself.
   Under **Bedrijfsprofiel**, enter the numeric account ID and numeric location ID. The account ID
   is not the Cloud project number or Maps place ID. The existing location ID is recorded in
   `docs/google-access.md`.
4. Confirm the existing **Algemeen, Menupagina** setting selects the public menu page. It must be
   published and contain exactly one inline Menu Book block, either at the top level or inside a
   group. Synced patterns containing the menu are not resolved by this reader.
5. Run `wp mino google menu sync --dry-run`. This builds and prints the menu portion of the API
   payload without calling Google or requiring OAuth credentials. Review names, descriptions,
   prices, dietary labels, sections and source URL. The API resource name comes from the configured
   account and location IDs when publishing.
6. Enable synchronization, then run `wp mino google menu sync` once and inspect its output before
   relying on the existing scheduler. A disabled job reports that it was skipped. Missing settings,
   an invalid menu, a busy sync, a non-production environment or an API failure produce a nonzero
   command result that the scheduler records.

The client secret uses the existing encrypted ACF password field, which displays blank and retains
its stored value on an empty submission. The consent callback stores the refresh token in an
encrypted, non-autoloaded WordPress option. Access tokens exist only in process memory for a
single run. Do not commit credentials, include them in
command arguments or paste them into logs.

## Shared Google connections

`src/ThirdParty/Google/` owns the transport, payload contract, OAuth token exchange and refresh,
connection storage and consent flow. `src/ThirdParty/Google/BusinessProfile/` owns the food menu
client, payloads and catalog mapping. The Google composition module constructs both sides. Menu credentials are not
stored separately from other Google integrations.

Register a future integration's scope in `GoogleScope`, implement its operations through the shared
`GoogleOperation` contract and give its client an `AccessTokenProvider` configured for the scopes
that particular client needs. The connect screen requests the registered scopes. Existing Google
grants are included when reconnecting, and the stored connection retains the scopes Google actually
grants. Adding a scope requires another consent step, not another copy of OAuth or another login
on every cron run. Independent clients do not require unrelated integrations' scopes.

The consent flow requires an administrator and a WordPress nonce. Its one-use, ten-minute state
and PKCE verifier are encrypted, bound to the administrator's browser session and client/site
fingerprint, and checked before the code exchange. A copied database or changed client cannot
silently reuse the connection under a different site URL or OAuth client.

Site Kit's current live connection uses Google's Site Kit OAuth proxy, and its saved scopes do not
include `business.manage` (checked on 4 November 2026). Its OAuth client is not the client's own
approved Business Profile project. The integration leaves Site Kit's credentials and grants intact.
A future integration using Site Kit must use its documented hooks and verify scopes and project
eligibility; it must not copy Site Kit's private credentials or assume that an Analytics login grants
Business Profile access.

## Menu behavior

The reader shares `MenuBookCategoryFetcher::sectionsForPage()` with the website's menu links. It
honors automatic or manual category/product selections and the existing category and product
ordering. Google has a flat section model, so child categories become sections labeled with their
parent name where needed. Empty sections are omitted; an entirely empty menu is rejected.

Each item uses the canonical product name, `Product::blurb()`, the current WooCommerce display
price including the configured tax treatment, and the shop currency. Published, visible products
are included; preorders and hidden products are excluded. WooCommerce variable-product variations
become separate named items. Stock is not published as a separate Google attribute; WooCommerce's
visibility settings control inclusion.

Every product or variation is one Google item. When required choices change the price, the
required group with the widest price range becomes the item's Google options, cheapest first:
the item itself is the cheapest choice of that group (for a pizza "Pizza Margherita (26 cm)") and
each other choice is an option with its own price ("Pizza Margherita (32 cm)"). Every other
required group is priced at its cheapest choice and not listed, so a pizza's crust style or a
kapsalon's sauce adds no rows. Required choices that never change the price produce no options.
Optional toppings and extras are not exported. `CatalogPrices::priceDrivingChoices()` makes this
selection; the product structured data keeps using every required combination for its lowest
price.

Dietary labels are mapped from the existing product diet taxonomy. Halal is sent only where the
product has the halal diet term; the integration does not infer it from the business category.
Products with the `pittig` product tag (the website's "Pittig" label) are sent with Google's
spiciness `MEDIUM`, on the item and on each of its options. The tag has no levels, so every spicy
dish gets the same value; `Payload\Spiciness` holds the mapping. On 17 December 2026 nine products
carried the tag: seven pizzas with jalapeño, the adana kebab wrap and the adana kebab plate.
Allergens are not exported.
Google's limits are applied to plain-text names (140 characters) and descriptions (1,000).
Prices use Google's `Money` representation, with whole units and up to nine fractional digits.

Each live run acquires a location-specific database lock shared by manual and scheduled runs. It
refreshes its OAuth token, verifies `metadata.canHaveFoodMenus`, reads the existing food menus and
patches only `menus` with the complete generated menu. It refuses to overwrite multiple menus or
a menu whose `sourceUrl` differs from the configured menu page. Review those existing menus
manually before enabling this integration. Once linked, changes and removals in the website menu
replace that menu on the next successful run. Concurrent edits made directly in Google can be
replaced by the website's next sync.

Success means Google accepted the update, not that its public Search or Maps UI has already
refreshed. API errors log the operation and HTTP status without response bodies or credentials.
The next hourly run retries after a failure; there is no separate retry queue. The source is sent
again each hour so the website remains authoritative.

## Verification scope

Local lint and type checks do not establish Google authorization or public menu visibility.
The PHP integration was deployed on 4 November 2026. A production dry run produced 17 sections
and 115 items. Production checks also passed for encrypted secret storage, PKCE generation,
one-use OAuth state, state replay rejection, client/scope binding and the 17 menu category links.
The shared OAuth client was created and configured, and the menu API was enabled. The owner
confirmed that the OAuth app was published, then completed consent. Unattended token refresh and
Business Profile access were verified for account `114733607173651019357`, location
`2665755380870182998` (API title: Mino Grill & Toast). Synchronization is enabled in production.
Google accepted the full menu, and a separate API read-back matched all 115 items against
WooCommerce for names, descriptions, language, currency, prices and dietary labels, plus all
17 sections and the source URL. The existing production cron worker then ran the enabled sync
at 14:05 Europe/Amsterdam on 4 November 2026 and logged a successful 17-section, 115-item update.
Public Search and Maps display timing is controlled by Google.

By 17 December 2026 the synced menu had grown to 531 items, because every combination of required
choices was published as its own item: each pizza appeared nine times (three sizes by three crust
styles) and each kapsalon four times. The options model above returns it to one item per product.
How Google Maps renders item options was not verified before that change shipped.

Google had retained a legacy menu containing only Mino Steak Special with no source URL. Its
full response was snapshotted and verified before a guarded one-time migration associated that
reviewed menu with `https://minomarkt.nl/menu/`. The regular sync then replaced it with the full
menu. The client still refuses unrelated or multiple menus on future runs.

## References

- [Google food menu update endpoint](https://developers.google.com/my-business/reference/rest/v4/accounts.locations/updateFoodMenus)
- [Google food menu payloads](https://developers.google.com/my-business/reference/rest/v4/FoodMenus)
- [Location metadata and food menu eligibility](https://developers.google.com/my-business/reference/businessinformation/rest/v1/accounts.locations#Metadata)
- [OAuth offline access and refreshing tokens](https://developers.google.com/identity/protocols/oauth2/web-server#offline)
- [Refresh token expiration in Testing mode](https://developers.google.com/identity/protocols/oauth2#expiration)
