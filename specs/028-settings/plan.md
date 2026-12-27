# Plan: P28 Settings and Status

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

**Follows**: [admin-api.md](../001-nextjs-shop/contracts/admin-api.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md) ("Messages, staff and system", `set-day-hours`), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#shared-read-functions), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), [content.md](../001-nextjs-shop/contracts/content.md) ("Reading"), [data-model.md](../001-nextjs-shop/data-model.md) ("Settings", `staff`, `system`)

The fields were read from the current code (`src/ThirdParty/ACF/Options/`, `src/Core/Config/`, `src/Cli/`, `src/Admin/Screen/`) on 26 December 2026.

## What exists and is used

| Need | Used | Refused, and why |
| --- | --- | --- |
| Pages, menu, texts | Medusa's admin routes and i18n. Our pages stand under Medusa's own "Instellingen" | An own dashboard (C25) |
| Forms | `@medusajs/ui` with react-hook-form and zod, as Medusa's own forms are made | A form generator: every group has its own explanation and checks |
| Tables with filters | Medusa's `DataTable` from `@medusajs/ui` | An own table |
| Making and removing a user | Medusa's `createInvitesWorkflow`, `refreshInviteTokensWorkflow`, `acceptInviteWorkflow`, `removeUserAccountWorkflow`, and its page `/app/invite` | Medusa's own "invite" button: it knows no role of ours, so its address is replaced |
| New password for staff | Medusa's `generateResetPasswordTokenWorkflow` and its page | |
| Commands on the server | Medusa's `medusa exec`, which starts a file with everything of Medusa ready | An own program, or a command library: words and `name=value` need none |
| Changing content in one go | Payload's own migrations, with its status command | An own upgrade system, as WordPress needed |
| Event overview of Medusa | Not usable: it shows events only when the bus keeps them, and the Redis bus does not (read in `api/admin/events/helpers.js`) | |

**Own code, and why**: the settings pages (Medusa has no place for these fields), the staff page (Medusa's roles are paid), the log page (its audit log is paid), the status page (Medusa shows no jobs, printer or chats), the runner for commands (roles, `test` and `confirm`).

## Files

All under `shop/apps/medusa/src/`, unless another folder is named.

| Files | Holds |
| --- | --- |
| `admin/routes/settings/winkel/page.tsx`, `admin/routes/settings/winkel/[group]/page.tsx` | List of groups; one group |
| `admin/components/settings/` | `settings-form.tsx`, `key-field.tsx`, `list-field.tsx`, `versions.tsx`, `photo-field.tsx` and `groups/<group>.tsx` |
| `admin/routes/settings/medewerkers/page.tsx`, `admin/widgets/staff-member.tsx`, `admin/components/staff/` | Staff |
| `admin/routes/settings/logboek/page.tsx` | Log |
| `admin/routes/settings/status/page.tsx`, `admin/components/status/` | Status |
| `admin/i18n/settings.ts` | All Dutch texts of this part |
| `workflows/settings/` | `check-settings.ts`, `after-settings.ts`, `save-chats.ts`, `set-day-hours.ts`. `save-settings` and `restore-settings` are P03's, `stop-ordering` and `start-ordering` P02's |
| `workflows/system/` | `refresh-site.ts`, `restart.ts`, `make-order-pass.ts` |
| `modules/system/order-pass.ts` | `orderPassWorks`, `useOrderPass` |
| `jobs/invitations.ts` | Links an accepted invitation that was not linked |
| `workflows/staff/` | `save-staff.ts`, `remove-staff.ts`, `invite-staff.ts`, `link-invited-staff.ts`, `may-send-password-link.ts` |
| `subscribers/staff/invited-user.ts` | Accepted invitation. The mail with a password link has P20's listener. The refresh of the site after a change is P06's alone |
| `modules/staff/overview.ts`, `log-overview.ts` | `readStaff` and `readLog`, for the pages, Telegram and commands |
| `api/admin/shop/ordering/` with `pass/`, `speed/`, `system/refresh/`, `system/restart/`, `staff/`, `log/`, `status/`, `messages/[id]/retry/`, `pickup/days/[day]/hours/` | Addresses |
| `api/admin/invites/`, `api/admin/users/[id]/route.ts` | Medusa's own addresses, replaced |
| `api/internal/order-pass/route.ts` | Does the code of a test order still work; for the site |
| `api/rules/settings.ts` | The rules of all these addresses |
| `modules/system/status/` | `collect.ts` with `readStatus`, `jobs.ts`, `chats.ts`, `printers.ts`, `connections.ts` |
| `scripts/shop.ts`, `scripts/shop-runner/` | The runner |
| `scripts/shop/` | One file per command, found by its name. `mails.ts` in it is P20's |
| `shop/apps/web/src/content/tools/` | `legal-texts.ts`, `photos.ts` |
| `shop/tests/e2e/settings/` | Browser tests |

**Asked from the lead**: the scripts `shop` in `shop/package.json` (`medusa exec ./src/scripts/shop.ts`), and `content:upgrade`, `content:legal` and `content:photos` in `shop/apps/web/package.json`.

## How a settings page works

1. `GET /admin/shop/settings/:group` gives content, version number, and per key "ingesteld", "niet ingesteld" or "kan niet worden gelezen".
2. The form checks with the same schema as the server.
3. `check-settings` adds the checks that need the database: does the code exist, which orders fall outside the new hours. A key that is asked at its service first (Telegram, Brevo, Algolia, Lettermint, Bird, Postcode.eu) goes through `mayLeave("key-check")` of P01, which also works in the mode `test`, so the keys can be filled in before the switch. A warning needs one extra press; a fault stops.
4. P03's `save-settings` writes it, with version and log.
5. `after-settings` does what today happens after saving: a new webhook secret when there is none, `telegram-setup` when the bot's key changed, and the alert `payment_way_on` when a way of paying was switched on. When a field of `company.address` changed, it also writes street, postcode and city to the shop's stock location with Medusa's `updateStockLocationsWorkflow`, because `shop-base.ts` makes that location before the address is filled in.
6. The event `shop.settings.changed` does the rest, each by its owner: P06's one subscriber refreshes the site at once, with the 60 seconds as the safety net; P15 rebuilds the search when it is switched on or its application or key changed; P29 passes new values on to the error reports.

Every page has "Eerdere versies". Every group is one file, so two people can build two groups side by side.

## Every setting

"Field" is the group in the table `setting` and the name in its schema. "Same as now" means: the value of the live shop moves (data-move.md, row 1) and is not written here, because this repository is public. A line that is only a heading today becomes the heading of a page or block. Labels in English today get the Dutch label in the column "Label".

### Shop, company, opening hours, services and pages

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Branding | Huisstijl | Heading of the block with the logo: `company.logo` | See "Also in use, missing above" | |
| Company Info | Bedrijfsgegevens | Page of group `company` | | |
| Contact | Contact | Block on that page | | |
| Phone | Telefoon | `company.phone` | Dutch phone number, checked with libphonenumber-js; also shown as +31 | Same as now |
| Email | E-mailadres | `company.email` | Email address | Same as now |
| Not in the old shop | Naam bij de KvK | `company.legalName` | Text, required for the live shop: receipts, invoices, the checkout and the legal texts show it (FR-022, FR-054) | Empty; the owner gives it |
| KvK | KvK-nummer | `company.kvk` | 8 digits | Same as now |
| VAT | Btw-nummer | `company.vat` | `NL`, 9 digits, `B`, 2 digits. Empty gives a warning: every receipt needs it (FR-054) | Empty today; the owner gives it |
| Address | Adres; also the heading of the block | `company.address.street` | Text, required | Same as now |
| Postcode | Postcode | `company.address.postcode` | 4 digits and 2 letters | Same as now |
| City | Plaats | `company.address.city` | Text, required | Same as now |
| Locality | Winkelcentrum of buurt | `company.address.locality` | Text | Same as now |
| Latitude | Breedtegraad | `company.address.latitude` | Number from -90 to 90 | Same as now |
| Longitude | Lengtegraad | `company.address.longitude` | Number from -180 to 180 | Same as now |
| Socials | Sociale media | `company.socials` | List, order can be changed | Same as now |
| Social URL | Link | `company.socials[].url`, with `name` and `icon` | `https` address | Same as now |
| Opening Times | Openingstijden | Page of group `hours`: `hours.groups` | List of named groups | Two groups, as in the live values |
| Name | Naam | `hours.groups[].name` | Text, required | Same as now |
| Afhaaltijden webshop | Afhaaltijden webshop | `hours.groups[].isPickup` | On for exactly one group | On for the pickup group |
| Days | Dagen | `hours.groups[].days` | Each day at most once | All seven |
| Day | Dag | `hours.groups[].days[].day` | One of seven | |
| Opening Time | Open | `hours.groups[].days[].opens` | Time, required unless closed | Pickup 12:00; shop 09:00, Sunday 10:00 |
| Closing Time | Dicht | `hours.groups[].days[].closes` | Later than the opening | Pickup 21:00; shop 19:00 |
| Closed | Gesloten | `hours.groups[].days[].closed` | On or off | Off |
| Restaurant | Restaurant | Page of group `restaurant`, with the photo of the business, `restaurant.photo` | | |
| Andere namen | Andere namen | `restaurant.alternateNames` | List | Same as now |
| Naam | Naam | `restaurant.alternateNames[]` | Text, no doubles | |
| Keukens | Keukens | `restaurant.cuisines` | List | Same as now |
| Keuken | Keuken | `restaurant.cuisines[]` | Text, no doubles | |
| Prijsklasse | Prijsklasse | `restaurant.priceRange` | None, €, €€, €€€ or €€€€ | Same as now |
| Geaccepteerde betaalmethoden | Geaccepteerde betaalmethoden | `restaurant.paymentAccepted` | Several of: Contant, iDEAL, Bancontact, Apple Pay, PayPal, Creditcard, Pinpas. Only text for Google; what the checkout offers follows Mollie | Same as now |
| Bediend gebied | Bediend gebied | `restaurant.areaServed` | Text | Same as now |
| Accepteert reserveringen | Accepteert reserveringen | `restaurant.acceptsReservations` | On or off | Same as now |
| Thuisbezorgd-link | Thuisbezorgd-link | `restaurant.deliveryUrl` | `https` address; empty means no mention of delivery anywhere | Same as now |
| API | Sleutels van diensten | Page of group `keys` | | |
| Google Maps API Key | Google Maps-sleutel | `keys.googleMapsKey` | Key. Goes to the browser, so the page says that Google must limit it to the shop's address | Same as now |
| Google Maps Place ID | Google Maps-plaats-ID | `keys.googleMapsPlaceId` | Text | Same as now |
| Google Maps Place Name | Naam op Google Maps | `keys.googleMapsPlaceName` | Text | Same as now |
| Postcode.eu API Key | Postcode.eu-sleutel | `keys.postcodeKey` | Key | Empty today; the owner gives it |
| Postcode.eu API Secret | Postcode.eu-geheim | `keys.postcodeSecret` | Key; both or none | Empty today; the owner gives it |
| Bird API Key | Bird-sleutel | `keys.birdKey` | Key that starts with `bk_eu1_` or `bk_us1_`. Empty: SMS is off, and the field says so (C45) | Empty today |
| Bird afzender | Bird-afzender | `keys.birdSender` | 3 to 11 letters, digits, spaces, `-`, `_` or `.`, with a letter; or a number of Bird | `MinoMarkt` |
| SMS naar klanten | Sms naar klanten | `keys.smsEnabled` | On or off, for every SMS. Starts off; also with the switch on, no key means off (C45) | On, without a key: off |
| Shop | Bestellen | Page of group `ordering` | | |
| Shopping | Online bestellen | Block on that page | | |
| Enable Shopping | Online bestellen staat aan | `ordering.enabled` | Changes only through `stop-ordering` and `start-ordering`, with confirmation (FR-023). A normal save cannot touch it | On |
| Toon "Geen servicekosten bij afhalen" | Toon "Geen servicekosten bij afhalen" | `ordering.showPickupNote` | On or off | Same as now |
| Statiegeld tonen | Statiegeld tonen | `ordering.depositMode` | "Uit" or "Inbegrepen in de prijs". "Apart op de bon" is shown and closed until the bookkeeper has approved the VAT on deposits, as today; the owner's answer opens it (FR-009) | Uit |

The pages of this list (about, 404 texts, menu, shop, contact, catering, articles, cookies) are lines of P23: they are chosen in Payload's global `page-links` and its other globals. The settings page has the row "Pagina's van de site" that opens them.

### Google

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Verbinding | Verbinding | Page of group `google`, block 1: state of each of the four permissions apart (business profile, Analytics, Search Console, Merchant Center) from `connectionState` of P27, button "Verbind Google", the return address to copy (`/admin/shop/google/callback` on the staff address) | Each permission works by itself: one that is missing stops only its own work | Connected in the prepared shop, before the first rehearsal; the evening takes the connection over |
| OAuth Client ID | OAuth-client-ID | `google.clientId` | Text | Same as now |
| OAuth Client Secret | OAuth-clientgeheim | `google.clientSecret` | Key. A new one ends the connection, and the page says so | Same as now |
| Bedrijfsprofiel | Bedrijfsprofiel | Block 2 | | |
| Menukaart synchroniseren inschakelen | Menukaart naar Google sturen | `google.menuEnabled` | Only with the permission for the business profile and both numbers | On |
| Google-account-ID | Google-accountnummer | `google.accountId` | Digits only | Same as now |
| Google-locatie-ID | Google-locatienummer | `google.locationId` | Digits only | Same as now |
| Rapportcijfers | Rapportcijfers | Block 3 | | |
| GA4-property-ID | GA4-propertynummer | `google.analyticsPropertyId` | Digits only | Same as now |
| Search Console-property | Search Console-property | `google.searchConsoleSite` | `sc-domain:` or an `https` address | Same as now |
| Klantlogin | Inloggen met Google voor klanten | Block 4, with the client ID and secret of "Also in use, missing above" | A new value counts after a restart; the page offers it | |

### Points

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Algemeen | Algemeen | Page of group `points`, block 1 | | |
| Programma inschakelen | Programma inschakelen | `points.enabled` | On or off | On |
| Punten verdienen | Punten verdienen | Block 2 | | |
| Verdien-rate (punten per €) | Punten per euro | `points.earnRate` | 0 or more, steps of 0.1 | 1 |
| Afronding | Afronding | `points.rounding` | `floor` or `round` | `floor` |
| Punten inwisselen | Punten inwisselen | Block 3 | | |
| Waarde per punt (€) | Waarde per punt | `points.pointValueHundredths`, in hundredths of a cent as in `points_entry` | 0 or more, steps of €0.01 | €0.05 |
| Minimum punten om in te wisselen | Minimum punten om in te wisselen | `points.minimumPoints` | 0 or more | 50 |
| Maximale korting per bestelling | Maximale korting per bestelling | `points.maximumKind` | `none`, `percent` or `fixed` | `none` |
| Maximum (percentage of vast bedrag) | Maximum | `points.maximumValue` | Shown unless `none`; a percentage is at most 100 | 0 |
| Vervaldatum | Vervaldatum | Block 4 | | |
| Vervalmodus | Punten vervallen | `points.expiry` | `never`, `rolling` or `inactivity` | `never` |
| Aantal dagen | Aantal dagen | `points.expiryDays` | 1 or more; shown unless `never` | 365 |
| Punten terugdraaien bij annulering of terugbetaling | Punten terugdraaien bij annulering of terugbetaling | `points.reverseOnCancel` | On or off | On |

A change counts for new orders. An order keeps the value of a point of its own moment (M15). The page says so.

### Newsletter

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Nieuwsbrief inschakelen | Nieuwsbrief inschakelen | `newsletter.enabled` | Only with Brevo's key and list | On |
| E-mailprovider | E-mailprovider | `newsletter.provider`, with Brevo's key and list number | Brevo is the only choice today | `brevo` |
| Webhook secret | Geheim van de webhook | `newsletter.webhookSecret` | Made by the shop at the first save; nobody types it | Same as now, so Brevo needs no change |
| Webhook-URL voor je e-mailprovider | Webhook-adres voor Brevo | Shown from that secret, with a copy button; owner only | The address of machine-addresses.md | Same as now |

### Telegram and staff

Chats are rows of `telegram_chat`, people are rows of `staff_member` and `staff_account`. People are saved on the page "Medewerkers". Chats have their own button next to the settings of the bots (`POST /admin/shop/telegram/chats`), so a wrong chat never holds back a new bot key.

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Notificaties | Telegram | Page of group `telegram` | | |
| Kanalen | Bots | `telegram.bots` | List | One bot |
| Type | Soort | `telegram.bots[].type` | Telegram is the only choice today | `telegram` |
| Inschakelen | Bot staat aan | `telegram.bots[].enabled` | On or off | On |
| Bot token | Sleutel van de bot | `telegram.bots[].token` | Key; asked at Telegram before saving, and the bot's name is shown | Same as now |
| Ontvangers | Chats | Rows of `telegram_chat` | At least one when the bot is on | Three chats |
| Label | Naam van de chat | `telegram_chat.label` | Text | Same as now |
| Chat ID | Chatnummer | `telegram_chat.chat_id` | Number, may start with `-`; no doubles | Same as now |
| Ingeschakeld | Chat staat aan | `telegram_chat.on` | On or off | On |
| Gebeurtenissen | Gebeurtenissen | `telegram_chat.events` | Several of: Nieuwe bestelling, in voorbereiding, klaar voor afhalen, geannuleerd, opgehaald. Per chat (FR-037) | All five |
| Webhook secret | Geheim van de webhook | `telegram.bots[].webhookSecret` | Made by the shop; nobody types it | New |
| Webhook basis-URL (lokaal testen) | Webhook-adres voor lokaal testen | `telegram.bots[].localWebhookUrl` | `https` address. Only shown and used in the mode `local` | Empty |
| Webhook | Verbinding | State from Telegram: connected or not, waiting messages, last error; buttons "Opdrachten vernieuwen" and "Verbinding vernieuwen" of P17 | | Connected at the switch |
| Formulierinzendingen in de chat | Formulieren in de chat | `telegram_chat.forms` | Several of: catering, contact, nieuwsbrief. None means no message and no access in Telegram. Mail about forms stays | All three |
| Beheerders | Medewerkers | Page "Medewerkers" | See "Staff" below | |
| Naam | Naam | `staff_member.name` | Text, required | Same as now |
| Rol | Rol | `staff_member.role` | Eigenaar or Medewerker | Same as now |
| Chataccounts | Telegram-accounts | Rows of `staff_account` | List | Same as now |
| Platform | Platform | Shown as "Telegram", the only one | | |
| Gebruikers-ID | Telegram-nummer | `staff_account.telegram_user_id` | Digits, linked to one person only. The page says how to find it: send the bot a private message | Same as now |

`silent` per chat and the topics of a group stand on the same page, because `telegram_chat` has them.

### Pickup and order limits

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Afhaal-instellingen | Afhalen | Page of group `pickup` | | |
| Slot-duur (minuten) | Duur van een afhaalmoment | `pickup.slotMinutes` | 5 to 240, steps of 5. New length: existing bookings keep their own times (M14 counts overlap) | 15 |
| Max bestellingen per slot | Bestellingen per moment | `pickup.ordersPerSlot` | 1 to 50 | 5 |
| Minimum voorbereidingstijd (minuten) | Voorbereidingstijd | `pickup.leadMinutes` | 0 or more | 30 |
| Onbetaalde bestelling houdt slot vast (minuten) | Onbetaalde bestelling houdt het moment vast | `pickup.holdMinutes` | 5 to 1440 | 15 |
| Hoeveel dagen vooruit tonen | Dagen vooruit | `pickup.daysAhead` | 1 to 30; also the number the shop tells customers (FR-019) | 7 |
| Uitzonderingsdagen (feestdagen, vakanties) | Uitzonderingsdagen | Rows of `pickup_day` | List, today and later first | None |
| Datum | Datum | `pickup_day.day` | A day once | |
| Gesloten | Gesloten | `pickup_day.closed` | On runs `close-day`, off runs `reopen-day`, with the orders of that day | |
| Open (indien afwijkend) | Open | `pickup_day.opens` | Shown unless closed; saved by `set-day-hours` | |
| Sluit (indien afwijkend) | Dicht | `pickup_day.closes` | Later than the opening | |
| Bestellimieten | Bestellimieten | Block on the page of group `ordering` | | |
| Max artikelen per bestelling | Artikelen per bestelling | `ordering.maxItems` | 1 or more | 100 |
| Max gewicht per bestelling (kg) | Gewicht per bestelling | `ordering.maxWeightKg` | 1 or more | 50 |
| Max per product | Aantal van één gerecht | `ordering.maxPerDish` | 1 or more, not above the total | 20 |
| Afrekenen | Afrekenen | Block on the same page | | |
| Opgeslagen adressen tonen bij afrekenen | Opgeslagen adressen tonen bij afrekenen | `ordering.showSavedAddresses` | On or off | Same as now |

### Review requests

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Google review-link | Google-reviewlink | `reviews.googleUrl` | `https` address | Same as now |
| Wachttijd na afhalen (uren) | Wachttijd na afhalen | `reviews.delayHours` | 1 to 167, so always within 7 days (FR-063) | 12 |
| Maximaal één verzoek per klant per (dagen) | Dagen tussen twee verzoeken | `reviews.pauseDays` | 0 or more; 0 means no pause | 30 |

### Search

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Algolia | Zoeken | Page of group `search`, with the explanation that the shop searches by itself when Algolia is away | | |
| Algolia inschakelen | Algolia inschakelen | `search.enabled` | On or off | On |
| Application ID | Application ID | `search.appId` | Text | Same as now |
| Search API Key | Zoeksleutel | `search.searchKey` | Text; public by nature. Refused when Algolia says it may write | Same as now |
| Write API Key | Schrijfsleutel | `search.writeKey` | Key; checked at Algolia for the four rights. A new key or application starts a full rebuild, by P15 at `shop.settings.changed` | Same as now |

### Error reports

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| General | Algemeen | Page of group `errors`, block 1 | | |
| Sentry inschakelen | Sentry inschakelen | `errors.enabled` | On or off; counts at once | On |
| Omgeving | Omgeving | `errors.environment` | Text; empty means by itself (`production`, `rehearsal` or `local`) | Same as now |
| Stuur PII mee | Persoonsgegevens meesturen | `errors.sendPersonalData` | On or off. Off removes everything; on adds only the number of the account and the email address, as today, with a warning about the privacy text | Off |
| PHP | Server | Block 2 | | |
| PHP DSN | Server-DSN | `errors.serverDsn` | Sentry address; counts after a restart | Same as now |
| Traces sample rate | Aandeel metingen, server | `errors.serverTraces` | 0 to 1, steps of 0.01; counts at once | Same as now |
| Browser | Browser | Block 3 | | |
| Browser DSN | Browser-DSN | `errors.browserDsn` | Sentry address; empty means the one of the server | Same as now |
| Browser traces sample rate | Aandeel metingen, browser | `errors.browserTraces` | 0 to 1 | Same as now |
| Session replay rate | Aandeel opnamen | `errors.sessionReplays` | 0 to 1 | Same as now |
| Error replay rate | Aandeel opnamen bij een fout | `errors.errorReplays` | 0 to 1; empty is off | Same as now |

### Welcome offer

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Welkomstaanbieding actief | Welkomstaanbieding actief | `welcome.enabled` | Only with a code | Same as now |
| Kortingscode | Kortingscode | `welcome.promotionId`, chosen by its code | A coupon that exists, is on and is marked as the welcome offer in `coupon_rule` | Same as now; the code stays out of this repository |
| Welkomstpagina | Welkomstpagina | No field here. A row that shows the chosen page and opens Payload's `page-links`, the only place where it is chosen | Page of Payload | The page with the address `/welkom/` |

### Also in use, missing above

These exist in today's code and stand at the end of the inventory's list. Each is built with its group.

| Line | Label | Field | Kind and check | Start value |
| --- | --- | --- | --- | --- |
| Site logo | Logo | `company.logo` | Photo of Payload, by number and address, through `GET /admin/shop/photos`; needs an alternative text | Same as now |
| Icoon van een social link | Icoon | `company.socials[].icon` | One of the fixed set | Same as now |
| Foto van de zaak | Foto van de zaak | `restaurant.photo` | As the logo | Same as now |
| Brevo API-sleutel | Brevo-sleutel | `newsletter.brevoKey` | Key, asked at Brevo before saving | Same as now |
| Brevo lijst-ID | Lijst bij Brevo | `newsletter.brevoListId` | Digits, a list that exists at Brevo | Same as now |
| Client ID voor Inloggen met Google | Client-ID voor klanten | `google.customerClientId` | Text; public by nature | Same as now, from the plugin |
| Client secret voor Inloggen met Google | Clientgeheim voor klanten | `google.customerClientSecret` | Key | Same as now, from the plugin |

### Fields that other parts need

They come from the table "Settings" in [data-model.md](../001-nextjs-shop/data-model.md#settings). Each has a place on a page.

| Field | Page and label | Kind and check | Start value |
| --- | --- | --- | --- |
| `ordering.waysToPay`, `ordering.payMethods` | Bestellen, "Manieren van betalen" | Online and cash, at least one; per method on or off. A way that goes on raises `payment_way_on` | Both; iDEAL and card on, Bancontact, Apple Pay and PayPal off |
| `ordering.reopensAt` | Bestellen, next to the switch: "Weer open op" | Day and time, may be empty. Visitors read it while ordering is off (FR-078); `start-ordering` empties it. It does not open ordering by itself | Empty; on the evening of the switch the hour of opening |
| `ordering.vatDay` | Bestellen, "Btw-dag" | "Dag van bestellen" or "Dag van afhalen". The page warns: only with the bookkeeper's answer, and only for new orders | Dag van bestellen |
| `ordering.lowStockAt` | Bestellen, "Melding bij lage voorraad" | 0 or more | 2 |
| `ordering.cartDays`, `ordering.cartDaysAccount` | Bestellen, "Winkelwagen bewaren" | 1 or more days; with an account not less than without | 2 and 7 |
| `ordering.withdrawalEnabled` | Bestellen, "Knop voor herroepen" | On or off | Off |
| `messages.shopMailbox` | Berichten, "Adres voor meldingen" | Email address. A new one counts after it is confirmed (`change-mailbox` of P20); the page shows that it waits | Same as now |
| `newsletter.brevoTemplateId` | Nieuwsbrief, "Bevestigingsmail bij Brevo" | Digits; filled by `prepare-template` of P22 | Same as now |
| `google.tagManagerId`, `google.measurementId`, `google.measurementSecret` | Google, block 5 "Statistieken" | `GTM-` and `G-` numbers; the secret is a key | Same as now; the secret is new |
| `google.merchantAccountId`, `google.merchantDataSource` | Google, block 6 "Merchant Center" | Digits | Same as now |
| `google.refreshToken`, `google.permissions` | Google, block 1 | Never typed or shown: filled by P27, shown as a state per permission | Taken over from the prepared shop on the evening ([data-move.md](../001-nextjs-shop/contracts/data-move.md#how)) |
| `keys.mollieKey`, `keys.mollieProfileId` | Sleutels, "Mollie" | Key that starts with `live_` or `test_`; the page says which it is. A test shop refuses a live key | Same as now |
| `keys.lettermintKey`, `keys.lettermintTeamKey`, `keys.lettermintSigningSecret` | Sleutels, "Lettermint" | Keys. Empty: a warning that no mail goes out | New; the lead gives them |
| `running.jobsStopped` | Jobs, "Alle taken stoppen" | On or off, with a warning. The switch, `after-restore` of P29 and P30 use the same setting | Off |

### Groups without old lines

| Group | Page |
| --- | --- |
| `messages` | "Berichten": every kind of message with a switch (FR-062), grouped as in the inventory, for alerts one switch per place, and `messages.shopMailbox`. The names come from the registry of `packages/emails` (P04, P20) |
| `printing` | Its form is on P18's page "Bonnen", saved through the same address |
| `running` | "Jobs": `running.jobsStopped`, see below |

## Start values

The two live lines "Staff" and "Newsletter, search, Google menu, error reports" are the start of this part:

- **Staff**: three people with Telegram, each in an own chat, with all five events and all three forms. In WordPress there is one role; from now on each person has owner or staff. Passwords of WordPress staff do not move: each person gets an invitation in the prepared shop, in the days before the evening, and sets password, second step and Telegram number there. The evening takes this over ([switch-plan.md](../001-nextjs-shop/switch-plan.md)), so everybody can sign in at once and nobody needs a new invitation.
- **Newsletter, search, Google menu, error reports**: all four are on.

## Stop and restart

P02 makes `stop-ordering` and `start-ordering`, the only way to change `ordering.enabled`. This part builds the address `POST /admin/shop/ordering` and the switch. Owner, with confirmation. The workflows write a version, which keeps the reason if the owner types one (`setting_version.reason`), a log row with the id of that version and never the reason itself, and send `shop.settings.changed`. `place-order` reads the setting fresh inside its lock, so nobody slips through after the change. Orders that wait for payment keep their time and can be paid. The owner can still enter an order. The settings page and the board show the state on top with who did it and when.

**One own test order.** Next to the switch, only while ordering is off, stands "Eén testbestelling toestaan" for the owner, with confirmation. `make-order-pass` makes a random code of 32 bytes, keeps its hash with the person in Medusa's Caching Module for 60 minutes, and shows the link `/afrekenen/testbestelling/?code=` once, to open or copy. A new link ends the older one. With it the owner orders and pays through the real checkout while every visitor still reads that ordering is off; the steps are in [store-api.md](../001-nextjs-shop/contracts/store-api.md#cart-and-checkout). `useOrderPass` takes the code away with one step that only one call can win, after the order exists. The order is a normal one: it is on the board, prints, and is refunded by the owner. When Redis was emptied the code is gone and the owner makes a new one.

## Empty the caches

`refresh-site` calls `POST /internal/refresh` on every running site with **all** names of content.md, and that is all there is to empty: Medusa's own cache is off (`MEDUSA_FF_CACHING` is not set, and its default is off), and its Caching Module holds only our codes. It keeps sessions, limits, locks and codes: those are not a cache. The answer names what was emptied, and what did not answer. A log line goes to the Telegram topic `log`, as today.

`restart` (for a new key of Sentry or of the customers' Google sign-in) makes the worker, the site and Medusa's server stop in the normal way, one after the other. The site and the worker have no address for that, so the workflow writes the mark `restart:wanted` in Redis, and each program looks at it every 10 seconds and waits for its turn ([between-parts.md](../001-nextjs-shop/contracts/between-parts.md#internal-addresses); the looking is P01's). The host starts them again. The page follows `restart:started:<program>` and says which are back; one that is not back after 5 minutes is named, and the next ones keep running. Owner, with confirmation and a warning at opening hours.

## Staff

| Step | How |
| --- | --- |
| Add | `invite-staff`: name, email address, role and Telegram number. Makes Medusa's invitation and our row without a user, and queues the mail `staff_invite` of P20 |
| Accept | Medusa's own page. The event of the new user links it to the row by email address; without a row nothing opens. When that event got lost, the job `invitations` links it within 15 minutes |
| Send again | New link; the old one stops |
| Change | Name, role, on or off, Telegram accounts. A lower role, "off" and removal end every session |
| Password | Link by mail, sent by the owner or asked for on Medusa's own login page (event `auth.password_reset` for a `user`), at most 5 a day per person (limit "Staff password mail"). P20's listener sends the mail; before that it asks `may-send-password-link.ts` of this part, which checks that the person is on and counts the limit. The owner never sees a password |
| Second step | Reset by P03 |
| Remove | Medusa's `removeUserAccountWorkflow`, then our row is closed, not deleted, so the log keeps the name. Telegram accounts are freed; form requests become unassigned |

Role, "on" and removal always ask for confirmation. The last owner stays. Medusa's own user pages keep working for the name; the widget shows role, Telegram and last sign-in there.

## The log page

Filters: result, person, channel, action, order number, from and until. 50 lines per page, newest first. A line opens its details. A button downloads the filtered lines as a table file, and that is logged too. No button changes anything. Reading the log writes one line, as today. Names of actions and results are Dutch: gelukt, mislukt, geweigerd, geannuleerd, verlopen.

## The status page

| Block | Shows | From |
| --- | --- | --- |
| Needs attention | On top, only when there is something: late or failed jobs, silent printer, disconnected bot, unreadable keys, empty keys that a switched-on function needs, missing VAT number | The blocks below |
| Jobs | Every job of events-and-messages.md: when, last good run, last time it sent something, length, result, last error, late or not | `readJobs` of P04 |
| Messages | Open, failed and not needed in 7 days per channel; each failed one with order, reason and, for the owner, "Opnieuw proberen" (`POST /admin/shop/messages/:id/retry`, workflow `send-message`) | `readMessages` of P04 |
| Alerts | Every alert of the last days with its subject and what to do | `readMessages` of P04, place `dashboard` |
| Telegram | Per bot: connected, waiting messages, last error, last delivery; per chat: on, last delivery | Telegram, `telegram_chat` |
| Printers | Per station: name, paper, last seen, online, message; waiting and uncertain jobs | `readPrinting` of P18 |
| Connections | Mollie, Lettermint, Bird, Brevo, Algolia, Google (four permissions apart, through `connectionState` of P27), Postcode.eu, Sentry: set, last success, last error, what waits | `outside_copy`, settings, a light call where the service has one |
| Backup | Last backup and last check | Job `backup-check` |
| Snelheidsmeting | As the page "Snelheidsmeting" of today: whether measuring runs, until when and for what; "Starten" with a time (15 minutes, at most a day), a share of the visits (2%), a kind (page, dashboard, address for machines, job) and "alleen langzamer dan ... ms"; "Stoppen"; the list of measurements with number of files and size, download, and "Verwijderen" with a question. Owner only | The functions of P29 in `packages/observing` |

Calls to outside services run side by side and stop after 3 seconds. The answer is kept for 30 seconds. Late means: twice its own time without a good run, or a daily job more than one hour after its time. State is always written in words with an icon; urgent uses the shop's own dark colour, never red (C27). Staff see only the messages that keep failing, without the button; the rest is for the owner. When `running.jobsStopped` is on, that stands on top.

## The commands

Started in the Medusa container with `bun run shop <words> [name=value]`. Words instead of dashes, because `medusa exec` refuses unknown options (read in `create-cli.js`).

| Word | Means |
| --- | --- |
| `test` | Shows what would happen. Sends, prints, saves and calls nothing |
| `confirm` | Needed for every action that asks for confirmation |
| `person=<email>` | Who does it. Required for personal data and for changes; that they exist, are on and have the role is checked as everywhere |
| `format=table`, `csv` or `json`, `page=` | For lists |

| Line | Commands | Does it through |
| --- | --- | --- |
| action log | `log [result=] [by=<email>] [order=] [limit=]`: `by` is whose actions, because `person` says who reads | `readLog` |
| roles | `staff list`, `staff owner email= name=`: this one asks no `person`, because it also makes the first owner | `readStaff`; P03's `make-owner` |
| jobs | `jobs list`: every job with its times, last run and next turn, as `wp mino schedule list` today. `jobs run name=<job>`: one job once, also while all are stopped; action `job.run`, owner only, needs `confirm`; the log says who, which job and whether it worked | `readJobs` and `runJobOnce` of P04 |
| search settings | `search settings`: puts settings and synonyms in place at Algolia again, without touching a dish, as `wp mino algolia configure` today | P15, `putSearchSettings`, which shares `putSettings` with `upsertIndex` |
| ranking | `search ranking`: counts, and sends what changed to the lists | P15, `count-sales-rank` |
| rebuild and sync | `search rebuild`, `search sync [dish=]` | P15, `refresh-search` |
| availability | `availability list [<words>]`, `off` and `on`, each with `<words>` or `id=` | P10, `set-availability` |
| caches | `refresh` | `refresh-site` |
| Telegram commands and webhook | `telegram status`, `telegram commands`, `telegram connect` | P17, `telegram-setup` |
| content upgrade | `content:upgrade`, `content:upgrade test`, in the site's container | Payload's migrations and their status |
| coupons | `coupons list`, `coupons make code= kind= amount= [minimum=] [limit=] [until=]` | P21, `save-coupon` |
| customer lookup | `customers <words>`, `customers id=` | P21, `findPeople`, `readPerson` |
| deposits | `deposits [category=]` | P19, `readDeposits` |
| both reports | `report morning`, `report evening` | P19, jobs `morning-report` and `evening-report` |
| forms | `requests recent [days=]`, `requests show id=` | P22, `readRequests` |
| Google menu | `google-menu` | P27, `sync-google-menu` |
| legal texts | `content:legal`, in the site's container | Puts the texts of the privacy and cookie page in place when they are not there; the old text stays as a version |
| points correction | `points correct customer= points= reason= [reference=]` | P21, `correct-points` |
| expiry and figures | `points expire`, `points figures [days=]` | P21, `expire-points`; P19, `readPointsFigures` |
| all mails as a test | `mails list`, `mails send to= [only=] [order=]`, `mails sms to= [only=]`: one SMS, owner only, `mails export` | P20's file `scripts/shop/mails.ts`. A mail only to an address of a staff member |
| newsletter signups and template | `newsletter signups [id=] [retry]`, `newsletter template [export]` | P22, `send-signup`, `prepare-template` |
| stock of choices | `choices stock [order=]` | P10, `check-choice-stock` |
| orders | `orders today [state=]`, `orders open` | P16, `readBoard` |
| photos | `content:photos count`, `content:photos make [seconds=]`, in the site's container | Counts photos without a file or alternative text, and asks the site for each size once, so the first visitor does not wait. May be stopped and started again |
| closing and moving pickup | `pickup close day= [reason=]`, `pickup reopen day=`, `pickup move order= to="morgen 17:30" [full]`. A day may be typed as in Telegram | P02, `close-day`, `reopen-day`, `move-order` |
| preorders | `preorders` | P19, `readPreorders` |
| print | `print status [order=]`, `print again order=` | P18, `readPrinting`, `print-receipt` |
| reminders | `reminders customers [order=]`, `reminders staff`. With a number also before the last 4 hours and once more, as today, but never for an order that is not open, was placed less than 6 hours before, or for who refused | P20, `send-reminders`; P17, job `order-alerts` |
| review requests | `reviews request [order=]` | P20, `send-review-requests` |
| screens as text | `screen <command> [words]` | Any of P17's 33 screens, written as text |
| Commands that send can also run without sending | The word `test`, for every command that sends or changes | The runner refuses a command file that sends and has no `test` |

| extra words of the search | `search forget-compounds`: takes our entries out of Algolia's dictionary, only for the way back | P15 |

Not taken over: copying old form entries (P30 moves them once) and the queue for smaller photos (`next/image` makes them). Measuring slow pages is P29. Running the daily jobs is P04's own script.

## Faults

| Fault | What happens |
| --- | --- |
| Saving fails halfway | One workflow with undo steps; the page keeps what was typed |
| The site does not answer after a save | The save counts; the page says that visitors see it within a minute |
| Telegram refuses a new bot key | Not saved; the old bot keeps working |
| Mail service away while inviting | The invitation exists; the page shows that the mail waits, with a link to copy for the owner |
| Status page cannot read a table | That block says so; the others show |
| A command is stopped halfway | The workflow behind it finishes or undoes itself, as in the dashboard |

## Constraints that touch this part

| Constraint | Kept by |
| --- | --- |
| C1 | Every line stands in a table above by its own name; the seven settings that the inventory had missed are in it now |
| C2, C25 | Medusa's pages, components, invitations and `exec`; Payload's migrations |
| C4 | "What exists and is used" with what was read |
| C6, C7, C37 | Tests are written with the code; nothing is run |
| C14 | `test`, `confirm` and roles go through the same functions as dashboard and Telegram |
| C27 | Dutch, no red, no real value in this file |
| C34 | Start values from "Live values" |
| C35, C45 | The Bird key has its field; empty means off, without a warning |
