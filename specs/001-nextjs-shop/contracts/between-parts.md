# Contract: Between the Parts

What one part takes from another: the internal addresses, the reading functions that several screens share, and the functions that may be called before the other part is merged. Paths and names here are fixed. A part that needs something else asks the lead.

## Internal addresses

All need the header `x-site-key` and answer 404 without it. None is reachable from the internet. `/health` is Medusa's own.

| Address | On | Does | Part | Used by |
| --- | --- | --- | --- | --- |
| `GET /internal/alive` | Site, render | The program runs. Asks no database | P01 | Health check of the containers |
| `GET /internal/state` | Site, Medusa, render | Commit of the image; the mode (`ShopMode`); whether database and Redis answer: `{ commit, mode, database, redis }`. Render gives only commit and mode. It can take 5 seconds | P01 | P29 (release, watching) |
| `POST /internal/refresh` | Site | `{ all: true }`, `{ names }`, or `{ event, content }` of `shop.dish.changed` and `shop.settings.changed`, so only the site knows the cache names. Answers 204 | P06 | P06's subscriber in Medusa, P28 (`refresh-site`) |
| `GET /internal/photos` | Site | Photos by name, folder or number, with address and alternative text | P06 | Medusa, for `GET /admin/shop/photos` (P10, P28) |
| `POST /internal/clean-up` | Site | Removes old unknown addresses and used up jobs of Payload, earlier photos after 90 days, and passes on photos that Medusa missed. Answers `SiteCleanUp` of `shapes/site-clean-up.ts` | P06 | P29 |
| `GET /internal/addresses` | Site | All addresses of pages, dishes, packages, categories, tags, terms and redirects, and the welcome page while its offer is on | P25 | `proxy.ts`, through `answerFor` and `keepWelcomeVisit` (P12) |
| `POST /internal/addresses` | Site | One unknown address, to count it: `{ address }`, without what stands after `?` | P25 | `proxy.ts`, through `answerFor` |
| `POST /internal/moved` | Site | Old and new address of a dish, package, category, tag or term | P25 | P25's subscriber in Medusa |
| `GET /internal/search-pages` | Site | Page and article records for the search | P15 | P15 in Medusa |
| `GET /internal/menu-book` | Site | Title, address, category ids and hand-picked dish ids of the one block "Menu book" on the menu page; no categories means all of them. Or why there is none: no published page, no block, several blocks. `MenuBookAnswer` of `shapes/menu-book.ts` | P27 | P27 in Medusa |
| `GET /internal/menu-designs/:design` | Site | A menu design without the frame, for a picture or PDF | P24 | Render service |
| `POST /internal/staff/exchange` | Medusa | A code of the hand-over for the handle of the session. `ContentCodeInput`, answers `ContentHandle`, both in `shapes/content-staff.ts` | P03 | P06 |
| `POST /internal/staff/check` | Medusa | Is this person still on, with which role. `ContentHandle`, answers `ContentPerson` | P03 | P06, at every request of Payload |
| `GET` and `POST /internal/photos` | Medusa | Where a photo is used; starts `replace-photo` | P06 | P06 in Payload |
| `POST /internal/order-pass` | Medusa | A code of the owner's test order: does it still work, and until when | P28 | P13 |
| `POST /pdf`, `POST /image` | Render | From HTML or a path of the site itself, with paper size or pixels and scale. Waits for `data-ready`; `data-failed` gives an error with its text. HTML at most 10 MB, answer at most 40 MB, 20 seconds with the wait in the queue. `/pdf`: `{ html or path, paper: { widthMm, heightMm? } }`; `/image`: `{ html or path, size: { widthPx, heightPx? }, scale? }`, scale at most 4, at most 12,000 pixels per side after scaling. Without a height the file is as high as its content. Scripts run only in a path. Errors: `{ code, text }`, in `apps/render/src/schemas.ts` | P01 | P18, P19, P24 |

The worker loads no routes. Its state is the note that the job `worker-state` writes in Redis.

**Restarting the programs.** The site and the worker have no address for it, so it goes through a mark in Redis:

| Key | Written by | Holds |
| --- | --- | --- |
| `restart:wanted` | Workflow `restart` (P28) | JSON: `{ id, order: ["worker", "web", "medusa"] }`. Ends by itself after 10 minutes |
| `restart:started:<program>` | Every program at its start (P01) | The id it found at its start, empty without a mark. Written when the program answers its health address; removed just before it stops |
| `state:worker` | Job `worker-state` (P01), every minute, ends after 3 minutes | `{ commit, mode }` of the worker, because it has no routes |

**Settings of the error reports.** The key `settings:errors` holds the whole group `errors` as JSON. Medusa writes it at `shop.settings.changed`, and the job `worker-state` writes it again every minute (P29). Every program looks at it every 10 seconds, through `packages/observing`.

Every program looks every 10 seconds, in one file of P01, `infra/docker/restart-watch.ts`, which the start command of the image loads first. A program stops in the normal way when the mark is new to it **and** the program before it in the order has started with that id. The server in front starts it again. So never two stop at the same time, and commands such as `medusa exec` do not watch. When a program does not come back within 5 minutes, the next ones stay up and "Status" says so.

The other addresses: the site's calls to Medusa in [store-api.md](store-api.md), the dashboard in [admin-api.md](admin-api.md), and what the internet can reach in [machine-addresses.md](machine-addresses.md).

## Shared read functions

Dashboard, Telegram, reports and commands read only through these. Each gets `scope` (Medusa's container) as its first argument and returns a shape of [shared-types.md](shared-types.md). None checks a role: the caller did that. All paths are under `apps/medusa/src/`.

| Function | Part | File | Input | Output | Used by |
| --- | --- | --- | --- | --- | --- |
| `readBoard` | P16 | `workflows/staff-orders/read/board.ts` | Day, group, filter | Orders per time and per group, figures on top | Afhalen, Telegram, P28 |
| `findOrders` | P16 | `workflows/staff-orders/read/find-orders.ts` | Filters, page | `OrderForStaff` in short, total | Order list, Telegram, P28 |
| `readOrder` | P16 | `workflows/staff-orders/read/read-order.ts` | Order id or visible number | `OrderForStaff` | Order page, Telegram card, P20 |
| `readPickupDays`, `readPickupDay`, `readFreeTimes`, `readClosings` | P16 | `workflows/staff-orders/read/pickup-days.ts` | Days, or one day; order for a move | `PickupDay` with places, closings with reason and person | Afhalen, Telegram, P28 |
| `readToTell` | P16 | `workflows/staff-orders/read/to-tell.ts` | Day | Orders whose customer must still hear of a closed day | Afhalen |
| `readAvailability` | P10 | `workflows/catalogue/read/read-availability.ts` | Search words, or one id | What is off with person and time; one item with its state | Beschikbaarheid, Telegram, P19, P28 |
| `readPrinting` | P18 | `workflows/printing/read/printing.ts` | Order or none, state | Stations and jobs | Bonnen, order page, Telegram, P28 |
| `readStaffFigures` | P19 | `workflows/reports/read/staff-figures.ts` | Period, comparison | `ReportView` | Cijfers, Telegram, files |
| `readOwnerFigures` | P19 | `workflows/reports/read/owner-figures.ts` | Day, week or month | `ReportView` | Cijfers, Telegram, job |
| `readMorningReport`, `readEveningReport` | P19 | `workflows/reports/read/morning.ts`, `evening.ts` | Moment | `ReportView` | Jobs, Telegram, Cijfers |
| `readPointsFigures`, `readDeposits`, `readPreorders`, `readReviewFigures` | P19 | `workflows/reports/read/points.ts`, `deposits.ts`, `preorders.ts`, `reviews.ts` | Period, category | `ReportView`. For points the same file also has `readPointsFacts`: the same figures with the id of each customer, for the buttons in Telegram | Cijfers, Telegram, P28 |
| `readStandardReport`, `readTax`, `compareWithMollie` | P19 | `workflows/reports/read/standard/`, `tax.ts`, `mollie.ts` | Name, period, sorting | `ReportView` | Cijfers, Btw, files |
| `findPeople`, `readPerson`, `readPersonOrders`, `readPointsHistory` | P21 | `workflows/customers/read/find-people.ts`, `person.ts`, `person-orders.ts`, `points-history.ts` | Words; customer id or guest key; page | `PersonForStaff`, orders, entries | Klantgegevens, widgets, Telegram, P28 |
| `readCoupons` | P21 | `workflows/customers/read/coupons.ts` | State, page | Coupons with state and use | Kortingscodes, Telegram, P28 |
| `readSearchWords` | P19 | `workflows/reports/read/search-words.ts` | Period of 1 to 90 days | `ReportView`: words searched most, and words without a result | Cijfers, files |
| `readRequests` | P22 | `workflows/requests/read-requests.ts` | View, form, period, words, page | `RequestForStaff` | Aanvragen, Telegram, P28 |
| `readStaff`, `readLog` | P28 | `modules/staff/overview.ts`, `log-overview.ts` | Filters, page | Staff with accounts; rows of the log | Medewerkers, Logboek, Telegram |
| `readStatus` | P28 | `modules/system/status/collect.ts` | None | Jobs, chats, printers, connections | Status, Telegram |
| `readMessages`, `readMessagesOfOrder`, `readJobs` | P04 | `workflows/messages/message-overview.ts` | `(scope, state, { from, until }, { place? })`; `(scope, orderId)`; `(scope)` | `{ messages, counts }`: at most 200 messages with kind, Dutch label, channel, place, time, result and `canTryAgain`, and the numbers per channel and state in the period. Place `dashboard` with state `sent` gives the alerts. Per order only what went to the customer. Never a receiver or the text of a link. Per job its times, last run and last good run, also one that never ran | P16, P20, P21, P28 |
| `connectionState` | P27 | `lib/google/connection.ts` | None | State per permission of Google | P28 |
| `readSearchList` | P15 | `workflows/search/read-search-list.ts` | None | Name of the Algolia list in use, kept for 60 seconds | P03 (`GET /settings`), P26 |

These read for one screen or one customer and are not shared. They have other names, so nobody takes the wrong one:

| Function | Part | Gives |
| --- | --- | --- |
| `readCart` | P02 | Medusa's cart with our rows, for the calculation |
| `readCartView` | P12 | `CartView` for the site |
| `readOrderView` | P13 | `OrderView` for a customer |
| `readOrderMoney` | P02 | Paid, refunded, charged back, waiting, left to refund |
| `lineAllergens` | P11 | Allergens per line, used by `readOrder` of P16 and by `readOrderView` |

These readers get `scope` first, join modules and yet stand in a module, because their path is fixed here or in a plan: `modules/orders/paid-before.ts`, `modules/staff/overview.ts`, `modules/staff/log-overview.ts`, `modules/staff/access/print-station.ts`, `modules/staff/access/telegram-person.ts`, `modules/system/status/chats.ts` and `modules/system/status/printers.ts`. `shop/lint/crossed-border.ts` names them. No service of a module calls them, and no reader is added.

## Calls to a part that is not merged yet

Import by path and name, and go on. Nothing is type checked before the final round, so no part waits for these. A task starts when the exact tasks that it waits for are merged into `nextjs-shop-build`. Only the step from there to `nextjs-shop` waits for P02's last reading (P02-T062). Paths without a folder in front are under `apps/medusa/src/`.

### From P01

| Function | Path | Signature |
| --- | --- | --- |
| `mayLeave` | `packages/shared/src/mode.ts` | `(service, receiver?) => boolean`. Every call to the outside asks it first |

### From P02

| Function | Path | Signature |
| --- | --- | --- |
| `withOrderLock`, `withCartLock`, `underSmallLock` | `lib/locks.ts` | `withOrderLock(id, steps)` and `withCartLock(id, steps)` around the steps of a workflow; `underSmallLock(scope, SmallLock.<name>(...), work)` in a step. `SmallLock` makes every other name of [workflows.md](workflows.md#rules-for-every-workflow) |
| `lockedTransaction` | `lib/locked-transaction.ts` | `(scope, lock, repository, work)`: the small lock, and inside it the same lock in PostgreSQL for the one transaction that counts and writes. For everything that may be taken only once |
| `ShopProblem`, `readProblem` | `packages/shared/src/problems.ts`, `lib/problem.ts` | `throwProblem(code, values)`; `readProblem(error) => ShopProblem or null` |
| `personKeys` | `lib/person-key.ts` | `({ email?, phone? }) => { emailKey?, phoneKey? }`. Not in `packages/shared`, because its key is secret and the browser loads that package |
| `readVatClasses`, `writePriceChange`, `writeVersion` | `workflows/catalogue/read-vat-classes.ts`, `write-price-change.ts`, `write-version.ts` | The VAT class of dishes, and two steps for P10. No dish is published without a class: `requirePublishableDish` in `may-publish.ts` |
| Points service | `modules/points/service.ts` | `hold`, `finish`, `giveOrder`, `giveBack`, `earn`, `reverse`, `add`, `expire`, `readBalance`, `expiringBy`, `nextExpiry`. `scope` comes first in all that write, and each has a key: a moment that can come again needs a new key, such as one with the id of the state change. Held points change with `hold`, pending ones with `earn`. `giveOrder` and `finish` give `false` when nothing was there. Never call one inside its own small lock |
| Pickup service | `modules/pickup/service.ts`, `times.ts` | `take`, `keep`, `free`, `move`, `giveOrder`, `extend`; one function for days and times, for the list and for the check. `keep` takes the end of the hold away when the order is received. **Callers never wrap these functions in the day lock**: each takes `pickup:<day>` itself, in Redis and in PostgreSQL, and would wait for its own caller |
| `readDays` | `modules/pickup/service.ts` | `({ pickup, hours, onlyDay, leaveOut }) => Promise<OfferedDay[]>`: days with their free and full times. `leaveOut` is `{ cartId }`, `{ orderId }` or `null`: whose own booking does not count. Reads without a lock |
| `readState` | `modules/pickup/service.ts` | `({ pickup, hours, wanted, leaveOut }) => Promise<PickupTimeState>`: one time by its `TimeRule`: `Offered`, `Later`, `Payable` or `Any`. Reads without a lock; only `take` and `move` decide |
| `freeEnded` | `modules/pickup/service.ts` | `(scope, { cartId } or { orderId }) => Promise<Booking or null>`: frees the place only when its hold has ended, for the job; otherwise `null` |
| `openHoursOf` | `modules/pickup/times.ts` | `(day, { hours, otherDays }) => { opens, closes } or null`: the hours of one day, also of a day with other hours; `null` is closed |
| Coupon service | `modules/coupons/service.ts` | `take`, `giveOrder`, `use`, `giveBack`, `takeAgain`, `countUse(promotionId, person, cartId?) => { byPerson, inTotal }`. `use` goes from `held` to `used` when the order is received |
| `sendRefund` | `workflows/refunds/send-refund.ts` | The only function that sends money back. Its own run, never a step inside a cancel. Started only when no lock on the order is held |
| `takeAgain` | `workflows/payments/take-again.ts` | Place, stock, coupon and points once more, for paying again, another way of paying and a late payment |
| `readCustomerOrder` | `workflows/orders/read/customer-order.ts` (P13-T004) | `(scope, orderId) => Promise<CustomerOrder>`: `OrderView` with who collects, when it was paid, the private address and the address for ordering again. The one reading of an order for its page, mails and receipts (P13, P18, P20) |
| `calculateAmounts`, `divideAmount`, `refundAmounts`, `changeAmounts`, `moveAmounts` | `packages/money/src/` | Pure, whole cents |
| `coolingOff` | `packages/shared/src/cooling-off.ts` | `(lines) => { answer: CoolingOff, dishes }` |

### From P03

| Function | Path | Signature |
| --- | --- | --- |
| `requireStaff` | `modules/staff/access/require-staff.ts` | `(scope, auth, action?) => Promise<StaffPerson>`. Not signed in, removed or an old session: Medusa's own 401. `second_step_needed` without a second step, `not_allowed` for a wrong role, which it also writes in the log |
| `requireStaffSettingUp` | Same file | `(scope, auth) => Promise<StaffPerson>`. The same without the need for a second step, for the addresses under "Setting up" |
| `requireRole`, `hasRole` | Same file | `(scope, person, action, channel) => Promise<StaffPerson>`, writes a refusal in the log; `(person, role) => boolean` |
| `readTelegramPerson` | `modules/staff/access/telegram-person.ts` | `(scope, chatId, userId, bot)` gives `{ person, refusal }`, with `not_linked` or `chat_off` as refusal |
| `requireStation`, `requireOwnJob` | `modules/staff/access/print-station.ts` | `(scope, id, key) => Promise<{ id, name, paper }>`, or the same 401 for every reason; `(scope, stationId, jobId) => Promise<void>`, or `not_possible_now` |
| `isSameSecret` | `lib/same-secret.ts` | `(given, expected) => boolean`, in constant time. An empty secret is never the same |
| `requireCustomer` | `modules/people/access/require-customer.ts` | `(scope, auth) => Promise<{ customerId }>`. Compares the token with `sessions_valid_after` |
| `readCustomer` | `modules/people/access/require-customer.ts` | `(scope, auth) => Promise<{ customerId } or null>`, a session that ended elsewhere gives nobody. Only the middleware uses it, for the role below |
| `Access.GuestOrCustomer` | `api/rules/types.ts` | The role in the rule of every address under `/store/shop` that a guest and a customer both use. The route then finds the customer in `auth_context`, already checked, and nothing there for a guest or for a session that ended elsewhere. It calls neither `requireCustomer` nor `readCustomer` |
| `encryptText`, `decryptText` | `modules/system/settings/cipher.ts` | `(value) => string`; `(stored) => string`, throws when it cannot be read. Text only: a file goes in as base64 |
| `askConfirmation` | `modules/staff/access/confirm.ts` | `(scope, person, action, content, lines, { subject, orders? })`. Always ends with `needs_confirmation` |
| `useConfirmation`, `cancelConfirmation` | Same file | `(scope, person, code, { action, channel }) => Promise<unknown>`: the stored content, to be checked with a schema; `(scope, person, code, channel) => Promise<void>`. Both refuse with `confirmation_used`, `confirmation_expired` or `not_allowed`, and write it in the log |
| `logAction` | `workflows/access/log-action.ts` | Step: `{ person, channel, action, subject, result, details, key, title }`. `person` is the `Actor` of the workflow; the channel `site` writes nothing. `subject` is an id, order number or day, or null. `title` is the name of the dish or choice, only for `availability.set`, and only for the chat. `details` has only the fields of `LOG_DETAILS` in `modules/staff/access/log-details.ts`; another field stops the workflow. `changed: false` in it keeps the chat silent. Also queues the line in the topic "Log" (`staff_log`). When the workflow is undone it adds a row `failed` |
| `writeLog`, `writeRefused`, `logView`, `actorOf` | `modules/staff/access/log.ts` | Outside a workflow: `(scope, entry)`, with the fields of `logAction` without `title`; `(scope, person, { action, channel, details, subject })`; `(scope, { person, channel, screen, subject })`, one row in 10 minutes; `(staffPerson) => Actor` |
| `readSettings`, `readKey` | `modules/system/settings/read.ts` | `(group, { fresh? })`; `(group, name) => { ok, value }` or `{ ok: false, reason }`, with a reason of `KeyFault` in `row.ts` beside it. Every module may open these two files |
| `countAttempt`, `isReached` | `api/limits/count.ts` | `(limit, subject) => Promise<{ allowed, waitSeconds }>` |
| `useConfirmedAction`, `useStaff`, `OwnerOnly` | `admin/components/access/` | For dashboard screens |

`isSmsOn`, `isAddressSearchOn` and `readConfirmationWays` (mail and SMS of the confirmation) in `modules/system/settings/services-on.ts` are the only way to ask whether SMS and the address search work: a missing key counts as off, a key that cannot be read as on, with its alert (C45). `readSettings` and `readKey` need no container. They read with one small connection of their own, because a provider (Mollie, Lettermint, Bird, Algolia, statistics) lives in the container of its module and cannot reach our module `system` (read in `tax-provider.js` and `search/dist/loaders/providers.js`).

### From P04

| Function | Path | Signature |
| --- | --- | --- |
| `defineMessage`, `defineChatMessage`, `renderMail`, `MESSAGES`, `CHAT_MESSAGES` | `@minomarkt/emails` | A text function gets `(values, shop: ShopDetails)`, and `isStillUseful` gets `(values, present: PresentState)`; both types stand in `packages/emails/src/define.ts`. `ShopDetails` is saved with the message when it is queued. The registry is chosen by the channel, never by the kind alone |
| `queueMessage` | `workflows/messages/queue-message.ts` | Step: `{ kind, subject: { type, id }, values, key, dueAt?, receiver?, smsValues?, byHand? } => { id }`, `off` or `no_address`. Without `receiver` it goes to the address of the order or customer in `subject`, and a mail for the shop to its mailbox. `receiver` names another address, such as a new email address or that of a staff member; `null` means that there is none, and gives `no_address`. `smsValues` is needed for `order_confirmed`, `order_cancelled`, `order_unpaid` and `order_note`: the values of the SMS that goes out instead when there is no usable address, so nobody queues that SMS apart. The mail and that SMS each follow their own switch: `off` comes back when the one that fits the customer is off. `byHand: true` also sends a kind that is switched off, but never an SMS while SMS is off (`isSmsOn`). For a chat (`staff_log`, reports) `place` holds the id of our row in `telegram_chat`; a chat or bot that is off gives `off`. Twice in one workflow: give each its own name with `.config({ name })` |
| `raiseAlert`, `raiseAlertAlone` | `workflows/messages/raise-alert.ts` | Step: `(kind, subject: { type, id, event? }, values, { mailbox? })`; one row per place. `id` is the bare id of the order, dish or service. `event` tells two events of one subject apart, such as the id of the refund: without it the second alert is taken for the first. `values` must fit `ALERT_VALUES`, `alert` is added by itself. `mailbox` sends the mail to another address than `messages.shopMailbox`, for `mailbox_confirm`. `raiseAlertAlone` is the same as an own workflow, for use outside one |
| `defineJob` | `lib/jobs/run-job.ts` | `({ name, times, work })` |
| `listen` | `lib/listen.ts` | `(event, name, handler, { foundBy })` around every subscriber. `foundBy` is the job that finds the work when the listener failed for good, or `none` with the reason |
| `runJobOnce` | `lib/jobs/run-job.ts` | `(scope, name) => result`: one job once, also while all jobs are stopped. For the command `jobs run` of P28 |
| Fingerprints | `lib/outside-copy.ts` | Compare, note as sent, note as failed. `sendOutsideCopy` lets one sender at a time work on a subject; an event that comes meanwhile gives one more round, so newer content is never lost |
| Sender of an outside service | `outside-copies/<service>.ts`, one file per part | `defineOutsideCopy({ service, send, waits, maximumAge, findMissing?, late?, whenClosed? })`; P04 gives the function, the part the file. `send` gives `{ fingerprint, sentAt?, againAt? }`; everybody sends through `sendOutsideCopy(scope, sender, subject)`. `late: { after, tell }` runs once when it fails that long, and trying goes on. `whenClosed(scope, subject)` runs when it is given up. `findMissing(since, scope)` names the subjects that should have a row and have none |
| `forgetReceiver` | `workflows/messages/forget-receiver.ts` | Workflow: `({ email?, phone?, before? }) => { messages, notifications }`. Empties our own `message` rows and Medusa's notifications. Also closes messages that still wait, so `erase-person` calls it only when `privacy_erased` was sent or failed for good. It finds a person by address and number, not by name alone. **It asks nothing of Lettermint**: that has no call to delete a message, and removes the content by itself after 28 days. So the source `messages` counts as done when our own rows are empty |
| `releaseAddress` | `workflows/messages/release-address.ts` | Workflow, owner only: `({ actor, channel, email, customerId, key }) => 'released'`, `in_review` or `held_back`. With `in_review` Lettermint still looks at it, and the address stays blocked here too. Writes `customer.correct` in the log |
| `retryMessage` | `workflows/messages/retry-message.ts` | Workflow: `({ actor, channel, key, messageId }) => { state }`. Only for a message that failed; one that was sent gives `already_done`. Writes `message.retry` in the log |
| `useLive` | `admin/lib/live.ts` | `(kinds, keys, everyMs?) => { isConnected }`: reads the queries `keys` again at a change of one of `kinds`, and every 10 seconds by itself, or every `everyMs`. Such a query takes `...LIVE_QUERY` of `admin/lib/fresh.ts`, and `<OldContent query>` stands above what it shows. The kinds are `LiveKind` in `lib/live-change.ts`: `order`, `refund`, `settings`, `request`, `review`. All pages share one connection. A page puts `x-own-refresh: 1` on its own questions itself |
| `defineCommand`, `defineWork` | `scripts/shop-runner/define-command.ts` (P28-T030) | The default export of a file in `scripts/shop/`. Each work has `summary`, `input` (a strict zod object of the `name=value` words; loose words come as `words`), `changes`, `run`, and with `changes: true` also `test`. Role, personal data and confirmation follow from `action`; `needsConfirm` asks it without one |

### From other parts

| Function | Part | Path | Used by |
| --- | --- | --- | --- |
| `measure` | P05 | `apps/web/src/lib/measure.ts`: `(event: BrowserEvent) => void`. Keeps events until P26 connects it, and does nothing without consent. `connectMeasure(send)` in the same file connects it; `connectMeasure(null)` after a refusal drops the kept events and ignores new ones | P26 only |
| `orderPassWorks`, `useOrderPass` | P28 | `modules/system/order-pass.ts`: `(scope, code) => Promise<boolean>`; `useOrderPass` lets it work once and gives the used pass with its `staffId`, or `null`; `putOrderPassBack(scope, pass)` when the order failed after it, until the same moment as before | P02 (`place-order`), P13 |
| `startMeasuring`, `stopMeasuring`, `readMeasurements`, `removeMeasurement`, `measurementFile` | P29 | `packages/observing/src/measuring.ts`; `SpeedMeasurement` of shared-types.md | P28, P29's commands |
| `showMissingPart` | P05 | `apps/web/src/components/messages/messages.ts`: "Dit onderdeel kon niet worden geladen." with "Pagina vernieuwen", once per page | P11, P15, P26 |
| `PageBase` | P05 | `apps/web/src/components/frame/page-base.tsx` (P05-T035): everything both outer layouts share, see below | P05, P13 |
| `forgetMeasuring` | P26 | `apps/medusa/src/workflows/measuring/forget.ts`: `(orderIds)` removes the measuring values of these orders and the visitor token at Algolia | P21 |
| All functions per event, `openPrivatePage`, `algoliaMeasuring`, half a card in view | P26 | `apps/web/src/features/measuring/index.ts` (P26-T001, merged early) | P11 to P15, P22, P23 |
| `isPrivateAddress` | P26 | `apps/web/src/features/measuring/private-address.ts`: `(address) => boolean`. By its own path, so `proxy.ts` loads nothing else of that feature | `proxy.ts` |
| `checkPreviewCode` | P10 | `workflows/catalogue/preview-code.ts` | P11 |
| `makeLink`, `lookAtLink`, `useLink` | P14 | `modules/people/service.ts` | P11, P20, P22 |
| `useConsent`, `whenAllowed`, `allowMap` | P26 | `apps/web/src/features/consent/index.ts` | P13, P23 |
| `ShopMap` | P26 | `apps/web/src/components/map/` | P13, P23 |
| `OrderActions` | P11 defines, P12 fills | `apps/web/src/features/menu/order-actions.ts`; also `countOf`: the number of items in the whole cart, a package as one; and `piecesPerDish`: all pieces of each dish, also those in packages | P11, P12, P14, P15 |
| `choiceText` | P11 | `packages/shared/src/choices/choice-text.ts`: how a chosen answer is written, for cart, orders, receipts and mails | P12, P13, P18, P20 |
| `dish-text.ts` | P11 | `workflows/menu/dish-text.ts` (P11-T002): the text of a card | P27 |
| `searchSite` | P15 | `apps/web/src/features/search/server/index.ts` (P15-T008) | P11, P23 |
| `PickupStatus`, `orderState`, `OrderLines`, `OrderAmounts`, `OrderSteps`, `PayPart` | P13 | `features/pickup-status/index.ts`, `features/order/index.ts` | P11, P14, P23 |
| `readOrderingForVisitor` | P13 | `features/pickup-status` (P13-T029): may this visitor order; the lead gives it to `VisitorProvider` as `readOrdering` (L011) | P11 |
| `forPages` | P23 | `apps/web/src/content/page-fields.ts` (P23-T038): `(block, fields) => fields` with the help text per page, and without the fields that a page does not show | P11, P12, P22, P26 |
| `SignInCard`, `AccountFrame`, `accountAddress` | P14 | `features/account/index.ts` | P13 |
| `OrderAgainButton` | P14 | `features/order-again/index.ts` | P13, P14 |
| `endSessions` | P14 | `workflows/account/customer-token.ts`: `(customerId)` | P21 |
| `ReceiptLinks` | P18 | `features/receipt/index.ts` | P13, P14 |
| `document.content` | P18 | `modules/documents/models/document.ts`: the fixed fields of the receipt under the names of the shape `Receipt`, always with `number`, `madeOn`, `seller`, `rates` and `total` | P20 |
| `/afrekenen/order-received/<number>/bon/?key=&document=` | P18 | `apps/web/src/app/(site)/afrekenen/order-received/[number]/bon/route.ts`: passes `document` on to `GET /orders/:id/receipt` | P20 |
| `OrderMessages` | P20 | `apps/medusa/src/admin/components/order-messages.tsx`: `{ orderId }`, the section "Berichten" | P16 |
| `maySendPasswordLink` | P28 | `workflows/staff/may-send-password-link.ts`: `(scope, userId) => Promise<boolean>`; counts the limit "Staff password mail" | P20 |
| `removeLooseAddresses(scope, before?)` | P29 | `workflows/running/clean-up/addresses.ts`: removes addresses that no order or cart uses, made before that moment, without it older than 1 day. `erase-person` calls it with the moment of now, after it changed the orders and carts | P21 |
| `removeCarts(scope, cartIds)` | P29 | `workflows/running/clean-up/carts.ts`: removes carts with their addresses, holds and payment collections. The caller holds the lock of each cart | P21 |
| `forgetPerson` in both services, `clearOldContent` in the second | P18 | `modules/documents/service.ts`, `modules/printing/service.ts` | P21, P29 |
| `forget-card` | P17 | `workflows/telegram/forget-card.ts` | P21, P29 |
| `googleClient` | P27 | `lib/google/client.ts`: `(permission) => Promise<client>` or a refusal | P19 |
| `NewsletterForm`, `RequestForm`, `RequestStart` | P22 | `features/requests/index.ts` | P05, P23 |
| `findRequestsOfPerson`, `eraseRequestsOfPerson`, `forgetContact` | P22 | `workflows/requests/person-requests.ts`, `workflows/newsletter/forget-contact.ts` | P21 |
| `openPage` | P06 | `apps/web/src/server/page-password.ts` | P23 |
| `readSession`, `writeSession`, `clearSession` | P06 | `apps/web/src/server/session.ts` | P11 to P14 |
| `answerFor` | P25 | `apps/web/src/features/addresses/index.ts`: `(request)` | `proxy.ts` (lead) |

Files under `features/` without a folder in front are in `apps/web/src/`.

### Fixed paths inside a feature

A feature uses another feature through its `index.ts`. Only these files are also used by their own path, because the `index.ts` would pull server code into the browser, or code that a page does not need. The linter knows the same list: `OPEN_TO_FEATURES` in `shop/lint/crossed-border.ts`.

| Path under `features/` | Why not through `index.ts` |
| --- | --- |
| `account/frame/sections` | Only addresses; the index also has the frame of the account, which runs on the server |
| `cart/cart-answer` | Only the shape of an answer, also for the server |
| `cart/server/{cart-actions,cart-calls,cart-cookie,join-cart,load-cart}` | Run on the server; the index is for the browser |
| `checkout/{checkout-parts,place-order,steps-done,summary-dishes}` | The checkout has no index: the pay page uses these four, each without the rest |
| `consent/{choice,consent,write-cookie}` | Used by the first script and by `measuring`; the index also has the notice, which uses `measuring` itself |
| `measuring/private-address` | `proxy.ts` and small files load nothing else of measuring |
| `menu-designs/menu/load-designs` | Runs on the server |
| `menu/{direct-order-field,order-actions}` | Only names and shapes, without the cards of the menu |
| `order-again/{message-cookie,order-again-messages}` | The sign-in pages show only the messages, without the button and its actions |
| `order/order-buttons`, `order/pay/{card-settings,pay-address}` | Run on the server; the index is for the browser |
| `pickup-status/{order-hint,pass-cookie}` | A text without the screen part, and a cookie that only the server reads |
| `search/server` | Runs on the server |

### Fixed paths into a feature

A feature is used through its `index.ts`. These files are used by their own path, because the index would load server code in the browser, or a heavy screen on every page. `shop/lint/crossed-border.ts` holds the same list.

| Path under `features/` | Used by | Why not the index |
| --- | --- | --- |
| `account/account-dashboard`, `cart/page/cart-screen`, `cart/welcome/welcome-screen`, `checkout/checkout-screen`, `menu/card`, `menu/catalogue/catalogue-screen`, `menu-designs/board/board-page` | The block of that screen | A whole screen, needed on one page |
| `cart/server/cart-cookie`, `cart/server/load-cart`, `menu/catalogue/read-catalogue`, `dish/page/page-facts`, `menu-designs/menu/load-designs` | Blocks | Server code; the index is loaded in the browser |
| `menu/catalogue/catalogue-trail`, `menu/catalogue/selection`, `menu/catalogue/term-texts`, `menu-designs/words`, `order/pay/ways-to-pay`, `pickup-status/order-hint` | Blocks and views | Plain functions and texts, without the screens beside them |
| `search/content/page-records` | `server/content.ts`, `content/plugins/search.ts`, `app/sitemap.ts` | Payload loads it, outside a page |
| `cart/welcome/keep-visit`, `measuring/private-address`, `consent/choice` | `proxy.ts`, `lib/checkout-policy.ts` | Runs before every page |
| `error-reports/early-errors`, `report-request-error`, `source-maps`, `start-server` | `instrumentation-client.ts`, `instrumentation.ts`, `next.config.ts` | Runs before the site itself |

### Places in the site's frame

The site has two outer layouts: `app/(site)/layout.tsx` (P05) and `app/(checkout)/layout.tsx` (P13). Both put their content inside **one** shared component, `PageBase` of P05. It holds the language, theme and fonts; the place `early` as the first script of the head, so Tag Manager always starts with every choice refused; the place `providers` around everything; the messages; and the places `messagesFromCart` and `consent`. So the checkout has the same cart, coupon, points and cookie choice as the rest, and one line in `slots.tsx` reaches both.

`app/(site)/slots.tsx` starts with every place empty (P05). After that the lead puts one line per part in it. An empty place leaves a working page.

| Place | Filled by |
| --- | --- |
| `early`, first script in the head, also in the checkout | P26 (`EarlyScript`) |
| `providers`, around all pages, also the checkout | P11 (visitor), P12 (cart) |
| `search` | P15 |
| `cartCount`, `messagesFromCart` | P12 |
| `account` | P14 |
| `newsletterForm` | P22 |
| `menuSections` | P24 |
| `orderWindow` | P11 |
| `consent`, also in the checkout | P26 |

## Who builds what in Medusa

Tables are all made by P02 in the first merge. After that a module's service belongs to the part in this table; a new column stays P02's work and goes through the lead.

| Module | Service | Module | Service |
| --- | --- | --- | --- |
| `dish`, `choices`, `packages` | P10 | `people` | P14 |
| `pickup`, `coupons`, `points`, `orders`, `payments`, `ledger` | P02 | `reviews` | P21 |
| `documents`, `printing` | P18 | `requests` | P22 |
| `staff` | P03 | `telegram` | P17 |
| `system` | P03 for settings, P04 for messages and jobs | | |

| Provider | Part |
| --- | --- |
| `mollie`, `vat` | P02 |
| `lettermint`, `bird`, `telegram-chat` | P04 |
| `old-password`, `sign-in-link` | P14 |
| `algolia` | P15 |
| `google-analytics` | P26 |

Region, tax region, pickup way, stock location, sales channel, publishable key and the hidden products "Keuzes" and "Statiegeld" are made once in every shop by `migration-scripts/shop-base.ts` of P02, also on the live server. The local start data does not make them again.
