# P14 Account

This file says what the part does, every state and every text. It points to the overall spec and changes no rule of it. Dutch texts are today's texts, unless "new" stands next to them. `<telefoon>` and `<adres>` are filled in from the settings or the customer.

## What it does

**For customers:** sign in with a password, a link by email or Google; make an account without a form; see, follow, search and repeat orders; manage name, email address, password, Google, several addresses, messages, preferred pickup time, points and saved dishes; add earlier guest orders; ask a copy of their data or remove the account.

**For guests:** order again from the private order page and from a mail, without an account.

**For staff:** nothing directly. Staff see and correct customers in the dashboard (P21).

## Scenarios

### 1. Signing in (P1)

1. **Given** an address with an account, **When** the customer asks for a link, and opens it within 15 minutes, **Then** they are signed in at once, without a press (C75), and the same link says it was used.
2. **Given** an address without an account, **When** the same is done, **Then** the page says "Account aanmaken", and one press makes the account and signs in.
3. **Given** any address, known or not, **When** a link or a new password is asked, **Then** page and answer are the same. Also when the mails to new addresses of the day or the month are used up: then an address without an account gets no mail, the page says the same as always, and customers still get theirs. The owner hears it.
4. **Given** a customer whose account has no password, **When** they type one, **Then** they read "Dit e-mailadres of wachtwoord klopt niet. Je kunt ook inloggen met een link per e-mail of met Google." The answer is the same for a wrong password and for an address without an account.
5. **Given** five wrong passwords of one visitor for one address in 15 minutes, **When** the right one follows from the same visitor, **Then** it is refused with the text about too many tries, and a link by mail still works. From another place the right one signs in, so nobody can keep a customer out.
6. **Given** a Google account that is connected, **When** the customer chooses "Doorgaan met Google", **Then** they are signed in without a password.
7. **Given** a Google account with an address that has an account and was confirmed, **When** they sign in with Google, **Then** Google is connected to it by itself.
8. **Given** the same, but the address was never confirmed, **When** they sign in with Google, **Then** they are asked to use a link by mail first, and nothing is connected.
9. **Given** a Google sign-in that began in another browser, **When** its return address is opened here, **Then** nobody is signed in.
10. **Given** a visitor who signs in from the checkout, **When** they are signed in, **Then** they are back at the checkout, and the dishes of both carts are there (P12).
11. **Given** "Ingelogd blijven", **When** the browser is closed and opened after a week, **Then** the customer is still signed in. Without it they are not.

12. **Given** an account whose address was never confirmed and that has a password, **When** a link by mail or a sign-in with a connected Google account proves the address for the first time, **Then** the customer is signed in, that password is removed, the other sessions end, and the customer reads "Je e-mailadres is bevestigd. Je oude wachtwoord werkt niet meer. Kies een nieuw wachtwoord." and chooses one at once. An account without a password is asked nothing.
13. **Given** the same account with a Google account, **When** the address is proven for the first time, **Then** that connection is removed and the other sessions end. It stays only when Google confirmed this same address at the connection. The Google account of the owner connects again by itself at the next sign-in with it (scenario 7).
14. **Given** a stranger who asks five links or passwords for the address of a customer in a day, **When** the customer asks one, **Then** it is sent. The stranger gets no more that day. Only after 15 in 31 days that address has to wait; the links that were sent work, and so do the password and Google.

### 2. Password (P1)

1. **Given** a forgotten password, **When** the customer opens the mail within 24 hours and types a new one twice, **Then** it is saved, every other device is signed out and the mail "Wachtwoord gewijzigd" goes out.
2. **Given** a customer who never had a password, **When** they open "Gegevens", **Then** they see "Wachtwoord instellen" with a button that mails a link, and no field for a current password.
3. **Given** a customer with a password, **When** the current one is wrong, **Then** the text stands under that field and nothing changes.

### 3. Another email address (P1)

1. **Given** a new address and the right current password, **When** it is saved, **Then** the old address gets the mail with "Dit was ik niet", the new address gets the mail to confirm, and the old address counts until then.
2. **Given** the link in the new mailbox, **When** it is confirmed within 1 hour in a browser that is signed in to that same account, **Then** customer and password both have the new address, and no order loses its customer.
3. **Given** the button "Dit was ik niet" within 7 days, also after the change, **When** it is confirmed, **Then** the old address is back, every device is signed out, Google is disconnected, the password no longer works, and the customer chooses a new one at once.
4. **Given** two changes after each other, **When** the older link is opened, **Then** it no longer works.
5. **Given** the old address was taken by another account meanwhile, **When** undo is pressed, **Then** all devices are signed out, the customer reads to contact the shop, and staff get the alert "Email address that must be put back by hand".
6. **Given** a new address that already has an account, **When** it is confirmed, **Then** nothing changes and the customer reads why.
7. **Given** an account whose old address was never confirmed, **When** the new address is confirmed, **Then** the password, a Google account that did not prove the new address and all sessions end as in scenario 12 of part 1, and the customer chooses a new password at once.
8. **Given** that link in a browser where nobody is signed in, or somebody with another account, **When** it is opened, **Then** nothing changes and the page asks to sign in first and says why, without telling whose account it is. So nobody gets the guest orders of an address by having its owner press a link.

### 4. Orders (P1)

1. **Given** a customer with an order for today, **When** they open the account, **Then** the overview starts with its day, time, state and "Volg bestelling". The browser chooses between "Vandaag" and the date, so a page that stays open is right after midnight.
2. **Given** an unpaid order that can still be paid, **When** they look at the overview, the list or the order, **Then** "Nu betalen" is there.
3. **Given** a number or part of the name of a dish, **When** they search, **Then** only their own orders with it are shown, and the address can be kept.
4. **Given** the number of another person's order, **When** it is opened, **Then** the page says "Bestelling niet gevonden", the same as for a number that does not exist.
5. **Given** an earlier order, **When** they press "Opnieuw", **Then** the dishes that can be ordered go into the cart next to what is there, at today's price, and everything missing is named.
6. **Given** a package that is no longer possible, **When** it is ordered again, **Then** its dishes come in one by one without the discount, and the customer reads it.
7. **Given** a guest with the link in a mail of the old or new shop, **When** they press it, **Then** the same happens without signing in.
8. **Given** two quick presses on "Opnieuw", **When** both arrive, **Then** the dishes are added once.

### 5. Adding guest orders (P2)

1. **Given** a confirmed address with three guest orders, one already picked up, **When** the customer presses "Voeg toe aan mijn account", **Then** they read how many orders and points were added and how many points follow after pickup.
2. **Given** an address that was not confirmed, **When** the customer opens the overview, **Then** the page offers a mail link to confirm it first, and says no number of orders.
3. **Given** two devices that press at the same moment, **When** both arrive, **Then** every order and point is added once.
4. **Given** an order that belongs to another account, **When** the address is the same, **Then** it is not added.
5. **Given** a guest order that carries the mark "wants an account", **When** the order is received, **Then** an account is made with its name and phone, the order stands in it, and the mail "Je inloglink" goes out. No screen sets that mark, as today, and the data move drops it, so no order has it at the start.
6. **Given** the same mark and an address that has an account already, **When** the order is received, **Then** no account and no mail is made, and the customer can add the order as in 1.

### 6. Details, addresses, preferences (P2)

1. **Given** a postcode and house number, and the key of the address search, **When** both are filled in, **Then** street and place are filled in and can be changed. When the search does not work, the fields stay open to type.
2. **Given** a street filled in by the browser with its number, **When** the number field is empty, **Then** the number moves to its own field.
3. **Given** several addresses, **When** another becomes the default, **Then** exactly one is.
4. **Given** the default address is removed, **When** others are left, **Then** none is the default until the customer chooses, and the checkout uses the first.
5. **Given** a preferred time of 18:00, **When** the checkout opens, **Then** the first day that has 18:00 free is selected (P13).
6. **Given** the newsletter is switched off while Brevo gives no answer, **When** it is saved, **Then** it is off in the shop, and staff get the alert to do it at Brevo.
7. **Given** a customer whose allergens are kept without consent, **When** they open any page of the account, **Then** they read which allergens are kept and are asked whether that may stay. Until they answer, the shop keeps warning.
8. **Given** that question, **When** they answer "Nee, verwijder ze", **Then** the list is deleted at once and no dish warns any more. With "Ja, bewaar ze" it stays, with the time and the text of the consent, and the question never comes back.

### 7. Points and saved dishes (P2)

1. **Given** a balance, **When** the page opens, **Then** balance, value, goal, points on their way and history agree, and the sum of the history is the balance.
2. **Given** an expiry rule, **When** points will expire, **Then** the next date and number are shown.
3. **Given** the programme is off, **When** the page is opened, **Then** it says so and the link in the navigation is gone.
4. **Given** a saved dish that is removed from the list, **When** the customer presses undo, **Then** it is back in its place.

### 8. Own data (P2)

1. **Given** a customer who asks a copy, **When** they confirm by mail, **Then** they get a mail with a link that opens the file for 7 days (P21 makes it).
2. **Given** a customer who removes the account, **When** they confirm by mail, **Then** the account goes and orders keep what the tax law requires. With an open order it waits, and the customer reads that.

## Screens, states and texts

### Sign in, `/account/`

| State                                 | Shown                                                                                                                                                                                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start                                 | "Mijn account", "Inloggen of account aanmaken". Button "Doorgaan met Google". "of met je e-mailadres". Field "E-mailadres", button "Ga verder", "We mailen je een link om in te loggen of een account te maken." Below: "Liever inloggen met een wachtwoord?" |
| With a password                       | Fields "E-mailadres" and "Wachtwoord" with "Toon", box "Ingelogd blijven", "Wachtwoord vergeten?", button "Inloggen", "Liever een link per e-mail?". The part opens by itself when a password manager fills it in                                             |
| Google is off                         | No button and no separator                                                                                                                                                                                                                                    |
| Mail sent                             | "Kijk in je e-mail", "Klik op de link in de e-mail om verder te gaan. Geen e-mail gekregen? Kijk bij je spam of neem contact met ons op.", "Terug naar inloggen"                                                                                              |
| Mail sent, from the checkout          | Back at the checkout: "Je ontvangt binnen een minuut een e-mail met een link. Open de link in deze browser, dan blijft je winkelmandje bewaard."                                                                                                              |
| Address empty, wrong, longer than 100 | "E-mailadres is een verplicht veld.", "Vul een geldig e-mailadres in.", "Dit e-mailadres is te lang. Gebruik een adres van maximaal 100 tekens."                                                                                                              |
| Password refused                      | "Dit e-mailadres of wachtwoord klopt niet. Je kunt ook inloggen met een link per e-mail of met Google."                                                                                                                                                       |
| Below the card                        | "Met een account": Mino Punten, Verlanglijst, Adressen, as today. Points only when the programme is on                                                                                                                                                        |

### After a link, `/account/link/`

| Kind           | State                                      | Shown                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sign in        | Good                                       | "Inloggen", "Je wordt ingelogd als `<adres>`": the page signs in by itself in the browser, and shows the button "Inloggen" only after a fault (C75). New: "Account aanmaken", "Je maakt een account aan voor `<adres>`", with the link to the privacy text                                                                                                                                                                                                                                             |
|                | Used, too old, unknown                     | "Deze inloglink is al gebruikt. Vraag een nieuwe aan.", "Deze inloglink is verlopen. Vraag een nieuwe aan.", "Deze inloglink is ongeldig of al gebruikt. Vraag een nieuwe aan."                                                                                                                                                                                                                                                                                                                        |
|                | Used, and already signed in                | Overview, without a message                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
|                | Good, while somebody is signed in          | The same page. It signs in as the address of the link; the account that was open in this browser is left                                                                                                                                                                                                                                                                                                                                                                                               |
|                | After it, an unproven password was removed | Page for a new password with "Je e-mailadres is bevestigd. Je oude wachtwoord werkt niet meer. Kies een nieuw wachtwoord." The customer is signed in already. The same after signing in with Google                                                                                                                                                                                                                                                                                                    |
| Earlier orders | After it                                   | How many orders were added, as on the overview. With none: the overview                                                                                                                                                                                                                                                                                                                                                                                                                                |
| New address    | Good                                       | "E-mailadres bevestigen", "Dit wordt het nieuwe e-mailadres van je account: `<adres>`", button "Bevestigen"                                                                                                                                                                                                                                                                                                                                                                                            |
|                | Not signed in, or to another account       | The page to sign in, with the title "Log eerst in" and new: "Je kunt je nieuwe e-mailadres alleen bevestigen als je bent ingelogd op het account waarvoor je het hebt aangevraagd. Open deze link op het apparaat waarop je al bent ingelogd. Of log hier in met het e-mailadres dat je tot nu toe gebruikte, en klik daarna nog een keer op de link in de mail. Heb je niets aangevraagd? Dan hoef je niets te doen: er verandert niets." After a password the page with the button follows by itself |
|                | After it                                   | "Je e-mailadres is gewijzigd." When the old address was never confirmed and the account had a password: the page for a new password with the same line as after signing in                                                                                                                                                                                                                                                                                                                             |
|                | Refused                                    | "Dit e-mailadres hoort al bij een ander account. Je e-mailadres is niet gewijzigd.", "Deze link werkt niet. Vul je nieuwe e-mailadres opnieuw in.", "Deze link is al gebruikt. Je e-mailadres staat bij je gegevens."                                                                                                                                                                                                                                                                                  |
| Undo           | Good                                       | "Was jij dit niet?", "We zetten je oude e-mailadres terug en loggen alle apparaten uit. Daarna kies je een nieuw wachtwoord.", button "Dit was ik niet"                                                                                                                                                                                                                                                                                                                                                |
|                | After it                                   | Page for a new password with "Je oude e-mailadres staat weer op je account en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord.", or before the change "De wijziging is geannuleerd en alle apparaten zijn uitgelogd. Kies nu een nieuw wachtwoord."                                                                                                                                                                                                                                        |
|                | Could not be put back                      | "Alle apparaten zijn uitgelogd, maar we konden je oude e-mailadres niet terugzetten. Neem contact met ons op."                                                                                                                                                                                                                                                                                                                                                                                         |
|                | Dead                                       | "Deze link werkt niet. Klopt er iets niet? Neem contact op."                                                                                                                                                                                                                                                                                                                                                                                                                                           |

### Password, `/account/wachtwoord-vergeten/`

| State                                                | Shown                                                                                                                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ask                                                  | "Wachtwoord vergeten", "Vul je e-mailadres in. We sturen je een link om een nieuw wachtwoord aan te maken." (new: without the user name, which new accounts do not have), button "Stuur de link" |
| Sent                                                 | "Als er een account bestaat voor dit e-mailadres, sturen we een link om je wachtwoord opnieuw in te stellen. Geen e-mail gekregen? Kijk bij je spam of neem contact met ons op."                 |
| Too many account mails today                         | "We kunnen vandaag bijna geen e-mails voor accounts versturen. Komt er geen e-mail, probeer het dan morgen opnieuw."                                                                             |
| Too many account mails this month                    | "We kunnen deze e-mail nu niet versturen. Neem contact met ons op." On the sign-in page: "We kunnen nu geen inloglink mailen. Log in met je wachtwoord of met Google."                           |
| New password                                         | "Nieuw wachtwoord instellen", two fields, "Gebruik minimaal 8 tekens.", "Wachtwoorden komen niet overeen.", button "Wachtwoord opslaan", then "Je wachtwoord is gewijzigd."                      |
| Dead link, also every old one from before the switch | "Deze link is ongeldig of al gebruikt. Vraag een nieuwe aan." above the form to ask one                                                                                                          |

Somebody who types a user name reads that an email address is needed.

### Frame

Navigation: Overzicht, Bestellingen, Mino Punten (only when on), Verlanglijst, Gegevens. Under Gegevens: Accountdetails, Adressen, Voorkeuren. "Uitloggen" stands in the row on a computer and at the end of the page on a phone. An address that does not exist gives the overview with "Deze pagina bestaat niet. Hier is je overzicht."

### Overview

Title: "Hallo, `<weergavenaam>`".

| State                                                                          | First card                                                                             |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| An order with a pickup time that is not more than 4 hours past, and still open | Day, time, bars of progress, state, number, products, total, photos, "Volg bestelling" |
| No such order, last one can be paid                                            | Its state, "Nu betalen"                                                                |
| Last one open without a coming time                                            | Its state, "Volg bestelling"                                                           |
| Last one ended                                                                 | "Bestel dit opnieuw", names, date, total, "Opnieuw"                                    |
| No orders                                                                      | "Nog geen bestellingen", "Eten bestellen"                                              |

Then: guest orders to add ("We vonden eerdere bestellingen met jouw e-mailadres die nog niet aan je account zijn gekoppeld.", "Voeg toe aan mijn account"); tiles for points, saved dishes, addresses, preferences and details; the last 3 orders with "Bekijk alle bestellingen". An address that is not confirmed gives instead: "Bevestig je e-mailadres om eerdere bestellingen toe te voegen." with "Stuur de link" (new).

After adding: "3 eerdere bestellingen zijn aan je account toegevoegd. Je hebt 24 Mino Punten ontvangen. Nog 12 Mino Punten worden bijgeschreven na afhalen." Each sentence only when its number is not 0, with its own form for 1.

### Question about moved allergens (new)

A card above every account page, for a list that moved without consent.

| Part                               | Text                                                                                                                                                                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title                              | "Mogen we je allergenen bewaren?"                                                                                                                                                                                                      |
| Text                               | "Je hebt eerder opgeslagen dat je dit wilt vermijden: `<allergenen>`. We waarschuwen je bij gerechten waar dit in zit. Dit zijn gezondheidsgegevens, daarom vragen we je toestemming. Je kunt die altijd intrekken bij je voorkeuren." |
| Buttons, equally large             | "Ja, bewaar ze", "Nee, verwijder ze"                                                                                                                                                                                                   |
| After yes                          | "Je allergenen blijven bewaard."                                                                                                                                                                                                       |
| After no                           | "Je allergenen zijn verwijderd. We waarschuwen je niet meer."                                                                                                                                                                          |
| Refused or no answer from the shop | The card stays, with "Er ging iets mis. Probeer het opnieuw."                                                                                                                                                                          |

### Orders and one order

- No orders at all: "Nog geen bestellingen" with "Eten bestellen", and no search.
- List: open orders first, then by date; 10 per page. Search "Zoek op gerecht of nummer". Kinds: Lopend, Opgehaald, Niet opgehaald, Geannuleerd; a kind without orders cannot be pressed. "Geen bestellingen gevonden" with "Probeer een ander woord.", "Probeer een ander woord of wis de filters." or "Kies een ander filter."
- One order shows the state, text and buttons of the table "What the customer sees per state" in [P13](../013-checkout/spec.md). The account and the private page use one function, so they never differ. Next to it: lines, amounts, VAT, what was paid back, points, name, phone and note, and "Bestel dit opnieuw".
- Points of the order: "Je spaart 12 Mino Punten zodra deze bestelling is opgehaald.", "Je hebt 12 Mino Punten gespaard met deze bestelling.", "12 gespaarde Mino Punten van deze bestelling zijn teruggedraaid.", "50 ingewisselde Mino Punten zijn teruggeboekt."

### Ordering again

| Result                                               | Text                                                                                                                                                                                              |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Added                                                | "3 producten opnieuw toegevoegd."                                                                                                                                                                 |
| Not available                                        | "Sommige producten zijn niet beschikbaar en zijn overgeslagen: `<namen>`"                                                                                                                         |
| Refused with a reason (choice gone, allergen, limit) | "`<gerecht>` is niet toegevoegd. `<reden>`", with a link to the dish                                                                                                                              |
| Package not possible                                 | "`<pakket>` kan niet als pakket worden toegevoegd. `<reden>` De producten uit `<pakket>` staan los in je winkelmandje, zonder pakketkorting." with "Bekijk het pakket" or "Bekijk alle pakketten" |
| Nothing left                                         | "Geen producten uit deze bestelling konden opnieuw worden toegevoegd."                                                                                                                            |
| Wrong link, too many tries                           | "Bestelling kon niet opnieuw worden geplaatst."                                                                                                                                                   |
| Ordering is off                                      | "Online bestellen staat op dit moment uit."                                                                                                                                                       |

It always ends in the cart. A choice that is gone is never replaced by itself: the dish is named and the customer chooses it on the dish page.

### Points, `/account/loyaliteit/`

Balance with value; the pizza with slices; "Nog 12 punten tot €2,50 korting.", "Je kunt nu €3,00 korting inwisselen bij het afrekenen." or "Je hebt genoeg punten voor korting. Wissel ze in bij het afrekenen."; how much is earned; "Eten bestellen". History, 10 per page, kinds Gespaard and Ingewisseld: Onderweg ("Bijgeschreven na afhalen"), Gespaard, Ingewisseld, Teruggedraaid, Teruggeboekt, Vervallen, Correctie, each with date, order, value and points, and the balance below. "Zo werkt sparen" in three steps from the settings. Expiry in three ways: never, a number of days after earning, a number of days without a change. A negative balance is shown as it is, with "Dit verrekenen we met je volgende punten." (new). None yet: "Je hebt nog geen punten gespaard." Programme off: "Mino Punten sparen is op dit moment niet actief."

### Saved dishes, `/account/verlanglijst/`

Tiles, 9 per page, search "Zoek in je verlanglijst", kinds by category. Empty: "Je verlanglijst is nog leeg." A dish that no longer exists is not shown. One that is off stays, with its state.

### Details, `/account/bewerken/`

| Part              | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google            | "Nog niet gekoppeld aan je account." with "Koppelen", or "Gekoppeld aan je account." with "Ontkoppelen". After it "Google-account gekoppeld." or "Google-account ontkoppeld." Refused: "Dit Google-account hoort al bij een ander account." (new)                                                                                                                                                                                                                   |
| Account           | Voornaam, Achternaam, Weergavenaam, E-mailadres, all needed; "Huidig wachtwoord" with "Alleen nodig als je je e-mailadres wijzigt.", only when there is a password. Errors: "Vul je huidige wachtwoord in om je e-mailadres te wijzigen.", "Dit wachtwoord klopt niet. Probeer het opnieuw."                                                                                                                                                                        |
| Standaardadres    | Telefoon, Bedrijf, Postcode, Nummer en toevoeging, Straat, Plaats. May stay empty. Changes the default address, or makes it when there is none                                                                                                                                                                                                                                                                                                                      |
| Save              | "Je gegevens zijn opgeslagen.", or "Je gegevens zijn opgeslagen. Klik op de link in de e-mail aan `<adres>` om je nieuwe e-mailadres te bevestigen. Tot die tijd blijft je oude adres gelden."                                                                                                                                                                                                                                                                      |
| Password          | Three fields with "Wachtwoord vergeten? Stuur een link per e-mail" under them, which mails the same link with the same answers, or "Je hebt nog geen eigen wachtwoord. We mailen je een link om er een te kiezen." with "Stuur de link". Answers: "Klik op de link in de e-mail om je wachtwoord te kiezen. Geen e-mail gekregen? Kijk bij je spam of neem contact met ons op.", "Je hebt net al een link aangevraagd. Wacht even voordat je een nieuwe aanvraagt." |
| Je gegevens (new) | "Vraag een kopie van je gegevens aan" and "Account verwijderen", each confirmed by mail                                                                                                                                                                                                                                                                                                                                                                             |

### Addresses, `/account/adres/`

Fields: Label, Voornaam, Achternaam, Telefoon, Bedrijf, Postcode, Nummer en toevoeging, Straat, Plaats, "Gebruik als standaardadres". Needed: postcode, number, street, place. Empty names take those of the account. "Vul een postcode in zoals 1234 AB.", "Vul een geldig telefoonnummer in." Cards with "Standaard", "Bewerken", "Maak standaard", and removing with "Adres verwijderen?", "Annuleren", "Verwijderen". Results: "Adres opgeslagen.", "Adres verwijderd.", "Standaardadres bijgewerkt." None: "Nog geen adressen". Postcode search: "Ongeldige postcode.", "Huisnummer ontbreekt.", "Adres niet gevonden.", "Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in."

### Preferences, `/account/voorkeuren/`

| Part                | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Allergieën          | P11, with consent                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Communicatie        | Switches Nieuwsbrief, Afhaalherinnering and Beoordelingsverzoeken. The last two are new here; the stop link in the mail changes the same choice. The newsletter is shown only when it is on                                                                                                                                                                                                                                                                        |
| Voorkeur afhaaltijd | "Geen voorkeur", or a time from the first opening to the last closing of the week. "Bij het afrekenen selecteren we deze afhaaltijd als die beschikbaar is."                                                                                                                                                                                                                                                                                                       |
| Save                | "Voorkeuren opgeslagen." Newsletter on, not yet confirmed: "Voorkeuren opgeslagen. Klik op de link in de e-mail die we je sturen om je aan te melden voor de nieuwsbrief." Daily limit: "Je voorkeuren zijn opgeslagen, behalve de nieuwsbrief. We kunnen vandaag geen bevestigingsmails versturen. Zet de nieuwsbrief morgen opnieuw aan." Failed: "Je voorkeuren zijn opgeslagen, maar aanmelden voor de nieuwsbrief is niet gelukt. Probeer het later opnieuw." |

## Links in mails

**Who may use which link.** A link in a mail proves only its mailbox. A link to sign in, for earlier orders or for a password brings its reader into the account and, the first time an address is proven, ends every other way in, so it works in every browser. So does "Dit was ik niet": it goes to the old mailbox and also ends every way in. The link for a new address leaves the ways in as they are, so it also needs the session of that account (`needsSignIn` of `LinkView`, `not_allowed`). Connecting Google needs the session that began it.

A link in a mail opens `/account/link/open` with its code under the name `inloggen`, `adres`, `herstel` or `code`. The name says which page explains a link that is over. `/.well-known/change-password` goes to `/account/bewerken/`.

## Edge cases

- A customer signs in while a guest order is being paid: the order stays a guest order and can be added afterwards.
- Signed out elsewhere while a form is open: nothing is saved, the text stays on the page, and signing in brings the customer back.
- Signed out elsewhere, or the session is over, while a private page is open: the page asks the shop again when it opens, comes back into view or gets the focus, and after Back or Forward. It then closes and shows the sign-in. That goes for the account, the cart, the checkout, and the pages of an order that were opened without its key. When a field was changed, or card fields are open, nothing is reloaded: the customer reads that they were signed out and chooses when to go on. The forms for the details, an address and the preferences then keep what was typed, and give it back after signing in; for another form the customer is asked once more. Until the answer comes the page stays, and without a connection too.
- Somebody else signed in in another tab while a page of the first customer is open: every action of that page names the customer it was made for, and the site compares it with the session. Nothing is changed, and the page says "Je bent intussen met een ander account ingelogd. Er is niets opgeslagen." The id only compares; the session decides who it is. That goes for the account, the cart and the checkout, ordering again, changing or cancelling an order, reviews and connecting Google, and for reading the cart. A page that was made for a guest has nobody to compare with.
- "Uitloggen" on such a page: the first customer was signed out when the second signed in, because a browser holds one session. So nothing is ended, the cart of the second stays, and the page opens the home page with "Je was hier al uitgelogd. Er is nu een ander account ingelogd." When the shop does not answer who is signed in, signing out goes on.
- Mail address in capitals, or with a space: it is the same account.
- A staff member with a customer account signs in here as a customer. That never opens the dashboard. Without a customer account, a link is not sent, and the mail says to use the staff address (P20).
- Google sends another address than before: the connection goes by Google's number, not by the address, so the same account opens. The address of the account does not change by itself.
- Disconnecting Google without having a password is allowed: a link by mail always works.
- A blocked email address (`blocked_address`): the page for a link says the same as always, in words that are also true when no mail comes: "Geen e-mail gekregen? Kijk bij je spam of neem contact met ons op." Staff see the block on the customer.
- Ordering is switched off: the account stays open, and orders can be seen and paid. Today it closes; FR-023 asks this.
- An order again while the cart is full: what fits is added, the rest is named with the limit.
- Two forms open with an old and a new default address: the last one saved counts, and exactly one default is left.

## Every sign-in way: what Medusa does, what is ours

Read on 26 December 2026 in the published packages `@medusajs/medusa`, `auth`, `auth-emailpass`, `auth-google`, `core-flows` and `framework`, all 2.25.5. Nothing was run.

| Way                           | Medusa 2.25.5 does this itself                                                                                                                                                                                                                            | Ours, and why                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Password                      | Provider `emailpass`: scrypt hash, one answer for "unknown address" and "wrong password", equal time for both                                                                                                                                             | The limits "Login ip", "Login user" and "Login user total": Medusa counts nothing here. Making the address small letters without spaces: the provider looks it up exactly as typed. Then our own token                                                                                                                                                                            |
| Link by email                 | Nothing for signing in. Its verification codes need an identity that already exists, and there is none for a new visitor. The official `phone-auth` example keeps its code as a signed text in the identity and does not stop two uses at the same moment | `one_time_link` with kind `sign_in`: hash of the code, 15 minutes, used once by one update that only one request can win. After the link was used, `use-sign-in-link` finds or makes an identity under the name `sign-in-link` in Medusa's auth module. No provider has that name, so Medusa's own address always refuses it                                                      |
| Google                        | Provider `google`: address to go to, state that works once, exchange of the code, check of signature, receiver and "email verified". Workflow `validateAuthCallbackWorkflow`                                                                              | Medusa's state is not tied to the browser, so somebody could finish a sign-in that another browser started. The site keeps the state in a cookie and compares it. Medusa makes a separate identity per way and refuses a second account with the same address, so linking is ours. The return address is always our own fixed one; `callback_url` from outside is never passed on |
| Connect and disconnect Google | `setAuthAppMetadataWorkflow` puts a customer on an identity; `deleteAuthIdentities` removes one                                                                                                                                                           | The rules: who may connect, and what happens when that Google account belongs to somebody else                                                                                                                                                                                                                                                                                    |
| New account                   | `createCustomerAccountWorkflow`: makes the customer, checks that the address is that of the identity, refuses a second account                                                                                                                            | Making `customer_profile` and noting the confirmed address                                                                                                                                                                                                                                                                                                                        |
| Forgotten or first password   | Reset only for an address that already has an `emailpass` identity. Fixed at 15 minutes. For any other address it does nothing and still answers 201                                                                                                      | `one_time_link` with kind `set_password`, 24 hours as today. Customers who came by link or by Google, or whose account was moved, have no `emailpass` identity, so Medusa's reset would never reach them. One way for everybody                                                                                                                                                   |
| Change of password            | `updateProvider` of the auth module saves the new hash                                                                                                                                                                                                    | Asking the current password, and signing out the other devices                                                                                                                                                                                                                                                                                                                    |
| Change of email address       | `updateCustomersWorkflow` accepts `email` (read in its types). Only the store address `POST /store/customers/me` has no field for it                                                                                                                      | `email_change` and `email_undo` links around that workflow; customer and `emailpass` identity change together, under a lock on the address                                                                                                                                                                                                                                        |
| Signing out everywhere        | Only for server sessions, and only after a password change. A token in a cookie stays valid until it ends: `authenticate` does not compare it with the change                                                                                             | A moment per customer, `sessions_valid_after`, the same idea as P03 has for staff. A token made before it is refused                                                                                                                                                                                                                                                              |
| Second step                   | Built in                                                                                                                                                                                                                                                  | Not used for customers; only staff need it                                                                                                                                                                                                                                                                                                                                        |

## One door for all ways

Every way ends in the workflow `finish-sign-in`. So the limits, the linking and the token exist once. The site calls our own addresses under `/store/shop/account`. They use Medusa's auth module, its providers and its workflows inside Medusa. Medusa's own `/auth/customer/*` and `/auth/verification/*` stay closed for customers, so no token goes around the limits.

`finish-sign-in` does this, with a lock on the address:

1. The identity already has a customer: go on.
2. It has none, and an account with this **confirmed** address exists: put that customer on the identity.
3. It has none, and an account exists whose address was **never confirmed**: Google does not sign in. The visitor reads "Er is al een account met dit e-mailadres. Log in met een link per e-mail, dan koppel je Google daarna bij je gegevens." This stops somebody who once made an account with another person's address from keeping a way in. A sign-in link proves the address, so it does sign in, and notes the address as confirmed.
4. There is no account: `createCustomerAccountWorkflow`, with the limit "Register ip".
5. Note the confirmed address, except after signing in with a password. Choosing a password through a link notes it too, because the link came by mail.
6. Make the token and return it with its end.

**A password or Google account from before the address was proven.** Only the step `confirm-address` (`workflows/account/confirmed-address.ts`) writes that an address is confirmed. When that is the first time, the same step removes the password and ends every session. Every proof uses it: a link to sign in, a sign-in with Google, a link for earlier orders, a link for a password, and a change of address and its undo. A change of address counts as the first time only when the old address was never confirmed either. So somebody who once made an account with another person's address keeps no way in. `SignedInByLink`, `GoogleFinished` and `EmailChanged` then hold `passwordCode`, a link of the kind `set_password` that is not mailed: the site keeps it in the cookie and opens the page for a new password. A Google account goes at the same moment, wherever it was connected, because its owner need not be the owner of the address. It stays only when the address that Google confirmed at the connection is the address of the account. Removing only Google gives no `passwordCode`. A `set_password` link proves the address too, so it removes the same. `addedOrders` tells how many earlier orders a `claim_orders` link added.

## Own components, and why

| Own component       | Reason                                                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PointsPizza`       | The drawing with ten slices that shows the points. shadcn's Progress is a bar. It is part of today's design, and has the role and values of a progress bar |
| `GlidingMarker`     | The dark shape that glides to the chosen link, also in the list of contents. Motion's `layoutId` brings 60 kB for this one movement                        |
| `use-card-glide.ts` | The white of the sign-in card and its parts glide when its height changes. Motion's `layout` brings 44 kB for this one movement                            |
| `OrderTitle`        | Shows as many dish names as fit on two lines, in CSS. No component does this                                                                               |

shadcn's component list (65 parts) was read on 26 December 2026.

## Own code, and why

| Own code                             | Reason                                                                                                                                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Own routes around the auth module    | Medusa's routes have no limits, no linking and one length of token for everybody                                                                                                              |
| Links by email                       | Medusa has none; the example is a pattern for a text message with a code                                                                                                                      |
| Email change with undo               | Medusa's `updateCustomersWorkflow` changes the address of the customer and is used. Confirming in the new mailbox, the sign-in identity that must follow, and "this was not me" are not in it |
| `sessions_valid_after` for customers | Medusa does not end a token before its time                                                                                                                                                   |
| `order-again`, `claim-orders`        | The shop's own rules on packages, choices and points                                                                                                                                          |
| Client for Postcode.eu               | One request; a package would be larger than the code                                                                                                                                          |
