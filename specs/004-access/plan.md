# Plan: P03 Access

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

**Follows**: [admin-api.md](../001-nextjs-shop/contracts/admin-api.md), [store-api.md](../001-nextjs-shop/contracts/store-api.md), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [content.md](../001-nextjs-shop/contracts/content.md), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#from-p03), [data-model.md](../001-nextjs-shop/data-model.md) (`staff`, `system`, `telegram`, `printing`, `people`)

Nothing here was run for this plan. "Read" means read in the source of Medusa 2.25.5. "Seen" means seen on 26 December in the private example of the staff sign-in, which may be used as a start.

## What exists and is used

| Need | Used | Evidence |
| --- | --- | --- |
| Password, session, sign-out | Medusa's `emailpass` and sessions in Redis | Seen |
| Second step with an app and recovery codes | Medusa's own, with its screens in Dutch on the login and profile pages | Seen. Dutch text for the screen is one line in our i18n file |
| Sending away a person who is removed | Medusa's `removeUserAccountWorkflow` | Read. It does **not** stop an open session: an old session still answered 200 after a removal (seen). Our check stops it |
| Checks before Medusa's own addresses | `defineMiddlewares` with the address `/admin/*`. It runs after Medusa knows who it is and before every route | Read in `router.js`; seen |
| Another handler on an address of Medusa | A route file on the same address and method in our own `api/` | Read in `routes-loader.js`; seen for cancel, refund and capture |
| Hiding menu items and parts of a page | Medusa's dashboard layouts, through `GET /admin/layouts/:zone/configuration` | Seen |
| Sending someone to the set-up page | A widget in the zone `topbar` | Seen |
| Codes that work once for the content admin | Medusa's caching and locking modules | Seen: the same code ten times at once worked once |
| Counting attempts | `rate-limiter-flexible` with Redis | [research.md](../001-nextjs-shop/research.md), section 1 |
| Encryption | The runtime's own `node:crypto`, AES-256-GCM, the same way Medusa encrypts the secret of the second step (`auth/dist/utils/mfa.js`) | Read. That function is internal to Medusa and is not exported, so we cannot call it |
| Buttons, windows, messages in the dashboard | `@medusajs/ui` | No own component library |

## Own code, and why

| Own code | Reason |
| --- | --- |
| Roles, list of addresses, action log | Medusa's roles and audit log need the paid Enterprise licence (research.md, section 1) |
| `requireStaff` | Medusa keeps old sessions alive after a removal or change of role |
| Confirmation that works once | Medusa has only a window in the browser; Telegram and a second press need a code on the server |
| Table of limits | Which limit counts where is this shop's |
| Store of settings | Medusa's store has only free `metadata`, without a schema, versions or encryption |

## Files

All under `shop/apps/medusa/src/`, unless another folder is named.

| File | Holds |
| --- | --- |
| `modules/staff/access/actions.ts` | `STAFF_ACTIONS`: per `StaffAction` the role, confirm or not, personal data or not |
| `modules/staff/access/require-staff.ts` | `requireStaff(scope, auth, action?)`, `requireRole` |
| `modules/staff/access/log.ts`, `workflows/access/log-action.ts` | Writing the action log, as a function and as a workflow step |
| `modules/staff/access/confirm.ts` | `askConfirmation`, `useConfirmation`, `cancelConfirmation` |
| `modules/staff/access/telegram-person.ts` | `readTelegramPerson(scope, chatId, userId, bot)` |
| `modules/staff/access/print-station.ts` | `requireStation(scope, id, key)`, `requireOwnJob` |
| `modules/people/access/require-customer.ts` | `requireCustomer(scope, auth)`: the one check of a customer. The rest of `people` is P14's |
| `modules/staff/access/content-code.ts` | Code and handle for the content admin |
| `modules/staff/migrations/Migration<timestamp>.ts`, one new file with a later timestamp than P02's | The lock on `action_log` |
| `api/middlewares.ts` | The only file with middleware: people, addresses, limits, site key |
| `api/rules/types.ts`, `index.ts`, `medusa-admin.ts`, `medusa-store.ts`, `medusa-auth.ts`, `access.ts` | The lists of open addresses |
| `api/rules/<part>.ts` | One file per part, made empty here and then owned by that part |
| `api/limits/visitor.ts`, `count.ts`, `apply.ts` | Who the visitor is, the counter, the middleware |
| `shop/packages/shared/src/limits.ts` | `LIMITS`, the table below. The only file of that package that is P03's (roadmap.md, "Files with one owner") |
| `api/admin/shop/me/route.ts` | Own person, role, second step ready |
| `api/admin/shop/confirmations/cancel/route.ts` | Cancel a question |
| `api/admin/shop/content-link/route.ts`, `api/internal/staff/exchange/route.ts`, `check/route.ts` | Medusa's half of the content sign-in |
| `api/admin/layouts/[zone]/configuration/route.ts`, `modules/staff/access/layouts.ts` | One layout per role |
| `workflows/access/reset-second-step.ts` | Reset after a lost phone |
| `modules/system/settings/cipher.ts`, `read.ts`, `read-at-start.ts` | Settings: encrypt, read, read before Medusa starts |
| `workflows/settings/save-settings.ts`, `restore-settings.ts` | Save, versions, put back |
| `api/admin/shop/settings/[group]/route.ts`, `versions/route.ts`, `versions/[id]/restore/route.ts` | Settings for the owner |
| `api/store/shop/settings/route.ts` | The settings the site may know |
| `admin/i18n/index.ts`, `admin/i18n/<part>.ts` | One text file per part, made empty here and then owned by that part |
| `admin/components/access/` | `useStaff`, `OwnerOnly`, `useConfirmedAction` |
| `admin/widgets/second-step.tsx`, `admin/routes/inhoud/[state]/page.tsx` | To the set-up page; to the content admin |
| `scripts/make-owner.ts` | The first owner, and a reset when the only owner lost their phone |
| `shop/tests/e2e/access/` | Browser tests |

**Asked from the lead**, because these files are the lead's: in `medusa-config.ts` a session name `__Host-medusa` with 10 hours, `cookieOptions: { secure: true, sameSite: "lax", path: "/" }` (outside production Medusa leaves out `Secure`, and a browser then refuses a `__Host-` cookie, read in `express-loader.js`), `mfa.disable_policy: "session"`, `mfa.encryption_key` from the environment, `authMethodsPerActor.user: ["emailpass"]`, and the `redis` package that Medusa itself uses as a dependency of the app for the counter. `disable_policy` matters: with `"challenge"` the owner cannot reset a lost phone, because Medusa then asks for its code (read and seen).

## One check for every channel

`requireStaff` answers a `StaffPerson` or refuses. In this order:

1. There is a signed-in person of the kind `user`. An API key or a customer is refused.
2. The user still exists in Medusa.
3. There is a `staff_member` row and it is on.
4. The session or token is newer than the last change of role, removal, reset or "sign out everywhere" (`sessions_valid_after`).
5. A second step is set up. If not: only the addresses under "Setting up" are open.
6. The second step was done in this session.
7. The role may do this action.

It reads the database at every request and keeps nothing. In the example, one check took 19 ms on average, with the network included.

**Customers.** `requireCustomer(scope, auth)` answers `{ customerId }` or refuses. It asks Medusa's `authenticate` first, and then compares the moment of the token with `sessions_valid_after` of `customer_profile` in the database, because Medusa does not end a token before its time. Every address of the site that reads a customer uses it (P11 to P14, P18).

## Open addresses

A rule is `{ method, address, role, action?, view?, limit?, body? }`. The middleware compares the address after cleaning it: without the question part, decoded once, without double slashes. No rule means 403 and a line "refused" in the log under `/admin`, and 404 everywhere else. `HEAD` counts as `GET`.

**Large and signed bodies.** Medusa reads the body before our middleware runs, with Express' own limit of 100 kB, and does not keep the unchanged text (read in `bodyparser.js` and `router.js`). Both can only be set in `middlewares.ts`. So a rule may have `body: { sizeLimit?, preserveRawBody? }`, and `middlewares.ts` turns it into Medusa's `bodyParser` of that address. Two addresses need it: `POST /api/mail-events` keeps the raw body for Lettermint's signature (P04), and the two addresses of the import of dishes accept 3 MB, for a file of 2 MB (P10). Every other address keeps the 100 kB.

An address that must be **replaced** is not in P03's list. It opens when the part that owns the replacement adds its route and its rule in the same merge. So Medusa's own handler can never be reached by mistake.

### Medusa's own admin addresses

Read from the 60 folders of `api/admin` in 2.25.5. "Closed" needs no rule.

| Addresses | Staff | Owner | Opened by |
| --- | --- | --- | --- |
| Setting up: `GET /admin/users/me`, `/admin/shop/me`, `/admin/feature-flags`, `/admin/plugins`, `/admin/modules`, `/admin/layouts/:zone/configuration`, `/admin/layouts/configurations` | Read, also without a second step | Same | P03 |
| `POST /admin/users/me` (own name) | Write | Write | P03 |
| `POST /admin/invites/accept` | Open to an invited person who is not staff yet. Our own handler: it runs Medusa's workflow and joins the user to the staff member before it answers, because Medusa's page signs in at once. `staff/invited-user` and the job `invitations` stay as the safety net | | P03 |
| `/admin/stores`, `/admin/stores/:id` | Read: the sidebar stops with an error without it (read in `main-layout.tsx`) | Read | P03 |
| `/admin/orders` list, one, `changes`, `line-items`, `preview` | Read | Read | P03 |
| `POST /admin/orders/export`, `/admin/products/export`, `/admin/products/import`, `/admin/products/imports` and what is below it | Closed | Closed. Without a File Module of our own Medusa writes the file to `static/`, serves that folder before our middleware and gives a `localhost` link (read in `local-file.js`, `express-loader.js` and `export-orders.js`). The order export is P19's, dishes P10's | |
| `POST /admin/orders/:id/cancel`, `/complete`, `/archive`, `/transfer`, `/credit-lines`, `/fulfillments`, `/payment-sessions`, `POST /admin/orders/:id` | Replaced or closed | Replaced or closed | P16 for cancel and fulfilments; the rest stays closed |
| `/admin/order-edits`, `/order-changes`, `/draft-orders`, `/returns`, `/exchanges`, `/claims`, `/return-reasons`, `/fulfillments` | Closed | Closed | |
| `/admin/payments`, `/payments/:id`, `/payments/payment-providers` | Closed | Read | P03 |
| `POST /admin/payments/:id/refund` | Closed | Replaced | P16 |
| `POST /admin/payments/:id/capture`, `/admin/payment-collections` | Closed | Closed | |
| `/admin/refund-reasons` | Closed | Read | P03 |
| `/admin/products`, `/product-variants`, `/product-categories`, `/product-tags`, `/product-options`, `/product-types` | Read | Read | P03 |
| The same with `POST` and `DELETE` | Closed | Write, through P10's rules, because publishing without a VAT rate is refused in the route | P10 |
| `/admin/shipping-profiles`, `/admin/price-preferences`, `/admin/currencies`, `/admin/regions`, `/admin/sales-channels`, `/admin/stock-locations`, `/admin/shipping-options`, `/admin/shipping-option-types`, `/admin/fulfillment-providers`, `/admin/tax-regions`, `/admin/tax-rates`, `/admin/tax-providers`, `/admin/api-keys` | Closed | Read. A key is shown only in part, as Medusa does | P03 |
| `/admin/price-lists`, `/admin/promotions`, `/admin/campaigns` | Closed | Read; writing is replaced: P10's routes run `set-offer`, P21's run `save-coupon`. What they do not replace, such as rules and campaigns, stays closed | P03; P10 and P21 |
| `/admin/inventory-items` | Read | Read; writing through P10's rules | P03, P10 |
| `/admin/reservations` | Read | Read | P03 |
| `/admin/customers`, `/customer-groups` with addresses | Read | Read; writing through P21's rules | P03, P21 |
| `POST /admin/customers/export` | Closed | Closed: a copy of a person goes through `person.export` | |
| `/admin/users`, `/admin/users/:id`, `/admin/users/:id/auth-providers` | Closed | Read; writing, removing and inviting are replaced | P03, P28 |
| `/admin/notifications`, `/admin/workflows-executions`, `/admin/search-indexes` | Closed | Read | P03 |
| `/admin/uploads`, `/collections`, `/translations`, `/locales`, `/views`, `/property-labels`, `/audit-logs`, `/events`, `/index`, `/search`, `/fulfillment-sets`, and `/rbac` | Closed | Closed | |

### Other addresses of Medusa

| Addresses | Rule |
| --- | --- |
| `/auth/user/providers`, `/auth/user/emailpass`, `/register`, `/reset-password`, `/update`, `/auth/session`, `/auth/token/refresh`, `/auth/mfa/*`, `/auth/verification/*` | Open on the staff address, for a `user` only, with limits |
| `DELETE /auth/mfa/factors/:id` | Refused for staff: the second step is compulsory |
| `/store/*` | Only with the right `x-site-key`, and only the list in store-api.md |
| `/store/customers/me` and everything below it | The same, and `requireCustomer` runs in the middleware before Medusa's own route. Medusa itself only uses `authenticate`, so a stolen token would keep reading and changing the address book for up to 14 days after a password change |
| `/static/*` | Closed. The server in front does not pass it either (P29-T015) |
| `/auth/customer/*`, and `/auth/verification/*` and `/auth/token/refresh` for a customer | Closed, also with the site key. The addresses under `/store/shop/account` replace them, because a token from here would go around our limits and our linking of accounts |
| `POST /auth/:provider/user` | Closed. It can make a Medusa user from a sign-in (read), and staff come in only by invitation |
| `/hooks/*`, `/cloud/*` | Closed. Mollie uses our own address (M2) |
| `/internal/*` | Only with the right `x-site-key` |
| `/wp-json/*`, `/print/*`, `/api/mail-events` | The part's own proof; the rule names it |
| `/health` | Open; says only that it runs |
| Everything else | 404. In the example a plugin's address outside `/admin` was open to everyone, so the list starts at the root |

## What staff see

`GET /admin/layouts/:zone/configuration` gives one default per role, and `POST` and `DELETE` are closed, so nobody can show a hidden part again. For staff these are hidden: price lists, promotions, campaigns, the owner's own pages (Btw, Inhoud, Kenmerken, Keuzes, Pakketten), the bell with Medusa's notifications, and Medusa's own settings except the profile. For both: on the order page the ten sections that the [plan of P16](../016-staff-orders/plan.md#hiding-medusas-sections) names; gift cards, collections, Medusa's product options (our page "Keuzes" replaces them), translations, draft orders, Medusa's own user list in the menu (the page "Medewerkers" links to a person), return reasons, refund reasons (a refund has our own typed reason), every button to a page that makes something at a closed address, the button that switches off the compulsory second step, the "customize" control, and the buttons for Medusa's own exports and imports. Also hidden: `OrderListTable` in `order.list` (P16); customer groups in the menu, the menu per row in `customer.list`, and all of Medusa's own blocks in `customer.details`, because P03 closes what they change and their order states do not fit a pickup shop (P21); `PromotionListTable` in `promotion.list`, and `PromotionGeneralSection`, the three `PromotionConditionsSection` and `CampaignSection` in `promotion.details` (P21); the menu item for campaigns. Each part can add the id of its own page for one role in its rules file. Hiding is never the protection.

A new address by hand still shows Medusa's own page "Toegang geweigerd" (seen).

## Second step

- Set up on Medusa's own profile page. The widget sends everyone without one to that page, with one sentence why. After setting it up Medusa asks to sign in once more with the code (seen); the sentence says so.
- Recovery codes come from Medusa. A used code and the codes from before a reset no longer work (seen).
- Reset: only an owner, for another person, with confirmation. It switches off every factor and sets `sessions_valid_after`, so open sessions stop. The person sets up a new one at the next sign-in.
- Medusa itself limits wrong second-step codes.

## Confirmations

`askConfirmation` stores a hash of a random code of 16 bytes, the action, the checked content, the person and the end after 5 minutes, as today. The answer to the caller is the problem `needs_confirmation` with the code, the end and the lines to show. The second call sends only the code: what was stored is what runs, so nobody can change it in between. `useConfirmation` marks it as used with one update that only one call can win.

A new question for the same person, action and subject ends the older one. Rows stay 7 days, so an old button gives a clear answer instead of an error.

## Action log

A row is written for: every change, refused, cancelled and expired, and every view of personal data. Not for ordinary reading, as today (`AuditPolicy`).

- `log-action` also queues the line in the topic "Log" with `queueMessage` of P04 (`staff_log`, key `log:<action id>:<chat>`), for emptying caches, points, coupons, availability, and closing or reopening a day, as today. The text is P17's. No subscriber is needed.
- `log-action` is the last step of a workflow and has the action's key, so a repeated workflow writes one row. If the workflow fails, the caller writes `failed`.
- `details` holds ids, amounts and choices. A schema per action refuses other fields, so no name, address or phone number gets in.
- A view is logged once per person, subject and 10 minutes, because Medusa's dashboard reads the same record again by itself when a window gets the focus.
- The command line writes the channel `system` with the person who was named.
- The database refuses to change, delete or empty the table for rows younger than 7 years, with a trigger in a migration. Only `clean-up` removes older rows.

## The limits

One table, `LIMITS`, with the numbers of today. Admin person list, Admin own refresh and Unknown payment came with the review of safety, Counter work and Counter view with the review of the staff screens, and Error reports with the tunnel of Sentry. "By address" means the middleware counts it, and no other part has to do anything. "In the work" means the named part calls `countAttempt(name, subject)` or `isReached(name, subject)`.

The visitor is the address in `x-visitor-ip`, trusted only with `x-site-key`; on the staff address it is the address that the proxy gives. The site's `proxy.ts` (L010) removes both headers from every request that comes in and sets them itself on every rewrite, also for Telegram, Brevo, Lettermint, Mollie and the print connector. A machine address that arrives without a visitor counts each caller apart by its own proof and is never counted together with others, so a mistake there can never lock out Telegram. IPv4 counts whole, IPv6 by its first 64 bits, as today. A page that the site makes for its cache has no visitor and is not counted.

| Limit | Number | Without counter | Subject | Where it counts |
| --- | --- | --- | --- | --- |
| Ajax nonce | 120 in 10 minutes | Let through | Visitor | By address: `POST /store/shop/cart`. Today it guards the call that gives a page its proof; in the new shop starting a cart is that first call |
| Ajax bundle | 60 in 10 minutes | Let through | Visitor | By address: adding a package to a cart |
| Ajax coupon | 30 in 10 minutes | Let through | Visitor | By address: `coupon`, `coupon/remove`, `welcome` |
| Ajax cart | 300 in 10 minutes | Let through | Visitor | By address: lines, points and details of a cart, changing and removing a package; `me/dishes`, `me/allergens` |
| Checkout submit | 5 in 30 minutes | Let through | Visitor | By address: `place` |
| Product review | 5 in 1 hour | Let through | Visitor | By address: `reviews` |
| Site form | 5 in 15 minutes | Let through | Visitor and form | By address: `requests`, `newsletter`, `stock-alerts` with `confirm` and `stop`, `privacy` with `confirm`, and `withdraw` of an order |
| Form start | 120 in 10 minutes | Let through | Visitor | By address: `requests/challenge`, `requests/start` |
| Form mail total | 30 in 1 day | Refuse | Everybody together | In the work: P22, before a mail about a form |
| Doubtful form mail | 10 in 1 day | Refuse | Everybody together | In the work: P22, before a mail about a doubtful request |
| Doubtful newsletter entry | 20 in 1 day | Let through | Everybody together | In the work: P22, before a doubtful signup is kept |
| Form receipt | 1 in 1 day | Refuse | Email address | In the work: P22, before the receipt to the sender |
| Login ip | 20 in 15 minutes | Refuse | Visitor | By address: `account/sign-in`, and signing in of staff. Only wrong tries count |
| Login user | 5 in 15 minutes | Refuse | Account name | Same; and `account/password/change`, where the current password is asked |
| Lost password ip | 5 in 1 hour | Refuse | Visitor | By address: `account/password` and `/auth/user/emailpass/reset-password` |
| Lost password identifier | 5 in 1 hour | Refuse | Account name | Same |
| Register ip | 10 in 1 hour | Refuse | Visitor | By address: `register` of staff. In the work: P14, before a new account, whichever way it is made |
| Google sign in ip | 20 in 15 minutes | Refuse | Visitor | By address: `account/google/finish` |
| Reorder | 30 in 1 hour | Let through | Visitor | By address: `again`, `pay`, `way`, `cancel` of an order |
| Reorder click | 1 in 10 seconds | Let through | Customer, cart, or without both the key of the press, with the order | By address: `again`. The second click gives the first answer, without a message |
| Magic link ip | 10 in 1 hour | Refuse | Visitor | By address: `account/link` |
| Magic link email | 5 in 1 hour | Refuse | Email address | By address: `account/link`, `me/claim`, and `account/email` for the new address |
| Email change | 5 in 1 day | Refuse | Customer | By address: `account/email` |
| Magic link ip day | 10 in 1 day | Refuse | Visitor | By address: `account/link` |
| Account mail total | 30 in 1 day | Refuse | Everybody together | In the work: P14, before a mail about an account. Order mails never count (FR-065) |
| Staff password mail | 5 in 1 day | Refuse | Staff member | In the work: P28. Staff mail does not use up the total of customers, as today |
| Chat webhook volume | 120 in 1 minute | Let through | Visitor | By address: Telegram's address |
| Chat webhook auth fail | 10 in 5 minutes | Refuse | Visitor | Same. Only a wrong secret counts |
| Product options | 300 in 1 hour | Let through | Visitor | By address: one dish, one package |
| Postcode | 30 in 1 hour | Let through | Visitor | By address: `postcode` |
| Newsletter webhook | 60 in 1 minute | Let through | Visitor | By address: Brevo's address |
| Newsletter invite | 3 in 1 day | Refuse | Email address | In the work: P22, before a confirmation mail; P11, before the mail that confirms a stock alert, counted apart |
| Newsletter invite total | 100 in 1 day | Refuse | Everybody together | Same |
| Pickup slots | 120 in 1 hour | Let through | Visitor | By address: `pickup` |
| Admin interaction | 10 in 1 minute | Refuse | Person, channel and action | By address: every change under `/admin/shop` whose rule names no `limit` and no `view`, and that is no "Counter work"; P17 for Telegram. An address that only calculates or shows a preview has `limit: []` and counts nothing, like other reading: `/packages/price`, `/dishes/:id/preview`, `/orders/preview`, `/orders/:id/change/preview`, `/orders/:id/refund/preview` |
| Admin personal data | 20 in 1 minute | Refuse | Person, channel and screen | By address: every rule with `view` that is no "Counter view" and no refresh by itself, and a search sent as `POST` whose rule names this limit, and `POST /requests/:id/read`, which belongs to opening a request. An address counts once, as what its rule says; P17 for Telegram |
| Counter work | 300 in 1 minute | Let through | Person, channel and action | By address: what staff do on a busy evening, `COUNTER_ACTIONS` in `api/limits/apply.ts`; P17 for Telegram, `COUNTER_WORK` in `telegram/access.ts` |
| Counter view | 300 in 1 minute | Let through | Person, channel and screen | By address, also when the page refreshes by itself: the board, an order, a pickup day and the receipts; P17 for Telegram, `COUNTER_SCREENS` |
| Admin person list | 60 in 1 minute | Refuse | Person, channel and screen | By address: Medusa's own lists of customers, customer groups and orders, and our search of orders. The rule also names `mostRows`: more than 100 people or orders in one answer is refused |
| Admin own refresh | 120 in 1 minute | Refuse | Person, channel and screen | By address: every rule with `view` that is no "Counter view", when the page refreshes by itself and says so with `x-own-refresh` |
| Unknown payment | 60 in 1 minute | Let through | Visitor | In the work: P11, at Mollie's address, only for a payment number that the shop does not know. Above it Mollie hears 503 and sends again |
| Measuring refusal | 30 in 1 hour | Let through | Visitor | By address: `refusals` |
| Own search | 300 in 1 hour | Let through | Visitor | By address: `GET /store/shop/search`, `search/words` |
| Menu files | 120 in 10 minutes | Refuse | Visitor | In the work: P24, on the site, for `/menu-bestanden/` |
| Page password | 10 in 15 minutes | Refuse | Visitor | In the work: P06, on the site. Only wrong tries count |
| Error reports | 200 in 10 minutes | Refuse | Visitor | In the work: P29, on the site, for `/monitoring` |

**On the site.** The site counts the last two itself, on the same Redis and with the same table `LIMITS`.

**A page that refreshes itself.** A refresh that a dashboard page makes by itself is not counted under "Admin personal data", so two open pages of the dashboard never block each other.

**How it counts.** A fixed window from the first try, and the try after the number is refused, both as today. Subjects are stored as a keyed hash, never as an address or email. A wrong password is seen from Medusa's answer 401.

**Refused** gives 429 with `too_many_attempts` and the time to wait. The site, Telegram and dashboard turn it into today's sentence; the four special ones (review, form, account mail, sign-in) have an own text key in `LIMITS`.

**Redis is away.** The counter does not wait for it (`rejectIfRedisNotReady`). The column decides, and Sentry gets one report per limit and minute.

## Settings

- **Reading:** `readSettings(group, { fresh? })` gives the content after its schema from `packages/shared`, with the start values for what is missing. Kept in memory for at most 5 seconds; `place-order` asks for the fresh ones. `readSettings` and `readKey` need no container: they read with one small connection of their own, because a provider (Mollie, Lettermint, Bird, Algolia, statistics) lives in the container of its module and cannot reach our module `system`.
- **Keys:** each group keeps its own keys, encrypted, in `setting.encrypted_keys`. The group `keys` holds the ones without a group of their own: Mollie, Lettermint, Google Maps, Postcode.eu and Bird. The main key comes from the environment (`SETTINGS_KEY`). A short mark of that key is stored with each value, so a wrong main key is noticed. `readKey(group, name)` answers `{ ok, value }` or `{ ok: false, reason: "missing" | "unreadable" }`. A key that cannot be read gives the alert `keys_unreadable`, once a day per service.
- **Saving:** owner only, with the version the page was opened with. Another version since then: `changed_meanwhile`. An empty key field keeps the stored key. A key that is read back is replaced by "set" or "not set". Each save writes a `setting_version` without keys, a log row with the names of the changed fields, and sends `shop.settings.changed` with the group and those names.
- **For the site:** `GET /store/shop/settings` gives `SiteSettings`: exactly the fields of the table "Settings for the site" in [store-api.md](../001-nextjs-shop/contracts/store-api.md#settings-for-the-site). That holds `company`, `hours`, `restaurant`, `pickup` and `points` whole, and a choice of `ordering`, `welcome` (with the code, only while the offer is valid), `reviews`, `newsletter`, `messages`, `google`, `search`, `errors` and `keys`. The name of the Algolia list in use comes from `readSearchList` of P15. Whether Mollie is in test mode is read from the key itself, which never leaves. The choice is a schema, so a new field stays private until the contract names it.
- **Before Medusa starts:** `read-at-start.ts` reads a group with one plain query, for the values that a program needs at its start (error reports, customers' sign-in with Google).

## Faults

| Fault | What happens |
| --- | --- |
| Database away during a check | Refused, 503. Never "let through" |
| Redis away | Medusa has no sessions, so staff cannot work; customers can still read and fill the cart. Limits follow their column |
| Log cannot be written | The step is tried again; then the workflow fails and undoes itself. So no action without a line |
| Medusa away while someone is in the content admin | The check stops after 3 seconds and refuses |
| The line for the topic "Log" cannot be queued | The action and its row in the log stay; the line is left out and reported to Sentry. The log itself is never held up by Telegram |
| Wrong `SETTINGS_KEY` | Keys answer "unreadable", the page "Status" and the alert `keys_unreadable` say which; nothing is overwritten |

## Constraints that touch this part

| Constraint | Kept by |
| --- | --- |
| C1 | All limits have a place; no limit is left to "the framework" |
| C2, C3, C4 | "What exists and is used", "Own code, and why" |
| C5, C25 | Only Medusa's dashboard, layouts and components |
| C6, C7, C37 | Tests stand next to the code in tasks.md and none is run |
| C14 | One `requireStaff` for dashboard, Telegram and content admin |
| C19 | `STAFF_ACTIONS`: refund, enter and change are owner, dashboard only |
| C26 | `node:crypto` and the counter run on Bun; no other runtime |
| C27 | Dutch texts with "je", no red, no real address in these files |
