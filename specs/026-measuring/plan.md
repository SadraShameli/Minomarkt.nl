# Plan P26: Cookies and Measuring

**Spec**: [spec.md](spec.md) | **Overall plan**: [../001-nextjs-shop/plan.md](../001-nextjs-shop/plan.md) | **Date**: 2026-12-26

## Summary

One choice, kept by vanilla-cookieconsent, shown in shadcn cards. One small script before everything else tells Google the choice. One module, `features/measuring`, is the only door to measuring; other parts call its typed functions and know nothing of Google. Those functions use `measure` of P05, and this part connects `measure` to Tag Manager. The server sends the two order events through Medusa's Analytics Module.

Read in the current code: `src/Consent`, `src/ThirdParty/Analytics`, `src/ThirdParty/Algolia/Algolia{Conversions,ClickAttribution,InsightsClient,PurchaseLine}.php`, `src/Order/Order{Source,Origin}.php`, `src/ThirdParty/Google/ReviewsConsent.php`, `src/Rest/MeasuringRefusalController.php`, `assets/scripts/{consent,legal}`, `assets/scripts/utils/{consent,ga4}.ts`, every `*-analytics.ts`, `web-vitals.ts`, `consent-gate.ts`, `form-place.ts`, `search/algolia-insights.ts`, `blocks/{map-start,google-map}.ts`, the filters of menu, catalogue, search and packages, and the views of notice, switches, cookie list and map.

## What is used first

| Need | Used | Checked on 26 December 2026 |
| --- | --- | --- |
| Remember a choice, clear cookies, start and stop per kind | `vanilla-cookieconsent` 3.3.1, core only: `run`, `acceptCategory`, `validConsent`, `acceptedCategory`, `onChange`, `autoClear`, `eraseCookies` | Type files read. It has no notice of its own in this use, no map permission, and does not follow other tabs |
| Cards, buttons, choices, switches | shadcn Card, Button, Progress, Toggle Group, Switch, Collapsible, Accordion, Table (P05) | technical-direction.md; the Questionnaire block is refused there (version 0.3) |
| Tag Manager | `GoogleTagManager` of `@next/third-parties` 16.5.3 | Source read. Its `sendGTMEvent` pushes one plain object, so consent commands need the small `gtag` function that Google documents |
| Page speed | `useReportWebVitals` of Next.js | Next.js documentation. No package `web-vitals` is needed |
| Order events | Medusa's Analytics Module with an own provider | Module source read: it accepts exactly one provider. Medusa has PostHog and a local one, none for Google. Small ones of others exist, such as `@variablevic/google-analytics-medusa` (3 stars), and are refused: far too little used (C3), and none keeps the choice of the visitor or sends an event once |
| Algolia clicks | The measuring of react-instantsearch 7.57.0, which P15 uses for the search, with `search-insights` 2.17.3, Algolia's own (MIT, since 2018, 17,439,617 downloads in the past month) | Source read, also in 7.57.0 (`createInsightsMiddleware.js`): without a given client it fetches `search-insights` from a public server of jsDelivr. So we give it our own copy. In research.md, section 5 |
| Map | `@vis.gl/react-google-maps` 1.10.2 | Type files: `Map`, `useMap`, `useMapsLibrary` |

**Consent order.** Google: the default must be set before any command that sends data ([consent guide](https://developers.google.com/tag-platform/security/guides/consent)).

**Map colours.** Google's `styles` do not work together with a map ID, and its new markers need one ([MapOptions](https://developers.google.com/maps/documentation/javascript/reference/map)). The current map has own colours without a map ID, so the pin stays an `OverlayView`.

## Own code, and why

| Own code | Reason |
| --- | --- |
| `early.ts`, the script before Tag Manager | Must run before React and before Tag Manager. No package reads our cookie at that moment |
| `events.ts` with one function per event | The names and details are this shop's |
| `private-address.ts` | Which addresses are private is this shop's |
| `page-views.ts` | Filters change the address without being a page. Google's tag counts each change of address |
| `order-origin.ts` | `sourcebuster`, which WooCommerce uses today, had its last release in 2016. What remains is one cookie and one table |
| Provider `google-analytics` | Medusa has none |
| Place of the notice (`use-place.ts`) | The library's own notice is not used, and shadcn has no part that avoids our buttons and order bar |
| Pin and colours of the map | The shop's own design |

## Files

All under `shop/`.

```text
apps/web/src/features/consent/
├── index.ts                choice, useConsent, whenAllowed, allowMap, ConsentRoot
├── choice.ts               reads the cookies and answers the four questions; used by early.ts and by events.ts
├── consent.ts              vanilla-cookieconsent with our kinds, other tabs, old cookie
├── services.ts             services with kind, texts and cookies
├── notice/                 root.tsx, cards.tsx, opener.tsx, use-place.ts, texts.ts
├── switches.tsx, cookie-table.tsx
apps/web/src/features/measuring/
├── index.ts                the functions other parts call
├── early.ts, early-script.tsx, connect.ts, tag-manager.tsx, clarity.ts
├── events.ts, items.ts, reasons.ts, page-types.ts
├── list-views.ts, page-views.ts, page-speed.tsx, link-clicks.tsx, search-words.ts, flash.ts
├── private-address.ts, order-origin.ts, order-measuring.ts
├── algolia-insights.ts, customer-reviews.tsx
apps/web/src/app/api/measuring/refusal/route.ts
apps/web/src/components/map/    shop-map.tsx, map-waiting.tsx, map-colors.ts, pin.tsx
apps/web/src/blocks/            consent-switches/, cookie-list/, google-map/
apps/medusa/src/modules/google-analytics/   index.ts, service.ts, schemas.ts
apps/medusa/src/workflows/measuring/        send-order-event.ts, order-items.ts, send-algolia-order.ts, refuse-measuring.ts
apps/medusa/src/outside-copies/             google-analytics.ts, algolia-orders.ts
apps/medusa/src/subscribers/google-analytics/   placed.ts, picked-up.ts
apps/medusa/src/subscribers/algolia-events/     received.ts
docs/measuring.md
tests/e2e/measuring/
```

## The choice

| | |
| --- | --- |
| Kinds | `functional` always on; `statistics` and `marketing`: yes, no, or not chosen yet |
| Mode | `opt-out`, with `statistics` enabled and `marketing` not. So Google Analytics may run before a choice. "Yes" is only true with a saved choice (`validConsent`) |
| Cookie | `mino_cookies`, 1 year, `SameSite=Lax`, `Secure`, whole site |
| Map | `mino_map=1`, 1 year. Removed when a choice is saved, as now: from then on marketing decides, and the button can allow the map again |
| Old cookie | `mino_consent`, for example `1.statistics.marketing`. Read once when `mino_cookies` is missing, then written into the library. While the way back is open, each saved choice also writes the old form, so going back never forgets a refusal. After day 8 the lead takes out this writing and its line in the list, together with the old deploy (L046) |
| Cookies of the tool before | Names that start with `cmplz_`, left from before 23 December 2026, are removed when a choice is saved, as today. They count as no choice |
| New version | A new kind of service raises the library's `revision`; then the notice asks again |
| Other tabs | Read again on `visibilitychange` and `pageshow` |

| Question in code | True when | Used by |
| --- | --- | --- |
| `runsUntilRefused("statistics")` | Yes or not chosen | Google Analytics, order origin |
| `isAllowed("statistics")` | Yes, saved | Clarity, Algolia |
| `isAllowed("marketing")` | Yes, saved | Map, customer reviews, signals for ads |
| `isMapAllowed()` | Marketing yes, or `mino_map=1` | Map |

When statistics are refused, in this order: Google's own switch `ga-disable-<measurement id>` goes on; consent goes to denied; Clarity gets `consentv2` with both denied and `stop`; hits that still wait are held back; the cookies of the kind go, for the host and the domain; the refusal goes to the site's own route `/api/measuring/refusal`, which calls Medusa's `POST /refusals`, with the number from `_ga`, read before that cookie is removed.

**Difference with today, for the owner's list.** Today the cards start with everything on, and changing only marketing on the cookie page also counts as a yes for Clarity and Algolia. FR-061 says that nothing is ticked beforehand, so the new shop asks both.

## The notice

Four cards: Wij gebruiken cookies, Functioneel, Statistieken, Marketing, with the drawings cookie, basket, cookie-stacks and megaphone. Texts as in `ConsentCard` and `ConsentKind`; the sentence on statistics names Clarity and Algolia from the list of services.

| | |
| --- | --- |
| Role | Dialog that does not block the page, named by the card that is shown. Not opened over another window |
| Place | Bottom corner. Next to the order on a dish, a package, and in cart and checkout with something in it. Above the order bar |
| Waits | Until no main button, and in the first quarter of the checkout no field, is under it; for at most 3 seconds because of titles under its edge |
| Keyboard | Escape goes back to the first card; on a notice that was opened by hand it closes. The focus goes to the title of each card |
| Second click | A quick second click on another button that comes under the finger does nothing (`press-guard.ts` of P05) |
| Look | The cards lie on each other in the tilted stack of P05's messages. A card goes away to the side in which it is swiped; with a mouse the stack leans a little towards it |
| Messages | On a phone the notice makes room while a message is shown, and comes back after it |
| Focus after closing | Back to the button or link that opened it; when that one is hidden by then, to the first link of the header |
| Opened by hand after a choice | Shows what was chosen, and may be closed without a new choice |
| Place, later | When a cart page gets its first dish without a new page, the notice moves next to the order |
| Button | A small cookie button, away when a link to the choice or the footer is in view or when it covers content |
| Reduced motion | Cards change without movement |
| Search engines | `data-nosnippet` |

It fills P05's place `consent`. Without scripts there is no notice and nothing of Tag Manager loads.

## Order of loading

1. `early-script.tsx`, inline in the head of every public page and the same for every visitor, so the page can be cached: makes `dataLayer` and `gtag`, reads the choice in the browser, sets the default for seven signals, sets Google's own switch when refused, and decides if the address is private.
2. The library starts.
3. `tag-manager.tsx` adds Tag Manager after the page works, only when all of these hold: this is the live shop (`mayLeave`, P01), the address is not private, and statistics or marketing may run.
4. With a saved yes to statistics: `dataLayer.push({ event: "cmplz_event_statistics" })`, once per load. The live container starts Clarity on exactly this name, so it stays.

| Signal | Value |
| --- | --- |
| `analytics_storage` | Granted until refused |
| `ad_storage`, `ad_user_data`, `ad_personalization`, `personalization_storage` | Granted only after a yes to marketing |
| `functionality_storage`, `security_storage` | Granted |

An ad tag can be added in Tag Manager and follows the three signals for ads (C28). Google Analytics gets no link with Google Ads; `docs/measuring.md` says so.

## Private addresses

Private: `/afrekenen/order-received/`, `/afrekenen/order-pay/`, and every address with one of `key`, `id`, `login`, `email`, `token`, `rm_key`, `rm_token`, `_wpnonce`, `mino_auth`, `mino_email_link`, `mino_email_undo`, `mino_nieuwsbrief`, `mino_review_optout`, `code`. Also `/afrekenen/testbestelling/`, `/account/link/`, `/account/google/`, `/account/opnieuw/`, `/nieuwsbrief/bevestigd/`, `/afmelden/`, `/voorraadmelding/` and `/voorbeeld/`, because a link in a mail or a code leads there.

- No Tag Manager, no Clarity, no Algolia measuring, no page speed there.
- Someone can come there without a new load of the page, with Tag Manager already running. So `openPrivatePage(address)` loads the page fully, and links out of a private page are plain links. P13 and P14 use both.
- The page has the header `Referrer-Policy: strict-origin`, so the next page gets no private part.
- An event function that is called on a private page does nothing.

## Page views

Google's tag sends the first page view, and one per change of address, because it wraps `history.pushState` and `replaceState`. Next.js and nuqs wrap them too, earlier, and call them through `window.history` each time (read in Next.js 16.5.3 and nuqs 2.10.3). So there is one gate:

1. Just before `tag-manager.tsx` adds Tag Manager, after Next.js and nuqs have started, the gate keeps the two functions of that moment ("inner") and makes `history.pushState` and `replaceState` a property with a getter and a setter. The getter gives the gate.
2. When Google's tag puts its own function there, the setter keeps it as "outer", also when it comes after some time or twice.
3. A call goes to "outer" when it is another page, and straight to "inner" when it is not. While "outer" runs, a call that comes back goes to "inner", so nothing turns in a circle.

Next.js and nuqs therefore see every change, Google's tag only real pages. The rule of today: another path is another page; with the same path only `s` and `_paged` make another page, every other part is a filter. Going back within one page is kept from Google's tag the same way. After a refusal that becomes a yes, one `page_view` is sent when Tag Manager was loaded already; otherwise its own start sends it.

With each real page the memory of list views, `begin_checkout` and page speed starts again.

## Events in the browser

Consent for all: Google Analytics may run (yes or not chosen), live shop, not a private page. When refused, or on a private page, the function returns before it calls `measure`, so nothing is sent afterwards.

**The road of an event.** A function of `events.ts` checks the details, builds one `BrowserEvent` (`packages/shared`) and calls `measure(event)` of P05 (`src/lib/measure.ts`). `measure` keeps events until `connect.ts` of this part connects it, and does nothing without consent. `connect.ts` turns each event into the pushes below. No other file of the site touches `dataLayer` or calls `measure`.

An **item** is `item_id`, `item_name`, `price` in euros with two decimals including VAT, `quantity`. For a shop event `connect.ts` first pushes `{ ecommerce: null }` and then `{ event, ecommerce: { currency: "EUR", ... } }`. For other events it pushes `{ event, ... }`.

| Event | Moment | Details | Called by |
| --- | --- | --- | --- |
| `view_item_list` | Half of a dish card is in view; cards of 400 ms together, each dish once per list until the results are replaced | `item_list_name`; items with `quantity` 1, `index` from 1 in that list, `item_list_name` | P11, P12, P14, P15, P23 |
| `select_item` | A dish or its window is opened from a card | `item_list_name`; the one item as above | Same |
| `view_item` | A dish page or dish window opens | `value` is the price; item | P11 |
| `add_to_cart` | The shop accepted more of a dish or package, also a higher number in the cart, an undo, and order again (all lines in one event) | `value` is price times number; items with the number that was added | P11, P12, P14 |
| `remove_from_cart` | The shop accepted a removal or lower number | Same, with the number that went away | P12 |
| `view_cart` | The cart page opens with something in it | `value` is the total of the cart; all items | P12 |
| `begin_checkout` | The checkout opens with something in it, once per visit to the page | `value` is the total; all items | P13 |
| `add_payment_info` | The order button is pressed | Same, with `payment_type` | P13 |
| `checkout_rejected` | The shop refuses the order, once per attempt | `reason`, table below | P13 |
| `select_pickup_slot` | The visitor chooses another day or time | None | P13 |
| `coupon_applied`, `coupon_rejected` | A code is accepted or refused | None; the code is never sent | P12 |
| `add_to_wishlist`, `remove_from_wishlist` | The shop saved the heart | `value` is the price; item with `quantity` 1 | P11 |
| `filter_menu` | A filter gets another value, not when it is emptied | `facet_name`, `facet_value`, table below | P11, P15 |
| `search` | 1.2 seconds after typing stopped, from 2 characters, not twice the same word in a row | `search_term` in small letters. A word that looks like an email address or a phone number is not sent | P11, P15 |
| `login` | A customer signed in, any way; not staff | None | P14 |
| `sign_up` | A customer account was made; not staff | None | P14 |
| `review_submit` | The shop accepted a review of a dish; not staff, not refused as spam | None | P11 |
| `generate_lead` | A form of the site was sent | `form_id` 1, 2 or 3; `form_name`: the title of the block, `form` without a title, `newsletter` in the footer | P22 |
| `form_error` | The same form came back with a mistake or a fault | Same | P22 |
| `delivery_click` | A link to Thuisbezorgd is followed | `placement`: `home`, `menu`, `catalogue`, `order_bar`, `welcome`, or `other` | This part, one listener |
| `web_vital` | A measure of the page is known or changed: TTFB, LCP, CLS, INP | `metric_name`, `metric_id`, `metric_delta` since the last report and `metric_value` in four decimals, `metric_rating`, `navigation_type`, `page_type`, `device_type` | This part |

| Detail | Values |
| --- | --- |
| `item_id` | A dish: `metadata.google_id`, which is the old number, or Medusa's id for a dish made after the switch (P10). A package: `bundle_` and its old number, or Medusa's id for a new one |
| `price` | What the visitor sees: with VAT, with the price of an offer, with the extra price of the choices once it is a line of a cart or an order. In the browser coupon and points do not change it; they are in `value`. In the two events of an order it is what was paid for one piece, so after coupon and points, as today |
| `price` of a package | What one costs after the package discount |
| `metric_rating`, `navigation_type` | `good`, `needs-improvement`, `poor`; `navigate`, `reload`, `back-forward`, `back-forward-cache`, `prerender`, `restore`, as the browser's measuring gives them |
| `menu_label` as `facet_name` | `facet_value` is the label that was just switched on: `vegetarian` or `spicy` |
| `item_list_name` | `catalogue`: the ordering page. `product_selection`: home page, welcome page, start of search, cart. `related_products`: under a dish and in an article. `search_results`. `wishlist` |
| `facet_name` | `product_category`, `product_ingredients`, `product_labels`, `product_allergens`: the old filter name without its first line, with several values joined by a comma. `menu_label` on the menu card. `site_type` in search. `bundle_search`, `bundle_category` on packages |
| `payment_type` | `mollie_wc_gateway_ideal`, `mollie_wc_gateway_creditcard`, `cod`, the values of today. A new way of paying gets a line here. The way comes from `PayMethod`; `cash` is a `WayToPay` and gives `cod` |
| `device_type` | `mobile` under 768 pixels, `tablet` under 992, `desktop` |
| `page_type` | `home`, `catalogue`, `menu`, `product`, `cart`, `checkout`, `account`, `search`, `article`, `knowledge_base`, `bundle`, `bundles`, `menu_tv`, `form`, `welcome_offer`, `legal`, `store`, `about`, `contact`, `catering`, `404`, `notice`, `page`, `other` |

Next.js also reports FCP. It is not sent, because today it is not.

| New refusal (`ShopProblem`) | `reason`, as today |
| --- | --- |
| `ordering_off` | `shopping_disabled` |
| `time_missing`, `no_time_left` | `pickup_slot_missing` |
| `time_full` | `pickup_slot_full` |
| `time_not_offered`, `day_closed` | `pickup_slot_not_offered` |
| `time_invalid` | `pickup_slot_invalid` |
| `pickup_not_confirmed` | `pickup_ack_missing` |
| `invalid_phone` | `invalid_phone` |
| `too_many_items`, `too_many_of_dish`, `too_heavy` | `order_limit` |
| `preorder_other_day`, `preorder_too_late` | `preorder_cart_issue` |
| `too_many_attempts` | `rate_limited` |
| `coupon_used` | `coupon_usage_limit` |
| `details_missing`, `invalid_email` | `field_invalid` |
| Every other code, and no answer | `other` |

**After a full load.** Signing in with Google, a new account, a review or order again can end in a new page. The server then sets `mino_analytics_flash` for 2 minutes with the names, only when statistics are not refused; the next page sends them and removes it. `flash.ts` gives both halves.

## From Tag Manager

The live container makes these itself from links and scrolling. The site keeps what it looks at: real links with `tel:`, `mailto:`, WhatsApp and Google Maps addresses, and pages that scroll as a whole.

| Event | Moment | Details | Consent |
| --- | --- | --- | --- |
| `contact_click` | A link to phone, email, WhatsApp or directions is followed | `contact_method` | Google Analytics may run |
| `scroll_depth` | 25, 50, 75 and 100 percent of a page | `percent_scrolled` | Same |

The container is not changed by this part. `docs/measuring.md` lists what it must hold, the wanted settings of Google Analytics, and what waits for the owner's word. If the final round shows that scrolling is not counted again on a page that opened without a full load, that is one setting in the container (see "Not proven").

## Events from the server

| | `order_placed` | `purchase` |
| --- | --- | --- |
| Moment | `shop.order.received` or `shop.order.waiting`, whichever comes first | `shop.order.picked_up` |
| Consent | Statistics not refused when ordering, and not refused since | Same |
| Once | Row in `outside_copy`: service `google_analytics`, subject `<order>:<event>` | Same |

Both send: `transaction_id` the visible order number, `currency`, `value` the total of the order including VAT, `payment_type`, `items`, `engagement_time_msec` 1, `session_id` when known, and the visitor's number as `client_id`. The items are the lines of the order at that time, a complete package as one item. A refund before the pickup changes neither, as today. The body also has `timestamp_micros` of the moment itself, so a second try keeps the right time, and `consent` with `ad_user_data` and `ad_personalization`: granted only when marketing was allowed at ordering.

Provider: `POST https://www.google-analytics.com/mp/collect`, 5 seconds at most. Google answers 2xx also for a wrong body, so the shape is checked with zod before sending. Google says a request with another answer must not be sent unchanged again; no answer, 429 and 5xx wait for the job `outside-copies`. The file `outside-copies/google-analytics.ts`, made with `defineOutsideCopy`, sends again after 5, 10, 20 and 40 minutes and then every hour, for at most 72 hours, because Google refuses older events. Other answers go to Sentry once. The secret comes from the settings and is never logged.

**What an order keeps**: the kind of origin, which stays as long as the order because the figures of P19 count it; and, for 90 days until P29 removes them, the detail of `OrderOrigin`, which names the site, and `OrderMeasuring`: statistics (`yes`, `not_chosen`, `refused`), marketing, `client_id` from `_ga`, `session_id` from `_ga_<id>`, and with a yes the Algolia token and the clicks. `order-measuring.ts` reads this from the cookies on the site's server when the order is placed, and P13 passes both shapes on in `POST /cart/:id/place`; the browser is not asked for it. Refused: nothing is kept.

**Refusing afterwards.** `refuse-measuring`, called by P20's address `POST /refusals` with the number of the `_ga` cookie, removes these values from every order with that number and counts for the limit "Measuring refusal". A customer who refused in their profile gives orders without values.

## Algolia

Only after a saved yes to statistics, only on the live shop.

| Line | Event | Moment | Details |
| --- | --- | --- | --- |
| Dish viewed | `viewedObjectIDs`, "Result Viewed" | Results are shown, in the search window and in the search of the menu | Index, ids of the results, at most 20 |
| Result clicked | `clickedObjectIDsAfterSearch`, or `clickedObjectIDs` without a query number, "Result Clicked" | A result is opened | Index, id, place in the list, query number |
| Order completed | `conversion`, subtype `purchase`, "Order Completed" | `shop.order.received` | Index, visitor token, or a new one by chance that names nobody, ids, and per line price without VAT, number and query number; `currency`, `value` |

`_ALGOLIA` holds the visitor token, 6 months. `mino_algolia_attribution` holds the last 20 clicked dishes with query number and index, 14 days. P15 sends the first two events from its search window and asks `algoliaMeasuring()` for the token, the answer whether it may measure, and the place to keep a click; without a yes the answer is empty and `search-insights` is not even loaded. P26 owns both cookies, so there is one writer. The name of the list in use changes at each full rebuild; the browser gets it from `GET /settings`, the server from `readSearchList` of P15. The order goes to Algolia from an own subscriber with `send-algolia-order`, because Medusa's Analytics Module takes one provider. Once per order through `outside_copy`, service `algolia_orders`; `outside-copies/algolia-orders.ts` sends again with the same waiting times and at most 72 hours.

## Where an order came from

`order-origin.ts` sets the cookie `mino_origin` at the start of a visit, until the browser closes, and only while statistics are not refused. A new campaign, search engine or other site replaces it; typing the address does not. It holds kind, source, medium, campaign and the host of the site before, never a whole address.

| First match | `OrderSource`, detail |
| --- | --- |
| Entered by staff | `admin` |
| Placed with "order again" from a link | `reorder_link` |
| `utm_source` google with medium `gbp`, `maps`, `local` | `google_business` |
| `utm_source` google with medium `cpc`, `ppc`, `paid`, `ads`, or an address with `gclid` | `google_ads` |
| `utm_source` `qr`; `instagram`, `ig`; `facebook`, `fb`; `tiktok` | `qr`, `instagram`, `facebook`, `tiktok` |
| `utm_medium` `email` | `email` |
| Another `utm_` | `campaign`, with source, medium and campaign |
| From a search engine | `search`, with its name |
| From `instagram.com`; `facebook.com`, `fb.com`, `fb.me`; `tiktok.com`, also with a part in front | The same three |
| From another site | `referral`, with the host |
| Nothing | `direct` |
| No cookie | `unknown` |

For the known sources the detail is medium and campaign. A detail is at most 80 characters. The profile link of today has medium `organic`, so it counts as `campaign`, as today.

## Google customer reviews

A small own script, as decided in technical-direction.md. On the order page after ordering, with a yes to marketing, an email address, an order that did not fail and no earlier question for that order, it loads `https://apis.google.com/js/platform.js` and calls `surveyoptin.render` with `merchant_id`, `order_id` (visible number), `email`, `delivery_country` `NL` and `estimated_delivery_date` (the pickup day). Fields read in [Google's guide](https://support.google.com/merchants/answer/14629205). The badge is not shown, as now.

The order page has a private address, and FR-060 says that such an address never reaches a measuring service. So the script is only added when the key is out of the address bar. This is the one exception in [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md#statistics). "Asked for a Google review at" on `order_record` remembers that the question was asked.

## Cookies in the list

The names are the list "Cookies and storage" of [store-api.md](../001-nextjs-shop/contracts/store-api.md#cookies-and-storage), complete and equal. The texts come from `src/Consent/ConsentService.php` and `ConsentKind.php`, with "je" in place of "u" (C27). WordPress, LiteSpeed and WPMU DEV go out; the page cache needs no cookie any more, because a cached page holds nothing of a visitor.

| Service | Kind | Text |
| --- | --- | --- |
| Mino Grill & Toast | Functional | "Winkelmandje, bestellen, inloggen in je account en je keuze voor cookies." |
| Inloggen met Google | Functional | "Knop om met je Google-account in te loggen, op de pagina's Account en Afrekenen." |
| Mollie | Functional | "Betalen met iDEAL of kaart. De velden voor je kaart komen van Mollie en laden pas als je kaart kiest. Mollie krijgt dan je IP-adres." |
| Google Tag Manager | Statistics | "Start Google Analytics en Clarity en geeft je keuze voor cookies door aan Google. Laadt vanaf je eerste bezoek, tot je statistieken en marketing weigert. Google krijgt dan je IP-adres en gegevens van je browser." |
| Google Analytics | Statistics | "Telt bezoekers en bestellingen. Loopt tot je weigert." |
| Herkomst van bestellingen | Statistics | "Bewaart bij een bestelling via welke site je kwam. Loopt tot je weigert." |
| Clarity | Statistics | "Laat zien hoe bezoekers een pagina gebruiken. Start pas na je toestemming." |
| Algolia | Statistics | "Meet welke zoekresultaten worden gekozen. Start pas na je toestemming." |
| Google-advertenties | Marketing | "Google mag gegevens over je bezoek en je bestelling gebruiken om een profiel te maken, advertenties op andere sites op jou af te stemmen en te meten of ze werken. Op onze site staan geen advertenties. Start pas na je toestemming." |
| Google Maps | Marketing | "Toont de kaart met onze winkel. Laadt pas na je toestemming, of als je op Kaart tonen klikt. Google krijgt dan je IP-adres." |
| Google klantbeoordelingen | Marketing | "Vraagt na een bestelling of Google je om een beoordeling mag mailen. Start pas na je toestemming." |
| Alleen voor medewerkers | Functional | "Inloggen en werken in het beheer. Bezoekers krijgen deze cookies niet." |

| Cookie or storage | Service | Purpose | Period |
| --- | --- | --- | --- |
| `__Host-mino_cart` | Mino Grill & Toast | Bewaart je winkelmandje | 2 dagen, met een account 7 dagen |
| `mino_cart_count` | Same | Toont hoeveel er in je winkelmandje ligt | Same |
| `__Host-mino_welcome` | Same | Onthoudt dat je op de welkomstpagina was, zodat je de welkomstkorting krijgt | 2 dagen, met een account 7 dagen |
| `__Host-mino_told_coupons` | Same | Onthoudt welke vervallen kortingscode je na het inloggen al hebt gelezen | 30 minuten |
| `__Host-mino_customer` | Same | Houdt je ingelogd | 14 dagen met "Ingelogd blijven", anders tot je de browser sluit, hooguit 2 dagen |
| `__Host-mino_account_link` | Same | Bewaart de link uit je e-mail tot je op de knop klikt | Tot je de link gebruikt, hooguit 1 uur |
| `mino_messages` | Same | Brengt een bericht naar de volgende pagina, zoals wat er na het inloggen of opnieuw bestellen in je winkelmandje veranderde | Tot je het hebt gezien, hooguit 10 minuten |
| `mino_page_*` | Same | Onthoudt dat je het wachtwoord van een beveiligde pagina hebt ingevuld | 10 dagen |
| `mino_cookies` | Same | Onthoudt je keuze voor cookies | 1 jaar |
| `mino_consent` | Same | Onthoudt je keuze voor de vorige winkel. Goes out on day 8 (L046) | 1 jaar |
| `__Host-mino_order_pass` | Same | Laat de eigenaar één testbestelling plaatsen terwijl bestellen uit staat. Bezoekers krijgen deze cookie niet | 60 minuten, of tot de bestelling er is |
| `mino-checkout-draft`, tab | Same | Bewaart wat je bij het afrekenen invult | Tot je bestelt of het tabblad sluit |
| `mino-form-draft`, tab | Same | Bewaart wat je in een formulier van je account invult | 1 uur, of tot je het tabblad sluit |
| `mino-tv-theme-choice`, `mino-tv-print`, `mino-tv-last-download`, browser | Same | Onthoudt je keuzes op de pagina Menu TV | Tot je ze wist |
| `__Host-mino_google_state` | Inloggen met Google | Zorgt dat alleen jij de aanmelding bij Google afmaakt | 20 minuten |
| None | Mollie | See below | |
| `_ga`, `_ga_*` | Google Analytics | Herkent een terugkerende bezoeker | 2 jaar |
| `mino_analytics_flash` | Google Analytics | Telt inloggen, een nieuw account, een beoordeling of opnieuw bestellen na een nieuwe pagina | 2 minuten |
| `mino_origin` | Herkomst van bestellingen | Onthoudt via welke site je kwam | Tot je de browser sluit |
| `_clck`, `_clsk` | Clarity | Herkent een terugkerende bezoeker; voegt pagina's van een bezoek samen | 1 jaar; 1 dag |
| `_ALGOLIA` | Algolia | Herkent een bezoeker die zoekt | 6 maanden |
| `mino_algolia_attribution` | Algolia | Onthoudt welk zoekresultaat je koos | 14 dagen |
| `AlgoliaObjectQueryCache` | Algolia | Onthoudt bij welk zoekwoord je een zoekresultaat koos. In the browser's store, not a cookie | Tot je statistieken weigert of het zelf wist |
| `mino_map` | Google Maps | Onthoudt dat je de kaart wilt zien | 1 jaar |
| None | Google klantbeoordelingen | | |
| `__Host-staff`, `__Host-medusa` | Alleen voor medewerkers | Houdt een medewerker ingelogd | 10 uur |
| `__Host-staff_state` | Same | Verbindt het inloggen met deze browser | 10 minuten |
| `__Host-mino_preview` | Same | Toont een gerecht voordat het online staat | 1 uur |
| `__prerender_bypass` | Same | Toont een pagina voordat die online staat | Tot je de browser sluit |
| `payload-*` | Same | Onthoudt taal en kleuren van het beheer | 1 jaar |

**What Mollie's card fields store.** Nothing was found in Mollie's own files, read on 26 December 2026 and not run: [mollie.js](https://js.mollie.com/v1/mollie.js), and the scripts of its two kinds of frame, `js.mollie.com/v1/component/` and `js.mollie.com/v1/controller/`. None of the answers sets a cookie. The only code that can write a cookie or browser storage is the library `loglevel`, under the name `loglevel`, and all three files start it with "do not keep", so it writes nothing. [Mollie's guide](https://docs.mollie.com/docs/mollie-components) says nothing about cookies or storage, so this is what the files show and not a promise of Mollie. The check of the bank (3-D Secure) runs on a page of Mollie or the bank, outside our address. P26-T020 looks once more, with a card in Mollie's test mode, before going live.

The same list feeds the library's clearing of cookies. A refusal clears only the cookies of the refused kind, statistics or marketing. Functional cookies and those of staff are never cleared, so nobody loses a cart or is signed out. A browser test compares the cookies and storage it meets with this list.

## The map

`ShopMap` takes the layout and the zoom; key, place, name and coordinates come from the settings. The waiting picture is the drawing "streets" with our pin, "Kaart tonen" and "Accepteer cookies om de kaart te zien." It loads when the map is near the screen, on the home page only after the first scroll. Options of today: no controls, own colours from the theme by the table in `assets/scripts/blocks/google-map.ts`, no labels of other shops, parks and buses; the mouse drags and does not zoom with its wheel, a finger uses Google's own rule of two fingers. The place comes from Google by its id; when that fails, from the coordinates of the settings. The map fades over the drawing only when its tiles are there, for at most 15 seconds; then the button has its focus given to the map. A map that fails after a click says so (`showMissingPart`); one that loads by itself fails silently and keeps the drawing. Next to it stands "Routebeschrijving". The block "Google map" adds contact details and opening hours from P05's parts.

Used by P13 (order page) and P23 (home, shop, about, contact) as `ShopMap`.

## The lead's work

These files are the lead's (L008 to L011):

| File | What |
| --- | --- |
| `slots.tsx`, place `early` | `EarlyScript`, the first script in the head. `PageBase` of P05 puts this place in the site and in the checkout, so neither can start Tag Manager without the refused-by-default signals |
| `slots.tsx`, place `consent` | `ConsentRoot`, for both layouts too. It holds the notice, Tag Manager, page speed and the listener for links, so one place is enough |
| `proxy.ts` | `Referrer-Policy: strict-origin` for the addresses of `private-address.ts`. The checkout allows only the hosts in `lib/checkout-policy.ts`: a new tag in Tag Manager that loads from another host needs its host there, or it does not run on the checkout |
| `medusa-config.ts` | Medusa's analytics module with our provider |
| `package.json` of the site | `search-insights` 2.17.3, exact |

## For other parts

`features/measuring/index.ts` is made first (P26-T001), with every function of the table typed and working, together with `choice.ts`, which only reads the choice. P11 to P15, P22 and P23 call it at the moments of the tables. Paths and names stand in [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#from-other-parts). "Half a card in view" is built here and called by P11; P15 sends the first two events of Algolia.

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `consent/_notice.scss`, `legal/_consent-button.scss`, `shared/_card-pile.scss` | P26-T006 |
| `legal/_consent.scss`, `_cookies.scss` | P26-T007. Without scripts the switches make room for one sentence |
| `blocks/_google-map.scss`, `shared/_map-card.scss`, `_map-waiting.scss` | P26-T013 |

## Limits and faults

| Fault | Handling |
| --- | --- |
| Tag Manager, Clarity or Algolia blocked or down | Functions do nothing; no waiting, no error for the visitor |
| Google silent for an order event | Waits in `outside_copy`; "Status" (P28) shows how many |
| An event of an order got lost before it was written down | The two senders for `outside-copies` also look for orders placed or picked up in the last 72 hours that have a choice that allows it and no row in `outside_copy`, and send those |
| The script of the map cannot be loaded | `showMissingPart` of P05; the drawing and the route link stay |
| Settings for Google missing | Nothing is loaded or sent; "Status" says that measuring is off |
| An unknown value in a cookie | Read by a schema; not valid counts as not there, and for the choice as not chosen |

## Constitution check

- [x] Owner constraints: C1 (every event, cookie and service has a task), C2 to C4 (tables above), C5 (shadcn parts, own parts with a reason), C6, C7, C37 (nothing run), C27 (no red, colours from the theme), C28 (signals for ads, no link with Ads), C31 (Google Analytics is the only visitor counter; the WPMU DEV counter is gone. Clarity stands in the inventory that the owner approved, as a tool that records how a page is used, only after a yes to statistics; its numbers are not used to count visitors).
- [x] Customer data: no name, address, phone, note, code or private link in any event; origin without whole addresses; 90 days.
- [x] Ids of accounts, containers and keys are settings and stand nowhere in this repository.
- [x] SC-011: `docs/measuring.md`.

## Not proven

| Point | Checked by |
| --- | --- |
| Next.js, nuqs and Google's tag each follow changes of address; that a filter gives no page view and a page gives one | Browser test in the final round, which counts requests to Google with a pretend Google |
| Tag Manager counts scrolling again on a page without a full load | Final round, with the live container in preview, on the owner's word |
| Hits that wait in Google's tag at the moment of a refusal are held back | Browser test |

## Settled in the contracts

| Point | Answer |
| --- | --- |
| Who uses `features/measuring`, `features/consent` and `components/map`, and full loads of private pages | [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#from-other-parts), [roadmap.md](../001-nextjs-shop/roadmap.md) |
| `PayMethod`, `WayToPay`, `OrderOrigin`, `OrderMeasuring`, `BrowserEvent` | [shared-types.md](../001-nextjs-shop/contracts/shared-types.md) |
| Google customer reviews on the order page | [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md#statistics) |
| Names and periods of cookies | [store-api.md](../001-nextjs-shop/contracts/store-api.md#cookies-and-storage) |
| Origin and measuring at `place-order`; `refuse-measuring`, `send-order-event`, `send-algolia-order` | [workflows.md](../001-nextjs-shop/contracts/workflows.md) |
| Services in `outside_copy`; `google.tagManagerId`, `google.measurementId`, `google.measurementSecret` | [data-model.md](../001-nextjs-shop/data-model.md) |
| End of the old cookie `mino_consent` | [switch-plan.md](../001-nextjs-shop/switch-plan.md), L046 |
| "u" or "je" | "je" everywhere (C27). This part writes the notice and the cookie list, P29-T021 the two legal texts |
| The function with which `connect.ts` connects `measure` | `connectMeasure(send)` in `src/lib/measure.ts` of P05, [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#from-other-parts) |
