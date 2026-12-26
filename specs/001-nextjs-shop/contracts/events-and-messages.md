# Contract: Events, Messages and Jobs

## Events

Medusa's own events are used for dishes and customers. For orders we send our own, because Medusa's "order placed" comes before the payment and "captured" can come twice (M12). An event is sent after its workflow is finished and holds only ids.

| Event | Sent by | Listeners |
| --- | --- | --- |
| `shop.order.received` | `place-order`, `settle-payment`, `enter-order` | Print job, points pending, Telegram card, dashboard, statistics `order_placed` |
| `shop.order.waiting` | `place-order`, `retry-payment` | Dashboard, statistics `order_placed` |
| `shop.order.changed` | Every order step, change, note, move, delay | Telegram card, dashboard, print jobs that wait (fingerprint) |
| `shop.order.picked_up` | `hand-over` | Points final, statistics `purchase`, Brevo with consent, review request planned |
| `shop.order.ended` | Cancel, end of an unpaid order | Points, statistics, waiting print jobs cancelled |
| `shop.refund.changed` | `refund-order`, `sync-payments` | Dashboard, Telegram card, messages |
| `shop.alert` | Everything under "Alerts to staff" | Telegram topic `alerts`, mailbox, dashboard |
| `shop.dish.changed` | Product, choice, package, availability, price, stock | Site refresh, Algolia, Merchant Center |
| `shop.settings.changed` | `save-settings` | Site refresh |
| `shop.request.received`, `shop.review.received` | Forms, reviews | Telegram, mailbox, dashboard |

A listener may be started twice. It must give the same result: by a unique key, or by comparing a fingerprint.

## Messages

Mail, SMS and Telegram alerts go through one function, `queueMessage`, which writes a row in `message` in the same workflow as the change. The worker sends it through Medusa's notification module, with the same key. A row that is still open after one minute is picked up by a job. So a crash loses nothing, and the key prevents a second one.

| Kind | Key |
| --- | --- |
| Order message | `order:<id>:<kind>` |
| Something that can happen more often (delay, refund, note, change, payment link) | `order:<id>:<kind>:<id of that delay, refund, note, change or attempt>` |
| Sent again by staff | `order:<id>:<kind>:again:<action id>` |
| Alert to staff | `alert:<kind>:<subject>:<id of the event>` |
| Account | `account:<kind>:<link id>` |
| Form request | `request:<id>:<kind>` |
| Report | `report:<kind>:<day>` |
| Moved from the old shop as already sent | The same key, written by the move with the old time |

| Agreement | Detail |
| --- | --- |
| Which messages | Every line of the inventory's "Messages to customers", "Every email" and "Alerts to staff" that is on. Each can be switched on or off in `messages` |
| Channel for a customer | Email if there is an address that is not blocked; otherwise SMS for confirmation, ready, delay and cancelled. Ready and delay by SMS also for customers with an address, as now |
| Templates | `packages/emails`, react-email 6, one layout, HTML and plain text, light and dark. SMS and Telegram texts next to them |
| Sender | Lettermint for all shop mail, with its own key against double sending; answers go to the shop's mailbox. Bird for SMS, called directly. Brevo only for the newsletter |
| Trying again | After 1, 5, 30 and 120 minutes and 12 hours. Then it shows under "Status" and gives one alert. An SMS that fails gives the alert "call the customer" at once |
| Not useful any more | A message about a state the order has left is not sent (`ready` after pickup, `reminder` after the time) |
| Refused addresses | Lettermint's messages about addresses that do not exist or complaints fill `blocked_address` |
| Mails WordPress and plugins sent | The ones that are about WordPress itself (updates, app, reports) end with WordPress. Every other one that was on is built |

## Jobs

Medusa's scheduled jobs, in the worker only. Each start writes `job_run` with its job and turn, so two workers never do the same turn. Times are in Europe/Amsterdam: Medusa's schedule runs every 15 minutes for daily jobs, and the job checks the Dutch clock itself, so summer time changes nothing. A daily job that was missed still runs within one hour. During the switch, one setting stops all jobs, and one command runs the daily ones in the order of [switch-plan.md](../switch-plan.md).

| Job | When | Inventory line |
| --- | --- | --- |
| `messages`, `repair-orders`, `expire-holds` | Every minute | Unpaid orders |
| `order-alerts` | Every 2 minutes | 60 minutes before pickup, and overdue |
| `reminders`, `newsletter-signups`, `check-choice-stock`, `sync-payments`, `outside-copies` | Every 5 minutes | Reminder, signups, stock of choices |
| `return-availability`, `publish-planned`, `offers`, `end-unpaid` | Every 15 minutes | Start and end of offers |
| `google-menu`, `check-prices` | Every hour | Google menu |
| `expire-points` | 03:00 | Points expiry |
| `best-sellers`, `clean-up` | 04:00 | Best-seller order, clean-up |
| `refresh-search` | 05:00 | Search refresh |
| `morning-report`, then `google-figures` | 09:00 | Morning report; day, week on Thursday, month on the 4th |
| `review-requests` | 11:00 | Review requests |
| `evening-report` | 21:00 | Evening report |
| `backup-check` | 06:00 | Backup finished and readable |

"Smaller copies of new photos" needs no job any more: `next/image` makes them when asked. Each job reports to Uptime Kuma when it is done; silence gives an alert.

## Statistics

| Event | Where | Once by |
| --- | --- | --- |
| The browser events of the inventory | Site, through Tag Manager, names and content unchanged | |
| `order_placed`, `purchase` | Medusa's Analytics Module, server side, only as the cookie choice on the order allows | `outside_copy` with order and event |
| Algolia clicks and orders | Site and Medusa, only after consent | Same |

A page with a private link in its address loads no measuring at all.
