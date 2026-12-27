# Inventory of the Current Shop

**Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

What exists today and must exist in the new shop. The first four lists were read from the code by a script, the rest from the two code reviews. The live values were read from the live shop on 26 December 2026, without changing anything. Numbers of customers, orders and requests, names and the coupon code are kept outside this public repository. The owner approved the list on 26 December 2026 (FR-087).

## Live values

A function that is not used today is still built (C1). This list says with which value the new shop starts.

| Subject                                        | Live value                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paying                                         | iDEAL (Wero) and card through Mollie, and cash at pickup. Bancontact is ticked in our own settings but not active at Mollie's plugin; Apple Pay and PayPal are off                                                                                                                                                     |
| Mollie                                         | Payments only, no older `ord_` orders. No order was waiting for payment when it was read                                                                                                                                                                                                                               |
| Pickup                                         | Every day 12:00 to 21:00, times of 15 minutes, 5 orders per time, 30 minutes to prepare, 7 days ahead, unpaid orders hold their time for 15 minutes, no exception days                                                                                                                                                 |
| Shop and parcels                               | 09:00 to 19:00, Sunday from 10:00                                                                                                                                                                                                                                                                                      |
| Order limits                                   | 100 items, 20 of one dish, 50 kg. No dish has a weight, so the last one never counts today                                                                                                                                                                                                                             |
| VAT                                            | Prices include VAT. All dishes are at 9%; the 21% rate exists and no dish uses it. Rounded per line                                                                                                                                                                                                                    |
| Coupons                                        | One live coupon: 10%, from €15, once per person, not together with another coupon. It is the welcome offer. Coupons count one after the other ("sequential" is on)                                                                                                                                                     |
| Points                                         | 1 point per euro, rounded down, €0.05 per point, from 50 points, no maximum, never expire, taken back after a cancel                                                                                                                                                                                                   |
| Packages                                       | 12, all with a percentage off                                                                                                                                                                                                                                                                                          |
| Dishes                                         | 115, all simple. No stock numbers, offers, preorders or own texts in use                                                                                                                                                                                                                                               |
| Choice groups                                  | 18, on 89 dishes: 15 with one answer, 3 with several; minimum 0 or 1; maximum 1, 2, 3, 32 or none. None has a condition. One dish has an own price for a choice                                                                                                                                                        |
| Deposit                                        | Off                                                                                                                                                                                                                                                                                                                    |
| Reviews                                        | Everyone, approved by hand; request 12 hours after pickup, at most once in 30 days                                                                                                                                                                                                                                     |
| Pages                                          | 15: Home, Eten bestellen, Menu, Menu TV, Winkel, Catering, Over ons, Contact, Kennisbank, Welkom, Winkelmandje, Afrekenen, Account, Privacybeleid, Cookiebeleid. Plus 12 packages, 8 articles, 4 questions, 6 quotes, 3 logos, 6 menu designs, 19 dish categories, 14 allergens, 98 ingredients, 2 diets, 22 redirects |
| Photos                                         | 367 files; the upload folder is 609 MB                                                                                                                                                                                                                                                                                 |
| Passwords                                      | All of the current WordPress kind (`$wp`)                                                                                                                                                                                                                                                                              |
| Staff                                          | One role in WordPress. In Telegram three people, each in an own chat, with new, preparing, ready, cancelled and picked up as events, and all three forms                                                                                                                                                               |
| Printing                                       | No station is paired; receipts wait in the queue                                                                                                                                                                                                                                                                       |
| Newsletter, search, Google menu, error reports | On                                                                                                                                                                                                                                                                                                                     |

**Mails that are on:** to the shop: new, cancelled and failed order, payment method switched on; and, read on 26 December 2026, low stock (from 2 left), sold out, sold below stock, new review and review to approve. To customers: pickup confirmation, reminder, ready, cancelled, failed order, on hold, refunded, note, new account, new password, confirm email address, review request. **Off:** the shop system's own "received", "completed", "cancelled", "order details" and till receipts, order withdrawal, shipping, stock alerts.

**On without a switch,** because WordPress or a plugin always sends them: the mails about a request to see or erase data, "password changed", "new user", updates and a technical problem, a report that is ready, the app, and photos made smaller. WordPress updates itself, and so does one plugin. **Could not be read:** the weekly overview of mail; it ends with WordPress either way.

**Not working today, and must work in the new shop:**

- **SMS:** switched on, but there is no key for Bird, so no customer gets an SMS. It stays off until there is a key (C45).
- **Address by postcode:** no key for Postcode.eu. It stays off until there is a key (C45).
- **VAT number of the shop:** empty, while every receipt needs it (FR-054).

**Settings that nothing uses any more**, left over from older versions, so nothing is lost without them: halal certificate fields with test values, a fixed star rating for Google, header buttons, "news", "agenda" and "people" pages, a second set of opening times and coordinates. A check in the code on 26 December 2026 found none of these fields in use. The opening hours and coordinates that the shop does use are the ones in the settings below.

## Staff actions

"Staff" means staff and owner. The first rows come from Telegram and count for the dashboard too. The rows from "Refund one dish" on, and the ones that say so, are for the dashboard only; Telegram keeps what it can do today. They come from the requirements or today's rights in WordPress. The three about several orders and a wrong step, and the one about a guest's order, were added on 26 December 2026: today's order screens in WordPress can do them.

| Action                                                                         | Role                         | Asks to confirm                                   | Touches personal data |
| ------------------------------------------------------------------------------ | ---------------------------- | ------------------------------------------------- | --------------------- |
| Switch a dish or choice on or off                                              | Staff                        | No                                                | No                    |
| Empty the caches                                                               | Owner                        | Yes                                               | No                    |
| Refresh the Telegram command list                                              | Owner                        | No                                                | No                    |
| Refresh the Telegram connection                                                | Owner                        | No                                                | No                    |
| Make a coupon                                                                  | Owner                        | Yes                                               | No                    |
| Switch off a coupon                                                            | Owner                        | Yes                                               | No                    |
| Change a form request                                                          | Owner                        | Yes                                               | Yes                   |
| Correct points                                                                 | Owner                        | Yes                                               | Yes                   |
| Cancel an order, with refund                                                   | Staff                        | Yes                                               | Yes                   |
| Delay an order by 15 minutes                                                   | Staff                        | No                                                | No                    |
| Add an order note                                                              | Staff                        | No                                                | Yes                   |
| Change the order status                                                        | Staff                        | No                                                | No                    |
| Mark several orders picked up                                                  | Staff                        | Yes                                               | No                    |
| Change the status of several orders at once: preparing, ready or not picked up | Staff, in the dashboard only | Yes                                               | No                    |
| Cancel several orders at once, with refund                                     | Staff, in the dashboard only | Yes, with the number and the total that goes back | Yes                   |
| Put a wrong step right                                                         | Owner, in the dashboard only | Yes, with a reason                                | Yes                   |
| Close a pickup day                                                             | Owner                        | Yes                                               | Yes                   |
| Reopen a pickup day                                                            | Owner                        | Yes                                               | No                    |
| Move an order to another time                                                  | Owner                        | Yes                                               | No                    |
| Print a receipt again                                                          | Staff                        | No                                                | No                    |
| Download a receipt                                                             | Staff                        | No                                                | Yes                   |
| Download sales figures                                                         | Staff                        | No                                                | No                    |
| See sales over a chosen period                                                 | Owner                        | No                                                | No                    |
| Refund one dish or an amount                                                   | Owner, in the dashboard only | Yes                                               | Yes                   |
| Enter or change an order by hand                                               | Owner, in the dashboard only | Yes                                               | Yes                   |
| Download the tax report                                                        | Owner, in the dashboard only | No                                                | No                    |
| Find or download the data of a customer or guest                               | Staff                        | No                                                | Yes                   |
| Erase the data of a customer or guest                                          | Staff                        | Yes                                               | Yes                   |
| Stop or restart online ordering                                                | Owner                        | Yes                                               | No                    |
| Send an order mail again, or a note to the customer                            | Staff                        | No                                                | Yes                   |
| Approve or answer a review                                                     | Owner                        | No                                                | Yes                   |
| Correct an account or send a password link                                     | Owner                        | Yes                                               | Yes                   |
| Put a guest's order on an account                                              | Owner, in the dashboard only | Yes, with the points that come along              | Yes                   |
| Set stock numbers, or change a choice for one dish                             | Owner                        | No                                                | No                    |
| Pair or withdraw a printer station                                             | Owner                        | Yes                                               | No                    |
| Release, retry or cancel a print job                                           | Staff                        | Only when uncertain                               | No                    |
| Add, change or remove staff                                                    | Owner                        | Yes                                               | Yes                   |

## Telegram commands

| Command        | What it does                                                                                     | Role  |
| -------------- | ------------------------------------------------------------------------------------------------ | ----- |
| `/menu`        | Open het hoofdmenu van de Mino-bot.                                                              | Staff |
| `/vandaag`     | Bekijk de bestellingen die vandaag worden afgehaald.                                             | Staff |
| `/open`        | Bekijk bestellingen die nog niet zijn afgehandeld.                                               | Staff |
| `/bestelling`  | Kies een bestelling uit de lijst of open die met het bestelnummer.                               | Staff |
| `/zoek`        | Bekijk recente bestellingen of zoek op nummer, naam, telefoonnummer of product.                  | Staff |
| `/notitie`     | Voeg een interne notitie toe aan een bestelling.                                                 | Staff |
| `/notities`    | Kies een bestelling om de notities te lezen of stuur een bestelnummer mee.                       | Staff |
| `/opgehaald`   | Selecteer de bestellingen die je hebt meegegeven en bevestig je selectie.                        | Staff |
| `/voorraad`    | Bekijk welke producten en opties uitstaan op de website.                                         | Staff |
| `/uit`         | Zoek een product of optie om het uit te zetten op de website.                                    | Staff |
| `/aan`         | Zoek een product of optie om het op de website weer aan te zetten.                               | Staff |
| `/ochtend`     | Bekijk de planning van vandaag en wat uitstaat op de website.                                    | Staff |
| `/avond`       | Bekijk de omzet en afhandeling van de bestellingen van vandaag.                                  | Staff |
| `/cijfers`     | Bekijk omzet en bestelcijfers over de beschikbare periodes.                                      | Staff |
| `/analyse`     | Bekijk bestellingen, websitebezoek, Google zoeken en het bedrijfsprofiel per dag, week of maand. | Owner |
| `/afhalen`     | Bekijk afhaaltijden, vrije plaatsen en geplande sluitingen.                                      | Staff |
| `/beheer`      | Open het beheermenu voor de eigenaar.                                                            | Owner |
| `/sluiten`     | Sluit afhalen op een gekozen datum. Je kunt een reden invullen.                                  | Owner |
| `/cache`       | Leeg de caches van de website na bevestiging.                                                    | Owner |
| `/webhook`     | Vernieuw de botverbinding en de lijst met opdrachten.                                            | Owner |
| `/klant`       | Blader door klantaccounts of zoek een klant en bekijk het saldo van Mino Punten.                 | Staff |
| `/punten`      | Voeg Mino Punten toe aan een klant of trek punten af.                                            | Owner |
| `/coupon`      | Bekijk recente kortingscodes of maak een nieuwe code aan.                                        | Owner |
| `/verzet`      | Verplaats het afhaalmoment van een bestelling naar een andere dag of tijd.                       | Owner |
| `/printer`     | Bekijk de wachtrij of stuur een bon opnieuw naar de printer.                                     | Staff |
| `/formulieren` | Lees inzendingen en wissel tussen inbox, spam en prullenbak.                                     | Staff |
| `/preorders`   | Bekijk per voorbestelproduct de afhaaldatum, besteldeadline en voorraad.                         | Staff |
| `/statiegeld`  | Bekijk statiegeld per product of filter op productcategorie.                                     | Staff |
| `/reviews`     | Bekijk beoordelingsverzoeken en beoordelingen die op controle wachten.                           | Staff |
| `/puntenstats` | Bekijk hoeveel punten klanten sparen, inwisselen en nog hebben.                                  | Owner |
| `/wie`         | Bekijk wie toegang heeft tot de bot en welke rol iedereen heeft.                                 | Owner |
| `/log`         | Bekijk recente beheeracties en filter eventueel op hun uitkomst.                                 | Owner |
| `/hulp`        | Bekijk welke opdrachten je kunt gebruiken en wat ze doen.                                        | Staff |

## Settings the owner can change

- **Packages page:** Titel, Tekst, Omschrijving voor Google, Foto van pakket
- **Footer:** Footer, Logos, Nieuwsbrief, Nieuwsbrief titel, Nieuwsbrief beschrijving, Nieuwsbriefformulier tonen, Settings, Show Logo, Show Logos, Show Socials
- **Shop, company, opening hours, services and pages:** Branding, 404 Error Title, 404 Error Description, Company Info, Contact, Phone, Email, KvK, VAT, Address, Postcode, City, Locality, Latitude, Longitude, Socials, Social URL, Opening Times, Name, Afhaaltijden webshop, Days, Day, Opening Time, Closing Time, Closed, Restaurant, Andere namen, Naam, Keukens, Keuken, Prijsklasse, Geaccepteerde betaalmethoden, Bediend gebied, Accepteert reserveringen, Thuisbezorgd-link, API, Google Maps API Key, Google Maps Place ID, Google Maps Place Name, Postcode.eu API Key, Postcode.eu API Secret, Bird API Key, Bird afzender, SMS naar klanten, Shop, Shopping, Enable Shopping, Toon "Geen servicekosten bij afhalen", Statiegeld tonen, Pages, Product Overview Page, Menupagina, Winkelpagina, Pagina Over ons, Contactpagina, Cateringpagina, Kennisbank pagina, Cookiebeleid
- **Google:** Verbinding, OAuth Client ID, OAuth Client Secret, Bedrijfsprofiel, Menukaart synchroniseren inschakelen, Google-account-ID, Google-locatie-ID, Rapportcijfers, GA4-property-ID, Search Console-property, Klantlogin
- **Points:** Algemeen, Programma inschakelen, Punten verdienen, Verdien-rate (punten per €), Afronding, Punten inwisselen, Waarde per punt (€), Minimum punten om in te wisselen, Maximale korting per bestelling, Maximum (percentage of vast bedrag), Vervaldatum, Vervalmodus, Aantal dagen, Punten terugdraaien bij annulering of terugbetaling
- **Newsletter:** Nieuwsbrief inschakelen, E-mailprovider, Webhook secret, Webhook-URL voor je e-mailprovider
- **Telegram and staff:** Notificaties, Kanalen, Type, Inschakelen, Bot token, Ontvangers, Label, Chat ID, Ingeschakeld, Gebeurtenissen, Webhook secret, Webhook basis-URL (lokaal testen), Webhook, Formulierinzendingen in de chat, Beheerders, Naam, Rol, Chataccounts, Platform, Gebruikers-ID
- **Pickup and order limits:** Afhaal-instellingen, Slot-duur (minuten), Max bestellingen per slot, Minimum voorbereidingstijd (minuten), Onbetaalde bestelling houdt slot vast (minuten), Hoeveel dagen vooruit tonen, Uitzonderingsdagen (feestdagen, vakanties), Datum, Gesloten, Open (indien afwijkend), Sluit (indien afwijkend), Bestellimieten, Max artikelen per bestelling, Max gewicht per bestelling (kg), Max per product, Afrekenen, Opgeslagen adressen tonen bij afrekenen
- **Review requests:** Google review-link, Wachttijd na afhalen (uren), Maximaal één verzoek per klant per (dagen)
- **Search:** Algolia, Algolia inschakelen, Application ID, Search API Key, Write API Key
- **Error reports:** General, Sentry inschakelen, Omgeving, Stuur PII mee, PHP, PHP DSN, Traces sample rate, Browser, Browser DSN, Browser traces sample rate, Session replay rate, Error replay rate
- **Welcome offer:** Welkomstaanbieding actief, Kortingscode, Welkomstpagina

**Added on 26 December 2026.** These settings exist in today's code and were missing above:

- **Also in use, missing above:** Site logo, Icoon van een social link, Foto van de zaak, Brevo API-sleutel, Brevo lijst-ID, Client ID voor Inloggen met Google, Client secret voor Inloggen met Google

The first three stand under "Shop, company", the Brevo two under "Newsletter", the last two in a plugin.

Fields that were filled in by hand inside the plugin Google for WooCommerce, and local stock sent by hand for single dishes, were read from the live shop on 26 December 2026: no dish has one and there are no mapping rules, so nothing is lost.

## Background work

| Job                                                                                                                                          | When                |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Alert 60 minutes before pickup, and when an order is overdue                                                                                 | Every 2 minutes     |
| Pickup reminder to the customer, 4 hours before, for orders placed at least 6 hours ahead                                                    | Every 5 minutes     |
| Newsletter signups that still have to be sent on                                                                                             | Every 5 minutes     |
| Check of the stock of choices                                                                                                                | Every 5 minutes     |
| Smaller copies of new photos                                                                                                                 | Every 5 minutes     |
| Google menu                                                                                                                                  | Every hour          |
| Points expiry                                                                                                                                | 03:00               |
| Best-seller order in search, over 90 days                                                                                                    | 04:00               |
| Search refresh                                                                                                                               | 05:00               |
| Morning report                                                                                                                               | 09:00               |
| Review requests                                                                                                                              | 11:00               |
| Evening report                                                                                                                               | 21:00               |
| Google figures to the owners, after the morning report: yesterday every day, the past week on Thursday, the past month on the 4th            | 09:00               |
| Brevo contact updated after a pickup, with consent                                                                                           | After each pickup   |
| Dishes to Merchant Center                                                                                                                    | When a dish changes |
| Unpaid orders get "payment expired" when the hold ends, with the mail "Geannuleerd, niet betaald", and are cancelled after their pickup time | Every few minutes   |
| Start and end of offer prices                                                                                                                | On their date       |
| Clean-up of old measurements, and of the search log after 90 days                                                                            | 04:00               |

A daily job that was missed may still run within one hour, except on the day of the switch (switch-plan.md).

## Alerts to staff

- New order, and order cancelled or failed
- Order due in 60 minutes, or overdue
- Automatic refund failed
- Chargeback, or a refund made outside the shop
- SMS failed: call the customer
- Payment arrived late for a pickup time that is full or impossible
- Online payment on a cash, paid or cancelled order, or with another amount
- Dish sold out or low in stock
- Points booking failed, skipped or short, or a negative balance
- Welcome offer used a second time (as a note on the order)
- New form request, and new review to approve
- Telegram bot removed or blocked, or made administrator; Telegram group with a new number
- New customer account
- Newsletter opt-out that did not reach Brevo
- Email address that must be put back by hand
- Dish sold below its stock
- Dish without a VAT rate, preorder dish without a stock limit, keys that cannot be read

## Messages to customers

- By email, with an address: order confirmation, reminder, ready, cancelled, full or partial refund, payment failed with a link to order again, payment link, order details sent again, a note from staff, review request
- By SMS: order ready, order delayed; for a guest without email also the confirmation with a link, and a cancellation
- Account: new account, sign-in link, forgotten password, new email address to confirm, "this was not me" link to the old address, "your password was changed", "your email address was changed"
- Privacy: confirming a request to see or erase data, and its result
- Looked at on the live shop: receipt or invoice mail (off), order on hold (on), order withdrawal to customer and staff (off), notices in the WooCommerce phone app (one phone is signed in; the app ends with WordPress), weekly mail overview (could not be read; it ends)
- Other: receipt of the contact form, confirmation of a newsletter signup, stock alert and its confirmation

## Every email

Read from the test list in the code, which can send each one (79, and three per form). The names are the Dutch ones used there. Which are on today stands under "Live values", read from the live shop; every one gets built, also the ones that are off (C1).

- **To customers (34):** Afhaalbevestiging; Afhaalbevestiging, contant betalen; Afhaalbevestiging met korting; Afhaalherinnering; Klaar om op te halen; Geannuleerd; Geannuleerd, niet betaald; Beoordeling vragen; Bestelling ontvangen; Bestelling afgerond; Geannuleerd, standaard; In de wacht; Betaling mislukt; Betaallink; Bestelgegevens, betaald; Terugbetaald; Gedeeltelijk terugbetaald; Notitie bij bestelling; Kassabon; Kassabon, terugbetaald; Wachtwoord gewijzigd; E-mailadres gewijzigd; Nieuw account, wachtwoord instellen; Nieuw account, eigen wachtwoord; Nieuw wachtwoord; E-mailadres bevestigen; Inloglink; Nieuw e-mailadres bevestigen; E-mailadres wijzigen: melding aan het oude adres; Nieuwsbrief: aanmelding bevestigen (live verstuurt Brevo deze); Inloglink na afrekenen (no screen of today starts it; the new shop does not have it, C86); WordPress: inloggegevens; WordPress: nieuw wachtwoord; WordPress: nieuw e-mailadres bevestigen
- **To the shop's mailbox (16):** nieuwe bestelling; bestelling geannuleerd; bestelling mislukt; nieuw beheeradres bevestigen; beheeradres gewijzigd; nieuw account; terugbetaling mislukt; nieuwsbrief-afmelding verwerken; lage voorraad; uitverkocht; nabestelling; betaalmethode ingeschakeld; Mino Punten-boeking mislukt; Mino Punten-saldo onvoldoende; negatief Mino Punten-saldo; Mino Punten-boeking overgeslagen
- **Per form (catering, contact, newsletter):** confirmation to the sender, a message to the shop, and a message to the shop when the request is doubtful
- **From WordPress, WooCommerce or plugins (29):** Beheer: WordPress-update mislukt; Beheer: genoemd in een notitie; Beheer: WooCommerce-rapport klaar; Beheer: WooCommerce-app aangemeld; Beheer: afbeeldingen verkleind; Beheer: weekoverzicht van de e-mail; WordPress: gegevens opvragen bevestigen; WordPress: gegevens wissen bevestigen; WordPress: gegevens klaar; WordPress: gegevens gewist; Beheer: gegevensverzoek bevestigd; Beheer: WordPress nieuw account; Beheer: wachtwoord gewijzigd; Beheer: nieuwe beoordeling; Beheer: beoordeling goedkeuren; Beheer: plugins bijgewerkt; Beheer: plugin-update mislukt; Beheer: WordPress bijgewerkt; Beheer: technisch probleem; Kassabon, gedeeltelijk terugbetaald; Annulering aangevraagd; Beheer: annulering aangevraagd; Verzending aangemaakt; Verzending gewijzigd; Verzending verwijderd; Voorraadmelding bevestigen; Voorraadmelding bevestigd; Weer op voorraad; Beoordeling vragen, van WooCommerce

All of them have the shop's own look: logo, colours, own letter type, dish photos, order table, contact details and Chamber of Commerce number. In the new shop each also has a plain text version.

The newsletter itself is written and sent in Brevo, with the shop's template there. That does not change.

**Added on 26 December 2026.** Today's code sends these three as well. The test list above does not name them:

- **Also sent today, missing in the test list (3):** Maak je account aan; Inloggen op je account; E-mailadres handmatig terugzetten

"Maak je account aan" goes to a new address that asks for a sign-in link, "Inloggen op je account" to a staff member who asks for one, "E-mailadres handmatig terugzetten" to the shop's mailbox when an address could not be put back by itself, and "Inlogadres van een medewerker gewijzigd" to the same mailbox.

"Inloglink na afrekenen" can only start for an order with the mark "make an account" (`src/ThirdParty/Checkout/GuestCheckout.php`). No screen in today's code sets that mark, so no new order sends it. The new shop has neither the mail nor the mark (C86).

## Reports

- Staff: sales, orders, best-selling dishes, busiest hours, figures per day, order source, payment method, outcome, comparison with earlier periods, cash received and still due
- Owner: day, week and month with orders, visitors, Google search and Google business profile together
- On request: points, deposits, preorders, reviews
- Zoekwoorden, what visitors search for: the words searched most and the words without a result (today the page "User searches" of the search plugin)
- Standard shop reports: orders, dishes, categories, coupons, customers, stock and tax
- Downloads: PDF, image and table file

## Printing

Hold and release, automatic release, pair and revoke a station, default printer and paper size, station online or not, preview, test receipt, sound, retry, cancel, reprint, and a check before an uncertain job is tried again.

The connector is a program of its own, for Windows and macOS, over IPP and ESC/POS (`assets/print-connector`, `assets/printing`). Its code moves unchanged into the new shop's folder. The computers in the shop keep their pairing, and their start command keeps working or is changed before the switch.

## Form requests

Read and unread with a count; inbox, doubtful, spam and trash; restore and delete for good; assign, unassign, close and reopen; search, filter by form and period; bulk changes; a repeated request is kept once.

## Data that moves

- Customers, addresses, sign-in methods, saved dishes, allergens to avoid, message choices
- Marketing opt-outs with the key that makes them usable, newsletter consent, signups waiting for confirmation, stock alerts
- Orders with their numbers, notes, history, refunds and payment references; "already sent" marks of messages, prints and statistics
- Points with every entry, expiry and balances that do not count yet
- Coupons with use per person; reviews, also those waiting for approval
- Dishes, choices, stock, packages, categories, allergens, ingredients, diets, preorders, deposits
- Pages, articles, questions, menus, photos with folders, menu designs, legal texts
- Closed days, days with other hours, all settings
- Form requests; the staff action log; staff and their Telegram accounts; printer stations and print history
- The addresses of printed QR codes. Redirects and former addresses do not move (C88)
- Name and phone of another collector on old orders, and form fields that new forms no longer ask
- Quotes, partner logos, preferred pickup times, personal refusal of measuring
- Search titles and descriptions per page and category, and the origin of orders
- Every price with the dates it was valid, as far as the backups of the last 30 days show it

## Menu designs

Two for the shop TV, a tri-fold, a table menu, a grill menu and a menu card for print, each with its own settings and downloads as image, PDF or bundle.

## Page blocks

Every block with the fields the owner fills in (26). Every block also has an Anchor: the name of its place on the page, for links with `#`. A button or link always has a kind: a filled button or a link with an arrow.

- **Accordion:** Titel, Tekst, Vragen, Vraag, Vragen uit het menu FAQ gebruiken, Zelf vragen kiezen, Groepen vragen, Gekozen vragen, Antwoord, Foto, Link
- **Account dashboard:** Heading, Intro tekst
- **Bundle:** Titel, Selecteer pakketten
- **Cart:** Heading, Intro tekst, Toon cross-sells
- **Checkout:** Heading, Intro tekst
- **Company details:** Titel, Tekst, Link
- **Consent switches:** no own fields
- **Cookie list:** no own fields
- **Counter:** Cijfers, Voor het cijfer, Cijfer, Na het cijfer, Tekst
- **Form:** Titel, Tekst, Formulier, Hoeveel eten, Gerechten met advies, Naam, Advies, Foto van gerecht, Artikel uit de kennisbank
- **Google map:** Titel, Tekst, Titel en tekst tonen, Contactgegevens tonen, Openingstijden tonen, Kaart tonen, Adres tonen, Telefoon tonen, E-mail tonen
- **Hero header compact:** Titel, Foto
- **Image grid:** Titel, Tekst, Foto's met een link, Foto, Link
- **Knowledge base:** Titel
- **Latest articles:** Titel, Tekst, Aantal artikelen, Link
- **Menu board:** no own fields
- **Menu book:** Welke categorieën, Categorieën, Categorie, Kolom met keuzes, Extra keuzes, Gerechten, Hoog vak op het scherm, Ingrediënten tonen, Allergenen tonen
- **Ordering facts:** Titel
- **Photo gallery:** Titel, Tekst, Foto’s
- **Product overview:** Titel, Tekst, Titel en tekst tonen, Volgorde van de categorieën
- **Product selection:** Titel, Tekst, Gerechten, Link
- **Shop hero:** Regel boven de titel, Titel, Tekst, Gerechten in de opening, Knoppen, Knop, Foto
- **Slider quote:** Titel, Beoordelingen, Link
- **Split content:** Titel, Tekst, Knop, Foto, Korte weetjes, Woord, Tekening, Uitleg voor schermlezers, Gerechten op de foto's
- **Split icon:** Titel, Onderdelen, and per part Tekening, Titel, Tekst, Foto, Link
- **Welcome offer:** Titel, Tekst, Voordelen van direct bestellen, Voordeel

## Fields per kind of content

- **Dish:** Gebruiksaanwijzing, Related Products Title, Related Products Text, Related Products Button, Statiegeld, Voorbestelling, Afhaaldatum voorbestelling, Bestellen kan tot; also name, texts, price, offer price with start and end (the "was" price is calculated, FR-022), product number, weight, stock with an own low limit, at most one per order, and ordering beyond the stock, photos, categories, tags such as "Pittig", allergens, ingredients, diets, order in the list, hidden from the list, linked extras, price per piece or per kilo
- **Choices of a dish:** Product-opties, Toegewezen optie-groepen, Optie-groep, Overrides per optie, Optie slug, Beschikbaarheid, Toeslag override (€, leeg = erven), Voorraad (leeg = onbeperkt), Label override
- **Choice group:** Titel, name for staff, Hulptekst, Selectietype, Verplicht, Min. selecties, Max. selecties (0 = ongelimiteerd), Alleen tonen als groep, bij optie(s), Opties, Label, Toeslag (€), Korte beschrijving, Standaard geselecteerd, Beschikbaar, Allergenen, Gekoppeld ingrediënt
- **Coupon:** code, percentage or amount, minimum and maximum amount, end date, stands alone, not with offers, only or not for these dishes and categories, only for these email addresses, at most this number of items, times per person and in total (today's fields of WooCommerce; free shipping has no meaning for pickup)
- **Package:** Subtitel, Omschrijving, Vierkante foto, Producten in dit pakket, Product, Aantal, Prijsmodus, Waarde (percentage of bedrag)
- **Category:** Soort gerecht, Hier niet tonen, Korte naam op de homepage, Plek op de homepage; also name, text, photo, order
- **Menu item:** Tekst overzichtslink, Link onderaan submenu, Pakketten in submenu, Menusecties in submenu; also a picture. There are three menus: main, footer and legal
- **Quote:** name, role, text, photo. **Partner logo:** picture, link. **Question:** question, answer, group. **Article:** title, text, photo, topic
- **Address of a customer:** Adressenboek, ID, Label, Voornaam, Achternaam, Bedrijf, Postcode, Straat, Huisnummer, Plaats, Telefoon, Standaardadres
- **All content:** drafts, planned publishing, earlier versions, a page behind a password, logos and drawings as SVG, cleaned on upload

## Other things customers have

- Preferred pickup time in the account, chosen beforehand at the checkout
- WhatsApp as a way to contact, in the footer and on Contact
- News feed (RSS) of the articles
- Pages per diet, next to the ones per allergen and ingredient
- In articles: dish names become links by themselves, up to 4 matching dishes below, a catering invitation on the chosen article
- Search that keeps working when Algolia is down
- The hint "order before ... for today" near closing time
- Light and dark choice on the menu board
- The second domain of the owner that sends visitors to the shop, for now with a temporary redirect

## Cookies and services

| Kind       | Services                                                      | Starts             |
| ---------- | ------------------------------------------------------------- | ------------------ |
| Functional | Shop, sign-in, page cache, Google sign-in, Mollie             | Always             |
| Statistics | Google Analytics, order origin                                | Runs until refused |
| Statistics | Microsoft Clarity, Algolia clicks                             | After a yes        |
| Marketing  | Google Maps (or with its own button), Google customer reviews | After a yes        |

The WPMU DEV page counter stops with WordPress; Google Analytics counts the same visits (C31).

Each service has its own list of cookies with a purpose and period, which the cookie page shows. That list is in `src/Consent/ConsentService.php` and moves along, changed only where a cookie no longer exists.

## Measured events

- In the browser: `add_to_cart`, `add_to_wishlist`, `coupon_applied`, `coupon_rejected`, `filter_menu`, `login`, `remove_from_wishlist`, `review_submit`, `search`, `select_pickup_slot`, `sign_up`, `add_payment_info`, `begin_checkout`, `checkout_rejected`, `delivery_click`, `form_error`, `generate_lead`, `remove_from_cart`, `select_item`, `view_cart`, `view_item`, `view_item_list`, `web_vital`
- From the server: `order_placed`, `purchase`
- From Tag Manager: `contact_click` (phone, email, WhatsApp, directions), `scroll_depth` (25, 50, 75, 100)
- Algolia: dish viewed, result clicked, order completed

## Limits on attempts

The names are the ones in the code. The last column is what happens when the counter itself does not work.

| What                      | Limit             | Without counter |
| ------------------------- | ----------------- | --------------- |
| Ajax nonce                | 120 in 10 minutes | Let through     |
| Ajax bundle               | 60 in 10 minutes  | Let through     |
| Ajax coupon               | 30 in 10 minutes  | Let through     |
| Ajax cart                 | 300 in 10 minutes | Let through     |
| Checkout submit           | 5 in 30 minutes   | Let through     |
| Product review            | 5 in 1 hour       | Let through     |
| Site form                 | 5 in 15 minutes   | Let through     |
| Form start                | 120 in 10 minutes | Let through     |
| Form mail total           | 30 in 1 day       | Refuse          |
| Doubtful form mail        | 10 in 1 day       | Refuse          |
| Doubtful newsletter entry | 20 in 1 day       | Let through     |
| Form receipt              | 1 in 1 day        | Refuse          |
| Login ip                  | 20 in 15 minutes  | Refuse          |
| Login user                | 5 in 15 minutes   | Refuse          |
| Lost password ip          | 5 in 1 hour       | Refuse          |
| Lost password identifier  | 5 in 1 hour       | Refuse          |
| Register ip               | 10 in 1 hour      | Refuse          |
| Google sign in ip         | 20 in 15 minutes  | Refuse          |
| Reorder                   | 30 in 1 hour      | Let through     |
| Reorder click             | 1 in 10 seconds   | Let through     |
| Magic link ip             | 10 in 1 hour      | Refuse          |
| Magic link email          | 5 in 1 hour       | Refuse          |
| Email change              | 5 in 1 day        | Refuse          |
| Magic link ip day         | 10 in 1 day       | Refuse          |
| Account mail total        | 30 in 1 day       | Refuse          |
| Staff password mail       | 5 in 1 day        | Refuse          |
| Chat webhook volume       | 120 in 1 minute   | Let through     |
| Chat webhook auth fail    | 10 in 5 minutes   | Refuse          |
| Product options           | 300 in 1 hour     | Let through     |
| Postcode                  | 30 in 1 hour      | Let through     |
| Newsletter webhook        | 60 in 1 minute    | Let through     |
| Newsletter invite         | 3 in 1 day        | Refuse          |
| Newsletter invite total   | 100 in 1 day      | Refuse          |
| Pickup slots              | 120 in 1 hour     | Let through     |
| Admin interaction         | 10 in 1 minute    | Refuse          |
| Admin personal data       | 20 in 1 minute    | Refuse          |
| Measuring refusal         | 30 in 1 hour      | Let through     |
| Own search                | 300 in 1 hour     | Let through     |

**New in the new shop.** Today nothing limits these. The first two are added because one starts a browser on the server and the other can be guessed. The last two take the work of a busy evening out of "Admin interaction" and "Admin personal data", which today count only in Telegram: they only stop a program that runs wild:

| New limit                      | Limit             | Without counter |
| ------------------------------ | ----------------- | --------------- |
| Menu files                     | 120 in 10 minutes | Refuse          |
| Page password                  | 10 in 15 minutes  | Refuse          |
| Counter work                   | 300 in 1 minute   | Let through     |
| Counter view                   | 300 in 1 minute   | Let through     |
| Login user total               | 100 in 15 minutes | Refuse          |
| Magic link email total         | 15 in 31 days     | Refuse          |
| Lost password identifier total | 15 in 31 days     | Refuse          |
| New address mail ip            | 5 in 1 day        | Refuse          |
| New address mail total         | 10 in 1 day       | Refuse          |
| Password change                | 5 in 31 days      | Refuse          |

**Limits that count otherwise than today**, each with its reason:

| Limit                                                  | Number        | Why                                                                                                                                                                                                                                                           |
| ------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account mail total                                     | 20 in 1 day   | Mails about an account that exists, and the one that tells a staff member where to sign in. A brake: together with the month below, nobody uses up the links of customers in one day                                                                          |
| Form mail total                                        | 10 in 1 day   | Mails to the shop about a form and the receipt to the sender. The request itself is always kept and shown                                                                                                                                                     |
| Doubtful form mail                                     | 3 in 1 day    | As above, for a request that looks like spam                                                                                                                                                                                                                  |
| New address mail total                                 | 10 in 1 day   | Links to make an account. Apart from the 20, so invented addresses never use the room of customers                                                                                                                                                            |
| New address mail ip                                    | 5 in 1 day    | One stranger cannot use up the 10 alone. Not lower, because phones of one provider share an address                                                                                                                                                           |
| Login user, Magic link email, Lost password identifier | 5             | One account or address **for one visitor**, so a stranger never uses up the tries or links of the customer. The links and passwords count a day, today an hour                                                                                                |
| Email change                                           | 5 in 31 days  | Each one sends a mail to two addresses, so one account must not use up the month. Only changes that were accepted count, so a mistake in the password costs nothing here                                                                                      |
| Product review                                         | 5 in 1 day    | Each one sends a mail to the shop. Today 5 in an hour                                                                                                                                                                                                         |
| Login user total                                       | 100           | One account for all visitors together: against guessing from many places                                                                                                                                                                                      |
| Magic link email total, Lost password identifier total | 15 in 31 days | One address for all visitors together: nobody's mailbox is flooded, and one known address never uses up the mails of all customers. A stranger can close the links of one address with it, in three days or more; its owner still has the password and Google |
| Staff password mail                                    | 5 in 1 day    | As today. The mails that really go to one person. A stranger who knows the address of a staff member can use them up for a day: signing in with the password goes on                                                                                          |
| Password change                                        | 5 in 31 days  | Every change sends a mail. Only changes that worked count, so a mistake in the current password costs nothing here                                                                                                                                            |

"Login user" and "Lost password identifier" count staff apart from customers. An order mail counts in none of these. When "Account mail total" or "New address mail total" is reached, the shop gets the alert `mail_limit_reached`, once a day for each, and Sentry gets the name of the limit. When a limit of the day and the budget of the month are both reached, the page speaks of the month, because that lasts longest. So "Magic link ip day" is counted in the work of the route, after the month was asked. Above these limits of a day stands the budget of a month, which counts the mails themselves: [how many mails](../../docs/mail-records.md#how-many-mails).

A page that refreshes itself is not counted by "Admin personal data", so two open pages of the dashboard never block each other.

## Tools for maintenance

- Commands for: action log, roles, search settings, ranking, rebuild and sync, availability, caches, Telegram commands and webhook, content upgrade, coupons, customer lookup, deposits, both reports, forms, Google menu, legal texts, points correction, expiry and figures, all mails as a test, newsletter signups and template, stock of choices, orders, photos, closing and moving pickup, preorders, print, reminders, review requests, screens as text, jobs. Commands that send can also run without sending
- Dropped on the owner's word of 27 December 2026 (C62): measuring slow pages, with its page (today "Snelheidsmeting" in wp-admin) and its commands
