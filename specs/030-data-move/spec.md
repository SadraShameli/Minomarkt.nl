# Spec: P30 Moving the Data

**Part of**: [the overall spec](../001-nextjs-shop/spec.md) (story 3) | **Roadmap**: [P30](../001-nextjs-shop/roadmap.md) | **Date**: 2026-12-26

The lead moves everything from the old shop to the new one, once, with scripts that are thrown away (C36). Customers keep their account, orders and points. Staff find every order where they expect it. This part also holds the two rehearsals, the comparison, the evening and the way back.

Nothing of it is part of the new shop: no program, screen or test in `shop/`. The scripts and all private notes stand in **the private folder**, outside git, next to the copies. This file and its tasks name them without a path.

## Lines of this part

| Line in [coverage.md](../001-nextjs-shop/coverage.md) | In short |
| --- | --- |
| FR-074 to FR-076 | Everything moves, the same each time, without a message, print or changed point |
| FR-077 | Payments of the old shop go on in the new one |
| FR-078 | The old shop takes no change once the last copy starts |
| FR-079 | Certificates and mail are proven before visitors come |
| FR-080 | A readable copy for the legal period |
| FR-081 | A rehearsed way back for 7 days |
| FR-087, SC-014 | The inventory is complete, and checked line by line |
| FR-088 | The current shop stays as it is, except for emergencies |
| SC-003 | Nothing is missing, in two rehearsals and on the evening |
| SC-010 | Closed after 21:00, open before 12:00 |
| All 19 lines under "Data that moves" | See the table in [plan.md](plan.md) |

## Scenarios

1. **Given** a copy of the old shop and empty databases, **When** the scripts run twice, each time from empty, **Then** both results are the same, and each record is counted as read, written or skipped with a reason.
2. **Given** a moved order with a package discount, coupon, points, deposit and a partial refund, **When** it is compared, **Then** total, VAT per rate, each discount and each refund are equal to the cent.
3. **Given** a difference of one cent anywhere, **When** the comparison sees it, **Then** everything stops, the script is fixed, and the move starts again from empty.
4. **Given** two customers with the same address in another spelling, **When** the move reads them, **Then** it stops and names both, and the lead decides with the owner.
5. **Given** a customer with an old password, **When** they sign in for the first time, **Then** it works once with the old hash and is replaced by a new one.
6. **Given** someone who refused review requests in the old shop, **When** the new shop wants to send one, **Then** it is not sent.
7. **Given** an order for tomorrow that was paid in the old shop, **When** the new shop opens, **Then** staff see it with time, state and dishes, its place is taken, and it can be refunded.
8. **Given** a payment that was started in the old shop, **When** its message comes after the switch, **Then** the new shop books it on the right order, once.
9. **Given** a link in an old message to an order, a payment or a refusal, **When** it is opened after the switch, **Then** it works, or the page explains what to do.
10. **Given** the last copy has started, **When** a customer, a job or Mollie reaches the old shop, **Then** nothing changes there, nothing is sent, and Mollie gets 503.
11. **Given** a red comparison on the evening, **When** the owner decides to stop, **Then** the old shop is open again before 12:00 with its data unchanged.
12. **Given** three days of orders in the new shop, **When** the owner decides to go back, **Then** the old shop has those orders, payments, refunds, points, coupon use, refusals, requests, signups, reviews and customers, with the same numbers, and today's prices, availability and closed days, and no mail was sent.
13. **Given** the old hosting ends, **When** the tax office asks for an old order, **Then** the owner can read it in the kept copy without any program of the shop.
14. **Given** a customer whose data was erased in the new shop, **When** the owner goes back, **Then** that person is erased in the old shop too, before anything else is written.
15. **Given** staff who chose a password and second step in the prepared shop, **When** the evening is over, **Then** they sign in with the same password and the same app on their phone, without a new invitation.
16. **Given** Google that was connected in the prepared shop, **When** the evening is over, **Then** it is still connected, with the same permissions.
17. **Given** ordering that is still off on the evening, **When** the owner opens the link for one test order, **Then** a real order goes through the checkout, is paid and refunded, while every visitor still reads that ordering is off.
18. **Given** the old address records still count, **When** the first release checks itself, **Then** it looks at the new server and not at the old shop, and when something is wrong the new programs stop.

## Edge cases

| Case | What happens |
| --- | --- |
| A dish of an old order no longer exists | The order keeps name, choices and price of that time, without a link |
| An order without an email address, or without a customer | Moves as a guest order; the phone number stays searchable |
| An order state that the new shop does not have | The table "Order states" of the plan decides; an unknown one stops the move |
| An order that waits for payment | Asked at Mollie first; moves with that result |
| A key in the old settings cannot be read outside the old shop | The export runs inside the old shop; a key that still cannot be read is named, and typed in by the lead or owner |
| A photo without a file, or a file without a photo | Named in the report; a page that uses it stops the move |
| Text in a page that no block knows | Stops the move; no text disappears silently |
| Allergens that a customer saved without a noted consent | They move and keep warning, and the customer is asked once at the next visit to the account (P14); "no" deletes them |
| Technical data older than 90 days | Not moved, counted as skipped with that reason |
| An emergency change in the old shop after a rehearsal | In the list of FR-088; the next run takes it along |
| The internet or a computer fails during the evening | The evening goes on from the last finished step; the scripts start from empty |
| The evening takes too long | Every step of [switch-plan.md](../001-nextjs-shop/switch-plan.md) has a time at which it must be ready. The last moment to go back without any loss is 08:45, more than 3 hours before 12:00; the measured times of the second rehearsal confirm or change it |
| A staff member did not finish the invitation before the evening | The invitation moves along and still works; the owner can send it again |
| A key or permission in the prepared shop stopped working | Seen at step 14 or 17, named on "Status", and typed in again. Ordering does not wait for Google |

## Not in this part

The modules and tables (P02), the collections of Payload (P06), the sign-in provider for old passwords (P14), the redirects and old addresses in the site (P25), the address for Mollie's messages (P02), the copy of the new shop's data (P29), and the final round (overall `tasks.md`).
