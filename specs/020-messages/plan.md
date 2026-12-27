# Plan P20: Mail and SMS Texts

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Road**: [P04](../005-messages-base/plan.md)

**Follows**: [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md), [store-api.md](../001-nextjs-shop/contracts/store-api.md), [admin-api.md](../001-nextjs-shop/contracts/admin-api.md), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), rules M3, M6, M7, M12, M13, M18.

## What is used first

| Need | Existing solution | Own part |
| --- | --- | --- |
| Building mails | `react-email` 6: `Html`, `Head`, `Font`, `Preview`, `Body`, `Container`, `Section`, `Row`, `Column`, `Heading`, `Text`, `Button`, `Img`, `Link`, and `render` for HTML and plain text | The shop's layout and texts |
| Looking at mails | The page of P01, `bun run mails`, that lists every template in `packages/emails` | Invented data per kind, in `samples/` |
| Styling | `Tailwind` of react-email 6.11.23 with its `pixelBasedPreset`. It gets the theme of `packages/theme` as text in its `theme` property, turns classes into inline styles, fills in every CSS variable, and puts what cannot be inline (`dark:`, small screens) in the head. Read in its source (`tailwind.mjs`, `resolve-all-css-variables.mjs`) on 26 December 2026 | One wrapper, `layout/tailwind.tsx`. No second list of colours |
| Reminder and review request | Pattern of Medusa's abandoned-cart guide | Our conditions |
| Stock alert | Medusa's Restock Notification guide | Confirming the address, our design |
| Passwords and addresses of staff | Medusa's own events `auth.password_reset` and `auth.verification_requested` | The mail for each |
| Button to stop at once | Mail headers `List-Unsubscribe` and `List-Unsubscribe-Post`; Lettermint leaves our own headers [as they are](https://lettermint.co/docs/platform/emails/newsletters-and-bulk-email) | The address behind it |
| Stop page | shadcn Card, Button, and the message page with drawing of P05 | Texts |
| Staff section "Berichten" | Medusa's dashboard components: Container, Table, Drawer, Select, Textarea | |

## Files

All under `shop/`.

```text
packages/emails/src/
├── layout/                    tailwind.tsx, layout.tsx, blocks.tsx, order.tsx
├── lib/                       order-content.ts, dutch.ts, sender.ts, MAIL-RECORDS.md
├── messages/index.ts, ended.ts  the list, and the names that end with WordPress
├── messages/orders/           one file per kind of table A
├── messages/customers/        one file per kind of tables B, C and D, and newsletter-template.ts
├── messages/shop/             one file per kind of tables E and F
├── messages/staff/            one file per kind of the staff rows
├── messages/sms/              one file per SMS
└── samples/                   invented orders, customers and requests
apps/medusa/src/
├── workflows/order-messages/  send-order-message.ts, send-reminders.ts
├── workflows/review-requests/ plan-review-request.ts, send-review-requests.ts, refuse-messages.ts
├── workflows/stock-alerts/    confirm-stock-alert.ts, stop-stock-alert.ts, send-stock-alerts.ts
├── workflows/shop-mailbox/    change-mailbox.ts
├── subscribers/order-messages/refunds.ts
├── subscribers/review-requests/picked-up.ts
├── subscribers/stock-alerts/  dish-changed.ts
├── subscribers/staff-messages/password.ts, verification.ts
├── jobs/                      reminders.ts, review-requests.ts
├── api/admin/shop/orders/[id]/messages/  route.ts
├── api/store/shop/refusals/   route.ts
├── api/store/shop/stock-alerts/  confirm/route.ts, stop/route.ts
├── api/rules/                 messages.ts
├── scripts/shop/              mails.ts, in the shape of the command runner of P28
└── admin/                     components/order-messages.tsx, i18n/messages.ts
apps/web/src/
├── app/(site)/afmelden/       page.tsx
├── app/(site)/voorraadmelding/page.tsx
└── app/api/afmelden/          route.ts
```

P04 hands over `src/layout`, `src/lib`, `src/samples` and `src/messages` of `packages/emails`; this part writes nowhere else in that package. A workflow file has the name of its workflow in [workflows.md](../001-nextjs-shop/contracts/workflows.md). `order-messages.tsx` is the section that P16 places on Medusa's order page.

## Look

One layout for all, with today's sizes: dark rounded head with logo and title, white sheet of at most 600 pixels, foot with name, address, phone, email and Chamber of Commerce number (`views/emails/layout.twig`). The blocks are today's parts:

| Block | Short name | Holds |
| --- | --- | --- |
| Greeting | G | "Hallo <voornaam>," or "Hallo," |
| Text | T | The lines of the table |
| Button | B | One main action |
| Order | O | Card with pickup moment and pickup address; facts; dishes with photo, choices, amount and price; packages with what they save; totals; note of the customer |
| Contact details | A | Name, phone, email |
| Order again | R | "Zin in hetzelfde? Bestel dit opnieuw" |
| Quote | Q | A note in its own box |
| Dish | D | Photo, name, choices, price |
| Rows | W | Label and value |
| Small print | S | Validity, "niet aangevraagd?", why you get this |

Facts in block O, each only when it is filled: way of receiving, name and phone of the person who collects, placed on, state, paid on, discounts, included deposit, refunded amount, points expected after pickup, points added, points spent. For the shop also the order source and the payment number.

- **Tailwind** (C11). Every block has Tailwind classes with the names of `packages/theme`, so a colour is changed in one place for the site, the receipts and the mails. `Head` stands inside the wrapper: react-email stops with an error otherwise. Outlook gets the letter type Arial through a small conditional part in the head, as now.
- **Plain text**: `render` with `plainText`, from the same blocks, so both always say the same. Tables of dishes get their own plain form, one dish per line.
- **Dark mode**: `color-scheme` and today's dark colours with `dark:` classes: canvas and sheet `primary-950`, head `primary-700`, text `primary-50`, quiet text and links `primary-300`, lines `primary-800`, cards `primary-900`, button light with dark text. Mail programs that ignore it show the light version, which stays readable.
- **Photos**: 68 pixels shown, from 136 pixels as JPEG, because not every mail program shows AVIF or WebP. They come from Payload's photo through `next/image` with a fixed size and JPEG, on a full address.
- **Never red** (C27). Contrast at least 4.5 to 1. Tables for layout have `role="presentation"`; the table of dishes has real headings.
- **A mail program without our letter type** shows Arial or Helvetica; the sizes and lines are the same, so nothing moves. Without photos the name stands there and the photo's place keeps its colour.
- **Screen reader**: photos of dishes have an empty text, because the name stands next to them; the logo reads the shop's name; a button reads its own words and never "klik hier"; the page language is Dutch.
- **Subject**: today's own, with "[Mino Grill & Toast]" in front where it stands there today. The name comes from the setting `company`.
- **Sentences without use** ("Thanks for reading" and the like) are not made, as now. The useful half stays as the last line, where WooCommerce has it today (`FillerSentence.php`): "Als je hulp nodig hebt met je bestelling, neem dan contact met ons op via <e-mailadres>." in "Bestelling ontvangen", "Bestelling afgerond", "In de wacht", "Betaling mislukt", "Betaallink", "Bestelgegevens", "Notitie bij bestelling" and both mails about money back. The receipts end with "Als je vragen hebt, reageer dan op deze e-mail en wij helpen je verder."
- **Contact details of who ordered** (A) stand in every mail about an order, as WooCommerce does today, except in the shop's own "Geannuleerd", "Geannuleerd, niet betaald" and "Afhaalherinnering".
- **For the shop** the table of dishes also shows the product number behind the name, and the order number is a link to the order in the dashboard.
- **Text of a dish in the confirmation.** WooCommerce has a field "Aankoopnotitie" per dish; its text stands below the dish in the mails of a paid order. No dish uses it now. It stays (C1): the field is P10's, block O shows it.

**Subject and title.** The title stands in the dark head. These are today's own ones; the mails of WooCommerce keep the Dutch subject and title that they have now. [comparison.md](comparison.md) lays them side by side, with the reason for each difference.

| Kind | Subject, after the shop's name | Title |
| --- | --- | --- |
| `order_confirmed` | "Bestelling #<nr> ontvangen, klaar op <moment>"; without a moment "Nog niet ingepland" | "Bedankt voor je bestelling" |
| `order_reminder` | "Vandaag <tijd> → bestelling #<nr> ophalen" | "Herinnering: je afhaalmoment" |
| `order_ready` | "Bestelling #<nr> klaar om op te halen" | "Je bestelling staat klaar" |
| `order_cancelled` | "Bestelling #<nr> geannuleerd" | "Je bestelling is geannuleerd" |
| `order_unpaid` | "Betaling niet gelukt, bestelling #<nr> geannuleerd" | "Je betaling is niet gelukt" |
| `review_request` | "Hoe smaakte je bestelling #<nr>?" | "Bedankt voor je bestelling" |
| `shop_account_new` | "Nieuw account: <naam>" | "Nieuw account aangemaakt" |
| `privacy_confirm_copy`, `privacy_confirm_erase` | "Bevestig je verzoek" | "Bevestig dat jij dit bent" |
| `privacy_copy_ready`, `privacy_erased` | "Je gegevens staan klaar"; "Je gegevens zijn gewist" | The same words |
| `payment_returned` | "We betalen <bedrag> aan je terug" | "Je krijgt geld terug" |
| `staff_invite` | "Uitnodiging voor het dashboard" | "Welkom bij het team" |

**Texts in small print of the stock mails**, as now: "Je krijgt deze e-mail omdat je met dit e-mailadres een voorraadmelding hebt aangevraagd." with "Wil je dit niet? Meld je af", also for a customer with an account, because the account has no page for stock alerts; in the first mail "Deze link werkt nog 24 uur" and "... Was jij dit niet? Neem contact met ons op als je deze e-mails blijft krijgen."


## The messages

How to read the tables:

- **Name**: exactly the name in coverage.md, under the heading that is named above the table.
- **Kind**: the fixed value in `MessageKind`, from [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md#every-message). A mail of an alert has the kind in the column "Mail" of the table "Alerts to staff" there.
- **Today**: what inventory.md, "Live values", and the code say. The last ones were read from the live shop on 26 December 2026, without changing anything. "On, no switch" means that WordPress or a plugin sends it and nobody can switch it off.
- **Start**: the switch when the new shop opens. It follows today (C34).
- **Key**: without the fixed start. `<attempt>` is the number of the payment attempt, `<refund>` of the refund action, also when that is divided over payments.
- **Test**: every kind has invented data in `samples/`.

A mail of the tables A to D needs an address that is not blocked. That is not repeated per row.

### A. Orders

Heading in coverage.md: "To customers (34)". Receiver: the customer. Unless named otherwise, the subject has the order number.

| Name | Kind | Today | Start | Moment | Conditions | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Afhaalbevestiging | `order_confirmed` | On | On | Order becomes `received`: `place-order`, `settle-payment`, `enter-order` | Once per order. With a payment after the pickup moment: other subject and text, see below | `order:<id>:order_confirmed` | G, T "Bedankt voor je bestelling bij <winkel>. We hebben deze ontvangen en gaan ermee aan de slag.", O, A. Subject "Bestelling #<nr> ontvangen, klaar op <moment>" |
| Afhaalbevestiging, contant betalen | `order_confirmed` | On | On | Same | Way of paying is `cash` | Same | Same, with "Te betalen bij afhalen" in the totals |
| Afhaalbevestiging met korting | `order_confirmed` | On | On | Same | Coupon, points or package discount on the order | Same | Same, with each discount in the facts and totals |
| Afhaalherinnering | `order_reminder` | On | On | Job `reminders`, every 5 minutes | Pickup within 4 hours; placed at least 6 hours before pickup; state `received`, `preparing` or `ready` | `order:<id>:order_reminder:<last move of more than 4 hours ahead, or first>` | G, T "Een korte herinnering aan je afhaalmoment van vandaag. We laten het je weten zodra je bestelling klaarstaat.", O. Subject "Vandaag <tijd> → bestelling #<nr> ophalen" |
| Klaar om op te halen | `order_ready` | On | On | `make-ready` | State is still `ready` | `order:<id>:order_ready` | G, T "Goed nieuws: je bestelling staat klaar om opgehaald te worden.", R, O, A |
| Geannuleerd | `order_cancelled` | On | On | Order becomes `cancelled` | The order had been received | `order:<id>:order_cancelled` | G, T "Je bestelling <nr> is geannuleerd. Heb je vragen? Neem dan contact met ons op, we helpen je graag verder.", O |
| Geannuleerd, niet betaald | `order_unpaid` | On | On | `expire-hold`, or a cancel while the order is not paid | Not when the same attempt already gave this mail, so the final cancel is silent (M18) | `order:<id>:order_unpaid:<attempt>` | G, T "Omdat de betaling niet is gelukt, hebben we bestelling <nr> geannuleerd. Er is niets afgeschreven.", R, link to pay again while the time is free, O. Title "Je betaling is niet gelukt" |
| Beoordeling vragen | `review_request` | On | On | Job `review-requests`, 11:00 | See "Review requests" | `order:<id>:review_request`; asked again by hand after the pause: with the moment of the earlier mail behind it | G, T, D per dish with a link (at most 5), T and B to Google when that link is set, R, S with the stop link |
| Bestelling ontvangen | `order_received_short` | Off | Off | Order becomes `received` | Only when `order_confirmed` is off, so never two | `order:<id>:order_received_short` | G, T "We hebben je bestelling #<nr> ontvangen en verwerken deze nu.", O, A |
| Bestelling afgerond | `order_finished` | Off | Off | `hand-over` | | `order:<id>:order_finished` | G, T "We hebben je bestelling verwerkt.", O, A |
| Geannuleerd, standaard | `order_cancelled_short` | Off | Off | Order becomes `cancelled` | Only when `order_cancelled` is off | `order:<id>:order_cancelled_short` | T "We laten je weten dat je bestelling #<nr> is geannuleerd.", O |
| In de wacht | `order_on_hold` | On | On | `settle-payment` reads `pending` at Mollie: the customer has done their part and the bank has not confirmed yet | State is `waiting_for_payment` | `order:<id>:order_on_hold:<attempt>` | G, T "We hebben je bestelling ontvangen en verwerken deze zodra de betaling is bevestigd.", O |
| Betaling mislukt | `payment_failed` | On | On | `settle-payment` reads `failed` at Mollie | The hold still runs, no other attempt is open or paid | `order:<id>:payment_failed:<attempt>` | G, T "Helaas is de betaling voor je bestelling mislukt. Probeer het opnieuw via onderstaande knop.", B "Bestelling betalen", O |
| Betaallink | `payment_link` | On | On | `enter-order` or `change-order` with an amount to pay online; "send again" | There is an open amount | `order:<id>:payment_link:<attempt>` | G, T "Er is een bestelling voor je aangemaakt. Betaal via onderstaande link wanneer je er klaar voor bent:", or after a change "Je bestelling is gewijzigd. Betaal het verschil via onderstaande link of bij het afhalen:", B, O |
| Bestelgegevens, betaald | `order_details` | Off by itself, sent by hand | The same: off, and a person who sends it by hand goes past the switch | "Send again", or the owner ticks "stuur de klant de nieuwe gegevens" at a change | | `order:<id>:order_details:<change>`, or `again` | G, T "Hier zijn de details van je bestelling van <datum>:", O, A |
| Terugbetaald | `order_refunded` | On | On | `shop.refund.changed`: Mollie accepted the refund, or the owner recorded it by hand | Everything is refunded, and the refund belongs to the order | `order:<id>:order_refunded:<refund>` | G, T "Je bestelling is terugbetaald. Hieronder vind je de details.", O with crossed-out amounts, "De bon van je terugbetaling staat bij je bestelling zodra hij klaar is." with the link to the private order page |
| Gedeeltelijk terugbetaald | `order_part_refunded` | On | On | Same | A part is refunded. Also when an order became cheaper and the difference goes back: then T "Je bestelling is gewijzigd. Het verschil van <bedrag> gaat naar je terug." Not for a payment that was sent back by itself: that has `payment_returned` | `order:<id>:order_part_refunded:<refund>` | G, T "Je bestelling is gedeeltelijk terugbetaald. Hieronder vind je de details.", O as above, the same line about the receipt |
| Notitie bij bestelling | `order_note` | On | On | Staff send a note to the customer | The note is marked "visible to the customer" | `order:<id>:order_note:<note>` | G, T "Er is een notitie toegevoegd aan je bestelling:", Q, O |
| Kassabon | `receipt` | Off | Off | `hand-over`; by hand always possible | A `document` exists | `order:<id>:receipt:<document>` | G, T "Dit heb je bij ons gekocht:", O with VAT per rate, shop details, B "Bon bekijken" |
| Kassabon, terugbetaald | `receipt_refunded` | Off | Off | Refund receipt is made; by hand always possible | Everything is refunded | `order:<id>:receipt_refunded:<document>` | T "Je bestelling bij <winkel> is terugbetaald.", then as `receipt` |

The text for a payment after the pickup moment, as now: subject "Bestelling #<nr> betaald, bel ons voor een nieuw afhaalmoment", text "Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op <telefoon>, dan spreken we een nieuw moment af."

A pay link and an order link go to the private page with its key, never to an address with a name or email address in it. The link "Bestel dit opnieuw" does the same (FR-029).

### B. Accounts

Heading in coverage.md: "To customers (34)". Receiver: the address of the account, unless named otherwise. The daily limits of these mails stay (inventory, "Limits on attempts"); P03 keeps them, and P14 asks before it queues.

| Name | Kind | Today | Start | Moment | Conditions | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Wachtwoord gewijzigd | `password_changed` | On | On | A customer changed or reset the password | | `account:password_changed:<change>` | G, T "Het wachtwoord van je account bij <winkel> is gewijzigd.", T "Was jij dit niet? Neem dan meteen contact met ons op." |
| E-mailadres gewijzigd | `email_changed` | On, not after our own confirm link | On | The address was changed by staff (`correct-customer`, P21) or put back after "Dit was ik niet" (`undo-email-change`, P14) | To the old address. After the customer's own change the old address already had `email_change_notice` | `account:email_changed:<change>` | G, T "Het e-mailadres van je account is gewijzigd.", T with whom to contact |
| Nieuw account, wachtwoord instellen | `account_created_set_password` | On | On | `correct-customer` makes an account without a password (P21) | An order that makes an account sends `sign_in_link_checkout` | `account:account_created_set_password:<customer>` | G, T "Bedankt voor het aanmaken van een account op <winkel>.", B "Stel je wachtwoord in", link to the account |
| Nieuw account, eigen wachtwoord | `account_created` | On | On | A customer registers with a password | | `account:account_created:<customer>` | G, T as above, link to the account |
| Nieuw wachtwoord | `password_reset` | On | On | A customer asks for a new password (`one_time_link` of the kind `set_password`, P14) | | `account:password_reset:<link>` | G, T "Er is een aanvraag gedaan voor een nieuw wachtwoord voor je account op <winkel>.", B "Wachtwoord opnieuw instellen", S with 24 hours |
| E-mailadres bevestigen | `email_confirm` | On | On | A customer asks to add earlier guest orders with an address that is not confirmed yet | | `account:email_confirm:<link>` | G, T "Zodra je bevestigt dat <adres> jouw e-mailadres is, koppelen we eerdere bestellingen aan je account.", B "E-mailadres bevestigen", S |
| Inloglink | `sign_in_link` | On | On | A customer asks for a link | The account exists | `account:sign_in_link:<link>` | T "Klik op de knop hieronder om in te loggen op je account bij <winkel>.", B "Inloggen", S "Deze link verloopt over 15 minuten en werkt eenmalig." |
| Nieuw e-mailadres bevestigen | `email_change_confirm` | On | On | A customer fills in a new address | To the new address | `account:email_change_confirm:<link>` | T "... Tot die tijd blijft je oude adres gelden.", B "E-mailadres bevestigen", S with 60 minutes |
| E-mailadres wijzigen: melding aan het oude adres | `email_change_notice` | On | On | Same moment | To the old address. When this mail cannot be saved, the change does not start, as now | `account:email_change_notice:<link>` | T "Er is gevraagd om het e-mailadres van je account ... te wijzigen in <adres>. Was jij dit? Dan hoef je niets te doen.", B "Dit was ik niet", S with 7 days |
| Inloglink na afrekenen (no screen of today starts it; it is built) | `sign_in_link_checkout` | On, but nothing starts it | On | `make-account-from-order` (P14) at `shop.order.received`, for an order with the mark "wants an account" | Only when the address had no account yet | `account:sign_in_link_checkout:<link>` | T "Welkom! We hebben een account voor je aangemaakt. Klik op de knop hieronder om in te loggen.", B, S with 15 minutes |

Heading in coverage.md: "Also sent today, missing in the test list (3)". The first of the three:

| Name | Kind | Today | Start | Moment | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- | --- |
| Maak je account aan (`MagicLinkPurpose::NewAccount`) | `sign_in_link_new` | On | On | A link is asked for an address without an account | `account:sign_in_link_new:<link>` | T "Welkom! Klik op de knop hieronder om je account aan te maken. Je bent dan meteen ingelogd.", B "Account aanmaken", S with 15 minutes and the privacy page |

### C. Newsletter

Heading in coverage.md: "To customers (34)".

| Name | Kind | Today | Start | Moment | Conditions | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Nieuwsbrief: aanmelding bevestigen (live verstuurt Brevo deze) | `newsletter_confirm` | On, sent by Brevo | On, sent by Brevo | P22 asks Brevo for the double sign-up | The address is not signed up yet | At Brevo; P22 keeps `newsletter_signup` | T "Leuk dat je onze nieuwsbrief wilt ontvangen! Klik op de knop om je aanmelding te bevestigen.", B "Ja, meld me aan", S "Heb je dit niet aangevraagd? Dan hoef je niets te doen." |

This part makes the design and the file that Brevo stores as its template, with Brevo's own link in the button, as the command `newsletter template` does today. P22 puts it in Brevo.

### D. Mails that WordPress sent to people with an account

Heading in coverage.md: "To customers (34)". WordPress sends these mainly to staff, because customers use the shop's own pages. In the new shop staff are Medusa users.

| Name | What happens | Kind | Today | Start | Receiver and moment | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- | --- | --- |
| WordPress: inloggegevens | Replaced | `staff_invite` | On | On | A new staff member; `invite-staff` of P28 queues it together with Medusa's invitation, and again with a new link | `account:staff_invite:<invite>` | G, T "Je bent uitgenodigd voor het dashboard van <winkel>.", B "Account maken", S that a second step is needed |
| WordPress: nieuw wachtwoord | Replaced. For customers it is `password_reset` | `staff_password_reset` | On | On | A staff member; `auth.password_reset` for a user | `account:staff_password_reset:<link>` | As `password_reset`, to the staff address |
| WordPress: nieuw e-mailadres bevestigen | Replaced. For customers it is `email_change_confirm` | `staff_email_confirm` | On | On | The new address of a staff member; `auth.verification_requested` for a user, started by `save-staff` | `account:staff_email_confirm:<request>` | T "Bevestig dit e-mailadres voor je medewerkersaccount.", B |

The second of "Also sent today, missing in the test list (3)", for staff who ask a customer's sign-in link:

| Name | Kind | Today | Start | Moment | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- | --- |
| Inloggen op je account (`MagicLink::explainToStaff`) | `sign_in_link_staff` | On | On | A sign-in link is asked for the address of a staff member who has no customer account | `account:sign_in_link_staff:<request>` | T "Je vroeg een inloglink aan. Voor een medewerkersaccount werkt die link niet. Log in met je wachtwoord.", B "Naar inloggen" |

### E. To the shop's mailbox

Heading in coverage.md: "To the shop's mailbox (16)". Receiver: the address for shop alerts in the settings. Every mail has a button to the right page of the dashboard. A mail about an order has the customer's address as reply address when there is one.

| Name | Kind | Today | Start | Moment | Conditions | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nieuwe bestelling | `shop_order_new` | On | On | Order becomes `received` | | `alert:order_new:<order>:received:mailbox` | T "Je hebt een nieuwe bestelling ontvangen van <naam>:", O with source and payment number, A |
| bestelling geannuleerd | `shop_order_cancelled` | On | On | Order becomes `cancelled`, or the hold ends | Once per cancellation. An ended hold and the cancel that follows it are one; an order that is paid after that and cancelled later gives a second mail | `alert:order_cancelled:<order>:<request to cancel, or never_received>:mailbox` | T "Bestelling van <naam> is geannuleerd. Klik hieronder voor meer details.", O, A |
| bestelling mislukt | `shop_order_failed` | On | On | Mollie says `failed` while the hold still runs | Not when the hold ends: then only `shop_order_cancelled` goes out | `alert:order_failed:<order>:<attempt>:mailbox` | T "Betaling voor de bestelling van <naam> is mislukt. Klik hieronder voor meer details.", O, A |
| nieuw beheeradres bevestigen | `shop_mailbox_confirm` | On | On | The owner fills in another address for shop alerts | To the new address; the old one counts until it is confirmed | `alert:mailbox_confirm:shop:<link>:mailbox` | T, B "Bevestigen", S |
| beheeradres gewijzigd | `shop_mailbox_changed` | On | On | The new address is confirmed | To the old address | `alert:mailbox_changed:shop:<link>:mailbox` | T "Meldingen van de winkel gaan vanaf nu naar <adres>." |
| nieuw account | `shop_account_new` | On | On | A customer account is made | Not for moved accounts | `alert:account_new:<customer>:created:mailbox` | W name, email, registered on; B "Klant bekijken" |
| terugbetaling mislukt | `shop_refund_failed` | On | On | A refund is refused, has no answer for 20 minutes, or Mollie fails it later | | `alert:refund_failed:<order>:<refund>:mailbox` | T, W amount and reason, B "Bestelling bekijken en handmatig terugbetalen" |
| nieuwsbrief-afmelding verwerken | `shop_opt_out_failed` | On | On | P22: an opt-out did not reach Brevo | After 1 day, and after its last try | `alert:opt_out_failed:<customer>:<opt-out>:mailbox` | T which address must be removed at Brevo, B |
| lage voorraad | `shop_stock_low` | On, from 2 left. No dish has a stock number now | On | Stock falls to `ordering.lowStockAt` | The dish or choice has a stock number | `alert:stock_low:<variant>:<change>:mailbox` | D with the number left, B "Gerecht bekijken" |
| uitverkocht | `shop_stock_out` | On, at 0 | On | Stock becomes 0 | Same | `alert:stock_out:<variant>:<change>:mailbox` | D, T "Zet het product ook uit op Thuisbezorgd.", B |
| nabestelling | `shop_stock_below` | On, no switch | On | An order took more than there was, such as after a late payment (M19) | Same | `alert:stock_below:<variant>:<order>:mailbox` | D with number and order, B |
| betaalmethode ingeschakeld | `shop_payment_way_on` | On | On | `save-settings` switches a way of paying on in `ordering` | | `alert:payment_way_on:<way>:<version of the setting>:mailbox` | T "De betaalmethode <naam> is zojuist ingeschakeld. Heb jij dit niet gedaan? Log dan in en zet hem uit.", B |
| Mino Punten-boeking mislukt | `shop_points_failed` | On | On | A points entry cannot be written | | `alert:points_failed:<order>:<cause>:mailbox` | T, W with the cause, B "Bestelling en puntensaldo controleren" |
| Mino Punten-saldo onvoldoende | `shop_points_short` | On | On | Fewer points than the order needs | Again only when the shortage changes | `alert:points_short:<order>:<shortage>:mailbox` | T, W "nodig <a> punten, beschikbaar <b> punten", B |
| negatief Mino Punten-saldo | `shop_points_negative` | On | On | A balance goes below zero | | `alert:points_negative:<customer>:<entry>:mailbox` | T, W, B |
| Mino Punten-boeking overgeslagen | `shop_points_skipped` | On | On | The lock of the customer was not free in time | | `alert:points_skipped:<order>:<cause>:mailbox` | T, W, B |

### F. Forms

Heading in coverage.md: "Per form (catering, contact, newsletter)". Requests and limits are P22's; it queues these.

| Name | Form | Kind | Today | Start | Receiver and conditions | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- | --- | --- |
| confirmation to the sender | Contact | `form_receipt` | On | On | The sender; not when doubtful; once per address per day | `request:<id>:form_receipt` | T "Hallo,", T "Bedankt voor je bericht aan <winkel>. We hebben het goed ontvangen en nemen zo snel mogelijk contact met je op.", T with the greeting |
| confirmation to the sender | Catering | `form_receipt` | None: the form asks no address, the page says that the shop calls | On | The same mail, when a request has an address. The form asks none (FR-056), so today's behaviour stays | Same | Same |
| confirmation to the sender | Newsletter | `newsletter_confirm` | On, by Brevo | On | See table C | | |
| a message to the shop | Contact, catering | `shop_form_new` | On | On | The shop's mailbox; within the daily limits. Reply address is the sender's | `request:<id>:shop_form_new` | Phone link, W form, sent on, page, every answer; B "Aanvraag bekijken" |
| a message to the shop | Newsletter | `shop_form_newsletter` | None; the code leaves the newsletter out on purpose | Off | The shop's mailbox | `request:<id>:shop_form_newsletter` | Same |
| and a message to the shop when the request is doubtful | Contact, catering | `shop_form_doubtful` | On | On | Same mailbox; within the daily limit for doubtful mail | `request:<id>:shop_form_doubtful` | T "We konden niet automatisch controleren of deze inzending echt is.", what to choose, then as above |
| and a message to the shop when the request is doubtful | Newsletter | `shop_form_newsletter` | None | Off | Same | Same | Same, with that text |

### G. From WordPress, WooCommerce or plugins

Heading in coverage.md: "From WordPress, WooCommerce or plugins (29)". "Ends" means: it is about WordPress itself, which is no longer there. What tells the owner the same thing in the new shop is in the third column.

| Name | Ends or replaced | By what | Kind | Today | Start |
| --- | --- | --- | --- | --- | --- |
| Beheer: WordPress-update mislukt | Ends | A failed release is shown by the release script and Uptime Kuma (P29) | | On, no switch | |
| Beheer: genoemd in een notitie | Ends | WordPress' own notes on a page, for editors. Payload has no such notes, and nobody but the owner edits pages | | On, no switch | |
| Beheer: WooCommerce-rapport klaar | Replaced | Medusa's own notice in the dashboard when an export is ready, on the channel `feed`; reports of P19 are downloaded at once | | On, no switch | On |
| Beheer: WooCommerce-app aangemeld | Ends with the app | A new sign-in of staff is in the action log (P03); Telegram and the dashboard do the app's work | | On, no switch | |
| Beheer: afbeeldingen verkleind | Ends | `next/image` makes sizes when asked, so there is nothing to report | | On, no switch | |
| Beheer: weekoverzicht van de e-mail | Ends as a mail | "Status" shows sent and failed messages of the past 7 days, and a message that keeps failing gives an alert (P04, P28) | | Could not be read; it ends either way | |
| WordPress: gegevens opvragen bevestigen | Replaced | Table H | `privacy_confirm_copy` | On, no switch | On |
| WordPress: gegevens wissen bevestigen | Replaced | Table H | `privacy_confirm_erase` | On, no switch | On |
| WordPress: gegevens klaar | Replaced | Table H | `privacy_copy_ready` | On, no switch | On |
| WordPress: gegevens gewist | Replaced | Table H | `privacy_erased` | On, no switch | On |
| Beheer: gegevensverzoek bevestigd | Replaced | Table H | `shop_privacy_request` | On, no switch | On |
| Beheer: WordPress nieuw account | Replaced | `shop_account_new` in table E. Today's code already stops the double one | `shop_account_new` | Off when our own went out | |
| Beheer: wachtwoord gewijzigd | Replaced | Table H | `shop_password_changed` | On, no switch | On |
| Beheer: nieuwe beoordeling | Replaced | One mail for both review lines: in the new shop every review waits for approval, so there is one moment | `shop_review_new` | On | On |
| Beheer: beoordeling goedkeuren | Replaced | Same | `shop_review_new` | On | On |
| Beheer: plugins bijgewerkt | Ends | There are no plugins; versions change only with a release | | On, for one plugin that updates by itself | |
| Beheer: plugin-update mislukt | Ends | Same | | On, for the same plugin | |
| Beheer: WordPress bijgewerkt | Ends | Same | | On | |
| Beheer: technisch probleem | Replaced | The mail for alerts of the shop itself, see "Alerts to staff"; next to it Sentry for a new error and Uptime Kuma (FR-084, P29) | `shop_technical` | On, no switch | On |
| Kassabon, gedeeltelijk terugbetaald | Replaced | As `receipt_refunded`, with "Je bestelling bij <winkel> is gedeeltelijk terugbetaald." | `receipt_part_refunded` | Off | Off |
| Annulering aangevraagd | Replaced | Table H | `withdrawal_received` | Off | With its button, no switch |
| Beheer: annulering aangevraagd | Replaced | Table H | `shop_withdrawal` | Off | With its button, no switch |
| Verzending aangemaakt | Ends | The shop sends no parcels: pickup only (FR-017), and own delivery is not included in the overall spec. "Klaar om op te halen" is the message for this moment | | Off | |
| Verzending gewijzigd | Ends | Same; a changed time is told by `order_delayed_sms` | | Off | |
| Verzending verwijderd | Ends | Same | | Off | |
| Voorraadmelding bevestigen | Replaced | Table H | `stock_alert_confirm` | Off | Off |
| Voorraadmelding bevestigd | Replaced | Table H | `stock_alert_confirmed` | Off | With `stock_alert_confirm`, no switch |
| Weer op voorraad | Replaced | Table H | `stock_alert_back` | Off | With `stock_alert_confirm`, no switch |
| Beoordeling vragen, van WooCommerce | Replaced | The shop's own request, table A. Two requests for one order would break FR-063 | `review_request` | Off | |

### H. The mails that table G and the requirements ask for

| Kind | Receiver | Moment | Conditions | Key | Blocks and text |
| --- | --- | --- | --- | --- | --- |
| `privacy_confirm_copy` | The person who asks | `POST /privacy` | | `account:privacy_confirm_copy:<link>` | T "Je vroeg om een kopie van je gegevens. Bevestig dat jij dit bent.", B, S |
| `privacy_confirm_erase` | Same | Same | | `account:privacy_confirm_erase:<link>` | T "Je vroeg om je gegevens te wissen. Bevestig dat jij dit bent.", what stays for the tax, B, S |
| `privacy_copy_ready` | Same | `export-person` is done | The link needs the code and expires after 7 days, together with the file (data-model.md) | `account:privacy_copy_ready:<request>` | T, B "Gegevens downloaden", S |
| `privacy_erased` | Same | `erase-person` is done | Saved with the address before it is erased, and removed from our tables after sending | `account:privacy_erased:<request>` | T "Je gegevens zijn gewist.", T what is kept and why |
| `shop_privacy_request` | Shop's mailbox | The person confirmed | | `alert:privacy_request:<request>:confirmed:mailbox` | W what and since when, B "Verzoek bekijken" |
| `shop_password_changed` | Shop's mailbox | A customer or staff member set a new password through a link | As WordPress does now, not for the owner's own | `alert:password_changed:<account>:<change>:mailbox` | T for whom, B |
| `shop_review_new` | Shop's mailbox | P21 raises `review_new` at `shop.review.received` | | `alert:review_new:<review>:received:mailbox` | D, stars, Q with the text, W name and "echte koper", B "Beoordeling bekijken" |
| `withdrawal_received` | Customer | A request to withdraw from the order | The order is the customer's own | `order:<id>:withdrawal_received:<request>` | G, T "We hebben je verzoek om deze bestelling te herroepen ontvangen.", W |
| `shop_withdrawal` | Shop's mailbox | Same | | `alert:withdrawal:<order>:<request>:mailbox` | T, W, a warning when the period is over, B |
| `receipt_part_refunded` | Customer | A receipt for a refund of a part is made; by hand always possible | A `document` exists | `order:<id>:receipt_part_refunded:<document>` | As `receipt` |
| `stock_alert_confirm` | The person who asks | `POST /stock-alerts` | The dish is out of stock and visible | `account:stock_alert_confirm:<link>` | T, D, B "Bevestigen", S |
| `stock_alert_confirmed` | Same | The address is confirmed | | `account:stock_alert_confirmed:<link>` | T, D, S with the stop link |
| `stock_alert_back` | Same | The dish can be ordered again | Confirmed, not stopped, not sent yet | `account:stock_alert_back:<alert>:<moment of confirming>`, so a later wish for the same dish gives a new mail | T, D, B "Gerecht bekijken", S with the stop link |
| `payment_returned` | Customer | A double payment, or one for a cancelled order, is paid back by itself (M3, FR-026) | | `order:<id>:payment_returned:<refund>` | G, T "We kregen een betaling te veel van je. <bedrag> gaat terug naar je rekening.", W |
| `shop_email_by_hand` | Shop's mailbox | An old address could not be put back after "Dit was ik niet" | E-mailadres handmatig terugzetten: the third of "Also sent today, missing in the test list (3)" (`EmailUndo::askStaff`) | `alert:email_by_hand:<customer>:<link>:mailbox` | T, W, B |

**The new texts, written out.** `T` in the tables stands for these sentences.

| Kind | Text |
| --- | --- |
| `privacy_confirm_erase` | "Je vroeg om je gegevens te wissen. Bevestig dat jij dit bent." and "Bedragen en gerechten van je bestellingen moeten we 7 jaar bewaren voor de belasting. Je naam en contactgegevens halen we daar wel uit." |
| `privacy_copy_ready` | "De kopie van je gegevens staat klaar. Je kunt het bestand 7 dagen lang downloaden." |
| `privacy_erased` | "Je gegevens zijn gewist. We bewaren alleen de bedragen en gerechten van je bestellingen, omdat de Belastingdienst dat vraagt. Je naam en contactgegevens staan daar niet meer bij." |
| `stock_alert_confirm` | "Wil je een bericht als dit gerecht er weer is? Bevestig dan je e-mailadres." |
| `stock_alert_confirmed` | "We sturen je een bericht zodra dit gerecht weer te bestellen is." |
| `stock_alert_back` | "Goed nieuws: dit gerecht is weer te bestellen." |
| `shop_mailbox_confirm` | "Dit adres is ingevuld voor meldingen van <winkel>. Bevestig het, dan komen de meldingen voortaan hier binnen." |
| `shop_refund_failed` | "De terugbetaling van <bedrag> voor bestelling #<nr> is niet gelukt. Controleer de bestelling en betaal het bedrag zo nodig zelf terug." |
| `shop_opt_out_failed` | "<adres> heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit na 1 dag nog niet over. De winkel blijft het proberen tot 7 dagen na de afmelding. Kijk of Brevo goed is gekoppeld." After 7 days: "... nam dit niet over. De winkel probeert het niet meer. Haal het adres daar zelf van de lijst." |
| `shop_stock_low` | "Er zijn nog <aantal> stuks van <gerecht>." |
| `shop_stock_below` | "Van <gerecht> zijn er <aantal> te weinig voor bestelling #<nr>. Bel de klant als het niet meer lukt." |
| `shop_points_failed`, `shop_points_skipped` | "De punten van bestelling #<nr> konden niet worden geboekt. Controleer de bestelling en het puntensaldo." |
| `shop_points_short`, `shop_points_negative` | "De klant van bestelling #<nr> heeft te weinig punten.", "Een klant heeft een saldo onder nul." |
| `shop_email_by_hand` | "Een klant klikte op ‘Dit was ik niet’, maar het oude e-mailadres kon niet worden teruggezet. Doe dit zelf bij de klant." |
| `shop_payment_outside` | "Bij Mollie is <bedrag> teruggehaald of terugbetaald voor bestelling #<nr>, buiten het dashboard om. De bestelling houdt haar status." |
| `shop_payment_late`, `shop_payment_check` | "Er kwam een betaling binnen voor bestelling #<nr> die niet vanzelf past.", with what to do as in the chat (P17) |
| `shop_technical`, `shop_setup_problem`, `shop_telegram`, `shop_message_failed` | Title and text of the same alert in the chat (P17), so both say the same |
| `shop_withdrawal`, `withdrawal_received` | As in `admin-order-withdrawal-requested.twig` and its customer mail today |

**Why a person gets a mail.** Order and account mails follow from what the person did. A review request says so in its last line and has a stop link. A stock alert and the newsletter come only after confirming. No link in a mail holds an email address, name or phone number: only a number with a key or a code.

### SMS

Start: on, as the switch is today. They go out as soon as there is a key of Bird; until then SMS is off (C45). The number of the customer is needed at every order (FR-017). An SMS follows its own switch only, never the one of the mail beside it, and the other way round.

| Kind | Line in coverage.md | For | Moment | Key | Text |
| --- | --- | --- | --- | --- | --- |
| `order_ready_sms` | By SMS: order ready | Every customer | `make-ready` | `order:<id>:order_ready_sms` | "Hallo <naam>! Je bestelling <nr> bij <winkel> staat klaar om opgehaald te worden." |
| `order_delayed_sms` | By SMS: order delayed | Every customer | `delay-order` | `order:<id>:order_delayed_sms:<delay>` | "Hallo <naam>! Je bestelling <nr> bij <winkel> is iets later klaar. Nieuwe afhaaltijd: <tijd>. Sorry voor het wachten!" |
| `order_confirmed_sms` | By SMS: for a guest without email also the confirmation with a link | Customer without a usable address | As `order_confirmed` | `order:<id>:order_confirmed_sms` | "Hallo <naam>! Bestelling <nr> bij <winkel> is ontvangen. Afhalen: <moment>. Bekijk je bestelling: <link>" |
| `order_cancelled_sms` | By SMS: and a cancellation | Same | As `order_cancelled` and `order_unpaid` | `order:<id>:order_cancelled_sms`, or with `<attempt>` | "Hallo <naam>! Bestelling <nr> bij <winkel> is geannuleerd. Vragen? Bel <telefoon>.", or "Bestelling <nr> is geannuleerd, want de betaling is niet gelukt. Er is niets afgeschreven." |
| `order_note_sms` | Send an order mail again, or a note to the customer | Same, when staff send a note | As `order_note` | `order:<id>:order_note_sms:<note>` | "Bericht van <winkel> over bestelling <nr>: <tekst>" |

The confirmation after a late payment has its own SMS text: "Je betaling voor bestelling <nr> is binnen, maar je afhaalmoment was al voorbij. Bel ons op <telefoon>." Letters outside the simple SMS set make a part shorter (70 instead of 160), so texts use only simple letters, and a test counts the parts.

The delay has no mail today and gets none: the SMS goes to everyone. When it cannot be sent, staff read "bel de klant".

## Alerts to staff

Each alert of the inventory can go to three places. P17 writes the Telegram text and finishes those lines; this part writes the mail. The start values are today's, so the mailbox does not suddenly get a mail per order that is due.

| Alert (inventory, "Alerts to staff") | Chat at the start | Mail at the start | Mail kind |
| --- | --- | --- | --- |
| New order, and order cancelled or failed | On | On | Table E |
| Order due in 60 minutes, or overdue (`order_due`, `order_overdue`) | On | Off | `shop_order_due` |
| Automatic refund failed | On | On | Table E |
| Chargeback, or a refund made outside the shop (`chargeback`, `outside_refund`) | On | On, new | `shop_payment_outside` |
| SMS failed: call the customer (`sms_failed`) | On | Off | `shop_sms_failed` |
| Payment arrived late for a pickup time that is full or impossible (`late_payment`) | On | Off | `shop_payment_late` |
| Online payment on a cash, paid or cancelled order, or with another amount (`paid_online_after_all`, `payment_sent_back`, `payment_check`) | On | Off | `shop_payment_check` |
| Dish sold out or low in stock; dish sold below its stock | On. Today only "sold out" is in the chat | On | Table E |
| Points booking failed, skipped or short, or a negative balance | On | On | Table E |
| Welcome offer used a second time (as a note on the order) (`welcome_twice`) | As a note on the order, as now | Off | `shop_welcome_twice` |
| New form request, and new review to approve | On. Today reviews are not in the chat | On | Tables F and H |
| Telegram bot removed or blocked, or made administrator; Telegram group with a new number (`bot_removed`, `bot_blocked`, `bot_promoted`, `chat_renumbered`) | On, in the other chats | On, because a broken chat cannot report itself | `shop_telegram` |
| New customer account | Off | On | Table E |
| Newsletter opt-out that did not reach Brevo | Off | On | Table E |
| Email address that must be put back by hand | Off | On | Table H |
| Dish without a VAT rate, preorder dish without a stock limit, keys that cannot be read (`dish_no_vat`, `preorder_no_limit`, `keys_unreadable`) | On | On, new | `shop_setup_problem` |
| A message that keeps failing (FR-064) | On | On, when it was not a mail itself | `shop_message_failed` |

These have no line in the inventory. The contract names them, and they are built the same way:

| Alert | Chat at the start | Mail at the start | Mail kind |
| --- | --- | --- | --- |
| `password_changed` | Off | On | `shop_password_changed` |
| `privacy_request` | Off | On | `shop_privacy_request` |
| `withdrawal` | With its button, no switch | With its button, no switch | `shop_withdrawal` |
| `mailbox_confirm`, `mailbox_changed` | Off | On | `shop_mailbox_confirm`, `shop_mailbox_changed` |
| `payment_way_on` | Off | On | `shop_payment_way_on` |
| `ordering_still_off` | On | On | `shop_setup_problem` |
| `choice_stock_wrong`, `search_refresh_refused`, `google_failed`, `figures_differ`, `erase_failed`, `job_failed`, `backup_late`, `restore_check` | On; `figures_differ` and `erase_failed` only owners' chats | On | `shop_technical` |

All of them use one template with title, text, rows and one button, as `admin-alert.twig` does today. Key: `alert:<kind>:<subject>:<id of the event>:<place>`; `raiseAlert` adds the place, for a mail `mailbox`. The keys in tables E and H that start with `alert:` end that way too. Who raises each alert is in the contract, "Alerts to staff".

## Who queues what

A part that makes the change also queues the message, in the same workflow. This part gives the kind, the schema of its values and its text, all in P20-T001, which is merged early for that reason.

| Part | Queues |
| --- | --- |
| P02 | `order_confirmed`, `order_received_short`, `order_ready`, `order_cancelled`, `order_cancelled_short`, `order_finished`, `order_unpaid`, `order_on_hold`, `payment_failed`, `payment_link`, `payment_returned`, `order_details` after a change, and the SMS of an order. It raises the alerts about orders, payments, refunds and stock, about points together with P21, and `welcome_twice` |
| P14 | Table B, except what P21 queues; `sign_in_link_staff`, `privacy_confirm_copy`, `privacy_confirm_erase`; the alerts `account_new`, `password_changed`, `email_by_hand`, `privacy_request` |
| P21 | `email_changed` after a correction, `account_created_set_password`, `privacy_copy_ready`, `privacy_erased`; the alerts `review_new`, `erase_failed` and, with P02, those about points |
| P22 | Table F, `newsletter_confirm` at Brevo; the alerts `request_new` and `opt_out_failed` |
| P13 | `withdrawal_received`; the alerts `withdrawal` and `ordering_still_off` |
| P18 | `receipt`, `receipt_refunded`, `receipt_part_refunded`, when the document is made |
| P28 | `staff_invite`; the alert `payment_way_on` |
| P11 | `stock_alert_confirm` |
| P20 | `order_reminder`, `order_refunded` and `order_part_refunded` (listener on `shop.refund.changed`), `order_note` and `order_note_sms`, `review_request`, `stock_alert_confirmed`, `stock_alert_back`, `staff_password_reset`, `staff_email_confirm`, everything that staff send again; the alerts `mailbox_confirm` and `mailbox_changed` |

`save-settings` of P03 starts `change-mailbox` of this part when the mailbox changes.

## Reminder

Job `reminders`, every 5 minutes, through `defineJob`, starts `send-reminders`. It takes orders whose pickup starts within 4 hours and has not started, in the state `received`, `preparing` or `ready`, that were placed at least 6 hours before that start. The unique key does the rest. When an order is moved to a moment more than 4 hours away, the key gets the number of that move, so a new reminder follows; a delay by the kitchen keeps the key. This is today's rule (`PickupReminderCommand`, `SlotRescheduler`). A customer with a refusal of the kind `reminder` gets none.

## Review requests

At `shop.order.picked_up` the workflow `plan-review-request` plans a row in `review_request`: end of the pickup time plus the waiting time of the settings. The job `review-requests` of 11:00 starts `send-review-requests`. It takes rows that became due in the past 7 days, and checks again:

| Check, in this order | Result when not met | Final |
| --- | --- | --- |
| Picked up | Not picked up | No |
| Has an address that is not blocked | No address | Yes |
| Not handed over together with others (`order_record`, written by `hand-over` for several orders at once, as `_mino_bulk_closed` today) | Closed in bulk | Yes |
| Saw the notice at the checkout and did not object | No consent | Yes |
| No refusal for this address, also from the old shop | Stopped | Yes |
| At least one dish that can be reviewed, or a Google link | Nothing to ask | No |
| Not asked within the pause (30 days at the start) | Asked recently | No |

A step that the owner puts back removes the plan; the next pickup plans it again. A result that is final is written once. The others are looked at again until the 7 days are over. Two orders of the same address on one day: the second sees the first, because each is done under a lock on the address. When the waiting time is set to 7 days or more, the settings refuse it, because then nobody would ever qualify. The staff text per result stays as in `ReviewRequestOutcome`, for `/reviews` and the dashboard.

**Dishes**: at most 5 different ones, only visible dishes. The link goes to the dish page at the reviews, with `utm_source=review_request` and `utm_medium=email`, and a key that marks the review as a real buyer's (FR-006).

**Stopping.** The mail has `List-Unsubscribe` with `/api/afmelden?...` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. A `POST` there stops at once, without a page. The visible link goes to `/afmelden/`, which asks once with one button and then says "Je bent afgemeld", because mail programs open links by themselves and a `GET` must change nothing. Old links with `mino_review_optout` and `key` go the same way, for `GET` and `POST`. Both go through `POST /refusals` to `refuse-messages`, which writes `message_refusal` and a note on the order.

The request uses Lettermint's `broadcast` route, because it is not needed for the order. On a `transactional` route one complaint would block all mail on that route, also at Lettermint. Our own rule stays stricter: an address that complains gets no more mail (FR-065).

## Stock alerts

Off at the start, as now. P11 makes the form and `POST /stock-alerts`, which saves address and dish and queues the confirm mail of this part. This part makes the confirming page and the rest. After confirming, `dish-changed.ts` listens to `shop.dish.changed` and starts `send-stock-alerts`, which sends `stock_alert_back` once when the dish can be ordered again. `POST /stock-alerts/confirm` starts `confirm-stock-alert`, and `POST /stock-alerts/stop` starts `stop-stock-alert`; both take the code of the mail from the page `/voorraadmelding/` and its one button. While `stock_alert_confirm` is off, the form is not shown and the addresses refuse.

## Sending again and notes

`POST /orders/:id/messages` with the kind or a note. Staff see only kinds that fit the present state:

| State | Can be sent |
| --- | --- |
| Waiting for payment | `payment_link` |
| Payment expired | `order_unpaid` |
| Received, preparing | `order_confirmed`, `order_details`; `payment_link` for an online order with an open amount |
| Ready | `order_ready`, `order_details` |
| Picked up, not picked up | `order_details`, and the receipts that exist |
| Cancelled, or with a refund | `order_cancelled`, or `order_unpaid` for an order that was never received; the refund mail and the refund receipt that belong to it |

A press has its own action number, so a double click sends once and a second press sends again. A kind that is switched off can still be sent by hand. Sending is logged as `order.mail` with the result. Without a usable address the SMS of that kind is offered when there is one; otherwise the button says "geen e-mailadres". The history of the order shows each message with kind, channel, time and result, and never the text of a sign-in link.

## Safety net per event

Medusa tries a failed listener again (L009), but not for ever. As in the [contract](../001-nextjs-shop/contracts/events-and-messages.md#when-a-listener-fails):

| Event | Found again by |
| --- | --- |
| `shop.refund.changed`, refund mails | The job `reminders` also looks at refunds of the last 7 days that Mollie accepted or that were recorded by hand, without their mail |
| `shop.order.picked_up`, planning a review request | The job `review-requests` first plans every order that was picked up in the last 7 days and has no row |
| `shop.dish.changed`, stock alert | The job `reminders` also looks at confirmed stock alerts that are not sent, of dishes that can be ordered |
| `auth.password_reset`, `auth.verification_requested` for staff | Nothing: the person sees no mail and asks again |

Each start uses the same key as the listener, so a message never goes out twice. Orders from before the switch are left alone, except the reminder of an order that is still to come.

## Switches

The setting `messages` has one switch per kind, in the groups "Bestellingen", "Account", "Sms" and "Meldingen aan de winkel", with the Dutch label of the registry. Every kind can be switched off (FR-062). For a kind that something else needs, the page asks once more and says what stops working: the links that somebody asks for (`sign_in_link` and its variants, `password_reset`, `email_confirm`, `email_change_confirm`, `staff_*`, `privacy_*`, `stock_alert_confirm`), the notice to an old address (`email_change_notice`), and `shop_mailbox_confirm`. While such a kind is off, `queueMessage` answers `off` and the page that asked says that the link cannot be sent now, never that it was sent.

## Seeing and testing

| Command | Does |
| --- | --- |
| `bun run mails` | Shows every mail, light and dark, HTML and text, every SMS and every Telegram text, with invented data |
| `mails list`, `mails send to=<address> [only=<kinds>] [order=<number>]`, `mails export`, through the command runner of P28 | `list` shows the names, `export` writes the mails to files. `send` sends each one to one address, one per second, with "[Test 07]" in front of the subject. From the local shop the logo and photos go along in the mail itself, because a mail program cannot open a local address, as now. It goes past `message` and past the switches, uses example links that do nothing, and refuses an address that is not of staff |

The names in `mails list` are today's names, so the owner can lay both lists next to each other. A test compares this list with the registry: a kind without invented data stops it.

## Mailbox (FR-066)

Every mail has the shop's name and address as sender, and the shop's own mailbox as reply address, except mails to the shop about a customer: there the reply address is the customer's. The mailbox stays where it is and its own records do not change (C17). Setting the sender records at the domain is step 2 of [switch-plan.md](../001-nextjs-shop/switch-plan.md), on the owner's word. This part writes the list of what must be there and what is checked: an answer to a mail of each group arrives in the mailbox before, during and after the switch.

## Own code, and why

| Own code | Reason |
| --- | --- |
| Texts and layout | They are this shop's; react-email gives only the parts |
| Conditions of reminder and review request | Medusa's guide has a fixed time after a cart; ours depends on pickup, notice, refusal and pause |
| Stop page and address | Lettermint's own page stops all mail of a route and does not know our refusals |
| Section "Berichten" on the order | Medusa shows a notification without a way to send it again for our kinds |

## How faults are handled

| Fault | Handling |
| --- | --- |
| A value is missing | The schema stops it when it is queued, never halfway a mail |
| A photo cannot be loaded | The mail has the name as text; width and height are fixed, so nothing moves |
| A mail is longer than 100 kB, where Gmail cuts it off | Photos are links, styles are short, and a test measures the longest invented order |
| The order changed after queuing | The mail shows the order at the moment of the event, and links to the private page for the present state |
| Clock change on the day of pickup | Times are made with the shop's time zone |

## Constitution and constraints

| Rule | Where kept |
| --- | --- |
| C1, C34 | Tables A to H: every name has a row, every start value follows today |
| C2 to C4 | "What is used first", "Own code"; no new package |
| C5 | Stop page and form from shadcn; mails cannot use shadcn (technical-direction.md), but use the same Tailwind theme |
| C6, C7 | Tests are written in the tasks, not run |
| C11, C27 | Today's design in Tailwind, "je", no red |
| C17, C18, C35 | "Mailbox", SMS table, Bird through P04 |
| C19 | `payment_link` after entering or changing: only from the owner's workflows |
| C21 | "Review requests" |
| C25 | One section inside Medusa's order page |
| C33 | `payment_returned` |
| M12, M18 | Keys per event; one mail when a hold ends, none at the final cancel |

## Not proven yet

| Point | Checked in | If it fails |
| --- | --- | --- |
| How each mail looks in Gmail, Outlook and Apple Mail, light and dark | Final round, "Every mail on a phone", with the test command | The layout is adjusted in one file |
| Stop button of Gmail with our own header | Final round | Only `/api/afmelden` changes |

## Settled in the contracts

| Point | Answer |
| --- | --- |
| Keys per kind and per place of an alert | [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md#messages) |
| The list of kinds | The same file, "Every message" and "Alerts to staff". This plan holds text, moment, conditions and start value |
| State `pending` at Mollie; the link kind `shop_mailbox` | [data-model.md](../001-nextjs-shop/data-model.md), `mollie_payment` and `one_time_link` |
| `/api/afmelden`, the old stop link for `POST`, `/afmelden/`, `/voorraadmelding/` | [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md) |
| `/stock-alerts/confirm`, `/stock-alerts/stop`, `/refusals`, `/orders/:id/withdraw` | [store-api.md](../001-nextjs-shop/contracts/store-api.md). P13 builds the last one |
| The page for the link in `shop_mailbox_confirm`: `/winkelmail/`, with `POST /mailbox/confirm` | [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md#addresses-for-visitors) and [store-api.md](../001-nextjs-shop/contracts/store-api.md) |
