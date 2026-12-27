# Implementation Plan: P21 Customers for Staff

**Spec**: [spec.md](spec.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Waits for**: P02, P03, P04; per task in [roadmap.md](../001-nextjs-shop/roadmap.md)

## Summary

Medusa's customers, promotions and dashboard do most of the work. We add what they do not have: points, a coupon's limits per person, reviews, guests without an address, and erasing across all modules.

## What is used first

| Need | Used | Source |
| --- | --- | --- |
| List and page of a customer | Medusa's own, with widgets | `@medusajs/dashboard` 2.25.5 has the zones `customer.details` and `customer.details.side` |
| Search | Medusa's `q` on customers: first and last name, email, phone, company are searchable | `@medusajs/customer` 2.25.5, `models/customer.js` |
| Changing a customer | `updateCustomersWorkflow`, which also takes a new email address; `createCustomerAddressesWorkflow`, `updateCustomerAddressesWorkflow`, `deleteCustomerAddressesWorkflow` | `@medusajs/core-flows` 2.25.5 |
| Removing an account | `deleteCustomersWorkflow`, after an own step removed every sign-in identity of the customer through the Auth Module | Same. `removeCustomerAccountWorkflow` is not used: it removes only the first identity, and stops with "Auth identity not found" when there is none |
| Coupon | `createPromotionsWorkflow`, `updatePromotionsWorkflow`, `updatePromotionsStatusWorkflow`, `createCampaignsWorkflow`, `updateCampaignsWorkflow`, `deletePromotionsWorkflow`; Medusa's page "Promoties" with widgets | Same; the page in `@medusajs/dashboard` |
| Points | The points service with lots, `packages/money` | [P02](../003-money/plan.md) |
| Reviews | Pattern of Medusa's official Product Reviews guide | research.md |
| Pages | `defineRouteConfig`; `DataTable`, `ActionMenu`, `RouteDrawer`, `RouteFocusModal`, `Form`, `SectionRow` from `@medusajs/dashboard/components`; `Container`, `Heading`, `Tabs`, `Badge`, `Input`, `Textarea`, `Switch`, `DatePicker`, `Prompt`, `Alert`, `toast` from `@medusajs/ui` | The package's own guide, `AGENTS.md`: public since 2.21.0 |
| Confirmations, roles, log, limits | `requireStaff`, `askConfirmation`, `logAction`, `LIMITS` | [P03](../004-access/plan.md) |
| Messages, alerts, job | `queueMessage`, `raiseAlert`, `defineJob`, `forgetReceiver` | [P04](../005-messages-base/plan.md) |
| Form for a coupon | react-hook-form and zod, which Medusa's dashboard uses too | Its `package.json` |

### Medusa's own coupon screens

Decided per screen, read in the source of the dashboard 2.25.5. The place, the menu item, the address and the zones are Medusa's; we fill in what it lacks. There is no page of our own next to it.

| Medusa's screen | Used | Why not all of it |
| --- | --- | --- |
| Menu item and page `/promotions` | Yes. The words "Promoties" become "Kortingscodes" through our own translations, which the dashboard lays over its own (`dashboard-app.tsx`, `deepMerge`) | |
| List `PromotionListTable` | Hidden through the layout of `promotion.list`; the widget `coupon-list` stands there, with Medusa's `DataTable` | It has three columns, code, method and status, and no place for another one (`use-promotion-table-columns.tsx`). The owner needs discount, use, last day, minimum and "Verlopen" |
| Page of one coupon `/promotions/:id` | Yes, with the widgets `coupon-details` in `promotion.details`, and `coupon-use` in `promotion.details.side` | Its five sections are hidden (`PromotionGeneralSection`, the three `PromotionConditionsSection` and `CampaignSection`): their buttons open the form below, or change rules and campaigns that are not the owner's: every coupon has exactly one rule, `shop_coupons`, which `save-coupon` writes and P02's hook fills, and Medusa's limits stay empty (M15) |
| Forms for making and changing | No. "Nieuwe kortingscode" and "Wijzigen" open our `Drawer` | The form cannot be extended: only the forms of products and a few others ask `getFormFields`. It has fields that must stay empty: automatic, a limit of its own, allocation, tax-inclusive, maximum number. It has no minimum, no limit per person over account, email and phone, and no email addresses |
| Campaigns | Hidden from the menu | Each coupon has one campaign without a budget, made by `save-coupon` |

**Its addresses for writing** (`POST /admin/promotions`, `POST` and `DELETE /admin/promotions/:id`) are ours too: they run `save-coupon` with the fields that it knows, refuse every other one by name, and start nothing without a confirmation. The addresses below them for rules, and those of campaigns, stay refused by `ADMIN_RULES`. So the form that somebody opens by hand cannot go around the rules.

## Files

```text
shop/apps/medusa/src/
├── workflows/customers/
│   ├── read/                  find-people.ts, person.ts, person-orders.ts, points-history.ts,
│   │                          points-list.ts, coupons.ts, reviews.ts, person-data.ts
│   ├── correct-customer.ts, send-password-link.ts, sign-out-everywhere.ts
│   ├── correct-points.ts, expire-points.ts, check-order-points.ts
│   ├── save-coupon.ts
│   ├── approve-review.ts, answer-review.ts
│   ├── export-person.ts, erase-person.ts, erase/<source>.ts
│   └── release-waiting-requests.ts
├── modules/reviews/service.ts
├── subscribers/customers/     order-points.ts, order-finished.ts, review-received.ts,
│                              privacy-confirmed.ts
├── jobs/                      expire-points.ts, privacy-requests.ts
├── api/admin/shop/
│   ├── people/{find,export,erase}/route.ts, people/requests/route.ts
│   ├── customers/[id]/{route,password-link/route,points/route,sign-out/route,address-block/route}.ts
│   ├── customers/[id]/addresses/{route,[address]/route}.ts
│   ├── customers/[id]/orders/route.ts
│   ├── points/route.ts, coupons/route.ts, coupons/[id]/route.ts, coupons/[id]/stop/route.ts
│   └── reviews/route.ts, reviews/[id]/route.ts
├── api/admin/promotions/      route.ts, [id]/route.ts: Medusa's addresses, ours
├── api/rules/customers.ts
└── admin/
    ├── routes/{klantgegevens,beoordelingen,punten}/page.tsx, parts next to it
    ├── widgets/customer-{points,dishes,messages,allergens,account}.tsx,
    │           coupon-{list,details,use}.tsx
    ├── components/coupons/     form.tsx
    ├── lib/customers/api.ts
    └── i18n/customers.ts
shop/tests/e2e/customers/
```

## Finding

`findPeople(term)` asks Medusa's customers with `q`, then the orders of guests without an email address by name and by phone. The phone number is compared by its digits without the leading 0 or 31, on an index. The results are joined as the spec says and cut at 24. Medusa makes a customer record for a guest with an email address and none without one (read in `find-or-create-customer.js`), so the second search is needed.

`readPerson` returns `PersonForStaff`: contact, counts, balance and next expiry; `readPersonOrders` and `readPointsHistory` give pages. The widgets, "Klantgegevens" and `/klant` use the same three. With `findPeople` and `readCoupons` they are the shared functions of this part in [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#shared-read-functions).

## Widgets

Only plain zone names; their order is set in the layout per role ([admin-api.md](../001-nextjs-shop/contracts/admin-api.md#widgets)).

| Widget | Zone |
| --- | --- |
| `customer-points`, `customer-dishes`, `customer-allergens` | `customer.details` |
| `customer-messages` (message choices, blocked address), `customer-account` | `customer.details.side` |
| `coupon-list` | `promotion.list` |
| `coupon-details` | `promotion.details` |
| `coupon-use` | `promotion.details.side` |

## Points

| Function or workflow | Does | Lock and key |
| --- | --- | --- |
| `correct-points` | Row `manual` with reason and person, and when given the order and the day of expiry | `points:<customer>`; key is the confirmation |
| `expire-points` | Job at 03:00: for each customer with a balance, the points service says how much expired; one row `expired`. Its first step is `check-order-points` for every order of the past 7 days, for events that were lost | Same lock; key `expire:<customer>:<day>` |
| `check-order-points` | After `shop.order.received`, `picked_up`, `ended`, `shop.refund.changed`: asks the points service what the order should have booked and compares. Equal: nothing. Different: books with the key the money workflow would have used. Not possible: `points_failed`, `points_short`, `points_negative` or `points_skipped` | Same lock |

The rules stand once, in P02's service. `check-order-points` is a listener, so it may start twice and gives the same result. P02 books points inside its own workflows, such as `hand-over`; this check comes after each event and books nothing that is already right. So FR-015 has one place that shows it.

Nothing stores a balance. The list "Punten" adds up in PostgreSQL per customer, state `final`, on an index over customer and state.

## Coupons

| Our field | Where |
| --- | --- |
| Code, percentage or amount | Medusa promotion, standard, on the order's items, incl. VAT |
| From, until | Medusa campaign, one per coupon, without a budget |
| On or off | Promotion status `active` or `inactive` |
| Every condition, `CouponConditions` in [shared-types.md](../001-nextjs-shop/contracts/shared-types.md): minimum and maximum, not with offers, only or not for dishes and categories, email addresses, number of pieces, stands alone, per person, in total; welcome, note | `coupon_rule`. Medusa's own rules stay empty, so one place decides |

`save-coupon` makes or changes both in one workflow with undo, under the lock `coupon:<promotion id>`; for a new one `coupon-code:<code>`. Medusa's own limits stay empty (M15). The amounts are calculated by `applyAmounts`, never by Medusa. A code is compared without capitals. The live coupon is moved by P30; for the local shop there is an invented one.

"Actief", "Gepland" and the rest are worked out in one function from status, dates and use, for the page and for Telegram.

## Reviews

`approve-review` takes a decision: `approved`, `refused` or `waiting`. `answer-review` saves or removes the answer. Both send `shop.dish.changed` for that dish, so the site and the average are fresh within a minute. The average is calculated by P11 from approved rows. "Echte koper" is filled when the review is sent (P11) and is only shown here.

`review-received.ts` listens to `shop.review.received` and raises `review_new`. A second start raises nothing new, because the key holds the review. The job `privacy-requests` also looks for waiting reviews without that alert.

## Correcting an account

`correct-customer` runs under the lock `address:<email_key>` of P14 for a change of address: check that no account has it, change the customer through `updateCustomersWorkflow` (only Medusa's address for the shop refuses `email`, the workflow takes it), change the identity of the password sign-in, end sessions with `endSessions` of P14, close open links, queue `email_changed` to the old address. It also makes an account for a guest with an address, without a password, and queues `account_created_set_password`. That starts at the same `POST /customers/:id`, with the id of the customer record that Medusa keeps for such a guest. Medusa's own page already leaves the address of an account locked, and its address in the interface is replaced: it answers `needs_confirmation` and points here ([admin-api.md](../001-nextjs-shop/contracts/admin-api.md)).

The address book uses Medusa's three address workflows, with the schema of P14, and makes exactly one default. The widget "Account" shows it with "Adres toevoegen", "Wijzigen", "Verwijderen" and "Standaard maken"; each one confirms.

**A guest's order on an account.** `POST /customers/:id/orders`, action `customer.claim`, owner only. The first call looks only and answers `needs_confirmation` with the order, the account and the points; the second starts `claim-orders` of P14-T013 for that one order. The button "Bestelling van een gast toevoegen" stands in the widget "Account".

## Erasing

`erase-person` is a list of sources, each one file with `find`, `export` and `erase`. A part that adds personal data adds a source, and a test compares the list with the tables.

`PERSON_SOURCES` in `erase/index.ts` is the list, in the order of work. `tests/integration/customers/erase-person-data.test.ts` compares it with every table of the database that holds text: a new table fails that test until somebody puts it with a source or with the tables without a person.

| Source | Does |
| --- | --- |
| brevo | `forgetContact` of P22, before the requests; the open work for Brevo in `outside_copy` |
| requests | `eraseRequestsOfPerson` of P22, and what is left of the signups |
| measuring | `forgetMeasuring(scope, orderIds)` of P26: the visitor token at Algolia, and then the measuring values of the orders. Not done while Algolia does not answer; the values stay for the next start, so no other source empties them |
| telegram | `forget-card` of P17 with these orders |
| messages | `forgetReceiver` of P04, per address and per phone number that is proven. An address or number that was only typed at an account or order counts only for the messages about the person's own orders, because it can be somebody else's. Nothing is asked of Lettermint: it has no call for it, and its own 28 days count ([between-parts.md](../001-nextjs-shop/contracts/between-parts.md#from-p04)) |
| documents | `forgetPerson` of [P18](../018-printing/plan.md) for receipts and prints |
| points | The entries of one customer go together to one made-up number, because the column may not be empty; the typed reason is emptied |
| reviews | Found by customer and by `email_key`. Name, text, answer and `email_key` emptied, state `refused`; the dish gets fresh stars |
| coupons | The address in a condition of `coupon_rule` becomes its `email_key`, and goes out of the note; the customer goes off `coupon_use` |
| people | Saved dishes, links, stock alerts, and contact and file of earlier copies in `privacy_request` |
| order_extras | Notes deleted; typed reasons of refunds and cash emptied; planned review requests stopped; `email_key` and `phone_key` of `order_record` emptied, so a new account with the same address does not get the old orders |
| orders | Directly in the tables, because `updateOrderWorkflow` refuses a cancelled order (read in `update-order.d.ts`). The contact stands in more places than the order: its addresses, the address of the fulfilment, Medusa's history of changes (`order_change_action.details`), `payment_session.context`, the note of a refund, and the cart it was made from. The country stays, for VAT |
| account | Sessions, every sign-in identity, customer with and without an account, addresses, payer at a payment service. **`deleteCustomersWorkflow` only hides the rows**, so they are deleted after it. An identity that is also of a staff member only loses the customer |
| traces | `confirmation`, `telegram_update`, `telegram_session`, `workflow_execution` and `search_word` that name the person by proven address or number, customer or order, and every finished `report_file` |
| carts | Open carts, under their lock, with `removeCarts` of P29. **Never a cart that became an order**: `removeCarts` also deletes its payments. Such a cart is emptied by "orders" |
| loose_addresses | Last of all, `removeLooseAddresses(scope, new Date())` of P29: Medusa makes a new address at every change of an order or cart and leaves the old row with name and phone number |

**Who is found.** `findPersonData` takes the customer, every order of that account, and orders of a guest with the same email address. An account's phone number is not proven, so orders that share only the number are never taken by themselves: they come back as `samePhone`, for staff to choose. `provenPhone`, after staff ticked that they checked the number, takes orders without an email address too. A request from the site passes no phone number and never shows `samePhone`.

**Starting again.** After the first run the person cannot be found again, because orders and account are empty. So `erase-person` keeps the found `PersonData`, encrypted, on `privacy_request` until everything is done, and starts again with only the sources that are not.

Order of work: find, mail `privacy_erased` and wait until it was sent or has failed for good, outside services, own tables, account, open carts and loose addresses. A source that fails is noted on `privacy_request` and tried again by the job `privacy-requests` every 15 minutes, at most 7 days, then the alert `erase_failed`. The result on `privacy_request` holds sources and numbers, no contact, once it is finished. It leaves the old customer number, `email_key` and `phone_key` on `privacy_request`, so the way back can repeat the erasing.

"Not finished" is: `waiting_for_payment`, `payment_expired`, `received`, `preparing`, `ready`, `cancel_requested`, or a `refund_record` that is not `done` or `failed`. `not_picked_up` counts as finished, as today. `order-finished.ts` starts `release-waiting-requests` at `shop.order.picked_up`, `shop.order.ended` and `shop.refund.changed`.

A request from the site starts at `shop.privacy.confirmed` (P14): `privacy-confirmed.ts` starts `export-person` or `erase-person`. A second start finds the state on `privacy_request` and does nothing.

The data file is made from the same sources. HTML is one template without outside files; JSON has the same content. Staff download it at once. For a customer it is stored encrypted on `privacy_request` for 7 days. The mail `privacy_copy_ready` has a link of the kind `privacy` to `/mijn-gegevens/`; its button calls `POST /store/shop/privacy/file`. The link is not used up by a download, only by its end, and the limit "Site form" counts every try.

## Roles

| Address | Role | Confirm |
| --- | --- | --- |
| `POST /people/find`, `/people/export`, `GET /people/requests`, `/points`, `/reviews` | Staff | No |
| `POST /people/erase` | Staff | Yes |
| `POST /customers/:id`, `/password-link`, `/points`, `/sign-out`, `/address-block`, `/addresses`, `/orders`, `/addresses/:address` and its `DELETE` | Owner | Yes |
| `GET` and `POST /coupons`, `/coupons/:id`, `/coupons/:id/stop` | Owner | Changes: yes |
| `POST /reviews/:id` | Owner | No |

Searches go by `POST`, so a name or phone number is never in an address or a server log. "Admin personal data" (20 in 1 minute) counts for every search and opened person; "Admin interaction" (10 in 1 minute) for every change; "Staff password mail" (5 in 1 day) per customer.

## Limits and faults

| Fault | Handling |
| --- | --- |
| Lock of a customer not free | Correction: "Het puntensaldo wordt op dit moment bijgewerkt. Probeer het zo opnieuw." Night job: next night. Check: `points_skipped` |
| Expiry cannot be worked out | That customer is skipped, `points_failed`, the others go on |
| Code taken between question and confirming | Refused with the name of the code |
| Campaign made, promotion failed | The workflow's undo removes the campaign |
| Two people decide on one review | The second gets `changed_meanwhile` with the state of now |
| Person has hundreds of orders | Sources work per 100, with their place on `privacy_request` |
| Outside service down while erasing | See "Erasing" |

## Own code, and why

| Own code | Why |
| --- | --- |
| Pages "Punten", "Beoordelingen", "Klantgegevens" | Medusa has no points or reviews, and no search for guests without an address |
| List, blocks and form for coupons inside Medusa's page | The table "Medusa's own coupon screens" |
| `erase-person`, `export-person` | Medusa can delete a customer, but not a person: orders, notes, receipts and services stay |
| `check-order-points` | Medusa's Loyalty guide stores one total and has no proof that it is right |

## Contracts

[admin-api.md](../001-nextjs-shop/contracts/admin-api.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md), [data-model.md](../001-nextjs-shop/data-model.md) (`people`, `points`, `coupons`, `reviews`), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), [store-api.md](../001-nextjs-shop/contracts/store-api.md) (`POST /privacy`), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md).

The page where a customer opens the copy of their data is `/mijn-gegevens/` ([machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md#addresses-for-visitors)).

## Safety net per event

As in the [contract](../001-nextjs-shop/contracts/events-and-messages.md#when-a-listener-fails).

| Event | When its listener failed for good |
| --- | --- |
| The events of an order, for points | The first step of `expire-points` at 03:00, also when points never expire |
| `shop.privacy.confirmed`, and the ones that free a waiting request | `privacy-requests`, every 15 minutes, starts every confirmed request that did not start and every waiting one that is free |
| `shop.review.received` | `privacy-requests` raises `review_new` for a waiting review without it |

## Constitution check

- [x] Points exact: one service, one lock per customer, once by key, balance from the history.
- [x] Privacy: searches not in addresses, views logged, one list of sources, nothing of a person in the log.
- [x] Existing solutions first: table above.
- [x] Medusa's dashboard only, Medusa's components, Dutch, no red: removing uses a neutral button.
- [x] Nothing dropped: every row of the spec has a task.
- [x] Tests written, not run (C6, C7). Invented people only.
