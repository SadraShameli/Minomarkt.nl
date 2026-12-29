# What a Person Still Has to See

All 646 lines of [inventory.md](../001-nextjs-shop/inventory.md) were laid next to the code on 27 December 2026 (FR-087): none is missing. A test proves most of them. These 150 no test proves:

- **look**: a person looks once in the finished shop. What to do stands above each table.
- **rehearsal**: only the moved data can show it.

`M/` is `apps/medusa/src/`, `W/` is `apps/web/src/`. A line goes when it was seen. The launch waits for the last one.

## Live values

**To look at in the round:** Settings, as the owner: the start values are those of the inventory. "SMS" and "Address by postcode" stand as off, and nothing on the site names them.

| #   | Line                | Built in                                                             | See it    |
| --- | ------------------- | -------------------------------------------------------------------- | --------- |
| 132 | Coupons             | `packages/shared/src/settings/welcome.ts`                            | rehearsal |
| 134 | Packages            | `M/workflows/catalogue/save-package.ts`                              | rehearsal |
| 135 | Dishes              | `M/workflows/catalogue/save-dish.ts`                                 | rehearsal |
| 136 | Choice groups       | `M/workflows/catalogue/plan-choice-group.ts`                         | rehearsal |
| 138 | Reviews             | `packages/shared/src/settings/reviews.ts`                            | look      |
| 139 | Pages               | `W/views/pick-view.ts`                                               | rehearsal |
| 140 | Photos              | `W/content/collections/media.ts`                                     | rehearsal |
| 141 | Passwords           | They do not move: `M/workflows/account/passwords.ts` makes a new one | rehearsal |
| 142 | Staff               | `packages/shared/src/settings/telegram.ts`                           | rehearsal |
| 143 | Printing            | `packages/shared/src/settings/printing.ts`                           | look      |
| 145 | SMS                 | `packages/shared/src/settings/keys.ts`                               | look      |
| 146 | Address by postcode | `packages/shared/src/settings/keys.ts`                               | look      |

## Staff actions

**To look at in the round:** Dashboard, as staff: put an order through its steps. As the owner: pair and withdraw a station on "Bonnen". Both stand in "Logboek".

| #   | Line                               | Built in                               | See it |
| --- | ---------------------------------- | -------------------------------------- | ------ |
| 164 | Change the order status            | `M/workflows/orders/staff-step.ts`     | look   |
| 187 | Pair or withdraw a printer station | `M/workflows/printing/save-station.ts` | look   |

## Telegram commands

**To look at in the round:** Send the command as staff and as owner. The screen of today comes, and staff get no buttons of the owner.

| #   | Line         | Built in                                  | See it |
| --- | ------------ | ----------------------------------------- | ------ |
| 202 | /opgehaald   | `M/telegram/screens/hand-over-many.ts`    | look   |
| 217 | /coupon      | `M/telegram/commands/coupon.ts`           | look   |
| 220 | /formulieren | `M/telegram/commands/formulieren.ts`      | look   |
| 223 | /reviews     | `packages/shared/src/settings/reviews.ts` | look   |

## Settings the owner can change

**To look at in the round:** Change the field, save, open the page again: the value stands there, and the site or the work follows within a minute. Lines such as "Branding", "Contact", "API" and "Algemeen" are only headings.

| #   | Line                                                                                    | Built in                                                                                                                    | See it |
| --- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------ |
| 247 | Shop, company, opening hours, services and pages: Branding                              | `M/admin/components/settings/groups/company.tsx`                                                                            | look   |
| 248 | Shop, company, opening hours, services and pages: 404 Error Title                       | `W/views/missing/missing-view.tsx`                                                                                          | look   |
| 249 | Shop, company, opening hours, services and pages: 404 Error Description                 | `W/views/missing/missing-view.tsx`                                                                                          | look   |
| 250 | Shop, company, opening hours, services and pages: Company Info                          | `M/admin/components/settings/groups/company.tsx`                                                                            | look   |
| 251 | Shop, company, opening hours, services and pages: Contact                               | `M/admin/components/settings/groups/company.tsx`                                                                            | look   |
| 259 | Shop, company, opening hours, services and pages: Locality                              | `W/features/findability/structured-data/shop-facts.ts`, `W/features/order/order-cards.tsx`                                  | look   |
| 272 | Shop, company, opening hours, services and pages: Restaurant                            | `M/admin/components/settings/groups/restaurant.tsx`                                                                         | look   |
| 273 | Shop, company, opening hours, services and pages: Andere namen                          | `W/features/findability/structured-data/shop-facts.ts`                                                                      | look   |
| 274 | Shop, company, opening hours, services and pages: Naam                                  | `W/features/findability/structured-data/shop-facts.ts`                                                                      | look   |
| 282 | Shop, company, opening hours, services and pages: API                                   | `M/admin/components/settings/groups/keys.tsx`                                                                               | look   |
| 291 | Shop, company, opening hours, services and pages: Shop                                  | `M/admin/components/settings/groups/ordering.tsx`                                                                           | look   |
| 294 | Shop, company, opening hours, services and pages: Toon "Geen servicekosten bij afhalen" | `W/features/cart/page/overview.tsx`                                                                                         | look   |
| 296 | Shop, company, opening hours, services and pages: Pages                                 | `W/content/globals/page-links.ts`                                                                                           | look   |
| 308 | Google: Bedrijfsprofiel                                                                 | `M/admin/components/settings/groups/google.tsx`                                                                             | look   |
| 312 | Google: Rapportcijfers                                                                  | `M/admin/components/settings/groups/google.tsx`                                                                             | look   |
| 316 | Points: Algemeen                                                                        | `M/admin/components/settings/groups/points.tsx`                                                                             | look   |
| 318 | Points: Punten verdienen                                                                | `M/admin/components/settings/groups/points.tsx`                                                                             | look   |
| 321 | Points: Punten inwisselen                                                               | `M/admin/components/settings/groups/points.tsx`                                                                             | look   |
| 323 | Points: Minimum punten om in te wisselen                                                | `M/admin/components/settings/groups/points.tsx`, `M/workflows/cart/set-points.ts`                                           | look   |
| 326 | Points: Vervaldatum                                                                     | `M/admin/components/settings/groups/points.tsx`                                                                             | look   |
| 332 | Newsletter: Webhook secret                                                              | `M/admin/components/settings/groups/newsletter.tsx`, `M/api/webhooks/brevo/route.ts`                                        | look   |
| 334 | Telegram and staff: Notificaties                                                        | `M/admin/components/settings/groups/telegram.tsx`                                                                           | look   |
| 349 | Telegram and staff: Naam                                                                | `M/admin/components/staff/staff-form.tsx`, `M/modules/staff/access/staff-person.ts`                                         | look   |
| 352 | Telegram and staff: Platform                                                            | `M/admin/components/staff/staff-form.tsx`                                                                                   | look   |
| 353 | Telegram and staff: Gebruikers-ID                                                       | `M/admin/components/staff/staff-form.tsx`                                                                                   | look   |
| 354 | Pickup and order limits: Afhaal-instellingen                                            | `M/admin/components/settings/groups/small.tsx`                                                                              | look   |
| 358 | Pickup and order limits: Onbetaalde bestelling houdt slot vast (minuten)                | `M/admin/components/settings/groups/small.tsx`, `M/workflows/place/finish-order.ts`, `M/workflows/payments/unpaid-order.ts` | look   |
| 365 | Pickup and order limits: Bestellimieten                                                 | `M/admin/components/settings/groups/ordering.tsx`                                                                           | look   |
| 369 | Pickup and order limits: Afrekenen                                                      | `M/admin/components/settings/groups/ordering.tsx`                                                                           | look   |
| 370 | Pickup and order limits: Opgeslagen adressen tonen bij afrekenen                        | `M/admin/components/settings/groups/ordering.tsx`, `W/features/checkout/checkout-screen.tsx`                                | look   |
| 372 | Review requests: Wachttijd na afhalen (uren)                                            | `M/admin/components/settings/groups/small.tsx`, `M/workflows/review-requests/plan-review-request.ts`                        | look   |
| 373 | Review requests: Maximaal één verzoek per klant per (dagen)                             | `M/admin/components/settings/groups/small.tsx`, `M/workflows/review-requests/judge.ts`                                      | look   |
| 374 | Search: Algolia                                                                         | `M/admin/components/settings/groups/small.tsx`                                                                              | look   |
| 376 | Search: Application ID                                                                  | `M/admin/components/settings/groups/small.tsx`                                                                              | look   |
| 377 | Search: Search API Key                                                                  | `M/admin/components/settings/groups/small.tsx`, `W/features/search/server/search-algolia.ts`                                | look   |

## Background work

**To look at in the round:** "Status" in the dashboard: every job has a good turn at its own time.

| #   | Line                                               | Built in                                                                       | See it |
| --- | -------------------------------------------------- | ------------------------------------------------------------------------------ | ------ |
| 409 | Check of the stock of choices                      | `M/jobs/check-choice-stock.ts`                                                 | look   |
| 414 | Search refresh                                     | `M/jobs/refresh-search.ts`                                                     | look   |
| 415 | Morning report                                     | `M/jobs/morning-report.ts`                                                     | look   |
| 417 | Evening report                                     | `M/jobs/evening-report.ts`                                                     | look   |
| 419 | Brevo contact updated after a pickup, with consent | `M/subscribers/brevo/picked-up.ts`, `M/workflows/newsletter/update-contact.ts` | look   |

## Alerts to staff

**To look at in the round:** Undo an address change whose old address another account took: the mail to the shop comes once.

| #   | Line                                        | Built in                            | See it |
| --- | ------------------------------------------- | ----------------------------------- | ------ |
| 443 | Email address that must be put back by hand | `M/workflows/account/email-undo.ts` | look   |

## Messages to customers

**To look at in the round:** Do the action in the account, or refund a dish: one mail, to the right address, with a link that works once.

| #   | Line                                               | Built in                                                                         | See it |
| --- | -------------------------------------------------- | -------------------------------------------------------------------------------- | ------ |
| 455 | By email, with an address: full or partial refund  | `M/workflows/order-messages/queue-refund-message.ts`                             | look   |
| 467 | Account: forgotten password                        | `M/workflows/account/passwords.ts`                                               | look   |
| 468 | Account: new email address to confirm              | `M/workflows/account/email-change.ts`                                            | look   |
| 469 | Account: "this was not me" link to the old address | `M/workflows/account/email-change.ts`                                            | look   |
| 470 | Account: "your password was changed"               | `M/workflows/account/passwords.ts`                                               | look   |
| 471 | Account: "your email address was changed"          | `M/workflows/customers/correct-customer.ts`, `M/workflows/account/email-undo.ts` | look   |

## Every email

**To look at in the round:** The same mails in `bun run email:preview`: look, words and plain text.

| #   | Line                                                                             | Built in                                                                         | See it |
| --- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------ |
| 502 | To customers (34): Terugbetaald                                                  | `M/workflows/order-messages/queue-refund-message.ts`                             | look   |
| 503 | To customers (34): Gedeeltelijk terugbetaald                                     | `M/workflows/order-messages/queue-refund-message.ts`                             | look   |
| 507 | To customers (34): Wachtwoord gewijzigd                                          | `M/workflows/account/passwords.ts`                                               | look   |
| 508 | To customers (34): E-mailadres gewijzigd                                         | `M/workflows/customers/correct-customer.ts`, `M/workflows/account/email-undo.ts` | look   |
| 509 | To customers (34): Nieuw account, wachtwoord instellen                           | `M/workflows/customers/correct-customer.ts`                                      | look   |
| 511 | To customers (34): Nieuw wachtwoord                                              | `M/workflows/account/passwords.ts`                                               | look   |
| 514 | To customers (34): Nieuw e-mailadres bevestigen                                  | `M/workflows/account/email-change.ts`                                            | look   |
| 515 | To customers (34): E-mailadres wijzigen: melding aan het oude adres              | `M/workflows/account/email-change.ts`                                            | look   |
| 571 | Also sent today, missing in the test list (3): E-mailadres handmatig terugzetten | `M/workflows/account/email-undo.ts`                                              | look   |

## Reports

**To look at in the round:** "Cijfers", tab with the standard reports: stock and tax open, and the file downloads.

| #   | Line                                 | Built in                                                                                 | See it |
| --- | ------------------------------------ | ---------------------------------------------------------------------------------------- | ------ |
| 601 | Standard shop reports: stock and tax | `M/workflows/reports/read/standard/stock.ts`, `M/workflows/reports/read/standard/vat.ts` | look   |

## Printing

**To look at in the round:** Page "Bonnen": pair, choose printer and paper, preview, test receipt, with the pretend printer.

| #   | Line                                                              | Built in                                          | See it |
| --- | ----------------------------------------------------------------- | ------------------------------------------------- | ------ |
| 611 | pair and revoke a station                                         | `M/workflows/printing/save-station.ts`            | look   |
| 612 | default printer and paper size                                    | `M/admin/routes/bonnen/print-settings.tsx`        | look   |
| 614 | preview                                                           | `M/admin/routes/bonnen/receipt-preview.tsx`       | look   |
| 615 | test receipt                                                      | `M/api/admin/shop/printing/test-receipt/route.ts` | look   |
| 621 | The connector's code and the pairing of the computers in the shop | `apps/print-connector/src/main.ts`                | look   |

## Form requests

**To look at in the round:** Page "Aanvragen": filter by form and period, and handle several at once, at 390 and 1280.

| #   | Line                      | Built in                                  | See it |
| --- | ------------------------- | ----------------------------------------- | ------ |
| 636 | filter by form and period | `M/admin/routes/aanvragen/page.tsx`       | look   |
| 637 | bulk changes              | `M/api/admin/shop/requests/many/route.ts` | look   |

## Data that moves

| #   | Line                                                                                                                       | Built in                          | See it    |
| --- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | --------- |
| 644 | Customers, addresses, sign-in methods, saved dishes, allergens to avoid, message choices                                   | private scripts, row 07           | rehearsal |
| 645 | Marketing opt-outs with the key that makes them usable, newsletter consent, signups waiting for confirmation, stock alerts | private scripts, row 12           | rehearsal |
| 646 | Orders with their numbers, notes, history, refunds and payment references                                                  | private scripts, row 09 + 10      | rehearsal |
| 647 | "already sent" marks of messages, prints and statistics                                                                    | private scripts, row 16           | rehearsal |
| 648 | Points with every entry, expiry and balances that do not count yet                                                         | private scripts, row 11           | rehearsal |
| 649 | Coupons with use per person                                                                                                | private scripts, row 08           | rehearsal |
| 650 | reviews, also those waiting for approval                                                                                   | private scripts, row 12           | rehearsal |
| 651 | Dishes, choices, stock, packages, categories, allergens, ingredients, diets, preorders, deposits                           | private scripts, row 03 + 04 + 05 | rehearsal |
| 652 | Pages, articles, questions, menus, photos with folders, menu designs, legal texts                                          | private scripts, row 02 + 06      | rehearsal |
| 653 | Closed days, days with other hours, all settings                                                                           | private scripts, row 01           | rehearsal |
| 654 | Form requests                                                                                                              | private scripts, row 13           | rehearsal |
| 655 | the staff action log                                                                                                       | private scripts, row 14-log       | rehearsal |
| 656 | staff and their Telegram accounts                                                                                          | private scripts, row 14-staff     | rehearsal |
| 657 | printer stations and print history                                                                                         | private scripts, row 15           | rehearsal |
| 658 | The addresses of printed QR codes. Redirects do not move (C88)                                                             | private scripts, row 06           | rehearsal |
| 659 | Name and phone of another collector on old orders, and form fields that new forms no longer ask                            | private scripts, row 09 + 13      | rehearsal |
| 660 | Quotes, partner logos, preferred pickup times, personal refusal of measuring                                               | private scripts, row 06 + 07      | rehearsal |
| 661 | Search titles and descriptions per page and category, and the origin of orders                                             | private scripts, row 06 + 09      | rehearsal |
| 662 | Every price with the dates it was valid, as far as the backups of the last 30 days show it                                 | private scripts, row 03-prices    | rehearsal |

## Page blocks

**To look at in the round:** Open the page that has the block, at 390 and 1280, and change it once in Payload: the page follows. An anchor scrolls to its block.

| #   | Line                  | Built in                                                                           | See it |
| --- | --------------------- | ---------------------------------------------------------------------------------- | ------ |
| 682 | Account dashboard     | `W/features/account/account-dashboard.tsx`                                         | look   |
| 685 | Checkout              | `W/features/checkout/checkout-screen.tsx`                                          | look   |
| 686 | Company details       | `W/blocks/company-details/company-details.tsx`, `W/views/contact/contact-view.tsx` | look   |
| 689 | Counter               | `W/blocks/counter/counter.tsx`                                                     | look   |
| 692 | Hero header compact   | `W/blocks/product-overview/order-page.tsx`                                         | look   |
| 693 | Image grid            | `W/blocks/image-grid/image-grid.tsx`                                               | look   |
| 694 | Knowledge base        | `W/views/knowledge-base/knowledge-base-view.tsx`                                   | look   |
| 695 | Latest articles       | `W/blocks/latest-articles/latest-articles.tsx`                                     | look   |
| 696 | Menu board            | `W/blocks/menu-board/menu-board.tsx`                                               | look   |
| 699 | Photo gallery         | `W/blocks/photo-gallery/photo-gallery.tsx`, `W/views/parts/photo-strip.tsx`        | look   |
| 700 | Product overview      | `W/blocks/product-overview/order-page.tsx`                                         | look   |
| 702 | Shop hero             | `W/blocks/shop-hero/shop-hero.tsx`, `W/views/parts/opening-of.ts`                  | look   |
| 706 | Anchor of every block | `W/views/anchors.ts`                                                               | look   |

## Fields per kind of content

**To look at in the round:** Fill in every field of the line once, save, and see it on the site.

| #   | Line                                   | Built in                                                                                                  | See it |
| --- | -------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------ |
| 717 | Coupon                                 | `M/telegram/commands/coupon.ts`                                                                           | look   |
| 718 | Category                               | `M/admin/widgets/category-details.tsx`                                                                    | look   |
| 720 | Quote, partner logo, question, article | `W/content/collections/quotes.ts`, `W/content/collections/logos.ts`, `W/content/collections/questions.ts` | look   |
| 721 | Address of a customer                  | `W/features/account/addresses/address-fields.tsx`, `M/admin/components/customers/address-book.tsx`        | look   |

## Other things customers have

**To look at in the round:** `/dieet/` with a diet opens its dishes. With Algolia off, searching still finds dishes. The menu board remembers light or dark. The second domain is looked at on the evening.

| #   | Line                                                                                              | Built in                                                            | See it |
| --- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------ |
| 731 | Pages per diet, next to the ones per allergen and ingredient                                      | `W/app/[locale]/(site)/dieet/[term]/page.tsx`                       | look   |
| 733 | Search that keeps working when Algolia is down                                                    | `W/features/search/server/search-fallback.ts`, `M/search/dishes.ts` | look   |
| 735 | Light and dark choice on the menu board                                                           | `W/blocks/menu-board/menu-board.tsx`                                | look   |
| 736 | The second domain of the owner that sends visitors to the shop, for now with a temporary redirect | `docker/docker-compose.production.yml`                                 | look   |

## Measured events

**To look at in the round:** Do the action once and look at what the browser or the server sends: the event goes out once, with its values. Google itself gets nothing outside the live shop.

| #   | Line                          | Built in                                  | See it |
| --- | ----------------------------- | ----------------------------------------- | ------ |
| 767 | In the browser: form_error    | `W/features/requests/use-request-form.ts` | look   |
| 768 | In the browser: generate_lead | `W/features/requests/use-request-form.ts` | look   |
| 775 | From the server: order_placed | `M/subscribers/google-analytics.ts`       | look   |
| 776 | From the server: purchase     | `M/subscribers/google-analytics.ts`       | look   |

## Limits on attempts

**To look at in the round:** Number, period and what happens without the counter were compared by script: all 42 are equal. In the round: one more than the limit is refused with a sentence in Dutch.

| #   | Line               | Built in                                                                | See it |
| --- | ------------------ | ----------------------------------------------------------------------- | ------ |
| 787 | Ajax nonce         | `M/api/rules/cart.ts`                                                   | look   |
| 788 | Ajax bundle        | `M/api/rules/cart.ts`                                                   | look   |
| 789 | Ajax coupon        | `M/api/rules/cart.ts`                                                   | look   |
| 790 | Ajax cart          | `M/api/rules/cart.ts`, `M/api/rules/checkout.ts`, `M/api/rules/menu.ts` | look   |
| 791 | Checkout submit    | `M/api/rules/checkout.ts`                                               | look   |
| 792 | Product review     | `M/api/rules/menu.ts`                                                   | look   |
| 793 | Site form          | `M/api/rules/requests.ts`                                               | look   |
| 794 | Form start         | `M/api/rules/requests.ts`                                               | look   |
| 811 | Account mail total | `M/workflows/account/allow-mail.ts`                                     | look   |
| 815 | Product options    | `M/api/rules/menu.ts`                                                   | look   |
| 817 | Newsletter webhook | `M/api/rules/requests.ts`                                               | look   |
| 820 | Pickup slots       | `M/api/rules/checkout.ts`                                               | look   |
| 823 | Measuring refusal  | `M/api/rules/messages.ts`                                               | look   |
| 824 | Own search         | `M/api/rules/search.ts`                                                 | look   |

## Tools for maintenance

**To look at in the round:** Run the command with `--dry-run`: it says what it would do and changes nothing.

| #   | Line                                          | Built in                         | See it |
| --- | --------------------------------------------- | -------------------------------- | ------ |
| 840 | Commands for: content upgrade                 | `W/content/tools/command.ts`     | look   |
| 842 | Commands for: customer lookup                 | `M/cli/commands/customers/`      | look   |
| 845 | Commands for: forms                           | `M/cli/commands/requests/`       | look   |
| 848 | Commands for: points correction               | `M/cli/commands/points/correct/` | look   |
| 849 | Commands for: expiry and figures              | `M/cli/commands/points/`         | look   |
| 851 | Commands for: newsletter signups and template | `M/cli/commands/newsletter/`     | look   |
| 854 | Commands for: photos                          | `W/content/tools/command.ts`     | look   |
