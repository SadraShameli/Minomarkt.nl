# P20 Mail and SMS Texts

This part makes every mail and SMS of the shop: text, look, moment and conditions. It also makes the reminder, the review requests with their stop link, the stock alerts, sending again by staff, the switch per message, and the test sending. How a message is sent once and tried again is in [P04](../005-messages-base/spec.md). It adds and changes no rule of the overall spec.

## What it does

| For       | What they get                                                                                                                                                                                 |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Customers | The same messages as today, in the same look, readable on a phone, in dark mode and as plain text. Guests without an address get the important ones by SMS, once there is a key of Bird (C45) |
| Staff     | The same mails in the shop's mailbox. A button to send an order mail again, or to write a note to the customer                                                                                |
| Owner     | A switch for each message, and one command that shows or sends every message as a test                                                                                                        |

## Scenarios

### 1. Order messages (P1)

1. **Given** a paid order with an email address, **When** it is received, **Then** one confirmation arrives with pickup moment, address, dishes with choices and photos, amounts and points.
2. **Given** a guest without an address and SMS that is on, **When** the order is received, **Then** one SMS arrives with the number, the pickup moment and the link to the private page.
3. **Given** an order that is marked ready, **When** that is saved, **Then** the customer gets the mail and the SMS, also with an address, as now.
4. **Given** a delay of 15 minutes, **When** it is saved, **Then** an SMS names the new time. A second delay gives a second SMS.
5. **Given** a paid order that is cancelled, **When** the refund is accepted, **Then** the customer gets one mail that it is cancelled and one that the money goes back.
6. **Given** an order that is not paid in time, **When** its hold ends, **Then** the mail says that nothing was charged and has a link to order again. The final cancel later sends nothing more.
7. **Given** a payment after the pickup moment, **When** the order is kept, **Then** the confirmation says so and asks to call the shop, as now.
8. **Given** a double payment that is paid back by itself, **When** Mollie accepted it, **Then** the customer is told (FR-026).

### 2. Reminder (P1)

1. **Given** an order placed at least 6 hours before pickup, **When** it is 4 hours before pickup, **Then** one reminder goes out.
2. **Given** an order placed 5 hours before pickup, **When** it is 4 hours before, **Then** none goes out.
3. **Given** an order that got its reminder and is moved to a moment more than 4 hours away, **When** it is 4 hours before the new moment, **Then** a new reminder goes out. A delay by the kitchen gives none.

### 3. Review request (P2)

1. **Given** a customer who did not refuse review requests, **When** 12 hours have passed since the end of the pickup time, **Then** the next run at 11:00 sends one request.
2. **Given** a customer who was asked 20 days ago, **When** a new order qualifies, **Then** nothing goes out; the pause is 30 days.
3. **Given** the stop link, **When** the customer opens it, **Then** one button stops the requests and order mail goes on. The stop button of the mail program works without opening a page.
4. **Given** an old stop link from before the switch, **When** it is opened, **Then** it still works.

### 4. Staff (P2)

1. **Given** an order, **When** staff press "send again", **Then** they choose a message that fits the present state, and it goes out once per press.
2. **Given** a note for the customer, **When** staff send it, **Then** the customer gets it, by SMS too when there is no address, and it is on the order.
3. **Given** a message that the owner switched off, **When** its moment comes, **Then** nothing goes out and nothing waits.
4. **Given** the test command, **When** it is started with one address, **Then** every mail arrives there with invented data and "Test" in front of the subject, and no order, customer or link changes.

### 5. Mailbox (P1)

1. **Given** a customer who answers a shop mail, **When** they send it, **Then** it arrives in the shop's normal mailbox.
2. **Given** a form request with an address, **When** staff answer the mail in the mailbox, **Then** the answer goes to the sender.

## Edge cases

- A customer without a first name reads "Hallo,".
- A dish, choice or photo that no longer exists: the mail shows the name and price of the order, without a photo.
- A package shows its name, what it saves and its dishes below it.
- A refunded dish shows the old amount crossed out and the new one next to it.
- Without a key of Bird SMS is off (C45): nothing is queued, tried again or warned about, and the order tells staff that this customer must be called.
- An order without an email address and with an SMS that cannot be sent: staff get the alert "call the customer".
- A name with special letters makes an SMS longer. The text is written to fit one part with an ordinary name and may be two parts, never more than three.
- A refund that is divided over two payments gives one mail.
- **A mail about money names large the one amount it is about**, in the card under its first sentence: this refund, the difference after a change, what is still to pay after a change, or the payment that was sent back. A refund from before stands only in the rows, as "Eerder terugbetaald".
- A mail counts a refund once Mollie accepted it, in its rows, its total and its VAT, as the receipt and the site do. A second refund that still waits is not in it.
- A difference after a change has its own subject and title, also with its receipt, and never says "gedeeltelijk terugbetaald". It keeps the kinds `order_part_refunded` and `receipt_part_refunded`, so the switch of the owner stays the same; `changed` tells them apart.
- A link in a mail works until it expires, and then says what to do.
- A customer refuses review requests or reminders, or stops a stock alert, after the mail was planned or queued: nothing goes out. The refusal is read again just before sending, because a mail can wait for room in the month.
- A review request that had to wait and finds 7 days over since the pickup is not sent any more.
- The owner puts a wrong step back and staff do it again: "ready" is not sent a second time.
- A mail about sign-in never says whether another address has an account: the page answers the same for every address, and only the owner of that address reads which mail came.
- The closed-day reason, notes for staff and prices of other orders are never in a customer's mail.

## Own code, and why

| Own code                                  | Reason                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| Texts and layout                          | They are this shop's; react-email gives only the parts                                  |
| Conditions of reminder and review request | Medusa's guide has a fixed time after a cart; ours depends on pickup, refusal and pause |
| Stop page and address                     | Lettermint's own page stops all mail of a route and does not know our refusals          |
| Section "Berichten" on the order          | Medusa shows a notification without a way to send it again for our kinds                |
