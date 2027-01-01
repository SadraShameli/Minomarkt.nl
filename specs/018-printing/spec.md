# P18 Printing and Receipts

What staff see and can do. The rules stand in [money-rules.md](../001-nextjs-shop/money-rules.md) and [admin-api.md](../001-nextjs-shop/contracts/admin-api.md), and those win.

## What it does

Every order that is received gets one kitchen receipt in a queue. A small program on a computer in the shop, the connector, takes it and prints it on 80 mm or A4. It never prints twice by itself. Staff see the queue on the page "Bonnen". Every order also has a receipt that can be downloaded, a refund has its own, and a company can get an invoice.

## Start values

The shop starts with paper of 80 mm, no paired station and automatic release off: receipts wait in the queue.

The VAT number of the shop is empty today. Every receipt needs it, so the owner gives it before launch. It is one field in the settings of the shop (P28), and this part reads it.

## The page Bonnen

| Part of the page       | Holds                                                                                                                                                                                                                                                                                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top                    | How many wait and how many need attention; "Vernieuwen"; "Testbon / PDF"; the switch "Geluid bij nieuwe taken"                                                                                                                                                                                  |
| Stations               | Per station: name, "Connector online" (seen in the last 45 seconds) or "Connector offline", paper, and the last fault the connector reported, such as "De printer reageert niet." Without a station: how to pair one                                                                            |
| Search and filter      | Order number, name or job number; "Printwachtrij", "Aandacht nodig", "Verzonden en geannuleerd", "Alle taken"                                                                                                                                                                                   |
| Queue                  | Per job: order number, name, amount, when it was ordered and how long ago, payment, state of the order, station and paper, pickup time and until when, "Afhaaltijd verstreken", state of the job with time, attempt and message, and the buttons. Sorted by pickup time; history by last change |
| Preview                | The receipt as it is now, on 80 mm or A4 as chosen; "PDF / testafdruk" through the browser; job number, number at the printer, and every step of the job with its time                                                                                                                          |
| While nothing is there | "Wachtrij laden…", "Geen printtaken in deze weergave.", "Selecteer een bestelling om de bon en taakgeschiedenis te bekijken."                                                                                                                                                                   |
| Settings, owner only   | Default paper, default station with that paper, "Nieuwe betaalde bestellingen automatisch vrijgeven", pair a station                                                                                                                                                                            |

All active jobs are shown, and the last 100 that are done. The page asks for news every 5 seconds, as now, also in a hidden tab, so the sound plays there too. A browser may slow a hidden tab down to once a minute. On a small screen the list and the preview take turns, with "Terug naar wachtrij".

**Sound** is off until someone switches it on in that browser, because browsers demand that. It plays once when one or more new jobs appear. If it cannot play: "Geluid is niet beschikbaar. Schakel het opnieuw in en controleer het browsergeluid."

A preview, a test receipt or a print through the browser never changes a job. The page says so.

"Verzonden" means that the connector handed the receipt to the printer. It is no proof that paper came out. The page says that too.

## Buttons per state

| State on screen                      | Meaning                  | Staff                                     | Owner, also |
| ------------------------------------ | ------------------------ | ----------------------------------------- | ----------- |
| Wacht op vrijgeven (`held`)          | Nobody released it       | "Vrijgeven voor afdrukken", "Annuleren"   | None        |
| In de wachtrij (`queued`)            | Waits for its station    | "Annuleren"                               | None        |
| Voorbereiden (`claimed`)             | The connector has it     | None                                      | None        |
| Verzenden (`submitting`)             | It may be at the printer | None                                      | None        |
| Verzonden naar printer (`submitted`) | Handed to the printer    | "Nieuwe afdrukopdracht"                   | None        |
| Mislukt (`failed`)                   | Surely not printed       | "Opnieuw proberen", "Annuleren"           | None        |
| Controleer de printer (`uncertain`)  | Perhaps printed          | "Opnieuw proberen", with a question first | None        |
| Geannuleerd (`cancelled`)            | Will not print           | "Nieuwe afdrukopdracht"                   | None        |

Every state has "Bonvoorbeeld". The owner's extra rights on this page are the stations and the settings.

"Vrijgeven", "Opnieuw proberen" and "Nieuwe afdrukopdracht" cannot be used when the order may not print: it waits for payment, its payment expired, or it is cancelled or being cancelled. "Vrijgeven" and "Nieuwe afdrukopdracht" also need a default station. The button then says why.

## Two people, or two connectors

| What happens                                          | Result                                                                                                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two people release the same job                       | It is released once. The second reads "Al vrijgegeven door Sam"                                                                                         |
| One releases, the other cancels                       | The first counts. A cancel still works while the job waits in the queue, not once the connector has it: "Deze taak kan niet veilig worden geannuleerd." |
| Two people ask a new print of the same order          | One job. The second reads "Deze bestelling heeft al een actieve printtaak."                                                                             |
| Two people confirm trying an uncertain job again      | One attempt. The second reads that it is in the queue already                                                                                           |
| A request is repeated because the first got no answer | The same job comes back, not a second one                                                                                                               |
| The connector runs twice for one station              | Each job goes to one of them. A station has at most one job in hand                                                                                     |
| A late answer of an earlier attempt comes in          | Counted only for that attempt with its own code; after a new attempt it is refused with 409                                                             |
| Someone withdraws the station while it prints         | Its next call is refused; the job becomes uncertain or failed after its time is over                                                                    |

## What is on a receipt

| Part                                                                                                  | Kitchen print, 80 mm and A4 | Download and mail                                 |
| ----------------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------- |
| Name of the shop, order number, date of ordering                                                      | Yes                         | Yes                                               |
| Number and date of the receipt                                                                        | Yes                         | Yes                                               |
| Registered name, address, Chamber of Commerce and VAT number of the shop                              | Yes                         | Yes                                               |
| Customer's name and phone; on an old order with another collector the phone of that collector, as now | Yes                         | Only when made by staff for an open order, as now |
| Pickup time, way of paying, state of the payment                                                      | Yes                         | Yes                                               |
| Each dish with number, choices and price                                                              | Yes                         | Yes                                               |
| Package discount, coupon, points, deposit, a dish that was taken off after money of it went back      | Each as its own line        | The same                                          |
| Total                                                                                                 | Yes                         | Yes                                               |
| Per VAT rate: amount without VAT and the VAT                                                          | Yes                         | Yes                                               |
| The customer's note                                                                                   | Yes                         | Same rule as the name                             |

- **A refund of a difference.** When an order became cheaper and the difference went back, its refund receipt shows the dishes and amounts of that change.
- **A payment that was sent back by itself** was never a sale, so it gets no refund receipt. The customer reads it in the mail about that payment.
- **The rows add up to the total**, on the receipt, in the mail and on the site, from one calculation (`shownSums`). The part of a package discount that went to a loose dish is a row "Pakketkorting" without a package. What was refunded of a dish before it was taken off is a row with its name and "(van de bestelling gehaald)". Under the total stand the amount that went back and what is left of the total after it, also on the site, in the dashboard and on the card in Telegram (`shownRefunds`). It counts a refund from the moment Mollie accepted it, as the ledger and the pay state do (`REFUNDS_GONE_BACK`), so "Gedeeltelijk terugbetaald" never stands there without the amount and what is left, also when that is €0,00. A refund that was only asked for is "onderweg" and takes nothing off. A difference after a change takes nothing off the total either: it is "onderweg" until Mollie says that it is done. Money that the order owes while no refund was started, as after a chargeback that came back (M8) or a difference that Mollie refused, is "Je krijgt nog terug" (`owedCents`) on the receipt, in the mail and on the site, never "onderweg"; on the page "Bonnen" it is "Nog terug te betalen aan de klant".
- **Pay state.** "Betaald" when the order was paid or costs nothing. An order that was never paid says "Niet betaald", also after it was cancelled or not picked up.
- **Refund receipt**: number, date, "hoort bij bon ..." with number and date of the original, what was refunded, amount and VAT per rate, and how it was paid back.
- **Invoice**: everything of a receipt, its own number in one unbroken row, and the buyer's company name, address and, when given, VAT number and reference.
- Once made, a receipt, refund receipt or invoice never changes. An order that is changed gets a new receipt that names the one it replaces; the old one stays.
- The connector's text printer (ESC/POS) can only print the fields it knows. The shop's data, discounts and VAT stand there as lines, so nothing is missing.
- **No letter is lost in silence.** A customer can write a name or a note in Arabic, Persian, Ukrainian, Polish or Turkish, and a note can hold an allergy. A printer with `ipp:` always gets the drawn receipt. A printer with `tcp:` gets text while every letter of the receipt fits code page 858. With one letter or emoji that does not fit, it gets the whole drawn receipt as a picture. `@point-of-sale/receipt-printer-encoder` makes the commands and turns colours into grey dots, so a light emoji does not disappear. Nothing is translated or written in other letters. When the drawing fails, the job fails with its reason and nothing prints.

## Scenarios

1. **Given** a default station and automatic release, **When** an order is paid online, **Then** one job goes to the queue and prints. An order to be paid at pickup waits as "Wacht op vrijgeven", as now.
2. **Given** no station or no automatic release, **When** an order is received, **Then** its job waits, and staff release it to the default station.
3. **Given** the same event twice, or a restart in between, **When** the order is received, **Then** there is still one first job.
4. **Given** a job in the queue, **When** the order is moved, changed, paid or refunded before it prints, **Then** it does not print. It shows as failed with "Bestelling gewijzigd. Annuleer deze taak en maak een nieuwe afdrukopdracht." A step such as "In voorbereiding" changes nothing on the receipt and stops nothing.
5. **Given** a job in the queue, **When** the order is cancelled, **Then** the job is cancelled. If the connector has it already, the last check before printing refuses it.
6. **Given** a job that surely did not print, **When** staff try again, **Then** it goes to the same station on the same paper.
7. **Given** a connector that stopped while sending, **When** 120 seconds have passed, **Then** the job is uncertain and stays so. "Opnieuw proberen" first asks: "De printer kan deze bon al hebben afgedrukt. Kijk of de bon eruit kwam en bevestig dat je hem opnieuw wilt printen."
8. **Given** a printed receipt, **When** staff ask it again on the order page or on "Bonnen", **Then** a new job is made and the order's history says who asked.
9. **Given** an order whose job still waits, **When** staff ask to print again, **Then** no second job comes. A waiting or failed one is released when automatic release is on; an uncertain one is refused with the way to check it.
10. **Given** a wrong or withdrawn key, **When** the connector calls, **Then** it gets 401 and learns nothing.
11. **Given** two stations, **When** one asks for work, **Then** it never sees a job of the other.
12. **Given** a paired station whose program is brought up to date, **When** it starts, **Then** it prints without pairing again.
13. **Given** the owner, **When** they pair a station with a name and paper and confirm, **Then** the station number and key are shown once. The name has at most 80 characters. The key is hidden behind dots with "Sleutel tonen", "Sleutel verbergen" and "Sleutel kopiëren"; when copying fails the page says to copy it by hand. While the key is not copied, closing the window or leaving the page asks first. After closing, the key can never be seen again.
14. **Given** a lost computer, **When** the owner withdraws the station and confirms, **Then** its key stops at once. If it was the default, there is no default any more and automatic release stops.
15. **Given** another default paper, **When** the owner chooses it, **Then** only stations with that paper can be the default, and the old choice is cleared.
16. **Given** no printer, **When** staff press "Testbon / PDF", **Then** a test receipt opens in the browser on the default paper with "Bonprinter werkt."
17. **Given** any order that was received, **When** staff download its receipt, **Then** they get PDF or image on A4 or 80 mm, with the same number each time.
18. **Given** a refund that is done, **When** staff open the order, **Then** its refund receipt is there and names the original.
19. **Given** a business customer, **When** staff fill in the company and make an invoice, **Then** it gets the next number, and asking again gives the same invoice.
20. **Given** two people who make invoices at the same moment, **When** both are ready, **Then** the numbers follow each other without a gap or a double.
21. **Given** no VAT number in the settings, **When** a kitchen receipt is due, **Then** it prints without that line, the page "Bonnen" says that the number is missing, and making an invoice is refused with the reason. A download works without that line too, and staff see the same warning next to it.
22. **Given** an old order, **When** staff ask its receipt, **Then** it shows the amounts and VAT of that time.
23. **Given** a customer on the private order page, in the account or in a receipt mail, **When** they press "Bon bekijken", **Then** the PDF opens. Without the private key or the right account the answer is the same as for an order that does not exist.
24. **Given** the receipt mails are switched on, **When** an order is picked up or a refund receipt is made, **Then** one mail with the link goes out. They are off at the start, as now.

## What the bookkeeper still answers

Three answers change a setting and not this part's code.

| Question                                           | Until then                                             | Works with the other answer because                                                                                                                              |
| -------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which day decides the VAT rate, ordering or pickup | The day of ordering                                    | The rate stands on each saved line. When an order moves over a change of the rate and the pickup day counts, P02 saves the lines again and a new receipt follows |
| VAT on the deposit                                 | As today: its own line, without VAT                    | The VAT table is made from the saved rows, with a row for every rate that occurs                                                                                 |
| Is a receipt enough, or must there be an invoice   | A receipt for everyone, an invoice when a company asks | Both exist. Only the moment at which an invoice is made would change                                                                                             |

## The computers in the shop

The connector's code moves along, with one new need: a computer with a `tcp:` printer also has Chrome or Edge, to draw a receipt with letters that the printer does not have. A station keeps working when three things stay the same: the address of the shop, the station's number and its key. The key is in the safe store of Windows or macOS, bound to that address and number.

Its start command names a folder of this repository. The program and the shop belong together: an older program asks at an address that no longer exists. So each computer is brought up to date on the evening of the switch; pairing stays. The guide says how, for Windows and macOS, with the way to start by itself after signing in.

## Edge cases

| Case                                                                               | What happens                                                                                                                                  |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| The database does not answer                                                       | The connector gets 503, prints nothing, and tries again after 5 seconds                                                                       |
| The connector is offline for a day                                                 | Jobs wait. Nothing prints by itself with an old content: the check on a changed order stays                                                   |
| The printer accepts, but the shop cannot be reached                                | The connector reports again and never prints again. Its own list keeps the attempt                                                            |
| A failed job of a station that was withdrawn is tried again                        | Refused: "Kies een actief printerstation voor dit bonformaat." Cancel it and make a new job                                                   |
| A line that is wider than the 48 characters of a text printer, such as the address | Cut at a space into two lines by the shop, because the connector only cuts dishes and the note                                                |
| The computer has an old Chrome or Edge                                             | The guide names the oldest version that draws the receipt; the page "Bonnen" shows the connector's fault                                      |
| The event of a refund or a pickup was lost                                         | A job finds it within 15 minutes and still makes the refund receipt or sends the receipt mail, once                                           |
| A job that moved along is tried again                                              | The receipt has more lines now, so it counts as changed: cancel it and make a new job                                                         |
| Personal data was erased                                                           | Documents keep amounts, VAT and dishes; name and contact say "Verwijderd"                                                                     |
| Content of print jobs after 90 days                                                | Removed; the steps stay as long as the order                                                                                                  |
| A name, dish or note with a letter, emoji or sign that code page 858 does not have | `ipp:`: drawn as always. `tcp:`: the whole receipt is printed as a picture, 576 dots wide, for paper of 80 mm                                 |
| A drawn receipt for `tcp:` of more than 8,192 dots, about one metre                | Fails with "De bon is te lang om als tekening af te drukken. Lees de bestelling op het scherm.", because Chrome can lose part of a longer one |
| The computer of a `tcp:` printer has no Chrome or Edge                             | The connector asks for no work, and the page "Bonnen" shows "Installeer Chrome of Edge"                                                       |
| A dish or note with code in it                                                     | Shown as text, never run                                                                                                                      |
| Two orders in the same second                                                      | Oldest first, then by job number                                                                                                              |
| The clock goes back an hour                                                        | Times on the receipt are Dutch wall time, the queue counts in UTC                                                                             |
| An order of zero euros                                                             | Receipt with total €0,00 and VAT €0,00 per rate                                                                                               |

## Own code, and why

| Own code                                                                                                 | Why nothing existing does it                                                                             |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Queue and four addresses                                                                                 | The connector must keep working unchanged; Medusa has no printing                                        |
| Receipt layouts                                                                                          | Dutch, 80 mm and A4, the same as now; Medusa's guide has one PDF layout made with another library        |
| Receipts and reports on paper through Chromium (`apps/render`), not `@react-pdf/renderer` as in sadra.nl | The menu designs are web pages and need Chromium for paper, so one way for all paper is simpler than two |
| Numbering                                                                                                | Medusa has none; its guide shows the pattern                                                             |
| Page "Bonnen"                                                                                            | Medusa has no such page                                                                                  |

Order timestamps identify placement. Document dates identify issue, including
on receipts made later, refunds, invoices, reprints and receipt emails. Keep
both original timestamps and label them separately in every language.

Use the translated document and order names in the PDF title and download
name. The date in this name is the Amsterdam order day. The site validates
and preserves the shop's filename, including non-Latin letters. Use
content-disposition for HTTP filename encoding, as in sadra.nl.

Use the order line id to match translations when two dishes share a name.
A line without an id uses the stored name, package and choices. Keep the
original name if that still leaves several possible dishes. Never use
the translation id in a document or print fingerprint. Adding it must not
issue another number or make an existing print stale.
