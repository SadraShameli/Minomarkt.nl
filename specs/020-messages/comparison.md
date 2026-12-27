# Comparison with today, name by name (P20-T020)

Every mail, SMS and chat alert of the shop of today next to the new one: subject, title, text, blocks, moment, condition and start value.

**Compared with**: the templates in `views/emails/`, the classes in `src/ThirdParty/Notifications/`, `src/Forms/`, `src/ThirdParty/Account/` and `src/ThirdParty/Loyalty/`, `src/Admin/Interaction/SystemScreens.php`, and for the texts that come from WooCommerce 11.4.1 and WordPress their official Dutch language files.

**Not compared**: subjects, titles or closing lines that somebody typed over in the settings of the live shop. The repository does not have them.

**Result**: *Same* is word for word. *Repaired* was changed on 2026-12-26 to today's words. *On purpose* differs, with the reason. The start values of all kinds are equal to tables A to G of the plan and the table "Alerts to staff" of the contract.

This difference counts for all and is not repeated: links go to the new shop and dashboard.

## Looked at side by side, 2026-12-27

Every mail of today was made by the theme's own test list in an empty WordPress with invented data, next to the new one, in light at 390 and 640 pixels: place, size, weight, line height and colour of each text. Dark was compared by colour. Every new mail was also opened dark and without pictures: nothing sticks out of the screen.

Repaired for all mails: gaps in the head, around buttons and after tables; the foot names street and city only; rows line up on a phone; real line breaks, also for Outlook and plain text; quiet text on a card in dark.

Repaired for the order: the line with the number stands small under the heading; "Product"; the choice with its group ("Bodem: Dikke bodem"); one row "Korting"; "Terugbetalen" before the total; the total with the old amount crossed out and the VAT below it; the payment method after the total; "Factuuradres"; "Wachtend op betaling"; "Transactiereferentie".

Repaired in subjects: today's words, with or without the shop's name in front as today. "Een opmerking ... aan je bestelling <winkel>" is today's sentence, also where it reads badly.

Left, for all order mails: the order number is a link to the order page, "Te betalen bij afhalen" or "Nog te betalen" names what is open, and a refund does not show the reason that staff typed. A pickup note and an order note are one note in the new shop.

## A to D. To customers (34)

| Name | Result | What differs, and why | Compared |
| --- | --- | --- | --- |
| Afhaalbevestiging | Same | Nothing | 2026-12-26 |
| Afhaalbevestiging, contant betalen | Same | "Te betalen bij afhalen" is new: today the mail does not name the amount that is still open | 2026-12-26 |
| Afhaalbevestiging met korting | Same | Nothing | 2026-12-26 |
| Afhaalherinnering | Same | Nothing | 2026-12-26 |
| Klaar om op te halen | Same | Nothing | 2026-12-26 |
| Geannuleerd | Same | Nothing | 2026-12-26 |
| Geannuleerd, niet betaald | Same | One link more: pay again while the pickup time is free (M18) | 2026-12-26 |
| Beoordeling vragen | Repaired | The last link said "Meld je af", now "Afmelden" as today. The links to the dishes also carry the key of the order, so that a review counts as a real buyer's (FR-006) | 2026-12-26 |
| Bestelling ontvangen | Repaired | Subject | 2026-12-26 |
| Bestelling afgerond | Repaired | Subject, help sentence. Not taken over: "is onderweg" and "Er komen goede dingen jouw kant op", because the order was picked up | 2026-12-26 |
| Geannuleerd, standaard | Repaired | Subject, title, contact details | 2026-12-26 |
| In de wacht | Repaired | Subject, title, contact details. Our "wacht op je betaling" was wrong: the customer did pay, the bank has not confirmed yet | 2026-12-26 |
| Betaling mislukt | Repaired | Subject, title, contact details, help sentence | 2026-12-26 |
| Betaallink | Repaired | Subject, title, contact details, help sentence. After a change of the order it has its own text, because today such a mail does not exist | 2026-12-26 |
| Bestelgegevens, betaald | Repaired | Subject, title; the help sentence was the one of another mail | 2026-12-26 |
| Terugbetaald | Repaired | Subject, title, contact details, help sentence. New: the sentence about the receipt of the refund | 2026-12-26 |
| Gedeeltelijk terugbetaald | Repaired | Same as "Terugbetaald". Its own text when an order became cheaper | 2026-12-26 |
| Notitie bij bestelling | Repaired | Subject, title, contact details, help sentence | 2026-12-26 |
| Kassabon | Repaired | Contact details. Subject and title stay our own: "winkelaankoop" is for a sale at a till, and this receipt is for an online order. The text about exchanging and paying back is not there: today's field for it belongs to WooCommerce's till, and the order page explains the right to withdraw | 2026-12-26 |
| Kassabon, terugbetaald | Repaired | Subject and title as today. The receipt stands below the order, as the details of the shop do today | 2026-12-27 |
| Wachtwoord gewijzigd | On purpose | WordPress' text is long and names the administrator. The plan has a short one with the same meaning | 2026-12-26 |
| E-mailadres gewijzigd | On purpose | Same | 2026-12-26 |
| Nieuw account, wachtwoord instellen | Repaired | Subject, title. "Gebruikersnaam: ..." is gone: people sign in with their email address, and there is no username any more. New: how long the link works | 2026-12-26 |
| Nieuw account, eigen wachtwoord | Repaired | Same, without a link that ends | 2026-12-26 |
| Nieuw wachtwoord | Repaired | Subject, title. New: how long the link works | 2026-12-26 |
| E-mailadres bevestigen | Repaired | Subject, and "Je kunt deze e-mail negeren." | 2026-12-26 |
| Inloglink | Same | Nothing | 2026-12-26 |
| Nieuw e-mailadres bevestigen | Same | Nothing | 2026-12-26 |
| E-mailadres wijzigen: melding aan het oude adres | Same | Nothing | 2026-12-26 |
| Nieuwsbrief: aanmelding bevestigen (live verstuurt Brevo deze) | Same | Nothing | 2026-12-26 |
| Inloglink na afrekenen | Same | Nothing | 2026-12-26 |
| WordPress: inloggegevens | On purpose | Replaced by the invitation for the dashboard: staff are users of Medusa | 2026-12-26 |
| WordPress: nieuw wachtwoord | On purpose | Replaced by the mail for staff, in the words of "Nieuw wachtwoord" | 2026-12-26 |
| WordPress: nieuw e-mailadres bevestigen | On purpose | Replaced by the mail for staff | 2026-12-26 |

## Also sent today, missing in the test list (3)

| Name | Result | What differs, and why | Compared |
| --- | --- | --- | --- |
| Maak je account aan | Same | Nothing | 2026-12-26 |
| Inloggen op je account | Repaired | "Log in met je wachtwoord." was missing. "of met Google" is left out: staff have no Google sign-in in the new dashboard | 2026-12-26 |
| E-mailadres handmatig terugzetten | On purpose | Shorter text from the plan, with name and old address as rows | 2026-12-26 |

## E. To the shop's mailbox (16)

| Name | Result | What differs, and why | Compared |
| --- | --- | --- | --- |
| nieuwe bestelling | Repaired | Subject, title, "Transactiereferentie". The extra button is gone: the order number is the link, as today | 2026-12-27 |
| bestelling geannuleerd | Repaired | Same | 2026-12-26 |
| bestelling mislukt | Repaired | Same. WooCommerce's link to English help about failed payments is gone: it is about WordPress | 2026-12-26 |
| nieuw beheeradres bevestigen | On purpose | Our own text: WordPress' text is about the administration address of a website | 2026-12-26 |
| beheeradres gewijzigd | On purpose | Same | 2026-12-26 |
| nieuw account | On purpose | The button is "Klant bekijken" and goes to the dashboard | 2026-12-26 |
| terugbetaling mislukt | On purpose | Text of the plan; amount and reason stay as rows | 2026-12-26 |
| nieuwsbrief-afmelding verwerken | On purpose | Text of the plan, one sentence shorter | 2026-12-26 |
| lage voorraad | On purpose | WooCommerce's sentence with number and name of the product, in our words, with photo | 2026-12-26 |
| uitverkocht | On purpose | Same, and "Zet het product ook uit op Thuisbezorgd.", which today only the chat says | 2026-12-26 |
| nabestelling | On purpose | Same, with what to do | 2026-12-26 |
| betaalmethode ingeschakeld | On purpose | Text of the plan. The greeting to the administrator's name and "Deze e-mail is verstuurd naar ..." are gone: the receiver is the shop's mailbox | 2026-12-26 |
| Mino Punten-boeking mislukt | On purpose | Text of the plan; the technical error is in Sentry and no longer in the mail | 2026-12-26 |
| Mino Punten-saldo onvoldoende | On purpose | Text of the plan, same numbers | 2026-12-26 |
| negatief Mino Punten-saldo | On purpose | Text of the plan, with the customer's name instead of the number | 2026-12-26 |
| Mino Punten-boeking overgeslagen | On purpose | Text of the plan | 2026-12-26 |

## F. Per form

| Name | Result | What differs, and why | Compared |
| --- | --- | --- | --- |
| Confirmation to the sender | Same | Nothing | 2026-12-26 |
| A message to the shop | Repaired | Subject without the shop's name; phone, form, moment and page as lines above the answers. The button says "Bekijk inzending in het dashboard" instead of "in wp-admin" | 2026-12-27 |
| A message to the shop when the request is doubtful | Same | Nothing | 2026-12-26 |

## G. From WordPress, WooCommerce or plugins (29)

| Name | Result | What differs, and why | Compared |
| --- | --- | --- | --- |
| Beheer: WordPress-update mislukt; plugins bijgewerkt; plugin-update mislukt; WordPress bijgewerkt | Ends | No WordPress and no plugins | 2026-12-26 |
| Beheer: genoemd in een notitie | Ends | Payload has no such notes | 2026-12-26 |
| Beheer: WooCommerce-rapport klaar | Replaced | Medusa's own notice in the dashboard | 2026-12-26 |
| Beheer: WooCommerce-app aangemeld | Ends | The app ends | 2026-12-26 |
| Beheer: afbeeldingen verkleind | Ends | Sizes are made when asked | 2026-12-26 |
| Beheer: weekoverzicht van de e-mail | Ends | "Status" shows it every day | 2026-12-26 |
| WordPress: gegevens opvragen bevestigen; gegevens wissen bevestigen; gegevens klaar; gegevens gewist | On purpose | Text of the plan. WordPress' text speaks of an administrator and does not say what the tax rules make us keep | 2026-12-26 |
| Beheer: gegevensverzoek bevestigd | On purpose | Text of the plan | 2026-12-26 |
| Beheer: WordPress nieuw account | Replaced | `shop_account_new` | 2026-12-26 |
| Beheer: wachtwoord gewijzigd | On purpose | Text of the plan, with name, address and time | 2026-12-26 |
| Beheer: nieuwe beoordeling; beoordeling goedkeuren | On purpose | One mail: every review waits for approval | 2026-12-26 |
| Beheer: technisch probleem | On purpose | Says what is wrong and what to do; Sentry has the error | 2026-12-26 |
| Kassabon, gedeeltelijk terugbetaald | Repaired | As "Kassabon, terugbetaald" | 2026-12-27 |
| Annulering aangevraagd | Repaired | What happens next was missing. "Intrekverzoek" is not taken over: the law and the order page say "herroepen" | 2026-12-26 |
| Beheer: annulering aangevraagd | On purpose | The text for a request without an order is gone: a request can only be made on the page of the order itself | 2026-12-26 |
| Verzending aangemaakt; gewijzigd; verwijderd | Ends | Pickup only (FR-017) | 2026-12-26 |
| Voorraadmelding bevestigen; Voorraadmelding bevestigd; Weer op voorraad | On purpose | WooCommerce speaks of a "wachtlijst" and "kopen". The plan says it for dishes. The small print is the same, word for word | 2026-12-26 |
| Beoordeling vragen, van WooCommerce | Replaced | The shop's own request; two for one order would break FR-063 | 2026-12-26 |

Table H holds the mails that table G asks for, and `payment_returned`, which is new (FR-026): today nobody hears that a double payment goes back.

## SMS

| Name | Result | What differs, and why | Compared |
| --- | --- | --- | --- |
| Klaar om op te halen | Same | Nothing | 2026-12-26 |
| Iets later klaar | Same | Nothing | 2026-12-26 |
| Bevestiging, geannuleerd en notitie zonder e-mailadres | New | Today a guest without an address hears nothing by SMS at these moments; FR-064 asks for it | 2026-12-26 |

## Chat alerts

| Name | Result | What differs, and why | Compared |
| --- | --- | --- | --- |
| Bestelling binnen een uur | Repaired | The clock in front, and the pickup time. Name and amount of the customer are left out, so that no personal data stays in the chat (90 days); "Bekijk bestelling" shows them | 2026-12-26 |
| Bestelling te laat | Repaired | Same, with the warning sign | 2026-12-26 |
| Nieuwe inzending, te controleren | On purpose | Same fields, text and first button. The title was "Contact · inzending #12" and is now "Nieuwe inzending: Contact", because a request has no running number any more. The second button goes to the dashboard |
| Uitverkocht | Same | The button opens the stock screen in Telegram instead of wp-admin | 2026-12-26 |
| Sms mislukt | Same | Shorter title; same reason and phone number | 2026-12-26 |
| Terugbetaling mislukt | On purpose | Says who can try again and where | 2026-12-26 |
| Mino Punten, four alerts | On purpose | Say what to do. The technical error is in Sentry | 2026-12-26 |
| Betaling te laat, contant toch online betaald, ander bedrag | On purpose | One text per outcome of M3. Mollie's payment number is no longer in the text: the order shows it | 2026-12-26 |
| Bot verwijderd, geblokkeerd, beheerder; groep met nieuw nummer | On purpose | Name of the chat instead of its number. A new number is changed by itself, so "Pas de ontvangers aan in wp-admin" is gone | 2026-12-26 |

The other alerts of the contract are new in the chat: today they are a mail, a note on the order, or nobody hears of them.

## To see on a real phone

These cannot be checked by reading. Send them with `mails send to=<address>`.

1. "Afhaalbevestiging met korting" in Gmail and Apple Mail, light and dark: card, photos, package with its saving, totals.
2. "Gedeeltelijk terugbetaald": crossed-out amounts next to the new ones.
3. "Betaling mislukt" and "Inloglink": the button is easy to press and opens the right page.
4. "Beoordeling vragen": the photos with their links, and the stop button that Gmail and Apple Mail show at the top.
5. "Kassabon": the rows with VAT on a narrow screen.
6. A long subject, such as "Afhaalbevestiging", in the list of the mail program.
7. Outlook on a computer: letter type, rounded corners, width.
8. The SMS "Bevestiging zonder e-mailadres": the link can be pressed and the text is not cut into pieces.
9. Telegram: "Bestelling binnen een uur" and "te laat" with their buttons.
