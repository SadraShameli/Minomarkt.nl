# Plan P04: Messages Base

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

**Follows**: [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md) ("Rules for every workflow"), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#from-p04), [data-model.md](../001-nextjs-shop/data-model.md) (`system`), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [admin-api.md](../001-nextjs-shop/contracts/admin-api.md), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md), rule M12.

## What is used first

Versions are those of [research.md](../001-nextjs-shop/research.md), section 5. The behaviour below was read in the published packages on 26 December 2026; nothing was run (C37).

| Need | Existing solution | Read in |
| --- | --- | --- |
| Sending through a provider, with a unique key | Medusa's Notification Module, one provider per channel | `@medusajs/notification` 2.25.5, `notification-module-service.js` |
| Mail | `lettermint` 3.4.0: `emails.send` with `idempotencyKey`, `Webhook.verify`, `suppressions.delete`, `messages.list` | Package and [its documentation](https://lettermint.co/docs/platform/emails/idempotency) |
| SMS | Bird: `POST /v1/sms/messages` with `Idempotency-Key`, `GET /v1/sms/messages/{id}` | [Reference](https://bird.com/en-gb/docs/api/reference/create-sms-message), [events](https://bird.com/docs/guides/sms/events) |
| Alerts in Telegram | grammY with its auto-retry plugin | research.md, section 2 |
| Events | Medusa's `emitEventStep`: sends after the workflow is finished | Medusa core flows |
| Timed work | Medusa's scheduled jobs, worker only | [Documentation](https://docs.medusajs.com/learn/fundamentals/scheduled-jobs) |
| From worker to open dashboards | Medusa's workflow engine on Redis, `subscribe`, as in the official restaurant example | `@medusajs/workflow-engine-redis` 2.25.5, `workflow-orchestrator.js` |
| Notices of Medusa's own work in the dashboard | `@medusajs/notification-local` on the channel `feed`, kept as it is | `export-orders.js` |
| Watching the jobs | Uptime Kuma push monitors | research.md, section 4 |

## What the sources show, and what follows

| Fact | What we do |
| --- | --- |
| Medusa writes a notification as `pending`, sends, and then writes `success` or `failure`. With the same key it sends again only after `failure`. A row left on `pending` by a crash is skipped for ever, without an error | Before each try the worker reads the notification by its key. `success`: our row is closed. `pending` and older than our lease: set to `failure`, then sent again with the same key. The service has `updateNotifications` at run time, but its published type does not name it, so one small typed function holds that call |
| `createNotifications` returns an empty list when nothing had to be sent, also on a second try that succeeded | The result is always read again by key, never taken from the return value |
| A provider gets the notification without a typed key | We pass the key in `provider_data.key` |
| Medusa has a field `content` that is handed to the provider, while its table has no column for it | The finished mail goes in `content`, and `data` stays empty. So no link or address text stays behind in Medusa's table, except the receiver |
| Lettermint answers 409 in three cases: another body with that key, a request that is still busy, or an earlier 5xx with an unknown result | A 409 is not "sent" and not "failed". The provider looks for the message by its tag at Lettermint. Found: sent. Not found: the next try |
| Lettermint's reports are signed over the unchanged body, and the number of a report stays the same when it is sent again. Medusa reads the body first and does not keep it (`bodyparser.js`) | The rule of this address has `body: { preserveRawBody: true }` (P03). The route takes that raw body, checks with `Webhook.verify`, and saves the number |
| Lettermint keeps its own list of blocked addresses | Releasing an address also removes it there, with the team key |
| Bird answers 202 for "accepted". The real result comes later | The job asks for the state of each SMS until it is final, for at most 30 minutes. This needs no extra public address |
| Medusa loads every file in `src/jobs`, also in folders below it, and stops at the start when one has no `config`. Files that start with `_` and tests are skipped (`resource-files.js`, `job-loader.js`) | Helpers are in `src/lib/`, never in `jobs/` or `subscribers/` |
| The workflow engine passes a result to other containers only when the workflow has an asynchronous step | The workflow `announce` has exactly one step, marked `async` |

## Files

All under `shop/`. Files marked P02 or P03 are used, not made.

```text
apps/medusa/src/
├── modules/
│   ├── lettermint/            index.ts, service.ts, errors.ts
│   ├── bird/                  index.ts, service.ts, client.ts, schemas.ts
│   ├── telegram-chat/         index.ts, service.ts
│   └── system/                P02: tables; the service for messages and jobs is this part's
├── workflows/messages/        queue-message.ts, send-message.ts, channels.ts, backoff.ts,
│                              useful.ts, raise-alert.ts, block-address.ts, release-address.ts,
│                              forget-receiver.ts, message-overview.ts
├── workflows/live/            announce.ts
├── subscribers/messages/      message-queued.ts
├── subscribers/live/          announce.ts
├── jobs/                      messages.ts, outside-copies.ts
├── outside-copies/            one file per service, by the part of that service
├── scripts/                   run-daily-jobs.ts
├── lib/                       listen.ts, outside-copy.ts, jobs/run-job.ts, jobs/dutch-clock.ts, jobs/heartbeat.ts
├── api/admin/shop/live/       route.ts
├── api/mail-events/           route.ts
├── api/rules/                 live.ts, mail-events.ts
└── admin/lib/live.ts          hook for dashboard pages
packages/emails/src/           define.ts, render.tsx, registry.ts, messages/index.ts, chat/index.ts
```

`messages/index.ts` and `chat/index.ts` start as empty lists. From the merge of this part, P20 owns `packages/emails/src/messages/` and P17 owns `packages/emails/src/chat/`. No other part writes in them.

## `queueMessage`

A workflow step, so it runs inside the workflow that makes the change. Input: kind, subject (type and id), the values of the template, key, and, when it must wait, the moment. It does this:

1. Looks up the kind in the registry and checks the values with its schema. An unknown kind or a wrong value stops the workflow while building and testing; it can never be saved.
2. Reads if the kind is on. Off: no row, and the step returns `off`.
3. Chooses the channel (table below) and the receiver.
4. Writes the row with "nothing on conflict" on the unique key. A row that exists is returned unchanged.
5. The undo step removes the row if it was not sent.
6. After the outermost workflow the event `shop.message.queued` wakes the worker. The job `messages` is the safety net.

| Kind has | Customer has | Goes by |
| --- | --- | --- |
| Mail only | An address that is not blocked | Mail |
| Mail only | No address, or a blocked one | Nothing. The result `no_address` is on the row, so staff see on the order that nothing went out |
| A mail kind with an SMS kind "for guests without an address" (confirmation, cancelled) | An address that is not blocked | Mail |
| Same | No address, or a blocked one | SMS |
| A mail kind with an SMS kind "always" (ready) | Both | Mail and SMS: two kinds with two keys, so both go out |
| SMS only (delay) | A phone number | SMS |

Phone numbers are cleaned with `libphonenumber-js` from `packages/shared`.

## Sending

| Step | What |
| --- | --- |
| Take | One SQL statement raises the attempts, sets the next moment as a lease, and returns the row only to one worker |
| Check | Still useful? Each kind has a function `isStillUseful` that gets the present state of the subject. No: the row is closed as "not needed" |
| Check | Address blocked since? Then the channel is chosen again |
| Make | `render.tsx` makes subject, HTML and text from the saved values. Same values, same result |
| Send | Medusa's Notification Module with the key |
| Close | Sent at, number at the service, and the saved values are emptied |
| Fault | Error without personal data, next moment from `backoff.ts` |

| Attempt | After the one before | What it means at the services |
| --- | --- | --- |
| 1 | At once | |
| 2 to 5 | 1, 5, 30, 120 minutes | Within 3 hours, so Bird's key still protects |
| 6, the last | 12 hours | Within 24 hours, so Lettermint's key still protects. For SMS only when the service had clearly refused; otherwise it stays closed |

| Answer | Handling |
| --- | --- |
| Lettermint: no answer, 5xx, 429 | Next attempt. With 429 or 5xx and `retryAfter`, never earlier than that |
| No key filled in | Next attempt and the alert `keys_unreadable` at once |
| Lettermint: 401, 403 | Next attempt and the alert `keys_unreadable` at once |
| Lettermint: 422 | Wrong address: closed, staff see it. Anything else is our own fault: Sentry and `message_failed` |
| Lettermint: 409 | Look up by tag, see above |
| Bird: 422 `SMSInvalidRecipient` | Closed, alert `sms_failed`: call the customer |
| Bird: 402 | The credit is used up: alert `keys_unreadable` at once, next attempt |
| Bird: 409 `request_in_progress`, 503 `IdempotencyUnavailable` | Next attempt with the same key |
| Bird: 409 `idempotency_key_reuse` | Closed, alert `sms_failed`. Cannot happen while values are fixed |
| Bird later: `undelivered`, `failed`, `rejected`, `expired` | Alert `sms_failed`, once per message |
| Telegram: 429 | grammY's auto-retry waits as Telegram asks |
| Telegram: bot blocked or removed from a chat | Alert `bot_blocked` to the other chats, mailbox and dashboard; that chat is marked |

An alert about a failed alert would never end. So a failed alert gives no new alert: it is shown under "Status" and written to Sentry.

## Providers

| Provider | Channel | Holds |
| --- | --- | --- |
| `lettermint` | `email` | Sender name, reply address (the shop's mailbox), HTML and text, tags `kind` and `message`, open and click tracking off, headers of the template. The route is `transactional`; a kind may ask for the `broadcast` route (review request). Before each call it asks `packages/shared/src/mode.ts` (P01): `local` keeps the mail on the computer, `test` sends only to `TEST_RECEIVERS`, `live` to everyone |
| `bird` | `sms` | Host from the prefix of the key (`bk_eu1_` or `bk_us1_`), `category: transactional`, sender from the settings, `reference` with the number of the row, 10 seconds at most per call, answer checked with zod |
| `telegram-chat` | `telegram` | One message to one chat and topic, silent or not, with buttons. The one card per order that updates itself is P17's |

Bird and Telegram ask the same mode. Keys come through P03's `readKey` at each send, so a new key counts at once and without a restart. A provider never writes a key, address or phone number to the log.

## Blocked addresses

`POST /api/mail-events` accepts reports only with a genuine signature and answers within the 30 seconds that Lettermint waits: it saves and answers 200, the work follows in `block-address`. An unknown kind of report is accepted and ignored.

| Report | Effect |
| --- | --- |
| `message.hard_bounced`, `suppression.added` with `hard_bounce` | `blocked_address` with "does not exist" |
| `message.spam_complaint`, `suppression.added` with `spam_complaint` | `blocked_address` with "complaint" |
| `message.unsubscribed` | `message_refusal` for `review`. Order mail goes on |
| `message.failed`, `message.policy_rejected` | The message is shown as failed; alert `message_failed` |
| `message.suppressed` | Treated as a blocked address; an order message goes again by SMS when it has one |
| `suppression.removed` | The address is released here too |
| `webhook.test`, or `sandbox` is true | Nothing is blocked |

A blocked address of staff or of the shop's own mailbox gives `message_failed` in Telegram, because otherwise nobody would notice.

## Events, jobs and live

**Events.** `ShopEvent` in `packages/shared` names them. `listen(event, name, handler, { foundBy })` in `lib/listen.ts` wraps every subscriber: it checks the content with the schema, skips nothing silently, and lets an error reach Medusa's bus. That bus tries an event only once by itself, so the lead sets 5 attempts with a growing wait (L009). After the last one the job in the table ["When a listener fails"](../001-nextjs-shop/contracts/events-and-messages.md#when-a-listener-fails) finds the work. Every listener names its safety net in `foundBy`: the job, or `none` with the reason. The field is required, so a new listener without one does not compile. The handler gives the same result twice by a unique key or a fingerprint; `lib/outside-copy.ts` holds the fingerprint for outside services: compare, note as sent, note as failed.

**Outside services.** The job `outside-copies`, every 5 minutes, is this part's. It reads every file in `outside-copies/<service>.ts` and tries again what that service did not take. Such a file is made with `defineOutsideCopy({ service, send, waits, maximumAge })` from `lib/outside-copy.ts`: the sender, the waiting times and the greatest age. An optional `findMissing(since)` names the subjects that should have a row and have none, for a listener that failed for good. This part gives the function; P15 (`algolia`), P22 (`brevo`), P26 (`algolia_orders`, `google_analytics`) and P27 (`merchant`) make their own files, with the times of the table "`outside-copies`" in [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md#jobs). One service that fails does not stop the others. A row that is past its greatest age is closed with its error.

**Alerts.** `raiseAlert(kind, subject, values)` queues one row per place: chat, mailbox and dashboard, each with its place at the end of the contract's key, so one place never blocks another. The kinds, who raises them and the start value per place are the table [Alerts to staff](../001-nextjs-shop/contracts/events-and-messages.md#alerts-to-staff). This part raises `sms_failed`, `message_failed`, `bot_blocked`, `keys_unreadable` and `job_failed`, the last one when a job failed three times in a row.

**Jobs.** `defineJob({ name, times, work })` is the only way to write a job. It writes `job_run` with job and turn, which are unique together, checks `running.jobsStopped`, runs the work, and reports to Uptime Kuma. `runJobOnce(scope, name)` runs one job once, also while jobs are stopped; that turn counts in `job_run`, so it does not run twice. `times` is a cron line for work that runs every few minutes, or a Dutch time for a daily job. For a daily job Medusa's schedule runs every 15 minutes and `dutch-clock.ts` decides. The turn of a daily job is the Dutch date, so the clock change can never give two or none.

**Reading.** `message-overview.ts` gives `readMessages(state, period)`, `readMessagesOfOrder(orderId)` and `readJobs()` to P16, P20, P21 and P28: kind, channel, time and result, and never the text of a link.

**Live.** `announce` is started by every event that names the dashboard in the contract: received, waiting, changed, picked up and ended orders, refunds, settings, requests and reviews. It carries only the kind of change and ids. `GET /admin/shop/live` is server-sent events, allowed for staff who are on, checked at the start and again every 25 seconds together with the sign of life. The hook `useLive(kinds, keys)` in the dashboard reads changed parts again through the normal addresses, and asks every 10 seconds by itself. So the live connection never carries personal data and is never the only way.

## Own code, and why

| Own code | Reason |
| --- | --- |
| Table `message` next to Medusa's notification | Medusa sends at once inside the call. It has no waiting moment, no trying again, no link to the change that caused it, and it skips a row that a crash left behind |
| Providers `lettermint` and `bird` | Medusa has none. Lettermint's own package is used; Bird's is refused in research.md for its age |
| Provider `telegram-chat` | Medusa has none; the small plugins are refused in research.md. grammY does the transport |
| `defineJob` with the Dutch clock | The contract asks it: Medusa's schedule does not catch up a missed turn, and nothing about a time zone per job is in its documentation |
| The table of safety nets | Medusa's bus gives up after its attempts, and an empty Redis loses what waited |
| `useLive` | Medusa's dashboard has no live connection; the pattern is from its restaurant example |

## Personal data

| Data | Stays |
| --- | --- |
| Values of a message (names, links) | Encrypted until the message is sent, then emptied; at most until it is closed |
| Receiver in `message` and in Medusa's notification | 90 days, then removed by the job `clean-up`. Key, kind and times stay with the order |
| Reports of Lettermint | The number of the report 90 days, nothing else |
| At Lettermint | Content 28 days by default, [their page](https://lettermint.co/docs/platform/emails/data-retention) |

Erasing a person empties both tables for that address and phone number at once. `clean-up` and `erase-person` belong to other parts; this part delivers the function `forgetReceiver` that they call.

## Constitution and constraints

| Rule | Where kept |
| --- | --- |
| C1 | All of the contract's messages, events and jobs chapters is in a task; no message disappears without a trace |
| C2, C3, C4 | "What is used first", "Own code"; no package outside research.md, section 5 |
| C6, C7 | Tests are written in the tasks and not run |
| C17, C18, C35 | Lettermint with the mailbox as reply address; channel table; Bird |
| C20 | "Personal data" |
| C25 | Dashboard hook only, no own dashboard |
| C26 | Only packages that run on Bun; `lettermint` names Bun itself |
| C27 | No address, key or number in code, tests or log |
| C37 | "Not proven yet" |
| M12 | Unique key on `message` and on Medusa's notification |

## Not proven yet

| Point | Checked in | If it fails |
| --- | --- | --- |
| A row on `pending` after a crash is found and sent | Final round, with a worker that is stopped halfway | Only `send-message.ts` changes |
| `announce` reaches the other container | Final round, server and worker apart | The page's own question every 10 seconds keeps the 10 seconds of story 2 in the overall spec; the relay then uses Redis directly in `workflows/live/` |
| Bird's answers and sender name | Final round, when the owner has given the key (C35) | Only `modules/bird` changes |
| Mail arrives at the large mail providers | Days before the switch, switch-plan.md | Sender records are corrected |

## Settled with the lead

The gaps that this part found are settled in the shared documents: the place at the end of an alert's key, the event `shop.message.queued` and the job `outside-copies` in [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md); values, state, lease and number at the service on `message`, the periods, and `keys.lettermintTeamKey` and `keys.lettermintSigningSecret` in [data-model.md](../001-nextjs-shop/data-model.md); `GET /admin/shop/live` in [admin-api.md](../001-nextjs-shop/contracts/admin-api.md); the wait for the settings store (P03-T022) in [roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits).
