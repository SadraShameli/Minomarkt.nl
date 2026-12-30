# P13 Checkout and Order Page

This file says what the part does, every state and every text. It points to the overall spec and to [money-rules.md](../001-nextjs-shop/money-rules.md), and changes no rule of them. Dutch texts are today's texts, unless "new" stands next to them. `<telefoon>`, `<tijd>` and such are filled in.

## What it does

**For customers:** fill in who they are, choose a pickup time and a way to pay, read what they agree to, order and pay. After that a private page shows the order, its progress and the next step, also when paying went wrong. The shop shows whether pickup and the store are open, and until when an order can still be picked up today.

**For staff:** nothing directly. The order they get is complete: a name, a phone number that works, a time that has a place, and a customer who knows that they collect it.

## Scenarios

### 1. Ordering (P1)

1. **Given** a filled cart, **When** a guest fills in first name and phone, keeps the time that is already chosen, ticks that they collect it and presses the button, **Then** the order is placed. No account, email or last name is needed.
2. **Given** typed details and a chosen time, **When** the page is reloaded or opened again the same day, **Then** they are still there. The box for collecting is not ticked.
3. **Given** no email address, **When** the order is placed, **Then** the page says that a text message with a link follows, and the link opens this order (P20 sends it).
4. **Given** a signed-in customer, **When** the checkout opens, **Then** name and phone are filled in, their preferred time is chosen when it is free, and the order gets the address of the account.
5. **Given** points or a coupon that make the total zero, **When** the order is placed, **Then** no way to pay is asked and the order is received at once.
6. **Given** two quick presses on the button, **When** both arrive, **Then** there is one order and one payment.
7. **Given** an order that was just placed, **When** the customer goes back to the checkout, **Then** they see that order and its next step, not an empty cart.
8. **Given** an online payment that failed, was cancelled or was not finished, **When** the customer looks at the header or the cart, **Then** all dishes are still there, as today. **When** they change something there or press "Bestelling wijzigen", **Then** the unpaid order is closed, the cart opens again with the same dishes, choices, coupon, points, details and time, and they can order again.
9. **Given** the same, but the payment came in meanwhile, **When** they press "Bestelling wijzigen", **Then** they see the paid order, and nothing is changed or ordered twice.

### 2. Pickup time (P1)

1. **Given** the live settings, **When** the checkout opens at 13:10, **Then** the first time of today is 13:45, times are 15 minutes, the last one ends at closing, and 7 days are offered.
2. **Given** a full time, **When** the list is open, **Then** it is there, with "vol", and cannot be chosen.
3. **Given** a day with other hours or a closed day, **When** the days are shown, **Then** the times follow it, or the day is not there.
4. **Given** one place left, **When** two customers order it at the same moment, **Then** one gets it, and the other keeps everything, reads why at the time and chooses another.
5. **Given** a preorder dish, **When** the checkout opens, **Then** only its day is offered, with the reason. With two preorder days in the cart nothing can be ordered, with the reason.
6. **Given** no time is left, **When** the checkout opens, **Then** the customer reads it with a link to contact, and the button does not send.
7. **Given** the checkout stays open for an hour, **When** the customer comes back to it, **Then** the times are new, and a time that is gone is named. A time of an earlier visit that is gone is left out without a word: the checkout starts with the first free time.
8. **Given** the checkout filled in the first free time by itself, **When** that time is over, **Then** it takes the next free one: silently when the page opens, with a calm line when the page was open. **Given** the customer chose the time or pressed the order button with it, **Then** the shop never changes it and asks for another one.

### 3. Paying (P1)

1. **Given** iDEAL, **When** the button is pressed, **Then** the customer follows Mollie's checkout link and comes back to the private page. Mollie can send the customer straight to `https://pay.ideal.nl`. The same address is allowed when retrying or continuing payment. Other iDEAL hosts are not trusted.
2. **Given** card, **When** it is chosen, **Then** name, number, date and code are typed on our page in Mollie's own fields. Our site and server never see them.
3. **Given** paying in the shop, **When** it is chosen, **Then** the button and the page say that they pay when they collect it.
4. **Given** a payment that failed, was cancelled or ran out of time, **When** the customer comes back, **Then** they read it, see until when the time is held, and can pay in any way that is offered, or cancel.
5. **Given** the hold has ended, **When** the time still has a place and enough time to prepare, **Then** paying again works and holds it again. Otherwise the customer reads why and can order again.
6. **Given** a payment that arrives after the pickup time, or after it became full, **When** the page is opened, **Then** the order is kept, and the customer reads that a new time or their money back is agreed by phone.
7. **Given** Mollie gives no answer, **When** the order is placed, **Then** the order exists, the page says so, and trying again never makes a second payment.
8. **Given** a cart with a kapsalon and a can of cola, **When** the customer reaches the last button, **Then** nothing stands below it (C74).
9. **Given** a price that changed after the page was opened, **When** the button is pressed, **Then** the customer sees old and new, and nothing is ordered before they agree.

### 4. The private page (P1)

1. **Given** the link in a mail or text message, **When** it is opened, also after months, **Then** it shows the order in its present state.
2. **Given** a wrong or missing key, **When** the page is opened by somebody who is not the signed-in owner, **Then** it says only that the order cannot be shown, the same as for a number that does not exist.
3. **Given** the page is open, **When** staff mark the order ready, **Then** the page shows it within 30 seconds, and a screen reader hears it once.
4. **Given** a part is refunded, **When** the page is opened, **Then** the amount and its state stand next to the total, and the state of the order did not change.
5. **Given** ordering is switched off, **When** the page is opened, **Then** the order can still be seen, paid and cancelled.
6. **Given** any private page, **When** it is loaded, **Then** no measuring service is called and the address is sent to nobody. Only after a yes to marketing, and with the key out of the address bar, Google may ask its question for a review (P26).
7. **Given** the key was taken out of the address bar, **When** the page is reloaded or a button is pressed, **Then** it still shows and changes this order.

### 5. Open or closed (P2)

1. **Given** the live hours, **When** it is 14:00, **Then** the shop says "Nu open tot 21:00" for pickup and for the store its own time.
2. **Given** the live settings, **When** it is between 19:00 and 20:15, **Then** the order page adds "Vandaag afhalen? Bestel dan voor 20:15." After that "Afhalen van 12:00 tot 21:00. Bestel nu voor morgen."
3. **Given** a day with other hours, **When** the hint is due, **Then** it counts with those hours. Today it is left out on such a day; that is a fault that is not copied.
4. **Given** a page from the cache, **When** the clock passes opening, closing or the change of summer time, **Then** the text changes without a reload.

## The checkout, `/afrekenen/`

The page has its own header with the logo and three steps, without navigation. Above the title stands the link "Winkelmandje" with an arrow back to the cart, the only other way out of the page. Order on a phone: details, pickup, your order, payment. On a computer your order stands beside them and stays in view.

### Fields

| Part          | Field                     | Rule                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Klantgegevens | Kies een opgeslagen adres | Only when the setting "Opgeslagen adressen tonen bij afrekenen" is on and there are any. Fills name and phone. "Ander adres" empties them                                                                                                                                                                                                                                                                           |
|               | Voornaam                  | Needed. "Voornaam is een verplicht veld."                                                                                                                                                                                                                                                                                                                                                                           |
|               | Achternaam                | May stay empty                                                                                                                                                                                                                                                                                                                                                                                                      |
|               | Telefoon                  | Needed, checked as now with Dutch and foreign numbers. "Vul een geldig telefoonnummer in."                                                                                                                                                                                                                                                                                                                          |
|               | E-mailadres (new)         | May stay empty, without a text under it (C73). Wrong: "Vul een geldig e-mailadres in." For a signed-in customer the field is not there, and nothing is said about the account (C98)                                                                                                                                                                                                                                 |
| Afhalen       | Datum                     | Tiles with day and date                                                                                                                                                                                                                                                                                                                                                                                             |
|               | Tijdstip                  | List. Full: "18:00 - 18:15 (vol)"                                                                                                                                                                                                                                                                                                                                                                                   |
|               | Opmerkingen               | May stay empty. "Bijv. extra vet eraf, grof gehakt, etc."                                                                                                                                                                                                                                                                                                                                                           |
| Betaling      | Way to pay                | iDEAL with Wero, card, "Contant bij afhalen". First one chosen. Bancontact, Apple Pay and Google Pay are on too (C98); PayPal is built and off. Apple Pay is shown only where it works. Google Pay goes to Mollie as a card, and its page shows the button. What was really used stands in Mollie's answer after paying. A new card number always gets a payment of its own, never the bank page of an earlier card |
|               | Card                      | "Naam op de kaart", "Kaartnummer", "Vervaldatum (MM / JJ)", "CVC/CVV", "Veilig betalen via Mollie"                                                                                                                                                                                                                                                                                                                  |
|               | Collecting                | "Ik begrijp dat ik mijn bestelling zelf moet ophalen. Wij bezorgen niet. Door je bestelling te plaatsen ga je akkoord met ons privacybeleid." Missing: "Bevestig dat je begrijpt dat dit een afhaalbestelling is voordat je doorgaat."                                                                                                                                                                              |

Longest texts (new, today names and note have no limit): names 100 signs, email address 100, note 1,000. Longer: "Gebruik maximaal `<aantal>` tekens." Everything in this table survives a reload the same day, except the card fields, which only Mollie sees, and the box for collecting.

The box is never ticked beforehand. It stays ticked after a refusal of the same cart, and is empty again after another cart, a reload or the back button.

The step of the part that is in view is marked in the header, also when the page moves without a wheel, finger or key. When the card fields fold away, the chosen way to pay stays in its place on the screen.

"Jouw bestelling" shows number of products, dishes and packages behind "Producten bekijken", amounts, points and coupon (P12), and the total.

### The last button and what stands with it

| Situation          | Button (new)                       |
| ------------------ | ---------------------------------- |
| Online             | "Bestellen en betalen"             |
| Paying in the shop | "Bestellen en betalen bij afhalen" |
| Nothing to pay     | "Bestelling plaatsen"              |

"Plaats bestelling" of today does not say that ordering means paying (FR-022). Directly above the button: the total including VAT. Nothing stands below it (C74).

### States

| State                                  | Shown                                                                                                                                                                                                                                                                              |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cart is empty                          | "Je winkelmandje is leeg", "Voeg eerst producten toe aan je winkelmandje om af te rekenen.", "Eten bestellen"                                                                                                                                                                      |
| Cart emptied in another tab            | Goes to the cart page                                                                                                                                                                                                                                                              |
| Cart changed in another tab            | New amounts, box empty again                                                                                                                                                                                                                                                       |
| A dish or choice is no longer possible | Its text from P12 above the dishes, the button does not send, link to the cart                                                                                                                                                                                                     |
| Ordering is off                        | "Online bestellen staat op dit moment uit.", when known with "Je kunt weer bestellen vanaf `<dag en tijd>`." (new), and the way to orders that were placed. The cart stays                                                                                                         |
| Amounts change                         | The old number stays until the new one is there, with a soft fade; longer than 20 seconds: "Dit duurt te lang. Controleer je internet en probeer het opnieuw."                                                                                                                     |
| Sending                                | The button waits ([look](../006-design-base/spec.md)), fields stay readable, a second press does nothing                                                                                                                                                                           |
| No way to pay is left                  | "Er zijn geen beschikbare betaalmethoden. Neem contact op of probeer het later opnieuw."                                                                                                                                                                                           |
| Card fields cannot load                | Card says "Betalen met kaart lukt nu niet. Kies een andere manier." (new), and the other ways stay                                                                                                                                                                                 |
| The site gives no answer after sending | Online: "Er ging iets mis. Kijk eerst of er al geld is afgeschreven voordat je opnieuw bestelt." In the shop: "Er ging iets mis. Probeer het opnieuw. Twijfel je of je bestelling binnen is? Bel ons dan even." Pressing again asks with the same key, so it finds the first order |

### Refusals when ordering

A refusal at a field stands under it, and the page goes to the first one. Others are a message that stays. Nothing typed is lost. The codes about refunds in the same group of shared-types.md are for staff and never come here. The reason that the event `checkout_rejected` sends per code is in one table, in P26.

| Code                                              | Text                                                                                                                                                                   | Where       |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `ordering_off`                                    | "Online bestellen staat op dit moment uit."                                                                                                                            | Message     |
| `details_missing`                                 | "`<veld>` is een verplicht veld."                                                                                                                                      | Field       |
| `invalid_phone`, `invalid_email`                  | See above                                                                                                                                                              | Field       |
| `pickup_not_confirmed`                            | See above                                                                                                                                                              | Box         |
| `time_missing`                                    | "Kies een afhaalmoment om af te ronden."                                                                                                                               | Time        |
| `no_time_left`                                    | "Er zijn nu geen afhaaltijden. Neem contact met ons op."                                                                                                               | Pickup      |
| `time_full`                                       | "Dit afhaalmoment is helaas net volgeboekt. Kies een ander tijdstip."                                                                                                  | Time        |
| `time_not_offered`, `time_invalid`, `day_closed`  | "Dit afhaalmoment is niet beschikbaar. Kies een ander tijdstip."                                                                                                       | Time        |
| `preorder_other_day`                              | "Je winkelmandje bevat voorbestellingen voor verschillende afhaaldagen. Plaats per afhaaldag een aparte bestelling."                                                   | Pickup      |
| `preorder_too_late`                               | "Voorbestellen van `<gerecht>` is gesloten."                                                                                                                           | Message     |
| `total_changed`                                   | Window with the changes, below                                                                                                                                         | Window      |
| `cart_empty`                                      | The state "Cart is empty"                                                                                                                                              | Page        |
| `cart_already_ordered`                            | Goes to the order                                                                                                                                                      | Page        |
| `too_many_items`, `too_many_of_dish`, `too_heavy` | P12's texts                                                                                                                                                            | Message     |
| `coupon_email`                                    | "Vul bij het afrekenen een geldig e-mailadres in om kortingscode "X" te gebruiken." The coupon stays and the page goes to the field                                    | E-mailadres |
| `coupon_used` and other coupon codes              | P12's texts, coupon taken off, new total to agree with                                                                                                                 | Message     |
| `points_too_few`                                  | "Je Mino Punten-saldo is net gewijzigd en niet toereikend voor deze korting. We hebben de korting verwijderd; controleer het totaal en rond je bestelling opnieuw af." | Message     |
| Dish codes, `not_enough_stock`                    | P12's texts                                                                                                                                                            | Message     |
| `too_many_attempts`                               | "Te veel aanvragen. Probeer het later opnieuw."                                                                                                                        | Message     |
| `busy`                                            | "Het is erg druk. Probeer het over een paar seconden opnieuw."                                                                                                         | Message     |
| `payment_not_possible`, `payment_unanswered`      | The order exists: the private page, state 1 or 3 below                                                                                                                 | Page        |

**The window with changes** (new): "Je bestelling is gewijzigd", each line with old and new, the new total, "Terug naar je bestelling" and a button with the text of the last button. Leaving the window orders nothing.

## What the customer sees per state

One function decides this for the private page, the pay page, the account (P14) and nobody else writes it again. The first row that fits counts, with two exceptions, because their situation is narrower: row 8 is looked at before row 5, and rows 12 and 13 before rows 9, 10, 11 and 14. "Again" is "Opnieuw bestellen", "Change" is "Bestelling wijzigen". "Contact" is always there. The table "Before it is paid" is only for an order that is to be paid online. An order to be paid in the shop never falls into it, also when an online payment for it is open or failed (see "Next to the state"). Steps are Ontvangen, In voorbereiding, Klaar voor afhalen, Opgehaald.

### Before it is paid

| #   | State and situation                                                                  | Title                             | Text                                                                                                                                                                                                                                                                    | Can do                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------ | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `waiting_for_payment`, attempt being made                                            | We wachten op je betaling         | "We maken je betaling klaar. Dit duurt een paar seconden." (new). After 20 seconds: "Het is niet gelukt om de betaling te starten. Probeer het opnieuw of kies een andere betaalmethode. Neem contact met ons op als het probleem blijft."                              | Pay again, change, cancel                                                                                                                               |
| 2   | `waiting_for_payment`, attempt being checked by the bank, or paid and not yet booked | We wachten op je betaling         | When a mail can reach this customer and is switched on: "Zodra je betaling binnen is, sturen we een bevestiging per e-mail. Dit duurt meestal minder dan een minuut." Otherwise: "Zodra je betaling binnen is, bevestigen we je bestelling op deze pagina."             | "Pagina vernieuwen", "Verder met betalen" (new) while Mollie's page works, other way to pay, change, cancel                                             |
| 2   | `waiting_for_payment`, attempt open: Mollie knows of no payment                      | Betaling nog niet ontvangen (new) | "Net betaald? Wacht dan even. We houden je afhaalmoment vast tot `<tijd>`. Betaal verder, of kies contant betalen bij het afhalen." (new). The time is left out once it has passed. Cash is named only when the shop takes it, paying on only while Mollie's page works | "Verder met betalen", "Contant of anders betalen" (new), change, cancel, contact, "Pagina vernieuwen" last: the page asks again by itself for 2 minutes |
| 3   | `waiting_for_payment`, last attempt failed, cancelled or out of time                 | Betaling niet gelukt              | "Je bestelling is nog niet betaald en wordt niet klaargemaakt. We houden je afhaalmoment vast tot `<tijd>`." (second sentence new)                                                                                                                                      | "Opnieuw betalen", other way to pay, change, cancel                                                                                                     |
| 4   | `payment_expired`, the time can still be had                                         | Niet betaald                      | "Je afhaalmoment wordt niet meer vastgehouden, maar is nog vrij." (new)                                                                                                                                                                                                 | "Opnieuw betalen", other way to pay, change, cancel                                                                                                     |
| 5   | `payment_expired`, pickup time over                                                  | Niet betaald                      | "Betalen kan niet: je afhaalmoment is voorbij. Bestel opnieuw om een nieuw moment te kiezen. Al betaald? Bel ons eerst op `<telefoon>`."                                                                                                                                | Again                                                                                                                                                   |
| 6   | `payment_expired`, time full, closed or too close                                    | Niet betaald                      | "Betalen kan niet: je afhaalmoment is niet beschikbaar. Bestel opnieuw om een nieuw moment te kiezen. Al betaald? Bel ons eerst op `<telefoon>`."                                                                                                                       | Again                                                                                                                                                   |
| 7   | `payment_expired`, points, coupon or stock are gone                                  | Niet betaald                      | "Betalen kan niet: `<je punten zijn, je kortingscode is, een gerecht is>` niet meer beschikbaar. Bestel opnieuw." (new)                                                                                                                                                 | Again                                                                                                                                                   |
| 8   | `payment_expired`, the bank still checks after the pickup time                       | Betaling niet bevestigd           | "Je afhaalmoment is voorbij en je betaling is niet bevestigd. Is er geld afgeschreven? Bel ons op `<telefoon>`. Zo niet, bestel dan opnieuw."                                                                                                                           | Again                                                                                                                                                   |

### Received and later

| #   | State and situation                                             | Title                 | Text                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Can do                           |
| --- | --------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 9   | `received`, paid                                                | Bestelling geplaatst! | When a mail can reach this customer and is switched on: "We hebben je bestelling ontvangen en gaan ermee aan de slag. Je ontvangt een bevestiging per e-mail." Otherwise, also for an address that is blocked: "... Je krijgt hiervan geen bevestiging. Deze pagina is je bewijs, dus bewaar de link.", with a card "Bewaar je link" that shows, copies and prints the private link; with SMS on (C45) "... Je ontvangt een sms met een link naar deze pagina." and no card (new) | Again                            |
| 10  | `received`, nothing to pay                                      | Same                  | Same                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Again                            |
| 11  | `received`, to be paid in the shop                              | Same                  | Same, and "Je betaalt `<bedrag>` als je je bestelling ophaalt." (new)                                                                                                                                                                                                                                                                                                                                                                                                             | "Nu online betalen" (new), again |
| 12  | `received` or `preparing`, paid after the pickup time had begun | Betaling ontvangen    | "Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op `<telefoon>`, dan spreken we een nieuw moment af."                                                                                                                                                                                                                                                                                                                                                   | Again                            |
| 13  | `received` or `preparing`, paid late and the time was full      | Betaling ontvangen    | "Je betaling is binnen, maar je afhaalmoment was intussen vol. We bellen je voor een ander moment. Wil je liever je geld terug? Bel ons op `<telefoon>`." (new)                                                                                                                                                                                                                                                                                                                   | Again                            |
| 14  | `preparing`                                                     | Bestelling geplaatst! | "We zijn je bestelling aan het klaarmaken." (new)                                                                                                                                                                                                                                                                                                                                                                                                                                 | As 9 or 11                       |
| 15  | `ready`                                                         | Klaar voor afhalen    | "Goed nieuws: je bestelling staat klaar om opgehaald te worden. We zien je graag in de winkel." Not paid yet: the sentence of 11                                                                                                                                                                                                                                                                                                                                                  | As 9 or 11                       |
| 16  | `picked_up`                                                     | Opgehaald             | "Eet smakelijk!" (new)                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Again, review, receipt (P18)     |
| 17  | `not_picked_up`, paid                                           | Niet opgehaald        | "Je hebt deze bestelling niet opgehaald. Bel ons op `<telefoon>` als je vragen hebt." (new)                                                                                                                                                                                                                                                                                                                                                                                       | Again                            |
| 18  | `not_picked_up`, not paid                                       | Niet opgehaald        | Same (new)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Again                            |

Steps are shown in 9 to 16, each with its drawing: phone, grill, bag and wrap; under "Ontvangen" stand day and time of ordering. The opening is dark with the filled bag from row 9 on, and sand with the clock before that and for a missed moment (12, 13). A moved or delayed order shows its new time, with "Je afhaalmoment is gewijzigd." (new) until it is picked up.

### Cancelled

| #   | State and situation                     | Title                            | Text                                                                                                                                     | Can do |
| --- | --------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 19  | `cancel_requested`                      | We annuleren je bestelling (new) | "Deze bestelling wordt niet klaargemaakt. We regelen de terugbetaling. Vragen? Bel ons op `<telefoon>`." (new)                           | Again  |
| 20  | `cancelled`, never paid                 | Bestelling geannuleerd           | "Deze bestelling wordt niet klaargemaakt. Je kunt dezelfde bestelling met één klik opnieuw plaatsen."                                    | Again  |
| 21  | `cancelled`, money on its way           | Bestelling geannuleerd           | "Deze bestelling wordt niet klaargemaakt. Je krijgt `<bedrag>` terug. Dat staat meestal binnen een paar werkdagen op je rekening." (new) | Again  |
| 22  | `cancelled`, money is back              | Bestelling terugbetaald          | "Het bedrag van deze bestelling is terugbetaald."                                                                                        | Again  |
| 23  | `cancelled`, a refund failed afterwards | Bestelling geannuleerd           | "Je geld terugbetalen is nog niet gelukt. Wij zijn ermee bezig. Vragen? Bel ons op `<telefoon>`." (new)                                  | Again  |

### Next to the state

| Situation                                                                   | Extra line or card                                                                                                                                                                                                 |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| To be paid in the shop, and an online payment for it is open                | "Je online betaling loopt nog. Lukt het niet, dan betaal je bij het afhalen." (new), with "Verder met betalen" while Mollie's page works. State, title and steps stay                                              |
| To be paid in the shop, and an online payment for it failed or was stopped  | "Online betalen is niet gelukt. Je betaalt `<bedrag>` bij het afhalen, of probeer het opnieuw." (new), with "Nu online betalen". The order stays as it is; there is no hold that can end                           |
| An amount is open after an order change                                     | "Nog te betalen: `<bedrag>`" with "Nu betalen", or "Je kunt dit ook betalen bij het afhalen." (new). It never ends the order                                                                                       |
| A part was refunded                                                         | "Terugbetaald `<bedrag>`", or "Terugbetaling onderweg `<bedrag>`" (second new). State and title stay                                                                                                               |
| Everything was refunded after pickup                                        | Same line with the whole amount. The state stays "Opgehaald"                                                                                                                                                       |
| Paid twice, or paid after a cancel                                          | "Je hebt `<bedrag>` te veel betaald. We hebben dit teruggestuurd." (new) for what went back, and "Je hebt `<bedrag>` te veel betaald. Je krijgt dit nog van ons terug." (second new) for what still has to go back |
| Chargeback                                                                  | "Je bank heeft je betaling teruggehaald. Bel ons op `<telefoon>`." (new)                                                                                                                                           |
| A payment could not be booked and is only shown to staff                    | Nothing on the page; staff call                                                                                                                                                                                    |
| Points                                                                      | On their way, earned, taken back or returned, as in P14                                                                                                                                                            |
| Guest who is not signed in, from row 9 on, while the points programme is on | "Met een account spaar je Mino Punten bij elke bestelling.", "Inloggen of account aanmaken"                                                                                                                        |

### What the buttons do

| Button                                          | Rule                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opnieuw betalen, Nu betalen                     | Goes to the pay page of this order. Offered only when the server says that the time, points, coupon and stock can be had. Pressing checks it again                                                                                                                                                                                                                           |
| Nu online betalen                               | While an order that is paid in the shop is `received`, `preparing` or `ready`. State, place and cash payment stay until the money is in                                                                                                                                                                                                                                      |
| Other way to pay                                | On the pay page: "Bestelling bevestigen" for paying in the shop. When the hold had ended, this first takes place, stock, coupon and points again, as paying again does; when that is not possible the page shows row 5 to 8                                                                                                                                                  |
| Bestelling wijzigen (as the full cart of today) | In rows 1 to 4. Opens the cart with everything of this order and closes the unpaid order, without a mail. The cart says "Je vorige bestelling is geannuleerd. Reken opnieuw af om te bestellen." (new). First the payment is read at Mollie: when it is paid, the page shows the paid order. In rows 5 to 8 "Opnieuw bestellen" does the same, so dishes never come in twice |
| Bestelling annuleren (new)                      | While waiting for payment or after the hold, with a question first. Then row 20. The mail is that of P20. An order to be paid in the shop is cancelled by phone                                                                                                                                                                                                              |
| Opnieuw bestellen                               | P14's button, from row 9 on                                                                                                                                                                                                                                                                                                                                                  |

On a phone the cards stand under each other in this order. From 1001 pixels there are two columns: dishes and amounts on the left; map, moment, note, points and links beside them.

Cards on the page: pickup time ("Afhaalmoment", or "Gekozen afhaalmoment" while it is not certain), number, placed on; dishes and amounts; map with address, "Routebeschrijving" and parking; note; points; links to orders, "Beoordeel ons op Google" (from 9 on, not for 12, 13, 17 and 18) and "Verder winkelen".

## The pay page, `/afrekenen/betalen/<number>/?code=`

"Betaling afronden", the pickup time, the ways to pay with the same last button, and the order below them on a phone and beside them on a computer; total and conditions as the checkout: "Nu betalen", or "Bestelling bevestigen" for paying in the shop. An order with nothing to pay any more goes to the private page. An order that cannot be paid shows the text of row 5 to 8. Extra words in the address are ignored.

No link asks to sign in or to type the email address: the key is the proof (FR-018).

## Open or closed

| Moment                                 | Text                                                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Open                                   | "Nu open tot 21:00"                                                                                                |
| Before opening                         | "Vandaag open van 12:00 tot 21:00"                                                                                 |
| After closing                          | "Morgen open van 12:00 tot 21:00", or "Nu gesloten" when tomorrow is closed                                        |
| Closed all day                         | "Vandaag gesloten"                                                                                                 |
| From 75 minutes before the last moment | "Vandaag afhalen? Bestel dan voor 20:15." The last moment is closing, minus one time, minus the time to prepare    |
| After the last moment                  | "Afhalen van 12:00 tot 21:00. Bestel nu voor morgen.", or nothing more when tomorrow is closed                     |
| Ordering is off                        | "Online bestellen staat op dit moment uit.", when known with "Je kunt weer bestellen vanaf `<dag en tijd>`." (new) |

The number of days ahead that texts of the shop name comes from the same setting as the days in the checkout.

## The owner's own test order

While ordering is off for everybody, the owner can place one real order through the checkout ([store-api.md](../001-nextjs-shop/contracts/store-api.md), "The owner's test order").

1. **Given** the link of the dashboard (P28), **When** the owner opens `/afrekenen/testbestelling/?code=`, **Then** it says "Je kunt nu één testbestelling plaatsen." (new) with one button "Naar de gerechten" (new). Opening alone changes nothing.
2. **Given** the press on that button, **When** the menu opens, **Then** this browser sees the order buttons and can use the checkout, for 60 minutes. Another visitor sees nothing of it, and no page in the cache changes.
3. **Given** the order exists, **When** the same browser orders again, **Then** it is refused as `ordering_off`. A reload or a refused checkout before that does not use the link up.
4. **Given** a code that is old, used or wrong, **When** it is opened, **Then** the page says "Online bestellen staat op dit moment uit.", the same for every wrong code.

## Edge cases

- The clock goes one hour back or forward on a day with orders: times follow the clock in the shop, and no time is offered twice.
- The shop closes, or the owner closes the day, while somebody types: the text of `day_closed`, everything typed stays.
- The customer pays in a banking app and never comes back: Mollie's message books it, and the mail or text message has the link.
- The customer opens Mollie's page twice and pays both: the second is paid back, and the page says so.
- The page is opened in the app of a bank or a mail program, without cookies: the key is enough.
- The key is in the address, so the next page never gets it as referrer, and the page is not cached and stays out of Google.
- A guest signs in on the private page: the order stays a guest order until it is added (P14).
- An old order holds a name and phone of another collector: both are shown.
- An old order with a dish that no longer exists shows its name, choices and price of that time, without a link.
- No scripts: the private page can be read and its buttons work. The checkout asks for scripts, because the card fields and the live amounts need them; it says so with the phone number.
- A name with only spaces, or a text with signs of code: refused or shown as plain text.

## Own components, and why

| Own component   | Reason                                                                                                                                                                                                                                                                                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CardFields`    | Card numbers may only be typed in Mollie's own frames. No component of shadcn or React from Mollie exists. The part only loads the script `js.mollie.com/v1/mollie.js`, only when the customer chooses the card, places four frames in Field, and asks for a token. It needs Mollie's profile number and whether Mollie is in test mode: both are in `GET /settings`, group `keys` |
| `CheckoutSteps` | Three links in the header that follow the page and show what is filled in. shadcn has no stepper. The dark shape is `GlidingMarker`; what is in view comes from Motion's `useInView`                                                                                                                                                                                               |
| `OrderSteps`    | The four steps of an order, as a list in a Card. shadcn's Progress is a bar with a number                                                                                                                                                                                                                                                                                          |

## Own code, and why

| Own code                                    | Reason                                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `orderState`                                | The nine states of the shop with their payments; Medusa has no texts for customers               |
| `CardFields`, `CheckoutSteps`, `OrderSteps` | See "Own components"                                                                             |
| Hint "order before"                         | One sum and two sentences on top of `opening-text.ts`                                            |
| Keeping a draft in the tab                  | A few lines on the browser's own storage; the server copy alone comes too late at a quick reload |
