# The Inventory, Line by Line (P30-T030)

**Read on**: 27 December 2026, in the code of `nextjs-shop-build` at `fd3d56c2` | **By reading only** (C49): nothing was started and no test was run.

All 646 lines of [inventory.md](../001-nextjs-shop/inventory.md), with the numbers of [coverage.md](../001-nextjs-shop/coverage.md). **No line is missing in the code.** 593 are built, 26 are different on purpose, 8 have their rules built and wait for the moved data, and 19 are the moved data itself. This closes the reading. The task closes after the round, the rehearsals and the owner's yes.

## How it was read

- The first readers followed every line from its start to its end ([checks](../001-nextjs-shop/checks/README.md)). Many commits came after that. So each line was laid next to the code of today again: a script looked whether its files still stand there and whether something still uses them. What it could not place was looked up by hand.
- Compared by value, not only by place: the 37 actions of staff with role and question, the 33 Telegram commands with text and role, all 42 limits, the start values, and which mails are on.
- Looked up in the code: every setting is read outside its own screen, every measured event is sent, every action of staff is run, and every message and alert has a sender.
- The seven gaps that the first reader found in the data move were looked up in the private scripts: each is handled there and named in the comparison.
- **Not read again from start to end**: the lines whose files did not raise a question. For those the first reading counts.

## The last column

- A file name: a unit or integration test that imports the code of the line. It proves the line in the round when it is green.
- **look**: no such test imports it (124 lines). A browser test may still pass by; if not, a person looks. What to do stands above each table.
- "rehearsal": only the moved data can show it.
- "-": nothing to look at, the line ends with WordPress or is left out on purpose ([differences.md](../001-nextjs-shop/differences.md)).

`M/` is `apps/medusa/src/`, `W/` is `apps/web/src/`; other paths start in `shop/`.

## Live values

**To look at in the round:** Settings, as the owner: the start values are those of the inventory. "SMS" and "Address by postcode" stand as off, and nothing on the site names them.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 126 | Paying | `packages/shared/src/settings/ordering.ts` | built | `workflows/cart/check-line.test.ts` |
| 127 | Mollie | `M/modules/mollie/schemas.ts` | built | `modules/mollie/client.test.ts` |
| 128 | Pickup | `packages/shared/src/settings/pickup.ts` | built | `admin/routes/afhalen/affected-orders.test.tsx` |
| 129 | Shop and parcels | `packages/shared/src/settings/hours.ts` | built | `modules/pickup/times.test.ts` |
| 130 | Order limits | `packages/shared/src/settings/ordering.ts` | built | `workflows/cart/check-line.test.ts` |
| 131 | VAT | `M/workflows/vat/set-vat-rate.ts` | built | `workflows/vat/set-vat-rate.test.ts` |
| 132 | Coupons | `packages/shared/src/settings/welcome.ts` | rules built; the coupon and the welcome offer come with the move | rehearsal |
| 133 | Points | `packages/shared/src/settings/points.ts` | built | `telegram/commands/puntenstats.test.ts` |
| 134 | Packages | `M/workflows/catalogue/save-package.ts` | rules built; the packages come with the move | rehearsal |
| 135 | Dishes | `M/workflows/catalogue/save-dish.ts` | rules built; the dishes come with the move | rehearsal |
| 136 | Choice groups | `M/workflows/catalogue/plan-choice-group.ts` | rules built; the groups come with the move | rehearsal |
| 137 | Deposit | `packages/shared/src/settings/ordering.ts` | built | `workflows/cart/check-line.test.ts` |
| 138 | Reviews | `packages/shared/src/settings/reviews.ts` | built | **look** |
| 139 | Pages | `W/views/pick-view.ts` | rules built; the texts come with the move | rehearsal |
| 140 | Photos | `W/content/collections/media.ts` | rules built; the photos come with the move | rehearsal |
| 141 | Passwords | `M/modules/old-password/wordpress-hash.ts` | rules built; the passwords come with the move | rehearsal |
| 142 | Staff | `packages/shared/src/settings/telegram.ts` | rules built; people and chats come with the move | rehearsal |
| 143 | Printing | `packages/shared/src/settings/printing.ts` | built | **look** |
| 144 | Newsletter, search, Google menu, error reports | `packages/shared/src/settings/newsletter.ts`, `packages/shared/src/settings/search.ts`, `packages/shared/src/settings/google.ts` | built | `admin/components/google/connection.test.tsx` |
| 145 | SMS | `packages/shared/src/settings/keys.ts` | built, off without a key (C45) | **look** |
| 146 | Address by postcode | `packages/shared/src/settings/keys.ts` | built, off without a key (C45) | **look** |
| 147 | VAT number of the shop | `packages/shared/src/settings/company.ts` | built; the owner gives the number | `workflows/reports/read/tax.test.ts` |

## Staff actions

**To look at in the round:** Dashboard, as staff: put an order through its steps. As the owner: pair and withdraw a station on "Bonnen". Both stand in "Logboek".

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 153 | Switch a dish or choice on or off | `M/workflows/catalogue/set-availability.ts` | built | `telegram/screens/availability-item.test.ts` |
| 154 | Empty the caches | `M/workflows/system/refresh-site.ts` | built | `telegram/commands/log.test.ts` |
| 155 | Refresh the Telegram command list | `M/workflows/telegram/telegram-setup.ts` | built | `workflows/telegram/telegram-setup.test.ts` |
| 156 | Refresh the Telegram connection | `M/workflows/telegram/telegram-setup.ts` | built | `workflows/telegram/telegram-setup.test.ts` |
| 157 | Make a coupon | `M/workflows/customers/start-coupon.ts` | built | `api/admin/shop/coupons/route.test.ts` |
| 158 | Switch off a coupon | `M/workflows/customers/start-coupon.ts` | built | `api/admin/shop/coupons/route.test.ts` |
| 159 | Change a form request | `M/workflows/requests/handle-request.ts` | built | `telegram/screens/request.test.ts` |
| 160 | Correct points | `M/workflows/customers/correct-points.ts` | built | `telegram/screens/customer.test.ts` |
| 161 | Cancel an order, with refund | `M/workflows/staff-orders/confirm-cancel.ts` | built | `telegram/screens/order-more.test.ts` |
| 162 | Delay an order by 15 minutes | `M/workflows/orders/delay-order.ts` | built | `integration/money/move-order.test.ts` |
| 163 | Add an order note | `M/workflows/staff-orders/add-note.ts` | built | `telegram/forms/note.test.ts` |
| 164 | Change the order status | `M/workflows/orders/staff-step.ts` | built | **look** |
| 165 | Mark several orders picked up | `M/workflows/staff-orders/step-many.ts` | built | `workflows/staff-orders/step-many.test.ts` |
| 166 | Change the status of several orders at once | `M/workflows/staff-orders/step-many.ts` | built | `workflows/staff-orders/step-many.test.ts` |
| 167 | Cancel several orders at once, with refund | `M/workflows/staff-orders/confirm-cancel.ts` | built | `telegram/screens/order-more.test.ts` |
| 168 | Put a wrong step right | `M/workflows/orders/correct-step.ts` | built | `integration/money/correct-step.test.ts` |
| 169 | Close a pickup day | `M/workflows/orders/close-day.ts` | built | `integration/money/move-order.test.ts` |
| 170 | Reopen a pickup day | `M/workflows/orders/reopen-day.ts` | built | `integration/money/move-order.test.ts` |
| 171 | Move an order to another time | `M/workflows/orders/move-order.ts` | built | `integration/money/move-order.test.ts` |
| 172 | Print a receipt again | `M/workflows/printing/print-receipt.ts` | built | `telegram/screens/receipt.test.ts` |
| 173 | Download a receipt | `M/workflows/documents/render-document.ts` | built | `telegram/screens/receipt.test.ts` |
| 174 | Download sales figures | `M/workflows/reports/make-report.ts` | built | `telegram/commands/cijfers.test.ts` |
| 175 | See sales over a chosen period | `M/workflows/reports/asked-report.ts` | built | `api/admin/shop/figures/route.test.ts` |
| 176 | Refund one dish or an amount | `M/workflows/staff-orders/confirm-refund.ts` | built | `workflows/staff-orders/confirm-refund.test.ts` |
| 177 | Enter or change an order by hand | `M/workflows/staff-orders/confirm-enter.ts`, `M/workflows/staff-orders/confirm-change.ts` | built | `integration/staff-orders/change-route.test.ts` |
| 178 | Download the tax report | `M/workflows/reports/make-report.ts` | built | `telegram/commands/cijfers.test.ts` |
| 179 | Find or download the data of a customer or guest | `M/workflows/customers/export-person.ts` | built | `integration/customers/export-person.test.ts` |
| 180 | Erase the data of a customer or guest | `M/workflows/customers/start-erasing.ts` | built | `integration/customers/erase-person.test.ts` |
| 181 | Stop or restart online ordering | `M/workflows/orders/switch-ordering.ts` | built | `workflows/orders/switch-ordering.test.ts` |
| 182 | Send an order mail again, or a note to the customer | `M/workflows/order-messages/send-order-message.ts` | built | `workflows/order-messages/send-order-message.test.ts` |
| 183 | Approve or answer a review | `M/workflows/customers/handle-review.ts` | built | `integration/customers/reviews.test.ts` |
| 184 | Correct an account or send a password link | `M/workflows/customers/start-correcting.ts` | built | `integration/customers/correct-customer.test.ts` |
| 185 | Put a guest's order on an account | `M/workflows/customers/start-claiming.ts` | built | `integration/customers/claim-order.test.ts` |
| 186 | Set stock numbers, or change a choice for one dish | `M/workflows/catalogue/set-dish-stock.ts`, `M/workflows/catalogue/save-dish-choices.ts` | built | `integration/catalogue/check-dish.test.ts` |
| 187 | Pair or withdraw a printer station | `M/workflows/printing/save-station.ts` | built | **look** |
| 188 | Release, retry or cancel a print job | `M/workflows/printing/handle-print-job.ts` | built | `integration/printing/connector.test.ts` |
| 189 | Add, change or remove staff | `M/workflows/staff/change-staff.ts` | built | `workflows/staff/change-staff.test.ts` |

## Telegram commands

**To look at in the round:** Send the command as staff and as owner. The screen of today comes, and staff get no buttons of the owner.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 195 | /menu | `M/telegram/commands/menu.ts` | built | `telegram/commands/index.test.ts` |
| 196 | /vandaag | `M/telegram/commands/vandaag.ts` | built | `telegram/commands/open.test.ts` |
| 197 | /open | `M/telegram/commands/open.ts` | built | `telegram/commands/open.test.ts` |
| 198 | /bestelling | `M/telegram/commands/bestelling.ts` | built | `telegram/commands/zoek.test.ts` |
| 199 | /zoek | `M/telegram/commands/zoek.ts` | built | `telegram/commands/zoek.test.ts` |
| 200 | /notitie | `M/telegram/commands/notitie.ts` | built | `telegram/forms/note.test.ts` |
| 201 | /notities | `M/telegram/commands/notities.ts` | built | `telegram/forms/note.test.ts` |
| 202 | /opgehaald | `M/telegram/commands/opgehaald.ts` | built | **look** |
| 203 | /voorraad | `M/telegram/commands/voorraad.ts` | built | `telegram/screens/availability-item.test.ts` |
| 204 | /uit | `M/telegram/commands/uit.ts`, `M/telegram/commands/voorraad.ts`, `M/telegram/screens/availability-item.ts` | built | `telegram/screens/availability-item.test.ts` |
| 205 | /aan | `M/telegram/commands/aan.ts` | built | `telegram/screens/availability-item.test.ts` |
| 206 | /ochtend | `M/telegram/commands/ochtend.ts` | built | `telegram/screens/report.test.ts` |
| 207 | /avond | `M/telegram/commands/avond.ts` | built | `telegram/screens/report.test.ts` |
| 208 | /cijfers | `M/telegram/commands/cijfers.ts` | built | `telegram/commands/cijfers.test.ts` |
| 209 | /analyse | `M/telegram/commands/analyse.ts` | built | `telegram/commands/cijfers.test.ts` |
| 210 | /afhalen | `M/telegram/commands/afhalen.ts` | built | `telegram/screens/closed-day.test.ts` |
| 211 | /beheer | `M/telegram/commands/beheer.ts` | built | `telegram/commands/log.test.ts` |
| 212 | /sluiten | `M/telegram/commands/sluiten.ts` | built | `telegram/screens/closed-day.test.ts` |
| 213 | /cache | `M/telegram/commands/cache.ts` | built | `telegram/commands/log.test.ts` |
| 214 | /webhook | `M/telegram/commands/webhook.ts` | built | `telegram/setup.test.ts` |
| 215 | /klant | `M/telegram/commands/klant.ts` | built | `telegram/screens/customer.test.ts` |
| 216 | /punten | `M/telegram/commands/punten.ts` | built | `telegram/screens/customer.test.ts` |
| 217 | /coupon | `M/telegram/commands/coupon.ts` | built | **look** |
| 218 | /verzet | `M/telegram/commands/verzet.ts` | built | `telegram/screens/free-times.test.ts` |
| 219 | /printer | `M/telegram/commands/printer.ts` | built | `telegram/screens/receipt.test.ts` |
| 220 | /formulieren | `M/telegram/commands/formulieren.ts` | built | **look** |
| 221 | /preorders | `M/telegram/commands/preorders.ts` | built | `telegram/commands/statiegeld.test.ts` |
| 222 | /statiegeld | `M/telegram/commands/statiegeld.ts` | built | `telegram/commands/statiegeld.test.ts` |
| 223 | /reviews | `packages/shared/src/settings/reviews.ts` | built | **look** |
| 224 | /puntenstats | `M/telegram/commands/puntenstats.ts` | built | `telegram/commands/puntenstats.test.ts` |
| 225 | /wie | `M/telegram/commands/wie.ts` | built | `telegram/commands/log.test.ts` |
| 226 | /log | `M/telegram/commands/log.ts` | built | `telegram/commands/log.test.ts` |
| 227 | /hulp | `M/telegram/commands/hulp.ts` | built | `telegram/commands/index.test.ts` |

## Settings the owner can change

**To look at in the round:** Change the field, save, open the page again: the value stands there, and the site or the work follows within a minute. Lines such as "Branding", "Contact", "API" and "Algemeen" are only headings.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 233 | Packages page: Titel | `W/content/globals/packages-page.ts`, `W/content/packages-page-texts.ts` | built | `content/packages-page-texts.test.ts` |
| 234 | Packages page: Tekst | `W/content/globals/packages-page.ts`, `W/content/packages-page-texts.ts` | built | `content/packages-page-texts.test.ts` |
| 235 | Packages page: Omschrijving voor Google | `W/content/globals/packages-page.ts`, `W/content/packages-page-texts.ts` | built | `content/packages-page-texts.test.ts` |
| 236 | Packages page: Foto van pakket | `W/content/globals/packages-page.ts`, `W/content/packages-page-texts.ts` | built | `content/packages-page-texts.test.ts` |
| 237 | Footer: Footer | `W/content/globals/footer.ts` | built | `content/globals/footer.test.ts` |
| 238 | Footer: Logos | `W/components/frame/frame-data.ts` | built | `components/frame/frame-data.test.ts` |
| 239 | Footer: Nieuwsbrief | `W/content/globals/footer.ts` | built | `content/globals/footer.test.ts` |
| 240 | Footer: Nieuwsbrief titel | `W/components/frame/site-footer.tsx` | built | `components/frame/site-footer.test.tsx` |
| 241 | Footer: Nieuwsbrief beschrijving | `W/components/frame/site-footer.tsx` | built | `components/frame/site-footer.test.tsx` |
| 242 | Footer: Nieuwsbriefformulier tonen | `W/components/frame/frame-data.ts` | built | `components/frame/frame-data.test.ts` |
| 243 | Footer: Settings | `W/content/globals/footer.ts` | built | `content/globals/footer.test.ts` |
| 244 | Footer: Show Logo | `W/components/frame/site-footer.tsx` | different on purpose | `components/frame/site-footer.test.tsx` |
| 245 | Footer: Show Logos | `W/components/frame/frame-data.ts` | built | `components/frame/frame-data.test.ts` |
| 246 | Footer: Show Socials | `W/components/frame/site-footer.tsx` | built | `components/frame/site-footer.test.tsx` |
| 247 | Shop, company, opening hours, services and pages: Branding | `M/admin/components/settings/groups/company.tsx` | built | **look** |
| 248 | Shop, company, opening hours, services and pages: 404 Error Title | `W/views/missing/missing-view.tsx` | built | **look** |
| 249 | Shop, company, opening hours, services and pages: 404 Error Description | `W/views/missing/missing-view.tsx` | built | **look** |
| 250 | Shop, company, opening hours, services and pages: Company Info | `M/admin/components/settings/groups/company.tsx` | built | **look** |
| 251 | Shop, company, opening hours, services and pages: Contact | `M/admin/components/settings/groups/company.tsx` | built | **look** |
| 252 | Shop, company, opening hours, services and pages: Phone | `W/components/frame/site-footer.tsx`, `W/components/page/contact-details.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/frame/site-footer.test.tsx` |
| 253 | Shop, company, opening hours, services and pages: Email | `W/components/frame/site-footer.tsx`, `W/components/page/contact-details.tsx` | built | `components/frame/site-footer.test.tsx` |
| 254 | Shop, company, opening hours, services and pages: KvK | `W/features/findability/structured-data/organization.ts`, `W/components/page/contact-details.tsx`, `M/workflows/documents/receipt-source.ts` | built | `workflows/documents/receipt-source.test.ts` |
| 255 | Shop, company, opening hours, services and pages: VAT | `M/workflows/documents/receipt-source.ts`, `W/components/page/contact-details.tsx` | built | `workflows/documents/receipt-source.test.ts` |
| 256 | Shop, company, opening hours, services and pages: Address | `W/components/frame/site-footer.tsx`, `W/features/findability/structured-data/shop-facts.ts`, `M/workflows/settings/after-settings.ts` | built | `workflows/settings/after-settings.test.ts` |
| 257 | Shop, company, opening hours, services and pages: Postcode | `W/components/frame/site-footer.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/frame/site-footer.test.tsx` |
| 258 | Shop, company, opening hours, services and pages: City | `W/components/frame/site-footer.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/frame/site-footer.test.tsx` |
| 259 | Shop, company, opening hours, services and pages: Locality | `W/features/findability/structured-data/shop-facts.ts`, `W/features/order/order-cards.tsx` | built | **look** |
| 260 | Shop, company, opening hours, services and pages: Latitude | `W/components/map/shop-map.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/map/shop-map.test.tsx` |
| 261 | Shop, company, opening hours, services and pages: Longitude | `W/components/map/shop-map.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/map/shop-map.test.tsx` |
| 262 | Shop, company, opening hours, services and pages: Socials | `W/components/frame/site-footer.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/frame/site-footer.test.tsx` |
| 263 | Shop, company, opening hours, services and pages: Social URL | `W/components/frame/site-footer.tsx` | built | `components/frame/site-footer.test.tsx` |
| 264 | Shop, company, opening hours, services and pages: Opening Times | `M/workflows/checkout/read-status.ts`, `M/modules/pickup/times.ts` | built | `modules/pickup/times.test.ts` |
| 265 | Shop, company, opening hours, services and pages: Name | `W/features/menu-designs/menu/business.ts` | built | `features/menu-designs/designs/grillmenu/grillmenu.test.tsx` |
| 266 | Shop, company, opening hours, services and pages: Afhaaltijden webshop | `M/modules/pickup/times.ts`, `M/workflows/checkout/read-status.ts` | built | `modules/pickup/times.test.ts` |
| 267 | Shop, company, opening hours, services and pages: Days | `M/modules/pickup/times.ts` | built | `modules/pickup/times.test.ts` |
| 268 | Shop, company, opening hours, services and pages: Day | `M/modules/pickup/times.ts` | built | `modules/pickup/times.test.ts` |
| 269 | Shop, company, opening hours, services and pages: Opening Time | `M/modules/pickup/times.ts`, `W/features/findability/structured-data/opening-hours.ts` | built | `modules/pickup/times.test.ts` |
| 270 | Shop, company, opening hours, services and pages: Closing Time | `M/modules/pickup/times.ts`, `W/features/findability/structured-data/opening-hours.ts` | built | `modules/pickup/times.test.ts` |
| 271 | Shop, company, opening hours, services and pages: Closed | `M/modules/pickup/times.ts`, `W/features/findability/structured-data/opening-hours.ts` | built | `modules/pickup/times.test.ts` |
| 272 | Shop, company, opening hours, services and pages: Restaurant | `M/admin/components/settings/groups/restaurant.tsx` | built | **look** |
| 273 | Shop, company, opening hours, services and pages: Andere namen | `W/features/findability/structured-data/shop-facts.ts` | built | **look** |
| 274 | Shop, company, opening hours, services and pages: Naam | `W/features/findability/structured-data/shop-facts.ts` | built | **look** |
| 275 | Shop, company, opening hours, services and pages: Keukens | `W/features/findability/structured-data/restaurant.ts` | built | `features/findability/structured-data/places.test.ts` |
| 276 | Shop, company, opening hours, services and pages: Keuken | `W/features/findability/structured-data/restaurant.ts` | built | `features/findability/structured-data/places.test.ts` |
| 277 | Shop, company, opening hours, services and pages: Prijsklasse | `W/features/findability/structured-data/restaurant.ts` | built | `features/findability/structured-data/places.test.ts` |
| 278 | Shop, company, opening hours, services and pages: Geaccepteerde betaalmethoden | `W/features/findability/structured-data/restaurant.ts`, `W/features/findability/structured-data/store.ts` | built | `features/findability/structured-data/places.test.ts` |
| 279 | Shop, company, opening hours, services and pages: Bediend gebied | `W/features/findability/structured-data/restaurant.ts`, `W/features/findability/structured-data/catering.ts` | built | `features/findability/structured-data/places.test.ts` |
| 280 | Shop, company, opening hours, services and pages: Accepteert reserveringen | `W/features/findability/structured-data/restaurant.ts` | built | `features/findability/structured-data/places.test.ts` |
| 281 | Shop, company, opening hours, services and pages: Thuisbezorgd-link | `W/components/frame/bar-rules.ts`, `W/features/menu/catalogue/catalogue-opening.tsx`, `W/blocks/ordering-facts/facts-from-settings.ts` | built | `blocks/ordering-facts/facts-from-settings.test.ts` |
| 282 | Shop, company, opening hours, services and pages: API | `M/admin/components/settings/groups/keys.tsx` | built | **look** |
| 283 | Shop, company, opening hours, services and pages: Google Maps API Key | `W/components/map/shop-map.tsx` | built | `components/map/shop-map.test.tsx` |
| 284 | Shop, company, opening hours, services and pages: Google Maps Place ID | `W/components/map/shop-map.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/map/shop-map.test.tsx` |
| 285 | Shop, company, opening hours, services and pages: Google Maps Place Name | `W/components/map/shop-map.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/map/shop-map.test.tsx` |
| 286 | Shop, company, opening hours, services and pages: Postcode.eu API Key | `M/lib/postcode/client.ts` | built | `lib/postcode/client.test.ts` |
| 287 | Shop, company, opening hours, services and pages: Postcode.eu API Secret | `M/lib/postcode/client.ts` | built | `lib/postcode/client.test.ts` |
| 288 | Shop, company, opening hours, services and pages: Bird API Key | `M/modules/bird/service.ts` | built | `modules/bird/service.test.ts` |
| 289 | Shop, company, opening hours, services and pages: Bird afzender | `M/modules/bird/service.ts` | built | `modules/bird/service.test.ts` |
| 290 | Shop, company, opening hours, services and pages: SMS naar klanten | `M/workflows/messages/queue-message.ts`, `M/workflows/messages/send-message.ts` | built | `workflows/messages/queue-message.test.ts` |
| 291 | Shop, company, opening hours, services and pages: Shop | `M/admin/components/settings/groups/ordering.tsx` | built | **look** |
| 292 | Shop, company, opening hours, services and pages: Shopping | `M/admin/components/settings/ordering-switch.tsx` | built | `admin/components/settings/ordering-switch.test.tsx` |
| 293 | Shop, company, opening hours, services and pages: Enable Shopping | `M/workflows/orders/switch-ordering.ts`, `M/workflows/place/check-before-order.ts`, `W/features/menu/visitor.tsx` | different on purpose | `workflows/orders/switch-ordering.test.ts` |
| 294 | Shop, company, opening hours, services and pages: Toon "Geen servicekosten bij afhalen" | `W/features/cart/page/overview.tsx` | built | **look** |
| 295 | Shop, company, opening hours, services and pages: Statiegeld tonen | `packages/money/src/calculate-amounts.ts`, `W/features/menu/dish-price.tsx` | built | `features/menu/dish-price.test.tsx` |
| 296 | Shop, company, opening hours, services and pages: Pages | `W/content/globals/page-links.ts` | built | **look** |
| 297 | Shop, company, opening hours, services and pages: Product Overview Page | `W/components/frame/chosen-pages.tsx`, `W/features/menu/catalogue/read-catalogue.ts` | built | `components/page/notice-page.test.tsx` |
| 298 | Shop, company, opening hours, services and pages: Menupagina | `W/views/pick-view.ts`, `W/blocks/menu-book/sections.ts`, `W/components/page/notice-page.tsx` | built | `blocks/menu-book/sections.test.ts` |
| 299 | Shop, company, opening hours, services and pages: Winkelpagina | `W/views/pick-view.ts`, `W/views/parts/read-shop-facts.ts`, `W/components/page/notice-page.tsx` | built | `components/page/notice-page.test.tsx` |
| 300 | Shop, company, opening hours, services and pages: Pagina Over ons | `W/views/pick-view.ts` | built | `views/pick-view.test.ts` |
| 301 | Shop, company, opening hours, services and pages: Contactpagina | `W/views/pick-view.ts`, `W/components/frame/chosen-pages.tsx`, `W/features/checkout/pickup-part.tsx` | built | `components/page/notice-page.test.tsx` |
| 302 | Shop, company, opening hours, services and pages: Cateringpagina | `W/views/pick-view.ts`, `W/views/home/home-data.ts`, `W/views/article/article-view.tsx` | built | `views/home/home-data.test.ts` |
| 303 | Shop, company, opening hours, services and pages: Kennisbank pagina | `W/views/pick-view.ts`, `W/views/parts/read-trail.ts` | built | `views/pick-view.test.ts` |
| 304 | Shop, company, opening hours, services and pages: Cookiebeleid | `W/views/pick-view.ts`, `W/features/consent/consent-place.tsx` | built | `views/pick-view.test.ts` |
| 305 | Google: Verbinding | `M/lib/google/connection.ts` | built | `lib/google/connection.test.ts` |
| 306 | Google: OAuth Client ID | `M/lib/google/connection.ts` | built | `lib/google/connection.test.ts` |
| 307 | Google: OAuth Client Secret | `M/lib/google/connection.ts` | built | `lib/google/connection.test.ts` |
| 308 | Google: Bedrijfsprofiel | `M/admin/components/settings/groups/google.tsx` | built | **look** |
| 309 | Google: Menukaart synchroniseren inschakelen | `M/workflows/google/sync-google-menu.ts`, `M/jobs/google-menu.ts` | built | `jobs/google-menu.test.ts` |
| 310 | Google: Google-account-ID | `M/workflows/google/sync-google-menu.ts` | built | `workflows/google/sync-google-menu.test.ts` |
| 311 | Google: Google-locatie-ID | `M/workflows/google/sync-google-menu.ts`, `M/workflows/reports/read/google/profile.ts` | built | `lib/google/pretend-figures.test.ts` |
| 312 | Google: Rapportcijfers | `M/admin/components/settings/groups/google.tsx` | built | **look** |
| 313 | Google: GA4-property-ID | `M/workflows/reports/read/google/analytics.ts` | built | `lib/google/pretend-figures.test.ts` |
| 314 | Google: Search Console-property | `M/workflows/reports/read/google/search.ts` | built | `lib/google/pretend-figures.test.ts` |
| 315 | Google: Klantlogin | `M/modules/google-sign-in/service.ts`, `W/features/account/sign-in/sign-in-page.tsx` | built | `modules/google-sign-in/service.test.ts` |
| 316 | Points: Algemeen | `M/admin/components/settings/groups/points.tsx` | built | **look** |
| 317 | Points: Programma inschakelen | `M/admin/components/settings/groups/points.tsx`, `M/workflows/cart/set-points.ts`, `M/workflows/cart-reading/cart-points.ts` | built | `workflows/cart-reading/cart-points.test.ts` |
| 318 | Points: Punten verdienen | `M/admin/components/settings/groups/points.tsx` | built | **look** |
| 319 | Points: Verdien-rate (punten per €) | `M/admin/components/settings/groups/points.tsx`, `packages/money/src/points.ts` | built | `points.test.ts` |
| 320 | Points: Afronding | `M/admin/components/settings/groups/points.tsx`, `packages/money/src/points.ts` | built | `points.test.ts` |
| 321 | Points: Punten inwisselen | `M/admin/components/settings/groups/points.tsx` | built | **look** |
| 322 | Points: Waarde per punt (€) | `M/admin/components/settings/groups/points.tsx`, `M/workflows/hooks/complete-cart.ts`, `M/workflows/orders/order-points.ts` | built | `workflows/customers/check-order-points.test.ts` |
| 323 | Points: Minimum punten om in te wisselen | `M/admin/components/settings/groups/points.tsx`, `M/workflows/cart/set-points.ts` | built | **look** |
| 324 | Points: Maximale korting per bestelling | `M/admin/components/settings/groups/points.tsx`, `packages/money/src/points.ts` | built | `points.test.ts` |
| 325 | Points: Maximum (percentage of vast bedrag) | `M/admin/components/settings/groups/points.tsx`, `packages/money/src/points.ts` | built | `points.test.ts` |
| 326 | Points: Vervaldatum | `M/admin/components/settings/groups/points.tsx` | built | **look** |
| 327 | Points: Vervalmodus | `M/admin/components/settings/groups/points.tsx`, `M/modules/points/lots.ts`, `M/workflows/customers/expire-points.ts` | built | `modules/points/lots.test.ts` |
| 328 | Points: Aantal dagen | `M/admin/components/settings/groups/points.tsx`, `M/modules/points/lots.ts` | built | `modules/points/lots.test.ts` |
| 329 | Points: Punten terugdraaien bij annulering of terugbetaling | `M/admin/components/settings/groups/points.tsx`, `M/workflows/orders/order-points.ts` | built | `workflows/customers/check-order-points.test.ts` |
| 330 | Newsletter: Nieuwsbrief inschakelen | `M/admin/components/settings/groups/newsletter.tsx`, `M/lib/brevo/client.ts`, `M/workflows/newsletter/send-signup.ts` | built | `lib/brevo/client.test.ts` |
| 331 | Newsletter: E-mailprovider | `M/admin/components/settings/groups/newsletter.tsx`, `M/lib/brevo/client.ts` | built | `lib/brevo/client.test.ts` |
| 332 | Newsletter: Webhook secret | `M/admin/components/settings/groups/newsletter.tsx`, `M/api/wp-json/mino/v1/newsletter/brevo/route.ts` | built | **look** |
| 333 | Newsletter: Webhook-URL voor je e-mailprovider | `M/admin/components/settings/groups/newsletter.tsx`, `M/workflows/settings/read/owner-facts.ts` | built | `workflows/settings/read/owner-facts.test.ts` |
| 334 | Telegram and staff: Notificaties | `M/admin/components/settings/groups/telegram.tsx` | built | **look** |
| 335 | Telegram and staff: Kanalen | `M/admin/components/settings/groups/telegram.tsx`, `M/telegram/connection.ts` | built | `telegram/connection.test.ts` |
| 336 | Telegram and staff: Type | `M/admin/components/settings/groups/telegram.tsx`, `packages/shared/src/settings/telegram.ts` | built | `modules/staff/access/log.test.ts` |
| 337 | Telegram and staff: Inschakelen | `M/admin/components/settings/groups/telegram.tsx`, `packages/shared/src/settings/telegram.ts` | built | `modules/staff/access/log.test.ts` |
| 338 | Telegram and staff: Bot token | `M/admin/components/settings/groups/telegram.tsx`, `M/telegram/connection.ts` | built | `telegram/connection.test.ts` |
| 339 | Telegram and staff: Ontvangers | `M/admin/components/settings/chats-form.tsx`, `M/workflows/messages/open-chats.ts` | built | `workflows/telegram/read/cards-to-repair.test.ts` |
| 340 | Telegram and staff: Label | `M/admin/components/settings/chats-form.tsx`, `M/workflows/settings/save-chats.ts` | built | `workflows/settings/save-chats.test.ts` |
| 341 | Telegram and staff: Chat ID | `M/admin/components/settings/chats-form.tsx`, `M/workflows/telegram/sync-card.ts` | built | `workflows/telegram/repair-cards.test.ts` |
| 342 | Telegram and staff: Ingeschakeld | `M/admin/components/settings/chats-form.tsx`, `M/workflows/messages/open-chats.ts` | built | `workflows/telegram/read/cards-to-repair.test.ts` |
| 343 | Telegram and staff: Gebeurtenissen | `M/admin/components/settings/chats-form.tsx`, `M/workflows/telegram/sync-card.ts` | built | `workflows/telegram/repair-cards.test.ts` |
| 344 | Telegram and staff: Webhook secret | `M/admin/components/settings/groups/telegram.tsx`, `M/api/wp-json/mino/v1/telegram/webhook/[channel]/route.ts` | built | `api/wp-json/mino/v1/telegram/webhook/[channel]/route.test.ts` |
| 345 | Telegram and staff: Webhook basis-URL (lokaal testen) | `M/admin/components/settings/groups/telegram.tsx`, `M/telegram/setup.ts` | built | `scripts/shop/telegram.test.ts` |
| 346 | Telegram and staff: Webhook | `M/admin/components/settings/bot-connection.tsx`, `M/telegram/setup.ts`, `M/workflows/telegram/telegram-setup.ts` | built | `scripts/shop/telegram.test.ts` |
| 347 | Telegram and staff: Formulierinzendingen in de chat | `M/admin/components/settings/chats-form.tsx`, `M/workflows/messages/raise-alert.ts`, `M/telegram/screens/request.ts` | built | `jobs/order-alerts.test.ts` |
| 348 | Telegram and staff: Beheerders | `M/admin/components/staff/staff-page.tsx`, `M/modules/staff/access/require-staff.ts` | built | `admin/components/staff/staff-page.test.tsx` |
| 349 | Telegram and staff: Naam | `M/admin/components/staff/staff-form.tsx`, `M/modules/staff/access/staff-person.ts` | built | **look** |
| 350 | Telegram and staff: Rol | `M/admin/components/staff/staff-form.tsx`, `M/modules/staff/access/require-staff.ts` | built | `modules/staff/access/require-staff.test.ts` |
| 351 | Telegram and staff: Chataccounts | `M/admin/components/staff/staff-form.tsx`, `M/modules/staff/access/staff-person.ts`, `M/telegram/handlers.ts` | built | `telegram/commands/index.test.ts` |
| 352 | Telegram and staff: Platform | `M/admin/components/staff/staff-form.tsx` | built | **look** |
| 353 | Telegram and staff: Gebruikers-ID | `M/admin/components/staff/staff-form.tsx` | built | **look** |
| 354 | Pickup and order limits: Afhaal-instellingen | `M/admin/components/settings/groups/pickup.tsx` | built | **look** |
| 355 | Pickup and order limits: Slot-duur (minuten) | `M/admin/components/settings/groups/pickup.tsx`, `M/modules/pickup/times.ts` | built | `modules/pickup/times.test.ts` |
| 356 | Pickup and order limits: Max bestellingen per slot | `M/admin/components/settings/groups/pickup.tsx`, `M/modules/pickup/times.ts` | built | `modules/pickup/times.test.ts` |
| 357 | Pickup and order limits: Minimum voorbereidingstijd (minuten) | `M/admin/components/settings/groups/pickup.tsx`, `M/modules/pickup/times.ts` | built | `modules/pickup/times.test.ts` |
| 358 | Pickup and order limits: Onbetaalde bestelling houdt slot vast (minuten) | `M/admin/components/settings/groups/pickup.tsx`, `M/workflows/place/finish-order.ts`, `M/workflows/payments/unpaid-order.ts` | built | **look** |
| 359 | Pickup and order limits: Hoeveel dagen vooruit tonen | `M/admin/components/settings/groups/pickup.tsx`, `M/modules/pickup/times.ts`, `M/workflows/checkout/read-status.ts` | built | `modules/pickup/times.test.ts` |
| 360 | Pickup and order limits: Uitzonderingsdagen (feestdagen, vakanties) | `M/admin/components/settings/groups/pickup-days.tsx`, `M/modules/pickup/service.ts` | built | `admin/components/settings/groups/pickup-days.test.tsx` |
| 361 | Pickup and order limits: Datum | `M/admin/components/settings/groups/pickup-days.tsx`, `M/modules/pickup/service.ts` | built | `admin/components/settings/groups/pickup-days.test.tsx` |
| 362 | Pickup and order limits: Gesloten | `M/admin/components/settings/groups/pickup-days.tsx`, `M/modules/pickup/service.ts` | built | `admin/components/settings/groups/pickup-days.test.tsx` |
| 363 | Pickup and order limits: Open (indien afwijkend) | `M/admin/components/settings/groups/pickup-days.tsx`, `M/modules/pickup/service.ts` | built | `admin/components/settings/groups/pickup-days.test.tsx` |
| 364 | Pickup and order limits: Sluit (indien afwijkend) | `M/admin/components/settings/groups/pickup-days.tsx`, `M/modules/pickup/service.ts` | built | `admin/components/settings/groups/pickup-days.test.tsx` |
| 365 | Pickup and order limits: Bestellimieten | `M/admin/components/settings/groups/ordering.tsx` | built | **look** |
| 366 | Pickup and order limits: Max artikelen per bestelling | `M/admin/components/settings/groups/ordering.tsx`, `M/workflows/cart/check-limits.ts` | built | `workflows/cart/check-limits.test.ts` |
| 367 | Pickup and order limits: Max gewicht per bestelling (kg) | `M/admin/components/settings/groups/ordering.tsx`, `M/workflows/cart/check-limits.ts` | built | `workflows/cart/check-limits.test.ts` |
| 368 | Pickup and order limits: Max per product | `M/admin/components/settings/groups/ordering.tsx`, `M/workflows/cart/check-limits.ts` | built | `workflows/cart/check-limits.test.ts` |
| 369 | Pickup and order limits: Afrekenen | `M/admin/components/settings/groups/ordering.tsx` | built | **look** |
| 370 | Pickup and order limits: Opgeslagen adressen tonen bij afrekenen | `M/admin/components/settings/groups/ordering.tsx`, `W/features/checkout/checkout-screen.tsx` | built | **look** |
| 371 | Review requests: Google review-link | `M/admin/components/settings/groups/reviews.tsx`, `M/workflows/review-requests/send-review-requests.ts`, `W/features/order/order-buttons.tsx` | built | `scripts/shop/reviews.test.ts` |
| 372 | Review requests: Wachttijd na afhalen (uren) | `M/admin/components/settings/groups/reviews.tsx`, `M/workflows/review-requests/plan-review-request.ts` | built | **look** |
| 373 | Review requests: Maximaal één verzoek per klant per (dagen) | `M/admin/components/settings/groups/reviews.tsx`, `M/workflows/review-requests/judge.ts` | built | **look** |
| 374 | Search: Algolia | `M/admin/components/settings/groups/search.tsx` | built | **look** |
| 375 | Search: Algolia inschakelen | `M/admin/components/settings/groups/search.tsx`, `M/modules/algolia/client.ts`, `W/features/search/server/search-algolia.ts` | built | `integration/running/test-mode.test.ts` |
| 376 | Search: Application ID | `M/admin/components/settings/groups/search.tsx` | built | **look** |
| 377 | Search: Search API Key | `M/admin/components/settings/groups/search.tsx`, `W/features/search/server/search-algolia.ts` | built | **look** |
| 378 | Search: Write API Key | `M/admin/components/settings/groups/search.tsx`, `M/modules/algolia/client.ts` | built | `integration/running/test-mode.test.ts` |
| 379 | Error reports: General | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 380 | Error reports: Sentry inschakelen | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 381 | Error reports: Omgeving | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 382 | Error reports: Stuur PII mee | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 383 | Error reports: PHP | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 384 | Error reports: PHP DSN | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 385 | Error reports: Traces sample rate | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 386 | Error reports: Browser | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 387 | Error reports: Browser DSN | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 388 | Error reports: Browser traces sample rate | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 389 | Error reports: Session replay rate | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 390 | Error reports: Error replay rate | `packages/observing/src/report-options.ts`, `W/features/error-reports/start-browser.ts` | setting of the place, no page | `sentry.test.ts` |
| 391 | Welcome offer: Welkomstaanbieding actief | `M/admin/components/settings/groups/welcome.tsx`, `M/workflows/cart/apply-remembered.ts`, `W/features/cart/welcome/read-welcome.ts` | built | `workflows/cart/apply-remembered.test.ts` |
| 392 | Welcome offer: Kortingscode | `M/admin/components/settings/groups/welcome.tsx`, `M/workflows/cart/apply-remembered.ts` | built | `workflows/cart/apply-remembered.test.ts` |
| 393 | Welcome offer: Welkomstpagina | `M/admin/components/settings/groups/welcome.tsx`, `W/features/cart/welcome/read-welcome.ts` | different on purpose | `features/cart/welcome/read-welcome.test.ts` |
| 394 | Also in use, missing above: Site logo | `M/admin/components/settings/groups/company.tsx`, `W/components/frame/site-header.tsx`, `W/components/frame/site-footer.tsx` | built | `components/frame/site-footer.test.tsx` |
| 395 | Also in use, missing above: Icoon van een social link | `M/admin/components/settings/groups/company.tsx`, `W/components/frame/site-footer.tsx` | built | `components/frame/site-footer.test.tsx` |
| 396 | Also in use, missing above: Foto van de zaak | `M/admin/components/settings/groups/restaurant.tsx`, `W/features/findability/structured-data/restaurant.ts`, `W/features/findability/structured-data/store.ts` | built | `features/findability/structured-data/places.test.ts` |
| 397 | Also in use, missing above: Brevo API-sleutel | `M/admin/components/settings/groups/newsletter.tsx`, `M/lib/brevo/client.ts` | built | `lib/brevo/client.test.ts` |
| 398 | Also in use, missing above: Brevo lijst-ID | `M/admin/components/settings/groups/newsletter.tsx`, `M/lib/brevo/client.ts` | built | `lib/brevo/client.test.ts` |
| 399 | Also in use, missing above: Client ID voor Inloggen met Google | `M/admin/components/settings/groups/google.tsx`, `M/modules/google-sign-in/service.ts` | built | `modules/google-sign-in/service.test.ts` |
| 400 | Also in use, missing above: Client secret voor Inloggen met Google | `M/admin/components/settings/groups/google.tsx`, `M/modules/google-sign-in/service.ts` | built | `modules/google-sign-in/service.test.ts` |

## Background work

**To look at in the round:** "Status" in the dashboard: every job has a good turn at its own time.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 406 | Alert 60 minutes before pickup, and when an order is overdue | `M/jobs/order-alerts.ts` | built | `jobs/order-alerts.test.ts` |
| 407 | Pickup reminder to the customer, 4 hours before, for orders placed at least 6 hours ahead | `M/jobs/reminders.ts`, `M/workflows/order-messages/send-reminders.ts` | built | `jobs/reminders.test.ts` |
| 408 | Newsletter signups that still have to be sent on | `M/jobs/newsletter-signups.ts` | built | `integration/requests/newsletter.test.ts` |
| 409 | Check of the stock of choices | `M/jobs/check-choice-stock.ts` | built | **look** |
| 410 | Smaller copies of new photos | `apps/web/next.config.ts` | different on purpose | `next-config.test.ts` |
| 411 | Google menu | `M/jobs/google-menu.ts`, `M/workflows/google/sync-google-menu.ts` | built | `jobs/google-menu.test.ts` |
| 412 | Points expiry | `M/jobs/expire-points.ts`, `M/workflows/customers/expire-points.ts` | built | `integration/customers/expire-points.test.ts` |
| 413 | Best-seller order in search, over 90 days | `M/jobs/best-sellers.ts`, `M/workflows/search/sales-rank.ts` | built | `workflows/search/sales-rank.test.ts` |
| 414 | Search refresh | `M/jobs/refresh-search.ts` | built | **look** |
| 415 | Morning report | `M/jobs/morning-report.ts` | built | **look** |
| 416 | Review requests | `M/jobs/review-requests.ts` | built | `jobs/review-requests.test.ts` |
| 417 | Evening report | `M/jobs/evening-report.ts` | built | **look** |
| 418 | Google figures to the owners, after the morning report: yesterday every day, the past week on Thursday, the past month on the 4th | `M/jobs/google-figures.ts` | built | `jobs/google-figures.test.ts` |
| 419 | Brevo contact updated after a pickup, with consent | `M/subscribers/brevo/picked-up.ts`, `M/workflows/newsletter/update-contact.ts` | built | **look** |
| 420 | Dishes to Merchant Center | `M/subscribers/merchant/dish-changed.ts`, `M/workflows/google/compare-products.ts` | built | `workflows/google/compare-products.test.ts` |
| 421 | Unpaid orders get "payment expired" when the hold ends, with the mail "Geannuleerd, niet betaald", and are cancelled after their pickup time | `M/workflows/payments/expire-hold.ts`, `M/jobs/end-unpaid.ts` | built | `workflows/payments/expire-hold.test.ts` |
| 422 | Start and end of offer prices | `M/jobs/offers.ts` | built | `integration/catalogue/check-dish.test.ts` |
| 423 | Clean-up of old measurements, and of the search log after 90 days | `M/jobs/clean-up.ts`, `M/workflows/running/clean-up/technical.ts` | built | `integration/running/clean-up-kinds.test.ts` |

## Alerts to staff

**To look at in the round:** Undo an address change whose old address another account took: the mail to the shop comes once.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 429 | New order, and order cancelled or failed | `M/workflows/place/order-received.ts`, `M/workflows/refunds/finish-cancel.ts`, `M/workflows/payments/expire-hold.ts` | built | `workflows/payments/expire-hold.test.ts` |
| 430 | Order due in 60 minutes, or overdue | `M/jobs/order-alerts.ts` | built | `jobs/order-alerts.test.ts` |
| 431 | Automatic refund failed | `M/workflows/refunds/send-refund.ts`, `M/workflows/payments/sync-refunds.ts` | built | `workflows/payments/sync-payments.test.ts` |
| 432 | Chargeback, or a refund made outside the shop | `M/workflows/payments/sync-outside.ts`, `M/workflows/refunds/book-chargeback.ts` | built | `workflows/payments/sync-payments.test.ts` |
| 433 | SMS failed: call the customer | `M/workflows/messages/message-alerts.ts`, `M/workflows/messages/follow-sms.ts`, `M/workflows/messages/queue-message.ts` | built | `workflows/messages/follow-sms.test.ts` |
| 434 | Payment arrived late for a pickup time that is full or impossible | `M/workflows/payments/settle-payment.ts`, `M/workflows/place/finish-order.ts` | built | `workflows/payments/settle-payment.test.ts` |
| 435 | Online payment on a cash, paid or cancelled order, or with another amount | `M/workflows/payments/settle-payment.ts`, `M/workflows/payments/return-payment.ts` | built | `workflows/payments/settle-payment.test.ts` |
| 436 | Dish sold out or low in stock | `M/workflows/stock/report-stock.ts` | built | `workflows/stock/choice-stock.test.ts` |
| 437 | Points booking failed, skipped or short, or a negative balance | `M/workflows/orders/order-points.ts`, `M/workflows/payments/take-again.ts`, `M/workflows/customers/expire-points.ts` | built | `workflows/customers/check-order-points.test.ts` |
| 438 | Welcome offer used a second time (as a note on the order) | `M/workflows/place/order-received.ts` | built | `integration/money/order-received.test.ts` |
| 439 | New form request, and new review to approve | `M/workflows/requests/take-request.ts`, `M/workflows/customers/tell-new-review.ts` | built | `integration/customers/reviews.test.ts` |
| 440 | Telegram bot removed or blocked, or made administrator; Telegram group with a new number | `M/workflows/telegram/follow-membership.ts`, `M/workflows/messages/report-blocked-chat.ts`, `M/workflows/telegram/move-chat.ts` | built | `workflows/messages/report-blocked-chat.test.ts` |
| 441 | New customer account | `M/workflows/account/finish-sign-in.ts` | built | `integration/account/finish-sign-in.test.ts` |
| 442 | Newsletter opt-out that did not reach Brevo | `M/workflows/newsletter/send-opt-out.ts` | built | `workflows/newsletter/switch-off.test.ts` |
| 443 | Email address that must be put back by hand | `M/workflows/account/email-undo.ts` | built | **look** |
| 444 | Dish sold below its stock | `M/workflows/stock/report-stock.ts` | built | `workflows/stock/choice-stock.test.ts` |
| 445 | Dish without a VAT rate, preorder dish without a stock limit, keys that cannot be read | `M/workflows/catalogue/check-dish.ts`, `M/workflows/settings/report-unreadable-key.ts` | built | `workflows/settings/report-unreadable-key.test.ts` |

## Messages to customers

**To look at in the round:** Do the action in the account, or refund a dish: one mail, to the right address, with a link that works once.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 451 | By email, with an address: order confirmation | `M/workflows/orders/order-messages.ts` | built | `workflows/refunds/cancel-order.test.ts` |
| 452 | By email, with an address: reminder | `M/workflows/order-messages/send-reminders.ts` | built | `workflows/order-messages/send-reminders.test.ts` |
| 453 | By email, with an address: ready | `M/workflows/orders/make-ready.ts` | built | `integration/catalogue/set-dish-stock.test.ts` |
| 454 | By email, with an address: cancelled | `M/workflows/orders/order-messages.ts`, `M/workflows/refunds/finish-cancel.ts` | built | `workflows/refunds/cancel-order.test.ts` |
| 455 | By email, with an address: full or partial refund | `M/workflows/order-messages/queue-refund-message.ts` | built | **look** |
| 456 | By email, with an address: payment failed with a link to order again | `M/workflows/payments/settle-payment.ts` | built | `workflows/payments/settle-payment.test.ts` |
| 457 | By email, with an address: payment link | `M/workflows/orders/queue-payment-link.ts`, `M/workflows/orders/enter-order.ts`, `M/workflows/orders/settle-difference.ts` | built | `integration/money/enter-order.test.ts` |
| 458 | By email, with an address: order details sent again | `M/workflows/order-messages/send-order-message.ts`, `M/workflows/orders/settle-difference.ts` | built | `workflows/order-messages/send-order-message.test.ts` |
| 459 | By email, with an address: a note from staff | `M/workflows/order-messages/send-order-message.ts` | built | `workflows/order-messages/send-order-message.test.ts` |
| 460 | By email, with an address: review request | `M/workflows/review-requests/send-review-requests.ts` | built | `scripts/shop/reviews.test.ts` |
| 461 | By SMS: order ready | `M/workflows/orders/make-ready.ts` | built | `integration/catalogue/set-dish-stock.test.ts` |
| 462 | By SMS: order delayed | `M/workflows/orders/delay-order.ts` | built | `integration/money/move-order.test.ts` |
| 463 | By SMS: for a guest without email also the confirmation with a link | `M/workflows/messages/channels.ts` | built | `workflows/messages/channels.test.ts` |
| 464 | By SMS: and a cancellation | `M/workflows/messages/channels.ts` | built | `workflows/messages/channels.test.ts` |
| 465 | Account: new account | `M/workflows/account/finish-sign-in.ts` | built | `integration/account/finish-sign-in.test.ts` |
| 466 | Account: sign-in link | `M/workflows/account/ask-sign-in-link.ts` | built | `workflows/account/sign-in-link.test.ts` |
| 467 | Account: forgotten password | `M/workflows/account/passwords.ts` | built | **look** |
| 468 | Account: new email address to confirm | `M/workflows/account/email-change.ts` | built | **look** |
| 469 | Account: "this was not me" link to the old address | `M/workflows/account/email-change.ts` | built | **look** |
| 470 | Account: "your password was changed" | `M/workflows/account/passwords.ts` | built | **look** |
| 471 | Account: "your email address was changed" | `M/workflows/customers/correct-customer.ts`, `M/workflows/account/email-undo.ts` | built | **look** |
| 472 | Privacy: confirming a request to see or erase data | `M/workflows/account/privacy-request.ts` | built | `workflows/account/privacy-request.test.ts` |
| 473 | Privacy: and its result | `M/workflows/customers/export-person.ts`, `M/workflows/customers/erase-person.ts` | built | `workflows/stored-shapes.test.ts` |
| 474 | Looked at on the live shop: receipt or invoice mail | `M/workflows/documents/receipt-mail.ts`, `M/subscribers/printing/order-picked-up.ts` | built | `workflows/documents/receipt-mail.test.ts` |
| 475 | Looked at on the live shop: order on hold | `M/workflows/payments/settle-payment.ts` | built | `workflows/payments/settle-payment.test.ts` |
| 476 | Looked at on the live shop: order withdrawal to customer and staff | `M/workflows/checkout/ask-withdrawal.ts` | built | `workflows/checkout/ask-withdrawal.test.ts` |
| 477 | Looked at on the live shop: notices in the WooCommerce phone app | `M/workflows/telegram/sync-card.ts` | different on purpose | `workflows/telegram/repair-cards.test.ts` |
| 478 | Looked at on the live shop: weekly mail overview | `M/modules/system/status/collect.ts` | different on purpose | `modules/system/status/collect.test.ts` |
| 479 | Other: receipt of the contact form | `M/workflows/requests/take-request.ts` | built | `integration/requests/take-request.test.ts` |
| 480 | Other: confirmation of a newsletter signup | `M/workflows/newsletter/send-signup.ts`, `M/scripts/shop/newsletter.ts` | built | `workflows/newsletter/send-signup.test.ts` |
| 481 | Other: stock alert and its confirmation | `M/workflows/menu/ask-stock-alert.ts`, `M/workflows/stock-alerts/confirm-stock-alert.ts`, `M/workflows/stock-alerts/send-stock-alerts.ts` | built | `workflows/menu/ask-stock-alert.test.ts` |

## Every email

**To look at in the round:** The same mails in `bun run mails`: look, words and plain text.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 487 | To customers (34): Afhaalbevestiging | `M/workflows/orders/order-messages.ts` | built | `workflows/refunds/cancel-order.test.ts` |
| 488 | To customers (34): Afhaalbevestiging, contant betalen | `M/workflows/orders/order-messages.ts` | built | `workflows/refunds/cancel-order.test.ts` |
| 489 | To customers (34): Afhaalbevestiging met korting | `M/workflows/orders/order-messages.ts` | built | `workflows/refunds/cancel-order.test.ts` |
| 490 | To customers (34): Afhaalherinnering | `M/workflows/order-messages/send-reminders.ts` | built | `workflows/order-messages/send-reminders.test.ts` |
| 491 | To customers (34): Klaar om op te halen | `M/workflows/orders/make-ready.ts` | built | `integration/catalogue/set-dish-stock.test.ts` |
| 492 | To customers (34): Geannuleerd | `M/workflows/orders/order-messages.ts`, `M/workflows/refunds/finish-cancel.ts` | built | `workflows/refunds/cancel-order.test.ts` |
| 493 | To customers (34): Geannuleerd, niet betaald | `M/workflows/payments/expire-hold.ts` | built | `workflows/payments/expire-hold.test.ts` |
| 494 | To customers (34): Beoordeling vragen | `M/workflows/review-requests/send-review-requests.ts` | built | `scripts/shop/reviews.test.ts` |
| 495 | To customers (34): Bestelling ontvangen | `M/workflows/orders/order-messages.ts` | built | `workflows/refunds/cancel-order.test.ts` |
| 496 | To customers (34): Bestelling afgerond | `M/workflows/orders/hand-over.ts` | built | `telegram/screens/order-actions.test.ts` |
| 497 | To customers (34): Geannuleerd, standaard | `M/workflows/orders/order-messages.ts` | built | `workflows/refunds/cancel-order.test.ts` |
| 498 | To customers (34): In de wacht | `M/workflows/payments/settle-payment.ts` | built | `workflows/payments/settle-payment.test.ts` |
| 499 | To customers (34): Betaling mislukt | `M/workflows/payments/settle-payment.ts` | built | `workflows/payments/settle-payment.test.ts` |
| 500 | To customers (34): Betaallink | `M/workflows/orders/queue-payment-link.ts`, `M/workflows/orders/enter-order.ts`, `M/workflows/orders/settle-difference.ts` | built | `integration/money/enter-order.test.ts` |
| 501 | To customers (34): Bestelgegevens, betaald | `M/workflows/order-messages/send-order-message.ts`, `M/workflows/orders/settle-difference.ts` | built | `workflows/order-messages/send-order-message.test.ts` |
| 502 | To customers (34): Terugbetaald | `M/workflows/order-messages/queue-refund-message.ts` | built | **look** |
| 503 | To customers (34): Gedeeltelijk terugbetaald | `M/workflows/order-messages/queue-refund-message.ts` | built | **look** |
| 504 | To customers (34): Notitie bij bestelling | `M/workflows/order-messages/send-order-message.ts` | built | `workflows/order-messages/send-order-message.test.ts` |
| 505 | To customers (34): Kassabon | `M/workflows/documents/receipt-mail.ts`, `M/subscribers/printing/order-picked-up.ts` | built | `workflows/documents/receipt-mail.test.ts` |
| 506 | To customers (34): Kassabon, terugbetaald | `M/workflows/documents/receipt-mail.ts`, `M/subscribers/printing/refund-done.ts` | built | `workflows/documents/receipt-mail.test.ts` |
| 507 | To customers (34): Wachtwoord gewijzigd | `M/workflows/account/passwords.ts` | built | **look** |
| 508 | To customers (34): E-mailadres gewijzigd | `M/workflows/customers/correct-customer.ts`, `M/workflows/account/email-undo.ts` | built | **look** |
| 509 | To customers (34): Nieuw account, wachtwoord instellen | `M/workflows/customers/correct-customer.ts` | built | **look** |
| 510 | To customers (34): Nieuw account, eigen wachtwoord | `M/workflows/account/finish-sign-in.ts` | built | `integration/account/finish-sign-in.test.ts` |
| 511 | To customers (34): Nieuw wachtwoord | `M/workflows/account/passwords.ts` | built | **look** |
| 512 | To customers (34): E-mailadres bevestigen | `M/workflows/account/claim-orders.ts` | built | `workflows/account/claim-orders.test.ts` |
| 513 | To customers (34): Inloglink | `M/workflows/account/ask-sign-in-link.ts` | built | `workflows/account/sign-in-link.test.ts` |
| 514 | To customers (34): Nieuw e-mailadres bevestigen | `M/workflows/account/email-change.ts` | built | **look** |
| 515 | To customers (34): E-mailadres wijzigen: melding aan het oude adres | `M/workflows/account/email-change.ts` | built | **look** |
| 516 | To customers (34): Nieuwsbrief: aanmelding bevestigen (live verstuurt Brevo deze) | `M/workflows/newsletter/send-signup.ts`, `M/scripts/shop/newsletter.ts` | built | `workflows/newsletter/send-signup.test.ts` |
| 517 | To customers (34): Inloglink na afrekenen (no screen of today starts it; it is built) | `M/workflows/account/make-account-from-order.ts` | built | `integration/account/make-account-from-order.test.ts` |
| 518 | To customers (34): WordPress: inloggegevens | `M/workflows/staff/invite-staff.ts` | built | `workflows/staff/invite-staff.test.ts` |
| 519 | To customers (34): WordPress: nieuw wachtwoord | `M/subscribers/staff-messages/password.ts` | built | `subscribers/staff-messages/staff-messages.test.ts` |
| 520 | To customers (34): WordPress: nieuw e-mailadres bevestigen | `M/subscribers/staff-messages/verification.ts` | built | `subscribers/staff-messages/staff-messages.test.ts` |
| 521 | To the shop's mailbox (16): nieuwe bestelling | `M/workflows/place/order-received.ts` | built | `integration/money/order-received.test.ts` |
| 522 | To the shop's mailbox (16): bestelling geannuleerd | `M/workflows/refunds/finish-cancel.ts`, `M/workflows/payments/expire-hold.ts` | built | `workflows/payments/expire-hold.test.ts` |
| 523 | To the shop's mailbox (16): bestelling mislukt | `M/workflows/payments/settle-payment.ts` | built | `workflows/payments/settle-payment.test.ts` |
| 524 | To the shop's mailbox (16): nieuw beheeradres bevestigen | `M/workflows/shop-mailbox/change-mailbox.ts` | built | `workflows/shop-mailbox/change-mailbox.test.ts` |
| 525 | To the shop's mailbox (16): beheeradres gewijzigd | `M/workflows/shop-mailbox/confirm-mailbox.ts` | built | `workflows/shop-mailbox/change-mailbox.test.ts` |
| 526 | To the shop's mailbox (16): nieuw account | `M/workflows/account/finish-sign-in.ts` | built | `integration/account/finish-sign-in.test.ts` |
| 527 | To the shop's mailbox (16): terugbetaling mislukt | `M/workflows/refunds/send-refund.ts`, `M/workflows/payments/sync-refunds.ts` | built | `workflows/payments/sync-payments.test.ts` |
| 528 | To the shop's mailbox (16): nieuwsbrief-afmelding verwerken | `M/workflows/newsletter/send-opt-out.ts` | built | `workflows/newsletter/switch-off.test.ts` |
| 529 | To the shop's mailbox (16): lage voorraad | `M/workflows/stock/report-stock.ts` | built | `workflows/stock/choice-stock.test.ts` |
| 530 | To the shop's mailbox (16): uitverkocht | `M/workflows/stock/report-stock.ts` | built | `workflows/stock/choice-stock.test.ts` |
| 531 | To the shop's mailbox (16): nabestelling | `M/workflows/stock/report-stock.ts` | built | `workflows/stock/choice-stock.test.ts` |
| 532 | To the shop's mailbox (16): betaalmethode ingeschakeld | `M/workflows/settings/after-settings.ts` | built | `workflows/settings/after-settings.test.ts` |
| 533 | To the shop's mailbox (16): Mino Punten-boeking mislukt | `M/workflows/orders/order-points.ts`, `M/workflows/customers/expire-points.ts` | built | `workflows/customers/check-order-points.test.ts` |
| 534 | To the shop's mailbox (16): Mino Punten-saldo onvoldoende | `M/workflows/orders/order-points.ts`, `M/workflows/payments/take-again.ts` | built | `workflows/customers/check-order-points.test.ts` |
| 535 | To the shop's mailbox (16): negatief Mino Punten-saldo | `M/workflows/orders/order-points.ts` | built | `workflows/customers/check-order-points.test.ts` |
| 536 | To the shop's mailbox (16): Mino Punten-boeking overgeslagen | `M/workflows/orders/order-points.ts` | built | `workflows/customers/check-order-points.test.ts` |
| 537 | Per form (catering, contact, newsletter): confirmation to the sender | `M/workflows/requests/take-request.ts` | built | `integration/requests/take-request.test.ts` |
| 538 | Per form (catering, contact, newsletter): a message to the shop | `M/workflows/requests/take-request.ts`, `M/workflows/requests/mails.ts` | built | `workflows/requests/mails.test.ts` |
| 539 | Per form (catering, contact, newsletter): and a message to the shop when the request is doubtful | `M/workflows/requests/take-request.ts` | built | `integration/requests/take-request.test.ts` |
| 540 | From WordPress, WooCommerce or plugins (29): Beheer: WordPress-update mislukt | - | different on purpose | - |
| 541 | From WordPress, WooCommerce or plugins (29): Beheer: genoemd in een notitie | - | different on purpose | - |
| 542 | From WordPress, WooCommerce or plugins (29): Beheer: WooCommerce-rapport klaar | `apps/medusa/medusa-config.ts` | different on purpose | - |
| 543 | From WordPress, WooCommerce or plugins (29): Beheer: WooCommerce-app aangemeld | - | different on purpose | - |
| 544 | From WordPress, WooCommerce or plugins (29): Beheer: afbeeldingen verkleind | - | different on purpose | - |
| 545 | From WordPress, WooCommerce or plugins (29): Beheer: weekoverzicht van de e-mail | - | different on purpose | - |
| 546 | From WordPress, WooCommerce or plugins (29): WordPress: gegevens opvragen bevestigen | `M/workflows/account/privacy-request.ts` | built | `workflows/account/privacy-request.test.ts` |
| 547 | From WordPress, WooCommerce or plugins (29): WordPress: gegevens wissen bevestigen | `M/workflows/account/privacy-request.ts` | built | `workflows/account/privacy-request.test.ts` |
| 548 | From WordPress, WooCommerce or plugins (29): WordPress: gegevens klaar | `M/workflows/customers/export-person.ts` | built | `integration/customers/export-person.test.ts` |
| 549 | From WordPress, WooCommerce or plugins (29): WordPress: gegevens gewist | `M/workflows/customers/erase-person.ts` | built | `workflows/stored-shapes.test.ts` |
| 550 | From WordPress, WooCommerce or plugins (29): Beheer: gegevensverzoek bevestigd | `M/workflows/account/privacy-request.ts` | built | `workflows/account/privacy-request.test.ts` |
| 551 | From WordPress, WooCommerce or plugins (29): Beheer: WordPress nieuw account | `M/workflows/account/finish-sign-in.ts` | built | `integration/account/finish-sign-in.test.ts` |
| 552 | From WordPress, WooCommerce or plugins (29): Beheer: wachtwoord gewijzigd | `M/workflows/account/passwords.ts`, `M/subscribers/staff-messages/password-changed.ts` | built | `subscribers/staff-messages/staff-messages.test.ts` |
| 553 | From WordPress, WooCommerce or plugins (29): Beheer: nieuwe beoordeling | `M/workflows/customers/tell-new-review.ts` | built | `integration/customers/reviews.test.ts` |
| 554 | From WordPress, WooCommerce or plugins (29): Beheer: beoordeling goedkeuren | `M/workflows/customers/tell-new-review.ts` | built | `integration/customers/reviews.test.ts` |
| 555 | From WordPress, WooCommerce or plugins (29): Beheer: plugins bijgewerkt | - | different on purpose | - |
| 556 | From WordPress, WooCommerce or plugins (29): Beheer: plugin-update mislukt | - | different on purpose | - |
| 557 | From WordPress, WooCommerce or plugins (29): Beheer: WordPress bijgewerkt | - | different on purpose | - |
| 558 | From WordPress, WooCommerce or plugins (29): Beheer: technisch probleem | `M/lib/jobs/run-job.ts` | built | `lib/jobs/run-job.test.ts` |
| 559 | From WordPress, WooCommerce or plugins (29): Kassabon, gedeeltelijk terugbetaald | `M/workflows/documents/receipt-mail.ts` | built | `workflows/documents/receipt-mail.test.ts` |
| 560 | From WordPress, WooCommerce or plugins (29): Annulering aangevraagd | `M/workflows/checkout/ask-withdrawal.ts` | built | `workflows/checkout/ask-withdrawal.test.ts` |
| 561 | From WordPress, WooCommerce or plugins (29): Beheer: annulering aangevraagd | `M/workflows/checkout/ask-withdrawal.ts` | built | `workflows/checkout/ask-withdrawal.test.ts` |
| 562 | From WordPress, WooCommerce or plugins (29): Verzending aangemaakt | - | different on purpose | - |
| 563 | From WordPress, WooCommerce or plugins (29): Verzending gewijzigd | - | different on purpose | - |
| 564 | From WordPress, WooCommerce or plugins (29): Verzending verwijderd | - | different on purpose | - |
| 565 | From WordPress, WooCommerce or plugins (29): Voorraadmelding bevestigen | `M/workflows/menu/ask-stock-alert.ts` | built | `workflows/menu/ask-stock-alert.test.ts` |
| 566 | From WordPress, WooCommerce or plugins (29): Voorraadmelding bevestigd | `M/workflows/stock-alerts/confirm-stock-alert.ts` | built | `workflows/stock-alerts/answer-stock-alert.test.ts` |
| 567 | From WordPress, WooCommerce or plugins (29): Weer op voorraad | `M/workflows/stock-alerts/send-stock-alerts.ts` | built | `workflows/stock-alerts/send-stock-alerts.test.ts` |
| 568 | From WordPress, WooCommerce or plugins (29): Beoordeling vragen, van WooCommerce | `M/workflows/review-requests/send-review-requests.ts` | different on purpose | `scripts/shop/reviews.test.ts` |
| 569 | Also sent today, missing in the test list (3): Maak je account aan | `M/workflows/account/ask-sign-in-link.ts` | built | `workflows/account/sign-in-link.test.ts` |
| 570 | Also sent today, missing in the test list (3): Inloggen op je account | `M/workflows/account/ask-sign-in-link.ts` | built | `workflows/account/sign-in-link.test.ts` |
| 571 | Also sent today, missing in the test list (3): E-mailadres handmatig terugzetten | `M/workflows/account/email-undo.ts` | built | **look** |

## Reports

**To look at in the round:** "Cijfers", tab with the standard reports: stock and tax open, and the file downloads.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 577 | Staff: sales | `M/workflows/reports/read/staff-figures.ts` | built | `workflows/reports/read/compare.test.ts` |
| 578 | Staff: orders | `M/workflows/reports/read/staff-figures.ts` | built | `workflows/reports/read/compare.test.ts` |
| 579 | Staff: best-selling dishes | `M/workflows/reports/read/staff-figures.ts` | built | `workflows/reports/read/compare.test.ts` |
| 580 | Staff: busiest hours | `M/workflows/reports/read/staff-figures.ts` | built | `workflows/reports/read/compare.test.ts` |
| 581 | Staff: figures per day | `M/workflows/reports/read/staff-figures.ts` | built | `workflows/reports/read/compare.test.ts` |
| 582 | Staff: order source | `M/workflows/reports/read/staff-figures.ts` | built | `workflows/reports/read/compare.test.ts` |
| 583 | Staff: payment method | `M/workflows/reports/read/staff-figures.ts` | built | `workflows/reports/read/compare.test.ts` |
| 584 | Staff: outcome | `M/workflows/reports/read/staff-figures.ts` | built | `workflows/reports/read/compare.test.ts` |
| 585 | Staff: comparison with earlier periods | `M/workflows/reports/read/compare.ts` | built | `workflows/reports/read/compare.test.ts` |
| 586 | Staff: cash received and still due | `M/workflows/reports/read/money-facts.ts`, `M/jobs/evening-report.ts` | built | `workflows/reports/read/money-facts.test.ts` |
| 587 | Owner: day | `M/workflows/reports/read/owner-figures.ts`, `M/jobs/google-figures.ts` | built | `jobs/google-figures.test.ts` |
| 588 | Owner: week and month with orders | `M/workflows/reports/read/owner-figures.ts` | built | `workflows/reports/read/owner-figures.test.ts` |
| 589 | Owner: visitors | `M/workflows/reports/read/google/analytics.ts` | built | `lib/google/pretend-figures.test.ts` |
| 590 | Owner: Google search and Google business profile together | `M/workflows/reports/read/google/search.ts`, `M/workflows/reports/read/google/profile.ts` | built | `lib/google/pretend-figures.test.ts` |
| 591 | On request: points | `M/workflows/reports/read/points.ts` | built | `telegram/commands/puntenstats.test.ts` |
| 592 | On request: deposits | `M/workflows/reports/read/deposits.ts` | built | `scripts/shop/report.test.ts` |
| 593 | On request: preorders | `M/workflows/reports/read/preorders.ts` | built | `telegram/commands/statiegeld.test.ts` |
| 594 | On request: reviews | `M/workflows/reports/read/reviews.ts` | built | `workflows/reports/read/reviews.test.ts` |
| 595 | On request: Zoekwoorden | `M/workflows/reports/read/search-words.ts`, `M/workflows/search/count-search-word.ts` | built | `workflows/reports/read/search-words.test.ts` |
| 596 | Standard shop reports: orders | `M/workflows/reports/read/standard/orders.ts` | built | `workflows/reports/read/standard/orders.test.ts` |
| 597 | Standard shop reports: dishes | `M/workflows/reports/read/standard/dishes.ts` | built | `workflows/reports/read/standard/dishes.test.ts` |
| 598 | Standard shop reports: categories | `M/workflows/reports/read/standard/categories.ts` | built | `workflows/reports/read/standard/dishes.test.ts` |
| 599 | Standard shop reports: coupons | `M/workflows/reports/read/standard/coupons.ts` | built | `workflows/reports/read/standard/customers.test.ts` |
| 600 | Standard shop reports: customers | `M/workflows/reports/read/standard/customers.ts` | built | `workflows/reports/read/standard/customers.test.ts` |
| 601 | Standard shop reports: stock and tax | `M/workflows/reports/read/standard/stock.ts`, `M/workflows/reports/read/standard/vat.ts` | built | **look** |
| 602 | Downloads: PDF | `M/workflows/reports/make-report.ts` | built | `telegram/commands/cijfers.test.ts` |
| 603 | Downloads: image and table file | `M/workflows/reports/make-report.ts`, `M/workflows/reports/table-file.ts` | built | `telegram/commands/cijfers.test.ts` |

## Printing

**To look at in the round:** Page "Bonnen": pair, choose printer and paper, preview, test receipt, with the pretend printer.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 609 | Hold and release | `M/workflows/printing/handle-print-job.ts`, `M/workflows/printing/print-receipt.ts` | built | `telegram/screens/receipt.test.ts` |
| 610 | automatic release | `M/workflows/printing/print-receipt.ts` | built | `telegram/screens/receipt.test.ts` |
| 611 | pair and revoke a station | `M/workflows/printing/save-station.ts` | built | **look** |
| 612 | default printer and paper size | `M/admin/routes/bonnen/print-settings.tsx` | built | **look** |
| 613 | station online or not | `M/admin/routes/bonnen/stations.tsx` | built | `admin/routes/bonnen/stations.test.tsx` |
| 614 | preview | `M/admin/routes/bonnen/receipt-preview.tsx` | built | **look** |
| 615 | test receipt | `M/api/admin/shop/printing/test/route.ts` | built | **look** |
| 616 | sound | `M/admin/routes/bonnen/announcements.ts` | built | `admin/routes/bonnen/announcements.test.ts` |
| 617 | retry | `M/workflows/printing/handle-print-job.ts` | built | `integration/printing/connector.test.ts` |
| 618 | cancel | `M/workflows/printing/handle-print-job.ts` | built | `integration/printing/connector.test.ts` |
| 619 | reprint | `M/workflows/printing/print-receipt.ts` | built | `telegram/screens/receipt.test.ts` |
| 620 | and a check before an uncertain job is tried again | `M/workflows/printing/handle-print-job.ts` | built | `integration/printing/connector.test.ts` |
| 621 | The connector's code and the pairing of the computers in the shop | `packages/connector/src/print-connector/main.ts` | built | **look** |

## Form requests

**To look at in the round:** Page "Aanvragen": filter by form and period, and handle several at once, at 390 and 1280.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 627 | Read and unread with a count | `M/workflows/requests/read-requests.ts` | different on purpose | `telegram/screens/request.test.ts` |
| 628 | inbox | `M/workflows/requests/request-views.ts` | built | `admin/routes/aanvragen/table.test.tsx` |
| 629 | doubtful | `M/workflows/requests/judge.ts` | built | `workflows/requests/judge.test.ts` |
| 630 | spam and trash | `M/workflows/requests/handle-request.ts` | built | `telegram/screens/request.test.ts` |
| 631 | restore and delete for good | `M/workflows/requests/handle-request.ts` | built | `telegram/screens/request.test.ts` |
| 632 | assign | `M/workflows/requests/handle-request.ts` | built | `telegram/screens/request.test.ts` |
| 633 | unassign | `M/workflows/requests/handle-request.ts` | built | `telegram/screens/request.test.ts` |
| 634 | close and reopen | `M/workflows/requests/handle-request.ts` | built | `telegram/screens/request.test.ts` |
| 635 | search | `M/workflows/requests/read-requests.ts` | built | `telegram/screens/request.test.ts` |
| 636 | filter by form and period | `M/admin/routes/aanvragen/page.tsx` | built | **look** |
| 637 | bulk changes | `M/api/admin/shop/requests/many/route.ts` | built | **look** |
| 638 | a repeated request is kept once | `M/workflows/requests/repeat.ts` | built | `workflows/requests/repeat.test.ts` |

## Data that moves

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 644 | Customers, addresses, sign-in methods, saved dishes, allergens to avoid, message choices | private scripts, row 07 | writer and comparison are written | rehearsal |
| 645 | Marketing opt-outs with the key that makes them usable, newsletter consent, signups waiting for confirmation, stock alerts | private scripts, row 12 | writer and comparison are written | rehearsal |
| 646 | Orders with their numbers, notes, history, refunds and payment references | private scripts, row 09 + 10 | writer and comparison are written | rehearsal |
| 647 | "already sent" marks of messages, prints and statistics | private scripts, row 16 | writer and comparison are written | rehearsal |
| 648 | Points with every entry, expiry and balances that do not count yet | private scripts, row 11 | writer and comparison are written | rehearsal |
| 649 | Coupons with use per person | private scripts, row 08 | writer and comparison are written | rehearsal |
| 650 | reviews, also those waiting for approval | private scripts, row 12 | writer and comparison are written | rehearsal |
| 651 | Dishes, choices, stock, packages, categories, allergens, ingredients, diets, preorders, deposits | private scripts, row 03 + 04 + 05 | writer and comparison are written | rehearsal |
| 652 | Pages, articles, questions, menus, photos with folders, menu designs, legal texts | private scripts, row 02 + 06 | writer and comparison are written | rehearsal |
| 653 | Closed days, days with other hours, all settings | private scripts, row 01 | writer and comparison are written | rehearsal |
| 654 | Form requests | private scripts, row 13 | writer and comparison are written | rehearsal |
| 655 | the staff action log | private scripts, row 14-log | writer and comparison are written | rehearsal |
| 656 | staff and their Telegram accounts | private scripts, row 14-staff | writer and comparison are written | rehearsal |
| 657 | printer stations and print history | private scripts, row 15 | writer and comparison are written | rehearsal |
| 658 | Redirects, former addresses of pages and categories, and the addresses of printed QR codes | private scripts, row 06-addresses | writer and comparison are written | rehearsal |
| 659 | Name and phone of another collector on old orders, and form fields that new forms no longer ask | private scripts, row 09 + 13 | writer and comparison are written | rehearsal |
| 660 | Quotes, partner logos, preferred pickup times, personal refusal of measuring | private scripts, row 06 + 07 | writer and comparison are written | rehearsal |
| 661 | Search titles and descriptions per page and category, and the origin of orders | private scripts, row 06 + 09 | writer and comparison are written | rehearsal |
| 662 | Every price with the dates it was valid, as far as the backups of the last 30 days show it | private scripts, row 03-prices | writer and comparison are written | rehearsal |

## Menu designs

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 668 | two designs for the shop TV | `W/content/designs/classic.ts`, `W/content/designs/creme.ts` | built | `features/menu-designs/design-fields.test.ts` |
| 669 | a tri-fold | `W/content/designs/trifold.ts` | built | `features/menu-designs/design-fields.test.ts` |
| 670 | a table menu | `W/content/designs/table.ts` | built | `features/menu-designs/design-fields.test.ts` |
| 671 | a grill menu | `W/content/designs/grillmenu.ts` | built | `features/menu-designs/design-fields.test.ts` |
| 672 | a menu card for print | `W/content/designs/menucard.ts` | built | `features/menu-designs/design-fields.test.ts` |
| 673 | own settings and downloads as image PDF or bundle | `W/features/menu-designs/files/files-to-make.ts` | different on purpose | `features/menu-designs/files/files-to-make.test.ts` |

## Page blocks

**To look at in the round:** Open the page that has the block, at 390 and 1280, and change it once in Payload: the page follows. An anchor scrolls to its block.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 681 | Accordion | `W/blocks/accordion/questions-of.ts`, `W/views/page-records.tsx` | built | `blocks/accordion/questions-of.test.ts` |
| 682 | Account dashboard | `W/features/account/account-dashboard.tsx` | built | **look** |
| 683 | Bundle | `W/blocks/bundle/bundle.tsx` | built | `blocks/bundle/bundle.test.ts` |
| 684 | Cart | `W/blocks/cart/cart.tsx` | built | `blocks/cart/cart-block.test.tsx` |
| 685 | Checkout | `W/features/checkout/checkout-screen.tsx` | built | **look** |
| 686 | Company details | `W/blocks/company-details/company-details.tsx`, `W/views/contact/contact-view.tsx` | built | **look** |
| 687 | Consent switches | `W/features/consent/switches.tsx` | built | `features/consent/switches.test.tsx` |
| 688 | Cookie list | `W/features/consent/cookie-table.tsx` | built | `features/consent/cookie-table.test.tsx` |
| 689 | Counter | `W/blocks/counter/counter.tsx` | built | **look** |
| 690 | Form | `W/blocks/form/form.tsx`, `W/views/catering/catering-view.tsx` | built | `blocks/form-block.test.tsx` |
| 691 | Google map | `W/blocks/google-map/google-map.tsx`, `W/views/parts/visit.tsx` | built | `blocks/google-map-block.test.tsx` |
| 692 | Hero header compact | `W/blocks/product-overview/order-page.tsx` | built | **look** |
| 693 | Image grid | `W/blocks/image-grid/image-grid.tsx` | built | **look** |
| 694 | Knowledge base | `W/views/knowledge-base/knowledge-base-view.tsx` | built | **look** |
| 695 | Latest articles | `W/blocks/latest-articles/latest-articles.tsx` | built | **look** |
| 696 | Menu board | `W/blocks/menu-board/menu-board.tsx` | built | **look** |
| 697 | Menu book | `W/blocks/menu-book/menu-settings.ts`, `W/features/menu/card/card-data.ts` | built | `blocks/menu-book/menu-settings.test.ts` |
| 698 | Ordering facts | `W/blocks/ordering-facts/facts-from-settings.ts` | built | `blocks/ordering-facts/facts-from-settings.test.ts` |
| 699 | Photo gallery | `W/blocks/photo-gallery/photo-gallery.tsx`, `W/views/parts/photo-strip.tsx` | built | **look** |
| 700 | Product overview | `W/blocks/product-overview/order-page.tsx` | built | **look** |
| 701 | Product selection | `W/blocks/product-selection/product-selection.tsx` | built | `blocks/product-selection/product-selection.test.ts` |
| 702 | Shop hero | `W/blocks/shop-hero/shop-hero.tsx`, `W/views/parts/opening-of.ts` | built | **look** |
| 703 | Slider quote | `W/views/parts/quotes-of.ts` | built | `views/parts/quotes-of.test.ts` |
| 704 | Split content | `W/views/home/home-data.ts`, `W/views/menu/menu-order.tsx` | built | `views/home/home-data.test.ts` |
| 705 | Split icon | `W/views/parts/drawing-choices.ts` | built | `views/parts/drawing-choices.test.ts` |
| 706 | Anchor of every block | `W/views/anchors.ts` | built | **look** |
| 707 | Welcome offer | `W/features/cart/welcome/read-welcome.ts` | built | `features/cart/welcome/read-welcome.test.ts` |

## Fields per kind of content

**To look at in the round:** Fill in every field of the line once, save, and see it on the site.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 713 | Dish | `W/features/dish/page/dish-page.tsx`, `M/api/rules/catalogue.ts` | different on purpose | `api/rules/catalogue.test.ts` |
| 714 | Choices of a dish | `M/admin/components/catalogue/choice-answers.tsx` | different on purpose | - |
| 715 | Choice group | `M/admin/components/catalogue/choice-group-form.tsx`, `M/admin/components/catalogue/choice-form.tsx` | different on purpose | `admin/components/catalogue/choice-group-form.test.tsx` |
| 716 | Package | `M/admin/components/catalogue/package-form.tsx`, `W/features/dish/page/package-page.tsx` | built | `admin/components/catalogue/package-form.test.tsx` |
| 717 | Coupon | `M/telegram/commands/coupon.ts` | built | **look** |
| 718 | Category | `M/admin/widgets/category-details.tsx` | built | **look** |
| 719 | Menu item | `W/content/collections/menus.ts`, `W/components/frame/navigation.ts` | built | `components/frame/navigation.test.ts` |
| 720 | Quote, partner logo, question, article | `W/content/collections/quotes.ts`, `W/content/collections/logos.ts`, `W/content/collections/questions.ts` | built | **look** |
| 721 | Address of a customer | `W/features/account/addresses/address-fields.tsx`, `M/admin/components/customers/address-book.tsx` | built | **look** |
| 722 | All content | `W/content/versions.ts`, `W/content/collections/pages.ts`, `W/content/hooks/clean-svg.ts` | built | `content/hooks/clean-svg.test.ts` |

## Other things customers have

**To look at in the round:** `/diet/` with a diet opens its dishes. With Algolia off, searching still finds dishes. The menu board remembers light or dark. The second domain is looked at on the evening.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 728 | Preferred pickup time in the account, chosen beforehand at the checkout | `W/features/account/preferences/pickup-time.tsx`, `M/workflows/checkout/read-pickup-for-cart.ts` | built | `workflows/checkout/read-pickup-for-cart.test.ts` |
| 729 | WhatsApp as a way to contact, in the footer and on Contact | `W/components/frame/site-footer.tsx`, `W/views/contact/contact-options.ts` | built | `components/frame/site-footer.test.tsx` |
| 730 | News feed (RSS) of the articles | `W/app/feed/route.ts` | built | `app/feed.test.tsx` |
| 731 | Pages per diet, next to the ones per allergen and ingredient | `W/app/(site)/diet/[term]/page.tsx` | built | **look** |
| 732 | In articles: dish names become links by themselves, up to 4 matching dishes below, a catering invitation on the chosen article | `W/views/article/dish-links.ts`, `W/views/article/article-dishes.ts`, `W/views/article/article-invitation.ts` | built | `views/article/article-dishes.test.ts` |
| 733 | Search that keeps working when Algolia is down | `W/features/search/server/search-fallback.ts`, `M/search/dishes.ts` | built | **look** |
| 734 | The hint "order before ... for today" near closing time | `M/modules/pickup/times.ts`, `W/features/findability/structured-data/opening-hours.ts` | built | `modules/pickup/times.test.ts` |
| 735 | Light and dark choice on the menu board | `W/blocks/menu-board/menu-board.tsx` | built | **look** |
| 736 | The second domain of the owner that sends visitors to the shop, for now with a temporary redirect | `docker-compose.production.yml` | built | **look** |

## Cookies and services

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 742 | Functional: Shop, sign-in, page cache, Google sign-in, Mollie | `W/features/consent/services.ts` | built | `features/consent/cookie-table.test.tsx` |
| 743 | Statistics: Google Analytics, order origin | `W/features/measuring/follow-consent.ts`, `W/features/measuring/order-origin.ts` | built | `features/measuring/order-origin.test.ts` |
| 744 | Statistics: Microsoft Clarity, Algolia clicks | `W/features/measuring/clarity.ts`, `W/features/measuring/algolia-insights.ts` | built | `features/measuring/algolia-insights.test.ts` |
| 745 | Marketing: Google Maps (or with its own button), Google customer reviews | `W/blocks/google-map/google-map.tsx`, `W/views/parts/visit.tsx` | built | `blocks/google-map-block.test.tsx` |
| 746 | The list of cookies per service, with purpose and period | `W/features/consent/cookie-table.tsx` | built | `features/consent/cookie-table.test.tsx` |

## Measured events

**To look at in the round:** Do the action once and look at what the browser or the server sends: the event goes out once, with its values. Google itself gets nothing outside the live shop.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 752 | In the browser: add_to_cart | `W/features/cart/measure-cart.ts`, `W/features/measuring/flash.ts` | built | `features/cart/measure-cart.test.ts` |
| 753 | In the browser: add_to_wishlist | `W/features/menu/save-dish.tsx` | built | `features/menu/save-dish.test.tsx` |
| 754 | In the browser: coupon_applied | `W/features/cart/measure-cart.ts` | built | `features/cart/measure-cart.test.ts` |
| 755 | In the browser: coupon_rejected | `W/features/cart/measure-cart.ts` | built | `features/cart/measure-cart.test.ts` |
| 756 | In the browser: filter_menu | `W/features/menu/measure-lists.tsx` | built | `features/menu/measure-lists.test.tsx` |
| 757 | In the browser: login | `W/features/account/server/start-session.ts`, `W/features/measuring/flash.ts` | built | `features/account/server/start-session.test.ts` |
| 758 | In the browser: remove_from_wishlist | `W/features/menu/save-dish.tsx` | built | `features/menu/save-dish.test.tsx` |
| 759 | In the browser: review_submit | `W/features/reviews/review-form.tsx` | built | `features/reviews/review-form.test.tsx` |
| 760 | In the browser: search | `W/features/measuring/search-words.ts` | built | `features/measuring/search-words.test.ts` |
| 761 | In the browser: select_pickup_slot | `W/features/checkout/checkout-form.tsx` | built | `features/checkout/checkout-form.test.tsx` |
| 762 | In the browser: sign_up | `W/features/account/server/start-session.ts`, `W/features/measuring/flash.ts` | built | `features/account/server/start-session.test.ts` |
| 763 | In the browser: add_payment_info | `W/features/checkout/measure-checkout.ts` | built | `features/checkout/measure-checkout.test.ts` |
| 764 | In the browser: begin_checkout | `W/features/checkout/checkout-form.tsx` | built | `features/checkout/checkout-form.test.tsx` |
| 765 | In the browser: checkout_rejected | `W/features/checkout/measure-checkout.ts` | built | `features/checkout/measure-checkout.test.ts` |
| 766 | In the browser: delivery_click | `W/features/measuring/link-clicks.tsx` | built | `features/measuring/link-clicks.test.tsx` |
| 767 | In the browser: form_error | `W/features/requests/use-request-form.ts` | built | **look** |
| 768 | In the browser: generate_lead | `W/features/requests/use-request-form.ts` | built | **look** |
| 769 | In the browser: remove_from_cart | `W/features/cart/measure-cart.ts` | built | `features/cart/measure-cart.test.ts` |
| 770 | In the browser: select_item | `W/features/measuring/list-views.ts` | built | `features/measuring/list-views.test.tsx` |
| 771 | In the browser: view_cart | `W/features/cart/page/cart-screen.tsx` | built | `features/cart/page/cart-screen.test.tsx` |
| 772 | In the browser: view_item | `W/features/menu/measure-lists.tsx` | built | `features/menu/measure-lists.test.tsx` |
| 773 | In the browser: view_item_list | `W/features/measuring/list-views.ts` | built | `features/measuring/list-views.test.tsx` |
| 774 | In the browser: web_vital | `W/features/measuring/page-speed.tsx` | built | `features/measuring/page-speed.test.tsx` |
| 775 | From the server: order_placed | `M/subscribers/google-analytics/placed.ts` | built | **look** |
| 776 | From the server: purchase | `M/subscribers/google-analytics/picked-up.ts` | built | **look** |
| 777 | From Tag Manager: contact_click (phone, email, WhatsApp, directions) | `W/features/measuring/tag-manager.tsx` | built | `features/measuring/tag-manager.test.tsx` |
| 778 | From Tag Manager: scroll_depth (25, 50, 75, 100) | `W/features/measuring/tag-manager.tsx` | built | `features/measuring/tag-manager.test.tsx` |
| 779 | Algolia: dish viewed | `W/features/search/search-clicks.ts` | built | `features/search/search-clicks.test.ts` |
| 780 | Algolia: result clicked | `W/features/search/search-clicks.ts` | built | `features/search/search-clicks.test.ts` |
| 781 | Algolia: order completed | `M/workflows/measuring/send-algolia-order.ts` | built | `workflows/measuring/send-algolia-order.test.ts` |

## Limits on attempts

**To look at in the round:** Number, period and what happens without the counter were compared by script: all 42 are equal. In the round: one more than the limit is refused with a sentence in Dutch.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 787 | Ajax nonce | `M/api/rules/cart.ts` | built | **look** |
| 788 | Ajax bundle | `M/api/rules/cart.ts` | built | **look** |
| 789 | Ajax coupon | `M/api/rules/cart.ts` | built | **look** |
| 790 | Ajax cart | `M/api/rules/cart.ts`, `M/api/rules/checkout.ts`, `M/api/rules/menu.ts` | built | **look** |
| 791 | Checkout submit | `M/api/rules/checkout.ts` | built | **look** |
| 792 | Product review | `M/api/rules/menu.ts` | built | **look** |
| 793 | Site form | `M/api/rules/requests.ts` | built | **look** |
| 794 | Form start | `M/api/rules/requests.ts` | built | **look** |
| 795 | Form mail total | `M/workflows/requests/mails.ts` | built | `workflows/requests/mails.test.ts` |
| 796 | Doubtful form mail | `M/workflows/requests/mails.ts` | built | `workflows/requests/mails.test.ts` |
| 797 | Doubtful newsletter entry | `M/workflows/requests/take-request.ts` | built | `integration/requests/take-request.test.ts` |
| 798 | Form receipt | `M/workflows/requests/mails.ts` | built | `workflows/requests/mails.test.ts` |
| 799 | Login ip | `M/api/rules/account.ts`, `M/api/rules/medusa-auth.ts` | built | `api/rules/account.test.ts` |
| 800 | Login user | `M/api/rules/account.ts`, `M/api/rules/medusa-auth.ts` | built | `api/rules/account.test.ts` |
| 801 | Lost password ip | `M/api/rules/account.ts`, `M/api/rules/medusa-auth.ts` | built | `api/rules/account.test.ts` |
| 802 | Lost password identifier | `M/api/rules/account.ts`, `M/api/rules/medusa-auth.ts` | built | `api/rules/account.test.ts` |
| 803 | Register ip | `M/workflows/account/finish-sign-in.ts`, `M/api/rules/medusa-auth.ts` | built | `api/rules/rules.test.ts` |
| 804 | Google sign in ip | `M/api/rules/account.ts` | built | `api/rules/account.test.ts` |
| 805 | Reorder | `M/api/rules/account.ts`, `M/api/rules/checkout.ts` | built | `api/rules/account.test.ts` |
| 806 | Reorder click | `M/api/store/shop/orders/[id]/again/route.ts`, `M/lib/make-once.ts` | built | `api/store/shop/orders/again.test.ts` |
| 807 | Magic link ip | `M/api/rules/account.ts` | built | `api/rules/account.test.ts` |
| 808 | Magic link email | `M/api/rules/account.ts` | built | `api/rules/account.test.ts` |
| 809 | Email change | `M/api/rules/account.ts` | built | `api/rules/account.test.ts` |
| 810 | Magic link ip day | `M/api/rules/account.ts` | built | `api/rules/account.test.ts` |
| 811 | Account mail total | `M/workflows/account/allow-mail.ts` | built | **look** |
| 812 | Staff password mail | `M/workflows/staff/may-send-password-link.ts`, `M/workflows/customers/send-password-link.ts` | built | `workflows/staff/may-send-password-link.test.ts` |
| 813 | Chat webhook volume | `M/api/rules/telegram.ts` | built | `api/wp-json/mino/v1/telegram/webhook/[channel]/route.test.ts` |
| 814 | Chat webhook auth fail | `M/api/rules/telegram.ts` | built | `api/wp-json/mino/v1/telegram/webhook/[channel]/route.test.ts` |
| 815 | Product options | `M/api/rules/menu.ts` | built | **look** |
| 816 | Postcode | `W/components/frame/site-footer.tsx`, `W/features/findability/structured-data/shop-facts.ts` | built | `components/frame/site-footer.test.tsx` |
| 817 | Newsletter webhook | `M/api/rules/requests.ts` | built | **look** |
| 818 | Newsletter invite | `M/workflows/newsletter/send-signup.ts` | built | `workflows/newsletter/send-signup.test.ts` |
| 819 | Newsletter invite total | `M/workflows/newsletter/send-signup.ts` | built | `workflows/newsletter/send-signup.test.ts` |
| 820 | Pickup slots | `M/api/rules/checkout.ts` | built | **look** |
| 821 | Admin interaction | `M/api/limits/apply.ts`, `M/telegram/access.ts` | built | `api/limits/apply.test.ts` |
| 822 | Admin personal data | `M/api/limits/apply.ts`, `M/telegram/access.ts` | built | `api/limits/apply.test.ts` |
| 823 | Measuring refusal | `M/api/rules/messages.ts` | built | **look** |
| 824 | Own search | `M/api/rules/search.ts` | built | **look** |
| 825 | Menu files | `W/app/(site)/menu-bestanden/[file]/route.ts` | built | `app/menu-bestanden/route.test.ts` |
| 826 | Page password | `W/server/page-password.ts` | built | `server/page-password.test.ts` |

## Tools for maintenance

**To look at in the round:** Run the command with `test`: it says what it would do and changes nothing.

| # | Line | Built in | Result | In the round |
| --- | --- | --- | --- | --- |
| 832 | Commands for: action log | `M/scripts/shop/log.ts` | built | `scripts/shop/log.test.ts` |
| 833 | Commands for: roles | `M/scripts/shop/staff.ts` | built | `scripts/shop/staff.test.ts` |
| 834 | Commands for: search settings | `M/scripts/shop/search.ts` | built | `scripts/shop/search.test.ts` |
| 835 | Commands for: ranking | `M/scripts/shop/search.ts` | built | `scripts/shop/search.test.ts` |
| 836 | Commands for: rebuild and sync | `M/scripts/shop/search.ts` | built | `scripts/shop/search.test.ts` |
| 837 | Commands for: availability | `M/scripts/shop/availability.ts` | built | `scripts/shop/availability.test.ts` |
| 838 | Commands for: caches | `M/scripts/shop/refresh.ts` | built | `scripts/shop/refresh.test.ts` |
| 839 | Commands for: Telegram commands and webhook | `M/scripts/shop/telegram.ts` | built | `scripts/shop/telegram.test.ts` |
| 840 | Commands for: content upgrade | `W/content/tools/command.ts` | built | **look** |
| 841 | Commands for: coupons | `M/scripts/shop/coupons.ts` | built | `scripts/shop/coupons.test.ts` |
| 842 | Commands for: customer lookup | `M/scripts/shop/customers.ts` | built | **look** |
| 843 | Commands for: deposits | `M/scripts/shop/deposits.ts` | built | `scripts/shop/report.test.ts` |
| 844 | Commands for: both reports | `M/scripts/shop/report.ts` | built | `scripts/shop/report.test.ts` |
| 845 | Commands for: forms | `M/scripts/shop/requests.ts` | built | **look** |
| 846 | Commands for: Google menu | `M/scripts/shop/google-menu.ts` | built | `scripts/shop/report.test.ts` |
| 847 | Commands for: legal texts | none: the owner edits both pages in Payload (C57) | different on purpose | none |
| 848 | Commands for: points correction | `M/scripts/shop/points.ts` | built | **look** |
| 849 | Commands for: expiry and figures | `M/scripts/shop/points.ts` | built | **look** |
| 850 | Commands for: all mails as a test | `M/scripts/shop/mails.ts` | built | `scripts/shop/mails.test.ts` |
| 851 | Commands for: newsletter signups and template | `M/scripts/shop/newsletter.ts` | built | **look** |
| 852 | Commands for: stock of choices | `M/scripts/shop/choices.ts` | built | `scripts/shop/choices.test.ts` |
| 853 | Commands for: orders | `M/scripts/shop/orders.ts` | built | `scripts/shop/orders.test.ts` |
| 854 | Commands for: photos | `W/content/tools/command.ts` | built | **look** |
| 855 | Commands for: closing and moving pickup | `M/scripts/shop/pickup.ts` | built | `scripts/shop/pickup.test.ts` |
| 856 | Commands for: preorders | `M/scripts/shop/preorders.ts` | built | `scripts/shop/orders.test.ts` |
| 857 | Commands for: print | `M/scripts/shop/print.ts` | built | `scripts/shop/print.test.ts` |
| 858 | Commands for: reminders | `M/scripts/shop/reminders.ts` | built | `scripts/shop/reminders.test.ts` |
| 859 | Commands for: review requests | `M/scripts/shop/reviews.ts` | built | `scripts/shop/reviews.test.ts` |
| 860 | Commands for: screens as text | `M/scripts/shop/screen.ts` | built | `scripts/shop/screen.test.ts` |
| 861 | Commands for: jobs | `M/scripts/shop/jobs.ts` | built | `scripts/shop/jobs.test.ts` |
| 862 | Measuring slow pages: start | `M/scripts/measure.ts`, `packages/observing/src/measuring.ts` | built | `scripts/measure.test.ts` |
| 863 | Measuring slow pages: stop | `M/scripts/measure.ts` | built | `scripts/measure.test.ts` |
| 864 | Measuring slow pages: report and export | `M/scripts/measure.ts` | built | `scripts/measure.test.ts` |
| 865 | Measuring slow pages: figures per address | `M/workflows/running/read-speed.ts` | built | `workflows/running/read-speed.test.ts` |
| 866 | Measuring slow pages: waiting prints and failed jobs | `M/workflows/running/read-speed.ts` | built | `workflows/running/read-speed.test.ts` |
| 867 | Page to start, stop and remove measurements of slow pages | `M/admin/components/status/speed.tsx` | different on purpose | `admin/components/status/speed.test.tsx` |
| 868 | Commands that send can also run without sending | `M/scripts/shop-runner/runner.ts` | built | `scripts/shop-runner/runner.test.ts` |
