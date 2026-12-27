# P17 Telegram

## What this part does

Staff do in Telegram everything they can do there today, with the same rules as the dashboard. Each order has one card per chat that updates itself. Staff get an alert for each case in the inventory. The names, texts and roles of the 33 commands stay.

This part shows and starts. It owns no rule about money, stock, pickup times or points: it reads through the same functions as the dashboard and changes only through the workflows of [workflows.md](../001-nextjs-shop/contracts/workflows.md).

## Words

| Word | Meaning |
| --- | --- |
| Screen | One message with text and buttons that staff open themselves. A button changes that same message |
| Card | The message about one order that the shop posts and keeps up to date |
| Alert | A message the shop posts once, about one event |
| Private | In a group only the person who asked sees it (Telegram's "ephemeral" message). In an own chat it is a normal message |
| Protected | Telegram does not let anyone forward or save it. Used for every screen, card and alert with personal data |

## Rules for every screen

1. Every command answers privately. A card, an alert and a report are visible to the whole chat.
2. A list shows 8 items per page with "‹ Vorige", "Pagina x/y" and "Volgende ›". A screen has at most 5 rows of buttons, plus one row per item when an item is chosen from a list.
3. The last row leads back: "‹ Terug", "Vernieuwen" or "Hoofdmenu". A list remembers its page and filter.
4. Long details stand in a part that folds out (Telegram's `blockquote expandable`), as today: "Meer bestelgegevens" and "Recente activiteit" on an order, the dishes of a finished order, "Meer verkoopdetails" and "Hoe afhalen op de website werkt". Previews of links are off in every message.
5. A finished or cancelled order shows no name, phone number, collector or customer note, as today.
6. A text longer than 4,096 characters is cut at a whole word and tag and ends with "…ingekort".
7. "Bekijk in wp-admin" becomes "Open in het dashboard" and opens the matching page there. Texts that name a place in wp-admin name the page of the new dashboard.
8. All texts are Dutch with "je". Buttons use Telegram's "primary" and "success" styles and never "danger", which is red (C27).
9. A personal screen that was opened, and every refused, cancelled or expired action, is written in the action log.
10. An unexpected error gives one general sentence and a button to the menu. The error itself goes to Sentry.

**Where a text of today names wp-admin:**

| Today | New |
| --- | --- |
| Bestelling, "Open in wp-admin", "Bekijk de overige producten in wp-admin" | The order page |
| Notificaties, Notificaties › Beheerders | "Instellingen", tab Telegram; "Medewerkers" |
| Prices, opening hours, pickup and points rules; "Deze instellingen wijzig je alleen in wp-admin" | "Instellingen", at that group |
| "wp-admin" behind a day with other hours | "vaste uitzondering" |
| The product and its tab Voorbestelling | The dish page, "Voorbestelling" |
| Kortingscodes, beoordelingen, formulieren, volledig log, printtaken | The pages "Kortingscodes", "Beoordelingen", "Aanvragen", "Logboek", "Bonnen" |
| Forms to choose under Thema-instellingen | "Instellingen", tab Telegram |

## Who gets an answer

| Who, where | Answer |
| --- | --- |
| Linked staff member who is on, in a chat that is on | The screen, or "Je hebt geen rechten voor deze actie. Vraag de eigenaar om hulp als je deze actie nodig hebt." when the role is too low |
| Someone who is not linked, in an own chat with the bot | "Toegang tot de Mino-bot": only their own Telegram number with the button "Kopieer ID", as today, so the owner can link them. No data of the shop |
| Someone who is not linked, in a group; or any chat that is off | No answer, one line in the log |
| A linked person in a group that is not on the list | No answer, one line in the log |
| A tap on a button, or a typed text, by someone who is not linked | A tap gets Telegram's empty answer, so the button stops waiting; nothing else. One line in the log |
| A command for another bot in the group (`/open@other_bot`) | No answer |
| Too many commands in a short time | "Er kwamen te veel opdrachten kort na elkaar binnen. Wacht even en probeer het opnieuw." |
| A person who was removed or got another role | The new state counts at the next message or button (FR-041) |

## Forms with questions

A command that needs more asks one question at a time, in the person's own chat with the bot, as today.

| Moment | What the person sees |
| --- | --- |
| Start from a group | In the group: "Ik heb je een bericht gestuurd in je privéchat met de Mino-bot." |
| A question | The title of the form with "stap 2 van 5", the question in bold, an example, and "Antwoord op dit bericht om verder te gaan. Stuur stop om het formulier te annuleren." Telegram opens the answer field with the example in it |
| A question that may be skipped | Also "Dit veld is optioneel. Antwoord met een streepje (-) om het over te slaan." The words "geen", "leeg", "nee", "overslaan" and "nvt" skip it too |
| A wrong answer | The same question again with "Je antwoord bij ‘…’ is niet geldig. Stuur een datum, bijv. 31-12, 2026-12-31 of morgen." or the reason |
| "stop", "annuleer", "annuleren", "cancel", or another command | The form ends: "Je hebt deze actie geannuleerd." Nothing was changed |
| 15 minutes without an answer | The form is gone; a typed text gets no answer |
| A file that was asked for | "Bestand verstuurd." or, from a group, "Het bestand staat in je privéchat met de Mino-bot." |
| The person never opened the own chat | "Open je privéchat met de Mino-bot, tik op Start en probeer opnieuw." |

Every text of today stands in `src/Admin/Interaction`, `src/Admin/Screen`, `src/Admin/Action` and `src/ThirdParty/Notifications/Chat`. It is taken over word by word, except where it names wp-admin or something that this spec changes.

## The commands

"Role" is the lowest role. "Reads" and "starts" name the function or workflow. A dash in a cell of "Confirm" means that nothing is asked.

### Orders

| Command | Shows | Buttons | Steps | Confirm | Role | Reads or starts |
| --- | --- | --- | --- | --- | --- | --- |
| `/menu`, also `/start` | "Mino-teammenu" with date and time; pickup hours of today or "Vandaag is afhalen gesloten"; number new, in preparation, ready; warnings for orders past their time and for dishes that are off | "Nu afhandelen", "Openstaand (n)", "Zoeken", "Voorraad (n uit)", "Vandaag", "Afhaaltijden", "Verkoopcijfers", "Bonprinter", "Formulieren"; owner also "Beheer"; "Hulp", "Sluiten" | None. "Sluiten" removes the message | No | Staff | `readBoard`, `readAvailability`, `readPickupDay` |
| `/vandaag` | Orders with pickup today: number of orders, order value, average, number per state, late ones, first and last time, busiest hour; the list | One per order; tabs "Openstaand", "Afgerond", "Alles"; "Nu afhandelen" | None | No | Staff | `readBoard`, `readStaffFigures` |
| `/open` | Open orders in six groups: past the time and not ready, past the time and ready, today, after today, without a time, left from earlier days; number and total value | One per order; tabs "Nu" (within 2 hours or late today), "Later vandaag", "Toekomstig", "Zonder tijd", "Eerder", "Alles"; "Afhalen kiezen" | None | No | Staff | `readBoard` |
| `/bestelling [nummer]` | With a number: the order, see "The order card". Without: "Welke bestelling?" with up to 8 open orders, or the 8 newest | One per order number, "Openstaand", "Recent"; on the order see below | None | See "The order card" | Staff | `readOrder`, `readBoard` |
| `/zoek [zoekterm]` | Without a word: the newest 24 orders. With a word: orders by number, name, phone, email or dish, up to 24; up to 3 dishes or choices with on or off; for the owner also up to 3 customers with their number of orders | One per order, "Voorraad: “word”", "Producten & opties", "Klanten" | None | No | Staff | `findOrders`, `readAvailability` |
| `/notitie nummer tekst` | "Je notitie staat nu bij bestelling #n" | To the notes | With only a number: asks "Wat wil je het team meegeven?", at most 1,000 characters | No | Staff | `add-note` |
| `/notities [nummer]` | With a number: pickup time, the customer's note, the 5 newest lines with person and time: notes of staff and lines of the shop itself ("systeem"), as today. Without: the newest orders | "Notitie toevoegen", "Notitielijst", back to the order | None | No | Staff | `readOrder` (its history), `findOrders` |
| `/opgehaald` | Orders that are ready and planned for today, each with a tick | One per order to tick, "Controleer selectie (n)" | Tick, check, confirm | Yes: the list, "Markeer n als opgehaald". The answer names each skipped order with the reason (FR-033) | Staff | `readBoard`; `hand-over` |
| `/afhalen [datum]` | One day: hours, each time with "x van de y plaatsen vrij" or "vol"; planned closings and days with other hours, with reason and person; how pickup works (length of a time, places, preparation time, days ahead, rules for points) | "‹ Vorige dag", "Volgende dag ›", "Voorbestellingen", one per closed day for its orders; owner also "Deze dag sluiten…" | None | Closing and reopening, see below | Staff | `readPickupDay`, `readClosings` |

From `/afhalen` a closed day opens "Betrokken bestellingen", in a private message: 3 orders per page with time and state, "Contact" and, for the owner, "Verzetten" and "Heropenen…". The text says that the shop sends the customer no message about it.

### Stock

| Command | Shows | Buttons | Steps | Confirm | Role | Reads or starts |
| --- | --- | --- | --- | --- | --- | --- |
| `/voorraad` | What is off on the website: dishes and choices, with their number | One per item, "Alle producten en opties", "Statiegeld" | Choose an item, see below | No | Staff | `readAvailability`; `set-availability` |
| `/uit zoekterm` | Dishes and choices that match, on or off | One per match | Choose an item | No | Staff | Same |
| `/aan [zoekterm]` | The same; without a word everything that is off | One per match | Choose an item | No | Staff | Same |
| `/preorders` | Per pickup day the preorder dishes: ordered, still to prepare, order until, number left, sold out or closed | "Vernieuwen" | None | No | Staff | `readPreorders` |
| `/statiegeld [categorie]` | The deposit setting, number of dishes with a deposit per amount, the dishes with price and deposit; for a category also those without one | "Productcategorieën", one per category | None | No | Staff | `readDeposits` |

One item shows its state on the website, a block by hand with its reason, the time it returns by itself, and the reminder to do the same at Thuisbezorgd. Its buttons are "Zet uit", "Zet aan", "Uit tot morgen" and, for an item that returns by itself, "Laat uitgeschakeld". A button that was made before the item changed gives "opnieuw openen" and changes nothing.

### Reports

| Command | Shows | Buttons | Steps | Confirm | Role | Reads or starts |
| --- | --- | --- | --- | --- | --- | --- |
| `/ochtend` | The morning report of P19 | "Nu afhandelen", "Voorraad" | None | No | Staff | `readMorningReport` |
| `/avond` | The evening report of P19 | "Cijfers", "Openstaande bestellingen" | None | No | Staff | `readEveningReport` |
| `/cijfers [van tot]` | Sales figures of P19. Staff: today. Owner: also "7 dagen", "30 dagen", "Totaal", "Periode…" | Periods, "Ochtendrapport", "Dagrapport", "Beoordelingen"; owner "Mino Punten", "Analyse"; downloads "PDF", "PNG", "Tabel" | "Periode…" asks "Vanaf welke afhaaldatum?" and "Tot en met welke afhaaldatum?" | No | Staff | `readStaffFigures`; `make-report` |
| `/analyse` | Orders, visitors, Google search and business profile for the last full day, week or month | "Dag", "Week", "Maand" | None | No | Owner | `readOwnerFigures` |
| `/reviews` | Review requests sent today and in 7 days, orders that can still get one, skipped ones with the reason, reviews that wait for approval | "Te controleren in het dashboard" | None | No | Staff | `readReviewFigures` |
| `/puntenstats [dagen]` | Points per kind over 1 to 365 days, points still open with their value, the 5 customers with the most points; "Vervalt binnenkort" shows the next 30 days | "7 dagen", "30 dagen", "90 dagen", "Vervalt binnenkort", one per customer | None | No | Owner | `readPointsFigures` |

A download is made in the render container and sent to the person's own chat, never to a group. When the person never opened that chat, the answer says how.

### Management

| Command | Shows | Buttons | Steps | Confirm | Role | Reads or starts |
| --- | --- | --- | --- | --- | --- | --- |
| `/beheer` | "Beheer voor de eigenaar" and the number of planned closings | "Klanten & punten", "Kortingscodes", "Sluitingen & tijden", "Formulieren", "Bonprinter", "Systeemstatus", "Toegang & rollen", "Beheerlog", "Botverbinding vernieuwen", "Cache legen" | None | No | Owner | `readClosings` |
| `/sluiten datum [reden]` | The question to close that day, with its orders | "‹ Nee, terug", "Ja, sluit …" | None | Yes: shows the reason, up to 8 orders and "… en nog n", and that customers get no message. A day that is already closed says so. Reopening asks "Sluiting op … opheffen?" | Owner | `close-day`, `reopen-day` |
| `/cache` | The question to empty the caches | "Annuleren", "Ja, uitvoeren" | None | Yes | Owner | `refresh-site` |
| `/webhook` | Per bot: connection and topics renewed, or what failed. Per group: "forumtopics actief", "geen forum, berichten zonder topic", "bot mist beheerrecht ‘Topics beheren’, berichten zonder topic" or "chat niet bereikbaar" | None | None | No | Owner | `telegram-setup` |
| `/klant [zoekterm]` | Without a word: accounts, newest first. With a word: accounts and guests by part of name, email or phone. A customer: contact, customer number, since when, number of orders, last order, points, pending points, next expiry, 3 newest entries | One per customer, "Bestelgeschiedenis", "Puntengeschiedenis"; owner "Punten corrigeren…". For a guest, opened from an order, the orders with the same email address or phone number | None | No | Staff | `findPeople`, `readPerson`, `readPersonOrders`, `readPointsHistory` |
| `/punten klant [punten] [reden]` | The new balance | See `/klant` | Without points asks "Hoeveel punten wil je aanpassen?" and "Waarvoor pas je de punten aan?" (120 characters, only the team sees it) | Yes: customer, old and new balance, reason. A result below zero is refused | Owner | `correct-points` |
| `/coupon`, `/coupon lijst` | Coupons with discount, use, dates, minimum and state. One coupon also shows its other conditions of the page "Kortingscodes": maximum amount, not with offers, only or not for dishes and categories, only for some email addresses, at most n items | "Toon actieve codes", "Toon alle codes", one per coupon, "Kopieer code", "Schakel uit", "Nieuwe kortingscode" | See `/coupon nieuw` | Switching off: yes. The welcome code cannot be switched off here | Owner | `readCoupons`; `save-coupon` |
| `/coupon nieuw` | The question to make the coupon | See the confirmation | Asks code, discount (10% or an amount), times in total, last day, minimum. The last three can be skipped with "-". The other conditions are set on the page "Kortingscodes" | Yes: all five, and until what time the question works. A code that exists is refused. The code has 3 to 32 letters, digits, "-" or "_" | Owner | `save-coupon` |
| `/verzet nummer [datum] [tijd]` | Free times of a day | "‹ Vorige dag", "Volgende dag ›", 6 times per page with the places left | Choose a day and a time, or type them | Yes: old and new time, places left, and that the customer gets no message by itself. A full time asks once more through "Toch inplannen…" (FR-034) | Owner | `readFreeTimes`; `move-order` |
| `/printer`, `/printer status [nummer]` | Stations with "laatst gezien", jobs that wait, the newest jobs. With a number: the receipt of that order | One per order, "Opnieuw afdrukken", "Download PDF", "Download PNG". An uncertain job only opens the page "Bonnen" | None | No | Staff | `readPrinting`; `print-receipt`, `make-document` |
| `/printer opnieuw nummer` | The state of the new job | To the receipt | None | No | Staff | `print-receipt` |
| `/wie` | Owners and staff with their linked accounts, "(jij)" behind the own name | "Vernieuwen" | None | No | Owner | `readStaff` |
| `/log [uitkomst]`, `/log bestelling nummer`, `/log medewerker naam` | The action log, 8 per page. With an order number also the actions on several orders that held it | "Alles", "Geweigerd", "Mislukt", "Volledig log in het dashboard" | None | No | Owner | `readLog` |

### Forms and help

| Command | Shows | Buttons | Steps | Confirm | Role | Reads or starts |
| --- | --- | --- | --- | --- | --- | --- |
| `/formulieren [dagen]` | Requests with number, form, time, read or not, handled or not, assigned to, first answer. One request: all answers and a phone number to call | "Inbox", "Te controleren", "Spam", "Prullenbak", "Ongelezen", "Afgehandeld"; "7", "30", "90 dagen", "Alle datums"; owner per request "Markeer als gelezen", "Markeer als ongelezen", "Markeer als spam", "Naar prullenbak", "Terug naar inbox", "Definitief verwijderen", "Toewijzen", "Toewijzing wissen", "Markeer als afgehandeld", "Heropenen" | "Toewijzen" shows the staff members. A request of someone who left says "Toegewezen aan een voormalig medewerker" | Yes, for every change. A request that changed meanwhile is refused | Staff reads, owner changes | `readRequests`; `handle-request` |
| `/hulp` | The commands of the person's role, per group, with how to use them | "Hoofdmenu" | None | No | Staff | The list of commands |

Only the forms the owner chose in the settings appear here (FR-056).

### Two screens without a command

| Screen | Shows | Role | Reads |
| --- | --- | --- | --- |
| "Systeemstatus", from `/beheer` | Per bot: connection, last delivery, waiting messages. For the order alerts, reminders, morning and evening report: when it last ran well and when it last sent something. Printer stations | Owner | `readStatus` |
| "Opties voor bestelling", from a card | See "The order card" | Staff | `readOrder` |

### Other names for a command

The old names keep working and add the hint "Gebruik voortaan /…": `today`, `pending`, `order`, `note`, `notes`, `pickupall`, `uitverkocht`, `dag`, `stats`, `analytics`, `reschedule`, `help`. An unknown command suggests the nearest one that the person may use, when at most two letters differ. When that command needs nothing more, its button stands below.

## The order card

| Part | Content |
| --- | --- |
| Title | "Bestelling #n · state" with the sign of that state |
| Open order | Pickup time, ordered at, dishes with amount and choices (at most 25, then "Bekijk de overige n in het dashboard"), the customer's note in bold, name and phone, total with "Betaald via …" or "De klant betaalt bij het afhalen", other collector (old orders), way of paying, origin |
| Finished, cancelled or not picked up and closed | Pickup time, total, refunded amount, dishes without choices. No personal data |
| With `/bestelling` or a tap on a number | The same screen, opened privately, ends with the foldable part "Recente activiteit": the three newest lines of the history with their time. The card that the shop posts does not show it |
| Customer who avoids allergens | On an open order: "Vermijdt: noten, melk" in bold above the dishes |
| Money that needs attention | A refund that waits, was refused or failed; a chargeback; an open difference after a change; "niet nog een keer laten betalen" after an online payment on a cash order |

| Button | When | Starts | Confirm |
| --- | --- | --- | --- |
| Next step: "Voorbereiden", "Klaar voor afhalen", "Opgehaald" | The step that `ORDER_STEPS` allows next | `start-preparing`, `make-ready`, `hand-over` | No |
| "15 min later" | Received or preparing, with a pickup time | `delay-order` | No |
| "Niet opgehaald", before the end of the time with "· na 17:45" | Ready | `not-picked-up` | No |
| "Toch opgehaald" | Not picked up | `hand-over` | No |
| "Annuleren opnieuw proberen" | "Annuleren loopt"; the card says the amount and why it was refused | `cancel-order` | No: it was confirmed before |
| "Meer opties" | Every order that is not cancelled | Opens the private screen below | |
| "Kopieer telefoonnummer", "Open in het dashboard" | More options | | |
| "Bestelling annuleren…" | More options, when the state allows it | `cancel-order` | Yes: time, name, total, what is paid back and how. "Annuleer en betaal € x terug" or "Ja, annuleer de bestelling" |
| "Afhaaltijd verzetten…" | More options, owner | `move-order` | Yes |
| "Bon bekijken", "Bon opnieuw afdrukken" | More options | `print-receipt` | No |
| "Notities bekijken", "Klant & historie" | More options | Screens | |

Refunding a part and entering or changing an order stay in the dashboard only (C19).

An order that waits for payment or whose payment expired has no card. Opened by its number it shows its state, until when the time is held, and only "Meer opties" with cancelling.

Putting a step back and one step for several orders, besides "Opgehaald", are in the dashboard only: Telegram keeps what it can do today.

**When a card is posted.** A chat gets a new card at an event it chose: new, preparing, ready, cancelled, picked up. Every other change only updates a card that is already there: delay, move, not picked up, a step that the owner put back, refund, order change, a payment that came in late. An online order gets its first card when it is paid (M12).

**A card of the old shop.** A tap changes nothing. The answer says that the button is old and offers "Open bestelling #n" for the current order (FR-037).

## The alerts

Each alert is sent once per event, to every chat that is on, when that alert is switched on for the chat ([start values](../001-nextjs-shop/contracts/events-and-messages.md#alerts-to-staff)). It names the order or dish, what happened and what to do. "Sound" means a normal notification.

| Line of the inventory | Alert | When | Topic, sound | Text says | Buttons |
| --- | --- | --- | --- | --- | --- |
| New order, and order cancelled or failed | Card | See above | Bestellingen, sound | The card | The card |
| | `order_failed` | Mollie says "failed" while the hold still runs. When the hold ends, only `order_cancelled` goes out | Meldingen, silent | Number and amount, until when the customer can still pay, and that nothing has to be made | "Bekijk bestelling" |
| Order due in 60 minutes, or overdue | `order_due` | Received or preparing, and the pickup time starts within 60 minutes | Bestellingen, sound | "Maak bestelling #n klaar. De klant kan over x minuten afhalen." | Next step |
| | `order_overdue` | The end of the time has passed, at most 24 hours ago, and the order is open | Meldingen, sound | Not ready yet, or ready and waiting for the customer, with the minutes | Next step, "15 min later" |
| Automatic refund failed | `refund_failed` | A refund was refused, failed later, or had no answer for 20 minutes | Meldingen, sound | Amount, reason, and whether the order is "annulering aangevraagd" | "Bekijk bestelling" |
| Chargeback, or a refund made outside the shop | `chargeback`, `outside_refund` | `sync-payments` finds one | Meldingen, sound | Amount, day, that the order keeps its state and that amount can no longer be paid back | "Bekijk bestelling" |
| SMS failed: call the customer | `sms_failed` | An SMS was refused, or there is no usable number | Meldingen, sound | Which SMS, the reason and the phone number: "Bel de klant." | "Bekijk bestelling" |
| Payment arrived late for a pickup time that is full or impossible | `late_payment` | A payment after the hold, for such a time | Meldingen, sound | Full: make it anyway or call for another time. Impossible: call for a new time | "Bekijk bestelling"; owner "Afhaaltijd verzetten…" |
| Online payment on a cash, paid or cancelled order, or with another amount | `paid_online_after_all` | An unpaid cash order was paid online | Meldingen, sound | Do not let the customer pay again, also when the receipt says cash | "Bekijk bestelling" |
| | `payment_sent_back` | A second payment, or one for a cancelled order, was paid back by itself (C33) | Meldingen, sound | Amount, why, and that the customer is told | "Bekijk bestelling" |
| | `payment_check` | Any other difference in a payment, or Mollie has no answer for 15 minutes at the end of a hold | Meldingen, sound | Amount expected and received, and to check it at Mollie | "Bekijk bestelling" |
| Dish sold out or low in stock | `stock_out`, `stock_low` | The number reaches zero, or `ordering.lowStockAt` | Meldingen, sound for sold out, silent for low | The number left; switch it off at Thuisbezorgd too | "Open voorraad" |
| Points booking failed, skipped or short, or a negative balance | `points_failed`, `points_skipped`, `points_short`, `points_negative` | A booking stopped, could not get its lock, found too few points, or left the balance below zero | Meldingen, sound | Order, points needed and there, what to check | "Bekijk bestelling" |
| Welcome offer used a second time (as a note on the order) | `welcome_twice`, as a note and not as a message | The order is received and this person already paid for another order with the offer. P02 writes the note | On the card, with the sign for a note | "Let op: welkomstkorting op een extra bestelling. Deze klant heeft ook betaald voor bestelling … Er is niets geannuleerd; beslis zelf of je de korting laat staan." | The card |
| New form request, and new review to approve | `request_new` | A request came in and its form is chosen | Formulieren, silent | Form, time, phone, answers; a doubtful one starts with why | "Bekijk inzending", "Open in het dashboard" |
| | `review_new` | A review came in | Meldingen, silent | Dish, stars, real buyer or not | "Te controleren in het dashboard" |
| Telegram bot removed or blocked, or made administrator; Telegram group with a new number | `bot_removed`, `bot_blocked`, `bot_promoted`, `chat_renumbered` | Telegram says so | Meldingen, sound | Which chat, and what stops working. After "administrator" the topics are made. After a new number the chat is changed by itself and the text says so | "Open instellingen" |
| New customer account | `account_new` | A customer made an account | Meldingen, silent | Name and time | "Bekijk klant" |
| Newsletter opt-out that did not reach Brevo | `opt_out_failed` | Trying again did not help | Meldingen, sound | Remove the address at Brevo by hand | "Bekijk klant" |
| Email address that must be put back by hand | `email_by_hand` | The undo link could not put the old address back | Meldingen, sound | Why, and to correct the account | "Bekijk klant" |
| Dish sold below its stock | `stock_below` | An order was accepted with more than there was | Meldingen, sound | Dish, number short, orders that have it | "Open voorraad" |
| Dish without a VAT rate, preorder dish without a stock limit, keys that cannot be read | `dish_no_vat`, `preorder_no_limit`, `keys_unreadable` | Seen at a change of the dish. A key cannot be read, is refused by its service, or its credit is used up; Google's permission was taken away. Keys once a day per service | Meldingen, silent; keys with sound | Which dish or service, and where to fill it in. Never the key itself | "Open in het dashboard" |

**Alerts without an own line in the inventory.** They come from [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), "Alerts to staff". They share one general text in the topic Meldingen: a title in Dutch, what happened, what to do, and "Open in het dashboard".

| Alert | In the chat at the start |
| --- | --- |
| `message_failed`, `ordering_still_off`, `choice_stock_wrong`, `search_refresh_refused`, `google_failed`, `job_failed` | On, with sound |
| `figures_differ`, `erase_failed` | On, with sound, only the owners' own chats |
| `password_changed`, `privacy_request`, `withdrawal`, `mailbox_confirm`, `mailbox_changed`, `payment_way_on` | Off; the owner can switch them on. The text names the subject and never an address or phone number |

One more message uses the same way: a line in the topic "Log" of a group when someone empties the caches, corrects points, makes a coupon, switches a dish or choice, moves an order to another time, or closes or reopens a day, as today. It holds what was done, the person and the time, never a name or phone number of a customer. Nothing goes out when nothing changed, for example for a dish that was off already. `log-action` of P03 queues the line; this part has its text.

## Topics

A group with topics gets five, made by the bot: Bestellingen, Meldingen, Rapporten, Formulieren, Log. Rapporten, Formulieren and Log are silent. "Log" goes only to groups. When a topic was deleted, the message goes to the group itself and the topic is made again at the next refresh of the connection.

## Scenarios

1. **Given** a paid order, **When** the payment is booked, **Then** each chat that chose "new" has one card within 10 seconds, with sound.
2. **Given** two staff members who press "Klaar voor afhalen" at the same time, **When** both arrive, **Then** the step happens once, and the second reads that it was already done and by whom.
3. **Given** a card, **When** the order is delayed in the dashboard, **Then** the same card shows the new time within 10 seconds and no second card appears.
4. **Given** a chat that chose only "ready", **When** an order is ready, **Then** its first card appears then, and later changes update it.
5. **Given** a confirmation of 5 minutes ago, **When** someone presses it, **Then** nothing changes, the text says that it expired, and the log has a line.
6. **Given** a confirmation in a group, **When** another person presses it, **Then** nothing changes.
7. **Given** an owner who was made staff a second ago, **When** they press "Ja, boek 50 punten" on an older message, **Then** it is refused and written down.
8. **Given** a form halfway, **When** the server restarts, **Then** the next answer continues at the same question.
9. **Given** a form halfway, **When** the person sends "stop" or another command, **Then** the form ends and nothing was changed.
10. **Given** Telegram is down for ten minutes, **When** it is back, **Then** each card shows the newest state and each alert that is still useful arrives once.
11. **Given** a card of the old shop, **When** a button is pressed, **Then** nothing changes and the current order can be opened.
12. **Given** the bot was removed from a group, **When** an order comes in, **Then** the other chats still get it and an alert there says which group lost it.
13. **Given** an order that was finished 90 days ago, **When** the clean-up runs, **Then** its card holds no personal data as far as Telegram allows a change.

## Edge cases

- A dish gives "sold out" once, and again only after it had stock in between. "Low" goes out once per time that the number drops to the limit.
- Telegram sends the same message twice: it is handled once, by its number.
- Two buttons of one person arrive at once: they are handled one after the other.
- Telegram answers "too many requests": the shop waits as long as Telegram asks; a longer wait goes to the normal way of trying again.
- The card was deleted in the chat: at the next event of that chat a new one is posted; a plain change posts none.
- The server stops between sending a card and writing down its number: the card is sent again. Telegram has no key against double sending, and an order that nobody sees is worse than a second card. The older one is then no longer updated and its buttons still follow the current state.
- A private message in a group does not arrive because the person is offline: the shop sends it to their own chat; when that fails, a short text in the group says how to open that chat.
- An order moves to another time after the 60-minute alert: a move by the owner to more than 60 minutes away gives a new alert later, a delay of 15 minutes does not. Both allow a new "overdue" alert. As today.
- A message that is no longer useful is not sent: an `order_due` alert for an order that is ready, or an `order_overdue` alert for one that was picked up.
- The clock changes: "60 minutes before" counts real minutes.
- An alert or card with a button to a page of the dashboard opens that page after signing in.
- An amount, date or time typed in another way is accepted as today: `7,50`, `€7.5`, `10%`, `morgen`, `3-10`, `2027-01-03`, `17.30`, `1730`.

## The menu plugin is not used

Read in its type file (1.5.0, `menu.d.ts`, line 590): "Sending the menu is not directly possible via `bot.api.sendMessage`, only via the context object". Our cards, alerts and reports are sent by the worker, without such a context, and open the same screens as the commands. Using the plugin for the commands alone would give two kinds of buttons for one screen. It also writes its own button content (menu, row, column), while [admin-api.md](../001-nextjs-shop/contracts/admin-api.md) fixes action, subject and code. So every button is grammY's own `InlineKeyboard` with one `callback_query` handler.

## Personal data that stays in a chat (FR-071)

Not only cards hold personal data. After 90 days the shop also changes these messages to a short text without personal data. Telegram allows that without a time limit for the bot's own normal messages.

| Message | How it is found again | Period |
| --- | --- | --- |
| Order card | `telegram_card` | 90 days after the order ended |
| Alert with personal data: every message of `CHAT_MESSAGES` with `isProtected` (form request, new account, failed SMS and others) | Its row in `message`: `place` is the id of our `telegram_chat`, `service_number` is Telegram's number of the message. No new storage | 90 days after `sent_at` |
| Protected screen in someone's own chat (order, customer, request) and a file with personal data | `telegram_session` under `shown:<bot>:<chat>:<message>`, which ends after 90 days. It holds only these three numbers. `deliver.ts` writes it with `rememberShown` | 90 days after it was shown last |
| Private message in a group | Not kept: Telegram lets it expire by itself | |

`forget-card` does the cards (for one person's orders with `orderIds`, otherwise everything that ended 90 days ago), and the same clean-up runs `forget-messages` for the two others: it edits the text, takes the buttons away, and replaces a file by one without content. Only then is the row of `telegram_session` removed, or `service_number` of the alert emptied, so it is done once. After a new number of a group the old numbers are emptied too: they could belong to another message there. A chat that is gone counts as done; an answer that Telegram is down is tried at the next clean-up.

So the clean-up of P29 removes a row of `telegram_session` by its `expires_at`, never by its age, and leaves rows that start with `shown:` to this part. It keeps `place` and `service_number` of `message` when it empties receiver and content.

## Own code, and why

| Own code | Why |
| --- | --- |
| Commands, screens, texts | They are this shop's rules. Searched on npm and GitHub: the Medusa plugins for Telegram have 4 stars or few users |
| Button content | Buttons sent outside a grammY context; the menu plugin cannot do that |
| The same text for a card, a screen and the command line | Telegram's HTML has only a few tags; `screen.ts` writes bold, italic, code, fold-out parts and links, and cuts them safely |
| Card with fingerprint | No library keeps one message per order and chat |
| Storage for conversations | grammY asks for an adapter; its ready ones bring a second database connection. Ours is three small functions on `telegram_session` |
