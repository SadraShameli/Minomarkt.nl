# Implementation Plan: P21 Customers for Staff

**Spec**: [spec.md](spec.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Waits for**: P02, P03, P04; per task in [roadmap.md](../001-nextjs-shop/roadmap.md)

## Summary

Medusa's customers, promotions and dashboard do most of the work. We add what they do not have: points, a coupon's limits per person, reviews, guests without an address, and erasing across all modules.

## What is used first

| Need | Used | Source |
| --- | --- | --- |
| List and page of a customer | Medusa's own, with widgets | `@medusajs/dashboard` 2.25.5 has the zones `customer.details` and `customer.details.side` |
| Search | Medusa's `q` on customers: first and last name, email, phone, company are searchable | `@medusajs/customer` 2.25.5, `models/customer.js` |
| Changing a customer | `updateCustomersWorkflow` | `@medusajs/core-flows` 2.25.5 |
| Removing an account | `deleteCustomersWorkflow`, after an own step removed every sign-in identity of the customer through the Auth Module | Same. `removeCustomerAccountWorkflow` is not used: it removes only the first identity, and stops with "Auth identity not found" when there is none |
| Coupon | `createPromotionsWorkflow`, `updatePromotionsWorkflow`, `updatePromotionsStatusWorkflow`, `createCampaignsWorkflow`, `updateCampaignsWorkflow` | Same |
| Points | The points service with lots, `packages/money` | [P02](../003-money/plan.md) |
| Reviews | Pattern of Medusa's official Product Reviews guide | research.md |
| Pages | `defineRouteConfig`; `DataTable`, `ActionMenu`, `RouteDrawer`, `RouteFocusModal`, `Form`, `SectionRow` from `@medusajs/dashboard/components`; `Container`, `Heading`, `Tabs`, `Badge`, `Input`, `Textarea`, `Switch`, `DatePicker`, `Prompt`, `Alert`, `toast` from `@medusajs/ui` | The package's own guide, `AGENTS.md`: public since 2.21.0 |
| Confirmations, roles, log, limits | `requireStaff`, `askConfirmation`, `logAction`, `LIMITS` | [P03](../004-access/plan.md) |
| Messages, alerts, job | `queueMessage`, `raiseAlert`, `defineJob`, `forgetReceiver` | [P04](../005-messages-base/plan.md) |
| Form for a coupon | react-hook-form and zod, which Medusa's dashboard uses too | Its `package.json` |

Medusa's own promotion pages stay readable for the owner, but writing goes through our page: Medusa's form has no minimum, no limit over account, email and phone, and would let someone set its own limits (M15).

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
│   ├── points/route.ts, coupons/route.ts, coupons/[id]/route.ts, coupons/[id]/stop/route.ts
│   └── reviews/route.ts, reviews/[id]/route.ts
├── api/rules/customers.ts
└── admin/
    ├── routes/{klantgegevens,kortingscodes,beoordelingen,punten}/page.tsx, parts next to it
    ├── widgets/customer-{points,dishes,messages,allergens,account}.tsx
    ├── lib/customers/api.ts
    └── i18n/customers.ts
shop/tests/browser/customers/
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

## Points

| Function or workflow | Does | Lock and key |
| --- | --- | --- |
| `correct-points` | Row `manual` with reason and person | `points:<customer>`; key is the confirmation |
| `expire-points` | Job at 03:00: for each customer with a balance, the points service says how much expired; one row `expired` | Same lock; key `expire:<customer>:<day>` |
| `check-order-points` | After `shop.order.received`, `picked_up`, `ended`, `shop.refund.changed`: asks the points service what the order should have booked and compares. Equal: nothing. Different: books with the key the money workflow would have used. Not possible: `points_failed`, `points_short`, `points_negative` or `points_skipped` | Same lock |

The rules stand once, in P02's service. `check-order-points` is a listener, so it may start twice and gives the same result. P02 books points inside its own workflows, such as `hand-over`; this check comes after each event and books nothing that is already right. So FR-015 has one place that shows it.

Nothing stores a balance. The list "Punten" adds up in PostgreSQL per customer, state `final`, on an index over customer and state.

## Coupons

| Our field | Where |
| --- | --- |
| Code, percentage or amount | Medusa promotion, standard, on the order's items, incl. VAT |
| From, until | Medusa campaign, one per coupon, without a budget |
| On or off | Promotion status `active` or `inactive` |
| Minimum, stands alone, per person, in total, welcome, note | `coupon_rule` |

`save-coupon` makes or changes both in one workflow with undo, under the lock `coupon:<promotion id>`; for a new one `coupon-code:<code>`. Medusa's own limits stay empty (M15). The amounts are calculated by `applyAmounts`, never by Medusa. A code is compared without capitals. The live coupon is moved by P30; for the local shop there is an invented one.

"Actief", "Gepland" and the rest are worked out in one function from status, dates and use, for the page and for Telegram.

## Reviews

`approve-review` takes a decision: `approved`, `refused` or `waiting`. `answer-review` saves or removes the answer. Both send `shop.dish.changed` for that dish, so the site and the average are fresh within a minute. The average is calculated by P11 from approved rows. "Echte koper" is filled when the review is sent (P11) and is only shown here.

`review-received.ts` listens to `shop.review.received` and raises `review_new`. A second start raises nothing new, because the key holds the review.

## Correcting an account

`correct-customer` runs under the lock `address:<email_key>` of P14 for a change of address: check that no account has it, change the customer, change the identity of the password sign-in, end sessions with `endSessions` of P14, close open links, queue `email_changed` to the old address. It also makes an account for a guest with an address, without a password, and queues `account_created_set_password`. That starts at the same `POST /customers/:id`, with the id of the customer record that Medusa keeps for such a guest. Medusa's own page already leaves the address of an account locked, and its address in the interface is replaced: it answers `needs_confirmation` and points here ([admin-api.md](../001-nextjs-shop/contracts/admin-api.md)).

## Erasing

`erase-person` is a list of sources, each one file with `find`, `export` and `erase`. A part that adds personal data adds a source, and a test compares the list with the tables.

| Source | Uses |
| --- | --- |
| account | All sign-in identities through the Auth Module, then `deleteCustomersWorkflow`; `endSessions` of P14 |
| people | profile, saved dishes, links, signups, stock alerts |
| orders | The Order Module directly. `updateOrderWorkflow` refuses a cancelled order (read in `update-order.d.ts`), and those must be erased too |
| order-extras | `order_note`, `order_record`: note, collector, measuring numbers |
| documents, prints | `forgetPerson` of [P18](../018-printing/plan.md) |
| points | Customer taken off the entries |
| reviews | Name and text emptied, state `refused` |
| requests | `findRequestsOfPerson`, `eraseRequestsOfPerson` of [P22](../022-requests/plan.md) |
| messages | `forgetReceiver` of P04 |
| telegram | `forget-card` of [P17](../017-telegram/plan.md) for each order |
| brevo | `forgetContact` of P22 |
| lettermint, algolia | Open in the contracts: no function is named yet that erases at these two. What this shop itself holds of them goes with `messages` and `order-extras` |
| medusa-guest | The customer record without an account |

Order of work: find, mail `privacy_erased` and wait until it was sent or has failed for good, outside services, own tables, account last, so a second start still finds the person. A source that fails is noted on `privacy_request` and tried again by the job `privacy-requests` every 15 minutes, at most 7 days, then the alert `erase_failed`. The result on `privacy_request` holds sources and numbers, no contact, once it is finished.

"Not finished" is: `waiting_for_payment`, `payment_expired`, `received`, `preparing`, `ready`, `cancel_requested`, or a `refund_record` that is not `done` or `failed`. `not_picked_up` counts as finished, as today. `order-finished.ts` starts `release-waiting-requests` at `shop.order.picked_up`, `shop.order.ended` and `shop.refund.changed`.

A request from the site starts at `shop.privacy.confirmed` (P14): `privacy-confirmed.ts` starts `export-person` or `erase-person`. A second start finds the state on `privacy_request` and does nothing.

The data file is made from the same sources. HTML is one template without outside files; JSON has the same content. Staff download it at once. For a customer it is stored encrypted for 7 days and opened by a link of the kind `privacy`, which ends with the file. The mail is `privacy_copy_ready`.

## Roles

| Address | Role | Confirm |
| --- | --- | --- |
| `POST /people/find`, `/people/export`, `GET /people/requests`, `/points`, `/reviews` | Staff | No |
| `POST /people/erase` | Staff | Yes |
| `POST /customers/:id`, `/password-link`, `/points`, `/sign-out`, `/address-block` | Owner | Yes |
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
| Pages "Kortingscodes", "Punten", "Beoordelingen", "Klantgegevens" | Medusa has no points, reviews or limits per person, and no search for guests without an address |
| `erase-person`, `export-person` | Medusa can delete a customer, but not a person: orders, notes, receipts and services stay |
| `check-order-points` | Medusa's Loyalty guide stores one total and has no proof that it is right |

## Contracts

[admin-api.md](../001-nextjs-shop/contracts/admin-api.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md), [data-model.md](../001-nextjs-shop/data-model.md) (`people`, `points`, `coupons`, `reviews`), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), [store-api.md](../001-nextjs-shop/contracts/store-api.md) (`POST /privacy`), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md).

**Open in the contracts:** the address where a customer opens the copy of their data.

## Constitution check

- [x] Points exact: one service, one lock per customer, once by key, balance from the history.
- [x] Privacy: searches not in addresses, views logged, one list of sources, nothing of a person in the log.
- [x] Existing solutions first: table above.
- [x] Medusa's dashboard only, Medusa's components, Dutch, no red: removing uses a neutral button.
- [x] Nothing dropped: every row of the spec has a task.
- [x] Tests written, not run (C6, C7). Invented people only.
