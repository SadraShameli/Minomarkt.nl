# P04 Messages Base

This part is the road that every mail, SMS and Telegram alert takes, plus the events, the timed jobs and how open pages of the dashboard stay up to date. It writes no text for a customer: those are in [P20](../020-messages/spec.md) and, for Telegram, in P17. It adds and changes no rule of the overall spec.

## What it does

| For         | What they notice                                                                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Customers   | A message arrives once, also after a restart or a fault at the mail or SMS service. Mails about orders are never held back by other mails             |
| Staff       | A new order or change is on every open dashboard within seconds. A message that keeps failing gives one alert. An address that does not work is shown |
| Owner       | Every job shows its last run. Silence of a job gives an alert                                                                                         |
| Other parts | One function to send, one way to listen to an event, one way to write a job                                                                           |

## Scenarios

### 1. A message is sent once (P1)

1. **Given** an order that is placed, **When** the change is saved, **Then** the message is saved in the same workflow, and the worker sends it right after.
2. **Given** the worker stops after saving and before sending, **When** it is back, **Then** the message goes out within two minutes.
3. **Given** the worker stops after the mail service accepted a mail and before that is written down, **When** the message is tried again, **Then** the mail service sees the same key and sends no second one.
4. **Given** the same event arrives twice, **When** both ask for the same message, **Then** there is one row and one message.
5. **Given** a workflow that is undone, **When** its message was not sent yet, **Then** the message is gone too.

### 2. A service is down (P1)

1. **Given** the mail service gives no answer, **When** a message is due, **Then** it is tried again after 1, 5, 30 and 120 minutes and 12 hours, and ordering goes on.
2. **Given** the last try failed, **When** that is written down, **Then** staff get one alert and the message is under "Status".
3. **Given** an SMS that is refused, **When** the answer arrives, **Then** staff get the alert to call the customer at once.
4. **Given** an SMS that was accepted and then not delivered, **When** the SMS service reports that, **Then** staff get the same alert, once.
5. **Given** a key that is empty or wrong, **When** a message is due, **Then** it waits, is shown under "Status", and goes out when the key is right, if it is still useful.

### 3. An address that does not work (P1)

1. **Given** a mail to an address that does not exist, **When** the mail service reports it, **Then** no more mail goes to that address and staff see it on the customer.
2. **Given** a customer who marks a mail as spam, **When** the mail service reports it, **Then** the same happens.
3. **Given** a blocked address and an order message that also exists as SMS, **When** it is due, **Then** it goes by SMS.
4. **Given** the owner releases an address, **When** that is saved, **Then** it is also released at the mail service.
5. **Given** a report without a genuine signature, **When** it arrives, **Then** it is refused and changes nothing.

### 4. The dashboard is live (P1)

1. **Given** two open dashboards, **When** an order changes in Telegram, **Then** both show it within 10 seconds.
2. **Given** an open page, **When** the shop does not answer, **Then** the page says how old it is and asks again every 10 seconds.
3. **Given** a staff member who is removed, **When** their page is still open, **Then** the next question is refused and the page shows nothing new.

### 5. Jobs run on Dutch time (P1)

1. **Given** the change to summer or winter time, **When** the morning report is due, **Then** it still arrives at 09:00 Dutch time, once.
2. **Given** the worker was down at 09:00, **When** it is back at 09:40, **Then** the job still runs. At 10:15 it does not.
3. **Given** two workers during a release, **When** a turn is due, **Then** one of them runs it.
4. **Given** the evening of the switch, **When** the setting `running.jobsStopped` is on, **Then** no job runs, and the daily ones are run by hand in the order of [switch-plan.md](../001-nextjs-shop/switch-plan.md).

### 6. An outside service missed something (P1)

1. **Given** Google, Algolia or Brevo gives no answer, **When** a change must go there, **Then** it is tried again at the times of that service, and the shop goes on.
2. **Given** one service that keeps failing, **When** the job runs, **Then** the other services still get what waits for them.

## Edge cases

- A listener keeps failing, for example because a service of another part is broken: it is tried 5 times, and after that a job finds the missing work. Nothing is lost and nothing goes out twice.
- The content of a message is fixed when it is saved. An order that changes afterwards does not change a message that is still waiting.
- A message about a state that the order has left is closed as "not needed", never sent late.
- Mail services keep a key for a limited time: Lettermint 24 hours, Bird 3 hours. The last try of a mail is after about 14.6 hours. An SMS that got no answer is not tried again after 3 hours, because it could then arrive twice.
- Lettermint takes no mail because the mails of the month are used up: every mail waits and is tried each hour, for at most 31 days. The owner hears it by Telegram and on the page "Status". A mail that is too late to be useful is then closed as "not needed". Meanwhile no page promises a mail: the page of an order says that it is the proof itself, and staff read that the customer must be called.
- A refusal that can never succeed, such as a phone number that does not exist, is not tried five more times.
- Redis is empty after a fault: open messages are in PostgreSQL, so the job sends them.
- A test system never reaches a real person. The mode of the shop decides, as [P01](../002-base/spec.md#what-may-leave-the-shop) fixes it: `local` keeps every message on the computer, `test` sends only to the receivers on its own list, and only `live` sends to everyone.
- Reports from Lettermint can arrive twice or in another order. The number of the report prevents a second effect.
- A mail service may skip an address by its own list. That is treated as a blocked address, never as "sent".

## What the sources show, and what follows

| Fact                                                                                                                                                                                                                            | What we do                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medusa writes a notification as `pending`, sends, and then writes `success` or `failure`. With the same key it sends again only after `failure`. A row left on `pending` by a crash is skipped for ever, without an error       | Before each try the worker reads the notification by its key. `success`: our row is closed. `pending` and older than our lease: set to `failure`, then sent again with the same key. The service has `updateNotifications` at run time, but its published type does not name it, so one small typed function holds that call |
| `createNotifications` returns an empty list when nothing had to be sent, also on a second try that succeeded                                                                                                                    | The result is always read again by key, never taken from the return value                                                                                                                                                                                                                                                    |
| A provider gets the notification without a typed key                                                                                                                                                                            | We pass the key in `provider_data.key`                                                                                                                                                                                                                                                                                       |
| Medusa has a field `content` that is handed to the provider, while its table has no column for it                                                                                                                               | The finished mail goes in `content`, and `data` stays empty. So no link or address text stays behind in Medusa's table, except the receiver                                                                                                                                                                                  |
| Lettermint answers 409 in three cases: another body with that key, a request that is still busy, or an earlier 5xx with an unknown result                                                                                       | A 409 is not "sent" and not "failed". The provider looks for the message by its tag at Lettermint. Found: sent. Not found: the next try                                                                                                                                                                                      |
| Lettermint answers 422 with only a message when it takes no mail. For a spend limit that is documented as `VALIDATION_ERROR`; for the 300 mails of the free plan only the SMTP answer `550 5.7.0` is (read on 27 December 2026) | A 422 without a list of wrong fields is "not now": the mail waits. With a list it is final, as before. We never read the words of the message                                                                                                                                                                                |
| Lettermint's reports are signed over the unchanged body, and the number of a report stays the same when it is sent again. Medusa reads the body first and does not keep it (`bodyparser.js`)                                    | The rule of this address has `body: { preserveRawBody: true }` (P03). The route takes that raw body, checks with `Webhook.verify`, and saves the number                                                                                                                                                                      |
| Lettermint keeps its own list of blocked addresses                                                                                                                                                                              | Releasing an address also removes it there, with the team key                                                                                                                                                                                                                                                                |
| Bird answers 202 for "accepted". The real result comes later                                                                                                                                                                    | The job asks for the state of each SMS until it is final, for at most 30 minutes. This needs no extra public address                                                                                                                                                                                                         |
| Medusa loads every file in `src/jobs`, also in folders below it, and stops at the start when one has no `config`. Files that start with `_` and tests are skipped (`resource-files.js`, `job-loader.js`)                        | Helpers are in `src/lib/`, never in `jobs/` or `subscribers/`                                                                                                                                                                                                                                                                |
| The workflow engine passes a result to other containers only when the workflow has an asynchronous step                                                                                                                         | The workflow `announce` has exactly one step, marked `async`                                                                                                                                                                                                                                                                 |

## Own code, and why

| Own code                                      | Reason                                                                                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Table `message` next to Medusa's notification | Medusa sends at once inside the call. It has no waiting moment, no trying again, no link to the change that caused it, and it skips a row that a crash left behind |
| Providers `lettermint` and `bird`             | Medusa has none. Lettermint's own package is used; Bird's is refused for its age                                                                                   |
| Provider `telegram-chat`                      | Medusa has none; the small plugins are refused, with few users. grammY does the transport                                                                          |
| `defineJob` with the Dutch clock              | The contract asks it: Medusa's schedule does not catch up a missed turn, and nothing about a time zone per job is in its documentation                             |
| The table of safety nets                      | Medusa's bus gives up after its attempts, and an empty Redis loses what waited                                                                                     |
| `useLive`                                     | Medusa's dashboard has no live connection; the pattern is from its restaurant example                                                                              |
