# Switch and Way Back: New Minomarkt Shop

**Spec**: [spec.md](spec.md) (story 3, FR-074 to FR-088) | The plan adds names, exact times and commands after the first rehearsal.

## Before the evening

1. Certificates for every address are made through the DNS check, days before, because the normal check needs the address to point to the new server already.
2. Mail from the new sender is proven to arrive at the large mail providers. The mailbox's own records do not change. The records that say who may send for the domain (SPF, DKIM and DMARC) name Lettermint, Brevo and the mailbox together, and are changed and checked days before.
3. The waiting time of the address records (TTL) is lowered days before, so visitors reach the new shop within minutes.
4. An early run of the move on a copy of the live data, as soon as the tables are fixed. After the final round two full rehearsals, including the way back. The owner gives the word for the date.

## The evening

| Step | When | What | Who decides |
| --- | --- | --- | --- |
| 1 | After 21:00 | First the old deploy loses its start by a push to `release`, because a push could open the old shop again. Then ordering closes; visitors read when it opens again. Timed jobs in both shops stop once the evening report of 21:00 has arrived | Owner |
| 2 | Then | The old shop takes no change and sends nothing. Its closed page does not stop jobs that run through WP-CLI, so those are stopped too, and running ones are waited for. It answers Mollie with 503, so Mollie sends the message again later, to the new shop | Lead |
| 3 | Then | Every unpaid order is checked at Mollie. The result is kept in a list next to the copy, not in the old shop, and is booked in the new one. Open orders also get their pickup booking, stock, coupon use and state there | Lead |
| 4 | Then | Last copy, then the comparison of counts and amounts | Lead |
| 5 | Last moment to go back without any loss | All checks are green, or the old shop opens again | Owner |
| 6 | Then | The addresses point to the new shop. The old shop stays closed and keeps answering 503 on its old server. The connection of the old plugin with Merchant Center is ended, so no dish stands there twice. Check of menu, cart, checkout, printer and Telegram, and one real payment that is refunded at once, on the owner's word | Lead, payment by the owner's word |
| 7 | Before 12:00 | All open payments of both shops are compared with Mollie and booked. Then the missed jobs run once, in this order, also when they are more than an hour late: points expiry, best-seller order, clean-up, search refresh, morning report and Google figures. Review requests run at 11:00, or once at the opening if that is later. The jobs that run every few minutes start when ordering opens. Then ordering opens | Owner |

## Machine addresses that must keep working

- Mollie's messages for payments started in the old shop: `/wp-json/mollie/v1/webhook`
- The print connector: four addresses under `/wp-json/mino/v1/print/connector/` and the receipt's stylesheet, all on the shop's own address and without a redirect
- The links in old mails: pay, order, sign in, stop, undo, order again and confirm the newsletter
- Telegram's and Brevo's messages, the product feed, the sitemap, the news feed and the change-password address

## Way back, for 7 days

- An export brings new orders, payments, refunds, points, coupon use, message refusals, form requests and customers to the old shop, with the same numbers. The AI lead does this once with a throwaway script (C36); nothing ready does it.
- Customers who made or changed a password in the new shop get a link to set it again, because WordPress cannot read Medusa's passwords.
- The old shop and its deploy stay ready to start by hand until day 8. The old deploy file is removed after that.
- Until day 8 the new shop also writes a visitor's choice in the old cookie `mino_consent`, so going back never forgets a refusal. After that this writing and its line in the cookie list go out.
- Payments made in the new shop report to an address that the old shop answers too, so none is lost after going back.
- Ordering is closed during the export. Then the addresses, printers, Telegram and Brevo point back to the old shop. The owner decides.
- Both rehearsals include going back with orders made in the new shop.
