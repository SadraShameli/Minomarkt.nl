# Tasks: P28 Settings and Status

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths without a folder in front are under `shop/apps/medusa/src/`. "Lines" of the settings name the group; every line of that group stands by its exact name in the table of the same name in [plan.md](plan.md), "Every setting", and is part of the task. `[P]` can run side by side with the other tasks whose waits are done. The part waits for P03 and P04. Tests are written and not run.

## Group A: Frame of the settings

- [ ] **P28-T001** **Rules and texts.** `api/rules/settings.ts`, `admin/i18n/settings.ts` (both made empty by P03). Every address of this part with its role, action and limit; the Dutch names of groups, actions and results.
  - Lines: FR-039
  - Waits for: P03
  - Done when: a staff member is refused on every address of this part except the messages of the status page
- [ ] **P28-T002** **Parts of a form.** `admin/components/settings/settings-form.tsx`, `key-field.tsx`, `list-field.tsx`, `versions.tsx`, `photo-field.tsx`, `settings-form.test.tsx`.
  - Lines: FR-039
  - Waits for: P28-T001
  - Done when: a group needs only its fields; wrong values show at the field; a key shows "ingesteld", "niet ingesteld" or "kan niet worden gelezen"; `changed_meanwhile` keeps what was typed; an earlier version can be seen and put back
- [ ] **P28-T003** **Pages.** `admin/routes/settings/winkel/page.tsx`, `admin/routes/settings/winkel/[group]/page.tsx`. The list of groups with one sentence each, a row to Payload for the page settings, and the state of ordering on top.
  - Lines: FR-039; "Shop, company, opening hours, services and pages": Pagina Over ons (the row that opens Payload's `page-links`)
  - Waits for: P28-T002
  - Done when: every group opens at its own address, and a page of Payload opens from the row
- [ ] **P28-T004** **Checks and what follows a save.** `workflows/settings/check-settings.ts`, `after-settings.ts`, `subscribers/settings/refresh-site.ts`, `check-settings.test.ts`, `after-settings.test.ts`.
  - Lines: FR-039
  - Waits for: P28-T001
  - Done when: the tests cover orders outside new hours, a code that does not exist, a new webhook secret, a new bot key, a new search key, and a save that changes nothing and therefore starts nothing

## Group B: The groups

Each task makes one file in `admin/components/settings/groups/`, with its checks and a test next to it.

- [ ] **P28-T005** [P] **Company.** `company.tsx`, `company.test.tsx`.
  - Lines: table "Shop, company, opening hours, services and pages": Branding, Company Info, Contact, Phone, Email, KvK, VAT, Address, Postcode, City, Locality, Latitude, Longitude, Socials, Social URL
  - Waits for: P28-T003, P28-T004
  - Done when: an empty VAT number warns on this page and on "Status", and the site shows a new phone number within a minute
- [ ] **P28-T006** [P] **Opening hours.** `hours.tsx`, `hours.test.tsx`.
  - Lines: same table: Opening Times, Name, Afhaaltijden webshop, Days, Day, Opening Time, Closing Time, Closed
  - Waits for: P28-T003, P28-T004
  - Done when: two or no pickup groups are refused, a closing time before the opening is refused, and orders outside the new hours are listed before saving
- [ ] **P28-T007** [P] **Restaurant.** `restaurant.tsx`, `restaurant.test.tsx`.
  - Lines: same table: Restaurant, Andere namen, Naam, Keukens, Keuken, Prijsklasse, Geaccepteerde betaalmethoden, Bediend gebied, Accepteert reserveringen, Thuisbezorgd-link
  - Waits for: P28-T003, P28-T004
  - Done when: an address without `https` is refused and an empty Thuisbezorgd-link removes every mention of delivery from the public settings
- [ ] **P28-T008** [P] **Keys of services.** `keys.tsx`, `keys.test.tsx`.
  - Lines: same table: API, Google Maps API Key, Google Maps Place ID, Google Maps Place Name, Postcode.eu API Key, Postcode.eu API Secret, Bird API Key, Bird afzender, SMS naar klanten
  - Waits for: P28-T003, P28-T004
  - Done when: the sender follows Bird's rule, Postcode.eu needs both or none, a missing Bird key with SMS on warns, and no closed key ever reaches the browser
- [ ] **P28-T009** [P] **Ordering.** `ordering.tsx`, `ordering.test.tsx`.
  - Lines: same table: Shop, Shopping, Enable Shopping, Toon "Geen servicekosten bij afhalen", Statiegeld tonen; table "Pickup and order limits": Bestellimieten, Max artikelen per bestelling, Max gewicht per bestelling (kg), Max per product, Afrekenen, Opgeslagen adressen tonen bij afrekenen
  - Waits for: P28-T003, P28-T004, P28-T020
  - Done when: a normal save cannot change `ordering.enabled`, and "Apart op de bon" cannot be chosen before the bookkeeper's answer
- [ ] **P28-T010** [P] **Pickup.** `pickup.tsx`, `pickup.test.tsx`.
  - Lines: table "Pickup and order limits": Afhaal-instellingen, Slot-duur (minuten), Max bestellingen per slot, Minimum voorbereidingstijd (minuten), Onbetaalde bestelling houdt slot vast (minuten), Hoeveel dagen vooruit tonen
  - Waits for: P28-T003, P28-T004
  - Done when: every number has the limits of today
- [ ] **P28-T011** **Days with other hours.** `admin/components/settings/groups/pickup-days.tsx`, `workflows/settings/set-day-hours.ts`, `api/admin/shop/pickup/days/[day]/hours/route.ts`, `set-day-hours.test.ts`.
  - Lines: same table: Uitzonderingsdagen (feestdagen, vakanties), Datum, Gesloten, Open (indien afwijkend), Sluit (indien afwijkend)
  - Waits for: P28-T010; the contract line for `set-day-hours`; the workflows `close-day` and `reopen-day` (contract workflows.md, "Order steps")
  - Done when: a closed day keeps reason and person (FR-034), the orders of the day are shown first, and reopening brings the other hours back
- [ ] **P28-T012** [P] **Points.** `points.tsx`, `points.test.tsx`.
  - Lines: table "Points", all 14: Algemeen, Programma inschakelen, Punten verdienen, Verdien-rate (punten per €), Afronding, Punten inwisselen, Waarde per punt (€), Minimum punten om in te wisselen, Maximale korting per bestelling, Maximum (percentage of vast bedrag), Vervaldatum, Vervalmodus, Aantal dagen, Punten terugdraaien bij annulering of terugbetaling
  - Waits for: P28-T003, P28-T004
  - Done when: the value of a point is kept without a rounding fault, and the page says that placed orders do not change
- [ ] **P28-T013** [P] **Welcome offer and review requests.** `welcome.tsx`, `reviews.tsx`, `welcome.test.tsx`, `reviews.test.tsx`.
  - Lines: table "Welcome offer": Welkomstaanbieding actief, Kortingscode, Welkomstpagina; table "Review requests": Google review-link, Wachttijd na afhalen (uren), Maximaal één verzoek per klant per (dagen)
  - Waits for: P28-T003, P28-T004
  - Done when: a code that does not exist, is off or is not marked as the welcome offer is refused
- [ ] **P28-T014** [P] **Newsletter.** `newsletter.tsx`, `newsletter.test.tsx`.
  - Lines: table "Newsletter": Nieuwsbrief inschakelen, E-mailprovider, Webhook secret, Webhook-URL voor je e-mailprovider
  - Waits for: P28-T003, P28-T004
  - Done when: the address for Brevo can be copied, only by an owner, and the moved secret stays the same
- [ ] **P28-T015** [P] **Telegram.** `telegram.tsx`, `telegram.test.tsx`, `workflows/settings/save-chats.ts`, `save-chats.test.ts`.
  - Lines: table "Telegram and staff": Notificaties, Kanalen, Type, Inschakelen, Bot token, Ontvangers, Label, Chat ID, Ingeschakeld, Gebeurtenissen, Webhook secret, Webhook basis-URL (lokaal testen), Webhook, Formulierinzendingen in de chat
  - Waits for: P28-T003, P28-T004, P28-T025
  - Done when: a wrong bot key is refused before saving, the name of the bot is shown, a double chat number is refused, and the local address is neither shown nor used on the live shop
- [ ] **P28-T016** [P] **Search.** `search.tsx`, `search.test.tsx`.
  - Lines: table "Search": Algolia, Algolia inschakelen, Application ID, Search API Key, Write API Key
  - Waits for: P28-T003, P28-T004
  - Done when: a key that may write is refused as search key, and a new write key asks for one full rebuild
- [ ] **P28-T017** [P] **Error reports.** `errors.tsx`, `errors.test.tsx`.
  - Lines: table "Error reports": General, Sentry inschakelen, Omgeving, Stuur PII mee, PHP, PHP DSN, Traces sample rate, Browser, Browser DSN, Browser traces sample rate, Session replay rate, Error replay rate
  - Waits for: P28-T003, P28-T004, P28-T021
  - Done when: switches and rates count at once, a new server address offers the restart, and an empty browser address uses the one of the server
- [ ] **P28-T018** [P] **Google.** `google.tsx`, `google.test.tsx`.
  - Lines: table "Google": Verbinding, OAuth Client ID, OAuth Client Secret, Bedrijfsprofiel, Menukaart synchroniseren inschakelen, Google-account-ID, Google-locatie-ID, Rapportcijfers, GA4-property-ID, Search Console-property, Klantlogin
  - Waits for: P28-T003, P28-T004, P28-T021; the contract line for Google's two connection addresses (P27)
  - Done when: each of the three permissions shows its own state, the menu cannot be switched on without a connection and both numbers, and the return address can be copied
- [ ] **P28-T019** [P] **Messages on or off.** `messages.tsx`, `messages.test.tsx`.
  - Lines: FR-039 (FR-062 is finished by P20)
  - Waits for: P28-T003, P28-T004
  - Done when: every kind of the registry has a switch without a list of its own here, and switching off the order confirmation warns that the customer gets nothing

## Group C: Actions of the owner

- [ ] **P28-T020** **Stop and restart ordering.** `workflows/settings/stop-ordering.ts`, `start-ordering.ts`, `stop-ordering.test.ts`, `api/admin/shop/ordering/route.ts`, `admin/components/settings/ordering-switch.tsx`.
  - Lines: FR-023; "Stop or restart online ordering"
  - Waits for: P28-T001, P28-T004
  - Done when: `place-order` refuses with `ordering_off` from that moment, `enter-order` and paying a placed order still work, the switch shows who and when, and stopping twice gives `already_done`
- [ ] **P28-T021** **Empty the caches, and restart.** `workflows/system/refresh-site.ts`, `restart.ts`, `refresh-site.test.ts`, `api/admin/shop/system/refresh/route.ts`, `api/admin/shop/system/restart/route.ts`, `admin/components/settings/system-actions.tsx`.
  - Lines: "Empty the caches"
  - Waits for: P28-T001; the contract line for `system.restart`
  - Done when: every cache name of content.md is refreshed, sessions, limits, locks and codes stay, the answer names what did not answer, and `/cache` of P17 uses the same workflow

## Group D: Staff

- [ ] **P28-T022** **Adding, changing, removing.** `workflows/staff/invite-staff.ts`, `link-invited-staff.ts`, `save-staff.ts`, `remove-staff.ts`, `subscribers/staff/invited-user.ts`, `save-staff.test.ts`, `invite-staff.test.ts`.
  - Lines: FR-041; "Add, change or remove staff"; "Staff" (live value)
  - Waits for: P28-T001
  - Done when: the tests cover the last owner, oneself, a Telegram number in use, an address in use, an expired invitation, a user without an invitation, and every session ended after a lower role, "off" and removal
- [ ] **P28-T023** **Addresses of staff.** `api/admin/shop/staff/route.ts`, `api/admin/shop/staff/[id]/route.ts`, `api/admin/shop/staff/[id]/invite/route.ts`, `password-link/route.ts`, `second-step/route.ts` in the same folder, `api/admin/invites/route.ts`, `api/admin/invites/[id]/route.ts`, `api/admin/invites/[id]/resend/route.ts`, `api/admin/users/[id]/route.ts`, `subscribers/staff/password-reset.ts`, `staff.test.ts`.
  - Lines: FR-041; "Add, change or remove staff"
  - Waits for: P28-T022
  - Done when: Medusa's own buttons for inviting and removing run our workflows, "wachtwoord vergeten" on the login page sends staff a link, and the limit "Staff password mail" holds at five a day per person
- [ ] **P28-T024** **Page and widget.** `admin/routes/settings/medewerkers/page.tsx`, `admin/components/staff/staff-form.tsx`, `staff-table.tsx`, `admin/widgets/staff-member.tsx`.
  - Lines: FR-041; "Add, change or remove staff"; table "Telegram and staff": Beheerders, Naam, Rol, Chataccounts, Platform, Gebruikers-ID
  - Waits for: P28-T002, P28-T023
  - Done when: the page shows role, on or off, Telegram, second step, last sign-in and open invitation, and explains how to find a Telegram number
- [ ] **P28-T025** [P] **Reading staff and chats.** `modules/staff/overview.ts`, `overview.test.ts`: who has access with which role, for the page, `/wie` of P17 and the command `staff list`.
  - Lines: FR-041; "Commands for: roles"
  - Waits for: P28-T001
  - Done when: the three give the same list from one function, and reading it writes a log line

## Group E: Log and status

- [ ] **P28-T026** **Reading the log.** `modules/staff/log-overview.ts`, `log-overview.test.ts`, `api/admin/shop/log/route.ts`, `api/admin/shop/log/file/route.ts`.
  - Lines: FR-042; "Commands for: action log"
  - Waits for: P28-T001
  - Done when: result, person, channel, action, order and period can be combined, only an owner gets in, and there is no address that writes, changes or deletes
- [ ] **P28-T027** **The log page.** `admin/routes/settings/logboek/page.tsx`.
  - Lines: FR-042
  - Waits for: P28-T026
  - Done when: refused, cancelled, expired, failed and views of personal data can each be filtered, and an order number opens that order
- [ ] **P28-T028** **Collecting the status.** `modules/system/status/collect.ts`, `jobs.ts`, `chats.ts`, `printers.ts`, `connections.ts`, `collect.test.ts`, `api/admin/shop/status/route.ts`.
  - Lines: FR-039; "Newsletter, search, Google menu, error reports" (live value: that they are on and work)
  - Waits for: P28-T001
  - Done when: the tests cover a job that never ran, a late job, a service that does not answer within 3 seconds, an unreadable key, a switched-on function without a key, and a staff member who gets only the messages
- [ ] **P28-T029** **The status page.** `admin/routes/settings/status/page.tsx`, `admin/components/status/attention.tsx`, `jobs.tsx`, `messages.tsx`, `telegram.tsx`, `printers.tsx`, `connections.tsx`.
  - Lines: FR-039; "Newsletter, search, Google menu, error reports"
  - Waits for: P28-T028, P28-T021
  - Done when: urgent things stand on top in words with what to do, a failed message can be tried again, and nothing is red

## Group F: Commands on the server

Each command is one file in `scripts/shop/commands/` and only starts what the plan's table names. A task waits for the parts in its rows, because it starts their workflows, jobs and reading functions.

- [ ] **P28-T030** **The runner.** `scripts/shop.ts`, `scripts/shop/runner.ts`, `scripts/shop/print-table.ts`, `scripts/shop/runner.test.ts`.
  - Lines: "Commands that send can also run without sending"
  - Waits for: P28-T001
  - Done when: the tests cover `test`, `confirm`, `person`, a role that is too low, an unknown word, and a command file that sends without a `test`, which stops the runner
- [ ] **P28-T031** [P] **Own commands.** `log.ts`, `staff.ts`, `refresh.ts`, with tests.
  - Lines: "Commands for": action log, roles, caches
  - Waits for: P28-T021, P28-T025, P28-T026, P28-T030
  - Done when: the lists equal the pages
- [ ] **P28-T032** [P] **Dishes and search.** `search.ts`, `availability.ts`, `choices.ts`, with tests.
  - Lines: "Commands for": search settings, ranking, rebuild and sync, availability, stock of choices
  - Waits for: P28-T030, P10, P15
  - Done when: `search rebuild test` counts what would be sent
- [ ] **P28-T033** [P] **Orders, pickup and printing.** `orders.ts`, `pickup.ts`, `preorders.ts`, `print.ts`, `reminders.ts`, with tests.
  - Lines: "Commands for": orders, closing and moving pickup, preorders, print, reminders
  - Waits for: P28-T030, P16, P17, P18, P20
  - Done when: `pickup close` shows the orders of that day, and `reminders customers test` names the orders and sends nothing
- [ ] **P28-T034** [P] **Customers.** `customers.ts`, `coupons.ts`, `points.ts`, `reviews.ts`, `requests.ts`, `newsletter.ts`, with tests.
  - Lines: "Commands for": coupons, customer lookup, points correction, expiry and figures, review requests, forms, newsletter signups and template
  - Waits for: P28-T030, P19, P21, P22
  - Done when: none of them shows a person without `person=`, and the same `reference` of a points correction is booked once
- [ ] **P28-T035** [P] **Reports, mails and Google.** `report.ts`, `mails.ts`, `google-menu.ts`, `deposits.ts`, with tests.
  - Lines: "Commands for": both reports, all mails as a test, Google menu, deposits
  - Waits for: P28-T030, P17, P19, P20, P27
  - Done when: `mails send` accepts only the address of a staff member, and `google-menu test` prints the menu without calling Google
- [ ] **P28-T036** [P] **Telegram and its screens.** `telegram.ts`, `screen.ts`, with tests.
  - Lines: "Commands for": Telegram commands and webhook, screens as text
  - Waits for: P28-T030, P17
  - Done when: all 33 screens can be written as text, with the role of the named person
- [ ] **P28-T037** [P] **Content.** `shop/apps/web/src/content/tools/legal-texts.ts`, `photos.ts`, `legal-texts.test.ts`, `photos.test.ts`, and the three script names for the lead.
  - Lines: "Commands for": content upgrade, legal texts, photos
  - Waits for: P06, P23
  - Done when: `content:upgrade test` shows which changes wait, a text that the owner edited is never replaced, and `content:photos` can be stopped and goes on where it was

## Group G: Browser tests

- [ ] **P28-T038** [P] **Settings.** `shop/tests/browser/settings/settings.spec.ts`: change phone number, hours, a limit and a key; a wrong value; two owners at once; an earlier version; a day with other hours; staff refused.
  - Lines: FR-039, FR-055 as far as settings go
  - Waits for: P28-T005 to P28-T019
  - Done when: story 1 is followed step by step
- [ ] **P28-T039** [P] **Ordering off and on.** `shop/tests/browser/settings/ordering.spec.ts`: stop while someone is at the checkout, the menu, paying an open order, an order by hand, start again.
  - Lines: FR-023
  - Waits for: P28-T020, P11, P12, P13, P16
  - Done when: story 2 is followed step by step
- [ ] **P28-T040** [P] **Staff, log and status.** `shop/tests/browser/settings/staff.spec.ts`, `log.spec.ts`, `status.spec.ts`.
  - Lines: FR-041, FR-042
  - Waits for: P28-T024, P28-T027, P28-T029
  - Done when: stories 3, 4 and 5 are followed step by step, with a pretend bot, printer and mail service

## Order

| Round | Side by side |
| --- | --- |
| 1 | T001 |
| 2 | T002, T004, T021, T022, T025, T026, T028, T030 |
| 3 | T003, T020, T023, T027, T029, T031 |
| 4 | T005 to T010, T012 to T019, T024 |
| 5 | T040 |
| When the named parts are merged | T011, T032 to T037, T039, and T038 after T011 |
