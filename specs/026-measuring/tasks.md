# Tasks: P26 Cookies and Measuring

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/`. "Waits for" follows [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". `[P]` can run side by side with every other `[P]` task whose waits are done. Tests are written next to the code and not run. An `index.ts` is made by the first task that names it; a following task of this part adds only its own line to it. No id of an account, container or key stands in any file.

## Group A: The door for other parts

- [ ] **P26-T001 The event functions**
  - Files: `apps/web/src/features/measuring/index.ts`, `events.ts`, `items.ts`, `reasons.ts`, `page-types.ts`, `private-address.ts` in the same folder, `apps/web/src/features/consent/choice.ts`
  - Does: one typed function per event of the table "Events in the browser", the item of a dish and of a package, the tables for reasons, ways of paying and page types, `openPrivatePage`, each building a `BrowserEvent` for `measure` of P05, and the two questions before `measure` is called: may Google Analytics run, is this address private. `choice.ts` only reads the cookies, the new and the old one, and answers the four questions in code. Merged before all other tasks of this part, so other parts can call it
  - Lines: `In the browser: add_to_cart`; `In the browser: remove_from_cart`; `In the browser: view_cart`; `In the browser: view_item`; `In the browser: add_to_wishlist`; `In the browser: remove_from_wishlist`; `In the browser: coupon_applied`; `In the browser: coupon_rejected`; `In the browser: filter_menu`; `In the browser: select_pickup_slot`; `In the browser: begin_checkout`; `In the browser: add_payment_info`; `In the browser: checkout_rejected`; `In the browser: generate_lead`; `In the browser: form_error`
  - Waits for: P01-T006; P02-T002
  - Done when: a wrong or missing detail is a type error, and each function gives `measure` exactly the details of today
  - Tests: `events.test.ts`, `reasons.test.ts`, `private-address.test.ts`, `choice.test.ts`: per event the whole object, `no_time_left` as `pickup_slot_missing`, a package, a refused choice, every private address, every code of `ShopProblem`
- [ ] **P26-T002 [P] Lists, search words and events after a full load**
  - Files: `apps/web/src/features/measuring/list-views.ts`, `search-words.ts`, `flash.ts`, `link-clicks.tsx` in the same folder
  - Does: half a card in view with bundles of 400 ms and one time per dish and list, position from 1, opening from a card; the pause of 1.2 seconds; writing and reading `mino_analytics_flash`; one listener for links to Thuisbezorgd
  - Lines: `In the browser: view_item_list`; `In the browser: select_item`; `In the browser: search`; `In the browser: login`; `In the browser: sign_up`; `In the browser: review_submit`; `In the browser: delivery_click`
  - Waits for: P01-T006; P02-T002; P26-T001
  - Done when: new results start a new count, a page change starts a new count, and staff give no `login`, `sign_up` or `review_submit`
  - Tests: `list-views.test.ts`, `search-words.test.ts`, `flash.test.ts`, `link-clicks.test.tsx`
- [ ] **P26-T003 [P] Page speed**
  - Files: `apps/web/src/features/measuring/page-speed.tsx`
  - Does: `web_vital` from Next.js' own report for TTFB, LCP, CLS and INP, with the difference since the last report; waits while refused
  - Lines: `In the browser: web_vital`
  - Waits for: P01-T006; P02-T002; P26-T001
  - Done when: FCP is not sent, a page from the browser's memory starts from zero, and kind of page and device are those of the measured page
  - Tests: `page-speed.test.tsx`

## Group B: The choice

- [ ] **P26-T004 [P] Services and cookies**
  - Files: `apps/web/src/features/consent/services.ts`, `apps/web/src/features/consent/notice/texts.ts`
  - Does: every service with kind, use, sharing, start and cookies with purpose and period, and the texts of notice and switches, taken over from the current shop with "je" in place of "u", without the services that are gone
  - Lines: `The list of cookies per service, with purpose and period`; `Functional: Shop, sign-in, page cache, Google sign-in, Mollie`; `Statistics: Google Analytics, order origin`; `Statistics: Microsoft Clarity, Algolia clicks`; `Marketing: Google Maps (or with its own button), Google customer reviews`
  - Waits for: P01-T006; P02-T002
  - Done when: both tables of "Cookies in the list" are complete and equal to "Cookies and storage" of the contract, no text says "u" or "uw", and the names that the library clears come from this one list, only those of the kinds statistics and marketing
  - Tests: `services.test.ts`: every service has a kind and a start, no cookie stands twice, no service that is gone, no "u" or "uw"
- [ ] **P26-T005 Keeping the choice**
  - Files: `apps/web/src/features/consent/consent.ts`, `apps/web/src/features/consent/index.ts`
  - Does: vanilla-cookieconsent with our kinds, saving a choice, the map permission, taking over the old cookie and writing it along, other tabs, the page from the browser's memory
  - Lines: `FR-061`; `Statistics: Google Analytics, order origin`; `Statistics: Microsoft Clarity, Algolia clicks`
  - Waits for: P01-T006; P02-T002; P26-T001, T004
  - Done when: "not chosen" and "yes" are never the same answer, and every form of the old cookie gives the right choice
  - Tests: `consent.test.ts`: `1`, `1.statistics`, `1.marketing`, `1.statistics.marketing`, another version, broken text, cookies that cannot be saved, two tabs, a refusal that leaves the cart, the sign-in and the staff cookies alone
- [ ] **P26-T006 The notice**
  - Files: `apps/web/src/features/consent/notice/root.tsx`, `cards.tsx`, `opener.tsx`, `use-place.ts` in the same folder
  - Does: the four cards with shadcn Card, Button, Toggle Group and Progress, the button to change, place and waiting, keyboard, focus and what a screen reader hears; fills P05's place `consent`
  - Lines: `FR-061`
  - Waits for: P01-T006; P02-T002; P05-T004 to T009; P26-T005
  - Done when: refusing and accepting look equal and take one click, nothing is chosen beforehand, a card without a choice asks for one, and no main button is covered
  - Tests: `cards.test.tsx`, `use-place.test.ts`
- [ ] **P26-T007 [P] Blocks of the cookie page**
  - Files: `apps/web/src/features/consent/switches.tsx`, `apps/web/src/features/consent/cookie-table.tsx`, `apps/web/src/blocks/consent-switches/config.ts`, `apps/web/src/blocks/consent-switches/ConsentSwitches.tsx`, `apps/web/src/blocks/cookie-list/config.ts`, `apps/web/src/blocks/cookie-list/CookieList.tsx`
  - Does: both blocks with only the field Anker, the switches with their explanation and small movement, the first choice for both kinds together, the list that folds open per service, the sentence for a browser without scripts, the anchor `toestemming`
  - Lines: `Consent switches`; `Cookie list`; `The list of cookies per service, with purpose and period`
  - Waits for: P01-T006; P02-T002; P05-T006; P06-T011; P26-T005
  - Done when: changing one kind never says yes to the other, and the notice and the switches always show the same
  - Tests: `switches.test.tsx`, `cookie-table.test.tsx`

## Group C: What starts and stops

- [ ] **P26-T008 The script before everything**
  - Files: `apps/web/src/features/measuring/early.ts`, `apps/web/src/features/measuring/early-script.tsx`
  - Does: `dataLayer`, `gtag`, the seven signals as default, Google's own switch, the answer whether an address is private
  - Lines: `FR-061`; `Statistics: Google Analytics, order origin`
  - Waits for: P01-T006; P02-T002; P05-T029; P26-T001, T005
  - Done when: it is the same for every visitor, stands before Tag Manager on every page, also in the checkout with its own root layout, and holds no import
  - Tests: `early.test.ts`: each choice gives its seven signals, and the order of the commands is fixed; `consent.spec.ts` of T020 opens the checkout as first page and as second page
- [ ] **P26-T009 Tag Manager, Clarity and refusing**
  - Files: `apps/web/src/features/measuring/tag-manager.tsx`, `apps/web/src/features/measuring/connect.ts`, `apps/web/src/features/measuring/clarity.ts`
  - Does: connects `measure` of P05 to `dataLayer`, with the pushes of today per event; loads Tag Manager only when all conditions hold, sends `cmplz_event_statistics` once after a yes, sends updates at a change, and does the steps of a refusal in the order of the plan, with the call to the site's route for refusals
  - Lines: `FR-061`; `Statistics: Google Analytics, order origin`; `Statistics: Microsoft Clarity, Algolia clicks`; `From Tag Manager: contact_click (phone, email, WhatsApp, directions)`; `From Tag Manager: scroll_depth (25, 50, 75, 100)`
  - Waits for: P01-T006; P02-T002; P26-T008
  - Done when: nothing loads outside live, on a private address or when both kinds are refused, and no request leaves after a refusal
  - Tests: `connect.test.ts`: the exact pushes per event, events that waited; `tag-manager.test.tsx`, `clarity.test.ts`: every row of "What runs when", a refusal with hits waiting, yes after a refusal
- [ ] **P26-T010 [P] Page views**
  - Files: `apps/web/src/features/measuring/page-views.ts`
  - Does: the rule for another page, the gate of the plan around `pushState` and `replaceState`, going back within a page, starting the counts again at each real page
  - Lines: `In the browser: view_item_list`; `In the browser: begin_checkout`; `In the browser: web_vital`
  - Waits for: P01-T006; P02-T002; P26-T009
  - Done when: a filter, a word and a page number follow the rule of the plan, and Next.js still sees every change
  - Tests: `page-views.test.ts`: the tag wraps once, twice and late, a call from inside the tag, Next.js and nuqs still get every change
- [ ] **P26-T011 [P] Algolia measuring in the browser**
  - Files: `apps/web/src/features/measuring/algolia-insights.ts`
  - Does: the one place that says if Algolia may measure, gives the visitor token, keeps the last 20 clicks in the cookie, reads them for the order, and stops and clears at a refusal. P15 sends "Result Viewed" and "Result Clicked" through react-instantsearch with it
  - Lines: `Algolia: dish viewed`; `Algolia: result clicked`
  - Waits for: P01-T006; P02-T002; P26-T005
  - Done when: P15 needs no knowledge of the choice, and without a yes there is no token, no cookie and no script of Algolia's measuring
  - Tests: `algolia-insights.test.ts`
- [ ] **P26-T012 [P] Google customer reviews**
  - Files: `apps/web/src/features/measuring/customer-reviews.tsx`
  - Does: the question of Google on the order page with its five fields and conditions, once per order
  - Lines: `Marketing: Google Maps (or with its own button), Google customer reviews`
  - Waits for: P01-T006; P02-T002; P26-T005
  - Done when: without a yes, an address or a clean page address nothing of Google loads
  - Tests: `customer-reviews.test.tsx`: each condition on its own, a second visit

## Group D: The map

- [ ] **P26-T013 [P] The map and its block**
  - Files: `apps/web/src/components/map/shop-map.tsx`, `map-waiting.tsx`, `map-colors.ts`, `pin.tsx` in the same folder, `apps/web/src/blocks/google-map/config.ts`, `apps/web/src/blocks/google-map/GoogleMap.tsx`
  - Does: waiting picture, button, loading near the screen, colours from the theme, pin, place by id or coordinates, 15 seconds at most, `showMissingPart` of P05 when its file cannot be loaded, route link; the block with Anker, its two fields and seven switches. The fields go through `forPages` of P23-T038
  - Lines: `Google map`; `Marketing: Google Maps (or with its own button), Google customer reviews`; `FR-061`
  - Waits for: P01-T006; P02-T002; P05-T009, T010; P06-T011; P26-T005
  - Done when: Google gets no request before the button or a yes, and every switch of the block works
  - Tests: `shop-map.test.tsx`, `google-map-block.test.tsx`

## Group E: Orders

- [ ] **P26-T014 [P] Origin and what an order keeps**
  - Files: `apps/web/src/features/measuring/order-origin.ts`, `apps/web/src/features/measuring/order-measuring.ts`
  - Does: the cookie `mino_origin`, the table "Where an order came from", and reading choice, numbers of Google and Algolia's clicks on the site's server for `place-order`
  - Lines: `Statistics: Google Analytics, order origin`; `FR-061`
  - Waits for: P01-T006; P02-T002; P26-T005
  - Done when: every row gives its origin and detail, a refusal gives nothing at all, and no whole address is kept
  - Tests: `order-origin.test.ts`, `order-measuring.test.ts`: each row, printed QR addresses, both forms of Google's session cookie, broken cookies
- [ ] **P26-T015 [P] Provider for Google Analytics**
  - Files: `apps/medusa/src/modules/google-analytics/index.ts`, `service.ts`, `schemas.ts` in the same folder
  - Does: Medusa's analytics provider that checks and sends one event, reads its settings at each send, and answers sent, try again or wrong; outside live it only writes to the log
  - Lines: `From the server: order_placed`; `From the server: purchase`
  - Waits for: P01-T006; P02-T002; P03-T022
  - Done when: the secret is in no log and no error, and a body with a wrong shape never leaves
  - Tests: `service.test.ts`: whole body, no answer, 204, 400, 429, 500, settings missing
- [ ] **P26-T016 Order events**
  - Files: `apps/medusa/src/workflows/measuring/send-order-event.ts`, `order-items.ts` in the same folder, `apps/medusa/src/outside-copies/google_analytics.ts`, `apps/medusa/src/subscribers/google-analytics/placed.ts`, `apps/medusa/src/subscribers/google-analytics/picked-up.ts`
  - Does: the workflow `send-order-event` for both events with their moment, conditions, items and once-only row; the sender for the job `outside-copies`, for at most 72 hours, with `findMissing` for orders without a row, so a lost event is repaired
  - Lines: `From the server: order_placed`; `From the server: purchase`
  - Waits for: P01-T006; P02-T002, T038, T051; P04-T007, T009; P26-T015
  - Done when: an order that waited for payment and was paid counts once as placed, one entered by staff never, and a second pickup event sends nothing
  - Tests: `send-order-event.test.ts`, `order-items.test.ts`: with package, coupon, points, deposit and refund, all three choices, both events twice
- [ ] **P26-T017 [P] Algolia's order event**
  - Files: `apps/medusa/src/workflows/measuring/send-algolia-order.ts`, `apps/medusa/src/outside-copies/algolia_orders.ts`, `apps/medusa/src/subscribers/algolia-events/received.ts`
  - Does: the workflow `send-algolia-order`: "Order Completed" with lines per index (`readSearchList` of P15 for the list in use), clicked dishes with their query number, prices without VAT, once per order; the sender for the job `outside-copies`, for at most 72 hours, which also finds orders without a row
  - Lines: `Algolia: order completed`
  - Waits for: P01-T006; P02-T002, T038; P04-T007, T009; P26-T014
  - Done when: only orders with a yes are sent
  - Tests: `send-algolia-order.test.ts`: with and without a click, two indexes, no token
- [ ] **P26-T018 [P] Refusing afterwards**
  - Files: `apps/medusa/src/workflows/measuring/refuse-measuring.ts`, `apps/medusa/src/workflows/measuring/forget.ts`, `apps/web/src/app/api/measuring/refusal/route.ts`
  - Does: the site's route that the browser calls and that passes the number on to `/refusals` of P20; removing the measuring values of every order with that number; `forgetMeasuring(orderIds)` for P21, which removes the measuring values of these orders and the visitor token at Algolia; only the right form of a number is taken
  - Lines: `FR-061`
  - Waits for: P01-T006; P02-T002, T008; P20-T013; P26-T014
  - Done when: the answer is the same for a known and an unknown number, and a pickup afterwards sends nothing
  - Tests: `refuse-measuring.test.ts`, `forget.test.ts`, `route.test.ts`

## Group F: Proof

- [ ] **P26-T019 [P] The guide to the figures**
  - Files: `docs/measuring.md`
  - Does: what Tag Manager must hold per event, the wanted settings of Google Analytics, no link with Google Ads, how an ad tag is added, how SC-011 is measured in seven steps with the two periods of 28 days, and what waits for the owner's word. No ids and no figures
  - Lines: `SC-011`; `From Tag Manager: contact_click (phone, email, WhatsApp, directions)`; `From Tag Manager: scroll_depth (25, 50, 75, 100)`
  - Waits for: P01-T006; P02-T002
  - Done when: someone who never saw the container can check it line by line, and both shares of SC-011 come out of the same steps
- [ ] **P26-T020 Browser tests**
  - Files: `tests/browser/measuring/consent.spec.ts`, `tests/browser/measuring/events.spec.ts`, `tests/browser/measuring/map.spec.ts`, `tests/browser/measuring/cookies.spec.ts`
  - Does: every scenario of the spec with a pretend Google, Microsoft and Algolia that write down each request: what loads per choice, every event with its details from a visit that uses the whole shop, page views with filters, private pages, the cookies and storage met against the list, and what Mollie's card fields store in Mollie's test mode
  - Lines: `FR-061`; `Functional: Shop, sign-in, page cache, Google sign-in, Mollie`; `Google map`; `Consent switches`; `Cookie list`
  - Waits for: P01-T006, T018; P02-T002; P26-T002, T003, T006, T007, T010 to T013, T016 to T018
  - Done when: each of the 23 browser events is met at least once, and an event that no part calls makes the test fail by name

## Side by side

| Agent | Tasks |
| --- | --- |
| First, alone, and merged at once | T001 |
| Next to it | T004, T015, T019 |
| After T001 | T002, T003 |
| After T005 | T006, T007, T011, T012, T013, T014 |
| In a row | T005, T008, T009, T010 |
| After T014 | T017, T018 |
| Last | T016 after T015, then T020 |
