# Contract: Events, Messages and Jobs

## Events

Medusa's own events are used for dishes, customers and staff accounts. For orders we send our own, because Medusa's "order placed" comes before the payment and "captured" can come twice (M12). An event is sent after its workflow is finished and holds only ids and names of fields, never a value of a person or a key.

| Event | Sent by | Listeners, with their part |
| --- | --- | --- |
| `shop.order.received` | `place-order`, `settle-payment`, `enter-order` (P02) | Print job (P18), points checked with `check-order-points` (P21), Telegram card (P17), account asked with the order (P14), dashboard (P04), statistics `order_placed` and Algolia (P26) |
| `shop.order.waiting` | `place-order`, `retry-payment` (P02) | Dashboard (P04), statistics `order_placed` (P26) |
| `shop.order.changed` | Every order step, change, move, delay (P02), note (P16) | Telegram card (P17), dashboard (P04), print jobs that wait (P18) |
| `shop.order.picked_up` | `hand-over` (P02) | Points checked (P21), statistics `purchase` (P26), Brevo with consent (P22), review request planned (P20), receipt mail and print queue (P18), Telegram card (P17), dashboard (P04), waiting privacy requests (P21) |
| `shop.order.ended` | Cancel, end of an unpaid order (P02) | Points checked (P21), waiting print jobs cancelled (P18), Telegram card (P17), dashboard (P04), waiting privacy requests (P21) |
| `shop.refund.changed` | `send-refund`, `refund-by-hand`, `book-refund`, `sync-payments` (P02) | Dashboard (P04), Telegram card (P17), refund mails (P20), refund receipt (P18), points checked and waiting privacy requests (P21) |
| `shop.mollie.message` | Mollie's address, after saving (P02) | `handle-message` (P02) |
| `shop.dish.changed` | One subscriber for product, choice, package, availability, price, stock (P10) | Site refresh (P06), both search lists (P15), Merchant Center (P27), stock alerts (P20), checks of the dish (P10) |
| `shop.address.changed` | `save-term`, `join-terms` (P10); holds kind, id, old and new address | Redirect (P25) |
| `shop.settings.changed` | `save-settings`, `restore-settings`, `stop-ordering`, `start-ordering`, `set-day-hours`, `close-day`, `reopen-day`; holds the group and the names of changed fields. Closing, reopening and other hours of a day give the group `hours` with the field `otherDays` | Site refresh (P06), new search keys (P15), error reports (P29), dashboard (P04) |
| `shop.request.received` | `take-request` (P22) | Dashboard (P04). The alert and the mail are queued by the workflow itself |
| `shop.review.received` | `send-review` (P11) | Alert `review_new` (P21), dashboard (P04) |
| `shop.privacy.confirmed` | `confirm-privacy` (P14) | `export-person` or `erase-person` (P21) |
| `shop.message.queued` | `queue-message` (P04) | The worker sends the message (P04) |
| `shop.telegram.update` | Telegram's address, after saving (P17) | The worker handles the message (P17) |

| Medusa's own event | Listener |
| --- | --- |
| Product, variant, category, tag, price list and stock | `shop.dish.changed` (P10); renamed addresses of products, categories and tags (P25); category upkeep (P10) |
| `auth.password_reset`, `auth.verification_requested`, only for staff | Mail (P20), after the limit and the check of P28 |
| `auth.credentials_updated`, only for staff who are not an owner | Alert `password_changed` (P20) |
| `user.created` | Links an accepted invitation (P28) |

An alert has no event of its own: `raise-alert` writes its rows in the same workflow as the change. The dashboard sees an alert through the question that `useLive` asks every 10 seconds.

A listener may be started twice. It must give the same result: by a unique key, or by comparing a fingerprint. Exactly one subscriber refreshes the site for `shop.settings.changed`: `subscribers/site/refresh.ts` of P06.

### When a listener fails

Medusa's bus on Redis tries an event **once** when nothing else is set: one fault in a listener then loses the work for good, and Medusa only writes a warning (read in `event-bus-redis.js`, `buildEvents`: `attempts: 1`). So there are two nets:

1. The lead sets `jobOptions` on the bus (L009): 5 attempts, with a wait that doubles from 5 seconds. Medusa then starts only the listeners that failed, and passes over the ones that were ready (read in the same file).
2. For every event below a job finds what is still missing afterwards, also when Redis was emptied. It looks back at least 3 days unless another time stands there, leaves everything from before the switch alone, and uses the same unique key, so nothing goes out twice.

| Event and work | Found by | Part |
| --- | --- | --- |
| `shop.mollie.message`: booking | `sync-payments` | P02 |
| `shop.message.queued`: sending | `messages` | P04 |
| `shop.telegram.update`, order cards in Telegram | `order-alerts` | P17 |
| `shop.order.received`: print job; `shop.order.changed` and `shop.order.ended`: print jobs that must stop | Every call of the page "Bonnen" or of a connector looks for received orders without a job. A receipt compares its order and fingerprint again just before it prints | P18 |
| `shop.order.picked_up`: receipt mail; `shop.refund.changed`: refund receipt | `missing-documents`: picked-up orders and refunds that are done without their document or mail | P18 |
| `shop.refund.changed`: `order_refunded`, `order_part_refunded` | `reminders`: refunds that are done without a mail | P20 |
| `shop.order.picked_up`: planning a review request | `review-requests`, first step: picked-up orders without a row in `review_request` | P20 |
| `shop.dish.changed`: stock alerts | `reminders`: open alerts for a dish that can be ordered again | P20 |
| `shop.order.received`: an account from an order | `order-accounts`: received orders with "wants an account", older than 10 minutes and without a customer | P14 |
| Points at received, picked up, ended and refunded | `expire-points`, first step: `check-order-points` for the orders of the past 7 days | P21 |
| `shop.privacy.confirmed`, waiting privacy requests | `privacy-requests`: every confirmed request that did not start | P21 |
| `shop.review.received`: alert | `privacy-requests`: waiting reviews without `review_new` | P21 |
| `order_placed`, `purchase`, orders to Algolia | `outside-copies`, `findMissing` over 72 hours | P26 |
| Brevo's contact after a pickup | `outside-copies`, `findMissing` | P22 |
| `shop.dish.changed`: site, search lists, Merchant Center, checks of the dish | The site keeps nothing longer than 60 seconds; `outside-copies` repairs both search lists every 5 minutes and makes a missing one again, `refresh-search` makes both again every night; the first step of `google-menu`; the job `offers` for `dish_no_vat` and `preorder_no_limit` | P06, P15, P27, P10 |
| Medusa's events for products, variants, categories, tags, price lists and stock levels: sending `shop.dish.changed` | The same nets as the row above: 60 seconds at the site, `outside-copies` and `refresh-search`, `google-menu`, `offers` | P10 |
| `shop.address.changed`, renamed addresses | `moved-addresses` | P25 |
| `shop.settings.changed`: site, search, error reports | 60 seconds; `refresh-search`; `backup-check` writes the group `errors` in Redis again | P06, P15, P29 |
| `user.created`: linking an accepted invitation | `invitations` | P28 |
| `auth.password_reset`, `auth.verification_requested` for staff | None: the person asks again, and nothing else hangs on it | P20 |
| `auth.credentials_updated` for staff | None: the password is changed, only the notice is missing | P20 |
| Everything only the dashboard shows | None needed: open pages ask again every 10 seconds | P04 |

## Messages

Mail, SMS and Telegram alerts go through one function, `queueMessage`, which writes a row in `message` in the same workflow as the change. The worker sends it through Medusa's notification module, with the same key. A row that is still open after one minute is picked up by a job. So a crash loses nothing, and the key prevents a second one.

| Kind | Key |
| --- | --- |
| Order message | `order:<id>:<kind>` |
| Something that can happen more often | `order:<id>:<kind>:<part>`. The part is the id of that delay, refund, note, change, document, request or attempt. For `order_unpaid`, `payment_failed`, `order_on_hold` and `payment_link` it is the attempt |
| Reminder | `order:<id>:order_reminder:<part>`: `first`, or the last move to a time more than 4 hours ahead. A delay by the kitchen keeps the key |
| Sent again by staff | `order:<id>:<kind>:again:<action id>` |
| Alert to staff | `alert:<kind>:<subject>:<id of the event>:<place>`. Place is `mailbox`, `dashboard`, or the chat, so one place never blocks another |
| Account, privacy, stock alert | `account:<kind>:<id of the link, request or change>` |
| Form request | `request:<id>:<kind>` |
| Report | `report:<kind>:<day>:<chat>` |
| Line in the topic "Log" (`staff_log`). `log-action` of P03 queues it in the same step, so it needs no event, for emptying caches, points, coupons, availability, moving an order, and closing or reopening a day | `log:<action id>:<chat>` |
| Moved from the old shop as already sent | The same key, written by the move with the old time |

| Agreement | Detail |
| --- | --- |
| Which messages | Every line of the inventory's "Messages to customers", "Every email" and "Alerts to staff". Each can be switched on or off in `messages`. For alerts each place has its own switch, starting as today |
| Channel for a customer | Confirmation and cancelled: mail, or SMS without a usable address. The mail and the SMS each follow their own switch only: with the mail off, somebody without an address still gets the SMS, and somebody with an address gets nothing. With the SMS off nothing goes out without an address, and staff see that on the order. Ready: mail and SMS. **Delay: SMS only, to every customer**, because no delay mail exists. Everything else: mail |
| No usable address | The address is missing or blocked. Mail that has no SMS is not sent; staff see that on the order |
| SMS on or off | `isSmsOn` in `modules/system/settings/services-on.ts`: the switch is on **and** the key of Bird is filled in. Without a key no SMS is queued, nothing is tried again and nothing warns (C45). `OrderForStaff.getsMessages` says whether any message can reach the customer |
| Templates | `packages/emails`, react-email 6, one layout, HTML and plain text, light and dark. SMS and Telegram texts next to them |
| Sender | Lettermint for all shop mail, with its own key against double sending; answers go to the shop's mailbox. Bird for SMS, called directly. Brevo only for the newsletter |
| Trying again | After 1, 5, 30 and 120 minutes and 12 hours. Then it shows under "Status" and gives one alert. **An SMS without an answer is not tried again after 3 hours**, because Bird keeps a key that long. An SMS that fails gives the alert "call the customer" at once |
| Not useful any more | A message about a state the order has left is not sent (`order_ready` after pickup, `order_reminder` after the time). Its row becomes `not_needed`. `order_delayed_sms` with another time than the present one is not sent either: a later delay has told the right one. Every other mail or SMS with a pickup time gets the present time at each try, so a late one never tells an old time |
| Values | Stored encrypted on the row until it is sent, then emptied. A sign-in link cannot be made again from its hash. Two exceptions: a message that failed keeps them until the 90 days are over, so it can be tried again, and a mail that has an SMS for people without an address keeps the values of that SMS for one hour, because Lettermint may still report that it skipped the address |
| Refused addresses | Lettermint's messages about addresses that do not exist or complaints fill `blocked_address`. The number of each report is kept in `job_run` with the job `mail-events`, so a report that comes twice counts once |
| Mails WordPress and plugins sent | The ones that are about WordPress itself (updates, app, reports) end with WordPress. Every other one is built. Which were on was read from the live shop on 26 December 2026 and stands in [inventory.md](../inventory.md), "Live values"; each starts as it is today |

### Every message

"P" is the part that queues it. The text, the moment, the conditions and the start value per kind are in the plan of P20, which makes every template. "Key" is the end of the key above.

| `MessageKind` | To | Key | P |
| --- | --- | --- | --- |
| `order_confirmed`, `order_received_short`, `order_ready`, `order_cancelled`, `order_cancelled_short`, `order_finished` | Customer | None | P02 |
| `order_ready`, `order_ready_sms`, from the second "ready" on | Customer | The state change that put the step back: `order:<id>:order_ready:<change>` | P02 |
| `order_unpaid`, `order_on_hold`, `payment_failed`, `payment_link` | Customer | Attempt | P02 |
| `payment_returned` | Customer | Refund | P02 |
| `order_details` | Customer | Change, or `again` | P02, P20 |
| `order_reminder` | Customer | `first` or move | P20 |
| `order_refunded`, `order_part_refunded` | Customer | Refund: the first `refund_record` of the action. All records of one refund have the same `requested_at`, so a refund over two payments gives one mail. It goes out when no record of the action is open any more, and links to the private order page, where the refund receipt appears as soon as it is made | P20 |
| `order_note` | Customer | Note | P20 |
| `review_request` | Customer | None. Each link to a dish carries the order's `access_key`, the key of the private page, so `POST /reviews` can mark the review as a real buyer's | P20 |
| `receipt`, `receipt_refunded`, `receipt_part_refunded` | Customer | Document | P18 |
| `withdrawal_received` | Customer | `order:<id>:withdrawal_received`: one per order. Always sent while the button is on, without a switch | P13 |
| `order_ready_sms`, `order_confirmed_sms` | Customer, by SMS | None | P02 |
| `order_cancelled_sms` | Customer, by SMS | None, or attempt | P02 |
| `order_delayed_sms` | Customer, by SMS | Delay | P02 |
| `order_note_sms` | Customer, by SMS | Note | P20 |
| `sign_in_link`, `sign_in_link_new`, `sign_in_link_checkout`, `password_reset`, `email_confirm`, `email_change_confirm`, `email_change_notice` | Customer | Link | P14 |
| `sign_in_link_staff` | Staff member | Request | P14 |
| `account_created`, `password_changed` | Customer | Customer; change | P14 |
| `account_created_set_password` | Customer | Customer | P21 |
| `email_changed` | Old address | Change | P21; P14 after an undo |
| `privacy_confirm_copy`, `privacy_confirm_erase` | The person | Link | P14 |
| `privacy_copy_ready`, `privacy_erased` | The person | Request | P21 |
| `stock_alert_confirm` | The person | Link | P11 |
| `stock_alert_confirmed` | The person | Link. No switch: goes with `stock_alert_confirm` | P20 |
| `stock_alert_back` | The person | Alert and moment of confirming. No switch: goes with `stock_alert_confirm` | P20 |
| `newsletter_confirm` | The person, sent by Brevo | At Brevo | P22 |
| `form_receipt` | The sender | Request | P22 |
| `staff_log` | Telegram, topic "Log" of a chat | `log:<action id>:<chat>` | P03; the text is P17's |
| `staff_invite` | Staff member | Invitation | P28 |
| `staff_password_reset`, `staff_email_confirm` | Staff member | Link, request | P20 |
| `shop_form_new`, `shop_form_doubtful`, `shop_form_newsletter` | Mailbox | Request | P22 |

The mails to the shop's mailbox that belong to an alert are in the next table. They have the kind in the column "Mail" and the key of the alert.

### Alerts to staff

One list, `AlertKind`. "Raised by" calls `raiseAlert`; P17 writes the text for the chat, P20 the mail. "Off" and "On" are the start values. The dashboard shows every alert under "Status" or on its subject.

| `AlertKind` | When | Raised by | Chat | Mail |
| --- | --- | --- | --- | --- |
| `order_new` | An order is received | P02 | The card | `shop_order_new`, on |
| `order_cancelled` | An order is cancelled, or its hold ends. Once per cancellation: the id of the event is the request to cancel, and `never_received` for an order that was never received, so an ended hold and the cancel that follows it give one alert. An order that is paid after its hold ended and cancelled later gives a second one | P02 | The card | `shop_order_cancelled`, on |
| `order_failed` | Mollie says "failed" while the hold still runs. When the hold ends, only `order_cancelled` goes out | P02 | On | `shop_order_failed`, on |
| `order_due`, `order_overdue` | 60 minutes before pickup; the time has passed | P17 | On | `shop_order_due`, off |
| `refund_failed` | A refund is refused, fails later, or has no answer for 20 minutes | P02 | On | `shop_refund_failed`, on |
| `chargeback`, `outside_refund` | `sync-payments` finds one | P02 | On | `shop_payment_outside`, on |
| `late_payment` | A payment, or an order repaired after a crash, for a time that is full or impossible | P02 | On | `shop_payment_late`, off |
| `paid_online_after_all` | A cash order was paid online | P02 | On | `shop_payment_check`, off |
| `payment_sent_back` | A double payment, or one for a cancelled order, was paid back by itself | P02 | On | `shop_payment_check`, off |
| `payment_check` | Any other difference in a payment, or Mollie has no answer for 15 minutes at the end of a hold | P02 | On | `shop_payment_check`, off |
| `stock_low`, `stock_out`, `stock_below` | A stock number reaches `ordering.lowStockAt`, reaches zero, or an order took more than there was | P02 | On | `shop_stock_low`, `shop_stock_out`, `shop_stock_below`, on |
| `points_failed`, `points_skipped`, `points_short`, `points_negative` | An entry cannot be written, the lock was not free, too few points, below zero | P02, P21 | On | `shop_points_failed`, `shop_points_skipped`, `shop_points_short`, `shop_points_negative`, on |
| `welcome_twice` | The welcome offer on an order of someone who already paid another | P02 | A note on the order and its card | `shop_welcome_twice`, off |
| `request_new` | A form request that is not spam | P22 | On, silent, only the forms the chat chose | `shop_form_new` and the others above, with their own key. `raiseAlert` writes no mailbox row for this kind, so the shop gets one mail |
| `review_new` | A review waits for approval | P21, at `shop.review.received` | On, silent | `shop_review_new`, on |
| `account_new` | A customer made an account | P14 | Off | `shop_account_new`, on |
| `password_changed` | A new password through a link, of a customer, or of a staff member who is not an owner | P14, P20 | Off | `shop_password_changed`, on |
| `email_by_hand` | The old address could not be put back after "this was not me" | P14 | Off | `shop_email_by_hand`, on |
| `privacy_request` | A person confirmed a request | P14 | Off | `shop_privacy_request`, on |
| `withdrawal` | A customer asks to withdraw | P13 | Always, no switch: the button itself starts off | `shop_withdrawal`, the same |
| `opt_out_failed` | An opt-out did not reach Brevo | P22 | Off | `shop_opt_out_failed`, on |
| `sms_failed` | An SMS was refused, or there is no usable number: call the customer | P04 | On | `shop_sms_failed`, off |
| `message_failed` | A message keeps failing | P04 | On | `shop_message_failed`, on, not for a mail |
| `bot_removed`, `bot_blocked`, `bot_promoted`, `chat_renumbered` | Telegram says so | P04 for blocked, P17 for the rest | On, in the other chats | `shop_telegram`, on |
| `dish_no_vat`, `preorder_no_limit` | Seen at a change of the dish | P10 | On, silent | `shop_setup_problem`, on |
| `publish_refused` | A dish or package could not go online at its planned time. Once per planned time | P10 | On, silent | `shop_setup_problem`, on |
| `keys_unreadable` | A key is missing while something has to go out, cannot be read, is refused by its service, or its credit is used up; Google's permission was taken away. Once a day per service; an ended connection with Google once, when it ends | P03, P04, P15, P27 | On | `shop_setup_problem`, on |
| `mailbox_confirm`, `mailbox_changed` | The shop's mailbox is changed | P20 | Off | `shop_mailbox_confirm`, `shop_mailbox_changed`, on |
| `payment_way_on` | A way of paying is switched on | P28 | Off | `shop_payment_way_on`, on |
| `ordering_still_off` | The moment "Weer open op" has passed and ordering is still off. Once per moment | P13 | On | `shop_setup_problem`, on |
| `choice_stock_wrong` | A reservation of a choice could not be repaired | P10 | On | `shop_technical`, on |
| `search_refresh_refused` | A rebuild found far fewer records than the list holds | P15 | On | `shop_technical`, on |
| `google_failed` | The menu or a dish without a number cannot go to Google; first failure after a success | P27 | On | `shop_technical`, on |
| `figures_differ` | The two ways of adding up a period are not equal (FR-052) | P19 | On, owner's chats | `shop_technical`, on |
| `erase_failed` | A request to erase is not finished after 7 days | P21 | On, owner's chats | `shop_technical`, on |
| `job_failed` | A part of the clean-up failed, or a job failed three times in a row | P04, P29 | On | `shop_technical`, on |
| `backup_late` | Changes were not sent for 5 minutes, or a copy or restore test is too old | P29 | On | `shop_technical`, on |
| `restore_check` | Payments without an order after a restore | P29 | On | `shop_technical`, on |

A failed alert never gives a new alert: it is shown under "Status" and goes to Sentry.

### Reports

| `ReportKind` | When | To | By |
| --- | --- | --- | --- |
| `morning`, `evening` | 09:00, 21:00 | Every chat that is on, topic "Rapporten" | P19 |
| `google_day`, `google_week`, `google_month` | After the morning report; week on Thursday, month on the 4th | Chats of owners | P19 |

## Jobs

Medusa's scheduled jobs, in the worker only, made with `defineJob` of P04. Each start writes `job_run` with its job and turn, so two workers never do the same turn. Times are in Europe/Amsterdam: Medusa's schedule runs every 15 minutes for daily jobs, and the job checks the Dutch clock itself, so summer time changes nothing. A daily job that was missed still runs within one hour. One that failed, or that stopped halfway because the program restarted, is tried again at each of those looks until one hour after its time, five tries in all; the alert `job_failed` comes only when the last one fails too. Another job has its next turn soon, so its alert comes after three failures in a row. A job never runs twice at the same time: it holds the lock `job:<name>`, and a turn that comes meanwhile is passed over. During the switch and after a restore, the setting `running.jobsStopped` stops all jobs, and one command of P04 (`scripts/run-daily-jobs.ts`) runs the daily ones in the order of [switch-plan.md](../switch-plan.md). Any other job runs once with `jobs run name=<job>` (P28).

| Job | When | Inventory line | Part |
| --- | --- | --- | --- |
| `messages` | Every minute | | P04 |
| `repair-orders`, `expire-holds` | Every minute | Unpaid orders | P02 |
| `ordering-reopens` | Every minute | The alert `ordering_still_off`; it never opens ordering by itself | P13 |
| `worker-state` | Every minute | Writes the commit and the mode of the worker in Redis, with an end after 3 minutes. The only job without `defineJob`: it must also run while jobs are stopped | P01 |
| `order-alerts` | Every 2 minutes | 60 minutes before pickup, and overdue. Also repairs cards and takes messages from Telegram that were left open | P17 |
| `reminders` | Every 5 minutes | Reminder | P20 |
| `newsletter-signups` | Every 5 minutes | Signups | P22 |
| `check-choice-stock` | Every 5 minutes | Stock of choices | P10 |
| `sync-payments` | Every 5 minutes | | P02 |
| `outside-copies` | Every 5 minutes | Tries again what an outside service did not take | P04 |
| `backup-check` | Every 5 minutes: were the changes sent. 06:00: copies, photos and restore test | Backup finished and readable | P29 |
| `return-availability`, `publish-planned`, `offers` | Every 15 minutes | Start and end of offers | P10 |
| `end-unpaid` | Every 15 minutes | Unpaid orders | P02 |
| `privacy-requests` | Every 15 minutes | | P21 |
| `missing-documents` | Every 15 minutes | Receipts, refund receipts and their mails that a failed listener left out | P18 |
| `order-accounts` | Every hour | An account that an order asked for and that was not made | P14 |
| `invitations` | Every 15 minutes | Links an accepted invitation that was not linked | P28 |
| `google-menu` | Every hour | Google menu. Its first step compares the dishes in Merchant Center | P27 |
| `check-prices` | Every hour | | P02 |
| `moved-addresses` | Every hour | Sends again every address that differs from `reported_address`, so no redirect is lost when the site did not answer | P25 |
| `expire-points` | 03:00 | Points expiry | P21 |
| `best-sellers` | 04:00 | Best-seller order | P15 |
| `clean-up` | 04:00 | Clean-up | P29 |
| `refresh-search` | 05:00 | Search refresh | P15 |
| `morning-report`, then `google-figures` | 09:00 | Morning report; day, week on Thursday, month on the 4th | P19 |
| `review-requests` | 11:00 | Review requests | P20 |
| `evening-report` | 21:00 | Evening report | P19 |

"Smaller copies of new photos" needs no job any more: `next/image` makes them when asked. Each job reports to Uptime Kuma when it is done; silence gives an alert.

**`outside-copies`** is one job of P04 with one file per service in `apps/medusa/src/outside-copies/<service>.ts`. A file gives the sender, the waiting times, the greatest age and, where the table "When a listener fails" says so, `findMissing`.

| Service in `outside_copy` | File by | Again after | At most |
| --- | --- | --- | --- |
| `algolia` | P15 | 5 minutes: a partial rebuild since the last good turn, and the pages | No end |
| `algolia_orders` | P26 | 5, 10, 20, 40 minutes, then every hour | 72 hours |
| `google_analytics` | P26 | Same | 72 hours, because Google refuses older events |
| `merchant` | P27 | Same; also rows older than 25 days | No end |
| `brevo` | P22 | Same | 7 days. For an opt-out `opt_out_failed` after 1 day, while trying goes on, and again at the end |

`business_profile` has only a fingerprint in the table: the job `google-menu` sends the whole menu every hour.

## Statistics

| Event | Where | Once by |
| --- | --- | --- |
| The browser events of the inventory | Site, through Tag Manager, names and content unchanged | |
| `order_placed`, `purchase` | Medusa's Analytics Module, server side, only as the cookie choice on the order allows | `outside_copy` with order and event |
| Algolia clicks and orders | Site and Medusa, only after consent | Same |

A part never talks to Tag Manager itself. It calls the typed functions of `features/measuring` (P26), which use the function `measure` of P05; see [between-parts.md](between-parts.md#calls-to-a-part-that-is-not-merged-yet).

A page with a private link in its address loads no measuring at all, and is opened and left with a full load of the page (`openPrivatePage`). **One exception:** Google customer reviews asks its question on the private order page, only after a yes to marketing and only when the key is out of the address bar. P13 keeps the page working without the key in the address.
