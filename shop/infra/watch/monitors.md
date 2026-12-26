# Watching the shop

Uptime Kuma runs on the second server, so it also works when the shop's server is gone. It has no official way to read its settings from a file. This list is the truth: type it over exactly, and change it here first. The names and texts are Dutch, because they stand in the alert.

## Start

1. Copy `compose.yaml` to the second server. Put these settings next to it in a file `.env` that only its user can read, never in this repository.

| Setting | Holds |
| --- | --- |
| `WATCH_ADDRESS` | The address of the second server inside the private network. Uptime Kuma is never open to the internet |
| `SHOP_COMMIT` | The commit of the shop that is live. Change it after a release that changes `apps/render/watch/` |
| `SHOP_CHECK_ADDRESS` | The shop's own address |
| `SHOP_CHECK_MODE` | `live`, or `test` during a rehearsal |
| `SHOP_CHECK_PUSH_TOKEN` | The token of the monitor "Bestellen in een echte browser" |
| `WATCH_COPIES_FOLDER` | A folder outside Docker, on another disk when there is one |
| `WATCH_COPIES_PASSWORD` | The passphrase of these copies. The owner keeps it too |
| `WATCH_COPIES_PUSH_TOKEN` | The token of the monitor "Kopie van de bewaking" |

2. `docker compose up --detach kuma`, open it, and make the one account with a second step.
3. Make the two ways to alert, then the monitors.
4. Put the tokens of the push monitors in `.env` and in `JOB_MONITORS` of the shop, and start the rest: `docker compose up --detach`.

`JOB_MONITORS` is one line of JSON with the name of each job and its push address, without what stands after the token: `{"messages":"http://<address>:3001/api/push/<token>"}`. A new value counts after the worker is deployed again. In the modes `local` and `test` the shop reports nothing, so pause the monitors of the jobs during a rehearsal.

## Ways to alert

Both are on by default for every monitor.

| Way | How |
| --- | --- |
| Telegram | An **own** bot, made for this only, in the group of staff. Never one of the shop's bots: when the shop is down, this one still works |
| Mail | SMTP of the mailbox of the shop, to the owner. Not through Lettermint: that is what the shop uses itself |

Under Settings, General, the time zone is Europe/Amsterdam. Under Settings, Notifications, the days for an expiring certificate are 14 and 7.

## The numbers

"Every" is the heartbeat interval, or for a push monitor the longest silence. "Extra" is the number of retries before the alert, "again" the time between them. "Answer" is the longest wait for one answer. All in seconds.

## The shop

| Name | Kind | Address or push by | Every | Extra | Again | Answer | What to do |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Winkel controleren | HTTP(s) | `/api/shop-check` on the shop's address | 60 | 1 | 60 | 30 | Open het bericht: het onderdeel met "not good" werkt niet. Kijk in het dashboard onder Status |
| Bestellen in een echte browser | Push | `check-shop.ts` | 240 | 1 | 120 | 20 | Probeer zelf een gerecht te bestellen. Lukt dat niet, zet bestellen dan uit en bel de beheerder |
| Dashboard | HTTP(s) | `/app/login` on the staff address | 60 | 1 | 60 | 30 | Medewerkers kunnen niet inloggen. Gebruik Telegram en bel de beheerder |
| Tweede domein | HTTP(s) | `/` on the second domain | 3600 | 1 | 60 | 30 | De doorverwijzing werkt niet. Dit heeft geen haast |
| Kopie van de bewaking | Push | service `copies` | 90000 | 0 | 60 | 30 | Kijk op de tweede server of de schijf vol is |

- **Winkel controleren**: method GET, header `{"x-check-key": "<SHOP_CHECK_KEY>"}`, accepted answers 200-299. The address answers 503 with the name of each part that is not good.
- **Tweede domein**: at most 0 redirects, accepted answer 302.
- "Certificate Expiry Notification" is on for the four addresses with a certificate: the first, third and fourth row, and `/` in the shop.
- **Bestellen in een echte browser** visits every 2 minutes and gives a miss at once. One miss is not an alert yet, two are.

## The jobs

Every job reports after each good turn. Silence gives the alert. A job that runs every one or two minutes may be silent for 5 minutes, one that runs every five minutes for 10, so one late turn is no alert. The others get their own time plus one hour.

| Name | Job | Every | What to do |
| --- | --- | --- | --- |
| Taak: berichten versturen | `messages` | 300 | Mail, sms en Telegram blijven liggen. Bel klanten met een bestelling die klaar is |
| Taak: bestellingen herstellen | `repair-orders` | 300 | Vergelijk de lijst met bestellingen met Mollie |
| Taak: vastgehouden tijden vrijgeven | `expire-holds` | 300 | Onbetaalde bestellingen houden een afhaaltijd bezet |
| Taak: seintjes bij bestellingen | `order-alerts` | 300 | Kijk zelf op het bord Afhalen welke bestelling bijna moet |
| Taak: herinneringen | `reminders` | 600 | Klanten krijgen geen herinnering |
| Taak: aanmeldingen nieuwsbrief | `newsletter-signups` | 600 | Aanmeldingen wachten. Dit heeft geen haast |
| Taak: voorraad van keuzes | `check-choice-stock` | 600 | Controleer de voorraad van keuzes met de hand |
| Taak: betalingen vergelijken | `sync-payments` | 600 | Kijk bij Mollie of er betalingen zijn die hier ontbreken |
| Taak: diensten opnieuw proberen | `outside-copies` | 600 | Zoeken of Google loopt achter. Dit heeft geen haast |
| Taak: kopieën controleren | `backup-check` | 600 | Kijk of de tweede server bereikbaar is. Wijzig tot dan zo min mogelijk |
| Taak: cijfers van Google | `google-figures` | 600 | Het rapport mist bezoekcijfers. Dit heeft geen haast |
| Taak: gerechten weer beschikbaar | `return-availability` | 4500 | Zet gerechten die terug zijn met de hand aan |
| Taak: geplande pagina's | `publish-planned` | 4500 | Zet een geplande pagina met de hand live |
| Taak: aanbiedingen | `offers` | 4500 | Controleer of aanbiedingen begonnen of gestopt zijn |
| Taak: onbetaalde bestellingen sluiten | `end-unpaid` | 4500 | Oude onbetaalde bestellingen blijven open. Dit heeft geen haast |
| Taak: privacyverzoeken | `privacy-requests` | 4500 | Kijk welke verzoeken openstaan |
| Taak: ontbrekende bonnen | `missing-documents` | 4500 | Klanten missen soms een bon. Maak hem bij de bestelling |
| Taak: uitnodigingen | `invitations` | 4500 | Een nieuwe medewerker kan nog niet inloggen |
| Taak: accounts uit bestellingen | `order-accounts` | 7200 | Klanten wachten op hun account. Dit heeft geen haast |
| Taak: menukaart bij Google | `google-menu` | 7200 | De menukaart bij Google loopt achter |
| Taak: prijzen controleren | `check-prices` | 7200 | Vergelijk de prijzen op de site met het dashboard |
| Taak: verhuisde adressen | `moved-addresses` | 7200 | Oude links kunnen een fout geven |
| Taak: punten laten verlopen | `expire-points` | 90000 | Start de taak met de hand |
| Taak: volgorde bestsellers | `best-sellers` | 90000 | De volgorde is van gisteren. Dit heeft geen haast |
| Taak: opruimen | `clean-up` | 90000 | Start de taak met de hand: oude gegevens moeten weg |
| Taak: zoeken vernieuwen | `refresh-search` | 90000 | Zoeken toont de stand van gisteren |
| Taak: ochtendrapport | `morning-report` | 90000 | Bekijk de cijfers in het dashboard |
| Taak: beoordelingen vragen | `review-requests` | 90000 | Klanten krijgen geen vraag om een beoordeling |
| Taak: avondrapport | `evening-report` | 90000 | Bekijk de cijfers in het dashboard |

All are push monitors with 0 extra tries. `worker-state` reports nothing: "Winkel controleren" sees it as the part `worker`.

## Within 5 minutes

FR-084 asks for an alert within 5 minutes. The longest time is: every, plus the extra tries, plus the time to wait for each answer. For the browser check, every is the 2 minutes between two visits.

| Fault | Seen by | At most |
| --- | --- | --- |
| Menu, cart or checkout does not work | Bestellen in een echte browser | 280 seconds |
| Mollie does not answer | Winkel controleren, part `mollie`, which is asked again every 60 seconds | 240 seconds |
| An order that staff were not told | Winkel controleren, part `orders`: 120 seconds after the order | 300 seconds |
| The whole server is gone | Winkel controleren | 180 seconds |
| Changes of the database do not leave the server | Winkel controleren, part `copies` | See `backup-check`: it looks at changes of 5 minutes old |

## The copies of Uptime Kuma

The service `copies` saves the data folder once a day with restic, encrypted, and keeps 30 days. To put it back: stop `kuma`, run `docker compose run --rm --entrypoint restic --volume <folder>:/back copies restore latest --target /back`, and put the files in the volume `kuma`.

## Updating

Change the version in `compose.yaml`, read the release notes, make a copy first (`docker compose restart copies`), then `docker compose up --detach kuma`. Then stop the shop's check for some minutes (`docker compose stop check`): an alert must come by Telegram and by mail.
