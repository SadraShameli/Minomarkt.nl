# Coverage: Every Line and Its Part

**Parts**: [roadmap.md](roadmap.md) | **Lines**: [spec.md](spec.md), [inventory.md](inventory.md)

Every requirement, success criterion and inventory line, with the one part that must finish it. The part's own tasks name the line. The launch waits until every line here is built and checked (FR-087, SC-014).

## Requirements

| Requirement | Starts with | Part |
| --- | --- | --- |
| FR-001 | The shop MUST show every dish with price, photo, description, ingredients, allergens, … | P11 |
| FR-002 | A customer MUST be able to save allergens to avoid. The shop … | P11 |
| FR-003 | The allergens of a dish, of each choice and of every dish … | P11 |
| FR-004 | Dish choices MUST support one or several answers, a minimum and maximum, … | P11 |
| FR-005 | Search MUST find dishes, packages and pages with parts of words, synonyms … | P15 |
| FR-006 | Related dishes, reviews and saved dishes MUST work as today. Everyone can … | P11 |
| FR-007 | The shop MUST show whether pickup and the store are open now, … | P13 |
| FR-008 | The server MUST calculate all prices, discounts, deposits, 9% and 21% VAT … | P02 |
| FR-009 | The deposit MUST be its own amount on every order, receipt, refund … | P02 |
| FR-010 | The cart MUST be kept between visits as long as today, and … | P12 |
| FR-011 | The shop MUST enforce the current limits on number of items, items … | P12 |
| FR-012 | Packages, coupons, the welcome offer and points MUST follow the rules below. … | P02 |
| FR-013 | A package has fixed dishes and amounts. Its discount MUST be calculated … | P02 |
| FR-014 | Coupons MUST support every condition a current coupon uses. A limit per … | P12 |
| FR-015 | Points MUST be earned on the amount paid without deposit and added … | P21 |
| FR-016 | A cart with a preorder dish MUST offer only that dish's pickup … | P02 |
| FR-017 | Customers MUST be able to order without an account and without an … | P13 |
| FR-018 | Every order MUST have a private page that keeps working and has … | P13 |
| FR-019 | Pickup times MUST follow the opening hours, days with other hours, closed … | P13 |
| FR-020 | A pickup time and limited stock MUST be held for an order … | P13 |
| FR-021 | The shop MUST offer the payment methods that are active today, including … | P13 |
| FR-022 | The last button MUST say that ordering means paying. Before ordering, the … | P13 |
| FR-023 | The owner MUST be able to stop and restart online ordering at … | P28 |
| FR-024 | Each order MUST keep the names, choices, prices, VAT and discounts of … | P02 |
| FR-025 | A payment, refund or cancellation MUST change an order at most once, … | P02 |
| FR-026 | A payment that is double, late, for another amount or for a … | P02 |
| FR-027 | A chargeback, or a refund made outside the shop, MUST appear on … | P02 |
| FR-028 | Customers MUST be able to sign in with a password, a link … | P14 |
| FR-029 | Customers MUST be able to see, search and repeat orders, and manage … | P14 |
| FR-030 | Staff MUST be able to find, download and erase the data of … | P21 |
| FR-031 | The points history MUST record every point earned, spent, returned, expired or … | P21 |
| FR-032 | Staff MUST be able to do every action and command in the … | P16 |
| FR-033 | Staff MUST be able to mark a ready order as not picked … | P16 |
| FR-034 | A delay MUST move an order by 15 minutes only when that … | P16 |
| FR-035 | Staff MUST be able to switch a dish or choice off until … | P10 |
| FR-036 | Staff MUST be able to find customers and guests by part of … | P21 |
| FR-037 | Each order MUST have one Telegram card per chat that updates itself. … | P17 |
| FR-038 | Staff MUST get an alert, once per event, for each case in … | P17 |
| FR-039 | Staff work in Medusa's own dashboard, in Dutch, on a separate address. … | P28 |
| FR-040 | Actions that cannot be undone MUST ask for confirmation, and an old … | P03 |
| FR-041 | Staff accounts MUST have the roles owner and staff, separate from customer … | P28 |
| FR-042 | The action log MUST also hold refused, cancelled and expired actions and … | P28 |
| FR-043 | The existing print connector MUST keep working, with receipts on 80 mm … | P18 |
| FR-044 | The morning report MUST arrive at 09:00 and the evening report at … | P19 |
| FR-045 | Every report MUST say which date it uses and whether unpaid, cancelled … | P19 |
| FR-046 | Staff MUST be able to find orders by number, name, phone, email, … | P16 |
| FR-047 | Whole orders, single items and free amounts MUST be refundable, by the … | P16 |
| FR-048 | An online payment MUST be refunded through the payment provider, and shown … | P16 |
| FR-049 | The owner MUST be able to enter an order for a customer, … | P02 |
| FR-050 | A placed order, payment or refund MUST never be deleted or silently … | P02 |
| FR-051 | The owner MUST be able to see and download, per day, month, … | P19 |
| FR-052 | The totals of a period MUST equal the sum of its orders … | P19 |
| FR-053 | Changing a VAT rate MUST work from a chosen date and never … | P02 |
| FR-054 | Every order MUST have a receipt with its date and number, the … | P18 |
| FR-055 | The owner MUST be able to edit, preview, publish and restore dishes, … | P06 |
| FR-056 | Form requests MUST support every function in the inventory, and the owner … | P22 |
| FR-057 | Every public page of the current shop MUST exist with the same … | P23 |
| FR-058 | Every known old address MUST work or redirect in one step, including … | P25 |
| FR-059 | Titles, descriptions, structured data, sitemap and social previews MUST be at least … | P25 |
| FR-060 | The Google menu, Merchant Center products and statistics MUST keep the same … | P27 |
| FR-061 | The cookie notice MUST offer the same choices per kind and keep … | P26 |
| FR-062 | Every message in the inventory that is switched on today MUST exist … | P20 |
| FR-063 | A review request MUST go only to a customer who saw the … | P20 |
| FR-064 | A message that fails MUST be tried again and MUST never be … | P20 |
| FR-065 | The daily number of order emails MUST NOT be limited by a … | P04 |
| FR-066 | Emails to the shop's current addresses MUST keep arriving in a normal … | P20 |
| FR-067 | Sign-in, password reset, forms, coupons, checkout and searches for customer data MUST … | P03 |
| FR-068 | A payment, chat or printer message MUST be proven genuine before it … | P02 |
| FR-069 | Telegram MUST accept only personally linked accounts in approved chats. Each printer … | P03 |
| FR-070 | Uploads MUST be limited in type and size, checked on content, and … | P06 |
| FR-071 | Each kind of personal data MUST have a fixed period after which … | P29 |
| FR-072 | On launch day the privacy and cookie texts MUST name every service … | P29 |
| FR-073 | Every change MUST be checked automatically for secrets, customer data, server addresses … | P29 |
| FR-074 | Everything under "Data that moves" in the inventory MUST move, each record … | P30 |
| FR-075 | The move is one-time work with scripts that are thrown away afterwards, … | P30 |
| FR-076 | The move itself MUST NOT send a message, print a receipt or … | P30 |
| FR-077 | Payments, refunds and chargebacks that started in the old shop MUST be … | P30 |
| FR-078 | From the start of the last copy, the old shop MUST accept … | P30 |
| FR-079 | The secure connection of every address, and the arrival of mail from … | P30 |
| FR-080 | A complete, readable copy of the old shop's order and tax data … | P30 |
| FR-081 | For 7 days after the switch there MUST be a rehearsed way … | P30 |
| FR-082 | Work on the new shop MUST NOT start a deploy of the … | P29 |
| FR-083 | The database and photos MUST be saved outside the server. After a … | P29 |
| FR-084 | Staff MUST get an alert within 5 minutes when a test of … | P29 |
| FR-085 | Every release after launch MUST first save the data, stop if that … | P29 |
| FR-086 | Test systems MUST NOT send messages to real customers, take real money … | P29 |
| FR-087 | The inventory MUST be completed from the live shop with the exact … | P30 |
| FR-088 | The current shop MUST stay unchanged during the build, except for emergencies: … | P30 |
| FR-089 | Every part built for this shop MUST have its own new automatic … | P01 |

## Success criteria

The part that prepares the proof. The proof itself is in the final round, the rehearsals or after the switch.

| Criterion | Starts with | Part |
| --- | --- | --- |
| SC-001 | A first-time customer on a phone can go from the menu to … | P13 |
| SC-002 | In the agreed list of at least 100 example carts, every price, … | P02 |
| SC-003 | In two full rehearsals and the real switch, no customer, order, point … | P30 |
| SC-004 | The cart and checkout respond at least twice as fast as the … | P12 |
| SC-005 | The home page and menu are no slower than today and score … | P11 |
| SC-006 | With 50 people ordering at the same moment, no order is lost … | P02 |
| SC-007 | Every public page type is compared with the current shop on phone … | P23 |
| SC-008 | Every address in the current sitemap and redirect list opens the right … | P25 |
| SC-009 | Staff complete one full day of test orders in the dashboard and … | P16 |
| SC-010 | Online ordering closes no earlier than 21:00 and opens before 12:00 the … | P30 |
| SC-011 | In the first four weeks, the share of visitors who place an … | P26 |
| SC-012 | For three past quarters, sales, refunds and VAT per rate in the … | P19 |
| SC-013 | All main flows can be used with a keyboard and a screen … | P05 |
| SC-014 | Before the plan the inventory is complete and approved, and on launch … | P30 |

## Live values

| Line | Part |
| --- | --- |
| Paying | P02 |
| Mollie | P02 |
| Pickup | P13 |
| Shop and parcels | P13 |
| Order limits | P02 |
| VAT | P02 |
| Coupons | P21 |
| Points | P21 |
| Packages | P10 |
| Dishes | P10 |
| Choice groups | P10 |
| Deposit | P02 |
| Reviews | P21 |
| Pages | P23 |
| Photos | P06 |
| Passwords | P14 |
| Staff | P28 |
| Printing | P18 |
| Newsletter, search, Google menu, error reports | P28 |
| SMS | P20 |
| Address by postcode | P14 |
| VAT number of the shop | P18 |

## Staff actions

| Line | Part |
| --- | --- |
| Switch a dish or choice on or off | P10 |
| Empty the caches | P28 |
| Refresh the Telegram command list | P17 |
| Refresh the Telegram connection | P17 |
| Make a coupon | P21 |
| Switch off a coupon | P21 |
| Change a form request | P22 |
| Correct points | P21 |
| Cancel an order, with refund | P16 |
| Delay an order by 15 minutes | P16 |
| Add an order note | P16 |
| Change the order status | P16 |
| Mark several orders picked up | P16 |
| Close a pickup day | P16 |
| Reopen a pickup day | P16 |
| Move an order to another time | P16 |
| Print a receipt again | P18 |
| Download a receipt | P18 |
| Download sales figures | P19 |
| See sales over a chosen period | P19 |
| Refund one dish or an amount | P16 |
| Enter or change an order by hand | P16 |
| Download the tax report | P19 |
| Find or download the data of a customer or guest | P21 |
| Erase the data of a customer or guest | P21 |
| Stop or restart online ordering | P28 |
| Send an order mail again, or a note to the customer | P20 |
| Approve or answer a review | P21 |
| Correct an account or send a password link | P21 |
| Set stock numbers, or change a choice for one dish | P10 |
| Pair or withdraw a printer station | P18 |
| Release, retry or cancel a print job | P18 |
| Add, change or remove staff | P28 |

## Telegram commands

| Line | Part |
| --- | --- |
| /menu | P17 |
| /vandaag | P17 |
| /open | P17 |
| /bestelling | P17 |
| /zoek | P17 |
| /notitie | P17 |
| /notities | P17 |
| /opgehaald | P17 |
| /voorraad | P17 |
| /uit | P17 |
| /aan | P17 |
| /ochtend | P17 |
| /avond | P17 |
| /cijfers | P17 |
| /analyse | P17 |
| /afhalen | P17 |
| /beheer | P17 |
| /sluiten | P17 |
| /cache | P17 |
| /webhook | P17 |
| /klant | P17 |
| /punten | P17 |
| /coupon | P17 |
| /verzet | P17 |
| /printer | P17 |
| /formulieren | P17 |
| /preorders | P17 |
| /statiegeld | P17 |
| /reviews | P17 |
| /puntenstats | P17 |
| /wie | P17 |
| /log | P17 |
| /hulp | P17 |

## Settings the owner can change

| Line | Part |
| --- | --- |
| Packages page: Titel | P11 |
| Packages page: Tekst | P11 |
| Packages page: Omschrijving voor Google | P11 |
| Packages page: Foto van pakket | P11 |
| Footer: Footer | P05 |
| Footer: Logos | P05 |
| Footer: Nieuwsbrief | P05 |
| Footer: Nieuwsbrief titel | P05 |
| Footer: Nieuwsbrief beschrijving | P05 |
| Footer: Nieuwsbriefformulier tonen | P05 |
| Footer: Settings | P05 |
| Footer: Show Logo | P05 |
| Footer: Show Logos | P05 |
| Footer: Show Socials | P05 |
| Shop, company, opening hours, services and pages: Branding | P28 |
| Shop, company, opening hours, services and pages: 404 Error Title | P23 |
| Shop, company, opening hours, services and pages: 404 Error Description | P23 |
| Shop, company, opening hours, services and pages: Company Info | P28 |
| Shop, company, opening hours, services and pages: Contact | P28 |
| Shop, company, opening hours, services and pages: Phone | P28 |
| Shop, company, opening hours, services and pages: Email | P28 |
| Shop, company, opening hours, services and pages: KvK | P28 |
| Shop, company, opening hours, services and pages: VAT | P28 |
| Shop, company, opening hours, services and pages: Address | P28 |
| Shop, company, opening hours, services and pages: Postcode | P28 |
| Shop, company, opening hours, services and pages: City | P28 |
| Shop, company, opening hours, services and pages: Locality | P28 |
| Shop, company, opening hours, services and pages: Latitude | P28 |
| Shop, company, opening hours, services and pages: Longitude | P28 |
| Shop, company, opening hours, services and pages: Socials | P28 |
| Shop, company, opening hours, services and pages: Social URL | P28 |
| Shop, company, opening hours, services and pages: Opening Times | P28 |
| Shop, company, opening hours, services and pages: Name | P28 |
| Shop, company, opening hours, services and pages: Afhaaltijden webshop | P28 |
| Shop, company, opening hours, services and pages: Days | P28 |
| Shop, company, opening hours, services and pages: Day | P28 |
| Shop, company, opening hours, services and pages: Opening Time | P28 |
| Shop, company, opening hours, services and pages: Closing Time | P28 |
| Shop, company, opening hours, services and pages: Closed | P28 |
| Shop, company, opening hours, services and pages: Restaurant | P28 |
| Shop, company, opening hours, services and pages: Andere namen | P28 |
| Shop, company, opening hours, services and pages: Naam | P28 |
| Shop, company, opening hours, services and pages: Keukens | P28 |
| Shop, company, opening hours, services and pages: Keuken | P28 |
| Shop, company, opening hours, services and pages: Prijsklasse | P28 |
| Shop, company, opening hours, services and pages: Geaccepteerde betaalmethoden | P28 |
| Shop, company, opening hours, services and pages: Bediend gebied | P28 |
| Shop, company, opening hours, services and pages: Accepteert reserveringen | P28 |
| Shop, company, opening hours, services and pages: Thuisbezorgd-link | P28 |
| Shop, company, opening hours, services and pages: API | P28 |
| Shop, company, opening hours, services and pages: Google Maps API Key | P28 |
| Shop, company, opening hours, services and pages: Google Maps Place ID | P28 |
| Shop, company, opening hours, services and pages: Google Maps Place Name | P28 |
| Shop, company, opening hours, services and pages: Postcode.eu API Key | P28 |
| Shop, company, opening hours, services and pages: Postcode.eu API Secret | P28 |
| Shop, company, opening hours, services and pages: Bird API Key | P28 |
| Shop, company, opening hours, services and pages: Bird afzender | P28 |
| Shop, company, opening hours, services and pages: SMS naar klanten | P28 |
| Shop, company, opening hours, services and pages: Shop | P28 |
| Shop, company, opening hours, services and pages: Shopping | P28 |
| Shop, company, opening hours, services and pages: Enable Shopping | P28 |
| Shop, company, opening hours, services and pages: Toon "Geen servicekosten bij afhalen" | P28 |
| Shop, company, opening hours, services and pages: Statiegeld tonen | P28 |
| Shop, company, opening hours, services and pages: Pages | P23 |
| Shop, company, opening hours, services and pages: Product Overview Page | P23 |
| Shop, company, opening hours, services and pages: Menupagina | P23 |
| Shop, company, opening hours, services and pages: Winkelpagina | P23 |
| Shop, company, opening hours, services and pages: Pagina Over ons | P23 |
| Shop, company, opening hours, services and pages: Contactpagina | P23 |
| Shop, company, opening hours, services and pages: Cateringpagina | P23 |
| Shop, company, opening hours, services and pages: Kennisbank pagina | P23 |
| Shop, company, opening hours, services and pages: Cookiebeleid | P23 |
| Google: Verbinding | P28 |
| Google: OAuth Client ID | P28 |
| Google: OAuth Client Secret | P28 |
| Google: Bedrijfsprofiel | P28 |
| Google: Menukaart synchroniseren inschakelen | P28 |
| Google: Google-account-ID | P28 |
| Google: Google-locatie-ID | P28 |
| Google: Rapportcijfers | P28 |
| Google: GA4-property-ID | P28 |
| Google: Search Console-property | P28 |
| Google: Klantlogin | P28 |
| Points: Algemeen | P28 |
| Points: Programma inschakelen | P28 |
| Points: Punten verdienen | P28 |
| Points: Verdien-rate (punten per €) | P28 |
| Points: Afronding | P28 |
| Points: Punten inwisselen | P28 |
| Points: Waarde per punt (€) | P28 |
| Points: Minimum punten om in te wisselen | P28 |
| Points: Maximale korting per bestelling | P28 |
| Points: Maximum (percentage of vast bedrag) | P28 |
| Points: Vervaldatum | P28 |
| Points: Vervalmodus | P28 |
| Points: Aantal dagen | P28 |
| Points: Punten terugdraaien bij annulering of terugbetaling | P28 |
| Newsletter: Nieuwsbrief inschakelen | P28 |
| Newsletter: E-mailprovider | P28 |
| Newsletter: Webhook secret | P28 |
| Newsletter: Webhook-URL voor je e-mailprovider | P28 |
| Telegram and staff: Notificaties | P28 |
| Telegram and staff: Kanalen | P28 |
| Telegram and staff: Type | P28 |
| Telegram and staff: Inschakelen | P28 |
| Telegram and staff: Bot token | P28 |
| Telegram and staff: Ontvangers | P28 |
| Telegram and staff: Label | P28 |
| Telegram and staff: Chat ID | P28 |
| Telegram and staff: Ingeschakeld | P28 |
| Telegram and staff: Gebeurtenissen | P28 |
| Telegram and staff: Webhook secret | P28 |
| Telegram and staff: Webhook basis-URL (lokaal testen) | P28 |
| Telegram and staff: Webhook | P28 |
| Telegram and staff: Formulierinzendingen in de chat | P28 |
| Telegram and staff: Beheerders | P28 |
| Telegram and staff: Naam | P28 |
| Telegram and staff: Rol | P28 |
| Telegram and staff: Chataccounts | P28 |
| Telegram and staff: Platform | P28 |
| Telegram and staff: Gebruikers-ID | P28 |
| Pickup and order limits: Afhaal-instellingen | P28 |
| Pickup and order limits: Slot-duur (minuten) | P28 |
| Pickup and order limits: Max bestellingen per slot | P28 |
| Pickup and order limits: Minimum voorbereidingstijd (minuten) | P28 |
| Pickup and order limits: Onbetaalde bestelling houdt slot vast (minuten) | P28 |
| Pickup and order limits: Hoeveel dagen vooruit tonen | P28 |
| Pickup and order limits: Uitzonderingsdagen (feestdagen, vakanties) | P28 |
| Pickup and order limits: Datum | P28 |
| Pickup and order limits: Gesloten | P28 |
| Pickup and order limits: Open (indien afwijkend) | P28 |
| Pickup and order limits: Sluit (indien afwijkend) | P28 |
| Pickup and order limits: Bestellimieten | P28 |
| Pickup and order limits: Max artikelen per bestelling | P28 |
| Pickup and order limits: Max gewicht per bestelling (kg) | P28 |
| Pickup and order limits: Max per product | P28 |
| Pickup and order limits: Afrekenen | P28 |
| Pickup and order limits: Opgeslagen adressen tonen bij afrekenen | P28 |
| Review requests: Google review-link | P28 |
| Review requests: Wachttijd na afhalen (uren) | P28 |
| Review requests: Maximaal één verzoek per klant per (dagen) | P28 |
| Search: Algolia | P28 |
| Search: Algolia inschakelen | P28 |
| Search: Application ID | P28 |
| Search: Search API Key | P28 |
| Search: Write API Key | P28 |
| Error reports: General | P28 |
| Error reports: Sentry inschakelen | P28 |
| Error reports: Omgeving | P28 |
| Error reports: Stuur PII mee | P28 |
| Error reports: PHP | P28 |
| Error reports: PHP DSN | P28 |
| Error reports: Traces sample rate | P28 |
| Error reports: Browser | P28 |
| Error reports: Browser DSN | P28 |
| Error reports: Browser traces sample rate | P28 |
| Error reports: Session replay rate | P28 |
| Error reports: Error replay rate | P28 |
| Welcome offer: Welkomstaanbieding actief | P28 |
| Welcome offer: Kortingscode | P28 |
| Welcome offer: Welkomstpagina | P28 |
| Also in use, missing above: Site logo | P28 |
| Also in use, missing above: Icoon van een social link | P28 |
| Also in use, missing above: Foto van de zaak | P28 |
| Also in use, missing above: Brevo API-sleutel | P28 |
| Also in use, missing above: Brevo lijst-ID | P28 |
| Also in use, missing above: Client ID voor Inloggen met Google | P28 |
| Also in use, missing above: Client secret voor Inloggen met Google | P28 |

## Background work

| Line | Part |
| --- | --- |
| Alert 60 minutes before pickup, and when an order is overdue | P17 |
| Pickup reminder to the customer, 4 hours before, for orders placed at least 6 hours ahead | P20 |
| Newsletter signups that still have to be sent on | P22 |
| Check of the stock of choices | P10 |
| Smaller copies of new photos | P06 |
| Google menu | P27 |
| Points expiry | P21 |
| Best-seller order in search, over 90 days | P15 |
| Search refresh | P15 |
| Morning report | P19 |
| Review requests | P20 |
| Evening report | P19 |
| Google figures to the owners, after the morning report: yesterday every day, the past week on Thursday, the past month on the 4th | P19 |
| Brevo contact updated after a pickup, with consent | P22 |
| Dishes to Merchant Center | P27 |
| Unpaid orders get "payment expired" when the hold ends, with the mail "Geannuleerd, niet betaald", and are cancelled after their pickup time | P02 |
| Start and end of offer prices | P10 |
| Clean-up of old measurements, and of the search log after 90 days | P29 |

## Alerts to staff

| Line | Part |
| --- | --- |
| New order, and order cancelled or failed | P17 |
| Order due in 60 minutes, or overdue | P17 |
| Automatic refund failed | P17 |
| Chargeback, or a refund made outside the shop | P17 |
| SMS failed: call the customer | P17 |
| Payment arrived late for a pickup time that is full or impossible | P17 |
| Online payment on a cash, paid or cancelled order, or with another amount | P17 |
| Dish sold out or low in stock | P17 |
| Points booking failed, skipped or short, or a negative balance | P17 |
| Welcome offer used a second time (as a note on the order) | P17 |
| New form request, and new review to approve | P17 |
| Telegram bot removed or blocked, or made administrator; Telegram group with a new number | P17 |
| New customer account | P17 |
| Newsletter opt-out that did not reach Brevo | P17 |
| Email address that must be put back by hand | P17 |
| Dish sold below its stock | P17 |
| Dish without a VAT rate, preorder dish without a stock limit, keys that cannot be read | P17 |

## Messages to customers

| Line | Part |
| --- | --- |
| By email, with an address: order confirmation | P20 |
| By email, with an address: reminder | P20 |
| By email, with an address: ready | P20 |
| By email, with an address: cancelled | P20 |
| By email, with an address: full or partial refund | P20 |
| By email, with an address: payment failed with a link to order again | P20 |
| By email, with an address: payment link | P20 |
| By email, with an address: order details sent again | P20 |
| By email, with an address: a note from staff | P20 |
| By email, with an address: review request | P20 |
| By SMS: order ready | P20 |
| By SMS: order delayed | P20 |
| By SMS: for a guest without email also the confirmation with a link | P20 |
| By SMS: and a cancellation | P20 |
| Account: new account | P20 |
| Account: sign-in link | P20 |
| Account: forgotten password | P20 |
| Account: new email address to confirm | P20 |
| Account: "this was not me" link to the old address | P20 |
| Account: "your password was changed" | P20 |
| Account: "your email address was changed" | P20 |
| Privacy: confirming a request to see or erase data | P20 |
| Privacy: and its result | P20 |
| To confirm on the live shop: receipt or invoice mail | P20 |
| To confirm on the live shop: order on hold | P20 |
| To confirm on the live shop: order withdrawal to customer and staff | P20 |
| To confirm on the live shop: notices in the WooCommerce phone app | P20 |
| To confirm on the live shop: weekly mail overview | P20 |
| Other: receipt of the contact form | P20 |
| Other: confirmation of a newsletter signup | P20 |
| Other: stock alert and its confirmation | P20 |

## Every email

| Line | Part |
| --- | --- |
| To customers (34): Afhaalbevestiging | P20 |
| To customers (34): Afhaalbevestiging, contant betalen | P20 |
| To customers (34): Afhaalbevestiging met korting | P20 |
| To customers (34): Afhaalherinnering | P20 |
| To customers (34): Klaar om op te halen | P20 |
| To customers (34): Geannuleerd | P20 |
| To customers (34): Geannuleerd, niet betaald | P20 |
| To customers (34): Beoordeling vragen | P20 |
| To customers (34): Bestelling ontvangen | P20 |
| To customers (34): Bestelling afgerond | P20 |
| To customers (34): Geannuleerd, standaard | P20 |
| To customers (34): In de wacht | P20 |
| To customers (34): Betaling mislukt | P20 |
| To customers (34): Betaallink | P20 |
| To customers (34): Bestelgegevens, betaald | P20 |
| To customers (34): Terugbetaald | P20 |
| To customers (34): Gedeeltelijk terugbetaald | P20 |
| To customers (34): Notitie bij bestelling | P20 |
| To customers (34): Kassabon | P20 |
| To customers (34): Kassabon, terugbetaald | P20 |
| To customers (34): Wachtwoord gewijzigd | P20 |
| To customers (34): E-mailadres gewijzigd | P20 |
| To customers (34): Nieuw account, wachtwoord instellen | P20 |
| To customers (34): Nieuw account, eigen wachtwoord | P20 |
| To customers (34): Nieuw wachtwoord | P20 |
| To customers (34): E-mailadres bevestigen | P20 |
| To customers (34): Inloglink | P20 |
| To customers (34): Nieuw e-mailadres bevestigen | P20 |
| To customers (34): E-mailadres wijzigen: melding aan het oude adres | P20 |
| To customers (34): Nieuwsbrief: aanmelding bevestigen (live verstuurt Brevo deze) | P20 |
| To customers (34): Inloglink na afrekenen (no screen of today starts it; it is built) | P20 |
| To customers (34): WordPress: inloggegevens | P20 |
| To customers (34): WordPress: nieuw wachtwoord | P20 |
| To customers (34): WordPress: nieuw e-mailadres bevestigen | P20 |
| To the shop's mailbox (16): nieuwe bestelling | P20 |
| To the shop's mailbox (16): bestelling geannuleerd | P20 |
| To the shop's mailbox (16): bestelling mislukt | P20 |
| To the shop's mailbox (16): nieuw beheeradres bevestigen | P20 |
| To the shop's mailbox (16): beheeradres gewijzigd | P20 |
| To the shop's mailbox (16): nieuw account | P20 |
| To the shop's mailbox (16): terugbetaling mislukt | P20 |
| To the shop's mailbox (16): nieuwsbrief-afmelding verwerken | P20 |
| To the shop's mailbox (16): lage voorraad | P20 |
| To the shop's mailbox (16): uitverkocht | P20 |
| To the shop's mailbox (16): nabestelling | P20 |
| To the shop's mailbox (16): betaalmethode ingeschakeld | P20 |
| To the shop's mailbox (16): Mino Punten-boeking mislukt | P20 |
| To the shop's mailbox (16): Mino Punten-saldo onvoldoende | P20 |
| To the shop's mailbox (16): negatief Mino Punten-saldo | P20 |
| To the shop's mailbox (16): Mino Punten-boeking overgeslagen | P20 |
| Per form (catering, contact, newsletter): confirmation to the sender | P20 |
| Per form (catering, contact, newsletter): a message to the shop | P20 |
| Per form (catering, contact, newsletter): and a message to the shop when the request is doubtful | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: WordPress-update mislukt | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: genoemd in een notitie | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: WooCommerce-rapport klaar | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: WooCommerce-app aangemeld | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: afbeeldingen verkleind | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: weekoverzicht van de e-mail | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): WordPress: gegevens opvragen bevestigen | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): WordPress: gegevens wissen bevestigen | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): WordPress: gegevens klaar | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): WordPress: gegevens gewist | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: gegevensverzoek bevestigd | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: WordPress nieuw account | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: wachtwoord gewijzigd | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: nieuwe beoordeling | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: beoordeling goedkeuren | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: plugins bijgewerkt | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: plugin-update mislukt | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: WordPress bijgewerkt | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: technisch probleem | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Kassabon, gedeeltelijk terugbetaald | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Annulering aangevraagd | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beheer: annulering aangevraagd | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Verzending aangemaakt | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Verzending gewijzigd | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Verzending verwijderd | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Voorraadmelding bevestigen | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Voorraadmelding bevestigd | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Weer op voorraad | P20 |
| From WordPress, WooCommerce or plugins, to check on the live shop (29): Beoordeling vragen, van WooCommerce | P20 |
| Also sent today, missing in the test list (3): Maak je account aan | P20 |
| Also sent today, missing in the test list (3): Inloggen op je account | P20 |
| Also sent today, missing in the test list (3): E-mailadres handmatig terugzetten | P20 |

## Reports

| Line | Part |
| --- | --- |
| Staff: sales | P19 |
| Staff: orders | P19 |
| Staff: best-selling dishes | P19 |
| Staff: busiest hours | P19 |
| Staff: figures per day | P19 |
| Staff: order source | P19 |
| Staff: payment method | P19 |
| Staff: outcome | P19 |
| Staff: comparison with earlier periods | P19 |
| Staff: cash received and still due | P19 |
| Owner: day | P19 |
| Owner: week and month with orders | P19 |
| Owner: visitors | P19 |
| Owner: Google search and Google business profile together | P19 |
| On request: points | P19 |
| On request: deposits | P19 |
| On request: preorders | P19 |
| On request: reviews | P19 |
| Standard shop reports: orders | P19 |
| Standard shop reports: dishes | P19 |
| Standard shop reports: categories | P19 |
| Standard shop reports: coupons | P19 |
| Standard shop reports: customers | P19 |
| Standard shop reports: stock and tax | P19 |
| Downloads: PDF | P19 |
| Downloads: image and table file | P19 |

## Printing

| Line | Part |
| --- | --- |
| Hold and release | P18 |
| automatic release | P18 |
| pair and revoke a station | P18 |
| default printer and paper size | P18 |
| station online or not | P18 |
| preview | P18 |
| test receipt | P18 |
| sound | P18 |
| retry | P18 |
| cancel | P18 |
| reprint | P18 |
| and a check before an uncertain job is tried again | P18 |
| The connector's code and the pairing of the computers in the shop | P18 |

## Form requests

| Line | Part |
| --- | --- |
| Read and unread with a count | P22 |
| inbox | P22 |
| doubtful | P22 |
| spam and trash | P22 |
| restore and delete for good | P22 |
| assign | P22 |
| unassign | P22 |
| close and reopen | P22 |
| search | P22 |
| filter by form and period | P22 |
| bulk changes | P22 |
| a repeated request is kept once | P22 |

## Data that moves

| Line | Part |
| --- | --- |
| Customers, addresses, sign-in methods, saved dishes, allergens to avoid, message choices | P30 |
| Marketing opt-outs with the key that makes them usable, newsletter consent, signups waiting for confirmation, stock alerts | P30 |
| Orders with their numbers, notes, history, refunds and payment references | P30 |
| "already sent" marks of messages, prints and statistics | P30 |
| Points with every entry, expiry and balances that do not count yet | P30 |
| Coupons with use per person | P30 |
| reviews, also those waiting for approval | P30 |
| Dishes, choices, stock, packages, categories, allergens, ingredients, diets, preorders, deposits | P30 |
| Pages, articles, questions, menus, photos with folders, menu designs, legal texts | P30 |
| Closed days, days with other hours, all settings | P30 |
| Form requests | P30 |
| the staff action log | P30 |
| staff and their Telegram accounts | P30 |
| printer stations and print history | P30 |
| Redirects, former addresses of pages and categories, and the addresses of printed QR codes | P30 |
| Name and phone of another collector on old orders, and form fields that new forms no longer ask | P30 |
| Quotes, partner logos, preferred pickup times, personal refusal of measuring | P30 |
| Search titles and descriptions per page and category, and the origin of orders | P30 |
| Every price with the dates it was valid, as far as the backups of the last 30 days show it | P30 |

## Menu designs

| Line | Part |
| --- | --- |
| two designs for the shop TV | P24 |
| a tri-fold | P24 |
| a table menu | P24 |
| a grill menu | P24 |
| a menu card for print | P24 |
| own settings and downloads as image PDF or bundle | P24 |

## Page blocks

The line of a block stands for all its fields in inventory.md, also the ones added on 26 December 2026.

| Line | Part |
| --- | --- |
| Accordion | P23 |
| Account dashboard | P14 |
| Bundle | P11 |
| Cart | P12 |
| Checkout | P13 |
| Company details | P23 |
| Consent switches | P26 |
| Cookie list | P26 |
| Counter | P23 |
| Form | P22 |
| Google map | P26 |
| Hero header compact | P23 |
| Image grid | P23 |
| Knowledge base | P23 |
| Latest articles | P23 |
| Menu board | P24 |
| Menu book | P24 |
| Ordering facts | P23 |
| Photo gallery | P23 |
| Product overview | P11 |
| Product selection | P11 |
| Shop hero | P23 |
| Slider quote | P23 |
| Split content | P23 |
| Split icon | P23 |
| Anchor of every block | P23 |
| Welcome offer | P12 |

## Fields per kind of content

| Line | Part |
| --- | --- |
| Dish | P10 |
| Choices of a dish | P10 |
| Choice group | P10 |
| Package | P10 |
| Category | P10 |
| Menu item | P06 |
| Quote, partner logo, question, article | P06 |
| Address of a customer | P14 |
| All content | P06 |

## Other things customers have

| Line | Part |
| --- | --- |
| Preferred pickup time in the account, chosen beforehand at the checkout | P14 |
| WhatsApp as a way to contact, in the footer and on Contact | P23 |
| News feed (RSS) of the articles | P25 |
| Pages per diet, next to the ones per allergen and ingredient | P11 |
| In articles: dish names become links by themselves, up to 4 matching dishes below, a catering invitation on the chosen article | P23 |
| Search that keeps working when Algolia is down | P15 |
| The hint "order before ... for today" near closing time | P13 |
| Light and dark choice on the menu board | P24 |

## Cookies and services

| Line | Part |
| --- | --- |
| Functional: Shop, sign-in, page cache, Google sign-in, Mollie | P26 |
| Statistics: Google Analytics, order origin | P26 |
| Statistics: Microsoft Clarity, Algolia clicks | P26 |
| Marketing: Google Maps (or with its own button), Google customer reviews | P26 |
| The list of cookies per service, with purpose and period | P26 |

## Measured events

| Line | Part |
| --- | --- |
| In the browser: add_to_cart | P26 |
| In the browser: add_to_wishlist | P26 |
| In the browser: coupon_applied | P26 |
| In the browser: coupon_rejected | P26 |
| In the browser: filter_menu | P26 |
| In the browser: login | P26 |
| In the browser: remove_from_wishlist | P26 |
| In the browser: review_submit | P26 |
| In the browser: search | P26 |
| In the browser: select_pickup_slot | P26 |
| In the browser: sign_up | P26 |
| In the browser: add_payment_info | P26 |
| In the browser: begin_checkout | P26 |
| In the browser: checkout_rejected | P26 |
| In the browser: delivery_click | P26 |
| In the browser: form_error | P26 |
| In the browser: generate_lead | P26 |
| In the browser: remove_from_cart | P26 |
| In the browser: select_item | P26 |
| In the browser: view_cart | P26 |
| In the browser: view_item | P26 |
| In the browser: view_item_list | P26 |
| In the browser: web_vital | P26 |
| From the server: order_placed | P26 |
| From the server: purchase | P26 |
| From Tag Manager: contact_click (phone, email, WhatsApp, directions) | P26 |
| From Tag Manager: scroll_depth (25, 50, 75, 100) | P26 |
| Algolia: dish viewed | P26 |
| Algolia: result clicked | P26 |
| Algolia: order completed | P26 |

## Limits on attempts

| Line | Part |
| --- | --- |
| Ajax nonce | P03 |
| Ajax bundle | P03 |
| Ajax coupon | P03 |
| Ajax cart | P03 |
| Checkout submit | P03 |
| Product review | P03 |
| Site form | P03 |
| Form start | P03 |
| Form mail total | P03 |
| Doubtful form mail | P03 |
| Doubtful newsletter entry | P03 |
| Form receipt | P03 |
| Login ip | P03 |
| Login user | P03 |
| Lost password ip | P03 |
| Lost password identifier | P03 |
| Register ip | P03 |
| Google sign in ip | P03 |
| Reorder | P03 |
| Reorder click | P03 |
| Magic link ip | P03 |
| Magic link email | P03 |
| Email change | P03 |
| Magic link ip day | P03 |
| Account mail total | P03 |
| Staff password mail | P03 |
| Chat webhook volume | P03 |
| Chat webhook auth fail | P03 |
| Product options | P03 |
| Postcode | P03 |
| Newsletter webhook | P03 |
| Newsletter invite | P03 |
| Newsletter invite total | P03 |
| Pickup slots | P03 |
| Admin interaction | P03 |
| Admin personal data | P03 |
| Measuring refusal | P03 |
| Own search | P03 |
| Menu files | P03 |
| Page password | P03 |

## Tools for maintenance

| Line | Part |
| --- | --- |
| Commands for: action log | P28 |
| Commands for: roles | P28 |
| Commands for: search settings | P28 |
| Commands for: ranking | P28 |
| Commands for: rebuild and sync | P28 |
| Commands for: availability | P28 |
| Commands for: caches | P28 |
| Commands for: Telegram commands and webhook | P28 |
| Commands for: content upgrade | P28 |
| Commands for: coupons | P28 |
| Commands for: customer lookup | P28 |
| Commands for: deposits | P28 |
| Commands for: both reports | P28 |
| Commands for: forms | P28 |
| Commands for: Google menu | P28 |
| Commands for: legal texts | P28 |
| Commands for: points correction | P28 |
| Commands for: expiry and figures | P28 |
| Commands for: all mails as a test | P28 |
| Commands for: newsletter signups and template | P28 |
| Commands for: stock of choices | P28 |
| Commands for: orders | P28 |
| Commands for: photos | P28 |
| Commands for: closing and moving pickup | P28 |
| Commands for: preorders | P28 |
| Commands for: print | P28 |
| Commands for: reminders | P28 |
| Commands for: review requests | P28 |
| Commands for: screens as text | P28 |
| Measuring slow pages: start | P29 |
| Measuring slow pages: stop | P29 |
| Measuring slow pages: report and export | P29 |
| Measuring slow pages: figures per address | P29 |
| Measuring slow pages: waiting prints and failed jobs | P29 |
| Commands that send can also run without sending | P28 |
