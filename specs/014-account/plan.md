# Plan P14: Account

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

**Follows**: [store-api.md](../001-nextjs-shop/contracts/store-api.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), [data-model.md](../001-nextjs-shop/data-model.md) (module `people`), [content.md](../001-nextjs-shop/contracts/content.md), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md)

## Every sign-in way: what Medusa does, what is ours

Read on 26 December 2026 in the published packages `@medusajs/medusa`, `auth`, `auth-emailpass`, `auth-google`, `core-flows` and `framework`, all 2.25.5. Nothing was run.

| Way | Medusa 2.25.5 does this itself | Ours, and why |
| --- | --- | --- |
| Password | Provider `emailpass`: scrypt hash, one answer for "unknown address" and "wrong password", equal time for both | The limits "Login ip" and "Login user": Medusa counts nothing here. Making the address small letters without spaces: the provider looks it up exactly as typed. Then our own token, see "Staying signed in" |
| Old password | Nothing | Provider `old-password`: checks the one old kind (`$wp`: SHA-384 with key `wp-sha384`, in base64, then bcrypt) without a package: Bun's own crypto makes the SHA-384, `$wp` goes off the front, and `Bun.password.verify` checks the bcrypt hash that is left, `$2y$`. Read in the source of 1.5.0: `PasswordObject.rs` takes everything that starts with `$2` for bcrypt, and `pwhash.rs` says that the check ignores the letter behind it (`$2a`, `$2b`, `$2x`, `$2y`). The text it gets is always 64 signs, below the 72 that bcrypt reads. Spaces are taken off both ends first, as WordPress did. A provider can only write identities of its own name, so the workflow `sign-in-with-password` saves the new `emailpass` hash and then deletes the old identity |
| Link by email | Nothing for signing in. Its verification codes need an identity that already exists, and there is none for a new visitor. The official `phone-auth` example keeps its code as a signed text in the identity and does not stop two uses at the same moment | `one_time_link` with kind `sign_in`: hash of the code, 15 minutes, used once by one update that only one request can win. Provider `sign-in-link` only finds or makes the identity of an address after the link was used. Asked through Medusa's own address it always refuses |
| Google | Provider `google`: address to go to, state that works once, exchange of the code, check of signature, receiver and "email verified". Workflow `validateAuthCallbackWorkflow` | Medusa's state is not tied to the browser, so somebody could finish a sign-in that another browser started. The site keeps the state in a cookie and compares it. Medusa makes a separate identity per way and refuses a second account with the same address, so linking is ours. The return address is always our own fixed one; `callback_url` from outside is never passed on |
| Connect and disconnect Google | `setAuthAppMetadataWorkflow` puts a customer on an identity; `deleteAuthIdentities` removes one | The rules: who may connect, and what happens when that Google account belongs to somebody else |
| New account | `createCustomerAccountWorkflow`: makes the customer, checks that the address is that of the identity, refuses a second account | Making `customer_profile` and noting the confirmed address |
| Forgotten or first password | Reset only for an address that already has an `emailpass` identity. Fixed at 15 minutes. For any other address it does nothing and still answers 201 | `one_time_link` with kind `set_password`, 24 hours as today. Customers who came by link, by Google or with an old password have no `emailpass` identity, so Medusa's reset would never reach them. One way for everybody |
| Change of password | `updateProvider` of the auth module saves the new hash | Asking the current password, and signing out the other devices |
| Change of email address | `updateCustomersWorkflow` accepts `email` (read in its types). Only the store address `POST /store/customers/me` has no field for it | `email_change` and `email_undo` links around that workflow; customer and `emailpass` identity change together, under a lock on the address |
| Signing out everywhere | Only for server sessions, and only after a password change. A token in a cookie stays valid until it ends: `authenticate` does not compare it with the change | A moment per customer, `sessions_valid_after`, the same idea as P03 has for staff. A token made before it is refused |
| Second step | Built in | Not used for customers; only staff need it |

### One door for all ways

Every way ends in the workflow `finish-sign-in`. So the limits, the linking and the token exist once. The site calls our own addresses under `/store/shop/account`. They use Medusa's auth module, its providers and its workflows inside Medusa. Medusa's own `/auth/customer/*` and `/auth/verification/*` stay closed for customers, so no token goes around the limits.

`finish-sign-in` does this, with a lock on the address:

1. The identity already has a customer: go on.
2. It has none, and an account with this **confirmed** address exists: put that customer on the identity.
3. It has none, and an account exists whose address was **never confirmed**: Google does not sign in. The visitor reads "Er is al een account met dit e-mailadres. Log in met een link per e-mail, dan koppel je Google daarna bij je gegevens." This stops somebody who once made an account with another person's address from keeping a way in. A sign-in link proves the address, so it does sign in, and notes the address as confirmed.
4. There is no account: `createCustomerAccountWorkflow`, with the limit "Register ip".
5. Note the confirmed address, except after signing in with a password. Choosing a password through a link notes it too, because the link came by mail.
6. Make the token and return it with its end.

**A password or Google account from before the address was proven.** Only the step `confirm-address` (`workflows/account/confirmed-address.ts`) writes that an address is confirmed. When that is the first time, the same step removes the password, also one from the old shop, and ends every session. Every proof uses it: a link to sign in, a sign-in with Google, a link for earlier orders, a link for a password, and a change of address and its undo. A change of address counts as the first time only when the old address was never confirmed either. So somebody who once made an account with another person's address keeps no way in. `SignedInByLink`, `GoogleFinished` and `EmailChanged` then hold `passwordCode`, a link of the kind `set_password` that is not mailed: the site keeps it in the cookie and opens the page for a new password. It does not matter whether the password was made here or in the old shop. An account of the old shop that has a password or a Google connection counts as never confirmed, also when the old shop had confirmed the address: confirming there took no way in away. A Google account goes at the same moment, wherever it was connected, because its owner need not be the owner of the address. It stays only when the address that Google confirmed at the connection is the address of the account. Removing only Google gives no `passwordCode`. A `set_password` link proves the address too, so it removes the same. `addedOrders` tells how many earlier orders a `claim_orders` link added.

### Staying signed in

| | Today | New |
| --- | --- | --- |
| "Ingelogd blijven" ticked | 14 days | Cookie and token 14 days |
| Not ticked, link or Google | Until the browser closes, at most 2 days | Cookie until the browser closes, token 2 days |

The token is made with Medusa's public `generateJwtToken` and holds the same fields as Medusa's own, so Medusa's `authenticate` accepts it. Medusa's own route cannot do this: it has one length for customers and staff together. The cookie `__Host-mino_customer` is `HttpOnly`, `Secure`, `SameSite=Lax`, and is written only through `writeSession` and `clearSession` of `server/session.ts` (P06). No other part calls these two. There is no refresh; today has none either. `endSessions(customerId)` in `workflows/account/customer-token.ts` sets `sessions_valid_after`; P21 uses it after a correction and before erasing.

Every address that reads a customer uses `requireCustomer` (P03): Medusa's `authenticate`, and then the comparison of the token's `iat` with `sessions_valid_after` in the database.

## What is used first

| Need | Existing solution | Left for us |
| --- | --- | --- |
| Name, phone | `GET` and `POST /store/customers/me` | Display name in `customer_profile` |
| Addresses, one default | `/store/customers/me/addresses`; `is_default_shipping` is the default, and the database allows one per customer | Checks and texts; the label is `address_name` |
| Order again | Official `re-order` example as pattern. It copies old prices and makes a new cart, so only its shape is used | `order-again`: into the current cart, today's prices, names what is missing |
| Saved dishes | P11: address, heart and tile | The page with search, kind and paging |
| Old orders of a guest | Order module `updateOrders` with `customer_id`. Medusa's transfer workflow asks a code per order by mail; the address is already confirmed here | `claim-orders` |
| Points | Module `points` (P02) | The page |
| Address by postcode | Postcode.eu, as the current code calls it | A small client; kept 30 days in Redis without a person |
| Forms | react-hook-form with zod, Server Actions, shadcn Field | Texts |
| Lists with a filter in the address | `ListBar`, `ListStatus`, `ListEmpty` and `Pager` of P05, with nuqs | The names `zoek`, `soort`, `pagina` stay |

## Screens and shadcn

First column: the screen. Second: the block or component that is used first. All get today's look from `packages/theme`. No red: a wrong field has a thicker border in `--color-primary-700`, as today.

| Screen | From shadcn | How it is used |
| --- | --- | --- |
| Sign in | Block `login-05` (email only, with Google), with the password part of `login-01` | Google button first, separator "of met je e-mailadres", then the address. "Liever inloggen met een wachtwoord?" opens the password part in the same card |
| New account | Block `signup-01`, only its card | There is no sign-up form today: the same mail link makes the account. The card is the page "Account aanmaken" after the link, with the address and one button |
| Forgotten password | Block `login-05` without Google | One field |
| New password | Password pair of `signup-01` | Two fields, at least 8 characters |
| Mail sent, confirm a link | Card, Button, Empty | With the drawing of the envelope |
| Password field | Input Group with a button "Toon" or "Verberg" | |
| Second step | Input OTP is not used here; customers have no second step | |
| Frame of the account | Navigation Menu for the five main links, Tabs look for the three under "Gegevens", as links | The block `sidebar` is not used: today the links are a row above the title, on a phone with icons. A column at the side is another design (C11) |
| Overview | Card, Item, Button | |
| Orders, points, saved dishes | Item, Table, Badge | Search, kinds, count, pages and empty state are the list parts of P05 |
| One order | Card, Item, Separator, Badge | Lines and amounts come from `features/order` (P13) |
| Details, addresses, preferences | Field, Input, Checkbox, Switch, Toggle Group, Native Select, Button | |
| Remove an address | The question inside the card, with Button | As today; Alert Dialog would cover the page for one small question |
| Delete the account | Alert Dialog | It cannot be undone |
| Messages | Toast | |

### Own components, and why

| Own component | Reason |
| --- | --- |
| `PointsPizza` | The drawing with ten slices that shows the points. shadcn's Progress is a bar. It is part of today's design, and has the role and values of a progress bar |
| `AccountNavigationMarker` | The dark shape that glides to the chosen link. Motion's `layoutId` moves it |
| `OrderTitle` | Shows as many dish names as fit on two lines, in CSS. No component does this |

shadcn's component list (65 parts) was read on 26 December 2026.

## Files

Medusa files are under `shop/apps/medusa/src/`, web files under `shop/apps/web/src/`.

| Files | Holds |
| --- | --- |
| `modules/old-password/`, `modules/sign-in-link/` | The two providers |
| `modules/people/service.ts` | The service of the module `people`. P02 makes it empty with its tables; after that it is this part's |
| `subscribers/account/` | The one listener of this part |
| `workflows/account/` | All workflows of this part, one file each |
| `api/store/shop/account/`, `api/store/shop/me/route.ts`, `me/{orders,points,messages,pickup-time,claim}/`, `api/store/shop/orders/[id]/again/`, `api/store/shop/privacy/`, `api/store/shop/postcode/` | Routes. `me/dishes` and `me/allergens` are P11's |
| `api/rules/account.ts` | Which of these need a customer, and their limits |
| `lib/postcode/` | Client for Postcode.eu |
| `features/account/` | All screens; other parts use only its `index.ts` |
| `features/order-again/` | The button and its messages. Apart, because both the account and the order page (P13) use it, and the account uses the order page's parts |
| `app/(site)/account/` | Pages of the table below |
| `blocks/account-dashboard/` | Block with the fields Heading and Intro tekst |
| `tests/e2e/account/` in `shop/` | Browser tests |

| Address | Page |
| --- | --- |
| `/account/` | Sign in, or overview |
| `/account/bestellingen/`, `/account/bestelgegevens/<number>/` | Orders, one order |
| `/account/loyaliteit/`, `/account/verlanglijst/` | Points, saved dishes |
| `/account/bewerken/`, `/account/adres/`, `/account/voorkeuren/` | Details, addresses, preferences |
| `/account/wachtwoord-vergeten/` | Forgotten and new password. `/account/lost-password/` goes there with its parameters, as now |
| `/account/link/open` | Where a link in a mail arrives. It moves the code into the cookie `__Host-mino_account_link` and goes to the next address |
| `/account/link/` | Page after a link in a mail |
| `/account/google/` | Return from Google |
| `/account/opnieuw/` | Orders again from a link, then goes to the cart. The old address in mails goes there |
| `/account/orders/`, `/account/view-order/<number>/`, `/account/edit-account/`, `/account/edit-address/`, `/account/customer-logout/` | Old addresses: one step to the page that replaces them. Signing out asks one press |

### Sections of others in the account

| Section | Data and part on the page | Frame and place |
| --- | --- | --- |
| Allergens, with consent | P11 `features/dish` | P14, preferences |
| Question about allergens that moved from the old shop | P14; the answer goes through `POST /me/allergens` of P11 | P14, above every account page until it is answered |
| Tile of a saved dish, heart | P11 `features/menu` | P14, saved dishes |
| Lines, amounts and state of an order | P13 `features/order` | P14, one order |
| Newsletter: what happens at Brevo | P22 | P14 shows the switch and calls `set-newsletter` |
| Receipt of an order | P18 | Slot in one order |
| Writing a review | P11 `features/reviews` | Slot in one order |
| Name or "Inloggen" in the header | P14, in the place `account` of `slots.tsx` (P05) | The lead adds the line at the merge |

`features/account/index.ts` gives other parts: `AccountFrame`, `SignInCard` (for the checkout), `accountAddress(section, returnTo)`.

### Every link in an account mail arrives at one address

For T019 and T020. The mails about signing in, a password, another email address, earlier orders and own data all link to `/account/link/open`, never straight to a page. So no code stays in the address of a page.

| Kind of link | Name in the address | After the code is in the cookie |
| --- | --- | --- |
| `sign_in` | `mino_auth` | `/account/link/`, then `POST /account/link/use` |
| `email_change` | `mino_email_link` | `/account/link/`, then `POST /account/email/confirm` |
| `email_undo` | `mino_email_undo` | `/account/link/`, then `POST /account/email/undo` |
| `set_password` | `code` | `/account/wachtwoord-vergeten/`, then `POST /account/password/set` |
| `claim_orders` | `code` | `/account/link/`, then `POST /account/link/use`: confirms the address, signs in and adds the earlier orders |
| `privacy` | `code` | `/account/link/`, then `POST /privacy/confirm` |

`POST /account/link/look` tells the kind and the address, and changes nothing. The address of a `set_password` link is for the password manager.

### Workflows

| Workflow | Locks | Undo |
| --- | --- | --- |
| `sign-in-with-password`, `use-sign-in-link`, `sign-in-with-google`, each ending in `finish-sign-in` | Address | A new customer is removed again |
| `ask-sign-in-link`, `ask-password-link` | None | The link row goes away when the message cannot be saved |
| `connect-google`, `disconnect-google` | Customer | The identity gets its old value |
| `set-password`, `change-password` | Customer | The old hash stays until the last step |
| `ask-email-change`, `confirm-email-change`, `undo-email-change` | Old and new address, in order of the alphabet | Both records get their old address |
| `save-details`, `save-messages`, `save-pickup-time` | None | Old values |
| `claim-orders` | Per order, then points of the customer | The order gets its guest back. The owner can start it too, for one order and one account, after seeing the points and confirming (screen of P21); then the addresses need not be equal, and an order of another account is still refused |
| `order-again` | Cart | The cart gets its old lines |
| `ask-privacy`, `confirm-privacy` | None | The request row goes away |
| `make-account-from-order` | Address, then order | The new customer is removed again and the order gets its guest back |

The address in a lock is `address:<email_key>`, never the address itself. Every mail goes through `queueMessage`, in the same workflow as the change, with the key `account:<kind>:<id>`: the link, request, change or customer that events-and-messages.md names per kind.

### Messages and alerts of this part

| Moment | Mail | Alert |
| --- | --- | --- |
| Link to sign in; for a new address; for staff without a customer account | `sign_in_link`, `sign_in_link_new`, `sign_in_link_staff` | |
| New account by a link, Google or a password link | `account_created` | `account_new` |
| Account made for an order | Only `sign_in_link_checkout`, not `account_created` | `account_new` |
| Link for a password; password changed | `password_reset`; `password_changed` | `password_changed`, when it went through a link |
| Confirming an address before adding orders | `email_confirm` | |
| Another address: to the old one, to the new one, after an undo | `email_change_notice`, `email_change_confirm`, `email_changed` | `email_by_hand`, when the old one could not be put back |
| Copy or erasing asked; confirmed | `privacy_confirm_copy`, `privacy_confirm_erase` | `privacy_request` |

### An account for an order that asked for one

Today's shop has this moment (`GuestCheckout.php`): an order that is paid and has the mark `_mino_account_opt_in` gets an account, and the mail "Je inloglink" goes out. No screen of today sets the mark, so nothing starts it. It is built the same way: a listener of `shop.order.received` starts `make-account-from-order` when `order_record` has "wants an account" and no customer.

| Situation | What happens |
| --- | --- |
| No usable address, or longer than 100 characters | Nothing; the mark goes away |
| The address has no account | The account is made with name and phone of the order, the order goes to it, and `sign_in_link_checkout` brings a link of the kind `sign_in`. The address counts as confirmed only after that link is used |
| The address has an account | The order stays a guest order and shows up under "eerdere bestellingen" in the account. No mail |
| The same event twice, or two orders of one address together | One account, by the lock on the address |
| The event got lost | The job `order-accounts`, every hour, starts the same workflow for a received order of more than 10 minutes ago that still has the mark and no customer |

### Allergens that moved from the old shop

The old shop kept no consent. The list moves with an empty time and keeps warning. As long as the time is empty, every account page shows the question of the spec on top. Yes writes the time and the text; no deletes the list. Both buttons look equal, nothing is chosen beforehand, and without an answer the question comes back at the next visit. It never closes the way to orders or details.

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `account/_shell.scss` | P14-T017 |
| `account/_login.scss`, `wordpress/_social-login.scss` | P14-T018. On a low phone the order bar stays away while the card is shown |
| `account/_overview.scss` | P14-T023 |
| `account/_orders.scss`, `_order.scss`, `_order-parts.scss` | P14-T024 |
| `account/_points.scss` | P14-T025 |
| `account/_wishlist.scss`, `_empty.scss` | P14-T026 |
| `account/_details.scss` | P14-T027 |
| `account/_addresses.scss` | P14-T028 |
| `account/_preferences.scss` | P14-T029 |

## Limits and faults

| What | Handling |
| --- | --- |
| Login ip 20, Login user 5, in 15 minutes | Count only failed tries, and refuse also a right password while the limit counts. "Te veel inlogpogingen. Probeer het over een paar minuten opnieuw." Asking the current password for a change counts in "Login user" too |
| Magic link ip 10 an hour and 10 a day, Magic link email 5 an hour | "Te veel aanvragen. Probeer het later opnieuw." After the daily limit: "We kunnen je vandaag geen inloglink mailen. Log in met je wachtwoord of met Google, of probeer het morgen opnieuw." and the password part opens |
| Register ip 10 an hour | No mail goes out; the page looks the same, so nobody learns which addresses exist |
| Lost password ip 5, identifier 5, an hour | Same text as above |
| Google sign in ip 20 in 15 minutes | Back on the sign-in page with the text |
| Email change 5 a day | Same text |
| Account mail total 30 a day | "We kunnen vandaag geen e-mails voor accounts versturen. Probeer het morgen opnieuw." |
| The same limit while asking a new password | "We kunnen vandaag bijna geen e-mails voor accounts versturen. Komt er geen e-mail, probeer het dan morgen opnieuw." Shown for every address, known or not |
| Reorder 30 an hour, Reorder click 1 in 10 seconds | The first gives "Bestelling kon niet opnieuw worden geplaatst."; the second silently opens the cart, so a double click adds once |
| Postcode 30 an hour | The fields stay open to type |
| Counter does not work | As in the inventory: sign-in, links, mails and Google refuse; order again and postcode go on |
| Redis is down | Signing in, links and Google refuse with the general sentence, because their limits cannot count. A signed-in customer stays signed in: that check is in PostgreSQL |
| Google gives an error or the visitor stops | Back on the sign-in page: "Inloggen met Google is niet gelukt. Probeer het opnieuw of kies een andere manier." |
| Google gives no confirmed address | "Google heeft geen geverifieerd e-mailadres doorgegeven." |
| Mail cannot be saved | "We konden de bevestigingsmail niet versturen. Je e-mailadres is niet gewijzigd. Probeer het later opnieuw." The change does not start |
| Postcode.eu gives no answer in 5 seconds, or has no key | "Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in." |
| Signed in as somebody else in another tab | The form holds a sign of its owner. "Je bent intussen met een ander account ingelogd. Er is niets opgeslagen." |
| Signed out in the meantime | Sign-in page with "Je was intussen uitgelogd. Log in, dan ga je verder waar je was.", and then back to the same page. What was typed waits in the tab as `mino-form-draft`, at most 1 hour, never a password |
| Medusa gives no answer | The page keeps what was typed and shows the general sentence |

## Privacy and safety

- A code from a link is never in a log, in Sentry, in a measuring event or in the address of the page that is shown. The first request puts it in the cookie `__Host-mino_account_link` (at most 1 hour, `HttpOnly`) and goes on to a clean address, with `Referrer-Policy: no-referrer`; the page itself has `strict-origin`, because without scripts its form must carry its origin.
- Email address, name, phone number and postal address of a customer are in no log, no Sentry report and no measuring event either; a report names only the id.
- Opening a link changes nothing. A button does. So a mail program that opens links by itself cannot use one up.
- The page after asking a link or a password is the same for a known and an unknown address, and the mail is sent after the answer, so time tells nothing either.
- Account pages are never cached, and have `noindex`.
- `POST /store/customers/me` accepts `metadata`. The site's schema does not pass it on, so a customer can never write there.
- An address of a staff member without a customer account gets the mail `sign_in_link_staff` (P20) and no link.
- Allergens are health data: P11 asks consent before saving, and this part asks it for the lists that moved.
- A return address after signing in is one of a fixed list (`dashboard`, `checkout`, `adressen`, `voorkeuren`, `gegevens`), never a free address.

## Tests

Unit tests stand next to the code. Workflows are tested against a started Medusa. Browser tests are in `shop/tests/e2e/account/`. Nobody runs them before the final round (C6).

Google's addresses are fixed inside Medusa's provider, so no pretend Google can take their place. The tests give the workflow a ready answer of the auth module, and cover every rule after it. In the final round the lead signs in once with a real Google account, by hand. Mails are read from the local mail screen of P01 and P04.

## Own code, and why

| Own code | Reason |
| --- | --- |
| Own routes around the auth module | Medusa's routes have no limits, no old password, no linking and one length of token for everybody |
| `old-password` | Nobody else reads WordPress' newest hash; the checked packages are for older kinds (research.md, section 1) |
| `sign-in-link` and links | Medusa has none; the example is a pattern for a text message with a code |
| Email change with undo | Medusa's `updateCustomersWorkflow` changes the address of the customer and is used. Confirming in the new mailbox, the sign-in identity that must follow, and "this was not me" are not in it |
| `sessions_valid_after` for customers | Medusa does not end a token before its time |
| `order-again`, `claim-orders` | The shop's own rules on packages, choices and points |
| Client for Postcode.eu | One request; a package would be larger than the code |

## Where the contracts settle it

| Subject | Contract |
| --- | --- |
| Own addresses for every way to sign in; Medusa's `/auth/customer/*`, `/auth/verification/*` and `/auth/token/refresh` closed | store-api.md, "Account" and "Medusa's own addresses" |
| `/orders/:id/again` is the only address to order again; `order-again`, `OrderAgain` | store-api.md, "One order"; workflows.md; shared-types.md |
| Display name, confirmed address and `sessions_valid_after` in `customer_profile`; `requireCustomer` is P03's | data-model.md, `people`; between-parts.md, "From P03" |
| New and old account addresses | machine-addresses.md, "Addresses for visitors" |
| The account workflows and the lock `address:<email_key>` | workflows.md |
| `set-newsletter` (P22). After `confirm-privacy` the event `shop.privacy.confirmed` goes out, and P21 starts `export-person` or `erase-person` | workflows.md; events-and-messages.md |
| Codes for accounts, among them `link_used`, `link_expired`, `link_unknown`, `google_unconfirmed`, `mail_limit`, `message_off` | shared-types.md, "`ShopProblem`" |
| Open undo links, Google numbers, the two old places of an address, allergens without consent | data-move.md, row 7 |
| Cookies and `mino-form-draft` | store-api.md, "Cookies and storage" |

## Constitution check

- [x] Owner constraints: C1 (no line left out), C2 and C4 (tables above, read in source), C5 (blocks named per screen, own components with a reason), C6 (no task runs a check), C11 (navigation stays a row), C27 (Dutch with "je", no red).
- [x] Existing solutions first: no new library.
- [x] Money: this part changes no amount. Points at claiming go through module `points`.
- [x] Customer data: "Privacy and safety".
- [x] Every identity: one customer can have several, one per way. Whoever erases a customer (P21) removes all of them; Medusa's `removeCustomerAccountWorkflow` removes only the first (read in `customer/workflows/remove-customer-account.js`).
- [x] One source: the default address exists once, in Medusa; the old shop had two places.
