# Tasks: P10 Catalogue

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/`. In this file `M` stands for `apps/medusa/src`. Nobody runs a test, lint, format, type check or build. `[P]` means: can run side by side with the other `[P]` tasks whose waits are met. The part itself starts when P02, P03 and P06 are merged.

## Ground

- [ ] **P10-T001** Write the rules, texts and shared schemas of the part.
  - Files: `M/api/rules/catalogue.ts`, `M/api/rules/catalogue.test.ts`, `M/admin/i18n/catalogue.ts`, `M/workflows/catalogue/schemas.ts`, `M/admin/components/catalogue/hidden-sections.ts`
  - Holds: role and action per address; `mayPublish` on Medusa's own product addresses; refusing to delete a dish that is in a package; the list of Medusa's sections to hide; the schema of a whole dish and a whole package
  - Lines: Dish, Package, Dishes
  - Waits for: P02, P03, P06, contract points 1 and 2
  - Done when: the tests ask each address as staff, as owner and without a session
- [ ] **P10-T002** Write versions, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/{save-version,restore-version,read-version}.ts`, `M/workflows/catalogue/versions.test.ts`, `M/api/admin/shop/versions/route.ts`, `M/api/admin/shop/versions/[id]/restore/route.ts`
  - Holds: the section "Versions" of the plan, on `writeVersion` of P02; differences per field; what is gone is left out and named
  - Lines: Dish, Package
  - Waits for: P10-T001
  - Done when: the tests restore a dish and a package with a changed price, photo, group and term, and keep stock and what is off
- [ ] **P10-T003** Write saving a dish, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/{save-dish,may-publish,copy-dish}.ts`, `M/workflows/catalogue/save-dish.test.ts`, `M/api/admin/shop/dishes/route.ts`, `M/api/admin/shop/dishes/[id]/route.ts`, `M/api/admin/shop/dishes/[id]/copy/route.ts`
  - Holds: every row of the table "Dish"; VAT through tax rate rules; the moment the dish was read; undo of every step
  - Lines: Dish, Dishes
  - Waits for: P10-T002, contract point 4
  - Done when: the tests cover each refusal of the spec, a save halfway that fails, and two people at once
- [ ] **P10-T004** [P] Tell the shop about changes, with unit tests.
  - Files: `M/subscribers/catalogue/changed.ts`, `M/subscribers/catalogue/changed.test.ts`
  - Lines: Dishes, FR-035
  - Waits for: P10-T001
  - Done when: each source in the plan gives one `shop.dish.changed` with every dish and package it touches

## Parts of a dish

- [ ] **P10-T005** [P] Write terms, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/{save-term,join-terms}.ts`, `M/workflows/catalogue/terms.test.ts`, `M/api/admin/shop/terms/route.ts`, `M/api/admin/shop/terms/[id]/route.ts`, `M/api/admin/shop/terms/[id]/join/route.ts`
  - Holds: allergens, ingredients, diets; address unique per kind; joining moves dishes and choices; deleting only when unused
  - Lines: Dish, Choice group
  - Waits for: P10-T001
  - Done when: a joined allergen is at every dish and choice of both, once
- [ ] **P10-T006** [P] Write choice groups, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/save-choice-group.ts`, `M/workflows/catalogue/choice-group-rules.ts`, `M/workflows/catalogue/save-choice-group.test.ts`, `M/api/admin/shop/choice-groups/route.ts`, `M/api/admin/shop/choice-groups/[id]/route.ts`
  - Holds: every row of the table "Choice group"; one answer means a maximum of 1; minimum not above maximum; at least one answer; no circle of conditions; price and stock on a variant of the hidden product "Keuzes"
  - Lines: Choice group, Choice groups
  - Waits for: P10-T001
  - Done when: the tests cover groups with one and several answers, minimum 0 and 1, maximum 1, 2, 3, 32 and none, a condition, and deleting a group in use
- [ ] **P10-T007** Write the choices of one dish, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/save-dish-choices.ts`, `M/workflows/catalogue/save-dish-choices.test.ts`, `M/api/admin/shop/dishes/[id]/choices/route.ts`
  - Holds: every row of the table "Choices of a dish"; empty means as in the group; own variant only when there is own stock
  - Lines: Choices of a dish, "Set stock numbers, or change a choice for one dish", FR-035
  - Waits for: P10-T003, P10-T006
  - Done when: the tests change price, name, stock and hiding for one dish and see another dish with the same group unchanged
- [ ] **P10-T008** Write stock numbers, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/set-dish-stock.ts`, `M/workflows/catalogue/set-dish-stock.test.ts`, `M/api/admin/shop/dishes/[id]/stock/route.ts`
  - Holds: empty is unlimited; from unlimited to a number and back while orders are open; held amounts in the answer
  - Lines: "Set stock numbers, or change a choice for one dish", FR-035, Dish
  - Waits for: P10-T003
  - Done when: the tests cover those changes with an open order, and a number below what is held

## On, off and offers

- [ ] **P10-T009** Write on and off, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/set-availability.ts`, `M/workflows/catalogue/read/read-availability.ts`, `M/workflows/catalogue/availability.test.ts`, `M/api/admin/shop/availability/route.ts`, `M/jobs/return-availability.ts`
  - Holds: the table "On and off" of the plan; search as today; next Dutch midnight also when the clock changes; person and time
  - Lines: FR-035, Switch a dish or choice on or off
  - Waits for: P10-T004, contract point 1
  - Done when: scenarios 1 to 7 have a test, and Telegram (P17) can use `readAvailability` and the same workflow
- [ ] **P10-T010** [P] Write offers, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/{set-offer,end-offer,offer-overview}.ts`, `M/workflows/catalogue/offers.test.ts`, `M/api/admin/shop/offers/route.ts`, `M/api/admin/shop/offers/[id]/route.ts`, `M/jobs/offers.ts`
  - Holds: the section "Offers" of the plan; the "was" price from the last 30 days, or the reason why there is none
  - Lines: Start and end of offer prices, Dish
  - Waits for: P10-T003, P10-T004
  - Done when: scenarios 24 to 26 have a test, with an offer that starts and ends while a cart is open
- [ ] **P10-T011** [P] Publish at the planned time, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/publish-planned.ts`, `M/workflows/catalogue/publish-planned.test.ts`, `M/jobs/publish-planned.ts`
  - Lines: Dish, Package
  - Waits for: P10-T003, P10-T012
  - Done when: a dish that may not be published stays a draft and gives one alert
- [ ] **P10-T012** Write packages, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/save-package.ts`, `M/workflows/catalogue/save-package.test.ts`, `M/api/admin/shop/packages/route.ts`, `M/api/admin/shop/packages/[id]/route.ts`, `M/api/admin/shop/packages/price/route.ts`
  - Holds: every row of the table "Package"; the four rules through `packages/money`; percentage from 0 to 100; at least one dish; amounts of 1 and more
  - Lines: Package, Packages
  - Waits for: P10-T002, P10-T003
  - Done when: the tests compare all four rules with today's outcome, and refuse a package with a draft dish

## Checks

- [ ] **P10-T013** [P] Check the stock of choices, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/check-choice-stock.ts`, `M/workflows/catalogue/check-choice-stock.test.ts`, `M/jobs/check-choice-stock.ts`
  - Lines: Check of the stock of choices
  - Waits for: P10-T007
  - Done when: the tests repair a missing, a double and a left-over reservation, change nothing the second time, and alert once
- [ ] **P10-T014** [P] Alert for dishes that need attention, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/check-dish.ts`, `M/workflows/catalogue/check-dish.test.ts`, `M/subscribers/catalogue/dish-alerts.ts`
  - Holds: at every `shop.dish.changed`: dish without a VAT rate, preorder without stock, sold below stock; `raiseAlert` of P04
  - Lines: Dishes, Dish
  - Waits for: P10-T004, P10-T008
  - Done when: each alert comes once, and again only when the dish was put right in between
- [ ] **P10-T015** Write export and import, with tests against a started Medusa.
  - Files: `M/workflows/catalogue/{export-dishes,look-at-import,import-dishes,dish-columns}.ts`, `M/workflows/catalogue/import.test.ts`, `M/api/admin/shop/dishes/export/route.ts`, `M/api/admin/shop/dishes/import/route.ts`, `M/api/admin/shop/dishes/import/look/route.ts`
  - Holds: the table "Import" of the plan
  - Lines: Dish, Dishes
  - Waits for: P10-T003, P10-T005, P10-T007, P10-T008, contract point 6
  - Done when: scenarios 27 to 29 have a test, also with a wrong row 100, a file above the limit and a name that starts with `=`

## Dashboard

- [ ] **P10-T016** Make the shared parts of the screens.
  - Files: `M/admin/components/catalogue/{form-section,order-list,dish-choice,photo-choice,save-bar,version-list,term-choice}.tsx`, `M/admin/components/catalogue/catalogue-client.ts`
  - Holds: choosing photos from Payload through `/admin/shop/photos`, by folder and name; order with buttons and a field; what was typed stays after a refusal
  - Lines: Dish, Category, Package
  - Waits for: P10-T001
  - Done when: every form of this part can be made from these and Medusa's components, by keyboard and on a phone
- [ ] **P10-T017** [P] Make the widgets at a dish: price, stock, showing and preorder.
  - Files: `M/admin/widgets/{dish-price-vat,dish-stock-availability,dish-visibility,dish-preorder}.tsx`
  - Holds: price and product number; publishing with the question about allergens; the planned time; the preview link; deposit of today's three kinds; per piece or per kilo
  - Lines: Dish, Dishes, "Set stock numbers, or change a choice for one dish"
  - Waits for: P10-T008, P10-T009, P10-T016, P10-T021
  - Done when: scenarios 8 to 13 can be followed
- [ ] **P10-T018** [P] Make the widgets at a dish: photos, terms, extras, texts, Google and versions.
  - Files: `M/admin/widgets/{dish-photos,dish-terms,dish-extras,dish-texts,dish-google,dish-versions}.tsx`
  - Holds: alternative text shown from Payload; "allergenen gecontroleerd" with person and date; length of the search title and description
  - Lines: Dish, Dishes
  - Waits for: P10-T002, P10-T005, P10-T016
  - Done when: every row of the table "Dish" can be changed somewhere
- [ ] **P10-T019** [P] Make the widget with the choices of a dish.
  - Files: `M/admin/widgets/dish-choices.tsx`
  - Holds: groups with their order; per answer: as in the group, on, off, price, name, stock; which answer starts as chosen
  - Lines: Choices of a dish, "Set stock numbers, or change a choice for one dish"
  - Waits for: P10-T007, P10-T016
  - Done when: scenarios 4, 18, 19 and 21 can be followed
- [ ] **P10-T020** [P] Make the actions above the list of dishes.
  - Files: `M/admin/widgets/dish-list-actions.tsx`, `M/admin/components/catalogue/{new-dish,dish-order,dish-import}.tsx`, `M/api/admin/shop/catalogue-order/route.ts`, `M/workflows/catalogue/save-order.ts`, `M/workflows/catalogue/save-order.test.ts`
  - Holds: new dish, copy, order of dishes and packages, import with its look, export
  - Lines: Dishes, Dish
  - Waits for: P10-T015, P10-T016
  - Done when: the order on the site follows, and an import can be read on a phone before agreeing
- [ ] **P10-T021** [P] Make the preview code, with unit tests.
  - Files: `M/workflows/catalogue/preview-code.ts`, `M/workflows/catalogue/preview-code.test.ts`, `M/api/admin/shop/dishes/[id]/preview/route.ts`
  - Lines: Dish, Package
  - Waits for: P10-T001
  - Done when: the tests refuse a code after one hour, a changed code, and one for another dish
- [ ] **P10-T022** [P] Make the page Beschikbaarheid.
  - Files: `M/admin/routes/beschikbaarheid/page.tsx`, `M/admin/components/catalogue/{off-list,availability-search}.tsx`
  - Lines: FR-035, Switch a dish or choice on or off
  - Waits for: P10-T009, P10-T016
  - Done when: staff can follow scenarios 1, 2, 3, 5 and 6 on a phone with one hand
- [ ] **P10-T023** [P] Make the page Keuzes.
  - Files: `M/admin/routes/keuzes/page.tsx`, `M/admin/routes/keuzes/[id]/page.tsx`, `M/admin/components/catalogue/{choice-group-form,choice-form}.tsx`
  - Lines: Choice group, Choice groups
  - Waits for: P10-T006, P10-T016
  - Done when: every row of the table "Choice group" can be changed, and the page names the dishes that use the group
- [ ] **P10-T024** [P] Make the page Pakketten.
  - Files: `M/admin/routes/pakketten/page.tsx`, `M/admin/routes/pakketten/[id]/page.tsx`, `M/admin/components/catalogue/{package-form,package-price}.tsx`
  - Lines: Package, Packages
  - Waits for: P10-T012, P10-T016, P10-T021
  - Done when: scenarios 22 and 23 can be followed, with versions, planning and preview
- [ ] **P10-T025** [P] Make the page Aanbiedingen.
  - Files: `M/admin/routes/aanbiedingen/page.tsx`, `M/admin/components/catalogue/offer-form.tsx`
  - Lines: Start and end of offer prices, Dish
  - Waits for: P10-T010, P10-T016
  - Done when: scenarios 24 to 26 can be followed
- [ ] **P10-T026** [P] Make the page Kenmerken.
  - Files: `M/admin/routes/kenmerken/page.tsx`, `M/admin/components/catalogue/term-form.tsx`
  - Lines: Dish, Choice group
  - Waits for: P10-T005, P10-T016, contract point 3
  - Done when: allergens, ingredients and diets can be made, changed, ordered, joined and deleted
- [ ] **P10-T027** [P] Make the widget at a category, with tests against a started Medusa.
  - Files: `M/admin/widgets/category-details.tsx`, `M/workflows/catalogue/save-category.ts`, `M/workflows/catalogue/save-category.test.ts`, `M/api/admin/shop/categories/[id]/route.ts`, `M/subscribers/catalogue/category-upkeep.ts`
  - Holds: every row of the table "Category" with today's help texts; new category last; a changed name empties the short name
  - Lines: Category
  - Waits for: P10-T004, P10-T016
  - Done when: the tests cover both rules of today, also when the name is changed in Medusa's own screen

## Data and tests

- [ ] **P10-T028** [P] Load the invented catalogue.
  - Files: `M/start-data/{110-terms,120-choices,130-packages,140-dish-details}.ts`
  - Holds: P01's lists; the four package rules, a condition, an own price and own stock, an offer, a preorder, a deposit, both VAT rates, something off until tomorrow
  - Lines: Dishes, Packages, Choice groups
  - Waits for: P10-T007, P10-T010, P10-T012
  - Done when: loading twice gives the same shop
- [ ] **P10-T029** Write the browser tests.
  - Files: `tests/browser/catalogue/{availability,dish,choices,packages,offers,terms,categories,import,versions}.spec.ts`, `tests/browser/pages/catalogue.ts`
  - Holds: the 30 scenarios of the spec; the ones that customers notice also on the site; staff refused on the owner's pages
  - Lines: FR-035, Packages, Dishes, Choice groups, Switch a dish or choice on or off, "Set stock numbers, or change a choice for one dish", Check of the stock of choices, Start and end of offer prices, Dish, Choices of a dish, Choice group, Package, Category
  - Waits for: P10-T011, P10-T013, P10-T014, P10-T017, P10-T018, P10-T019, P10-T020, P10-T022, P10-T023, P10-T024, P10-T025, P10-T026, P10-T027, P10-T028
  - Done when: each scenario has a test, and the owner's everyday changes to dishes are in P01's flow 11

## Order

| Together | Tasks |
| --- | --- |
| First | T001 |
| Then | T002, T004, T005, T006, T016, T021 |
| Then | T003, T009, T018, T023, T026, T027 |
| Then | T007, T008, T010, T012, T022 |
| Then | T011, T013, T014, T015, T017, T019, T024, T025, T028 |
| Then | T020 |
| Last | T029 |
