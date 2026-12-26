# Spec P02: Money

**Branch**: `nextjs-shop-money` | **Date**: 2026-12-26 | **Waits for**: P01; the exact tasks are in [roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits)

**Rules**: [spec.md](../001-nextjs-shop/spec.md), [money-rules.md](../001-nextjs-shop/money-rules.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md). This file points to them and changes none.

## What it does

This part is the ground under all others. It has no page of its own.

- **For customers:** the price is right to the cent, one press gives one order, a payment is never lost and never taken twice, and money comes back by itself when it should.
- **For staff:** every order has one state with clear steps, a cancel brings the money back or says that it did not, and nobody can go around the rules.
- **For the owner:** refunds of a part, orders by phone and changes to an order keep the VAT right, and a new VAT rate starts on a chosen day.
- **For the other parts:** shared types, all tables, one function for amounts, one set of workflows, and the script that sets up every shop.

## Its lines

From [coverage.md](../001-nextjs-shop/coverage.md). The name in the first column is the exact name there.

| Line | Kind | Scenarios here |
| --- | --- | --- |
| FR-008 | Requirement | 1, 2, 3, 45 |
| FR-009 | Requirement | 4 |
| FR-012 | Requirement | 2, 5, 6, 47 |
| FR-013 | Requirement | 3, 7 |
| FR-016 | Requirement | 8 |
| FR-024 | Requirement | 9 |
| FR-025 | Requirement | 10, 11, 12, 37, 38, 43 |
| FR-026 | Requirement | 13, 14, 15, 40, 44 |
| FR-027 | Requirement | 16, 41 |
| FR-049 | Requirement | 22, 23, 24, 39, 48 |
| FR-050 | Requirement | 9, 25, 37, 39, 46 |
| FR-053 | Requirement | 26, 42, 45 |
| FR-068 | Requirement | 17 |
| SC-002 | Success criterion | 1 to 7, [carts.md](carts.md) |
| SC-006 | Success criterion | 18 |
| Paying | Live value | 10, 27 |
| Mollie | Live value | 10, 17 |
| Order limits | Live value | 28 |
| VAT | Live value | 1, 26 |
| Deposit | Live value | 4 |
| Unpaid orders get "payment expired" when the hold ends, with the mail "Geannuleerd, niet betaald", and are cancelled after their pickup time | Background work | 19, 20 |

It also makes the workflows behind lines that other parts finish, such as the pickup time (P13), the coupon conditions (P12) and the buttons for staff (P16).

## Scenarios

**Amounts**

1. **Given** dishes with 9% and 21%, **When** the cart is calculated, **Then** the lines, the VAT per rate and the total agree to the cent.
2. **Given** a percentage coupon, an amount and points, **When** all three are on one cart, **Then** they are taken off in today's order and saved per line in whole cents.
3. **Given** a package next to a coupon, **When** the cart is calculated, **Then** the coupon counts on the full line prices, the package saving on the basic dish prices, and the total is never below zero.
4. **Given** a dish with a separate deposit, **When** a coupon and points are used, **Then** the deposit stays whole, is an own line with 0% VAT, and earns no points.
5. **Given** a cart below the minimum of the remembered welcome offer, **When** a dish is added that passes it, **Then** the offer comes by itself, and it leaves again when the dish is removed.
6. **Given** a person who used a coupon with a limit of one, **When** they order again with only the same phone number, **Then** it is refused before the order is made.
7. **Given** a package with a dish that is off, **When** a customer adds it, **Then** the whole package is refused with the name of that dish.
8. **Given** a preorder dish for Saturday, **When** a dish for Sunday is added, **Then** it is refused with the reason, and only times on Saturday are offered.

**Ordering and paying**

9. **Given** a placed order, **When** the price or name of a dish changes, **Then** the order keeps its own.
10. **Given** a filled checkout, **When** the customer presses the button twice, **Then** there is one order with one payment at Mollie.
11. **Given** a paid order, **When** Mollie's message comes three times and late, **Then** payment, kitchen receipt, confirmation and points happen once.
12. **Given** no answer from Mollie while a payment is made, **When** the job runs, **Then** the same payment is used and no second one exists.
13. **Given** a first attempt that failed and a second that is paid, **When** the first is paid after all, **Then** it is paid back by itself, and staff and customer are told.
14. **Given** a customer who changed to paying in the shop, **When** the older online payment is paid, **Then** the order is paid and staff are told not to collect.
15. **Given** a payment with another amount, **When** it arrives, **Then** nothing is booked and staff see it at once.
16. **Given** a refund made in Mollie's own screens or a chargeback, **When** the job sees it, **Then** it stands on the order and in the figures of the day it happened, the state stays, and that amount cannot be refunded again.
17. **Given** a made-up message on Mollie's address, **When** it arrives, **Then** the answer is 200, nothing changes, and nobody learns whether the number exists.
18. **Given** 50 people and one free place, **When** they order at the same moment, **Then** one gets it, 49 read that the time is full, and nobody sees a server error.
19. **Given** an unpaid order, **When** the hold ends, **Then** Mollie is asked first; then place, stock, coupon use and points are free, the state is "payment expired" and one mail goes out.
20. **Given** an expired order, **When** its pickup time passes without a payment, **Then** it is cancelled, without a second mail.
21. **Given** an expired order whose payment arrives late for a full time, **When** it is booked, **Then** the order goes on over the limit and staff get an alert.

**Changing, entering, VAT**

22. **Given** a customer on the phone, **When** the owner enters an order, **Then** it has the same place, coupon, points and amounts as an order from the site.
23. **Given** a paid order with a coupon, **When** the owner adds a dish, **Then** only the difference is open, the order stays valid, and the coupon stays.
24. **Given** a paid order, **When** the owner removes a dish of a package, **Then** the package saving goes, and the difference is paid back.
25. **Given** a wrong step, **When** it is corrected, **Then** a new entry with person, time and reason stands next to the old one.
26. **Given** a new rate from 1 January, **When** an order falls on or after that day, **Then** it gets the new rate, and older orders keep theirs.
27. **Given** an order with nothing to pay, **When** it is placed, **Then** it is received at once, without a payment at Mollie.
28. **Given** 20 pieces of a dish in the cart, **When** one more is added alone or in a package, **Then** it is refused with the limit.

**Cancelling and refunding**

29. **Given** a paid order, **When** staff cancel it, **Then** "cancel requested" is saved first, the open payment is closed, place and stock are freed, the money goes back once, and the order is cancelled when Mollie has accepted it.
30. **Given** Mollie refuses the refund, **When** staff cancel, **Then** the order shows "cancel requested" with an alert, and the owner can try again or record that it was paid back by hand.
31. **Given** an order with two payments, **When** a part is refunded, **Then** it comes from the newest first, each up to what is left.
32. **Given** a refund that was accepted and fails days later, **When** the job sees it, **Then** opposite rows are written, staff are told, and a new attempt is possible, also when the order is already cancelled.
33. **Given** an order with a refund of a part, **When** the rest is cancelled, **Then** the customer gets exactly the rest.

**Steps**

34. **Given** a ready order that nobody collects, **When** staff mark it not picked up, **Then** the time is freed, the dish stock is not given back, and points follow FR-015. **When** it is collected after all, **Then** all of that is set right.
35. **Given** two members of staff who press the same step, **When** both arrive, **Then** it happens once and the second reads who did it.
36. **Given** ten ready orders of which one was cancelled, **When** they are handed over together, **Then** nine are picked up and the tenth is named.

37. **Given** an order that was marked picked up by mistake, **When** the owner puts the step back with a reason, **Then** it is ready again, the cash counts as still to receive, earned points are pending, nothing is deleted, the customer hears nothing, and every next step, also a cancel, is possible.
38. **Given** a cash order that is ready, **When** the customer opens an online payment and stops, **Then** nothing changes; **When** the customer pays, **Then** staff are told not to collect.

**Money that adds up**

39. **Given** a paid order that became cheaper, **When** the difference is paid back, **Then** the figures go down once, and a later cancel ends at exactly zero.
40. **Given** a payment that was paid twice, **When** one goes back by itself, **Then** the figures and what is left to refund stay as with one payment.
41. **Given** a refund in Mollie's own screens just before one of ours, or a chargeback that is reversed weeks later, **When** the job runs, **Then** both are found.
42. **Given** the pickup day decides the VAT and a new rate from 1 January, **When** an order moves from 30 December to 2 January, **Then** it has the new rate within the same total, and the old day ends at zero.
43. **Given** the server stops between Medusa's order and ours and is back after 6 minutes, **When** the jobs run, **Then** the order still has its place, coupon and points.
44. **Given** a payment that comes in while the order is being cancelled, **When** it is booked, **Then** it is paid back, the customer gets no confirmation, and the figures end at zero.
45. **Given** a cart from before a new VAT rate, **When** it is ordered on or after that day, **Then** the order has the new rate.
46. **Given** a paid order with an unpaid difference, **When** it is not picked up, **Then** only that difference is taken back in the figures, on a day that is not in a closed period.

**Coupon conditions**

47. **Given** a coupon with a maximum amount, not for offers, for some dishes or categories, for some email addresses, or for a number of items, **When** a cart changes, **Then** it counts as in WooCommerce today, and a refusal names its own reason.

**A change after a refund**

48. **Given** a paid order of which a dish or an amount was refunded, **When** the owner changes the order, **Then** the refunded piece cannot be removed again, and a removed dish gives back only what was left on it.

## Edge cases

| Case | What happens |
| --- | --- |
| The customer sees a total, and a price changes | `total_changed` with the list of changes; nothing is ordered |
| A price, choice or package disappears while in the cart | The line is named and must be chosen again; the cart still opens |
| A coupon ends between adding and ordering | It leaves the cart, the total changes, the customer agrees again |
| Payment while a cancel is running | The lock makes one wait. The payment is then refunded in the cancel |
| A coupon is only for some email addresses and none is filled in yet | It waits with `coupon_email`; at ordering it is refused without the right address |
| Mollie cannot close an open payment | It is marked as replaced; if it is paid, it is paid back |
| A dish may go below zero | It can still be ordered; staff get `stock_below` |
| Second equal refund within an hour | "Waiting", tried again after the hour, without an alert |
| Money given back by hand, then a cancel | Our provider refuses Medusa's own refund, so nobody is paid twice |
| A stock number is set after the order was placed | "Ready" adds the missing reservation first |
| Points gone at the moment of ordering | Refused before the order, the cart stays |
| Points short when a late payment is booked | Balance below zero, shown to staff (FR-031) |
| A day is closed after orders were made | The orders stay; the workflow gives the list |
| The clock changes between hold and pickup | Moments are in UTC, days in Dutch time |
| Deposit set to "included" | Works as today: discounts count on the whole price. The owner decides whether that stays (M10) |

## Outside this part

Pages of any kind, texts for customers, the addresses under `/store/shop` and `/admin/shop`, roles and the list of open addresses, sending messages, documents and printing, reports, correcting and expiring points, erasing people, and moving old data.
