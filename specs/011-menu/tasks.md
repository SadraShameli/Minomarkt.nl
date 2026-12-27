# Tasks: P11 Menu and Dish

**Input**: [spec.md](spec.md), [plan.md](plan.md) | **Rules**: `shop/CLAUDE.md`, [owner-constraints.md](../001-nextjs-shop/owner-constraints.md)

- `[P]`: can run next to the other tasks of its group; no two tasks share a file.
- Every task waits for P02-T001 to T006. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". "Nothing more" means that nothing comes on top.
- Tests are written next to the code and are not run (C6). No task runs a test, lint, format, type check or build.
- "Done when" is judged by reading the code and by looking at the page on the local shop.
- A missing point in a contract stops the task and goes to the lead.

## Group A: What other parts use, merged first

P12, P13, P14, P15 and P23 use these pieces. This group is merged as one early branch, before the rest of the part.

- [x] **P11-T001** Agreements of the part
  - **Files**: `shop/apps/web/src/features/menu/order-actions.ts`, `shop/packages/shared/src/choices/choice-text.ts`, `shop/apps/web/src/features/menu/photo-sizes.ts`
  - **Lines**: FR-001, FR-004
  - **Waits for**: nothing more
  - **Does**: Defines `OrderActions` (see plan.md) with a React context and the hook `useOrderActions`, `choiceText` for a chosen answer (plan.md), and the list names for measuring: `catalogue`, `product_selection`, `related_products`, `search_results`, `wishlist`, and the `sizes` of every photo per place, taken from the current pages. Without a provider the hook gives an error, so a missing cart is noticed.
  - **Done when**: Every function returns a `CartView` or a `ShopProblem`, and no file of the cart is imported.

- [x] **P11-T002** [P] Reading dishes, categories and packages in Medusa
  - **Files**: `shop/apps/medusa/src/workflows/menu/read-menu.ts`, `shop/apps/medusa/src/workflows/menu/read-dish.ts`, `shop/apps/medusa/src/workflows/menu/read-package.ts`, `shop/apps/medusa/src/workflows/menu/related-dishes.ts`, `shop/apps/medusa/src/workflows/menu/related-dishes.test.ts`
  - **Lines**: FR-001, FR-003, FR-006
  - **Waits for**: P02-T014, P02-T021, P02-T026, P02-T036
  - **Does**: Steps that read with `query.graph` and return the shared shapes: price, offer and its "was" price from `price_change`, "from", photo, terms, labels, unit, deposit, preorder, availability, "allergens checked", choices with their own allergens, categories with kind, text, photo, order, hidden places and the ids of the 4 best sold dishes that are on sale (by `sales_rank`), packages with their dishes. Related dishes follow the rule in plan.md. Groups come in the order of plan.md, each with its start answer, also the one that follows from an ingredient of the dish. `dish-text.ts` gives the text of a card by the rule "Text of a card"; P27 uses the same function. Dishes hidden from the list are marked, drafts are left out.
  - **Done when**: Every state of a dish in spec.md can be told from the answer, and the allergens of dish, choice and package are in it.

- [x] **P11-T003** [P] Addresses for menu, dish and package
  - **Files**: `shop/apps/medusa/src/api/store/shop/menu/route.ts`, `shop/apps/medusa/src/api/store/shop/dishes/[address]/route.ts`, `shop/apps/medusa/src/api/store/shop/packages/[address]/route.ts`, `shop/apps/medusa/src/api/rules/menu.ts`
  - **Lines**: FR-001, FR-003
  - **Waits for**: P11-T002, P03-T005, P03-T007
  - **Does**: The three `GET` addresses of store-api.md, with input schema and the limit "Product options" on the last two. `/menu` answers with the shape `Menu`. `/dishes/:address` and `/packages/:address` also take a preview code of the dashboard: a valid one gives that one dish or package as a draft, never cached. The rules file also holds the rules of the other addresses of this part: reviews ("Product review"), saved dishes, allergens and stock alerts. An unknown address gives 404.
  - **Done when**: Each address does the four things of workflows.md and nothing more, and a draft without a valid code gives 404.

- [x] **P11-T004** [P] What belongs to one visitor
  - **Files**: `shop/apps/web/src/features/menu/visitor.tsx`, `shop/apps/web/src/features/menu/visitor-actions.ts`
  - **Lines**: FR-002, FR-006
  - **Waits for**: P11-T001, P06-T016
  - **Does**: `VisitorProvider` loads saved dishes and allergens to avoid from this part's own two addresses after the page is shown, only when signed in, and again when the tab comes back or sign-in changes. `conflictsOf(dish)` gives the names of matching allergens. `mayOrder` is the setting of the page, and when that is off the answer of the property `readOrdering`, by the plan; without that property it is no. `OrderButton` (T015) follows it.
  - **Done when**: A guest causes no request, and no cached page holds anything of a visitor.

- [x] **P11-T005** [P] Price, unit and deposit
  - **Files**: `shop/apps/web/src/features/menu/dish-price.tsx`, `shop/apps/web/src/features/menu/dish-price.test.tsx`, `shop/apps/web/src/features/menu/amount-field.tsx`
  - **Lines**: FR-001, FR-004
  - **Waits for**: P02-T015, P02-T021, P05-T004 to P05-T009
  - **Does**: Shows cents as `€9,50`, "vanaf" when needed, the offer with the "was" price struck through and "Oorspronkelijke prijs" for screen readers, "per stuk" or "per kilo", and the deposit line. `AmountField` is the one amount of the shop, with minus, number and plus from 1 to 99, for the dish and package window, the dish page and the cart (P12).
  - **Done when**: Every price in the shop's pages can use this one component.

- [x] **P11-T006** [P] Labels, availability and notices
  - **Files**: `shop/apps/web/src/features/menu/dish-labels.tsx`, `shop/apps/web/src/features/menu/availability-badge.tsx`, `shop/apps/web/src/features/menu/dish-notices.tsx`
  - **Lines**: FR-001, FR-002, FR-003
  - **Waits for**: P11-T004, P05-T004 to P05-T009
  - **Does**: Badges "Vegetarisch", "Pittig" and "Allergie"; "Uitverkocht"; preorder texts; Alerts for "Bevat ..., Je wilt dit vermijden", "Niet op voorraad", "Bestel tot ..." and allergens that are not checked.
  - **Done when**: The table "States of a dish" is complete, with icons and text and never colour alone.

- [x] **P11-T007** [P] Heart
  - **Files**: `shop/apps/web/src/features/menu/save-dish.tsx`, `shop/apps/medusa/src/api/store/shop/me/dishes/route.ts`, `shop/apps/medusa/src/workflows/menu/save-dish-for-customer.ts`
  - **Lines**: FR-006
  - **Waits for**: P11-T004, P05-T004 to P05-T009
  - **Does**: shadcn Toggle with "Bewaar in verlanglijst", shown only when signed in. The address adds or removes a dish, with its former place for undo. Messages "Toegevoegd aan verlanglijst" and "Verwijderd uit verlanglijst" with the dish photo, the second with "Ongedaan maken". When the session has ended: "Log in om je verlanglijst te gebruiken."
  - **Done when**: All hearts of one dish on a page change together, and pressing quickly keeps the order of the presses.

- [x] **P11-T008** [P] Dish card
  - **Files**: `shop/apps/web/src/features/menu/dish-card.tsx`, `shop/apps/web/src/features/menu/dish-count.tsx`, `shop/apps/web/src/features/menu/dish-card.test.tsx`
  - **Lines**: FR-001, FR-002, FR-004
  - **Waits for**: P11-T001, P11-T005, P11-T006, P11-T007, P05-T011, P05-T014
  - **Does**: Card with photo, labels, heart, category when asked, name in at most 2 lines, text in at most 2 lines with `ShortText` of P05-T004, preorder text, price and "Bestellen". The whole card links to the dish; the button lies above it. On the order page up to 1000 pixels wide, a dish without choices gets the counter: plus, amount, minus, and a bin at 1; a dish with choices shows how many are in the cart. Photo on the right on a phone, above on a computer.
  - **Done when**: It matches the current card at 390, 800 and 1280 px, and the counter follows `OrderActions` with the pressed amount shown at once.

- [x] **P11-T009** [P] Row of dishes
  - **Files**: `shop/apps/web/src/features/menu/dish-row.tsx`
  - **Lines**: Product selection, FR-006
  - **Waits for**: P11-T008, P05-T020
  - **Does**: `MovingRow` of the design base (shadcn Carousel) with title, text, "Vorige gerechten", "Volgende gerechten" and a link below. Swiping, keys and buttons work; the buttons are off at the ends; no loop. The photos load only near the screen.
  - **Done when**: It shows 1 to 12 dishes without an empty place and without moving the page.

- [x] **P11-T010** [P] Package card and row
  - **Files**: `shop/apps/web/src/features/menu/package-card.tsx`, `shop/apps/web/src/features/menu/package-price.tsx`, `shop/apps/web/src/features/menu/package-row.tsx`
  - **Lines**: Bundle, FR-001
  - **Waits for**: P11-T001, P11-T005
  - **Does**: Card with photo, "Je bespaart ...", title, small photos of the dishes with "2×", package price, struck price of the dishes apart, and "Stel samen" or "In winkelmandje". Tones sand, dark and terracotta in turn, wide and turned cards as in the current list, one single card larger. The row uses the same Carousel.
  - **Done when**: The card fits the list, a row and a row with one package.

- [x] **P11-T011** [P] Choice groups
  - **Files**: `shop/apps/web/src/features/dish/choice-group.tsx`, `shop/apps/web/src/features/dish/choice-state.ts`, `shop/apps/web/src/features/dish/choice-state.test.ts`
  - **Lines**: FR-002, FR-003, FR-004
  - **Waits for**: P11-T004, P05-T004 to P05-T009
  - **Does**: Field Set per group with label, "Verplicht" or "Optioneel", "maximaal 3", help text, short text and extra price per choice, and the allergens of each choice. Radio Group for one answer, Checkbox for several; a group with one optional answer looks like a checkbox. Conditions, start answer, minimum, maximum, folded after 8, off because of an allergen with "Bevat ...", and lost choices. The rules come from the shared package; this file only keeps what is chosen and which message is shown.
  - **Done when**: Every scenario of story 1 and 2 about choices can be followed in the code, and the tests cover chains of conditions, a lost choice and a maximum.

- [x] **P11-T012** [P] Frame of the window
  - **Files**: `shop/apps/web/src/features/dish/order-window.tsx`, `shop/apps/web/src/features/dish/window-skeleton.tsx`
  - **Lines**: FR-004
  - **Waits for**: P05-T007
  - **Does**: One frame for dish and package: Drawer below 801 px, Dialog from 801 px. Name gets the focus, back button closes, focus returns to the opener or the nearest one, the foot with amount and total stays above the keyboard, the page behind does not move and keeps its scrollbar. Soft waiting shapes until the content is there.
  - **Done when**: It opens and closes as in story 1, scenario 9, also with a zoomed page and with reduced motion.

- [x] **P11-T013** [P] Dish window
  - **Files**: `shop/apps/web/src/features/dish/dish-window.tsx`, `shop/apps/web/src/features/dish/dish-form.tsx`
  - **Lines**: FR-001, FR-002, FR-003, FR-004
  - **Waits for**: P11-T006, P11-T007, P11-T011, P11-T012
  - **Does**: Photo, name, notices, labels, text, ingredients ("Ingrediënten: ...", left out when the text already is that list), allergens, price details, "Bekijk volledige details" (not on its own page), groups, amount 1 to 99 and "Bestellen" with the total. Opens with a given size, or filled for a change with "Opslaan". Calls `OrderActions`. Loads early when the pointer rests on a button, not with data saving on.
  - **Done when**: A refusal leaves the window open with every choice, and pressing twice adds once.

- [x] **P11-T014** [P] Package window
  - **Files**: `shop/apps/web/src/features/dish/package-window.tsx`, `shop/apps/web/src/features/dish/package-steps.tsx`, `shop/apps/web/src/features/dish/package-steps.test.ts`
  - **Lines**: FR-003, FR-004
  - **Waits for**: P11-T011, P11-T012
  - **Does**: Steps with photo, "2× Kapsalon", chosen answers and a check when done; "Kies per gerecht je opties.", "Zit er ook bij:" for dishes without choices; back, "Volgende", "Bestellen" or "Opslaan"; amount of packages within the limits. Jumping stops at the first step that is not finished. A second press on the spot of "Volgende" does nothing for half a second (`press-guard.ts` of P05-T004), so a double tap never skips a dish.
  - **Done when**: Story 5 can be followed in the code, and the total follows the rule in plan.md.

- [x] **P11-T015** Doors of the features
  - **Files**: `shop/apps/web/src/features/menu/index.ts`, `shop/apps/web/src/features/dish/index.ts`, `shop/apps/web/src/features/menu/order-button.tsx`
  - **Lines**: FR-001, FR-004
  - **Waits for**: P11-T004 to P11-T014, P05-T010
  - **Does**: Exports what other parts may use, the window for the place `orderWindow` and `VisitorProvider` for the place `providers` in `slots.tsx`, and `OrderButton`, which always opens the window for a dish, and for a package opens the window or adds it directly. When the file of a window cannot be loaded it calls `showMissingPart` of P05.
  - **Done when**: P12, P14, P15 and P23 need no other file of this part.

## Group B: Order page and lists

- [x] **P11-T016** [P] Address of a selection
  - **Files**: `shop/apps/web/src/features/menu/catalogue/selection.ts`, `shop/apps/web/src/features/menu/catalogue/selection.test.ts`
  - **Lines**: FR-001
  - **Waits for**: P11-T015
  - **Does**: nuqs parsers for `_product_search`, `_product_category`, `_product_ingredients`, `_product_allergens`, `_product_labels` and `_paged`, the same names as today, with values split by a comma and also as a list (`[]`). Turns a selection into its one right address: one category goes to its own page. Unknown values fall away, former names of categories are understood, a page number too high becomes the last.
  - **Done when**: The tests hold today's addresses with their expected selection and address.

- [x] **P11-T017** [P] Filtering, counting and ordering
  - **Files**: `shop/apps/web/src/features/menu/catalogue/filter-dishes.ts`, `shop/apps/web/src/features/menu/catalogue/filter-dishes.test.ts`, `shop/apps/web/src/features/menu/catalogue/category-rows.ts`
  - **Lines**: FR-001, Product overview
  - **Waits for**: P11-T015
  - **Does**: The filter rules of plan.md, counts, options that still give a result, the 16 most used ingredients, categories with photo, drawing and number, the groups of plan.md from the kinds of pizza and from the links of the main menu, each with title, breadcrumb, kinds and the text for everything, and the order of the block. P25 uses the same function for the title and breadcrumb of a group.
  - **Done when**: Same dishes, same order and same counts as the current page for the same address; the test has the three groups of the live menu, a link with three categories and a link with a category that is gone.

- [x] **P11-T018** [P] Filters
  - **Files**: `shop/apps/web/src/features/menu/catalogue/filter-sheet.tsx`, `shop/apps/web/src/features/menu/catalogue/chosen-filters.tsx`
  - **Lines**: FR-001
  - **Waits for**: P11-T016, P11-T017
  - **Does**: Sheet with "Voorkeur", "Categorie" and "Ingrediënten", "Toon alle 98 ingrediënten", "Wis filters" and "Toon 24 gerechten" that counts along. The list behind it changes at once. Chosen filters as badges, "Verwijder filter Kip". Focus stays on the pressed box; after removing a badge it goes to the next one or the filter button.
  - **Done when**: It works with keys only, and closing shows the start of the list when something changed.

- [x] **P11-T019** [P] Categories and search
  - **Files**: `shop/apps/web/src/features/menu/catalogue/category-list.tsx`, `shop/apps/web/src/features/menu/catalogue/category-drawer.tsx`, `shop/apps/web/src/features/menu/catalogue/catalogue-bar.tsx`, `shop/apps/web/src/features/menu/catalogue/search-field.tsx`
  - **Lines**: FR-001, Product overview
  - **Waits for**: P11-T016, P11-T017
  - **Does**: List beside the dishes with a gliding marker; on a phone the bar at the bottom with drawing, category, filters and loupe, and the drawer with drawings. Search waits 0.3 seconds after typing, Enter sends at once, Escape closes and clears. The bar goes away at the footer. Kinds of a category as a row that shows the active one.
  - **Done when**: Category, word and filters work together while an earlier answer is still under way: the last wish wins.

- [x] **P11-T020** [P] Order page
  - **Files**: `shop/apps/web/src/features/menu/catalogue/catalogue-screen.tsx`, `shop/apps/web/src/features/menu/catalogue/catalogue-opening.tsx`, `shop/apps/web/src/features/menu/catalogue/catalogue-list.tsx`
  - **Lines**: FR-001, SC-005
  - **Waits for**: P11-T018, P11-T019, P05-T021, P05-T026, P06-T017, P15-T008
  - **Does**: Built from `PageOpening`, `ListBar`, `ListEmpty` and `Pager` of the design base and `PickupStatus` of P13, which also has the hint "order before". Opening with breadcrumb, title, first sentence of the category, opening status and the drawn bag whose dishes change; count; list of 12 in a transition with soft shapes; Pagination; packages row; the rest of the text about the category, without the first sentence that stands in the opening, with a photo; the facts of the page. In the opening the link to Thuisbezorgd with an arrow outward, in a new tab, only when it is in the settings; P26 measures it with placement `catalogue`. From 1001 px wide a floating `PageBar` of P05 with "Winkelmandje bekijken" and the number of `countOf`, away while the cart is empty or a message shows; below 1001 px the category bar of T019 stands there. Empty states with the three advices of today. The first 4 photos load at once, the first with high priority.
  - **Done when**: Story 3 can be followed on the local shop on a phone and a computer, and nothing jumps when the list changes.

- [x] **P11-T021** [P] Block Product overview
  - **Files**: `shop/apps/web/src/blocks/product-overview/config.ts`, `shop/apps/web/src/blocks/product-overview/product-overview.tsx`
  - **Lines**: Product overview
  - **Waits for**: P11-T020, P06-T011
  - **Does**: Payload block, with P06's field `shopItems`, with Titel, Tekst, "Titel en tekst tonen", "Volgorde van de categorieën" (category ids) and "Anchor". Places the order page.
  - **Done when**: The owner can fill the fields and sees them on `/producten/`.

- [x] **P11-T022** [P] Category and term pages
  - **Files**: `shop/apps/web/src/app/(site)/product-category/[...category]/page.tsx`, `shop/apps/web/src/app/(site)/product-tag/[tag]/page.tsx`, `shop/apps/web/src/app/(site)/allergen/[term]/page.tsx`, `shop/apps/web/src/app/(site)/ingredient/[term]/page.tsx`, `shop/apps/web/src/app/(site)/diet/[term]/page.tsx`, `shop/apps/web/src/features/menu/catalogue/term-texts.ts`
  - **Lines**: FR-001, Pages per diet, next to the ones per allergen and ingredient
  - **Waits for**: P11-T020
  - **Does**: The order page for one term, with its own title and text or today's standard ones, such as "Gerechten met geregistreerd allergeen: gluten". Allergen, ingredient, diet and tag stay fixed while other filters change. Unknown term: 404 before sending.
  - **Done when**: Existing allergen addresses show the dishes that contain it, and pages for allergen, ingredient and diet are marked to stay out of Google.

- [x] **P11-T023** [P] Blocks Product selection and Bundle
  - **Files**: `shop/apps/web/src/blocks/product-selection/config.ts`, `shop/apps/web/src/blocks/product-selection/product-selection.tsx`, `shop/apps/web/src/blocks/bundle/config.ts`, `shop/apps/web/src/blocks/bundle/bundle.tsx`
  - **Lines**: Product selection, Bundle
  - **Waits for**: P11-T015
  - **Does**: Product selection: Titel (required), Tekst, Gerechten (1 to 12, in order) and a link; only visible dishes that can be ordered are shown. Bundle: Titel and Selecteer pakketten; empty means all published packages, in their order. Both have "Anchor" and store Medusa ids only, chosen with P06's field `shopItems`. The fields go through `forPages` of P23-T038.
  - **Done when**: An id that is gone shows nothing on the page and a note to staff in Payload.

- [x] **P11-T024** [P] Packages page settings
  - **Files**: `shop/apps/web/src/content/globals/packages-page.ts`
  - **Lines**: Packages page: Titel, Packages page: Tekst, Packages page: Omschrijving voor Google, Packages page: Foto van pakket
  - **Waits for**: P06-T018
  - **Does**: Payload global with the four fields and today's standard texts as start values: "Pakketten en maaltijddeals", its introduction and its Google text. The photo is chosen by package.
  - **Done when**: An empty field falls back to the standard text, and saving clears the right cache name.

- [x] **P11-T025** [P] List of packages
  - **Files**: `shop/apps/web/src/features/menu/packages/packages-screen.tsx`, `shop/apps/web/src/features/menu/packages/packages-selection.ts`, `shop/apps/web/src/features/menu/packages/packages-selection.test.ts`, `shop/apps/web/src/app/(site)/pakketten/page.tsx`
  - **Lines**: FR-001, Packages page: Titel, Packages page: Tekst, Packages page: Omschrijving voor Google, Packages page: Foto van pakket
  - **Waits for**: P11-T015, P11-T024
  - **Does**: Opening with title, text and photo; search "Zoek een pakket"; filter "Bevat" with several categories that all must be in the package; only categories that narrow the list, an impossible one is off; "Patat en snacks" as name of the burger category when no package holds a burger; 6 per page; count; empty states. Addresses `_bundle_search`, `_bundle_category`, `_paged` as today. A word also finds the names of the dishes inside.
  - **Done when**: Same packages for the same address as today.

## Group C: Menu card

- [x] **P11-T026** [P] Data of the menu card
  - **Files**: `shop/apps/web/src/features/menu/card/card-data.ts`, `shop/apps/web/src/features/menu/card/card-data.test.ts`
  - **Lines**: FR-001, FR-003, FR-004
  - **Waits for**: P11-T015
  - **Does**: Turns the menu into categories with first sentence and rest, facts such as sauces with their extra price, prices per size as columns, extras per dish, allergens, and the panels in their fixed rhythm of colours. Takes the settings of the block Menu book as input: automatic or chosen categories, column, extra choices, dishes, show ingredients, show allergens.
  - **Done when**: Same categories, prices and texts as the current card with the same settings.

- [x] **P11-T027** [P] Menu card with guide
  - **Files**: `shop/apps/web/src/features/menu/card/menu-card.tsx`, `shop/apps/web/src/features/menu/card/menu-category.tsx`, `shop/apps/web/src/features/menu/card/menu-dish.tsx`, `shop/apps/web/src/features/menu/card/menu-guide.tsx`, `shop/apps/web/src/features/menu/card/menu-index.tsx`
  - **Lines**: FR-001, FR-003, SC-005
  - **Waits for**: P11-T026
  - **Does**: Panels with categories and dishes; "Lees meer over Pizza"; "Tijdelijk niet beschikbaar"; a button per price that opens the window with that size, "Bestel Kapsalon" for screen readers. Guide on top, list beside it on a computer, "Hele kaart" as a Sheet with counts. Links land on the category under the header, set the address and move the focus to the title. A dish name opened in a new tab goes to its page.
  - **Done when**: Story 4, scenarios 1, 2 and 4, can be followed on the local shop.

- [x] **P11-T028** [P] Search and labels on the menu card
  - **Files**: `shop/apps/web/src/features/menu/card/menu-filter.tsx`, `shop/apps/web/src/features/menu/card/menu-filter-state.ts`, `shop/apps/web/src/features/menu/card/menu-filter-state.test.ts`
  - **Lines**: FR-001
  - **Waits for**: P11-T026, P15-T008
  - **Does**: Word and the two label buttons, `_menu_search` and `_menu_labels` in the address. Dishes, empty categories and guide links go with a soft fade: out in 0.16 and in within 0.34 seconds, with the scroll place kept. "1 gerecht", "12 gerechten", "Wis zoekwoord", "Wis filters", "Geen gerechten gevonden". When search fails: "Zoeken lukt nu even niet. Probeer het zo opnieuw." and the whole card stays.
  - **Done when**: Back button and a shared address give the same view, and a click on a hidden category clears the filter first.

- [x] **P11-T029** Door of the menu card
  - **Files**: `shop/apps/web/src/features/menu/card/index.ts`
  - **Lines**: FR-001
  - **Waits for**: P11-T027, P11-T028
  - **Does**: Exports `MenuCard` and its settings type for the block Menu book of P24, and the rule that turns those settings into categories with their places on the page. P24 uses the same rule for the place `menuSections` in the header, which it fills.
  - **Done when**: P24 can place the card without another file of this part.

## Group D: Dish and package pages

- [x] **P11-T030** [P] Dish page: opening
  - **Files**: `shop/apps/web/src/features/dish/page/dish-opening.tsx`, `shop/apps/web/src/features/dish/page/dish-photos.tsx`, `shop/apps/web/src/features/dish/page/direct-order.tsx`, `shop/apps/web/src/features/dish/page/dish-bar.tsx`
  - **Lines**: FR-001, FR-002, FR-003, FR-004, SC-005
  - **Waits for**: P11-T015
  - **Does**: Breadcrumb, photos with small ones to choose ("Foto 2"), name, rating with link to the reviews, notices, text, ingredients (left out when the text already is that list), labels, allergens, price, and the action of plan.md. For a direct order the amount changes every price shown; it is a normal form with a Server Action, so ordering a dish without choices also works without scripts, as today. The bar at the bottom of a phone shows price and button and goes away where the button itself is in view.
  - **Done when**: It matches the private reference images of the dish page at 390, 800, 960, 1280 and 1600 px.

- [x] **P11-T031** [P] Dish page: rest
  - **Files**: `shop/apps/web/src/features/dish/page/dish-page.tsx`, `shop/apps/web/src/app/(site)/product/[dish]/page.tsx`
  - **Lines**: FR-001, FR-006, SC-005
  - **Waits for**: P11-T030, P11-T034
  - **Does**: "Gebruiksaanwijzing" and "Productnummer", "Onderdeel van dit pakket" or "deze pakketten", related dishes with their own or standard texts, and the reviews. Gives its data to the title and structured data of P25. Sends `view_item` once.
  - **Done when**: The data comes from the cache, the page is readable without scripts, and an unknown dish gives 404. Only a built site shows the first: open one dish and one package there, both must answer 200.

- [x] **P11-T032** [P] Package page
  - **Files**: `shop/apps/web/src/features/dish/page/package-page.tsx`, `shop/apps/web/src/features/dish/page/package-receipt.tsx`, `shop/apps/web/src/app/(site)/pakketten/[package]/page.tsx`
  - **Lines**: FR-001, FR-003
  - **Waits for**: P11-T015
  - **Does**: Opening with drawings of what is in it with their number, title, first sentence, price and saving; "In dit pakket" with the rest of the text after the first sentence and each dish, its price, labels and allergens, "Uitverkocht" when off; the fact "100% halal" with "Al ons vlees is halal en wordt elke dag vers bereid."; "Prijsoverzicht" with "Los besteld", "Pakketvoordeel" and "Pakketprijs"; "Zo werkt afhalen", with as first step "Stel dit pakket samen" when there are choices and otherwise "Bestel dit pakket"; "Meer pakketten"; the bar on a phone.
  - **Done when**: The allergens of every dish in the package can be read before ordering, and every amount comes from `packages/money`.

- [x] **P11-T033** [P] Allergen settings
  - **Files**: `shop/apps/web/src/features/account/preferences/allergen-settings.tsx`, `shop/apps/medusa/src/api/store/shop/me/allergens/route.ts`, `shop/apps/medusa/src/workflows/menu/save-allergens.ts`
  - **Lines**: FR-002, FR-003
  - **Waits for**: P11-T015
  - **Does**: Section for the preferences page of P14, with `GET` and `POST`: consent as an own unticked Checkbox with its text, then the 14 allergens as Checkboxes, saving, and withdrawing, which deletes the list. Saves time and text of the consent. `GET` also says that consent must still be asked, for a list that moved with an empty time; `POST` takes the answer to that question of P14 (P14-T035): yes keeps the list with time and text, no deletes it.
  - **Done when**: Without consent the server refuses to save, withdrawing and "no" leave no allergen behind, and a moved list keeps warning until the answer.

- [x] **P11-T034** [P] Reviews
  - **Files**: `shop/apps/web/src/features/reviews/index.ts`, `shop/apps/web/src/features/reviews/dish-reviews.tsx`, `shop/apps/web/src/features/reviews/review-form.tsx`, `shop/apps/web/src/features/reviews/review-action.ts`, `shop/apps/web/src/features/reviews/review-schema.ts`, `shop/apps/web/src/features/reviews/review-schema.test.ts`
  - **Lines**: FR-006
  - **Waits for**: P11-T035
  - **Does**: Average, stars and number; 20 newest approved reviews with answer of the shop, date and "Geverifieerde koper"; the explanation of FR-022 where reviews come from, that buyers are checked against the order, that others are not, and how the score is made; link to Google. Form with stars, "Wat vond je ervan?" (2000 signs), name (245 signs) and email for a guest, a hidden field against spam, and today's texts: "Kies een aantal sterren.", "Vul je beoordeling in.", "Gebruik maximaal 2000 tekens.", "Vul je naam in.", "Vul je e-mailadres in.", "Vul een geldig e-mailadres in.", an address of at most 100 signs. The same person may review a dish more than once, as today. Reading the key of an order page or review link from the address without keeping it there.
  - **Done when**: Story 6, scenarios 1 to 3, can be followed; the form works without a mouse and keeps what was typed.

- [x] **P11-T035** [P] Receiving a review
  - **Files**: `shop/apps/medusa/src/api/store/shop/reviews/route.ts`, `shop/apps/medusa/src/workflows/menu/send-review.ts`, `shop/apps/medusa/src/workflows/menu/send-review.test.ts`
  - **Lines**: FR-006
  - **Waits for**: P02-T009, P03-T005
  - **Does**: Checks the input, finds the order line of a picked up order through the account, the private key of the order or the review link, and writes the review as `waiting` with `shop.review.received`. A wrong key never tells whether the order exists. A filled hidden field: the visitor gets the normal answer and nothing is shown to staff.
  - **Done when**: One order line gives one marked review at most, and no review is ever shown before approval.

- [x] **P11-T036** [P] Stock alert
  - **Files**: `shop/apps/web/src/features/dish/stock-alert.tsx`, `shop/apps/medusa/src/api/store/shop/stock-alerts/route.ts`, `shop/apps/medusa/src/workflows/menu/ask-stock-alert.ts`
  - **Lines**: FR-006
  - **Waits for**: P11-T015, P04-T002
  - **Does**: Form with an email address on a dish that is off, shown only when `stock_alert_confirm` is on in `messages` (off today). Limit "Site form". Writes `stock_alert` as not confirmed and queues `stock_alert_confirm` with a `one_time_link`; the mails and the confirming page are P20's.
  - **Done when**: The same address for the same dish is kept once, and the answer is the same whether it was known or not.

- [x] **P11-T037** [P] Allergens at pickup
  - **Files**: `shop/apps/medusa/src/workflows/menu/line-allergens.ts`, `shop/apps/medusa/src/workflows/menu/line-allergens.test.ts`
  - **Lines**: FR-003
  - **Waits for**: P11-T002
  - **Does**: `lineAllergens` gives the allergens of an order line, dish and choices together, and "niet gecontroleerd" when needed, for `readOrder` of P16, which shows it to staff, and for `readOrderView` of P13.
  - **Done when**: Staff can answer the question for every line of an order, also for a dish inside a package.

## Group E: Measuring and flows

- [x] **P11-T038** [P] Events of this part
  - **Files**: `shop/apps/web/src/features/menu/measure-lists.tsx`, `shop/apps/web/src/features/menu/measure-lists.test.tsx`
  - **Lines**: FR-001, FR-006
  - **Waits for**: P11-T015, P26-T001, P26-T002
  - **Does**: Calls the functions of `features/measuring` (P26), which also has the helper that sees when half of a card is in view and counts it once per dish and list. This part says which card, dish and list it is: `view_item_list`, `select_item`, `view_item` when a window opens, `filter_menu`, `add_to_wishlist`, `remove_from_wishlist` and `review_submit`, with today's names and content. P26 decides whether anything leaves the browser.
  - **Done when**: Names, moments and details equal the current shop's, and no event holds an allergen or a private link.

- [x] **P11-T039** [P] Speed of home page and menu
  - **Files**: `shop/tests/e2e/menu/speed.spec.ts`
  - **Lines**: SC-005
  - **Waits for**: P11-T020, P11-T027, P11-T031
  - **Does**: Goes once through the pages of this part and the dish rows of the home page and repairs in this part's code what slows them: one photo with high priority per page and the rest later; windows, review form and filters loaded when needed; categories far below the screen with `content-visibility`; nothing that moves the layout. The test holds these points and the three page measures for home page, order page, menu card and dish page on a phone.
  - **Done when**: Each point is true in the code and has a test; the measuring itself is in the final round.

- [x] **P11-T040** [P] Browser tests: ordering a dish and a package
  - **Files**: `shop/tests/e2e/menu/dish-window.spec.ts`, `shop/tests/e2e/menu/package-window.spec.ts`, `shop/tests/e2e/menu/choices.spec.ts`
  - **Lines**: FR-002, FR-003, FR-004
  - **Waits for**: P11-T031, P11-T032, P01-T018, P05-T029, P12-T012
  - **Does**: Stories 1, 2 and 5 on phone and computer, with keys only once, with reduced motion once, and closing in every way. Also what today's own tests guard (`tests/e2e/specs/window.spec.ts`, `ordering.spec.ts`): no sideways scrollbar in any step; the back button closes a window, the categories, the filters, the menu and the search on the same page and place; closing with the cross leaves no extra step in the history; a card that is still sliding in opens at the first tap; the same dish twice from one page counts twice.
  - **Done when**: Every scenario of the three stories has a test.

- [x] **P11-T041** [P] Browser tests: finding and reading
  - **Files**: `shop/tests/e2e/menu/catalogue.spec.ts`, `shop/tests/e2e/menu/menu-card.spec.ts`, `shop/tests/e2e/menu/packages.spec.ts`, `shop/tests/e2e/menu/old-filter-addresses.spec.ts`
  - **Lines**: FR-001, Pages per diet, next to the ones per allergen and ingredient, Product overview, Bundle
  - **Waits for**: P11-T022, P11-T025, P11-T029
  - **Does**: Stories 3 and 4, the packages list, a page per allergen, ingredient and diet, and a fixed list of old filter addresses.
  - **Done when**: Every scenario has a test, also the state in which search gives no answer.

- [x] **P11-T042** [P] Browser tests: reviews, hearts and blocks
  - **Files**: `shop/tests/e2e/menu/reviews.spec.ts`, `shop/tests/e2e/menu/saved-dishes.spec.ts`, `shop/tests/e2e/menu/blocks.spec.ts`
  - **Lines**: FR-006, Product selection, Bundle, Packages page: Titel, Packages page: Tekst, Packages page: Omschrijving voor Google, Packages page: Foto van pakket
  - **Waits for**: P11-T023, P11-T031, P11-T034
  - **Does**: Story 6, and the owner's fields that must show on the page.
  - **Done when**: Every scenario and every field of this part's settings has a test.

## What can run side by side

| Moment | Side by side |
| --- | --- |
| Start | T001, T002, T005, T012, T024, T035 |
| Then | T003, T004, T010, T037, then T006, T007, T011, then T008, T013, T014, then T009, and T015 closes group A |
| After T015 | T016, T017, T023, T025, T026, T030, T032, T033, T034, T036, T038 |
| Then | T018, T019, T027, T028, T031 |
| Then | T020 and T029, then T021 and T022 |
| Last | T039 to T042 |

If three agents take this part: one group B, one group C with T038 and T039, one group D. T020 and T028 need the search function of P15 (P15-T008); the rest of their groups does not.

## Closing the part

The part is finished when every line above is built, its pages can be seen on the local shop next to the current shop on a phone and a computer, and the lead has read and merged it. The tests run in the final round only.
