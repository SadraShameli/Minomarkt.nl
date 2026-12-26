# Lines 316 to 424: settings and background work

**Read on**: 2026-12-26, from the code of `nextjs-shop-build` at `214f25f7`. Lines of P02 and P10 are left out: another reader checks them. Paths without `apps/` or `packages/` start in `shop/apps/medusa/src/`, the others in `shop/`. Judged by reading: no shop was started and no test was run.

"The move" is the writer of P30-T004. It stands in the private folder, not in this repository, so this check did not see it. A start value "= today" was compared with "Live values" in [inventory.md](../inventory.md).

## Open

**Line 382, "Stuur PII mee".** The owner can switch it on, and nothing changes. The filter in `packages/observing/src/clean.ts` keeps the number and email address of a user, but no program ever tells Sentry who the user is: `setUser` stands nowhere in `apps/` or `packages/`. Missing: in the request of a signed-in customer or staff member, when the setting is on, `setUser({ id, email })` on Sentry's scope of that one request, in Medusa (`api/middlewares.ts` of P03, after the account is known) and with a test that the next request has no user. The browser stays without it, as today: `start-browser.ts` always sends off.

## Settings

| Row | Line | Field on the screen | Start value | Used by | Result |
| --- | --- | --- | --- | --- | --- |
| 316 | Points: Algemeen | admin/components/settings/groups/points.tsx | page | - | built |
| 317 | Points: Programma inschakelen | admin/components/settings/groups/points.tsx `enabled` | on = today | workflows/cart/set-points.ts, workflows/cart-reading/cart-points.ts | built |
| 318 | Points: Punten verdienen | admin/components/settings/groups/points.tsx | block | - | built |
| 319 | Points: Verdien-rate (punten per €) | admin/components/settings/groups/points.tsx `earnRate` | 1 = today | packages/money/src/points.ts | built |
| 320 | Points: Afronding | admin/components/settings/groups/points.tsx `rounding` | down = today | packages/money/src/points.ts | built |
| 321 | Points: Punten inwisselen | admin/components/settings/groups/points.tsx | block | - | built |
| 322 | Points: Waarde per punt (€) | admin/components/settings/groups/points.tsx `pointValueHundredths` | €0.05 = today | workflows/hooks/complete-cart.ts, workflows/orders/order-points.ts | built |
| 323 | Points: Minimum punten om in te wisselen | admin/components/settings/groups/points.tsx `minimumPoints` | 50 = today | workflows/cart/set-points.ts | built |
| 324 | Points: Maximale korting per bestelling | admin/components/settings/groups/points.tsx `maximumKind` | none = today | packages/money/src/points.ts | built |
| 325 | Points: Maximum (percentage of vast bedrag) | admin/components/settings/groups/points.tsx `maximumValue`, hidden at none | 0, not used today | packages/money/src/points.ts | built |
| 326 | Points: Vervaldatum | admin/components/settings/groups/points.tsx | block | - | built |
| 327 | Points: Vervalmodus | admin/components/settings/groups/points.tsx `expiry` | never = today | modules/points/lots.ts, workflows/customers/expire-points.ts | built |
| 328 | Points: Aantal dagen | admin/components/settings/groups/points.tsx `expiryDays`, hidden at never | 365 = today | modules/points/lots.ts | built |
| 329 | Points: Punten terugdraaien bij annulering of terugbetaling | admin/components/settings/groups/points.tsx `reverseOnCancel` | on = today | workflows/orders/order-points.ts | built |
| 330 | Newsletter: Nieuwsbrief inschakelen | admin/components/settings/groups/newsletter.tsx `enabled` | on = today | lib/brevo/client.ts, workflows/newsletter/{send-signup,confirm-signup,update-contact}.ts | built, repaired in `19d1f359`: a pickup and a confirmation still reached Brevo while it was off |
| 331 | Newsletter: E-mailprovider | admin/components/settings/groups/newsletter.tsx `provider` | Brevo = today | lib/brevo/client.ts `openBrevo` | built, repaired in `19d1f359`: nothing read it |
| 332 | Newsletter: Webhook secret | admin/components/settings/groups/newsletter.tsx shows its state | made by the shop, or the current value, by the move | api/wp-json/mino/v1/newsletter/brevo/route.ts | built |
| 333 | Newsletter: Webhook-URL voor je e-mailprovider | admin/components/settings/groups/newsletter.tsx with a copy button | from the secret | workflows/settings/read/owner-facts.ts | built |
| 334 | Telegram and staff: Notificaties | admin/components/settings/groups/telegram.tsx | page | - | built |
| 335 | Telegram and staff: Kanalen | admin/components/settings/groups/telegram.tsx `bots` | the current value, by the move; empty without it | telegram/connection.ts `readBots` | built |
| 336 | Telegram and staff: Type | admin/components/settings/groups/telegram.tsx `type` | Telegram = today | packages/shared/src/settings/telegram.ts `botsOn` | built, repaired in `b36c4280`: nothing read it |
| 337 | Telegram and staff: Inschakelen | admin/components/settings/groups/telegram.tsx `enabled` | on = today | packages/shared/src/settings/telegram.ts `botsOn` | built |
| 338 | Telegram and staff: Bot token | admin/components/settings/groups/telegram.tsx `token` | the current value, by the move | telegram/connection.ts `connectBot` | built |
| 339 | Telegram and staff: Ontvangers | admin/components/settings/chats-form.tsx | the current value, by the move | workflows/messages/open-chats.ts | built |
| 340 | Telegram and staff: Label | admin/components/settings/chats-form.tsx `label` | the current value, by the move | workflows/settings/save-chats.ts; the name on the screens | built |
| 341 | Telegram and staff: Chat ID | admin/components/settings/chats-form.tsx `chatId` | the current value, by the move | workflows/telegram/sync-card.ts | built |
| 342 | Telegram and staff: Ingeschakeld | admin/components/settings/chats-form.tsx `on` | the current value, by the move | workflows/messages/open-chats.ts | built |
| 343 | Telegram and staff: Gebeurtenissen | admin/components/settings/chats-form.tsx `events` | all five = today, by the move | workflows/telegram/sync-card.ts | built |
| 344 | Telegram and staff: Webhook secret | admin/components/settings/groups/telegram.tsx shows its state | new, made by the shop | api/wp-json/mino/v1/telegram/webhook/[channel]/route.ts | built |
| 345 | Telegram and staff: Webhook basis-URL (lokaal testen) | admin/components/settings/groups/telegram.tsx `localWebhookUrl`, only local | empty = today | telegram/setup.ts | built |
| 346 | Telegram and staff: Webhook | admin/components/settings/bot-connection.tsx | asked at Telegram | telegram/setup.ts, workflows/telegram/telegram-setup.ts | built |
| 347 | Telegram and staff: Formulierinzendingen in de chat | admin/components/settings/chats-form.tsx `forms` | all three = today, by the move | workflows/messages/raise-alert.ts, telegram/screens/request.ts | built |
| 348 | Telegram and staff: Beheerders | admin/components/staff/staff-page.tsx | the current value, by the move | modules/staff/access/require-staff.ts | built |
| 349 | Telegram and staff: Naam | admin/components/staff/staff-form.tsx `name` | the current value, by the move | modules/staff/access/staff-person.ts | built |
| 350 | Telegram and staff: Rol | admin/components/staff/staff-form.tsx `role` | the current value, by the move | modules/staff/access/require-staff.ts `requireRole` | built |
| 351 | Telegram and staff: Chataccounts | admin/components/staff/staff-form.tsx `telegramNumbers` | the current value, by the move | modules/staff/access/staff-person.ts, telegram/handlers.ts | built |
| 352 | Telegram and staff: Platform | admin/components/staff/staff-form.tsx: the label names Telegram, the only one | Telegram = today | - | built |
| 353 | Telegram and staff: Gebruikers-ID | admin/components/staff/staff-form.tsx `telegramNumbers` | the current value, by the move | as Chataccounts | built |
| 354 | Pickup and order limits: Afhaal-instellingen | admin/components/settings/groups/pickup.tsx | page | - | built |
| 355 | Pickup and order limits: Slot-duur (minuten) | admin/components/settings/groups/pickup.tsx `slotMinutes` | 15 = today | modules/pickup/times.ts | built |
| 356 | Pickup and order limits: Max bestellingen per slot | admin/components/settings/groups/pickup.tsx `ordersPerSlot` | 5 = today | modules/pickup/times.ts | built |
| 357 | Pickup and order limits: Minimum voorbereidingstijd (minuten) | admin/components/settings/groups/pickup.tsx `leadMinutes` | 30 = today | modules/pickup/times.ts | built |
| 358 | Pickup and order limits: Onbetaalde bestelling houdt slot vast (minuten) | admin/components/settings/groups/pickup.tsx `holdMinutes` | 15 = today | workflows/place/finish-order.ts, workflows/payments/unpaid-order.ts | built |
| 359 | Pickup and order limits: Hoeveel dagen vooruit tonen | admin/components/settings/groups/pickup.tsx `daysAhead` | 7 = today | modules/pickup/times.ts, workflows/checkout/read-status.ts | built |
| 360 | Pickup and order limits: Uitzonderingsdagen (feestdagen, vakanties) | admin/components/settings/groups/pickup-days.tsx | none = today | modules/pickup/service.ts | built |
| 361 | Pickup and order limits: Datum | admin/components/settings/groups/pickup-days.tsx `day` | - | modules/pickup/service.ts | built |
| 362 | Pickup and order limits: Gesloten | admin/components/settings/groups/pickup-days.tsx `closed` | closed for a new day = today | modules/pickup/service.ts | built |
| 363 | Pickup and order limits: Open (indien afwijkend) | admin/components/settings/groups/pickup-days.tsx `opens` | - | modules/pickup/service.ts | built |
| 364 | Pickup and order limits: Sluit (indien afwijkend) | admin/components/settings/groups/pickup-days.tsx `closes` | - | modules/pickup/service.ts | built |
| 365 | Pickup and order limits: Bestellimieten | admin/components/settings/groups/ordering.tsx | block | - | built |
| 366 | Pickup and order limits: Max artikelen per bestelling | admin/components/settings/groups/ordering.tsx `maxItems` | 100 = today | workflows/cart/check-limits.ts | built |
| 367 | Pickup and order limits: Max gewicht per bestelling (kg) | admin/components/settings/groups/ordering.tsx `maxWeightKg` | 50 = today | workflows/cart/check-limits.ts | built |
| 368 | Pickup and order limits: Max per product | admin/components/settings/groups/ordering.tsx `maxPerDish` | 20 = today | workflows/cart/check-limits.ts | built |
| 369 | Pickup and order limits: Afrekenen | admin/components/settings/groups/ordering.tsx | block | - | built |
| 370 | Pickup and order limits: Opgeslagen adressen tonen bij afrekenen | admin/components/settings/groups/ordering.tsx `showSavedAddresses` | off; the current value, by the move | apps/web/src/features/checkout/checkout-screen.tsx | built |
| 371 | Review requests: Google review-link | admin/components/settings/groups/reviews.tsx `googleUrl` | the current value, by the move | workflows/review-requests/send-review-requests.ts, apps/web/src/features/order/order-buttons.tsx, apps/web/src/views/parts/review-slider.tsx | built |
| 372 | Review requests: Wachttijd na afhalen (uren) | admin/components/settings/groups/reviews.tsx `delayHours` | 12 = today | workflows/review-requests/plan-review-request.ts | built |
| 373 | Review requests: Maximaal één verzoek per klant per (dagen) | admin/components/settings/groups/reviews.tsx `pauseDays` | 30 = today | workflows/review-requests/judge.ts | built |
| 374 | Search: Algolia | admin/components/settings/groups/search.tsx | page | - | built |
| 375 | Search: Algolia inschakelen | admin/components/settings/groups/search.tsx `enabled` | on = today | modules/algolia/client.ts, apps/web/src/features/search/server/search-algolia.ts | built |
| 376 | Search: Application ID | admin/components/settings/groups/search.tsx `appId` | the current value, by the move | the same two files | built |
| 377 | Search: Search API Key | admin/components/settings/groups/search.tsx `searchKey` | the current value, by the move | apps/web/src/features/search/server/search-algolia.ts | built |
| 378 | Search: Write API Key | admin/components/settings/groups/search.tsx `writeKey` | the current value, by the move | modules/algolia/client.ts | built |
| 379 | Error reports: General | admin/components/settings/groups/errors.tsx | block | - | built |
| 380 | Error reports: Sentry inschakelen | admin/components/settings/groups/errors.tsx `enabled` | on = today | packages/observing/src/report-options.ts | built |
| 381 | Error reports: Omgeving | admin/components/settings/groups/errors.tsx `environment` | the current value, by the move | packages/observing/src/report-options.ts. Empty gives `production`, the name Sentry itself uses; the other modes send nothing | built |
| 382 | Error reports: Stuur PII mee | admin/components/settings/groups/errors.tsx `sendPersonalData` | off = today by its default; the current value, by the move | packages/observing/src/report-options.ts, packages/observing/src/clean.ts | **open**: "on" does nothing. `cleanUser` lets the number and address through, but no code ever gives Sentry a user, see below |
| 383 | Error reports: PHP | admin/components/settings/groups/errors.tsx | block | - | built |
| 384 | Error reports: PHP DSN | admin/components/settings/groups/errors.tsx `serverDsn` | the current value, by the move | packages/observing/src/sentry.ts | built |
| 385 | Error reports: Traces sample rate | admin/components/settings/groups/errors.tsx `serverTraces` | 0; the current value, by the move | packages/observing/src/report-options.ts | built |
| 386 | Error reports: Browser | admin/components/settings/groups/errors.tsx | block | - | built |
| 387 | Error reports: Browser DSN | admin/components/settings/groups/errors.tsx `browserDsn` | the current value, by the move; empty uses the one of the server | workflows/settings/read/site-settings.ts, apps/web/src/features/error-reports/report-settings.tsx | built |
| 388 | Error reports: Browser traces sample rate | admin/components/settings/groups/errors.tsx `browserTraces` | 0; the current value, by the move | packages/observing/src/report-options.ts | built |
| 389 | Error reports: Session replay rate | admin/components/settings/groups/errors.tsx `sessionReplays` | 0; the current value, by the move | apps/web/src/features/error-reports/start-browser.ts | built |
| 390 | Error reports: Error replay rate | admin/components/settings/groups/errors.tsx `errorReplays` | 0; the current value, by the move (the old form starts at 1) | apps/web/src/features/error-reports/start-browser.ts | built |
| 391 | Welcome offer: Welkomstaanbieding actief | admin/components/settings/groups/welcome.tsx `enabled` | off; the current value, by the move | workflows/cart/apply-remembered.ts, apps/web/src/features/cart/welcome/read-welcome.ts | built |
| 392 | Welcome offer: Kortingscode | admin/components/settings/groups/welcome.tsx `promotionId` | the current value, by the move | workflows/cart/apply-remembered.ts | built |
| 393 | Welcome offer: Welkomstpagina | admin/components/settings/groups/welcome.tsx, a row that opens Payload | `/welkom/` | apps/web/src/features/cart/welcome/read-welcome.ts | different on purpose: chosen in Payload, [plan of P28](../../028-settings/plan.md) |
| 394 | Also in use, missing above: Site logo | admin/components/settings/groups/company.tsx `logo` | the current value, by the move | apps/web/src/components/frame/site-header.tsx, site-footer.tsx | built |
| 395 | Also in use, missing above: Icoon van een social link | admin/components/settings/groups/company.tsx `icon` | the current value, by the move | apps/web/src/components/frame/site-footer.tsx | built |
| 396 | Also in use, missing above: Foto van de zaak | admin/components/settings/groups/restaurant.tsx `photo` | the current value, by the move | apps/web/src/features/findability/structured-data/restaurant.ts, store.ts | built |
| 397 | Also in use, missing above: Brevo API-sleutel | admin/components/settings/groups/newsletter.tsx `brevoKey` | the current value, by the move | lib/brevo/client.ts | built |
| 398 | Also in use, missing above: Brevo lijst-ID | admin/components/settings/groups/newsletter.tsx `brevoListId` | the current value, by the move | lib/brevo/client.ts | built |
| 399 | Also in use, missing above: Client ID voor Inloggen met Google | admin/components/settings/groups/google.tsx `customerClientId` | the current value, by the move | modules/google-sign-in/service.ts | built |
| 400 | Also in use, missing above: Client secret voor Inloggen met Google | admin/components/settings/groups/google.tsx `customerClientSecret` | the current value, by the move | modules/google-sign-in/service.ts | built |

## Background work

Times are Dutch time. A daily job looks at the Dutch clock itself (`lib/jobs/dutch-clock.ts`) and may still run within an hour, as today. Three failed turns in a row raise an alert, and a job without a good turn is seen by its monitor.

| Row | Line | Job or listener | When | What finds a lost one | Result |
| --- | --- | --- | --- | --- | --- |
| 406 | Alert 60 minutes before pickup, and when an order is overdue | jobs/order-alerts.ts | every 2 minutes | the next turn; an overdue order until 24 hours back | built |
| 407 | Pickup reminder to the customer, 4 hours before, for orders placed at least 6 hours ahead | jobs/reminders.ts, workflows/order-messages/send-reminders.ts | every 5 minutes; 4 and 6 hours as today | the next turn, until the pickup starts | built |
| 408 | Newsletter signups that still have to be sent on | jobs/newsletter-signups.ts | every 5 minutes | the same job: also requests without a signup, 7 days back | built |
| 410 | Smaller copies of new photos | apps/web/next.config.ts `images` | when a visitor asks for the size | not needed: the next visitor asks again | different on purpose: `next/image`, [events-and-messages.md](../contracts/events-and-messages.md#jobs) |
| 411 | Google menu | jobs/google-menu.ts, workflows/google/sync-google-menu.ts | every hour | the next hour | built |
| 412 | Points expiry | jobs/expire-points.ts, workflows/customers/expire-points.ts | 03:00 | within the hour; else the next night takes everything that is due | built |
| 413 | Best-seller order in search, over 90 days | jobs/best-sellers.ts, workflows/search/sales-rank.ts (90 days) | 04:00 | within the hour; else the next night counts again | built |
| 414 | Search refresh | jobs/refresh-search.ts | 05:00 | `outside-copies` sends changes every 5 minutes; the next night rebuilds all | built |
| 415 | Morning report | jobs/morning-report.ts | 09:00 | within the hour, as today; after that the monitor of the job warns | built |
| 416 | Review requests | jobs/review-requests.ts | 11:00 | the next day: requests that are due, and pickups of 7 days without a request | built |
| 417 | Evening report | jobs/evening-report.ts | 21:00 | within the hour, as today; after that the monitor of the job warns | built |
| 418 | Google figures to the owners, after the morning report: yesterday every day, the past week on Thursday, the past month on the 4th | jobs/google-figures.ts | every 5 minutes, sends within an hour after the morning report; week on Thursday, month on the 4th | the next turn within that hour, only for chats that have none yet | built |
| 419 | Brevo contact updated after a pickup, with consent | subscribers/brevo/picked-up.ts, workflows/newsletter/update-contact.ts | at each pickup | `outside-copies`: pickups of 3 days, tried again for 7 days | built, repaired in `19d1f359`: it went on while the newsletter was off |
| 420 | Dishes to Merchant Center | subscribers/merchant/dish-changed.ts, workflows/google/compare-products.ts | at each change | `google-menu` compares every dish each hour | built |
| 423 | Clean-up of old measurements, and of the search log after 90 days | jobs/clean-up.ts, workflows/running/clean-up/technical.ts (`forgetMeasuring`, `removeSearchWords`) | 04:00 | within the hour; else the next night takes everything that is old | built |
