# Check D: the first half of the settings

Lines 229 to 315 of [coverage.md](../coverage.md), without the 4 lines of P11. 79 lines: 77 built, of which 4 repaired during this check, 2 different on purpose, 0 open.

Judged by reading. The new tests are written, not run. The chosen pages were changed in a started shop afterwards, see "Seen in a started shop".

## Open

None.

## Repaired

- **Menupagina, Winkelpagina, Contactpagina** (`1a0dcbdf`): the three links under every notice, "Contact opnemen" on a link that failed and "Neem contact met ons op." at the checkout went to fixed addresses. They now go to the pages the owner chose. Without a shop page its link is left out, and without a contact page the links in the header and under a notice call the shop, as today.
- **Product Overview Page** (`9a4a64f9`): "Bestel online" in the order bar, "Bekijk alle gerechten" at a dish and a package, "Eten bestellen" in the account and the categories in the header kept to `/producten/`. They now follow the chosen order page (023 plan.md, "Which view a page gets").

## Seen in a started shop

At 390 and 1280 pixels, with other pages chosen for Menupagina, Winkelpagina, Contactpagina and Bestelpagina: the contact link and the menu sections in the header, the order bar, the links under a notice, "Contact opnemen" on a wrong link, "Bekijk alle gerechten" at a dish, the contact link at the checkout without pickup times and "Eten bestellen" in the account all went to the chosen pages. Everything was put back.

Two faults came out, both repaired:

- Every dish page answered 500 since `9a4a64f9` (`e6fad973`).
- The categories and packages that the header adds by itself had a bare name as address, so these links were broken and a category could stand there twice. Repaired after the shop was stopped, so not seen again.

## Notes

1. **The large logo in the footer.** Today the header and the footer show fixed files of the theme, and the setting "Site logo" is only read for Google. Now all of them show `company.logo`. The file that moves must therefore be the same drawing, sharp enough for 366 pixels wide. Without a logo the footer shows none. To look at in the first rehearsal.
2. **Values of the live shop.** "Same as now, moved (row 1)" is what [028 plan.md](../../028-settings/plan.md) and [data-move.md](../contracts/data-move.md) say. The scripts and the values stand in the private folder and were not part of this check.

## Lines

| Line | Field on a screen | Start value next to today's | Code that uses it | Result |
| --- | --- | --- | --- | --- |
| Footer: Footer | Payload, page "Footer" | Heading only | `shop/apps/web/src/content/globals/footer.ts` | built |
| Footer: Logos | Payload, Footer: Logo’s | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/frame-data.ts` (`partnersOf`) | built |
| Footer: Nieuwsbrief | Payload, Footer: the three fields about the newsletter | Heading only | `shop/apps/web/src/content/globals/footer.ts` | built |
| Footer: Nieuwsbrief titel | Payload, Footer: Nieuwsbrief titel | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx` (`Newsletter`) | built |
| Footer: Nieuwsbrief beschrijving | Payload, Footer: Nieuwsbrief beschrijving | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx` (`Newsletter`) | built |
| Footer: Nieuwsbriefformulier tonen | Payload, Footer: Nieuwsbriefformulier tonen | On, as today | `shop/apps/web/src/components/frame/frame-data.ts` (`newsletterOf`) | built |
| Footer: Settings | Payload, Footer: Instellingen | Heading only | `shop/apps/web/src/content/globals/footer.ts` | built |
| Footer: Show Logo | Payload, Footer: Groot logo tonen | Off, as today | `shop/apps/web/src/components/frame/site-footer.tsx` | different on purpose: the picture is `company.logo` (006 plan.md, 023 plan.md "One source of truth"); see note 1 |
| Footer: Show Logos | Payload, Footer: Logo’s van partners tonen | On, as today | `shop/apps/web/src/components/frame/frame-data.ts` (`partnersOf`) | built |
| Footer: Show Socials | Payload, Footer: Social media tonen | On, as today | `shop/apps/web/src/components/frame/site-footer.tsx` (`Socials`) | built |
| Branding | Bedrijfsgegevens: Huisstijl | Heading only | `shop/apps/medusa/src/admin/components/settings/groups/company.tsx` | built |
| 404 Error Title | Payload, Foutpagina: Titel van de 404-pagina | Same as now, moved (row 1); a new shop starts with an own text, today with nothing | `shop/apps/web/src/views/missing/missing-view.tsx` | built |
| 404 Error Description | Payload, Foutpagina: Tekst van de 404-pagina | Same as now, moved (row 1); a new shop starts with an own text, today with nothing | `shop/apps/web/src/views/missing/missing-view.tsx` | built |
| Company Info | Page Bedrijfsgegevens | Heading only | `shop/apps/medusa/src/admin/components/settings/groups/company.tsx` | built |
| Contact | Bedrijfsgegevens: Contact | Heading only | `shop/apps/medusa/src/admin/components/settings/groups/company.tsx` | built |
| Phone | Bedrijfsgegevens: Telefoon | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx`, `shop/apps/web/src/components/page/contact-details.tsx`, `shop/apps/web/src/features/findability/structured-data/shop-facts.ts`, mails and receipts | built |
| Email | Bedrijfsgegevens: E-mailadres | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx`, `shop/apps/web/src/components/page/contact-details.tsx`, mails and receipts | built |
| KvK | Bedrijfsgegevens: KvK-nummer | Same as now, moved (row 1) | `shop/apps/web/src/features/findability/structured-data/organization.ts`, `shop/apps/web/src/components/page/contact-details.tsx`, `shop/apps/medusa/src/workflows/documents/receipt-source.ts` | built |
| VAT | Bedrijfsgegevens: Btw-nummer | Empty, as today; the owner gives it | `shop/apps/medusa/src/workflows/documents/receipt-source.ts`, `shop/apps/web/src/components/page/contact-details.tsx` | built |
| Address | Bedrijfsgegevens: Adres | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx` (`Visit`), `shop/apps/web/src/features/findability/structured-data/shop-facts.ts`; also written to the stock location by `shop/apps/medusa/src/workflows/settings/after-settings.ts` | built |
| Postcode | Bedrijfsgegevens: Postcode | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx` (`Visit`), `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` | built |
| City | Bedrijfsgegevens: Plaats | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx` (`Visit`), `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` | built |
| Locality | Bedrijfsgegevens: Winkelcentrum of buurt | Same as now, moved (row 1); empty falls back to the city, as today | `shop/apps/web/src/features/findability/structured-data/shop-facts.ts`, `shop/apps/web/src/features/order/order-cards.tsx` | built |
| Latitude | Bedrijfsgegevens: Breedtegraad | Same as now, moved (row 1) | `shop/apps/web/src/components/map/shop-map.tsx`, `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` | built |
| Longitude | Bedrijfsgegevens: Lengtegraad | Same as now, moved (row 1) | `shop/apps/web/src/components/map/shop-map.tsx`, `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` | built |
| Socials | Bedrijfsgegevens: Sociale media | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx` (`Socials`), `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` (`profiles`) | built |
| Social URL | Bedrijfsgegevens: Sociale media, Link | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/site-footer.tsx` (`Socials`, `Contact` for WhatsApp) | built |
| Opening Times | Openingstijden: Groepen | Two groups: pickup and shop | `shop/apps/medusa/src/workflows/checkout/read-status.ts`, `shop/apps/medusa/src/modules/pickup/times.ts` | built |
| Name | Openingstijden: Naam | Same as now, moved (row 1) | `shop/apps/web/src/features/menu-designs/menu/business.ts`, the only use today too | built |
| Afhaaltijden webshop | Openingstijden: Afhaaltijden webshop | On for the pickup group, exactly one | `shop/apps/medusa/src/modules/pickup/times.ts`, `shop/apps/medusa/src/workflows/checkout/read-status.ts` | built |
| Days | Openingstijden: Dagen | All seven | `shop/apps/medusa/src/modules/pickup/times.ts` | built |
| Day | Openingstijden: Dag | Each day once | `shop/apps/medusa/src/modules/pickup/times.ts` | built |
| Opening Time | Openingstijden: Open | Pickup 12:00; shop 09:00, Sunday 10:00 | `shop/apps/medusa/src/modules/pickup/times.ts`, `shop/apps/web/src/features/findability/structured-data/opening-hours.ts` | built |
| Closing Time | Openingstijden: Dicht | Pickup 21:00; shop 19:00 | `shop/apps/medusa/src/modules/pickup/times.ts`, `shop/apps/web/src/features/findability/structured-data/opening-hours.ts` | built |
| Closed | Openingstijden: Gesloten | Off, as today | `shop/apps/medusa/src/modules/pickup/times.ts`, `shop/apps/web/src/features/findability/structured-data/opening-hours.ts` | built |
| Restaurant | Page Restaurant | Heading only | `shop/apps/medusa/src/admin/components/settings/groups/restaurant.tsx` | built |
| Andere namen | Restaurant: Andere namen | Same as now, moved (row 1) | `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` (`otherNames`) | built |
| Naam | Restaurant: Andere namen, Naam | Same as now, moved (row 1) | `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` (`otherNames`) | built |
| Keukens | Restaurant: Keukens | Same as now, moved (row 1) | `shop/apps/web/src/features/findability/structured-data/restaurant.ts` | built |
| Keuken | Restaurant: Keukens, Keuken | Same as now, moved (row 1) | `shop/apps/web/src/features/findability/structured-data/restaurant.ts` | built |
| Prijsklasse | Restaurant: Prijsklasse | Same as now, moved (row 1); empty at first, as today | `shop/apps/web/src/features/findability/structured-data/restaurant.ts`; the store keeps its fixed €, as today | built |
| Geaccepteerde betaalmethoden | Restaurant: Geaccepteerde betaalmethoden | Same as now, moved (row 1) | `shop/apps/web/src/features/findability/structured-data/restaurant.ts`, `shop/apps/web/src/features/findability/structured-data/store.ts` | built |
| Bediend gebied | Restaurant: Bediend gebied | Same as now, moved (row 1) | `shop/apps/web/src/features/findability/structured-data/restaurant.ts`, `shop/apps/web/src/features/findability/structured-data/catering.ts` | built |
| Accepteert reserveringen | Restaurant: Accepteert reserveringen | Same as now, moved (row 1); off at first, as today | `shop/apps/web/src/features/findability/structured-data/restaurant.ts` | built |
| Thuisbezorgd-link | Restaurant: Thuisbezorgd-link | Same as now, moved (row 1) | `shop/apps/web/src/components/frame/bar-rules.ts`, `shop/apps/web/src/features/menu/catalogue/catalogue-opening.tsx`, `shop/apps/web/src/blocks/ordering-facts/facts-from-settings.ts` | built |
| API | Page Sleutels van diensten | Heading only | `shop/apps/medusa/src/admin/components/settings/groups/keys.tsx` | built |
| Google Maps API Key | Sleutels van diensten: Google Maps-sleutel | Same as now, moved (row 1) | `shop/apps/web/src/components/map/shop-map.tsx` | built |
| Google Maps Place ID | Sleutels van diensten: Google Maps-plaats-ID | Same as now, moved (row 1) | `shop/apps/web/src/components/map/shop-map.tsx`, `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` | built |
| Google Maps Place Name | Sleutels van diensten: Naam op Google Maps | Same as now, moved (row 1) | `shop/apps/web/src/components/map/shop-map.tsx`, `shop/apps/web/src/features/findability/structured-data/shop-facts.ts` | built |
| Postcode.eu API Key | Sleutels van diensten: Postcode.eu-sleutel | Empty, as today; the owner gives it | `shop/apps/medusa/src/lib/postcode/client.ts`, asked by the address form of the account | built |
| Postcode.eu API Secret | Sleutels van diensten: Postcode.eu-geheim | Empty, as today; the owner gives it | `shop/apps/medusa/src/lib/postcode/client.ts` | built |
| Bird API Key | Sleutels van diensten: Bird-sleutel | Empty, as today; the owner gives it (C35) | `shop/apps/medusa/src/modules/bird/service.ts` | built |
| Bird afzender | Sleutels van diensten: Bird-afzender | `MinoMarkt`, as today | `shop/apps/medusa/src/modules/bird/service.ts` | built |
| SMS naar klanten | Sleutels van diensten: Sms naar klanten | On, as today | `shop/apps/medusa/src/workflows/messages/queue-message.ts`, `shop/apps/medusa/src/workflows/messages/send-message.ts` | built |
| Shop | Page Bestellen | Heading only | `shop/apps/medusa/src/admin/components/settings/groups/ordering.tsx` | built |
| Shopping | Bestellen: Online bestellen | Heading only | `shop/apps/medusa/src/admin/components/settings/ordering-switch.tsx` | built |
| Enable Shopping | Bestellen: the switch, with confirmation | On, as today | `shop/apps/medusa/src/workflows/orders/switch-ordering.ts`, `shop/apps/medusa/src/workflows/place/check-before-order.ts`, `shop/apps/web/src/features/menu/visitor.tsx` | different on purpose: today it only hides the icons of cart and account; now it stops ordering (FR-023) |
| Toon "Geen servicekosten bij afhalen" | Bestellen: Toon "Geen servicekosten bij afhalen" | Same as now, moved (row 1); off at first, as today | `shop/apps/web/src/features/cart/page/overview.tsx` | built |
| Statiegeld tonen | Bestellen: Statiegeld tonen | Off, as today; "Apart op de bon" closed, as today | `shop/packages/money/src/calculate-amounts.ts`, `shop/apps/web/src/features/menu/dish-price.tsx` | built |
| Pages | Payload, Vaste pagina's, opened from the settings of the shop | Heading only | `shop/apps/web/src/content/globals/page-links.ts` | built |
| Product Overview Page | Payload, Vaste pagina's: Bestelpagina | Same as now, moved (row 1); empty is `/producten/` | `shop/apps/web/src/components/frame/chosen-pages.tsx`, `shop/apps/web/src/features/menu/catalogue/read-catalogue.ts` | built, repaired in `9a4a64f9` |
| Menupagina | Payload, Vaste pagina's: Menupagina | Same as now, moved (row 1); empty is `/menu/`, as today | `shop/apps/web/src/views/pick-view.ts`, `shop/apps/web/src/blocks/menu-book/sections.ts`, `shop/apps/web/src/components/page/notice-page.tsx` | built, repaired in `1a0dcbdf` |
| Winkelpagina | Payload, Vaste pagina's: Winkelpagina | Same as now, moved (row 1); empty is `/winkel/`, as today | `shop/apps/web/src/views/pick-view.ts`, `shop/apps/web/src/views/parts/read-shop-facts.ts`, `shop/apps/web/src/components/page/notice-page.tsx` | built, repaired in `1a0dcbdf` |
| Pagina Over ons | Payload, Vaste pagina's: Pagina Over ons | Same as now, moved (row 1); empty is `/over-ons/`, as today | `shop/apps/web/src/views/pick-view.ts` | built |
| Contactpagina | Payload, Vaste pagina's: Contactpagina | Same as now, moved (row 1); empty is `/contact/`, as today | `shop/apps/web/src/views/pick-view.ts`, `shop/apps/web/src/components/frame/chosen-pages.tsx`, `shop/apps/web/src/features/checkout/pickup-part.tsx` | built, repaired in `1a0dcbdf` |
| Cateringpagina | Payload, Vaste pagina's: Cateringpagina | Same as now, moved (row 1); empty is `/catering/`, as today | `shop/apps/web/src/views/pick-view.ts`, `shop/apps/web/src/views/home/home-data.ts`, `shop/apps/web/src/views/article/article-view.tsx` | built |
| Kennisbank pagina | Payload, Vaste pagina's: Kennisbank | Same as now, moved (row 1); empty is `/kennisbank/`, as today | `shop/apps/web/src/views/pick-view.ts`, `shop/apps/web/src/views/parts/read-trail.ts` | built |
| Cookiebeleid | Payload, Vaste pagina's: Cookiebeleid | Same as now, moved (row 1); empty is `/cookiebeleid/`, as today | `shop/apps/web/src/views/pick-view.ts`, `shop/apps/web/src/features/consent/consent-place.tsx` | built |
| Google: Verbinding | Google: the connection, with the state of each permission | Taken over from the prepared shop | `shop/apps/medusa/src/lib/google/connection.ts` | built |
| Google: OAuth Client ID | Google: OAuth-client-ID | Same as now, moved (row 1) | `shop/apps/medusa/src/lib/google/connection.ts` | built |
| Google: OAuth Client Secret | Google: OAuth-clientgeheim, never shown | Same as now, moved (row 1) | `shop/apps/medusa/src/lib/google/connection.ts` | built |
| Google: Bedrijfsprofiel | Google: Bedrijfsprofiel | Heading only | `shop/apps/medusa/src/admin/components/settings/groups/google.tsx` | built |
| Google: Menukaart synchroniseren inschakelen | Google: Menukaart naar Google sturen | On, as the live shop; the code of today starts off (028 plan.md) | `shop/apps/medusa/src/workflows/google/sync-google-menu.ts`, started by `shop/apps/medusa/src/jobs/google-menu.ts` | built |
| Google: Google-account-ID | Google: Google-accountnummer | Same as now, moved (row 1) | `shop/apps/medusa/src/workflows/google/sync-google-menu.ts` | built |
| Google: Google-locatie-ID | Google: Google-locatienummer | Same as now, moved (row 1) | `shop/apps/medusa/src/workflows/google/sync-google-menu.ts`, `shop/apps/medusa/src/workflows/reports/read/google/profile.ts` | built |
| Google: Rapportcijfers | Google: Rapportcijfers | Heading only | `shop/apps/medusa/src/admin/components/settings/groups/google.tsx` | built |
| Google: GA4-property-ID | Google: GA4-propertynummer | Same as now, moved (row 1) | `shop/apps/medusa/src/workflows/reports/read/google/analytics.ts` | built |
| Google: Search Console-property | Google: Search Console-property | Same as now, moved (row 1) | `shop/apps/medusa/src/workflows/reports/read/google/search.ts` | built |
| Google: Klantlogin | Google: Inloggen met Google voor klanten | Same as now, moved (row 1), from the plugin | `shop/apps/medusa/src/modules/google-sign-in/service.ts`, `shop/apps/web/src/features/account/sign-in/sign-in-page.tsx` | built |
