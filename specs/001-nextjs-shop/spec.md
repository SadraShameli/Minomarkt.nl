# Feature Specification: New Minomarkt Shop

**Feature Branch**: `nextjs-shop` (long-lived; the spec itself is written on `docs/nextjs-spec`)

**Created**: 2026-12-26

**Status**: Approved by the owner on 26 December 2026

**Input**: User description: "Fully convert this repo to Next.js, with the CMS, libraries and hosting chosen in this conversation, and make a spec for it."

The technical choices are in [technical-direction.md](technical-direction.md). The exact lists of today's actions, messages, settings and data are in [inventory.md](inventory.md), how money is kept safe in [money-rules.md](money-rules.md), the switch and the way back in [switch-plan.md](switch-plan.md), and the owner's constraints in [owner-constraints.md](owner-constraints.md). This file says what the new shop must do.

## Summary

The current shop is replaced by a new one that does everything customers and staff use today, looks the same and answers faster in the cart and checkout. Everything is ready before one switch on one evening. All old data moves along. The target is a finished shop on 9 January 2027. **Hard rule from the owner: nothing is dropped, postponed or half done to reach that date, not even the smallest part.**

## Clarifications

### Session 2026-12-26

- Q: What must be ready before the new shop replaces the old one? → A: Everything at once, in one switch.
- Q: How should the shop look on launch day, and how is it styled? → A: The same design as now, with all styling rewritten in the new system before launch.
- Q: Where do staff handle orders, stock, pickup times, coupons and points? → A: In the dashboard and in Telegram, with the same rules.
- Q: Which old data moves? → A: Everything.
- Q: Where does the new code live? → A: In this repository, on its own branch until the switch.
- Q: How long may online ordering be closed for the switch? → A: One evening, after 21:00, open again before 12:00 the next day.
- Q: What if the new shop is not ready when the Hostinger plan ends on 8 March 2027? → A: The owner handles the hosting plan. The target is two weeks, and no part is ever dropped to save time, not even the smallest.
- Q: What may change in the current shop during the build? → A: Nothing except emergencies.
- Q: Where do people's emails to the shop arrive? → A: In a normal mailbox that opens in a mail app. The shop's own emails are sent separately.
- Q: How do guests get a confirmation? → A: By email if they fill in an address, otherwise by SMS with a link. Changed on 27 December 2026 (C45): SMS is off until there is a key. Without an address no message comes; the order page with its private link is the proof.
- Q: Who may refund a part, or enter and change orders by hand? → A: Only the owner. Staff cancel whole orders, as today.
- Q: How long is personal data kept? → A: Orders 7 years, form requests 1 year after closing, technical data 90 days.
- Q: Do review requests go out? → A: Yes, by email, with a notice and a way to refuse at checkout and a stop link in each mail.
- Q: Who may write a review? → A: Everyone; reviews from real buyers are marked.
- Q: Is anything tried with money before building? → A: No. Paying, refunds and VAT are checked in the one test round at the end.
- Q: How do the old orders move? → A: Once, by the AI lead, with throwaway scripts; no import program in the shop.
- Q: Is anything else tried before building? → A: No trials at all. What is not proven yet is checked in the final round or in the rehearsals.
- Q: How much do we build ourselves? → A: As little as possible, and only what is absolutely needed. Medusa's features come first. The same goes for all custom code of the current shop and every library: research first, established solutions first. Hard constraint.
- Q: How are screens made? → A: Staff use Medusa's own dashboard on a separate address; it is extended, never rebuilt. The site's own screens use shadcn's blocks and components as much as possible, also its logins. An own component only if there is absolutely no other way. Hard constraint.
- Q: When do tests and lints run? → A: Only at the absolute end, after every single line of code is written and refactored, and before going live. New unit and browser tests are written with the code. Hard constraint.
- Q: What runs orders, refunds, tax, customers, coupons and stock? → A: Medusa, the most used TypeScript shop system. No own order system and no little-known package.

## Decided Systems

The owner chose these, so the plan does not reopen them. Details and versions are in [technical-direction.md](technical-direction.md).

| System | Job |
| --- | --- |
| Next.js with Tailwind and shadcn | Everything customers see |
| Medusa | Dishes, prices, stock, carts, customers, orders, payments, refunds, VAT and coupons, with its admin |
| Payload | Pages, articles, questions, photos and menus |
| Mollie | Taking and refunding online payments |
| Dokploy | Hosting |

**Hard rule from the owner: use as many of Medusa's own features as possible, and build ourselves only what is absolutely needed.** For every part the order is: a feature of Medusa, then of Payload, Next.js, PostgreSQL or the browser; an official plugin or guide; an extension of one of these; an established and widely used library; own code. Each piece of own code needs a written reason in the plan why the others do not work. The list per part is in [technical-direction.md](technical-direction.md). Medusa's paid Enterprise parts are not used.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Order and pay for pickup (Priority: P1)

A hungry customer opens the menu on a phone, picks a dish with its options, chooses a pickup time, pays online or chooses to pay in the shop, and gets a confirmation. No account is needed.

**Why this priority**: This is what the shop earns its money with.

**Independent Test**: Order one dish with a required choice and a paid extra, book a pickup time, pay in the payment provider's test mode, and compare the confirmation, amounts and points with the same order in the current shop.

**Acceptance Scenarios**:

1. **Given** a dish with required and optional choices, **When** the customer changes a choice, **Then** the price changes at once and choices that no longer apply disappear.
2. **Given** a filled cart, **When** the customer opens the checkout, **Then** only pickup times that fit the opening hours, the preparation time and the free places are offered.
3. **Given** one free place at a pickup time, **When** two customers order it at the same moment, **Then** one gets it and the other is asked to choose another time without losing the cart or form.
4. **Given** a paid order, **When** the payment message arrives twice, **Then** the order is paid once, with one confirmation and one kitchen receipt, and its points are added once, after pickup.
5. **Given** a cancelled or failed payment, **When** the customer returns, **Then** they can pay for the same order while the pickup time is held, or afterwards if that time still has a free place and enough preparation time. Otherwise they read why and can order again.
6. **Given** a price or stock change after a dish was added, **When** the customer places the order, **Then** they see the change and must agree before paying.

---

### User Story 2 - Receive, prepare and hand over orders (Priority: P1)

Staff see each new order at once in the dashboard and in Telegram, the kitchen receipt prints, and they move the order from received to preparing, ready and picked up. The customer hears when it is ready or late.

**Why this priority**: An order nobody sees is worse than no order.

**Independent Test**: Place a test order, follow it through every status on both channels, print it, delay it and cancel it with a refund.

**Acceptance Scenarios**:

1. **Given** a new valid order, **When** it is placed, or paid if the customer pays online, **Then** it appears in the dashboard and in Telegram within 10 seconds and one receipt is ready to print.
2. **Given** a staff member marks an order ready in Telegram, **When** another looks at the dashboard, **Then** it shows as ready within 10 seconds, with who did it and when.
3. **Given** two staff members press a button on the same order at the same time, **When** both arrive, **Then** the change happens once and the second person sees that it was already done.
4. **Given** a paid order, **When** staff cancel it and confirm, **Then** the money goes back once, points and stock are corrected, and the customer gets a message.
5. **Given** the refund fails, **When** the provider refuses it, **Then** staff get an alert with the amount and what to do.
6. **Given** a paid order with three dishes, **When** the owner refunds one, **Then** only that amount goes back, the VAT and points follow, and the order stays open for the rest.
7. **Given** a refund request that got no answer, **When** staff try again, **Then** the customer never gets the money twice.
8. **Given** a printer that did not answer, **When** it is unknown whether the receipt came out, **Then** the job is marked uncertain and never prints again by itself.

---

### User Story 3 - Switch without losing anything (Priority: P1)

On one evening the old shop closes, the last data is copied and checked, and the new shop opens at the same address before the next lunch.

**Why this priority**: The switch touches every customer, order and point at once.

**Independent Test**: Rehearse the full switch on a copy of the live data at least twice, including the way back.

**Acceptance Scenarios**:

1. **Given** a copy of all live data, **When** it is moved, **Then** the numbers of customers, orders, points, coupons, reviews and form requests are equal, and so are the total order value and total points balance.
2. **Given** an open preorder or an order for a later day, **When** the new shop opens, **Then** staff see it with its pickup time, payment state and items.
3. **Given** any address of the old shop that Google knows, **When** it is opened, **Then** it shows the same page or goes in one step to the page that replaces it.
4. **Given** a payment started in the old shop, **When** its message arrives after the switch, **Then** the new shop processes it on the right order.
5. **Given** a pay, order, sign-in or stop link in an old message, **When** it is opened after the switch, **Then** it works or explains what to do.
6. **Given** a failed check during the switch, **When** the owner decides to stop, **Then** the old shop is open again before 12:00 with its data unchanged.

---

### User Story 4 - Account, points and saved dishes (Priority: P2)

A customer signs in with email and password, a link by email or Google, sees earlier orders, orders again, spends points, saves dishes and changes their details.

**Why this priority**: Returning customers bring repeat orders, but ordering also works without an account.

**Independent Test**: Sign in as a moved test customer, reorder, spend points, change the address and email, and compare the points with the old shop.

**Acceptance Scenarios**:

1. **Given** an existing customer, **When** they sign in for the first time after the switch, **Then** they reach the same account without registering again.
2. **Given** an earlier order, **When** the customer orders it again, **Then** the available dishes go into the cart at today's price and missing dishes or choices are named.
3. **Given** a points balance, **When** points are spent at checkout, **Then** they are reserved for that order and come back if it is cancelled or never paid.
4. **Given** an earlier guest order with an email address, **When** the same person signs in with that confirmed address, **Then** they can add it, and they see how many orders and points were added.

---

### User Story 5 - Packages, coupons and preorders (Priority: P2)

A customer buys a package with a discount, uses a coupon or the welcome offer, or orders a dish that is only available on a certain day.

**Why this priority**: These raise the order value and use the most complex price rules.

**Independent Test**: Run a fixed list of example carts through the old and new shop and compare every amount.

**Acceptance Scenarios**:

1. **Given** a package with choices, **When** it is added, **Then** its price follows its own rule: sum, percentage off, amount off or fixed price.
2. **Given** a coupon with a minimum, an end date or a limit per person, **When** it does not apply, **Then** the customer reads why in plain Dutch.
3. **Given** a preorder dish, **When** its order deadline has passed, **Then** it can no longer be ordered, and a cart with it says so.
4. **Given** the welcome offer, **When** a customer has ordered before, **Then** it is refused, also when only the phone number is the same, and the customer sees the new total before ordering.

---

### User Story 6 - Manage the shop (Priority: P2)

The owner changes dishes, prices, choices, allergens, photos, packages, pages, opening hours and settings without a developer. Staff change availability and see today's figures; the owner also changes pickup days and sees all reports.

**Why this priority**: The menu and hours change often and must not need code.

**Independent Test**: Give the owner a list of ten everyday changes and let them do each one without help.

**Acceptance Scenarios**:

1. **Given** a new price, **When** the owner publishes it, **Then** visitors see it within one minute and existing orders keep their old price.
2. **Given** a sold-out dish or choice, **When** staff switch it off on either channel, **Then** it cannot be ordered from that moment.
3. **Given** a day with orders, **When** the owner closes it, **Then** they see the affected orders, can move them, and see which customers still have to be told.
4. **Given** a staff member without owner rights, **When** they open an owner-only setting or action, **Then** it is refused and recorded.

---

### User Story 7 - Find the shop and a dish (Priority: P2)

A visitor finds the shop through Google, searches a dish with everyday words and spelling mistakes, filters on diet and allergens, and reads the pages about catering, the shop and the articles.

**Why this priority**: Visitors bring orders, and losing Google positions is hard to repair.

**Independent Test**: Compare every page type with the old shop on content, title, description, structured data and look.

**Acceptance Scenarios**:

1. **Given** a search such as "shoarma" or "spicy", **When** the visitor types it, **Then** the same dishes come up as in the current shop.
2. **Given** any public page type, **When** Google's check runs, **Then** it reports no errors in the structured data.
3. **Given** a visitor who refuses cookies, **When** they browse and order, **Then** all statistics and marketing stop, their cookies are removed and ordering works fully.

---

### User Story 8 - Catering, contact and newsletter (Priority: P3)

A visitor asks for catering, sends a question or signs up for the newsletter. Staff see the request, and the owner assigns and closes it.

**Why this priority**: Valuable, but few requests compared with orders.

**Independent Test**: Send each form once, with mistakes first, and follow the request to closed.

**Acceptance Scenarios**:

1. **Given** a form with a mistake, **When** it is sent, **Then** the field shows what is wrong and nothing typed is lost.
2. **Given** a valid catering request, **When** it is sent, **Then** the visitor reads that the shop will call, and staff see it in the dashboard and in Telegram.
3. **Given** a newsletter signup, **When** the address is not yet confirmed, **Then** no newsletter is sent to it.

### Edge Cases

- A payment succeeds after the held pickup time has expired: the order is kept, also when that time is full, staff are alerted and the customer is offered another time or a refund.
- The payment provider, mail, SMS, Telegram, search or Google is down: ordering continues where possible, messages are sent later, and staff see what is waiting.
- The database or the server restarts during a checkout: the customer is never charged without an order that staff can see.
- The clock changes between summer and winter time: pickup times stay correct.
- The shop closes while somebody is checking out: the customer is told and keeps the cart.
- A refund is larger than what is left to refund, or is asked twice: it is refused.
- A dish, choice or package in an old cart no longer exists: the cart opens and says what was removed.
- Two moved customers share an email address in different spelling: the move stops for that case and reports it.
- An old order has a dish that no longer exists: the order still shows its name, choices and price of that time.
- A preorder is placed before a VAT change and collected after it: the rate follows the date rule in the requirements.
- A customer pays online after choosing to pay in the shop: the order counts as paid and staff are told not to collect again.
- Many people order in the same minute at dinner time: nobody gets a database error.
- A customer asks to delete their data: account data goes, and what the tax law requires stays without being used for anything else.

## Requirements *(mandatory)*

### Functional Requirements

**Menu and dishes**

- **FR-001**: The shop MUST show every dish with price, photo, description, ingredients, allergens, diets, availability and deposit. Visitors MUST be able to filter on vegetarian, spicy, category and ingredient, together with a search word, and share the result as an address. Existing allergen addresses MUST keep showing the dishes that contain that allergen.
- **FR-002**: A customer MUST be able to save allergens to avoid. The shop MUST then warn on every matching dish, refuse to add it, and switch off matching choices with the reason.
- **FR-003**: The allergens of a dish, of each choice and of every dish in a package MUST be visible before ordering and available at pickup. A dish without checked allergen information MUST say so. Saved allergens are stored only after clear consent, which can be withdrawn. Saved allergens that move from the old shop, which kept no consent, keep warning; the customer is asked for consent at the next visit to the account, and "no" deletes them. Publishing a dish with unchecked allergens asks for confirmation first and is not refused.
- **FR-004**: Dish choices MUST support one or several answers, a minimum and maximum, required and optional groups, a help text, a default, extra prices, own stock per choice, and groups that appear only after a certain answer. A required single choice starts with the first available answer. A price that depends on a required choice is shown as "from". An answer that is no longer available MUST be named and chosen again before ordering.
- **FR-005**: Search MUST find dishes, packages and pages with parts of words, synonyms and spelling mistakes, as the current search does.
- **FR-006**: Related dishes, reviews and saved dishes MUST work as today. Everyone can review a dish with 1 to 5 stars and a text, and every review waits for approval. A review from someone who picked up that dish is marked as a real buyer, checked against the order: by the account, or for a guest by the private order page or the link in the review request; the page says that others are not checked. Saving dishes needs an account.
- **FR-007**: The shop MUST show whether pickup and the store are open now, with separate hours, closed days and the last time to order for today.

**Cart, prices and checkout**

- **FR-008**: The server MUST calculate all prices, discounts, deposits, 9% and 21% VAT and points. Prices are shown including VAT. Discounts are divided as today: a package discount in proportion to the dish prices, a fixed amount and points per piece, with a fixed rule for the last cent, so that lines, VAT and total always agree. A dish MUST NOT be published without a VAT rate.
- **FR-009**: The deposit MUST be its own amount on every order, receipt, refund and report. It keeps today's VAT treatment until the bookkeeper approves another, and it earns no points.
- **FR-010**: The cart MUST be kept between visits as long as today, and a guest cart MUST join the account's cart at sign-in without losing dishes from either. Customers MUST be able to change the choices of a dish or package in the cart and undo a removal, and see up to 6 extras that are not in it yet.
- **FR-011**: The shop MUST enforce the current limits on number of items, items per dish and weight per order, counting the dishes inside packages, and explain each limit when it is reached.
- **FR-012**: Packages, coupons, the welcome offer and points MUST follow the rules below. The package discount is calculated on the basic dish prices, coupons and points on the line prices without the package discount, and the package discount is taken off last, never below zero, as today. The exact order is in [money-rules.md](money-rules.md) (M10). The remembered welcome offer is applied by itself only when no other coupon is in the cart. Points may be combined with a coupon. A coupon that is set to stand alone combines with no other coupon and with no points: added later it replaces them, added first it keeps them out, as today. A package discount combines with all of them. The live coupons confirm this before the plan.
- **FR-013**: A package has fixed dishes and amounts. Its discount MUST be calculated on the basic dish prices, with extra costs of choices on top. It MUST be refused when one of its dishes is unavailable, naming that dish, and be changed or removed as a whole.
- **FR-014**: Coupons MUST support every condition a current coupon uses. A limit per person counts orders with the same account, email address or phone number. Visiting the welcome page MUST remember the offer, apply it when the cart qualifies, and remove it when it no longer does.
- **FR-015**: Points MUST be earned on the amount paid without deposit and added after pickup; until then they show as pending. Spending follows the current minimum and maximum. An order that is not picked up earns nothing, and spent points return only if it was not paid. A partial refund reduces earned points in proportion. Customers see the next expiry date. A partial refund also gives spent points back in proportion. An order with nothing to pay counts as not paid. After a full refund, earned points follow the setting for cancelled orders.
- **FR-016**: A cart with a preorder dish MUST offer only that dish's pickup day, for the whole order. Preorders for different days MUST be refused in one order, with the reason.
- **FR-017**: Customers MUST be able to order without an account and without an email address, for pickup only. The checkout asks for first name and a valid phone number, and optionally last name and a note, and the customer confirms that they collect the order themselves. Typed details and the chosen time MUST survive a reload. An email address may be filled in. The customer gets a confirmation they can keep by email, or by SMS with a link to the order page when no address was given and SMS is on. While SMS is off (C45), the checkout and the order page MUST say that no message comes, and the order page MUST let the customer copy or print its private link.
- **FR-018**: Every order MUST have a private page that keeps working and has its own text and next step for paid, waiting for payment, failed, cancelled, refunded and paid too late, with progress from received to picked up. Without the private link or the right account it shows no order details.
- **FR-019**: Pickup times MUST follow the opening hours, days with other hours, closed days, preparation time and places per time. The number of days offered MUST equal the number the shop tells customers. Full times are visible but cannot be chosen, and when no time is left the customer reads what to do.
- **FR-020**: A pickup time and limited stock MUST be held for an order that is waiting for online payment, for the set period, and freed afterwards. An order that is paid in the shop keeps both until it is picked up, cancelled or marked as not picked up. In that last case the time is freed and the dish stock is not given back.
- **FR-021**: The shop MUST offer the payment methods that are active today, including paying in the shop. An order paid in the shop is recorded as paid when it is marked picked up, with person and time; until then it counts as still to receive.
- **FR-022**: The last button MUST say that ordering means paying. Before ordering, the customer MUST be able to see the seller's registered name, address, contact details, Chamber of Commerce and VAT number, the total, the ways to pay and whether a cooling-off period applies. That text is right per kind of dish: fresh food has none, and for sealed drinks and packaged goods it says what counts. Next to the reviews the shop explains where they come from, how it checks them and how the score is made. Every price change is kept with its date. A "was" price is the lowest price of the past 30 days from that history; until 30 days are known, no "was" price is shown.
- **FR-023**: The owner MUST be able to stop and restart online ordering at once. The menu stays visible, visitors read that ordering is off, and orders already placed can still be viewed and paid. The owner can still enter an order for a customer while ordering is off.
- **FR-024**: Each order MUST keep the names, choices, prices, VAT and discounts of the moment it was placed.
- **FR-025**: A payment, refund or cancellation MUST change an order at most once, whatever order the messages arrive in.
- **FR-026**: A payment that is double, late, for another amount or for a cancelled order MUST be kept, shown to staff at once, and never change the order silently. An online payment on an order that was to be paid in the shop marks it paid. A double payment, and a payment for an order that is already cancelled, is paid back by itself; staff and the customer are told.
- **FR-027**: A chargeback, or a refund made outside the shop, MUST appear on the order and in the reports of the day it happened. Staff are told at once. The order keeps its state, and that amount can no longer be refunded.

**Customers**

- **FR-028**: Customers MUST be able to sign in with a password, a link by email or Google, connect and disconnect Google, and reset a password. A sign-in link works once and for 15 minutes. A new email address is confirmed within 1 hour, and the old address gets a link that undoes the change for 7 days and signs out every device.
- **FR-029**: Customers MUST be able to see, search and repeat orders, and manage details, several addresses, message preferences, points and saved dishes. Ordering again MUST also work for guests from the private order page and from emails. A package that is no longer possible is added as separate dishes, and the customer is told. A customer with a confirmed email address can add earlier guest orders with that address, and sees how many orders and points were added.
- **FR-030**: Staff MUST be able to find, download and erase the data of a customer or guest by email or phone, including form requests. Erasing waits until open orders are finished.
- **FR-031**: The points history MUST record every point earned, spent, returned, expired or corrected, and the balance MUST always equal that history. A negative balance is shown to staff and settled with later points.

**Staff**

- **FR-032**: Staff MUST be able to do every action and command in the inventory with the role and confirmation shown there: all of them in the dashboard, and in Telegram everything Telegram can do today.
- **FR-033**: Staff MUST be able to mark a ready order as not picked up once its pickup time has ended, and later still mark it picked up or cancel it. They MUST be able to mark several ready orders of today picked up after one confirmation; orders that no longer qualify are skipped and named.
- **FR-034**: A delay MUST move an order by 15 minutes only when that time is valid and has a free place. Placing an order in a full time MUST need an extra confirmation and be recorded. A closed day keeps its reason and the person.
- **FR-035**: Staff MUST be able to switch a dish or choice off until tomorrow, after which it returns by itself unless someone changed it. They MUST see everything that is off, with a reminder to do the same at Thuisbezorgd. The owner MUST be able to set stock numbers and, per dish, hide a choice or change its price, name or stock.
- **FR-036**: Staff MUST be able to find customers and guests by part of a name, email or phone number, and see contact details, orders, points history and expiry. The owner MUST be able to correct an account and send a password link.
- **FR-037**: Each order MUST have one Telegram card per chat that updates itself. Topics, silent messages, chosen events per chat and all current commands stay. A button on a card from the old shop MUST change nothing and point to the current order.
- **FR-038**: Staff MUST get an alert, once per event, for each case in the inventory. It names the order or dish, what happened and what to do.
- **FR-039**: Staff work in Medusa's own dashboard, in Dutch, on a separate address. What it lacks, such as the pickup board, printing, reports, form requests and points, is added inside it. It and Telegram MUST use the same rules and permissions, and every staff action MUST be recorded with person, time and result.
- **FR-040**: Actions that cannot be undone MUST ask for confirmation, and an old confirmation button MUST NOT work a second time.
- **FR-041**: Staff accounts MUST have the roles owner and staff, separate from customer accounts, with a second step at sign-in. The owner MUST be able to add, change and remove staff and link their Telegram account, and removal works at once everywhere. This counts for every place staff sign in: the dashboard, the content admin and Telegram.
- **FR-042**: The action log MUST also hold refused, cancelled and expired actions and views of personal data. It can be filtered and nobody can edit it.
- **FR-043**: The existing print connector MUST keep working, with receipts on 80 mm and A4 and the same protection against double printing. Stations that are paired today MUST keep working without pairing again. The print screen MUST offer everything in the inventory, and a receipt whose order changed after it was queued MUST NOT print.
- **FR-044**: The morning report MUST arrive at 09:00 and the evening report at 21:00. The sales, points, deposit, preorder and review overviews MUST be available on request. The shop MUST offer every report, period, comparison and download in the inventory.
- **FR-045**: Every report MUST say which date it uses and whether unpaid, cancelled and refunded amounts are in it.

**Managing orders, refunds and tax**

- **FR-046**: Staff MUST be able to find orders by number, name, phone, email, dish, date, pickup time, status and payment, and open one page with items, amounts, VAT, payment, refunds, messages, prints and full history.
- **FR-047**: Whole orders, single items and free amounts MUST be refundable, by the role in the inventory. Before confirming, the person sees what is refunded, the VAT in it, and what happens to points and stock. A free amount is divided over the VAT rates in proportion to what is left of the order. Refunding everything that is left before pickup cancels the order. After pickup the order stays picked up and shows that it was refunded.
- **FR-048**: An online payment MUST be refunded through the payment provider, and shown as requested, done or failed. Before a refund without an answer is tried again, the shop first asks the provider whether it exists. A refund of a payment made in the shop is recorded as paid back by hand.
- **FR-049**: The owner MUST be able to enter an order for a customer, and change the contact details, pickup time and items of an open order. A change in the amount shows what must still be paid or paid back. A paid order that becomes more expensive stays valid; the difference is paid through a link or at pickup. Coupons and points already on the order stay. A package that is no longer complete loses its discount.
- **FR-050**: A placed order, payment or refund MUST never be deleted or silently changed. A correction is a new entry with person, time and reason. The only exception is erasing personal data at a lawful request: amounts, VAT and dishes stay, and the erasure is recorded.
- **FR-051**: The owner MUST be able to see and download, per day, month, quarter or own period: sales with and without VAT, VAT per rate, discounts, deposits, refunds and payment method. Refunds count in the period in which they were made.
- **FR-052**: The totals of a period MUST equal the sum of its orders and refunds to the cent, and online payments MUST be compared with what the provider reports. Differences are shown.
- **FR-053**: Changing a VAT rate MUST work from a chosen date and never change earlier orders. The tax report and the VAT rate use one date, confirmed by the bookkeeper before that part is built; until then the date of today's VAT return counts.
- **FR-054**: Every order MUST have a receipt with its date and number, the seller's name, address and VAT number, each item, discount and deposit, and the amount and VAT per rate. A refund has its own receipt that refers to the original. A business customer can get a full invoice.

**Content and Google**

- **FR-055**: The owner MUST be able to edit, preview, publish and restore dishes, packages, pages, articles, questions, photos, menus and opening hours, and change every setting in the inventory. The owner MUST also be able to approve and answer reviews, manage redirects and see addresses that were not found, copy and reorder items, replace a photo everywhere, keep photos in folders, and import and export dishes.
- **FR-056**: Form requests MUST support every function in the inventory, and the owner chooses which forms appear in Telegram. The catering form asks for name, phone, date from tomorrow, number of people and optional wishes. The contact form asks for name, email and message and sends a receipt. A doubtful request is kept for staff to judge.
- **FR-057**: Every public page of the current shop MUST exist with the same content and design, including the menu book and the error pages. The menu board MUST keep its six TV and print designs with their settings and downloads, always with current dishes and prices.
- **FR-058**: Every known old address MUST work or redirect in one step, including the redirects that exist now.
- **FR-059**: Titles, descriptions, structured data, sitemap and social previews MUST be at least as complete as today. Search results and ingredient, allergen and diet pages stay out of Google, and cart, checkout and account stay out of the sitemap. A renamed page or category MUST redirect by itself. Filter addresses, printed QR addresses, the text summary for AI services and the standard change-password address MUST keep working.
- **FR-060**: The Google menu, Merchant Center products and statistics MUST keep the same product and package ids, and every event its name, moment and details. An order counts as placed when it is placed and as a sale only when it is picked up, each once and only as the cookie choice allows. Private links MUST never reach a measuring service.
- **FR-061**: The cookie notice MUST offer the same choices per kind and keep the choice a visitor made earlier. Basic statistics and order origin run only until the visitor refuses. Every service that needs consent MUST be off until the visitor chooses it. Refuse and accept are on the same first layer, look equal and take equally many steps; nothing is ticked beforehand. Statistics without consent have no link with advertising. The shop is ready to measure ads bought at Google later: that measuring is a separate service that starts only after a yes to marketing. The visitor can change the choice at any time and open the map without accepting marketing.

**Messages**

- **FR-062**: Every message in the inventory that is switched on today MUST exist with the same moment, conditions, content and design, readable on a phone, in dark mode and as plain text. A guest without an email address gets the confirmation, ready, delay and cancelled messages by SMS while SMS is on. While it is off (C45), staff MUST read at the order that this customer gets no messages and must be called. The owner MUST be able to switch each message on or off, and staff MUST be able to send order mails again.
- **FR-063**: A review request MUST go only to a customer who saw the notice and did not object, after the set delay and at most 7 days after pickup, not again within the set pause, with a one-click way to stop.
- **FR-064**: A message that fails MUST be tried again and MUST never be sent twice for the same event. Staff MUST see messages that keep failing.
- **FR-065**: The daily number of order emails MUST NOT be limited by a mailbox. An address that does not exist or complains gets no more mail, and staff see it on the customer.
- **FR-066**: Emails to the shop's current addresses MUST keep arriving in a normal mailbox before, during and after the switch, with the old mail kept. A customer's answer to a shop email MUST arrive there too.

**Security and privacy**

- **FR-067**: Sign-in, password reset, forms, coupons, checkout and searches for customer data MUST each have a limit on attempts, at least as strict as today, with a clear message.
- **FR-068**: A payment, chat or printer message MUST be proven genuine before it changes anything, and a payment state is always read from the provider itself.
- **FR-069**: Telegram MUST accept only personally linked accounts in approved chats. Each printer station has its own key, which can be withdrawn and gives access only to its own jobs.
- **FR-070**: Uploads MUST be limited in type and size, checked on content, and cleared of hidden location data. A customer MUST NOT be able to see another person's order by changing an address or number.
- **FR-071**: Each kind of personal data MUST have a fixed period after which it is deleted or made anonymous automatically, also in backups, staff chat and connected services. Orders are kept 7 years, counted from the end of the year in which they were finished, form requests 1 year after closing, where a request that nobody touched for a year closes by itself, and technical data such as internet addresses 90 days. Accounts stay until the customer deletes them.
- **FR-072**: On launch day the privacy and cookie texts MUST name every service that receives personal data, with purpose, period and country. These texts, the cookie notice and the cookie list say "je", as the rest of the shop (C27); today they say "u".
- **FR-073**: Every change MUST be checked automatically for secrets, customer data, server addresses and sales figures before it reaches the public repository. Anything found there is replaced, not only removed. This also covers the files that are already in the repository; its history stays as it is.

**Moving and running**

- **FR-074**: Everything under "Data that moves" in the inventory MUST move, each record with its old number kept for reference. Existing order numbers stay visible and searchable, and new numbers continue after the highest old one. An opt-out MUST still work after the move. A message, print or statistic that the old shop already sent MUST NOT be sent again.
- **FR-075**: The move is one-time work with scripts that are thrown away afterwards, not a part of the shop (C36). It MUST give the same result each time it starts from an empty database, and MUST report every record that was skipped or changed.
- **FR-076**: The move itself MUST NOT send a message, print a receipt or change points. Every unpaid order is checked with the payment provider before the last copy.
- **FR-077**: Payments, refunds and chargebacks that started in the old shop MUST be processed in the new shop, also when their message arrives after the switch.
- **FR-078**: From the start of the last copy, the old shop MUST accept no change and send no message. Only one shop may ever send messages, take payments or print. Visitors see when ordering opens again.
- **FR-079**: The secure connection of every address, and the arrival of mail from the new sender at the large mail providers, MUST be proven before visitors are sent to the new shop. A written plan names each step, its time, who decides and the last moment to go back.
- **FR-080**: A complete, readable copy of the old shop's order and tax data and the result of the comparison MUST be kept for the whole legal period, apart from the old hosting, before that hosting ends. All other personal data follows the periods above, and a request to erase also reaches the copy.
- **FR-081**: For 7 days after the switch there MUST be a rehearsed way back that keeps every order, payment and point made in the new shop.
- **FR-082**: Work on the new shop MUST NOT start a deploy of the current shop.
- **FR-083**: The database and photos MUST be saved outside the server. After a failure no more than 5 minutes of orders and payments may be lost, the shop is open again within 2 hours, and missing payments are recovered from the provider. A restore MUST be proven before the switch and every three months.
- **FR-084**: Staff MUST get an alert within 5 minutes when a test of the menu, cart, checkout or payment connection fails, or when an order has not reached staff. The owner MUST see the last successful run of every background job and the state of Telegram and the printer.
- **FR-085**: Every release after launch MUST first save the data, stop if that fails, check the home page, menu, cart and checkout afterwards, and have a tested way back that keeps orders placed since.
- **FR-086**: Test systems MUST NOT send messages to real customers, take real money or appear in Google.
- **FR-087**: The inventory MUST be completed from the live shop with the exact value of every setting and rule, and approved by the owner before the plan. The launch MUST NOT happen while any requirement, inventory line or success criterion marked "before launch" is open. A part that is late moves the launch; it is never left out.
- **FR-088**: The current shop MUST stay unchanged during the build, except for emergencies: a serious fault, a wrong price, a sold-out dish or changed opening hours. Each emergency change MUST also reach the new shop.
- **FR-089**: Every part built for this shop MUST have its own new automatic tests, and every customer and staff flow a test in a real browser. They are written during the build and run in one round at the very end, together with all code checks. The shop MUST NOT go live before that round is fully green.

### Key Entities

- **Dish**: what is sold, with price, VAT rate, deposit, allergens, availability and choice groups.
- **Choice group and choice**: a question about a dish and its answers, with extra price, stock and conditions.
- **Package**: several dishes with fixed amounts and their own price rule.
- **Cart**: what a visitor wants to order; belongs to a guest or a customer.
- **Pickup time**: a period on a day with a number of places, bookings and holds.
- **Order**: a fixed record of what was bought, by whom, for when and for how much, with its status history.
- **Payment and refund**: what the provider reports for an order.
- **Customer**: contact details, sign-in methods, addresses, message choices and saved dishes.
- **Points entry**: one change in a customer's points, with its reason and expiry.
- **Coupon**: a discount with its conditions and use.
- **Print job**: one receipt for one printer, with its attempts.
- **Staff member and action record**: who may do what, and what they did.
- **Form request**: a catering, contact or newsletter request and its handling.
- **Page, article and photo**: content the owner manages.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (Before launch): A first-time customer on a phone can go from the menu to a placed order in under 2 minutes.
- **SC-002** (Before launch): In the agreed list of at least 100 example carts, every price, VAT amount, discount, deposit and points amount equals the current shop to the cent, except for differences the owner approved in writing.
- **SC-003** (Before launch and during the switch): In two full rehearsals and the real switch, no customer, order, point or form request is missing.
- **SC-004** (Before launch): The cart and checkout respond at least twice as fast as the current shop, measured from the same place on the same day. On 26 December 2026 the cart answered in 0.64 to 0.81 seconds.
- **SC-005** (Before launch): The home page and menu are no slower than today and score "good" on Google's three page experience measures on a phone.
- **SC-006** (Before launch): With 50 people ordering at the same moment, no order is lost or doubled, no pickup time is overbooked except by a payment that arrived after its hold ended or by the owner's own choice, and nobody sees a server error.
- **SC-007** (Before launch): Every public page type is compared with the current shop on phone and computer, and the owner approves it.
- **SC-008** (Before launch): Every address in the current sitemap and redirect list opens the right page, with at most one redirect.
- **SC-009** (Before launch): Staff complete one full day of test orders in the dashboard and in Telegram without using the old shop.
- **SC-010** (During the switch): Online ordering closes no earlier than 21:00 and opens before 12:00 the next day.
- **SC-011** (After launch): In the first four weeks, the share of visitors who place an order is at most 10% lower than in the four weeks before the switch.
- **SC-012** (Before launch): For three past quarters, sales, refunds and VAT per rate in the new tax report equal a calculation made directly from the old orders and refunds to the cent, and every difference with the old reports is explained.
- **SC-013** (Before launch): All main flows can be used with a keyboard and a screen reader and pass WCAG 2.2 AA.
- **SC-014** (Before launch): Before the plan the inventory is complete and approved, and on launch day every line of it is checked, with none open.

## Assumptions

- **Not included**: own delivery, other languages, new sales features, a new design and an online supermarket. Delivery stays at Thuisbezorgd.
- "Same design" means the same layout, colours, type, photos and motion to the eye, not the same pixels.
- Old faults are not copied. A difference found on purpose goes on a list for the owner.
- Business rules come from the current code and live settings. Where they disagree, live behaviour counts.
- The menu board keeps its current designs; choosing one of the saved TV designs is separate work.
- Customers need not do anything before the switch. People may have to sign in once more.
- Carts that are open at the moment of the switch may be lost; accounts, orders and saved dishes are not.
- The bookkeeper confirms three things in writing before the tax part is built: the date for the VAT rate and tax report, the VAT on deposits, and whether receipts are enough or invoices are needed.
- The legal points come from a review of official Dutch and EU sources. Only for saved allergens could the official page not be read, so the shop asks clear consent for them (FR-003). None of it is legal advice.
- The owner arranges the end or extension of the Hostinger plan and chooses the mail provider if the mailbox leaves it.
- The owner is available within a day for approving pages, the list of price differences and the switch itself.
