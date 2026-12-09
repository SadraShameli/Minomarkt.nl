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

## Revoking

Remove the service account from Search Console, GA4 and Tag Manager, or delete it in the Cloud
console (IAM, Service accounts). To stop the owner login from borrowing it, remove the
"Service Account Token Creator" role on the service account.
