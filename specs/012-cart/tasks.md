# Tasks: P12 Cart

**Input**: [spec.md](spec.md), [plan.md](plan.md) | **Rules**: `shop/CLAUDE.md`, [owner-constraints.md](../001-nextjs-shop/owner-constraints.md)

- `[P]`: can run next to the other tasks of its group; no two tasks share a file.
- Every task waits for P02-T025 and P02-T027 to T031. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". "Nothing more" means that nothing comes on top.
- Tests are written next to the code and are not run (C6). No task runs a test, lint, format, type check or build.
- "Done when" is judged by reading the code and by looking at the page on the local shop.
- A missing point in a contract stops the task and goes to the lead.

## Group A: Server side

- [x] **P12-T001** [P] The cart as one answer
  - **Files**: `shop/apps/medusa/src/workflows/cart-reading/read-cart-view.ts`, `shop/apps/medusa/src/workflows/cart-reading/cart-changes.ts`, `shop/apps/medusa/src/workflows/cart-reading/cart-changes.test.ts`
  - **Lines**: FR-010, FR-011
  - **Waits for**: nothing more
  - **Does**: `readCartView` builds `CartView` from Medusa's cart (`readCart` of P02) and P02's amounts: lines, packages with their dishes and copies together, coupons, points, limits, problems per line (off, short of stock, lost choice, allergen), preorder day with its deadline, first pickup time, the remembered welcome offer, way and method of paying, the chosen time, the answer of `coolingOff`, the key for the undo of a removed line, `openOrder` for a cart whose order is not paid yet (private address, held until), and what changed since the last visit: gone dishes, choices and packages, coupons that fell away with the reason.
  - **Done when**: The page needs no second question, and every state of spec.md can be told from the answer.

- [x] **P12-T002** [P] Extras
  - **Files**: `shop/apps/medusa/src/workflows/cart-reading/read-extras.ts`, `shop/apps/medusa/src/workflows/cart-reading/read-extras.test.ts`
  - **Lines**: FR-010, Cart
  - **Waits for**: nothing more
  - **Does**: At most 6 dishes by the rule in plan.md.
  - **Done when**: Same extras in the same order as today for the same cart; the test holds a cart with linked dishes, one without, and one that already holds every drink.

- [x] **P12-T003** [P] Rules and limits of the addresses
  - **Files**: `shop/apps/medusa/src/api/rules/cart.ts`
  - **Lines**: FR-011, FR-014
  - **Waits for**: P03-T005, P03-T008, P02-T063
  - **Does**: Open addresses of this part with their input schema, who may use a cart, and the limits "Ajax nonce" (making a cart), "Ajax cart" (lines, points, changing and removing a package), "Ajax bundle" (adding a package) and "Ajax coupon".
  - **Done when**: A cart of someone else and an unknown cart give the same answer.

- [x] **P12-T004** [P] Addresses: make, read, lines
  - **Files**: `shop/apps/medusa/src/api/store/shop/cart/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/dishes/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/lines/[line]/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/lines/[line]/remove/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/lines/[line]/restore/route.ts`
  - **Lines**: FR-010, FR-011
  - **Waits for**: P12-T001, P12-T003
  - **Does**: Start `make-cart`, `add-dish`, `change-line`, `remove-line` and `restore-line`, and answer with the whole `CartView`; a refusal carries the current cart too. The address for restoring a line also takes the key of a removed package. A cart whose order is received gives `cart_already_ordered` with the private address; a cart whose order is not paid can still be read, and a change to it is refused with the same code, because the site opens it again first.
  - **Done when**: Each file does the four things of workflows.md and holds no rule of its own.

- [x] **P12-T005** [P] Addresses: packages
  - **Files**: `shop/apps/medusa/src/api/store/shop/cart/[id]/packages/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/packages/[key]/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/packages/[key]/remove/route.ts`
  - **Lines**: FR-010, FR-011
  - **Waits for**: P12-T001, P12-T003
  - **Does**: Start `add-package`, `change-package` and `remove-package`.
  - **Done when**: A refusal names the dish that is not available.

- [x] **P12-T006** [P] Addresses: coupon, welcome, points, joining
  - **Files**: `shop/apps/medusa/src/api/store/shop/cart/[id]/coupon/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/coupon/remove/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/welcome/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/points/route.ts`, `shop/apps/medusa/src/api/store/shop/cart/[id]/join/route.ts`
  - **Lines**: FR-010, FR-014
  - **Waits for**: P12-T001, P12-T003
  - **Does**: Start `add-coupon`, `remove-coupon`, `remember-welcome`, `set-points` and `join-carts`.
  - **Done when**: Points and joining need the signed-in customer, taken from the token and never from the input.

- [x] **P12-T007** [P] Coupon conditions: tests
  - **Files**: `shop/apps/medusa/src/workflows/cart-reading/coupon-conditions.test.ts`
  - **Lines**: FR-014
  - **Waits for**: P12-T006
  - **Does**: Against a started Medusa: each condition of the table in plan.md, for a percentage and for a fixed amount, also the maximum, offers, chosen and excluded dishes and categories, email addresses with and without `*`, and the number of items; alone and together with points, a package and the welcome offer; the minimum with prices including VAT and without deposit; capitals; the offer that comes, goes below the minimum and comes back; removed by hand stays away.
  - **Done when**: Every row of the table has a test with its code.

- [x] **P12-T008** [P] Limits and lines: tests
  - **Files**: `shop/apps/medusa/src/workflows/cart-reading/cart-limits.test.ts`, `shop/apps/medusa/src/workflows/cart-reading/cart-lines.test.ts`
  - **Lines**: FR-010, FR-011
  - **Waits for**: P12-T004, P12-T005, P12-T006
  - **Does**: Against a started Medusa: each limit at its edge, by adding, changing, undoing and joining, with dishes in packages; equal lines; a change that makes two lines equal; undo with place and coupons; joining without loss.
  - **Done when**: Every scenario of stories 1 to 3 that changes data has a test.

## Group B: The cart on every page

- [x] **P12-T009** [P] Cookie and actions
  - **Files**: `shop/apps/web/src/features/cart/server/cart-cookie.ts`, `shop/apps/web/src/features/cart/server/cart-actions.ts`, `shop/apps/web/src/features/cart/server/load-cart.ts`
  - **Lines**: FR-010, SC-004
  - **Waits for**: P12-T004, P12-T005, P12-T006, P06-T016
  - **Does**: The cookies `__Host-mino_cart` and `mino_cart_count` with the periods of plan.md; one Server Action per change, each with the shared schema, one call and one answer; reading the cart for pages. A cart is made at the first dish only. When the cart has `openOrder`, an action first opens the cart again through `POST /orders/:id/change` of P13 and then does its change on the new line. When the order is received, both cookies go.
  - **Done when**: The cart id never reaches a script, and no action calls Medusa twice, except the first change after an unpaid order.

- [x] **P12-T010** [P] Texts for refusals
  - **Files**: `shop/apps/web/src/components/problem-text/cart.ts`, `shop/apps/web/src/components/problem-text/cart.test.ts`
  - **Lines**: FR-011, FR-014
  - **Waits for**: nothing more
  - **Does**: Today's Dutch texts for every code of the groups Dishes, Limits, and Coupons and points, also `choice_too_few`, `line_gone`, `package_gone`, `coupon_already_added`, `coupon_maximum`, `coupon_not_for_all`, `coupon_not_on_offer` and `coupon_email`, with name, amount and number filled in. P11 uses the same file for its windows. The welcome offer has its own texts.
  - **Done when**: The test goes through all codes of these groups, so a new code without a text is noticed.

- [x] **P12-T011** [P] Queue of changes
  - **Files**: `shop/apps/web/src/features/cart/change-queue.ts`, `shop/apps/web/src/features/cart/change-queue.test.ts`
  - **Lines**: FR-010, SC-004
  - **Waits for**: nothing more
  - **Does**: Joins quick changes within 0.18 seconds, sends one at a time, lets the last wish win, can be hurried, and tells when it is settled and whether something was refused.
  - **Done when**: The tests cover quick presses, a refusal in the middle, a removal during a change, and hurrying.

- [x] **P12-T012** Provider
  - **Files**: `shop/apps/web/src/features/cart/cart-provider.tsx`, `shop/apps/web/src/features/cart/index.ts`
  - **Lines**: FR-010, SC-004
  - **Waits for**: P12-T009, P12-T010, P12-T011, P11-T001
  - **Does**: Holds the cart for all pages, shows changes at once with `useOptimistic`, gives the working `OrderActions` to P11, follows other tabs through the mark in the cookie, and keeps older answers from replacing newer ones. Exports what other parts use. The lead puts it in the place `providers` of `slots.tsx`, which stands around all pages.
  - **Done when**: A dish ordered on any page changes the header, the cards and the cart page without a new page.

- [x] **P12-T013** [P] Number in the header
  - **Files**: `shop/apps/web/src/features/cart/cart-count.tsx`
  - **Lines**: FR-010
  - **Waits for**: P12-T012, P05-T024
  - **Does**: Badge with the number, for the place `cartCount` in `slots.tsx`. The bar "Winkelmandje bekijken" of the order page on a computer (P11-T020) gets the same number through `OrderActions`, so P11 imports nothing from here. Three soft dots while it waits, hidden at zero, read out as "3 producten".
  - **Done when**: The number is right at once from the cookie, also on a cached page.

- [x] **P12-T014** [P] Messages
  - **Files**: `shop/apps/web/src/features/cart/cart-messages.tsx`
  - **Lines**: FR-010, FR-011, FR-014
  - **Waits for**: P12-T012, P05-T010
  - **Does**: Through `showMessage` of the design base, source `cart`, for the place `messagesFromCart`: added (with photo and link, no link on the cart page), removed with undo, coupon, welcome offer and points applied or taken off, and refused. The same text shows once. A refusal stays until it is closed; a confirmation leaves after 6 seconds, on a phone after 4. Messages of an old refusal go when the next change works.
  - **Done when**: Screen readers hear a confirmation politely and a refusal at once, and no message covers the bar at the bottom.

- [x] **P12-T015** [P] Links that wait
  - **Files**: `shop/apps/web/src/features/cart/waiting-link.tsx`
  - **Lines**: FR-010
  - **Waits for**: P12-T012
  - **Does**: A link to cart or checkout first hurries the queue and follows after the answer, at most 20 seconds. Opening in a new tab works as normal. These links never load their page ahead.
  - **Done when**: Story 1, scenario 9, can be followed in the code.

## Group C: Cart page

- [x] **P12-T016** [P] Line with a dish
  - **Files**: `shop/apps/web/src/features/cart/page/dish-line.tsx`, `shop/apps/web/src/features/cart/page/line-controls.tsx`, `shop/apps/web/src/features/cart/page/line-choices.tsx`
  - **Lines**: FR-010, FR-011
  - **Waits for**: P12-T012, P05-T004 to P05-T009, P11-T015
  - **Does**: Photo with heart, name with link, price per piece or kilo, choices with their extra price, "Afhalen op ..." for a preorder, "Wijzigen", warnings, amount 1 to 99, bin "Verwijder Kapsalon", total. "Wijzigen" opens P11's window filled in.
  - **Done when**: It matches the current cart at 390, 800 and 1280 px, and focus follows plan.md.

- [x] **P12-T017** [P] Package with its dishes
  - **Files**: `shop/apps/web/src/features/cart/page/package-line.tsx`
  - **Lines**: FR-010, FR-011
  - **Waits for**: P12-T016
  - **Does**: Title, price per package, "Je bespaart ...", amount, bin "Verwijder pakket ...", total, and each dish with its amount, choices and warnings. "Wijzigen" opens the package window at the first lost choice.
  - **Done when**: No control changes a single dish of the package.

- [x] **P12-T018** [P] Removing and undo
  - **Files**: `shop/apps/web/src/features/cart/page/line-list.tsx`
  - **Lines**: FR-010
  - **Waits for**: P12-T014, P12-T016, P12-T017
  - **Does**: Lines fold away and back in with Motion, keep their place, and the page keeps its scroll place. A line cannot be removed twice. Several removals can each be undone.
  - **Done when**: Story 1, scenario 6, and its edge cases can be followed on the local shop.

- [x] **P12-T019** [P] Overview of amounts
  - **Files**: `shop/apps/web/src/features/cart/page/overview.tsx`, `shop/apps/web/src/features/cart/page/amount-lines.tsx`
  - **Lines**: FR-010, Cart
  - **Waits for**: P12-T012, P05-T004 to P05-T009
  - **Does**: The lines of "Overview" in spec.md from `Amounts`, with the package discounts inside the subtotal, the facts, and "Naar afrekenen", or the reason why ordering is not possible now. Exports the amount lines for P13.
  - **Done when**: Lines, VAT and total come from one answer, only the amounts that can change fade, and the lines on the page add up to the total with a package, a coupon, points and a deposit together.

- [x] **P12-T020** [P] Coupon
  - **Files**: `shop/apps/web/src/features/cart/page/coupon-form.tsx`, `shop/apps/web/src/features/cart/page/coupon-form.test.tsx`
  - **Lines**: FR-014
  - **Waits for**: P12-T012, P05-T004 to P05-T009
  - **Does**: Field "Kortingscode", "Toepassen", Enter, code shown as a Badge with its discount and "Verwijder Kortingscode ...". Mistake next to the field. Also exported for the checkout.
  - **Done when**: A refused code stays in the field with its reason and the focus in place.

- [x] **P12-T021** [P] Points
  - **Files**: `shop/apps/web/src/features/cart/page/points-summary.tsx`, `shop/apps/web/src/features/cart/page/points-summary.test.tsx`
  - **Lines**: FR-014
  - **Waits for**: P12-T012, P05-T004 to P05-T009
  - **Does**: The texts of plan.md for guest, member below the minimum, member who can spend, and already spent. Hidden when the programme is off. Also exported for the checkout.
  - **Done when**: Each state has its text, with one and with more points.

- [x] **P12-T022** [P] Empty cart, extras, favourites
  - **Files**: `shop/apps/web/src/features/cart/page/empty-cart.tsx`, `shop/apps/web/src/features/cart/page/cart-extras.tsx`
  - **Lines**: FR-010, Cart
  - **Waits for**: P12-T002, P12-T012, P11-T015
  - **Does**: Empty with drawing and button; "Lekker erbij" when filled and the switch is on; "Favorieten" when empty, the dishes chosen on the home page; both as P11's row on `MovingRow` with "Bekijk alle gerechten".
  - **Done when**: The rows change with the cart without moving what the customer is looking at.

- [x] **P12-T023** Cart page
  - **Files**: `shop/apps/web/src/features/cart/page/cart-screen.tsx`, `shop/apps/web/src/features/cart/page/cart-bar.tsx`, `shop/apps/web/src/features/cart/page/cart-notices.tsx`
  - **Lines**: FR-010, FR-011, Cart
  - **Waits for**: P12-T018, P12-T019, P12-T020, P12-T021, P12-T022
  - **Does**: Puts everything together, with title, number, introduction, the link "Verder winkelen" back to the order page, notice of a preorder, notice of an order that is not paid, what was removed since last time, the bar on a phone, soft shapes while the cart is read, and a text that is read out after each change: "Winkelmandje bijgewerkt: 3 producten, Totaal € 31,50".
  - **Done when**: Every state in "States of the cart page" can be seen on the local shop.

- [x] **P12-T024** [P] Block Cart
  - **Files**: `shop/apps/web/src/blocks/cart/config.ts`, `shop/apps/web/src/blocks/cart/cart.tsx`
  - **Lines**: Cart
  - **Waits for**: P12-T023
  - **Does**: Payload block with Heading ("Winkelmandje"), Intro tekst, Toon cross-sells and Anchor. It is a screen block: it gets the whole page and shows the page's other blocks itself. Places the cart page; the packages row of the page stands below it.
  - **Done when**: The owner can fill the fields and sees them on `/cart/`.

- [x] **P12-T025** [P] Joining at sign-in
  - **Files**: `shop/apps/web/src/features/cart/server/join-cart.ts`
  - **Lines**: FR-010
  - **Waits for**: P12-T009, P14-T003
  - **Does**: One function that P14 calls after every way of signing in: starts `join-carts`, sets the cookie to the cart of the account, and gives back what the customer should read. Signing out leaves the account's cart in the account and starts empty.
  - **Done when**: Password, sign-in link, Google and a new account all end in the same joined cart.

## Group D: Welcome offer

- [x] **P12-T026** [P] Remembering the offer
  - **Files**: `shop/apps/web/src/features/cart/welcome/remember-offer.tsx`
  - **Lines**: FR-014, Welcome offer
  - **Waits for**: P12-T009
  - **Does**: Small client part on the welcome page that starts the action once the page is really shown, not while it is loaded ahead.
  - **Done when**: The page itself can come from the cache, and a robot without scripts remembers nothing.

- [x] **P12-T027** [P] Ticket and benefits
  - **Files**: `shop/apps/web/src/features/cart/welcome/welcome-ticket.tsx`, `shop/apps/web/src/features/cart/welcome/welcome-benefits.tsx`, `shop/apps/web/src/features/cart/welcome/welcome-state.ts`, `shop/apps/web/src/features/cart/welcome/welcome-state.test.ts`
  - **Lines**: FR-014, Welcome offer
  - **Waits for**: P12-T012
  - **Does**: Ticket with "Wordt automatisch toegepast in je winkelmandje.", "Of gebruik de code" with the code of `GET /settings` as it is typed, "Kopieer", and the conditions with minimum and end date. After pressing it says "Gekopieerd"; when copying is refused, the code is selected and it says "Geselecteerd". The result is read out, and the label returns after 2.5 seconds; "De welkomstkorting zit al in je winkelmandje."; or "... geldt alleen voor je eerste online bestelling." Benefits with a drawing each.
  - **Done when**: The three states and an offer that is switched off, expired or without a coupon are covered; then the ticket is not shown at all.

- [x] **P12-T028** [P] Block Welcome offer
  - **Files**: `shop/apps/web/src/blocks/welcome-offer/config.ts`, `shop/apps/web/src/blocks/welcome-offer/welcome-offer.tsx`, `shop/apps/web/src/features/cart/welcome/welcome-screen.tsx`
  - **Lines**: Welcome offer
  - **Waits for**: P12-T026, P12-T027, P11-T009
  - **Does**: Payload block with Titel ("Welkom bij Mino"), Tekst, Voordelen van direct bestellen with Voordeel per row, and Anchor. The screen keeps today's order: opening with the amount of the discount, ticket, favourite dishes, steps, benefits, facts. The fields go through `forPages` of P23-T038.
  - **Done when**: The owner can fill the fields; without benefits that part stays away.

## Group E: Measuring, speed and flows

- [x] **P12-T029** [P] Events of this part
  - **Files**: `shop/apps/web/src/features/cart/measure-cart.ts`, `shop/apps/web/src/features/cart/measure-cart.test.ts`
  - **Lines**: FR-010, FR-014
  - **Waits for**: P12-T012, P26-T001
  - **Does**: Sends `add_to_cart`, `remove_from_cart`, `view_cart`, `coupon_applied` and `coupon_rejected` with today's names and content through the functions of `features/measuring` (P26), after the shop accepted the change and with the difference in amount. A package counts as one item with its own id.
  - **Done when**: An undo, a change of choices and a refused change give the right event or none.

- [x] **P12-T030** [P] Speed of the cart
  - **Files**: `shop/tests/load/cart.ts`
  - **Lines**: SC-004
  - **Waits for**: P12-T004, P12-T009
  - **Does**: k6 script on the shared base of P01-T019 that measures reading, adding, changing and removing in a cart with 1 and with 15 lines, next to the current shop's numbers in the overall spec, with 0.32 seconds as the limit for 95 of 100 requests. Repairs in this part's code what costs a second round trip.
  - **Done when**: Each change is one call from site to Medusa, and the script is ready for the final round.

- [x] **P12-T031** [P] Browser tests: cart
  - **Files**: `shop/tests/e2e/cart/cart-lines.spec.ts`, `shop/tests/e2e/cart/cart-undo.spec.ts`, `shop/tests/e2e/cart/cart-limits.spec.ts`, `shop/tests/e2e/cart/cart-tabs.spec.ts`
  - **Lines**: FR-010, FR-011, Cart
  - **Waits for**: P12-T024, P12-T025
  - **Does**: Stories 1 to 3 on phone and computer, once with keys only and once with reduced motion.
  - **Done when**: Every scenario has a test, also the refused ones.

- [x] **P12-T032** [P] Browser tests: coupon, points and welcome offer
  - **Files**: `shop/tests/e2e/cart/coupon.spec.ts`, `shop/tests/e2e/cart/points.spec.ts`, `shop/tests/e2e/cart/welcome-offer.spec.ts`
  - **Lines**: FR-014, Welcome offer
  - **Waits for**: P12-T024, P12-T028
  - **Does**: Stories 4 and 5, with the total compared in window, cart and checkout.
  - **Done when**: Every scenario has a test, and each refusal is checked by its text.

## What can run side by side

| Moment | Side by side |
| --- | --- |
| Start | T001, T002, T003, T010, T011 |
| Then | T004, T005, T006, then T007, T008, T009, then T012 alone |
| After T012 | T013 to T015 of group B, T016 and T019 to T022 of group C, T025 to T027 |
| Then | T017, then T018, then T023, then T024; next to them T028 |
| Last | T029 to T032 |

Two agents can share this part after T012: one takes group C, the other groups B, D and E.

## Closing the part

The part is finished when every line above is built, `/cart/` and `/welkom/` can be seen on the local shop next to the current shop on a phone and a computer, and the lead has read and merged it. The tests run in the final round only.
