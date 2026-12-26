# Check F: alerts to staff, messages to customers, every email

Lines 425 to 572 of [coverage.md](../coverage.md), read on 26 December 2026 in the code of `nextjs-shop-build`. 133 lines: 118 built, 15 different on purpose, 0 open.

Followed for each kind: who queues it, with which values and switch, that it goes out once, and to whom. The texts were compared before, in [comparison.md](../../020-messages/comparison.md). Judged by reading: no message was sent and no test was run.

The same for all lines, so not repeated:

- Every message goes through [queue-message.ts](../../../shop/apps/medusa/src/workflows/messages/queue-message.ts) or [raise-alert.ts](../../../shop/apps/medusa/src/workflows/messages/raise-alert.ts). They read the switch of the kind, check the values with the schema of the text, and choose the receiver.
- The key of a message is unique in the database, so a second start adds nothing.
- An alert goes to the dashboard always, to the shop's mailbox when its mail is on, and to the chats when its chat switch is on.
- Paths without a folder start in `shop/apps/medusa/src/workflows/`; `subscribers/`, `jobs/`, `lib/` and `scripts/` stand next to it.

## Repaired

| What was wrong | Commit |
| --- | --- |
| Inviting a staff member stopped with an error, because the receiver of the mail had an old name | `a1c801d1` |
| Nobody heard that a staff member set a new password through a link | `1f37b01a` |
| "Sold below its stock" never showed on the page of its order, and the number of missing points was lost there: both still read an older form of the alert | `68b699da` |
| The mails about stock and a new review had no photo of the dish | `13840591` |

Each has a test, written and not run.

## Remarks, no open line

1. The alert "order cancelled" goes out once per order, as the contract says. An order whose hold ended, that is then paid after all and cancelled later, gives no second mail to the shop. The order card in Telegram does change.
2. The SMS for a customer without an address follows the switch of the mail as well: when "Afhaalbevestiging" is off, its SMS is off too, also when its own switch is on. Same for "Geannuleerd" and "Geannuleerd, niet betaald".
3. The plan gives a customer with an account the link "Pas je meldingen aan" in the stock mails. The code never fills it (`accountAddress` is always empty), so everybody gets the link to stop. The account has no page for stock alerts.

## Own part

The 25 lines about accounts were queued by the reader of this file. Reader J, who did not write them, followed each one on 26 December 2026 from today's code to the new code: who queues it, when, once, to whom, with which words, and which switch stops it. All 25 are built. Two faults were found and repaired, each with a test, written and not run:

| What was wrong | Commit |
| --- | --- |
| Each request for a sign-in link or a password used up one of the 30 account mails of a day, also when no mail went out. 30 made-up addresses could stop the mails for everybody. Now a mail counts when it is queued, as today | `c2c0e7e3` |
| Who signs up through a link has no name yet, so the shop read "Nieuw account: " with nothing behind it, and a sentence that began with an empty name. Now the address stands there | `b20a73e5` |

Two remarks: a staff member without a customer account who asks for a new password on the site gets no mail, where today's shop sends one; the dashboard has its own link for that. And the welcome mail always goes out, where today's shop leaves it out once the 30 of the day are used.

## Alerts to staff

| Line | Main file | Result | How |
| --- | --- | --- | --- |
| New order, and order cancelled or failed | [order-received.ts](../../../shop/apps/medusa/src/workflows/place/order-received.ts) | built | `order_new` when received; `order_cancelled` from `refunds/finish-cancel.ts` and `payments/expire-hold.ts`; `order_failed` from `payments/settle-payment.ts`. Chat: the order card (`telegram/sync-card.ts`) for the first two. See remark 1 |
| Order due in 60 minutes, or overdue | [order-alerts.ts](../../../shop/apps/medusa/src/jobs/order-alerts.ts) | built | Every 2 minutes; once per pickup time; again after a move |
| Automatic refund failed | [send-refund.ts](../../../shop/apps/medusa/src/workflows/refunds/send-refund.ts) | built | Refused; failed later and no answer for 20 minutes in `payments/sync-refunds.ts` |
| Chargeback, or a refund made outside the shop | [sync-outside.ts](../../../shop/apps/medusa/src/workflows/payments/sync-outside.ts) | built | Chargeback in `refunds/book-chargeback.ts`; once per chargeback or refund |
| SMS failed: call the customer | [message-alerts.ts](../../../shop/apps/medusa/src/workflows/messages/message-alerts.ts) | built | Refused, not delivered (`messages/follow-sms.ts`), or no usable number (`messages/queue-message.ts`) |
| Payment arrived late for a pickup time that is full or impossible | [settle-payment.ts](../../../shop/apps/medusa/src/workflows/payments/settle-payment.ts) | built | Also for an order repaired after a crash, `place/finish-order.ts` |
| Online payment on a cash, paid or cancelled order, or with another amount | [settle-payment.ts](../../../shop/apps/medusa/src/workflows/payments/settle-payment.ts) | built | `paid_online_after_all`, `payment_check`; `payment_sent_back` from `payments/return-payment.ts` |
| Dish sold out or low in stock | [report-stock.ts](../../../shop/apps/medusa/src/workflows/stock/report-stock.ts) | built | Raised by placing and changing an order. Photo of the dish was missing: repaired in `13840591` |
| Points booking failed, skipped or short, or a negative balance | [order-points.ts](../../../shop/apps/medusa/src/workflows/orders/order-points.ts) | built | Also `payments/take-again.ts` and `customers/expire-points.ts`. The number of points on the order page was lost: repaired in `68b699da` |
| Welcome offer used a second time (as a note on the order) | [order-received.ts](../../../shop/apps/medusa/src/workflows/place/order-received.ts) | built | Note once, alert without its own chat message, mail off as today |
| New form request, and new review to approve | [take-request.ts](../../../shop/apps/medusa/src/workflows/requests/take-request.ts) | built | Review: `customers/tell-new-review.ts`, found again by the job `privacy-requests` |
| Telegram bot removed or blocked, or made administrator; Telegram group with a new number | [follow-membership.ts](../../../shop/apps/medusa/src/workflows/telegram/follow-membership.ts) | built | Blocked: `messages/report-blocked-chat.ts`; new number: `telegram/move-chat.ts` |
| New customer account | [finish-sign-in.ts](../../../shop/apps/medusa/src/workflows/account/finish-sign-in.ts) | built | Every new account through `makeAccount`, once per customer, to the shop's mailbox; switch `shop_account_new`. A customer without a name gave an empty name in subject and text: repaired in `b20a73e5`. Checked by reader J |
| Newsletter opt-out that did not reach Brevo | [send-opt-out.ts](../../../shop/apps/medusa/src/workflows/newsletter/send-opt-out.ts) | built | After 7 days of tries, once |
| Email address that must be put back by hand | [email-undo.ts](../../../shop/apps/medusa/src/workflows/account/email-undo.ts) | built | When another account has the old address, once per link, to the shop's mailbox; switch `shop_email_by_hand`. Checked by reader J |
| Dish sold below its stock | [report-stock.ts](../../../shop/apps/medusa/src/workflows/stock/report-stock.ts) | built | The order page did not show it: repaired in `68b699da` |
| Dish without a VAT rate, preorder dish without a stock limit, keys that cannot be read | [check-dish.ts](../../../shop/apps/medusa/src/workflows/catalogue/check-dish.ts) | built | At a change and every 15 minutes, until solved. Keys: `settings/report-unreadable-key.ts`, once a day per service |

## Messages to customers

| Line | Main file | Result | How |
| --- | --- | --- | --- |
| By email, with an address: order confirmation | [order-messages.ts](../../../shop/apps/medusa/src/workflows/orders/order-messages.ts) | built | `queueConfirmation`, at every way an order is received |
| By email, with an address: reminder | [send-reminders.ts](../../../shop/apps/medusa/src/workflows/order-messages/send-reminders.ts) | built | Job `reminders`, every 5 minutes; not after a refusal |
| By email, with an address: ready | [make-ready.ts](../../../shop/apps/medusa/src/workflows/orders/make-ready.ts) | built |  |
| By email, with an address: cancelled | [order-messages.ts](../../../shop/apps/medusa/src/workflows/orders/order-messages.ts) | built | `queueCancelled` from `refunds/finish-cancel.ts` |
| By email, with an address: full or partial refund | [queue-refund-message.ts](../../../shop/apps/medusa/src/workflows/order-messages/queue-refund-message.ts) | built | One mail per refund action; found again by `reminders` |
| By email, with an address: payment failed with a link to order again | [settle-payment.ts](../../../shop/apps/medusa/src/workflows/payments/settle-payment.ts) | built | Pay again while the hold runs; after it `order_unpaid` with order again |
| By email, with an address: payment link | [queue-payment-link.ts](../../../shop/apps/medusa/src/workflows/orders/queue-payment-link.ts) | built | From `orders/enter-order.ts` and `orders/settle-difference.ts` |
| By email, with an address: order details sent again | [send-order-message.ts](../../../shop/apps/medusa/src/workflows/order-messages/send-order-message.ts) | built | By hand; after a change from `orders/settle-difference.ts` |
| By email, with an address: a note from staff | [send-order-message.ts](../../../shop/apps/medusa/src/workflows/order-messages/send-order-message.ts) | built | Goes past the switch, because staff press it |
| By email, with an address: review request | [send-review-requests.ts](../../../shop/apps/medusa/src/workflows/review-requests/send-review-requests.ts) | built | Job `review-requests`, 11:00 |
| By SMS: order ready | [make-ready.ts](../../../shop/apps/medusa/src/workflows/orders/make-ready.ts) | built | To every customer, next to the mail |
| By SMS: order delayed | [delay-order.ts](../../../shop/apps/medusa/src/workflows/orders/delay-order.ts) | built | Once per delay |
| By SMS: for a guest without email also the confirmation with a link | [channels.ts](../../../shop/apps/medusa/src/workflows/messages/channels.ts) | built | `queueMessage` takes the SMS when no address can be used. See remark 2 |
| By SMS: and a cancellation | [channels.ts](../../../shop/apps/medusa/src/workflows/messages/channels.ts) | built | Also for an unpaid order. See remark 2 |
| Account: new account | [finish-sign-in.ts](../../../shop/apps/medusa/src/workflows/account/finish-sign-in.ts) | built | After signing in by link or Google for the first time, once per customer; switch `account_created`. Not for an account made from an order, as today. Checked by reader J |
| Account: sign-in link | [ask-sign-in-link.ts](../../../shop/apps/medusa/src/workflows/account/ask-sign-in-link.ts) | built | At a request for an address with an account, once per link, to that address, 15 minutes; switch `sign_in_link`. Checked by reader J |
| Account: forgotten password | [passwords.ts](../../../shop/apps/medusa/src/workflows/account/passwords.ts) | built | At a request, only for an address with an account, once per link, 24 hours; switch `password_reset`. Every request used up one of the 30 mails of the day, also for an unknown address: repaired in `c2c0e7e3`. Checked by reader J |
| Account: new email address to confirm | [email-change.ts](../../../shop/apps/medusa/src/workflows/account/email-change.ts) | built | To the new address, once per link, 60 minutes, after the mail to the old address; switch `email_change_confirm`. When it is off, or the day is full, the change does not start. Checked by reader J |
| Account: "this was not me" link to the old address | [email-change.ts](../../../shop/apps/medusa/src/workflows/account/email-change.ts) | built | To the old address, first, once per link, 7 days; switch `email_change_notice`. Without this mail the change does not start, as today. Checked by reader J |
| Account: "your password was changed" | [passwords.ts](../../../shop/apps/medusa/src/workflows/account/passwords.ts) | built | After a link and after a change in the account, once per change, to the customer; switch `password_changed`. The shop hears it only after a link, as today. Checked by reader J |
| Account: "your email address was changed" | [correct-customer.ts](../../../shop/apps/medusa/src/workflows/customers/correct-customer.ts) | built | To the old address; after an undo `account/email-undo.ts` |
| Privacy: confirming a request to see or erase data | [privacy-request.ts](../../../shop/apps/medusa/src/workflows/account/privacy-request.ts) | built | Asked in the account, once per link, to the address of the account, 24 hours; switch `privacy_confirm_copy` or `privacy_confirm_erase`. A second request while the link still works sends no second mail. Checked by reader J |
| Privacy: and its result | [export-person.ts](../../../shop/apps/medusa/src/workflows/customers/export-person.ts) | built | Erased: `customers/erase-person.ts`, queued before the address goes |
| Looked at on the live shop: receipt or invoice mail | [receipt-mail.ts](../../../shop/apps/medusa/src/workflows/documents/receipt-mail.ts) | built | Off as today; started by `subscribers/printing/order-picked-up.ts` |
| Looked at on the live shop: order on hold | [settle-payment.ts](../../../shop/apps/medusa/src/workflows/payments/settle-payment.ts) | built | When Mollie says "pending" |
| Looked at on the live shop: order withdrawal to customer and staff | [ask-withdrawal.ts](../../../shop/apps/medusa/src/workflows/checkout/ask-withdrawal.ts) | built | Once per order; both off as today |
| Looked at on the live shop: notices in the WooCommerce phone app | [sync-card.ts](../../../shop/apps/medusa/src/workflows/telegram/sync-card.ts) | different on purpose: table G of the [plan](../../020-messages/plan.md) | The app ends; Telegram and the dashboard take over |
| Looked at on the live shop: weekly mail overview | [collect.ts](../../../shop/apps/medusa/src/modules/system/status/collect.ts) | different on purpose: table G of the [plan](../../020-messages/plan.md) | "Status" shows the messages of the past days |
| Other: receipt of the contact form | [take-request.ts](../../../shop/apps/medusa/src/workflows/requests/take-request.ts) | built | Once per address per day, not when doubtful |
| Other: confirmation of a newsletter signup | [send-signup.ts](../../../shop/apps/medusa/src/workflows/newsletter/send-signup.ts) | built | Brevo sends our template; `scripts/shop/newsletter.ts` puts it there |
| Other: stock alert and its confirmation | [ask-stock-alert.ts](../../../shop/apps/medusa/src/workflows/menu/ask-stock-alert.ts) | built | Then `stock-alerts/confirm-stock-alert.ts` and `stock-alerts/send-stock-alerts.ts`. See remark 3 |

## Every email

| Line | Main file | Result | How |
| --- | --- | --- | --- |
| To customers (34): Afhaalbevestiging | [order-messages.ts](../../../shop/apps/medusa/src/workflows/orders/order-messages.ts) | built | `queueConfirmation`, at every way an order is received |
| To customers (34): Afhaalbevestiging, contant betalen | [order-messages.ts](../../../shop/apps/medusa/src/workflows/orders/order-messages.ts) | built | Same kind; the way of paying is in the values |
| To customers (34): Afhaalbevestiging met korting | [order-messages.ts](../../../shop/apps/medusa/src/workflows/orders/order-messages.ts) | built | Same kind; discounts are in the values |
| To customers (34): Afhaalherinnering | [send-reminders.ts](../../../shop/apps/medusa/src/workflows/order-messages/send-reminders.ts) | built | Job `reminders`, every 5 minutes; not after a refusal |
| To customers (34): Klaar om op te halen | [make-ready.ts](../../../shop/apps/medusa/src/workflows/orders/make-ready.ts) | built |  |
| To customers (34): Geannuleerd | [order-messages.ts](../../../shop/apps/medusa/src/workflows/orders/order-messages.ts) | built | `queueCancelled` from `refunds/finish-cancel.ts` |
| To customers (34): Geannuleerd, niet betaald | [expire-hold.ts](../../../shop/apps/medusa/src/workflows/payments/expire-hold.ts) | built | Once per attempt, so the final cancel is silent |
| To customers (34): Beoordeling vragen | [send-review-requests.ts](../../../shop/apps/medusa/src/workflows/review-requests/send-review-requests.ts) | built | Job `review-requests`, 11:00 |
| To customers (34): Bestelling ontvangen | [order-messages.ts](../../../shop/apps/medusa/src/workflows/orders/order-messages.ts) | built | Only when the confirmation is off |
| To customers (34): Bestelling afgerond | [hand-over.ts](../../../shop/apps/medusa/src/workflows/orders/hand-over.ts) | built | Off as today |
| To customers (34): Geannuleerd, standaard | [order-messages.ts](../../../shop/apps/medusa/src/workflows/orders/order-messages.ts) | built | Only when "Geannuleerd" is off |
| To customers (34): In de wacht | [settle-payment.ts](../../../shop/apps/medusa/src/workflows/payments/settle-payment.ts) | built | When Mollie says "pending" |
| To customers (34): Betaling mislukt | [settle-payment.ts](../../../shop/apps/medusa/src/workflows/payments/settle-payment.ts) | built | Not when another attempt is open or paid |
| To customers (34): Betaallink | [queue-payment-link.ts](../../../shop/apps/medusa/src/workflows/orders/queue-payment-link.ts) | built | From `orders/enter-order.ts` and `orders/settle-difference.ts` |
| To customers (34): Bestelgegevens, betaald | [send-order-message.ts](../../../shop/apps/medusa/src/workflows/order-messages/send-order-message.ts) | built | By hand; after a change from `orders/settle-difference.ts` |
| To customers (34): Terugbetaald | [queue-refund-message.ts](../../../shop/apps/medusa/src/workflows/order-messages/queue-refund-message.ts) | built | One mail per refund action; found again by `reminders` |
| To customers (34): Gedeeltelijk terugbetaald | [queue-refund-message.ts](../../../shop/apps/medusa/src/workflows/order-messages/queue-refund-message.ts) | built | One mail per refund action; found again by `reminders` |
| To customers (34): Notitie bij bestelling | [send-order-message.ts](../../../shop/apps/medusa/src/workflows/order-messages/send-order-message.ts) | built | Goes past the switch, because staff press it |
| To customers (34): Kassabon | [receipt-mail.ts](../../../shop/apps/medusa/src/workflows/documents/receipt-mail.ts) | built | Off as today; started by `subscribers/printing/order-picked-up.ts` |
| To customers (34): Kassabon, terugbetaald | [receipt-mail.ts](../../../shop/apps/medusa/src/workflows/documents/receipt-mail.ts) | built | From `subscribers/printing/refund-done.ts`; off as today |
| To customers (34): Wachtwoord gewijzigd | [passwords.ts](../../../shop/apps/medusa/src/workflows/account/passwords.ts) | built | After a link and after a change in the account, once per change, to the customer; switch `password_changed`. The shop hears it only after a link, as today. Checked by reader J |
| To customers (34): E-mailadres gewijzigd | [correct-customer.ts](../../../shop/apps/medusa/src/workflows/customers/correct-customer.ts) | built | To the old address; after an undo `account/email-undo.ts` |
| To customers (34): Nieuw account, wachtwoord instellen | [correct-customer.ts](../../../shop/apps/medusa/src/workflows/customers/correct-customer.ts) | built | `makeGuestAccount` |
| To customers (34): Nieuw account, eigen wachtwoord | [finish-sign-in.ts](../../../shop/apps/medusa/src/workflows/account/finish-sign-in.ts) | built | After signing in by link or Google for the first time, once per customer; switch `account_created`. The line with the user name is gone, because an account has none. Checked by reader J |
| To customers (34): Nieuw wachtwoord | [passwords.ts](../../../shop/apps/medusa/src/workflows/account/passwords.ts) | built | At a request, only for an address with an account, once per link, 24 hours; switch `password_reset`. Every request used up one of the 30 mails of the day, also for an unknown address: repaired in `c2c0e7e3`. Checked by reader J |
| To customers (34): E-mailadres bevestigen | [claim-orders.ts](../../../shop/apps/medusa/src/workflows/account/claim-orders.ts) | built | When a customer adds earlier guest orders with an address that is not confirmed yet, once per link, 24 hours; switch `email_confirm`. Checked by reader J |
| To customers (34): Inloglink | [ask-sign-in-link.ts](../../../shop/apps/medusa/src/workflows/account/ask-sign-in-link.ts) | built | At a request for an address with an account, once per link, to that address, 15 minutes; switch `sign_in_link`. Checked by reader J |
| To customers (34): Nieuw e-mailadres bevestigen | [email-change.ts](../../../shop/apps/medusa/src/workflows/account/email-change.ts) | built | To the new address, once per link, 60 minutes, after the mail to the old address; switch `email_change_confirm`. When it is off, or the day is full, the change does not start. Checked by reader J |
| To customers (34): E-mailadres wijzigen: melding aan het oude adres | [email-change.ts](../../../shop/apps/medusa/src/workflows/account/email-change.ts) | built | To the old address, first, once per link, 7 days; switch `email_change_notice`. Without this mail the change does not start, as today. Checked by reader J |
| To customers (34): Nieuwsbrief: aanmelding bevestigen (live verstuurt Brevo deze) | [send-signup.ts](../../../shop/apps/medusa/src/workflows/newsletter/send-signup.ts) | built | Brevo sends our template; `scripts/shop/newsletter.ts` puts it there |
| To customers (34): Inloglink na afrekenen (no screen of today starts it; it is built) | [make-account-from-order.ts](../../../shop/apps/medusa/src/workflows/account/make-account-from-order.ts) | built | At `shop.order.received`, and every hour by `order-accounts`; once, only for an address without an account; switch `sign_in_link_checkout`. When it is off no account is made and the order keeps waiting, where today's code made the account anyway. No screen asks for it. Checked by reader J |
| To customers (34): WordPress: inloggegevens | [invite-staff.ts](../../../shop/apps/medusa/src/workflows/staff/invite-staff.ts) | built | `staff_invite`. The receiver had a name that `queueMessage` does not know, so inviting stopped with an error: repaired in `a1c801d1` |
| To customers (34): WordPress: nieuw wachtwoord | [password.ts](../../../shop/apps/medusa/src/subscribers/staff-messages/password.ts) | built | `staff_password_reset` |
| To customers (34): WordPress: nieuw e-mailadres bevestigen | [verification.ts](../../../shop/apps/medusa/src/subscribers/staff-messages/verification.ts) | built | `staff_email_confirm`, to the new address |
| To the shop's mailbox (16): nieuwe bestelling | [order-received.ts](../../../shop/apps/medusa/src/workflows/place/order-received.ts) | built |  |
| To the shop's mailbox (16): bestelling geannuleerd | [finish-cancel.ts](../../../shop/apps/medusa/src/workflows/refunds/finish-cancel.ts) | built | And `payments/expire-hold.ts`. See remark 1 |
| To the shop's mailbox (16): bestelling mislukt | [settle-payment.ts](../../../shop/apps/medusa/src/workflows/payments/settle-payment.ts) | built | Once per attempt |
| To the shop's mailbox (16): nieuw beheeradres bevestigen | [change-mailbox.ts](../../../shop/apps/medusa/src/workflows/shop-mailbox/change-mailbox.ts) | built | To the new address |
| To the shop's mailbox (16): beheeradres gewijzigd | [confirm-mailbox.ts](../../../shop/apps/medusa/src/workflows/shop-mailbox/confirm-mailbox.ts) | built | Queued before the change, so it goes to the old address |
| To the shop's mailbox (16): nieuw account | [finish-sign-in.ts](../../../shop/apps/medusa/src/workflows/account/finish-sign-in.ts) | built | Every new account through `makeAccount`, once per customer, to the shop's mailbox; switch `shop_account_new`. A customer without a name gave an empty name in subject and text: repaired in `b20a73e5`. Checked by reader J |
| To the shop's mailbox (16): terugbetaling mislukt | [send-refund.ts](../../../shop/apps/medusa/src/workflows/refunds/send-refund.ts) | built | Refused; failed later and no answer for 20 minutes in `payments/sync-refunds.ts` |
| To the shop's mailbox (16): nieuwsbrief-afmelding verwerken | [send-opt-out.ts](../../../shop/apps/medusa/src/workflows/newsletter/send-opt-out.ts) | built | After 7 days of tries, once |
| To the shop's mailbox (16): lage voorraad | [report-stock.ts](../../../shop/apps/medusa/src/workflows/stock/report-stock.ts) | built | Raised by placing and changing an order. Photo of the dish was missing: repaired in `13840591` |
| To the shop's mailbox (16): uitverkocht | [report-stock.ts](../../../shop/apps/medusa/src/workflows/stock/report-stock.ts) | built | Raised by placing and changing an order. Photo of the dish was missing: repaired in `13840591` |
| To the shop's mailbox (16): nabestelling | [report-stock.ts](../../../shop/apps/medusa/src/workflows/stock/report-stock.ts) | built | The order page did not show it: repaired in `68b699da` |
| To the shop's mailbox (16): betaalmethode ingeschakeld | [after-settings.ts](../../../shop/apps/medusa/src/workflows/settings/after-settings.ts) | built | Once per saved version |
| To the shop's mailbox (16): Mino Punten-boeking mislukt | [order-points.ts](../../../shop/apps/medusa/src/workflows/orders/order-points.ts) | built | Expiry: `customers/expire-points.ts` |
| To the shop's mailbox (16): Mino Punten-saldo onvoldoende | [order-points.ts](../../../shop/apps/medusa/src/workflows/orders/order-points.ts) | built | And `payments/take-again.ts`; again only when the shortage changes |
| To the shop's mailbox (16): negatief Mino Punten-saldo | [order-points.ts](../../../shop/apps/medusa/src/workflows/orders/order-points.ts) | built |  |
| To the shop's mailbox (16): Mino Punten-boeking overgeslagen | [order-points.ts](../../../shop/apps/medusa/src/workflows/orders/order-points.ts) | built | When the lock of the customer is taken |
| Per form (catering, contact, newsletter): confirmation to the sender | [take-request.ts](../../../shop/apps/medusa/src/workflows/requests/take-request.ts) | built | Contact `form_receipt`; newsletter by Brevo; catering asks no address (FR-056) |
| Per form (catering, contact, newsletter): a message to the shop | [take-request.ts](../../../shop/apps/medusa/src/workflows/requests/take-request.ts) | built | `shop_form_new`; newsletter off as today. Kind and limits: `requests/mails.ts` |
| Per form (catering, contact, newsletter): and a message to the shop when the request is doubtful | [take-request.ts](../../../shop/apps/medusa/src/workflows/requests/take-request.ts) | built | `shop_form_doubtful`, within its own daily limit |
| From WordPress, WooCommerce or plugins (29): Beheer: WordPress-update mislukt |  | different on purpose: [comparison](../../020-messages/comparison.md) | Ends with WordPress |
| From WordPress, WooCommerce or plugins (29): Beheer: genoemd in een notitie |  | different on purpose: [comparison](../../020-messages/comparison.md) | Ends with WordPress |
| From WordPress, WooCommerce or plugins (29): Beheer: WooCommerce-rapport klaar | [medusa-config.ts](../../../shop/apps/medusa/medusa-config.ts) | different on purpose: [comparison](../../020-messages/comparison.md) | Medusa's own notice, through the provider for `feed` |
| From WordPress, WooCommerce or plugins (29): Beheer: WooCommerce-app aangemeld |  | different on purpose: [comparison](../../020-messages/comparison.md) | Ends with WordPress |
| From WordPress, WooCommerce or plugins (29): Beheer: afbeeldingen verkleind |  | different on purpose: [comparison](../../020-messages/comparison.md) | Ends with WordPress |
| From WordPress, WooCommerce or plugins (29): Beheer: weekoverzicht van de e-mail |  | different on purpose: [comparison](../../020-messages/comparison.md) | Ends with WordPress |
| From WordPress, WooCommerce or plugins (29): WordPress: gegevens opvragen bevestigen | [privacy-request.ts](../../../shop/apps/medusa/src/workflows/account/privacy-request.ts) | built | Asked in the account, once per link, to the address of the account, 24 hours; switch `privacy_confirm_copy`. A second request while the link still works sends no second mail. Checked by reader J |
| From WordPress, WooCommerce or plugins (29): WordPress: gegevens wissen bevestigen | [privacy-request.ts](../../../shop/apps/medusa/src/workflows/account/privacy-request.ts) | built | Asked in the account, once per link, to the address of the account, 24 hours; switch `privacy_confirm_erase`. A second request while the link still works sends no second mail. Checked by reader J |
| From WordPress, WooCommerce or plugins (29): WordPress: gegevens klaar | [export-person.ts](../../../shop/apps/medusa/src/workflows/customers/export-person.ts) | built |  |
| From WordPress, WooCommerce or plugins (29): WordPress: gegevens gewist | [erase-person.ts](../../../shop/apps/medusa/src/workflows/customers/erase-person.ts) | built | Queued before the address goes |
| From WordPress, WooCommerce or plugins (29): Beheer: gegevensverzoek bevestigd | [privacy-request.ts](../../../shop/apps/medusa/src/workflows/account/privacy-request.ts) | built | After the button behind the link, once per request, to the shop's mailbox; switch `shop_privacy_request`. Checked by reader J |
| From WordPress, WooCommerce or plugins (29): Beheer: WordPress nieuw account | [finish-sign-in.ts](../../../shop/apps/medusa/src/workflows/account/finish-sign-in.ts) | built | Every new account through `makeAccount`, once per customer, to the shop's mailbox; switch `shop_account_new`. A customer without a name gave an empty name in subject and text: repaired in `b20a73e5`. Checked by reader J |
| From WordPress, WooCommerce or plugins (29): Beheer: wachtwoord gewijzigd | [passwords.ts](../../../shop/apps/medusa/src/workflows/account/passwords.ts) | built | For a customer. For a staff member nothing raised it: added in `1f37b01a`, `subscribers/staff-messages/password-changed.ts`; not for an owner |
| From WordPress, WooCommerce or plugins (29): Beheer: nieuwe beoordeling | [tell-new-review.ts](../../../shop/apps/medusa/src/workflows/customers/tell-new-review.ts) | built | Photo of the dish: `13840591` |
| From WordPress, WooCommerce or plugins (29): Beheer: beoordeling goedkeuren | [tell-new-review.ts](../../../shop/apps/medusa/src/workflows/customers/tell-new-review.ts) | built | One mail: every review waits for approval |
| From WordPress, WooCommerce or plugins (29): Beheer: plugins bijgewerkt |  | different on purpose: [comparison](../../020-messages/comparison.md) | Ends with WordPress |
| From WordPress, WooCommerce or plugins (29): Beheer: plugin-update mislukt |  | different on purpose: [comparison](../../020-messages/comparison.md) | Ends with WordPress |
| From WordPress, WooCommerce or plugins (29): Beheer: WordPress bijgewerkt |  | different on purpose: [comparison](../../020-messages/comparison.md) | Ends with WordPress |
| From WordPress, WooCommerce or plugins (29): Beheer: technisch probleem | [run-job.ts](../../../shop/apps/medusa/src/lib/jobs/run-job.ts) | built | `shop_technical`; also backups, search, Google, tax figures, erasing, a restore and stock of a choice. |
| From WordPress, WooCommerce or plugins (29): Kassabon, gedeeltelijk terugbetaald | [receipt-mail.ts](../../../shop/apps/medusa/src/workflows/documents/receipt-mail.ts) | built | Off as today |
| From WordPress, WooCommerce or plugins (29): Annulering aangevraagd | [ask-withdrawal.ts](../../../shop/apps/medusa/src/workflows/checkout/ask-withdrawal.ts) | built | Once per order; both off as today |
| From WordPress, WooCommerce or plugins (29): Beheer: annulering aangevraagd | [ask-withdrawal.ts](../../../shop/apps/medusa/src/workflows/checkout/ask-withdrawal.ts) | built | Once per order; both off as today |
| From WordPress, WooCommerce or plugins (29): Verzending aangemaakt |  | different on purpose: [comparison](../../020-messages/comparison.md) | Pickup only (FR-017) |
| From WordPress, WooCommerce or plugins (29): Verzending gewijzigd |  | different on purpose: [comparison](../../020-messages/comparison.md) | Pickup only (FR-017) |
| From WordPress, WooCommerce or plugins (29): Verzending verwijderd |  | different on purpose: [comparison](../../020-messages/comparison.md) | Pickup only (FR-017) |
| From WordPress, WooCommerce or plugins (29): Voorraadmelding bevestigen | [ask-stock-alert.ts](../../../shop/apps/medusa/src/workflows/menu/ask-stock-alert.ts) | built | Off as today |
| From WordPress, WooCommerce or plugins (29): Voorraadmelding bevestigd | [confirm-stock-alert.ts](../../../shop/apps/medusa/src/workflows/stock-alerts/confirm-stock-alert.ts) | built | Off as today. See remark 3 |
| From WordPress, WooCommerce or plugins (29): Weer op voorraad | [send-stock-alerts.ts](../../../shop/apps/medusa/src/workflows/stock-alerts/send-stock-alerts.ts) | built | At `shop.dish.changed` and by `reminders`; off as today. See remark 3 |
| From WordPress, WooCommerce or plugins (29): Beoordeling vragen, van WooCommerce | [send-review-requests.ts](../../../shop/apps/medusa/src/workflows/review-requests/send-review-requests.ts) | different on purpose: [comparison](../../020-messages/comparison.md) | Only the shop's own request (FR-063) |
| Also sent today, missing in the test list (3): Maak je account aan | [ask-sign-in-link.ts](../../../shop/apps/medusa/src/workflows/account/ask-sign-in-link.ts) | built | At a request for an address without an account, once per link, 15 minutes, with the privacy page; switch `sign_in_link_new`. Not when this visitor already made too many accounts, as today. Checked by reader J |
| Also sent today, missing in the test list (3): Inloggen op je account | [ask-sign-in-link.ts](../../../shop/apps/medusa/src/workflows/account/ask-sign-in-link.ts) | built | `sign_in_link_staff`: at a request for the address of a staff member without a customer account, once per request, without a link that signs in; its own switch. Checked by reader J |
| Also sent today, missing in the test list (3): E-mailadres handmatig terugzetten | [email-undo.ts](../../../shop/apps/medusa/src/workflows/account/email-undo.ts) | built | When another account has the old address, once per link, to the shop's mailbox; switch `shop_email_by_hand`. Checked by reader J |
