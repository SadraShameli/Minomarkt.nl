# Plan P16: Orders for Staff

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

Facts about Medusa were read in the source of 2.25.5 (`@medusajs/dashboard`, `ui` 4.3.12, `core-flows`, `settings`, `framework`, `order`). Nothing was run (C37).

## What is used first

| Need | Used | Read in the source |
| --- | --- | --- |
| Pages, widgets | Medusa's admin extensions: `defineRouteConfig`, `defineWidgetConfig` with a fixed `id` | `admin-sdk` |
| Order page and list | Medusa's own pages, with widgets in their zones and Medusa's layout settings to hide sections | `order-detail.tsx` and `order-list.tsx`: every section is a `LayoutComposer.Entry` with an id, on the list `OrderListTable`; a saved layout can hide it (`layout-composer/entries.ts`, `hidden`) |
| Table with search, filters, pages and choosing rows | `DataTable` of `@medusajs/dashboard/components`; `CommandBar` for one step on several orders | `exports/components.tsx`, `blocks/data-table` |
| Windows | `FocusModal` for a refund, `Drawer` for a move and contact details, `Prompt` for a confirmation | `@medusajs/ui` |
| Fields | `Form`, `Combobox`, `CurrencyInput`, `DatePicker`, `RadioGroup`, `Checkbox`, `Switch`, `Textarea` | Same |
| State, copy, waiting | `StatusBadge`, `Copy`, `Skeleton`, `InlineTip`, `toast` | Same |
| Reading and refreshing | TanStack Query, which the dashboard already runs on; `useLive` of P04 | `AGENTS.md` of the dashboard, plan of P04 |
| Finding orders by number, name, email and phone | Medusa's own `q` on orders | `models/order.js`, `models/address.js`: these fields are searchable; dishes are not |
| Export of orders | Not Medusa's: its export writes a file with names to a place that anyone can open, so P03 closes it. P19 makes the order export; the list here has a button that opens it | `order-list-table.tsx`, `workflow-engine` export steps, review 5 number 8 |

**No red (C27).** `Prompt` is "danger" and red unless told otherwise, so ours always get `variant="confirmation"`. Refusals use `toast.warning` and `InlineTip` with the variant "warning", never `toast.error` or a red badge. Badge colours: received blue, preparing orange, ready green, "not picked up" and "cancel requested" orange, all others grey.

## Files

All under `shop/apps/medusa/src/`, tests next to the code.

```text
api/rules/staff-orders.ts                       this part's rows for ADMIN_RULES, and what is hidden on the order page
api/admin/shop/
├── board/route.ts                              GET
├── orders/route.ts                             POST  enter
├── orders/search/route.ts                      GET
├── orders/hand-over/route.ts                   POST
├── orders/{steps,cancel}/route.ts              POST  one step, or cancelling, for several orders
├── orders/[id]/route.ts                        GET   OrderForStaff
├── orders/[id]/{step,correct-step,delay,move,notes,cancel}/route.ts       POST
├── orders/[id]/refund/route.ts, refund/preview/route.ts      POST
├── orders/[id]/change/route.ts, change/preview/route.ts      POST
├── orders/menu/route.ts                        GET   dishes, choices, packages for entering
└── pickup/days/route.ts, [day]/route.ts, [day]/close/route.ts, [day]/reopen/route.ts
api/admin/orders/[id]/cancel/route.ts           replaces Medusa's
api/admin/payments/[id]/refund/route.ts         replaces Medusa's
workflows/staff-orders/
├── add-note.ts
└── read/{board,read-order,history,find-orders,pickup-days,to-tell}.ts      the shared read functions
admin/routes/afhalen/page.tsx                   with board/, days/ and hand-over/ beside it
admin/routes/bestelling-invoeren/page.tsx
admin/routes/bestelling-invoeren/[id]/page.tsx  change
admin/widgets/order-{status,amounts,payments,customer,notes,history}.tsx
admin/widgets/order-messages-place.tsx          puts the section of P20 on the page
admin/widgets/order-search.tsx                  zone order.list: search and list, in the place of Medusa's table
admin/components/orders/                        order-card, order-actions, state-badge, move-drawer,
                                                contact-drawer, correct-step, several-orders,
                                                refund-modal/, order-form/, change-compare
admin/lib/orders/                               api.ts, query-keys.ts, actions-per-state.ts
admin/i18n/orders.ts
shop/tests/e2e/staff-orders/
```

## Which contract gives what

| This part uses | From |
| --- | --- |
| `cancel-order`, `refund-order`, `refund-by-hand`, `change-order`, `enter-order`, `change-contact`, all of "Order steps" | P02, [workflows.md](../001-nextjs-shop/contracts/workflows.md) |
| `ORDER_STEPS`, `OrderState`, `PayState`, `OrderForStaff`, `RefundPreview`, `ChangePreview`, `PickupDay`, `Amounts`, `LineChoices`, `ShopProblem` | P02, [shared-types.md](../001-nextjs-shop/contracts/shared-types.md) |
| `requireStaff`, `ADMIN_RULES`, `askConfirmation`, `useConfirmedAction`, `OwnerOnly`, action log, layout per role | P03, [its plan](../004-access/plan.md) and [admin-api.md](../001-nextjs-shop/contracts/admin-api.md) |
| `shop.order.*` and `shop.refund.changed`, `useLive`, `readMessagesOfOrder` | P02 and P04, [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) |
| `lineAllergens`: the allergens of each line, dish and choices together | P11, `workflows/menu/line-allergens.ts` |
| `readPrinting` for the section with prints; `OrderMessages` for the section with messages | P18, P20 |

The one workflow this part makes is `add-note`. The hours of a day (`/pickup/days/:day/hours`, `set-day-hours`) and the switch for online ordering are P28's.

Telegram (P17) reads through the same functions as this dashboard. They are exported under the names of [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#shared-read-functions), each with `scope` as its first argument: `readBoard` (`board.ts`), `findOrders` (`find-orders.ts`), `readOrder` (`read-order.ts`), `readPickupDays`, `readPickupDay`, `readFreeTimes` and `readClosings` (`pickup-days.ts`) and `readToTell` (`to-tell.ts`). None checks a role: the caller did that.

## How a button works

One way for all, so no screen has a rule of its own:

1. `actions-per-state.ts` gives the buttons for a state and a role. It asks `ORDER_STEPS` for steps, and holds only what is no step: delay, move, change, contact, refund, note. The table in the spec is its test.
2. The button sends the action with what the person saw: `seenState`, and `seenStart` for a delay or move. The server compares inside the lock. A step that was done gives `already_done` with person and time; a state from which the action is not possible gives `not_possible_now` with that state; another state from which it still is possible gives `changed_meanwhile` with that state, person and time of the change; another pickup time gives `changed_meanwhile` with the new pickup time in `at` and no person.
3. An action that needs a confirmation is first sent without a code. The answer is `needs_confirmation` with a code, the end time and the lines to show, made by the server. P03's `useConfirmedAction` shows them. The second call has only the code: what was stored is what runs. The workflow compares again under the lock. A refund and a change have their own window, which shows the preview and sends the same code.
4. The answer replaces the order in the query cache; the live connection refreshes other screens. There is no optimistic change: a step is shown when the server says so.

| Refusal | On screen |
| --- | --- |
| `already_done` | Neutral message with person and time; the card is refreshed |
| `not_possible_now`, `changed_meanwhile` | Warning with the current state or time; refreshed |
| `time_full`, `time_not_offered`, `day_closed` | In the window at the time, the window stays open |
| `refund_too_much` | At the field, with what is left |
| `refund_waiting` | Not a fault: state "Wacht op Mollie" with the time |
| `refund_refused`, `payment_unanswered` | Warning, with "Opnieuw proberen" and "Zelf vastleggen" |
| `confirmation_used`, `confirmation_expired` | The window opens again with fresh figures |
| `not_allowed` | "Hiervoor heb je eigenaarsrechten nodig" |
| `busy` | "Deze bestelling wordt net bijgewerkt. Probeer het zo opnieuw." |

## Reading

`OrderForStaff` is put together in one function, `readOrder`, for this page, the board and Telegram's card (P17). It reads Medusa's order through Query and the own tables through their modules. Each line has its allergens from `lineAllergens` of P11, also for a dish inside a package, with "niet gecontroleerd" when nobody checked them. Amounts come only from `order_line_amount` and `amount_row`, never from Medusa's totals, so an old order shows the cents of that time.

`history.ts` joins what already exists and stores nothing itself: `order_state_change`, `order_note`, `action_log`, `mollie_payment`, `refund_record`, `chargeback`, `points_entry`, `coupon_use`, `message`, `print_job_event`. So the note "23 punten gespaard" that today stands at the order comes back as a line of the history. A move writes its old and new time in the details of the action log.

**Search.** Each filter gives a set of order ids and the sets are cut with each other: `q` and the date of ordering through Medusa's order module; a phone number also in its other spelling (06 and +31) through `libphonenumber-js`; dish through the saved name in `order_line_amount`; pickup day and time through `pickup_booking`; state through `order_record`; payment through module `payments`. Without a filter it shows all orders, newest first, with pages.

**The list of orders.** Medusa's own table is hidden with the layout of `order.list` and ours stands in its place, made with Medusa's `DataTable`. Two reasons, read in `order-list-table.tsx` and `useOrderTableColumns`: the export button is inside the table and cannot be hidden by itself, and the columns show "not paid" and "not fulfilled", which do not match our states. Columns: number, ordered at, pickup time, name, state, payment state, total, mark for a note. The rows can be ticked for "Several orders at once".

**What the customer avoids.** `readOrder` reads the saved allergens of `customer_profile` and compares them with `lineAllergens` per line. They are health data: the answer holds them only for an order that is not finished, and opening it writes `person.view`.

**Money rows that are not a normal refund.** `readOrderMoney` of P02 says per refund whether it belongs to the order or to the difference of a change, and which payments were sent back by themselves. The screen shows those apart and never adds them up itself.

**Customers still to be told.** For a closed day the list holds the orders booked on it and those that were moved away from it after it closed. An order is "told" when, after that last change, a message about the time reached the customer or a staff note was written. "Klant ingelicht" writes such a note. No extra table or field.

## Hiding Medusa's sections

Medusa's table `layout_configuration` allows one default per page, not one per role. P03 therefore answers `GET /admin/layouts/:zone/configuration` itself, per role, and lets no one save another one. This part gives P03 its list for `order.details` through its own rules file: what is hidden, for both roles, and the order of the widgets. Our widgets themselves decide which buttons a role sees.

Hidden on `order.list`: `OrderListTable`. Hidden on `order.details`: `OrderActiveEditSection`, `ActiveOrderClaimSection`, `ActiveOrderExchangeSection`, `ActiveOrderReturnSection`, `OrderGeneralSection`, `OrderSummarySection`, `OrderPaymentSection`, `OrderFulfillmentSection`, `OrderCustomerSection`, `OrderActivitySection`, and the metadata and JSON entries. Each has buttons that ADMIN_RULES refuses, or shows Medusa's states next to ours. P18's section is an own widget file. P20's is a component; `order-messages-place.tsx` only puts it in the zone.

**Medusa's own addresses.** A route of ours at the same address replaces Medusa's: `routes-loader.js` keeps the route that was registered last, and the file must have the same parameter name, `[id]`. The buttons that call them are hidden. Medusa's addresses for fulfilments stay closed: no button of ours needs them. The two routes start nothing without our confirmation: without a code they answer `needs_confirmation` with a text that points to our button, so M11 holds also for someone who calls the address by hand. Each row for a replaced address opens in the same merge as its route.

**Places of the widgets.** Only the plain zone names: state with next steps, amounts, history and messages in `order.details`; pickup time, payments, customer and notes in `order.details.side`; the search in `order.list`. Medusa 2.25.5 takes the endings `.before` and `.after` off and ignores them, so the order of the widgets stands in the layout per role.

## Putting a step back

The workflow `correct-step` is P02's. What Medusa can and cannot undo was read in 2.25.5:

| Step back | Medusa | So |
| --- | --- | --- |
| Preparing to received | Knows neither state | Only our state |
| Ready to preparing | `cancelOrderFulfillmentWorkflow` cancels the fulfilment, puts the stock back and makes the reservation again | Used, with `free-choice-stock` and `hold-choice-stock` next to it. At the next "ready" a new fulfilment is made |
| Picked up to ready | `updateFulfillmentWorkflow` with `delivered_at: null`. Without that `canCancelFulfillmentOrThrow` refuses every later cancel. The number `delivered` on the order lines and a recorded cash payment cannot be taken back | Our state goes back, the cash is marked as taken back in `cash_payment`, points are pending again |

The rules and what happens at the next "picked up" stand in [money-rules.md](../001-nextjs-shop/money-rules.md#order-states), "Putting a wrong step right". After the correction the order can be cancelled as always. When money was already given back for a cash order, the step back is refused with `not_possible_now`, and the screen points to "Terugbetalen". Our state is the one that every screen, report and job reads.

## Several orders at once

One address for steps (`POST /orders/steps`) and one for cancelling (`POST /orders/cancel`). Handing over keeps its own address. Each first answers `needs_confirmation` with the lines of the spec, made by the server. After the confirmation the route runs the workflow of each order, one after the other, with a key of the confirmation and the order. A code works once, so a repeated confirmation does nothing twice and answers `confirmation_used`. A stop halfway leaves the rest untouched: ticking the same orders again names what was done, by whom and when, and asks only about the ones that are left. The log gets one row per order.

## Own code, and why

| Own code | Why nothing existing does it |
| --- | --- |
| Board per pickup time | Medusa has no pickup board (overall plan, "Own code"). Medusa's restaurant example gives the live updates and state names, no times or places |
| Order page sections | Medusa shows recalculated totals, no VAT per refund, no pickup time and other states |
| Refund window | Medusa's form asks an amount and a note. FR-047 asks VAT, points and stock before confirming |
| Form for entering and changing | Medusa's draft orders are refused in the contract: no pickup time, coupon use or points, and not translated |
| List and search on dish, pickup time and our state | Not searchable in Medusa's order list, which also shows other states and an export that is closed |
| Putting a step back, and one step for several orders | Medusa has no action for either. Today WooCommerce has both |

No package is added.

## Limits and faults

| Limit or fault | Handled by |
| --- | --- |
| Limits on staff actions and personal data | "Admin interaction" and "Admin personal data", 10 and 20 a minute, belong to P03 and cover all addresses here. The refresh that a page makes by itself is not counted under "Admin personal data" |
| Note 1,000, reason of closing 120, reason of refund 200 characters | Schemas in `packages/shared`, counted in the field |
| A form with many dishes | The server checks the same limits as the site; `too_many_items` and the others show at the line |
| Mollie does not answer during a refund | The workflow leaves the row open; the screen shows "Aangevraagd" and the job asks Mollie |
| A page left open for days | The day changes at midnight Dutch time; the list is asked again |
| One bad order in the list | That card says "Deze bestelling kan niet worden getoond" with its number; the others stay |
| Server error | One general sentence, details in Sentry without personal data |

**The log stays free of personal data.** `log-action` gets the subject (order number), the states, the amount and the number of orders. The reason of a refund stands in `refund_record`; the text of a note and the typed reason of a step back stand in `order_note`, never in the log: a person could type a name there, and a note can be erased. `correct-step` writes its row in `order_state_change` with an empty reason. The fixed reason `undone` is only for a workflow that was taken back after a fault: the history leaves out that row and the step before it. `writeNote` writes the reason of a step back after `correct-step` has finished, because it takes the order's lock itself.

Seeing names and phone numbers is personal data: `GET /board`, `/orders/search` and `/orders/:id` go through P03's log of views.

Keyboard: every window returns the focus to its button, a refreshed list never moves the focus, and new orders are announced to a screen reader once.

## Settled with the lead

All ten points of this part are in the contracts now.

| Point | Answer |
| --- | --- |
| Addresses for one order, the days and the dishes to choose from | In [admin-api.md](../001-nextjs-shop/contracts/admin-api.md#more-addresses) |
| Names of the shared read functions | In [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#shared-read-functions) |
| Medusa's own cancel and refund button | They start nothing without our confirmation |
| Hidden sections on the order page | The ten above, for both roles |
| States in which an order may be changed | `waiting_for_payment`, `received` and `preparing` |
| `add-note` | Made here, in workflows.md |
| Entering an order while online ordering is stopped | The owner may |
| Place of the list and search | `order.list`, with Medusa's own table hidden |
| The page's own refresh | Not counted under "Admin personal data" |
| "Berichten" of P20 | T020 waits for P20-T015 |

## Constraints

| Constraint | Kept by |
| --- | --- |
| C1 | Every line of the spec's table is in a task; no smaller version is named |
| C2 to C4 | "What is used first" and "Own code" |
| C5, C25 | Only Medusa's extension system and components, inside its dashboard |
| C6, C7, C37 | Tests are written in the task of their code; no task runs anything |
| C14 | Dashboard and Telegram share the workflows and `OrderForStaff` |
| C19 | Refund, enter and change have the role owner in `api/rules/staff-orders.ts` and no Telegram button |
| C27 | Dutch, no red, invented data in tests |
| C33 | The screen only shows what `settle-payment` did |
