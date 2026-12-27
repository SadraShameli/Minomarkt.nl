# Tasks P04: Messages Base

**Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md) | All paths are under `shop/`

Tests are written with the code and not run (C6, C7). `[P]`: can run side by side with other `[P]` tasks whose "waits for" is done. Everything waits for P01-T003 and P01-T005. The other waits stand at each task, as in [roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits).

## Order

| Group | Tasks |
| --- | --- |
| First, side by side | T001, T007, T009 |
| Side by side after T001 | T002, T003, T004, T006 |
| After T009 | T011 |
| After T007 and T009 | T015 |
| After T002 and T003 | T008 |
| After T002, T003, T004, T006, T007 | T005 |
| After T005, side by side | T010, T012 |
| Last, in this order | T013, T014 |

## Tasks

- [x] **P04-T001 [P] Kinds, registry and rendering**
  - Files: `packages/emails/src/define.ts`, `registry.ts`, `render.tsx`, `messages/index.ts`, `chat/index.ts`, `package.json`
  - Does: `defineMessage` with kind, channels, schema of the values, subject, body for mail, text for SMS, `isStillUseful`, on or off at the start, group and Dutch label. The registry refuses two entries for one kind. `render.tsx` gives subject, HTML and plain text with react-email's own `render`. Both lists start empty and are handed to P20 and P17. `render.tsx` leaves the look to P20's layout, which uses react-email's own `Tailwind` with the values of `packages/theme`; there is no second list of colours
  - Lines: FR-065
  - Waits for: nothing
  - Done when: another package can add a kind with one file and one line in its own list, with full types and no `any`
  - Tests: `packages/emails/src/registry.test.ts`

- [x] **P04-T002 [P] `queueMessage`**
  - Files: `apps/medusa/src/workflows/messages/queue-message.ts`, `channels.ts`, `raise-alert.ts`
  - Does: the step with its undo, the channel table, the keys of the contract, the switch per kind, the event `shop.message.queued` that wakes the worker, and `raiseAlert(kind, subject, values)` with one row per place, by the table "Alerts to staff" of the contract. The receiver of an alert by mail is `messages.shopMailbox`
  - Lines: FR-065
  - Waits for: P04-T001, P02-T001, P02-T003, P02-T010, P03-T022
  - Done when: a workflow can queue a message with one step; the same key twice gives one row; an undone workflow leaves no unsent row
  - Tests: `queue-message.test.ts`, `channels.test.ts` with every row of the channel table

- [x] **P04-T003 [P] Provider for Lettermint**
  - Files: `apps/medusa/src/modules/lettermint/index.ts`, `service.ts`, `errors.ts`
  - Does: sends with key, tags, both routes, reply address and own headers; the three modes of P01; every answer of the plan's table; the search by tag after a 409; removing an address from Lettermint's list
  - Lines: FR-065
  - Waits for: P04-T001, P03-T022
  - Done when: each answer in the plan has one named result, and nothing personal reaches the log
  - Tests: `service.test.ts` against a pretend Lettermint, one case per answer

- [x] **P04-T004 [P] Provider for Bird**
  - Files: `apps/medusa/src/modules/bird/index.ts`, `service.ts`, `client.ts`, `schemas.ts`
  - Does: sends one SMS with key and reference, picks the host from the key, reads the state of an SMS, the three modes of P01, and every answer of the plan's table
  - Lines: FR-065
  - Waits for: P04-T001, P03-T022
  - Done when: the same number and text rules count as today (`src/ThirdParty/Notifications/Sms/`), and every answer has one named result
  - Tests: `client.test.ts`, one case per answer, and a key of both regions and of none

- [x] **P04-T005 Sending, trying again and closing**
  - Files: `apps/medusa/src/workflows/messages/send-message.ts`, `backoff.ts`, `useful.ts`, `apps/medusa/src/subscribers/messages/message-queued.ts`, `apps/medusa/src/jobs/messages.ts`
  - Does: takes a row for one worker, checks use and address, renders, sends, repairs a Medusa notification left on `pending`, writes the result, empties the values, follows each accepted SMS for at most 30 minutes, and raises `message_failed` after the last try, `sms_failed` for a failed SMS, and `keys_unreadable` for a key that is refused or whose credit is used up
  - Lines: FR-065
  - Waits for: P04-T002, P04-T003, P04-T004, P04-T006, P04-T007
  - Done when: scenarios 1 and 2 of the spec hold for a stop at each step, and a failed alert never raises another
  - Tests: `send-message.test.ts` (stop before sending, stop after sending, two workers, late and useless, blocked in between), `backoff.test.ts`

- [x] **P04-T006 [P] Provider for Telegram alerts**
  - Files: `apps/medusa/src/modules/telegram-chat/index.ts`, `service.ts`
  - Does: one message to one chat and topic with grammY and auto-retry, silent or with sound, with buttons; raises `bot_blocked` for a chat that blocked the bot. No answer from Telegram: tried again like a mail. Telegram keeps no key, so an alert may then come twice, and never not at all
  - Lines: FR-065
  - Waits for: P04-T001, P02-T010, P03-T022
  - Done when: P17 can send an alert with text and buttons without its own transport
  - Tests: `service.test.ts` with a pretend Telegram

- [x] **P04-T007 [P] Jobs on Dutch time**
  - Files: `apps/medusa/src/lib/jobs/run-job.ts`, `dutch-clock.ts`, `heartbeat.ts`, `apps/medusa/src/scripts/run-daily-jobs.ts`
  - Does: `defineJob`, one run per turn, catching up within one hour, `running.jobsStopped`, `job_failed` after three failures in a row, the report to Uptime Kuma, `runJobOnce(scope, name)`, and the command that runs the daily jobs once in the order of switch-plan.md, also when they are hours late
  - Lines: FR-065
  - Waits for: P02-T010, P03-T022
  - Done when: every job of the contract's table can be written with it, and the command prints which jobs ran, which failed and which are not there yet
  - Tests: `dutch-clock.test.ts` with both clock changes, a missed turn, and a turn that is too late; `run-job.test.ts` with two workers

- [x] **P04-T008 [P] Reports from Lettermint and blocked addresses**
  - Files: `apps/medusa/src/api/mail-events/route.ts`, `apps/medusa/src/api/rules/mail-events.ts` (with `body: { preserveRawBody: true }`), `apps/medusa/src/workflows/messages/block-address.ts`, `release-address.ts`
  - Does: the signed address with the raw body, a report counted once, the plan's table of reports, and releasing an address here and at Lettermint. The rewrite of `/api/mail-events` in `proxy.ts` is asked from the lead
  - Lines: FR-065
  - Waits for: P04-T002, P04-T003, P03-T005
  - Done when: an address that does not exist or complains gets no more mail, and P21 can show it on the customer and release it
  - Tests: `route.test.ts` (wrong signature, old report, twice, unknown kind, sandbox), `block-address.test.ts`

- [x] **P04-T009 [P] Events and listeners**
  - Files: `apps/medusa/src/lib/listen.ts`, `apps/medusa/src/lib/outside-copy.ts`
  - Does: `listen(event, name, handler, { foundBy })` around every subscriber, and for outside services the fingerprint (compare, note as sent, note as failed) and `defineOutsideCopy({ service, send, waits, maximumAge, findMissing? })`, for all events of the contract. `listen` asks each listener for the job that finds its work when it failed for good, or a written reason why none is needed; the list is the contract's table "When a listener fails"
  - Lines: FR-065
  - Waits for: P02-T003
  - Done when: a listener that starts twice does its work once, shown for a unique key and for a fingerprint, and every listener of the contract has its row in that table
  - Tests: `listen.test.ts`, `outside-copy.test.ts`

- [x] **P04-T010 [P] Forgetting a receiver**
  - Files: `apps/medusa/src/workflows/messages/forget-receiver.ts`
  - Does: `forgetReceiver({ email?, phone?, before? })`, the workflow `forget-receiver`: removes address, phone number and values from `message` and Medusa's notification, for one person or for everything older than the period. `clean-up` (P29) and `erase-person` (P21) call it
  - Lines: FR-065
  - Waits for: P04-T005
  - Done when: after the call no address, number, name or link is left in either table, and keys and times are
  - Tests: `forget-receiver.test.ts`

- [x] **P04-T011 [P] Live connection**
  - Files: `apps/medusa/src/workflows/live/announce.ts`, `apps/medusa/src/subscribers/live/announce.ts`, `apps/medusa/src/api/admin/shop/live/route.ts`, `apps/medusa/src/api/rules/live.ts`, `apps/medusa/src/admin/lib/live.ts`
  - Does: passes the kind of change and ids of every event that names the dashboard in the contract (orders, refunds, settings, requests, reviews) from the worker to every open dashboard, checks the person again every 25 seconds, and gives pages one hook with the question every 10 seconds
  - Lines: FR-065
  - Waits for: P04-T009, P03-T004, P03-T005
  - Done when: P16, P18 and P22 can use `useLive` without own connections, and only ids go over it
  - Tests: `route.test.ts` (no session, removed person, closed page cleans up), browser test `tests/e2e/messages-base/live.spec.ts` with two dashboards

- [x] **P04-T012 [P] Messages for "Status" and for an order**
  - Files: `apps/medusa/src/workflows/messages/message-overview.ts`
  - Does: `readMessages`, `readMessagesOfOrder` and `readJobs` for P16, P20, P21 and P28: open, failed and not needed messages, numbers sent and failed in the past 7 days per channel, the messages of one order, the last run of each job. "Try again" is `send-message` for one row, and P28 builds its address
  - Lines: FR-065
  - Waits for: P04-T005, P04-T007
  - Done when: the pages need no own query on `message` or `job_run`
  - Tests: `message-overview.test.ts`

- [x] **P04-T015 [P] The job for outside services**
  - Files: `apps/medusa/src/jobs/outside-copies.ts`, `apps/medusa/src/outside-copies/README.md`
  - Does: every 5 minutes, with `defineJob`: reads the files of `outside-copies/`, takes the open rows of each service in `outside_copy`, starts its `send` when its waiting time is over, asks `findMissing` for subjects that have no row and makes one, notes the result, and closes a row past its greatest age. The README says what a file holds and which part makes which: `algolia` P15, `brevo` P22, `algolia_orders` and `google_analytics` P26, `merchant` P27
  - Lines: FR-065
  - Waits for: P04-T007, P04-T009
  - Done when: a new service needs one file and no change here, and a service that fails does not stop the others
  - Tests: `outside-copies.test.ts`: waiting times, greatest age, two workers, one failing service, no file at all, a subject that `findMissing` names twice

- [x] **P04-T013 Wiring**
  - Files: list for the lead: `medusa-config.ts` (Notification Module with `email`, `sms`, `telegram` and Medusa's own `feed`; workflow engine and events on Redis, the events with `jobOptions`: 5 attempts and a wait that doubles from 5 seconds), `proxy.ts` (`/api/mail-events`)
  - Does: hands the lead the exact lines and checks them after the lead's merge
  - Lines: FR-065
  - Waits for: P04-T003, P04-T004, P04-T006, P04-T008
  - Done when: the local shop starts, and an invented order gives a mail in the pretend mail service

- [x] **P04-T014 Browser test of the road and own reading**
  - Files: `tests/e2e/messages/sms.spec.ts` (with a key of Bird) and `tests/e2e/messages/order-messages.spec.ts` (without)
  - Does: writes the test "guest without an address: the SMS is queued" and "the mail service is down: ordering goes on, the message waits and is shown". Then reads all files of this part against the contract and the spec, and fixes what is found
  - Lines: FR-065
  - Waits for: P04-T001 to P04-T013, P04-T015
  - Done when: every row of the plan's tables has its code and its test
