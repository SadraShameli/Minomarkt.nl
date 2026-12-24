# Google access

Operator API access to the Google tools of minomarkt.nl was set up on 29 okt 2026. It uses
keyless service-account impersonation with short-lived tokens. The theme also has a separate,
shared OAuth web connection for unattended Google integrations, activated on 4 November 2026.
Its client secret and refresh token are stored encrypted in WordPress, outside the repository.

## Accounts and IDs

| What | Value |
| --- | --- |
| Owner login | `minomarkt@gmail.com` |
| Google Cloud project | `norse-avatar-452721-h5` ("Minomarkt", also holds the Maps API key) |
| Service account | `minomarkt-agent@norse-avatar-452721-h5.iam.gserviceaccount.com` |
| Search Console | `sc-domain:minomarkt.nl` (service account: Owner) |
| GA4 | account `349078316`, property `481956241`, web stream `G-Z3T23155JR` (service account: Editor) |
| Tag Manager | account `6273053465`, container `208505151` / `GTM-NLW6NRX9` (service account: Publish) |
| Merchant Center | `5891586415` "Mino Grill & Toast", linked to Google for WooCommerce (service account: no access) |
| Google Ads | `9769009049`, created by Google for WooCommerce, billing not set up |
| Business Profile | account `114733607173651019357`, location `2665755380870182998`, managed by `minomarkt@gmail.com`; API access requested 29 okt 2026 (case 9-5254000041548), both checked APIs at quota 300/min on 4 November 2026; menu sync enabled |

Enabled APIs: Search Console, Analytics Data, Analytics Admin, Tag Manager, Merchant, PageSpeed
Insights, IAM and IAM Credentials, My Business Account Management and My Business Business
Information (both at quota 300/min when checked on 4 November 2026). The separate Google My
Business API (`mybusiness.googleapis.com`), which serves food menus, was enabled on 4 November 2026
while configuring the theme integration.

Business Profile project quota is now available, but the current owner gcloud token does not have
the `business.manage` scope. The theme's shared Google OAuth connection, browser consent flow and menu integration instructions
are in `docs/google-menu-sync.md`. The owner confirmed the OAuth app is published; its consent,
unattended token refresh and a 115-item menu update were verified live on 4 November 2026.
Merchant Center has no service-account access, and the Ads API needs a developer token. They are
managed in the browser as `minomarkt@gmail.com`.

Preferred route, invisible to the owner: a headless Chrome with its own throwaway profile, started
with `--headless=new --remote-debugging-port=9333 --user-agent="<normal Chrome UA>"` and driven with
`agent-browser --cdp 9333`. Sign in as `minomarkt@gmail.com`. Headless has no passkey, so pass an
init script that reports passkeys as unavailable, then choose "Voer je wachtwoord in". The password
comes from the owner's Bitwarden item `accounts.google.com` (`bw get password <item id>` with the
owner's unlocked session, passed straight into the field, never printed). The second step is "Tik
op Ja" on the owner's iPhone. Delete the profile folder afterwards.

Other routes and why not:

- The chrome-devtools MCP browser runs with `--enable-automation`; Google refuses sign-in there.
- The owner's own Chrome works with `chrome://inspect/#remote-debugging` and
  `agent-browser --auto-connect --pin-tab`, but every tab or window it opens shows up on the
  owner's screen. A minimized window keeps loading pages but Google's editors stop responding
  (the page is "hidden").

## Getting a token

Once per machine, log the owner in (opens the browser):

```sh
gcloud auth login minomarkt@gmail.com
```

Always pass `--account`, because the default gcloud account may be a work account. Then request a
token with the scopes the call needs. `gcloud auth print-access-token --impersonate-service-account`
ignores scopes, so call the IAM Credentials API directly:

```sh
SA=minomarkt-agent@norse-avatar-452721-h5.iam.gserviceaccount.com
UT=$(gcloud auth print-access-token --account=minomarkt@gmail.com)
TOKEN=$(curl -s -X POST \
  -H "Authorization: Bearer $UT" -H "Content-Type: application/json" \
  -d '{"scope":["https://www.googleapis.com/auth/webmasters","https://www.googleapis.com/auth/analytics.readonly"],"lifetime":"3600s"}' \
  "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${SA}:generateAccessToken" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["accessToken"])')
```

Write `${SA}` with braces: in zsh, `$SA:g...` is read as a variable modifier and breaks the URL.

| Tool | Scopes |
| --- | --- |
| Search Console | `webmasters` (read: `webmasters.readonly`) |
| GA4 | `analytics.readonly`, `analytics.edit` |
| Tag Manager | `tagmanager.readonly`, `tagmanager.edit.containers`, `tagmanager.publish` |

All scopes start with `https://www.googleapis.com/auth/`.

## Sensitive scopes: Tag Manager writes, Business Profile, Merchant Center

The service account cannot write to Tag Manager (every write returns 404) and has no Merchant
Center or Business Profile access. `gcloud auth login` and `gcloud auth application-default login`
cannot request these scopes either: Google blocks gcloud's own OAuth client with "This app is
blocked". Use the project's own OAuth web client ("Minomarkt WordPress Google integrations", client,
whose id is stored next to the secret in the theme's Google options) instead. Its
registered redirect `http://localhost:62390/wp-admin/admin-post.php?action=mino_google_signin_callback`
lets a local listener on port 62390 receive the code, so no new client is needed.

1. Read the client id (`clientId`) and the client secret (`clientSecret`) from production without
   printing the secret:
   `ssh minomarkt 'cd ~/domains/minomarkt.nl/public_html && wp eval "echo App\\Core\\Config\\OptionsRepository::instance()->google()->clientSecret;"'`
   into an owner-only file in a scratch folder.
2. Open the consent URL (`access_type=offline`, `prompt=consent`, `login_hint=minomarkt@gmail.com`)
   with the scopes `tagmanager.edit.containers`, `tagmanager.edit.containerversions`,
   `tagmanager.publish`, `business.manage`, `content` and `analytics.edit`, listen on
   `localhost:62390` for the code and exchange it with the client secret.
3. The owner approves once. Google shows "Google hasn't verified this app": the owner follows the
   underlined "Go to Mino Grill & Toast (unsafe)" link and ticks every permission.
4. Keep the refresh token in the scratch folder only, call APIs with
   `X-Goog-User-Project: norse-avatar-452721-h5`, and delete the folder when the work is done.

Business Profile APIs additionally need `mybusinessplaceactions.googleapis.com` enabled in the
project (done on 11 December 2026). The Merchant API needs the Cloud project registered with the
Merchant Center account; `accounts/5891586415/developerRegistration:registerGcp` did this on
11 December 2026 (project number `754677802309`). The GA4 Measurement Protocol needs the property's
User Data Collection Acknowledgement, which the owner approved on 11 December 2026, and a secret
under the web stream (`MINO_GA4_API_SECRET` in `wp-config.php`, never in the repository).

### Local inventory upload for the pilot products

The free local listings add-on is enabled for the Netherlands (11 December 2026). An insert only
works once Merchant Center lists the Business Profile store under Business information, Stores; until
then Google answers `INVALID_STORE_CODE`. Synced offers are named `gla_<product id>`. Send
`POST https://merchantapi.googleapis.com/inventories/v1/accounts/5891586415/products/nl~NL~gla_<id>/localInventories:insert`
with the `X-Goog-User-Project` header and this body, prices in micros:

```json
{
  "storeCode": "minomarkt-alkmaar",
  "localInventoryAttributes": {
    "price": { "amountMicros": "8500000", "currencyCode": "EUR" },
    "availability": "IN_STOCK"
  }
}
```

Pilot products: 1417 (Kapsalon kipdöner, 8500000) and 1448 (Kapsalon kalfsdöner, 9500000).

## Where measuring is allowed

`App\ThirdParty\Analytics\Measuring` decides for everything that sends: Tag Manager, Site Kit, Google for
WooCommerce, the server-side order reports, Algolia Insights, Google customer reviews and the WPMU DEV
counter. It is on only when the environment type is `production` and the site address is
`minomarkt.nl`. To test on purpose elsewhere, set `MINO_MEASURE_HERE=true` in `.env` and recreate the
WordPress container, or define the constant `MINO_MEASURE_HERE` in `wp-config.php`. Real hits then reach
GA4, so stop them in the browser and switch it off afterwards.

`src/ThirdParty/Analytics/tag-gate.js` is printed above the Tag Manager snippet. It sets the consent,
switches GA4 off with `ga-disable-G-Z3T23155JR` after a refusal, keeps secret address parameters
(`SecretAddress`) out of every hit and tells Tag Manager only about real page changes. It must stay
free of visitor data, because LiteSpeed caches the page.

GA4 drops the items of `remove_from_wishlist`: Google's client accepts `items` only on its own list of
shopping events. Showing the dish needs event parameters on that tag in Tag Manager.

## Revoking

Remove the service account from Search Console, GA4 and Tag Manager, or delete it in the Cloud
console (IAM, Service accounts). To stop the owner login from borrowing it, remove the
"Service Account Token Creator" role on the service account.
