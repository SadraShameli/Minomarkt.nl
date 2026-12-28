# P21 Customers for Staff

## What this part does

Staff find a customer or guest, see their orders and points, and can give or erase their data. The owner corrects points and accounts, makes coupons, and approves and answers reviews. All of it is inside Medusa's dashboard, in Dutch. Telegram uses the same functions (P17).

## Finding people

| Way in                      | What it finds                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Medusa's own list "Klanten" | Accounts, and guests who gave an email address. Search on name, email and phone, as Medusa has it            |
| Page "Klantgegevens"        | The same, and guests without an email address, from their orders. This is the only place that finds everyone |

Search takes at least 2 characters and shows at most 24 people, newest order first. A phone number is found however it is typed: `06 12 34 56 78`, `0612345678`, `+31612345678`, also a part of at least 6 digits. A guest is one person per email address; without one, per phone number; without both, per order. An account and guest orders with the same address are shown as two results next to each other, with "zelfde e-mailadres", because only the customer can join them (FR-029).

A result shows name, email, phone, number of orders and "gast" or "account". Opening one writes a line in the action log.

### One customer

| Block                   | Shows                                                                                                                                                                                                            | Where                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Contact and orders      | Name, email, phone, addresses, orders with our own states                                                                                                                                                        | Widgets, the same as for a guest                 |
| Punten                  | Balance, pending points per open order, points held by an unpaid order, next expiry; a negative balance with "wordt verrekend met nieuwe punten"; history: day, kind, points, order, reason, person. 20 per page | Widget                                           |
| Bewaarde gerechten      | The dishes, with a link                                                                                                                                                                                          | Widget                                           |
| Berichten               | Newsletter, review requests, reminder: on, off or refused, with the day. Whether measuring was refused                                                                                                           | Widget                                           |
| Allergenen              | The allergens to avoid and when the customer agreed                                                                                                                                                              | Widget, staff too, because they matter at pickup |
| E-mailadres geblokkeerd | Reason and day, "Weer toestaan" for the owner                                                                                                                                                                    | Widget                                           |
| Account                 | Since when, ways to sign in, confirmed or not, last sign-in; the owner's actions                                                                                                                                 | Widget                                           |

A guest has no such page when there is no email address. "Klantgegevens" then shows contact, orders and the two buttons for their data.

## Correcting an account

Owner only, with a confirmation that shows old and new.

| Action                            | What happens                                                                                                                                                                                                                                                                                                     |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name or phone                     | Changed on the account. Placed orders keep theirs                                                                                                                                                                                                                                                                |
| Addresses                         | Add, change, delete and choose the default address, with the same fields and checks as in the account (P14): label, first and last name, company, postcode, street, house number, town, phone. When the default is deleted, none is the default until one is chosen. Placed orders keep theirs                   |
| Email address                     | Refused when another account has it. The sign-in with a password moves along, the new address counts as not confirmed, all devices are signed out, open links stop working. The old address gets the mail "Het e-mailadres van je account is gewijzigd", and the question says so only when that mail can go out |
| Account maken voor een gast       | A guest with an email address gets an account without a password, with the mail "Nieuw account, wachtwoord instellen". When the address is blocked, the question says that no mail goes there, as for a password link. Refused when the address has an account                                                   |
| Bestelling van een gast toevoegen | One order of a guest, by its number, comes on this account. The question names the order, the account and the points that come along. Refused for an order of another account                                                                                                                                    |
| Wachtwoordlink sturen             | A link to choose a password, for 24 hours. At most 5 a day per customer                                                                                                                                                                                                                                          |
| Overal uitloggen                  | Every session of that customer ends                                                                                                                                                                                                                                                                              |
| Google ontkoppelen                | Only when another way to sign in is left, or together with a password link                                                                                                                                                                                                                                       |

## Points

### The rules, as they are live (Live values: Points)

1 point per euro, rounded down, €0,05 per point, from 50 points, no maximum, never expire, taken back after a cancel. They are the start values of the setting group `points`; every other value of the settings also works (C1).

| Moment                                 | What is booked                                                                                     | Who books |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- | --------- |
| Waiting for payment                    | Spent points are held for this order. Nothing is earned yet                                        | P02       |
| Order received                         | Points to earn, as pending. Spent points are taken for good                                        | P02       |
| Preparing, ready                       | Nothing changes                                                                                    |           |
| Cancel requested                       | The points used come back at once, as in the first of the three runs of a cancel (M6)              |           |
| Picked up                              | Earned points count. Amount paid, without deposit, after every discount                            | P02       |
| Not picked up                          | Paid: nothing earned, spent points stay spent. Not paid, or nothing to pay: spent points come back | P02       |
| Picked up after all                    | Earned as usual; points that came back are taken again. A shortage gives an alert                  | P02       |
| Cancelled, or payment expired          | Spent points come back, pending points fall away                                                   | P02       |
| Refund of a part                       | Earned points go down, and spent points come back, in proportion                                   | P02       |
| Refund of everything after pickup      | Spent points come back; earned points follow the setting "Punten terugdraaien"                     | P02       |
| The owner puts "picked up" back a step | Earned points go off again and are pending; the next pickup books them                             | P02       |
| Guest orders added to an account       | Points of picked up orders, once per order                                                         | P14       |
| Correction                             | Plus or minus, by the owner                                                                        | This part |
| Expiry                                 | "Vervallen"                                                                                        | This part |

FR-015 is finished by this part: it checks the whole of this table. After each event of an order it compares what the order should have booked with what is booked. A difference is repaired with the same key, or raised as an alert when that is not possible. Today's shop works in the same way.

"Amount paid" is the total after coupon, package discount and points, without the deposit. An order with nothing to pay earns nothing, and counts as not paid when it is not picked up. An order that is paid in the shop also counts as not paid until the pickup.

| Setting                   | Values that work                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| Punten per euro           | Any number from 0, also 0,5                                                               |
| Afronding                 | Down, or to the nearest whole point                                                       |
| Waarde per punt           | Any amount above €0. It is kept on the order, so a later change does not touch old orders |
| Minimum om in te wisselen | 0 or more                                                                                 |
| Maximale korting          | None, a percentage of the dishes including VAT, or a fixed amount                         |
| Vervaldatum               | See "Expiry"                                                                              |
| Punten terugdraaien       | Decides whether earned points go off when everything is refunded after the pickup         |
| Programma aan of uit      | Off: history stays, nothing is earned, spent or expired                                   |

Which points go first: spending and a minus by hand take the oldest. A refund takes off the points of that order first. Points that come back return to the place they were taken from, with their old day. New points first settle a negative balance.

### Correcting

On the page "Punten", in the customer's widget and in Telegram. A whole number from -100.000 to 100.000, not zero, and a reason of at most 120 characters that only the team sees. In the dashboard two fields may be filled in as well: the order it belongs to, and for added points the day on which they expire. Without a day the points follow the setting. The question shows customer, old and new balance. A result below zero is refused. The same confirmation books once. The customer sees "Correctie" in the account, without the reason.

### Expiry

| Setting                                 | What happens at 03:00                                                                                                                        |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Never (live)                            | Nothing                                                                                                                                      |
| After a number of days                  | Points that are older than that and not spent expire. Spending always uses the oldest points first; points that came back keep their old day |
| After a number of days without a change | The whole balance expires when nothing was booked for that long                                                                              |

A correction by hand never expires, unless the owner gave it a day; that is today's rule. One row per customer and night. A negative balance never expires. Pending and held points do not expire. After the setting changes, the new rule counts for points that are earned from then on; for "without a change" it counts at once.

The next expiry is one function for the account, this widget, Telegram and the report. When it cannot be worked out, the screen says so and nothing expires for that customer.

### The page "Punten"

Staff read: customers with a balance, sorted by points; filters "negatief", "vervalt binnen 30 dagen", "met punten in wacht"; the history of one customer. The owner also has "Punten corrigeren…".

## Coupons

### The live coupon (Live values: Coupons)

One: 10%, from €15, once per person, not together with another coupon. It is the welcome offer. The new shop starts with it, with its use per person moved along. Its code is not in this repository.

### The page "Kortingscodes"

This is Medusa's own page for promotions, with our Dutch name, our list, our form and our blocks in it ([why](#medusas-own-coupon-screens)). Owner only. The list shows code, discount, used and limit, made on, last day, minimum, conditions and state: Actief, Gepland, Verlopen, Limiet bereikt, Uitgeschakeld. Filter "Actieve codes", search on code.

| Field                           | Rule                                                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Code                            | 3 to 32 letters, numbers, `-` or `_`, starting with a letter or number. Capitals make no difference. Once in use, for ever: also a code that is switched off |
| Korting                         | A percentage above 0 and at most 100, an amount above €0 for the whole order, or an amount above €0 per piece of the dishes that count                       |
| Minimaal bestelbedrag           | Empty or above €0. Compared with dishes including VAT, before every discount, without deposit (M15)                                                          |
| Maximaal bestelbedrag           | Empty or above the minimum. Compared with the same amount                                                                                                    |
| Niet met aanbiedingen           | On or off. Dishes with an offer price do not count. With an amount for the whole order the code is refused when one is in the cart                           |
| Alleen voor, niet voor          | Dishes and categories, each list empty at the start. Only the dishes that count get the discount; without one the code is refused                            |
| Alleen voor deze e-mailadressen | Empty or a list. `*@bedrijf.nl` counts for everyone with that ending. The address of the account or the checkout must be on it                               |
| Voor hoogstens zoveel stuks     | Empty or at least 1. The discount counts for that number of pieces, the first ones in the cart; it is no reason to refuse                                    |
| Keer per persoon                | Empty or at least 1. Counts account, email and phone together (FR-014)                                                                                       |
| Keer in totaal                  | Empty or at least 1                                                                                                                                          |
| Geldig vanaf, tot en met        | Empty or a day; the last day counts until midnight, Dutch time                                                                                               |
| Niet samen met andere codes     | On or off                                                                                                                                                    |
| Notitie                         | Only for staff                                                                                                                                               |

- Making asks to confirm, with all fields. So does changing and switching off.
- After the first use, code and discount cannot change; the other fields can. Orders that were placed keep their discount (FR-024).
- Switching off counts for the next cart. A cart that has the code loses it with a text; an order that waits for payment keeps it.
- A coupon that was switched off can be switched on again. One that nobody ever used can be deleted, after a question; a used one stays, because orders point to it.
- Free shipping is not a condition here: everything is collected.
- The coupon of the welcome offer shows "Welkomstaanbieding" and cannot be switched off here while the offer is on; the text points to the settings.
- When a person is erased, their address in "Alleen voor deze e-mailadressen" is replaced by its hash, so the condition keeps working. The page then says "1 gewist adres".
- One coupon shows its use: orders with day, amount and state (in wacht, gebruikt, teruggegeven).
- Points and packages have no code, so they are never in this list.

## Reviews

### The live rule (Live values: Reviews)

Everyone may write one, each waits for approval by hand, a request goes 12 hours after pickup and at most once in 30 days (C21, C30). The request itself is P20's.

### The page "Beoordelingen"

Without reviews: "Er zijn nog geen beoordelingen."; without waiting ones: "Geen beoordelingen te controleren". Staff read, the owner decides. Tabs "Te controleren", "Goedgekeurd", "Geweigerd"; filters dish and stars; oldest waiting first. A row shows dish, stars, text, name, day, and "Echte koper" with the order, or "Niet gecontroleerd". "Echte koper" means that the shop checked it: the person was signed in and picked up this dish, or came through the link of the review request or the private order page. Everyone else is "Niet gecontroleerd".

| Action                         | Effect                                                                                                                                                            |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Goedkeuren                     | The review is on the site within a minute and counts in the average                                                                                               |
| Weigeren                       | For what a text says about people, for advertising, or because it is not about this dish; never for few stars. Never on the site. An approved one goes away again |
| Beantwoorden, wijzigen, wissen | One answer of the shop below the review, at most 2,000 characters. Only shown when the review is approved                                                         |
| Terug naar te controleren      | Undo of a decision                                                                                                                                                |

Text, stars and name of a customer can never be changed. A review is refused for what it says about people or for advertising, and not because it has few stars; the page says so, because the site explains how reviews are checked (FR-022). A new review gives the alert `review_new` once.

## Data of a person

Page "Klantgegevens", tab "Gegevens". Staff may do both. FR-030.

### Downloading

Search by exact email address or phone number. Staff see what will be in it, and download one readable file (HTML, opens anywhere) or one for machines (JSON). A customer who asks through the site confirms by mail first and gets a link (P14 asks, this part makes the file). The link opens the page "Mijn gegevens" with one button. It works as often as needed during 7 days, within the limit "Site form" (5 times in 15 minutes); so a download that breaks off can be done again. After 7 days file and link are gone.

| In the file                                                                                          | From                                             |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Account, name, contact, addresses, ways to sign in, earlier email addresses that can still be undone | Medusa, `one_time_link`                          |
| Orders with contact, note, dishes, amounts, payments, refunds, pickup, other collector of old orders | Medusa, `orders`, `payments`, `ledger`, `pickup` |
| Receipts                                                                                             | `document`                                       |
| Points with every entry and the balance                                                              | `points_entry`                                   |
| Saved dishes, allergens with the consent, preferred time, message choices                            | `people`                                         |
| Coupons used                                                                                         | `coupon_use`                                     |
| Reviews with answers                                                                                 | `reviews`                                        |
| Form requests with answers                                                                           | `requests`                                       |
| Newsletter: consent and state; refusals; blocked address; stock alerts                               | `people`, Brevo                                  |
| Coupons that are only for this address: the code                                                     | `coupon_rule`                                    |
| Messages: kind, day, channel                                                                         | `message`                                        |
| Measuring numbers of the past 90 days                                                                | `order_record`                                   |

Not in it: notes of staff about others, keys, and anything of another person. Notes about this person are in it.

Every label, state, way of paying and signing in, channel, dish and allergen is in the language of the file, never a code of the shop. What a person typed, and the text of a consent, stays as it was. The names of messages to staff stay Dutch, as those messages are.

### Erasing

1. Staff search by exact email address or phone number and see what is found and what stays.
   For a guest the page says first: "Vraagt een klant zonder account om zijn gegevens? Bel het nummer eerst zelf terug, zodat je weet dat het van deze klant is." Before downloading or erasing, staff must tick "Ik heb gecontroleerd dat dit nummer van deze klant is." Without the tick nothing happens. For someone with an account or a confirmed email address the mail of step 5 of the site's own request is the check, or staff compare name and an order number.
2. An order that is not finished, or a refund that is not done, makes the request wait. The page says for which order. It runs by itself when that is finished.
3. The confirmation names the person and says that this cannot be undone.
4. Everything below is done, and the page shows per line "gewist", "bewaard" with the reason, or "nog niet gelukt" with what to do.
5. The person gets the mail "Je gegevens zijn gewist", sent before the address goes away.

| Data                                                                                  | What happens                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account with every way to sign in, addresses, profile, allergens, saved dishes, links | Gone; all devices are signed out                                                                                                                                                                      |
| Orders                                                                                | Name, email, phone, address, notes of the customer and of staff, other collector and measuring numbers go. Number, dishes, amounts, VAT, payment numbers and days stay (FR-050)                       |
| Receipts and prints                                                                   | Name and contact replaced; the rest stays                                                                                                                                                             |
| Points                                                                                | The entries stay without a customer. Open pending or held points cannot exist at that moment                                                                                                          |
| Coupon use                                                                            | Stays with the hash of address and phone, so a limit per person keeps working                                                                                                                         |
| Refusals and blocked address                                                          | Stay, as a hash                                                                                                                                                                                       |
| Reviews                                                                               | Removed from the site; dish and stars stay without name and text, and do not count any more                                                                                                           |
| Form requests                                                                         | Gone                                                                                                                                                                                                  |
| Newsletter, waiting signups, stock alerts                                             | Gone, also the contact at Brevo                                                                                                                                                                       |
| The address in the condition of a coupon                                              | Replaced by its hash                                                                                                                                                                                  |
| Messages and their receivers                                                          | Address and content gone in our shop. Lettermint cannot delete a message; what it holds goes by itself after 28 days, and the page says so                                                            |
| Cards in Telegram                                                                     | Made anonymous as far as Telegram allows                                                                                                                                                              |
| Algolia                                                                               | Holds no names; the measuring number of the customer is removed                                                                                                                                       |
| Action log                                                                            | Holds no personal data; the erasing itself is one line                                                                                                                                                |
| Open carts                                                                            | Gone                                                                                                                                                                                                  |
| Mollie, Google, and Bird when SMS is on                                               | What they hold stays for the period of that service: Mollie must keep payments, Bird a list of sent texts, Google Analytics numbers without a name. The page names them, the same as the privacy page |
| Sentry                                                                                | An error report holds the id of the account and the internet address, never a name, email address, phone number or address. Sentry removes it after 30 days                                           |
| Backups                                                                               | Normally go by themselves within 30 days; the page says so                                                                                                                                            |

A person with an account and guest orders: both are found by the address and the phone number of the account, and both are shown before confirming, so staff can leave out an order of someone else with the same phone number.

## Scenarios

1. **Given** a guest who ordered with only a phone number, **When** staff type a part of it, **Then** they are found with their orders.
2. **Given** a customer with -20 points, **When** staff open them, **Then** the negative balance shows; after an order that earns 30 points the balance is 10 (FR-031).
3. **Given** a paid order of €23,80 with €0,30 deposit, **When** it is picked up, **Then** 23 points count; after a refund of half the total 12 are left, because 11,5 is rounded to a whole point.
4. **Given** a correction of 50 points, **When** the owner presses the button twice, **Then** 50 points are booked once.
5. **Given** two owners who correct the same customer at once, **When** both confirm, **Then** both corrections are in the history and the balance is right.
6. **Given** points that expire after 365 days, of which a part was spent, **When** the night comes, **Then** only the rest of the oldest points expires.
7. **Given** the coupon "once per person", **When** someone used it as a guest with the same phone number, **Then** the use shows at the coupon, and they cannot use it again.
8. **Given** a coupon that is used, **When** the owner opens it, **Then** code and discount are locked and the reason is shown.
9. **Given** a review of someone who picked up that dish, **When** the owner approves it, **Then** it shows "echte koper" on the site within a minute.
10. **Given** a staff member, **When** they press "Goedkeuren" through an address by hand, **Then** it is refused and written down.
11. **Given** a request to erase with an order for tomorrow, **When** the order is picked up, **Then** the erasing runs by itself within 15 minutes and staff see it finished.
12. **Given** Brevo does not answer while erasing, **When** the rest is done, **Then** the page shows "nog niet gelukt" for Brevo, tries again by itself, and names the address nowhere else.
13. **Given** a changed email address by the owner, **When** the customer signs in with the old one, **Then** it is refused, and the new one works with the same password.
14. **Given** an erased person, **When** staff open an old order, **Then** it shows "Verwijderde klant" with all amounts, and the tax report is the same as before.
15. **Given** a customer whose data file did not arrive because the connection broke, **When** they press the button of the same link again the next day, **Then** the file comes.
16. **Given** a customer on the phone who moved, **When** the owner changes the address in the customer's address book, **Then** the account shows it, and a placed order keeps the old one.
17. **Given** a coupon that is only for pizzas and not with offers, **When** the owner makes it, **Then** the form shows both conditions again in the question, and a cart without such a pizza is refused with the reason.
18. **Given** a guest who ordered by phone and has an account now, **When** the owner puts that order on the account and confirms, **Then** the order and its points stand there once, the log has a line, and staff who try the same are refused.

## Edge cases

- One phone number is used by two people: both are results; erasing asks which orders.
- A customer asks for data of someone else: staff compare name and an order number first; the page reminds them. The shop never asks for an identity card.
- An address with capitals or a dot, `Jan.Jansen@` and `jan.jansen@`: the same person. A dot makes another address.
- A staff member who is also a customer: two separate accounts (FR-041). Erasing the customer leaves the staff account.
- Erasing stops halfway: starting again goes on where it was. Each step gives the same result twice.
- An erased customer orders again with the same address: a new person with zero points; a limit per person still counts.
- A correction while an order is being placed: the lock per customer puts them after each other.
- A review of a dish that no longer exists: shown with its old name; it can be refused, and is on no page.
- The points programme is switched off: history stays visible, nothing new is earned, and nothing expires.

## Medusa's own coupon screens

Decided per screen, read in the source of the dashboard 2.25.5. The place, the menu item, the address and the zones are Medusa's; we fill in what it lacks. There is no page of our own next to it.

| Medusa's screen                      | Used                                                                                                                                                     | Why not all of it                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu item and page `/promotions`     | Yes. The words "Promoties" become "Kortingscodes" through our own translations, which the dashboard lays over its own (`dashboard-app.tsx`, `deepMerge`) |                                                                                                                                                                                                                                                                                                                                                             |
| List `PromotionListTable`            | Hidden through the layout of `promotion.list`; the widget `coupon-list` stands there, with Medusa's `DataTable`                                          | It has three columns, code, method and status, and no place for another one (`use-promotion-table-columns.tsx`). The owner needs discount, use, last day, minimum and "Verlopen"                                                                                                                                                                            |
| Page of one coupon `/promotions/:id` | Yes, with the widgets `coupon-details` in `promotion.details`, and `coupon-use` in `promotion.details.side`                                              | Its five sections are hidden (`PromotionGeneralSection`, the three `PromotionConditionsSection` and `CampaignSection`): their buttons open the form below, or change rules and campaigns that are not the owner's: every coupon has exactly one rule, `shop_coupons`, which `save-coupon` writes and P02's hook fills, and Medusa's limits stay empty (M15) |
| Forms for making and changing        | No. "Nieuwe kortingscode" and "Wijzigen" open our `Drawer`                                                                                               | The form cannot be extended: only the forms of products and a few others ask `getFormFields`. It has fields that must stay empty: automatic, a limit of its own, allocation, tax-inclusive, maximum number. It has no minimum, no limit per person over account, email and phone, and no email addresses                                                    |
| Campaigns                            | Hidden from the menu                                                                                                                                     | Each coupon has one campaign without a budget, made by `save-coupon`                                                                                                                                                                                                                                                                                        |

**Its addresses for writing** (`POST /admin/promotions`, `POST` and `DELETE /admin/promotions/:id`), those for rules and those of campaigns are refused by `ADMIN_RULES`. So the form that somebody opens by hand changes nothing.

## Own code, and why

| Own code                                               | Why                                                                                       |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Pages "Punten", "Beoordelingen", "Klantgegevens"       | Medusa has no points or reviews, and no search for guests without an address              |
| List, blocks and form for coupons inside Medusa's page | The table "Medusa's own coupon screens"                                                   |
| `erase-person`, `export-person`                        | Medusa can delete a customer, but not a person: orders, notes, receipts and services stay |
| `check-order-points`                                   | Medusa's Loyalty guide stores one total and has no proof that it is right                 |
