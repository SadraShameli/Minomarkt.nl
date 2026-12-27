# P16 Orders for Staff

What staff see and can do. The rules stand in [money-rules.md](../001-nextjs-shop/money-rules.md) and [admin-api.md](../001-nextjs-shop/contracts/admin-api.md), and those win.

## What it does

Staff see today's orders per pickup time inside Medusa's dashboard, take each order from received to picked up, and find any order with everything about it on one page. The owner can also move orders, close pickup days, give money back, enter an order for a customer and change one. All words on the screen are Dutch.

Customers notice this part only through its results: a message, money back, another pickup time.

## Screens

| Screen              | Where                                                                                              | Role                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Afhalen             | Own page                                                                                           | Staff. The tab "Dagen" can be read by staff and changed by the owner |
| Bestelling          | Our sections on Medusa's own order page                                                            | Staff, with the owner's buttons only for the owner                   |
| Bestellingen        | Our list and search on the page "Bestellingen" of the dashboard, in the place of Medusa's own list | Staff                                                                |
| Bestelling invoeren | Own page                                                                                           | Owner                                                                |
| Bestelling wijzigen | Own page, opened from an order                                                                     | Owner                                                                |

### Afhalen

| Tab        | Shows                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vandaag    | Number of orders, total, average, number per state, and the orders of today under their pickup time. A choice between "Openstaand", "Afgerond" and "Alles"                                                                                                                                                                                                                                         |
| Openstaand | All orders that are received, being prepared or ready, with their number and total value on top, in the groups of today: "Afhaaltijd verstreken, nog niet klaar", "Afhaaltijd verstreken, klaar en wacht op klant", "Vandaag", "Na vandaag", "Zonder afhaaltijd", "Eerder blijven staan". Filters: "Nu" (late, or pickup within two hours), "Later vandaag", "Toekomstig", "Zonder tijd", "Eerder" |
| Dagen      | Per day from today: hours, each time with "3 van de 5 plaatsen vrij" or "vol", closed days with reason and person, days with other hours, and the pickup settings to read                                                                                                                                                                                                                          |

A card on this page holds: number, state, pickup time, name and phone, dishes with their choices, the customer's note in bold, amount, "Betaald via iDEAL" or "Nog te ontvangen €18,50", a mark when there is a staff note, and the buttons of the table below. It opens the order page. An order that is waiting for payment is not on the tabs, but the times it holds do count in "Dagen".

"Zonder afhaaltijd" exists only for orders that were moved. A new order always has a time.

### Order page

Our sections, from top to bottom:

| Section                     | Holds                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status                      | State, pickup time, the buttons below, and everything that needs attention: a payment that was not booked, a chargeback, a place above the limit, a refund that waits or failed, a shortage of points or stock                                                                                                                                                                             |
| Gerechten en bedragen       | Each dish with number, choices and package as ordered; its known allergens, of dish and choices together; full price, package discount, coupon, points and net amount per line; deposit; total; VAT per rate; what was refunded per line. Below it the points of this order: spent, expected or earned, given back and taken off                                                           |
| Betaling en terugbetalingen | Each payment at Mollie with number, way, amount, state and time; cash with person and time; each refund with amount, way, state, reason and person; chargebacks; the buttons for the owner                                                                                                                                                                                                 |
| Klant                       | Name, phone with "Kopieer" and a link to call, email, a link to the customer and to earlier orders with the same phone or email, name and phone of another collector on old orders, and where the order came from. The allergens this customer avoids, in bold; they also stand above the dishes, and a dish on this order that holds one is marked. A guest has none, so nothing is shown |
| Notities                    | The customer's note and all staff notes, with a field to add one                                                                                                                                                                                                                                                                                                                           |
| Berichten                   | Section of P20                                                                                                                                                                                                                                                                                                                                                                             |
| Bonnen                      | Section of P18                                                                                                                                                                                                                                                                                                                                                                             |
| Geschiedenis                | One list, newest first: states, moves, notes, changes, payments, refunds, chargebacks, points, use of a coupon, messages, prints and staff actions, each with time and person or "systeem"                                                                                                                                                                                                 |

Medusa's own sections on this page are hidden for everyone. Their buttons are refused by our rules, and their states "not paid" and "not fulfilled" do not match ours.

### Texts for an empty list, waiting and faults

Taken over from today's screens where they exist.

| Moment                         | Text                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "Vandaag" without orders       | "Er staan nog geen bestellingen gepland om vandaag af te halen."                                                                                                         |
| A tab or filter without orders | "Geen open bestellingen in dit overzicht."                                                                                                                               |
| No order is ready to hand over | "Geen bestellingen klaar om af te halen."                                                                                                                                |
| Search without a result        | "Geen resultaten voor deze zoekterm. Probeer een deel van de naam of zoek met het bestelnummer of telefoonnummer."                                                       |
| An order that does not exist   | "Bestelling #n niet gevonden. Controleer het bestelnummer of zoek op naam, telefoonnummer of gerecht."                                                                   |
| No notes                       | "Bij deze bestelling staan nog geen notities."                                                                                                                           |
| A closed day without orders    | "Er staan geen actieve bestellingen op deze dag."                                                                                                                        |
| A day without free times       | "Geen vrije afhaalmomenten op deze dag."                                                                                                                                 |
| No closings planned            | "Er staan geen extra sluitingen gepland."                                                                                                                                |
| While a list loads             | Medusa's grey bars in the shape of the list                                                                                                                              |
| No connection                  | "Geen verbinding. Dit is van 17:42." with "Opnieuw proberen", above what was read last. On every page that refreshes by itself, also when nothing answers for 30 seconds |
| A list cannot be read          | "Dit overzicht kon niet worden geladen. Probeer het opnieuw."                                                                                                            |
| An expired confirmation        | "Deze bevestiging is verlopen." The window opens again with fresh figures                                                                                                |

## Buttons per state

"Staff" is staff and owner. A button that is not in the table is not shown, and the server refuses it. Every state also has: open, add a note, and the sections for messages and prints.

| State on screen                           | Staff                                                         | Owner, also                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Wacht op betaling (`waiting_for_payment`) | "Bestelling annuleren…"                                       | "Bestelling wijzigen…", "Contactgegevens wijzigen…"                                                     |
| Betaling verlopen (`payment_expired`)     | "Bestelling annuleren…"                                       | "Contactgegevens wijzigen…"                                                                             |
| Ontvangen (`received`)                    | "Voorbereiden", "15 min later", "Bestelling annuleren…"       | "Afhaaltijd verzetten…", "Bestelling wijzigen…", "Contactgegevens wijzigen…", "Terugbetalen…"           |
| In voorbereiding (`preparing`)            | "Klaar voor afhalen", "15 min later", "Bestelling annuleren…" | The same as received, and "Stap terugzetten…"                                                           |
| Klaar (`ready`)                           | "Opgehaald", "Niet opgehaald", "Bestelling annuleren…"        | "Afhaaltijd verzetten…", "Contactgegevens wijzigen…", "Terugbetalen…", "Stap terugzetten…"              |
| Opgehaald (`picked_up`)                   | None                                                          | "Terugbetalen…", "Stap terugzetten…"                                                                    |
| Niet opgehaald (`not_picked_up`)          | "Toch opgehaald", "Bestelling annuleren…"                     | "Contactgegevens wijzigen…", "Terugbetalen…"                                                            |
| Annuleren loopt (`cancel_requested`)      | "Annuleren opnieuw proberen"                                  | "Zelf terugbetaald vastleggen…"                                                                         |
| Geannuleerd (`cancelled`)                 | None                                                          | Only when a refund failed afterwards: "Terugbetaling opnieuw proberen", "Zelf terugbetaald vastleggen…" |

| Button         | Shown but not usable when     | Text next to it                                                                                                                |
| -------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Niet opgehaald | The pickup time has not ended | "na 18:15"                                                                                                                     |
| Terugbetalen…  | Nothing is left to refund     | "Er is niets meer terug te betalen", or for an order that is not paid yet "Nog niet betaald. Wijzig of annuleer de bestelling" |
| 15 min later   | The order has no pickup time  | "Geen afhaaltijd bekend"                                                                                                       |

A delay is only for an order that is still being made: a ready order waits for the customer, so the owner moves it when a new time was agreed. After "ready" the dishes cannot be changed either: they are made. A dish that is given back is a refund. An order that is waiting for payment holds its time for the set minutes and is not delayed or moved.

Steps of [money-rules.md](../001-nextjs-shop/money-rules.md#order-states) that no person starts have no button: "payment expired", "received" after a payment, and "waiting for payment" after a new attempt of the customer.

## Putting a wrong step right

A mistake can be undone. The owner does it with "Stap terugzetten…" (`order.correct_step`), one step back at a time.

| From             | Back to          | What the window says will happen                                                                                   |
| ---------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| Opgehaald        | Klaar            | Cash that was recorded is taken back: "Weer te ontvangen: €18,50". Points that were earned go off until the pickup |
| Klaar            | In voorbereiding | The stock that was used is held for this order again                                                               |
| In voorbereiding | Ontvangen        | Only the state changes                                                                                             |

1. The window shows the order, both states and the effects, and asks a reason of at most 200 characters. It is always needed.
2. "Ja, zet terug naar ‘Klaar’" confirms it. The confirmation works once and for five minutes.
3. The customer hears nothing. A message that already went out, such as "ready", is not sent a second time when the step is done again. The window says so: "De klant kreeg al bericht dat de bestelling klaar is. Bel zelf als dat niet klopt."
4. A receipt mail or statistic that already went out is not repeated either.
5. The history shows the step back with person, time and reason. Nothing old is removed: every correction is a new row.

Refused, with the reason: when something was refunded after the pickup ("Er is al geld teruggegeven"), and when the state changed meanwhile.

## Several orders at once

On "Openstaand" and in the list of orders, staff tick orders and choose one step in the bar below: "Voorbereiden", "Klaar voor afhalen", "Opgehaald", "Niet opgehaald" or "Annuleren…".

| Rule                 | Detail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One confirmation     | It names every order with its time and name. "Controleer selectie (4)" opens it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Each order by itself | Every order goes through its own workflow, one after the other. One that fails stops no other                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Skipped orders       | The answer names each one with the reason: another state meanwhile, a pickup time that has not ended, not planned for today                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Opgehaald            | Only orders that are ready and planned for today, as now. Each of them is noted as "handed over together with others", so it gets no review request                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Annuleren            | The question shows the number of orders and **the total that goes back**, per way of paying: "€62,00 via iDEAL, €18,50 zelf teruggeven". Below it the orders with their amount, and under "Deze klanten krijgen geen bericht. Bel ze zelf:" the number, name and phone number of each customer who hears nothing. After confirming that list stays on the screen until it is closed, for the orders that were cancelled. Telegram cancels one order at a time and has no such list. The answer also says per order: cancelled, "Annuleren loopt" with what to do, or skipped |
| At most              | 50 orders in one go                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## Two people at once

Every button sends what the person saw: the state, and for a move or delay also the pickup time. The server decides under the lock of the order.

| What happens                                                     | First person                        | Second person                                                                                                                                                  |
| ---------------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Both press the same next step                                    | The step is done                    | "Al gedaan door Sam om 17:42." The card shows the new state. No message goes out twice                                                                         |
| One presses "Klaar", the other "Annuleren"                       | Whichever comes first is done       | If the cancel comes second it still works, because a ready order can be cancelled. If "Klaar" comes second: "Dit kan niet meer. De bestelling is geannuleerd." |
| Both press "15 min later"                                        | Moved by 15 minutes                 | "De afhaaltijd is al veranderd naar 18:15." Never 30 minutes by accident                                                                                       |
| Both move the order                                              | Moved                               | The same text with the new time. The window stays open with the current time                                                                                   |
| Both confirm a cancel                                            | Cancelled, money back once          | "Al geannuleerd door Sam om 17:42."                                                                                                                            |
| Two owners confirm a refund on the same order                    | Refunded                            | "Er is intussen iets terugbetaald. Bekijk het nieuwe voorstel." The new preview opens, nothing is refunded                                                     |
| One presses "Opgehaald", the owner puts the step back            | Whichever comes first is done       | "Dit kan niet meer. De bestelling staat nu op ‘Klaar’." with the button for the state of now                                                                   |
| Two people start a step for several orders that overlap          | The first does the shared orders    | The second does the rest; the shared ones are named as "al gedaan door Sam om 17:42"                                                                           |
| Two owners save a change                                         | Changed                             | "De bestelling is intussen gewijzigd." The page loads the order again and shows what the second person had typed                                               |
| A list to hand over holds an order that someone already gave out | All others are done                 | The skipped orders are named with the reason                                                                                                                   |
| One person presses twice                                         | Done once                           | The button is off while it runs; the same confirmation works once                                                                                              |
| The customer pays while staff cancel                             | The cancel closes the payment first | A payment that comes in anyway follows M3 and shows under "Status"                                                                                             |

Another person's screen follows within 10 seconds without reloading.

## Cancelling

1. "Bestelling annuleren…" opens a window with: number, name, pickup time, amount and how it was paid.
2. Under "Na je bevestiging" it says what will happen: the state becomes "Geannuleerd"; the amount that goes back and how ("€25,00 via iDEAL"), or "Er is niets betaald, dus er volgt geen terugbetaling"; which points come back; that the coupon can be used again; that the pickup place is free; and whether the customer gets a message by email or SMS, or must be called: "De klant krijgt geen bericht. Bel de klant zelf." That is also said when the address is blocked, when that message is switched off, and when the message about an expired payment never went out.
3. The window says that it cannot be undone and until what time the confirmation works, five minutes as now.
4. The buttons are "Nee, terug" and "Annuleer en betaal €25,00 terug", or "Ja, annuleer de bestelling" when nothing goes back.
5. The answer says what happened to the money: accepted by Mollie, waiting, or refused. When it is refused the order shows "Annuleren loopt" with the amount and what to do.

## Giving money back

Only the owner, only in the dashboard (C19).

| Step             | The owner sees                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Start         | "Terugbetalen…" opens a window over the page. At the top: paid, already refunded, taken back by the bank, and what is left                                                                                                                                                                                                                                                                                                                                         |
| 2. What          | A choice between "Gerechten", "Een bedrag" and "Alles wat over is". **Gerechten**: every line with a number from 0 to what is left, with the net price of one piece after discount. **Een bedrag**: one field, at most what is left. **Alles**: nothing to fill in                                                                                                                                                                                                 |
| 3. Why and stock | A reason, always needed, at most 200 characters. When the order is or was ready: per dish or choice with a stock number, "Terug in de voorraad?" with yes or no. Nothing is chosen beforehand, and it must be answered                                                                                                                                                                                                                                             |
| 4. Check         | A preview from the server, not from the browser: each line or the free amount; discounts that belong to it; deposit; **the VAT per rate in it**; points that come back to the customer and earned points that go off; stock; how the money goes back per payment, newest first ("€10,00 via iDEAL, €2,50 zelf teruggeven"); what the order becomes; and what the customer hears. If everything that is left goes back before pickup: "Dit annuleert de bestelling" |
| 5. Confirm       | "Terug" and "Betaal €12,50 terug", or "Annuleer en betaal €25,00 terug". The confirmation belongs to this preview and works once                                                                                                                                                                                                                                                                                                                                   |
| 6. Result        | The refund stands under "Betaling en terugbetalingen" as "Aangevraagd", "Wacht op Mollie", "Bij Mollie", "Terugbetaald" or "Mislukt", with what to do. It changes by itself                                                                                                                                                                                                                                                                                        |

- **Free amount.** The preview shows how it is divided over the VAT rates: in proportion to what is left of the order.
- **Paid in the shop.** The money cannot go back through Mollie. The preview says "Geef dit zelf terug", and the button is "Vastleggen dat ik €12,50 heb teruggegeven".
- **Waiting.** Mollie refuses a second equal refund within an hour. The preview says so when that will happen, with the time it is tried again. Nobody has to do anything.
- **Failed or no answer.** "Terugbetaling opnieuw proberen" first asks Mollie whether the refund exists. "Zelf terugbetaald vastleggen…" asks for the day and a reason and records it without Mollie.

| State of a refund | Words                                                                   | What the person can do                                                                                                         |
| ----------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `requested`       | "Aangevraagd"                                                           | Nothing yet. After 20 minutes without an answer the text becomes "Mollie geeft geen antwoord. We proberen het vanzelf opnieuw" |
| `waiting`         | "Wacht op Mollie, nieuwe poging om 18:40"                               | Nothing                                                                                                                        |
| `at_mollie`       | "Bij Mollie, onderweg naar de klant"                                    | Nothing                                                                                                                        |
| `done`            | "Terugbetaald" with the day, or "Zelf teruggegeven" with person and day | Nothing                                                                                                                        |
| `failed`          | "Mislukt" with Mollie's reason                                          | "Terugbetaling opnieuw proberen" or "Zelf terugbetaald vastleggen…"                                                            |

- **After an order became cheaper.** The money that goes back then is the difference of that change. It stands in the list as "Verschil na wijziging", and is not counted a second time in "already refunded".
- **A refund made in Mollie's own screens** shows as "Gedaan bij Mollie", without a person. The state of the order stays.
- **A payment that was sent back by itself**, because it came twice or for a cancelled order, stands in the list as "Vanzelf teruggestuurd". It does not lower what is left to refund.

## Entering an order

Only the owner. One page with four parts and the amounts beside them, kept while the page is open.

| Part       | Holds                                                                                                                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Klant      | Search on name, email or phone and choose a customer, or fill in a guest: first name and phone are needed, last name, email and note are not. A chosen customer brings saved allergens and points         |
| Gerechten  | Search a dish or package, set its choices and number. The rules of choices are the same as on the site: a missing choice, a choice that is off and an allergen the customer avoids are named at the field |
| Afhaaltijd | Day and time, with free places. A full time can be chosen and asks for a second confirmation                                                                                                              |
| Betalen    | "Bij het afhalen" or "Online, met een betaallink". A coupon code and points when the customer has them                                                                                                    |

"Controleer bestelling" gives the preview from the server: lines, discounts, deposit, VAT per rate, total, pickup time, way of paying and what the customer receives. A payment link is refused without an email address that works, or when its mail is switched off. "Bestelling plaatsen" confirms it. The order then goes the same way as an order from the site, with the owner as the person who made it. After placing, the order page opens. With a payment link it says "Wacht op betaling" and until when the time is held.

A dish that sells out between preview and confirming gives the new preview with the reason. Nothing is placed. A preview holds nothing: no pickup place, stock, coupon or points. They are taken at the moment of confirming.

## Changing an order

Only the owner, while the order waits for payment, is received or is being prepared.

1. "Bestelling wijzigen…" opens the page with the order as it is. Prices on it are the prices of the order; a dish that is added has today's price.
2. The owner changes numbers and choices, removes lines and adds dishes. The coupon and points on the order are shown and cannot be changed here.
3. "Controleer wijziging" shows the old and the new order next to each other, per line: added, removed, changed.
4. Below it: old total, new total, already paid, and one clear line: "De klant betaalt €3,50 bij", "De klant krijgt €3,50 terug" or "Het bedrag blijft gelijk". For an order that is paid in the shop the line is "Te betalen bij het afhalen: €21,50 (was €25,00)"; for one that waits for payment "Nieuwe betaallink voor €21,50. De oude link sluit". Also VAT per rate, points, and "Het pakket is niet meer compleet. De pakketkorting van €4,00 vervalt" when that is so.
5. When the customer must pay more on a paid order, the owner chooses "Met een betaallink" or "Bij het afhalen". For an order that waits for payment, the text says that the old payment closes and a new link goes out. For less on a paid order it says how the money goes back.
6. "Wijziging opslaan" confirms this preview. With the tick "Stuur de klant de nieuwe gegevens" the customer gets the changed order by mail. The changed order gets a new receipt; one that waits in the print queue does not print any more (P18).

**Pickup time** changes with "Afhaaltijd verzetten…", **contact details** with "Contactgegevens wijzigen…": name, phone and email in one small window, checked like in the checkout. A new phone or email changes only this order.

## Scenarios

1. **Given** a received order, **When** staff press "Voorbereiden", **Then** it shows "In voorbereiding" with person and time, here and in Telegram, within 10 seconds.
2. **Given** an order in preparation, **When** staff press "Klaar voor afhalen", **Then** the customer gets the message for ready once.
3. **Given** a ready order that is paid in the shop, **When** staff press "Opgehaald", **Then** the card first says how much to collect, and the amount is recorded as received with person and time.
4. **Given** any order, **When** staff add a note of up to 1,000 characters, **Then** it shows with name and time and is never sent to the customer.
5. **Given** a ready order at 18:10 with a time until 18:15, **When** staff look at it, **Then** "Niet opgehaald" cannot be pressed yet and says from when.
6. **Given** five ready orders of today, **When** staff choose four, press "Controleer selectie (4)" and confirm, **Then** four are picked up. When one was cancelled meanwhile, three are done and the fourth is named with the reason.
7. **Given** an order that was not picked up, **When** the customer comes after all, **Then** staff press "Toch opgehaald"; a shortage of points is shown.
8. **Given** a received order at 18:00, **When** staff press "15 min later", **Then** it moves to 18:15 and the customer is told. When 18:15 is full or outside the hours, the old time stays and the reason is shown. When the SMS fails, the order says "Bel de klant" as soon as that is known.
9. **Given** an open order, **When** the owner moves it, **Then** a window shows day and times with free places, the old and the new time, and "De klant krijgt geen automatisch bericht". A full time asks "Alle 5 plaatsen zijn bezet. Toch inplannen?" as a second confirmation, and that is recorded.
10. **Given** a day with orders, **When** the owner closes it with a reason of up to 120 characters, **Then** the window first lists those orders. After confirming, customers cannot choose the day, the orders stay, and a list shows each one with phone, "Verzetten" and whether the customer still has to be told.
11. **Given** a closed day, **When** the owner reopens it, **Then** the normal hours count again. When those hours are closed too, the answer says so.
12. **Given** a paid order, **When** staff cancel and confirm, **Then** the money goes back once and points, coupon, place and stock are free again.
13. **Given** a cancel whose refund Mollie refuses, **When** staff look at the order, **Then** it says "Annuleren loopt", the amount and the two ways on.
14. **Given** a part of a name, a phone number typed as 06 or +31, an email, a dish, a day of ordering, a pickup day and time, a state or a payment state, alone or together, **When** staff search, **Then** the right orders show, newest first, also moved ones, by the number that the customer knows.
15. **Given** an old order with a dish that no longer exists, **When** staff open it, **Then** name, choices, price and VAT of that time show.
16. **Given** a paid order with three dishes, **When** the owner refunds one, **Then** only that amount goes back, with its VAT and points, and the order keeps its state.
17. **Given** an order with dishes at two VAT rates, **When** the owner refunds a free amount, **Then** the preview shows the part per rate before confirming.
18. **Given** a refund without an answer, **When** the owner tries again, **Then** Mollie is asked first and the customer never gets it twice.
19. **Given** an order paid in the shop, **When** the owner gives money back, **Then** it is recorded as given back by hand and never sent to Mollie.
20. **Given** more money than is left, **When** the owner asks it, **Then** it is refused with the amount that is left.
21. **Given** a customer on the phone, **When** the owner enters an order to pay at pickup, **Then** it is received at once, printed like any other, and the customer gets a confirmation.
22. **Given** an entered order with a payment link, **When** the customer does not pay in time, **Then** it follows the same steps as an order from the site.
23. **Given** a paid order that becomes €3.50 dearer, **When** the owner saves, **Then** the order stays valid and shows "Nog te ontvangen €3,50".
24. **Given** a cash order that becomes cheaper, **When** the owner saves, **Then** the new amount is what staff collect.
25. **Given** a package from which one dish is removed, **When** the owner looks at the preview, **Then** it says that the package discount ends, with the new total.
26. **Given** staff who are not the owner, **When** they send any owner action, **Then** it is refused and in the log, whatever the screen shows.
27. **Given** a customer at the counter who asks about an allergen, **When** staff open the order, **Then** every line shows its known allergens, also a dish inside a package.
28. **Given** an order that was marked "Opgehaald" by mistake, **When** the owner puts the step back with a reason, **Then** it is ready again, the cash counts as still to receive, the points are pending, the customer gets no message, and the history shows both steps.
29. **Given** three received orders, **When** staff tick them and choose "Voorbereiden", **Then** one confirmation moves all three, and an order that a colleague already moved is named.
30. **Given** a kitchen that has to close, **When** staff tick five orders and choose "Annuleren…", **Then** the question shows five orders and the total that goes back, each order is cancelled through the normal cancel, and one whose refund is refused is named with "Annuleren loopt".
31. **Given** a customer who saved allergens to avoid, **When** staff open an order of that customer, **Then** the allergens stand in bold above the dishes and the matching dish is marked.

## Edge cases

| Case                                                              | What happens                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No connection, or the server does not answer                      | The page keeps the last list, says since when it is old, and tries again. A button that got no answer is not repeated by itself; the page loads the state first                                                                                              |
| The connection is gone                                            | The page says how old it is, and keeps asking                                                                                                                                                                                                                |
| Summer and winter time                                            | All times are Dutch wall time; a day has 23, 24 or 25 hours                                                                                                                                                                                                  |
| A confirmation older than five minutes                            | "Deze bevestiging is verlopen." The window opens again with fresh figures                                                                                                                                                                                    |
| Signed out while a window is open                                 | Sign in, and nothing was done                                                                                                                                                                                                                                |
| A payment came late for a full or impossible time                 | "Laat betaald" under "Status", with the choice to make it anyway or to call and move                                                                                                                                                                         |
| An online payment on a cash order                                 | The card says "Betaald, niets meer ontvangen" at once                                                                                                                                                                                                        |
| The customer of a cash order opened an online payment and stopped | Nothing changes: the state stays, and the card keeps saying what to collect. The attempt stands under "Betaling en terugbetalingen"                                                                                                                          |
| A difference after a change is still open at the pickup           | The card says "Nog te ontvangen €3,50" before "Opgehaald", and that step records it. When the order is not picked up, the difference no longer counts as still to receive. When the customer comes after all, the card says exactly what is sold again (M16) |
| Pickup time moved after the reminder                              | The reminder and alerts follow the new time (P20, P17)                                                                                                                                                                                                       |
| An order of which the personal data was erased                    | Amounts, VAT and dishes show, name and phone say "Verwijderd"                                                                                                                                                                                                |
| More than 100 open orders on a day                                | All are shown; the list has pages per time, never a silent end                                                                                                                                                                                               |
| Moving to the time it has                                         | "De bestelling staat al op dit afhaalmoment."                                                                                                                                                                                                                |
| Closing a day in the past or more than 365 days ahead             | Refused with the reason                                                                                                                                                                                                                                      |
| Closing a day that is closed                                      | "Is al gesloten", with the list of its orders                                                                                                                                                                                                                |
| The refund preview is old because a chargeback came in            | Refused, with a new preview                                                                                                                                                                                                                                  |
| A dish in the order has no stock number                           | No question about stock                                                                                                                                                                                                                                      |
| The customer has no email and SMS fails                           | "Bel de klant", with the number                                                                                                                                                                                                                              |

Today staff were stopped with "check the stock of options first" when that stock could not be booked. The new shop books it in the same workflow as the step, so that state does not exist. A shortage after a late payment is shown under "Status" (M19).

## Hiding Medusa's sections

Medusa's table `layout_configuration` allows one default per page, not one per role. P03 therefore answers `GET /admin/layouts/:zone/configuration` itself, per role, and lets no one save another one. This part gives P03 its list for `order.details` through its own rules file: what is hidden, for both roles, and the order of the widgets. Our widgets themselves decide which buttons a role sees.

Hidden on `order.list`: `OrderListTable`. Hidden on `order.details`: `OrderActiveEditSection`, `ActiveOrderClaimSection`, `ActiveOrderExchangeSection`, `ActiveOrderReturnSection`, `OrderGeneralSection`, `OrderSummarySection`, `OrderPaymentSection`, `OrderFulfillmentSection`, `OrderCustomerSection`, `OrderActivitySection`, and the metadata and JSON entries. Each has buttons that ADMIN_RULES refuses, or shows Medusa's states next to ours. P18's section is an own widget file. P20's is a component; `order-messages-place.tsx` only puts it in the zone.

**Medusa's own addresses.** Cancel, refund and fulfilments of Medusa have no rule, so they are refused, and the buttons that call them are hidden (M11). Our own buttons are the only way.

**Places of the widgets.** Only the plain zone names: state with next steps, amounts, history and messages in `order.details`; pickup time, payments, customer and notes in `order.details.side`; the search in `order.list`. Medusa 2.25.5 takes the endings `.before` and `.after` off and ignores them, so the order of the widgets stands in the layout per role.

## Own code, and why

| Own code                                             | Why nothing existing does it                                                                                                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Board per pickup time                                | Medusa has no pickup board (overall plan, "Own code"). Medusa's restaurant example gives the live updates and state names, no times or places |
| Order page sections                                  | Medusa shows recalculated totals, no VAT per refund, no pickup time and other states                                                          |
| Refund window                                        | Medusa's form asks an amount and a note. FR-047 asks VAT, points and stock before confirming                                                  |
| Form for entering and changing                       | Medusa's draft orders are refused in the contract: no pickup time, coupon use or points, and not translated                                   |
| List and search on dish, pickup time and our state   | Not searchable in Medusa's order list, which also shows other states and an export that is closed                                             |
| Putting a step back, and one step for several orders | Medusa has no action for either                                                                                                               |

No package is added.
