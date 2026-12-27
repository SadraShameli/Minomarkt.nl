# Implementation Plan: P11 Menu and Dish

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Date**: 2026-12-26

Nothing here was run. Facts about today's shop come from its code, facts about Medusa from the source of 2.25.5 (C37).

## Contracts it follows

[store-api.md](../001-nextjs-shop/contracts/store-api.md) (`/menu`, `/dishes`, `/packages`, `/me/dishes`, `/me/allergens`, `/reviews`, `/stock-alerts`), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md) (`Dish`, `DishCard`, `ChoiceGroup`, `LineChoices`, `Package`, `ShopProblem`), [content.md](../001-nextjs-shop/contracts/content.md) (cache names, blocks), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md) (pages and old filter addresses), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) (`shop.review.received`), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md) (what other parts take from here and give).

## What is used first

| Need | Existing solution | Left for us |
| --- | --- | --- |
| Reading dishes with price, terms and stock | Medusa's `query.graph` over products, variants, categories, tags and our linked modules | Putting it in one answer (`/menu`) |
| Price of dish and choices | `packages/money` and shared choice rules | Nothing; this part never adds up a price in another way |
| Filters in the address | nuqs with `shallow: false`, history `push` for the first change and `replace` for the next ones | Reading several values with a comma |
| Lists that change without a new page | Next.js server components with a transition | Keeping the scroll place |
| Events, "half a card in view" | The functions of `features/measuring` (P26) | When to call them |
| Saved dishes, reviews | The pattern of Medusa's official Wishlist and Product Reviews guides, on our modules `people` and `reviews` | Our own rules |
| Forms | shadcn Field, react-hook-form, zod, Server Action | Texts |
| Photos | `next/image` | The right `sizes` per place |
| Movement | CSS and Motion from the design base | The few movements named below |

## Screens and shadcn

| Screen or piece | First choice from shadcn | Own component, with reason |
| --- | --- | --- |
| Dish card, package card | Card, Badge, Button | None |
| Row of dishes or packages | Carousel, through `MovingRow` of the design base, never looping | None |
| Counter on a card, amount | Button Group with Button and Input | The bin at 1 is only another icon |
| Heart | Toggle | None |
| Filters | Sheet, Checkbox, Field, Badge for the number | None |
| Chosen filters | Badge as a link with a cross | None |
| Categories beside the list | Item in a `nav`, Scroll Area | None. The `sidebar` block is a frame for a whole app and does not fit beside a list |
| Categories on a phone | Drawer with Item | None |
| Kinds inside a category | Toggle Group look on links, because each has an address | None |
| List with search, pages of a list | Input Group, Toggle Group, Pagination, through `ListBar`, `ListStatus` and `Pager` of the design base | None |
| Opening, breadcrumb, nothing found | Breadcrumb; Empty, through `PageOpening`, `Trail` and `ListEmpty` of the design base | None |
| Dish and package window | Drawer on a phone, Dialog on a computer (from 801 px) | None |
| Choices | Radio Group, Checkbox, Field Set, Field Error, Collapsible for "Toon alle" | None |
| Steps of a package | Item with Button | The row of steps itself: shadcn has no stepper |
| Notices | Alert | None |
| Photos of a dish | Toggle Group for the small photos | None |
| Reviews | Card, Pagination is not needed (20 at most) | None |
| Stars | Radio Group with star icons | shadcn has no rating part |
| Whole menu card index | Sheet | None |
| Guide with gliding marker | Item links with Motion's shared layout | The rule which category is in view: no shadcn part follows scrolling |
| Drawn bag, magnifier and dishes | None | The shop's own drawings, from the design base |
| Order bar at the bottom of a phone | Button in the bar of the design base | None here; the bar is P05's |

**Plain `<button>` elements on the site (C5).** Twenty places have a plain `<button>` with Tailwind classes. The shadcn Button brings its own height, inside space, colours, letters and press movement; each of these would have to be taken off again, class by class, to look as today. Below it, Button is the same `<button>`. All were measured equal to today.

| Where | What it is |
| --- | --- |
| `filter-parts.tsx`, `catalogue-bar.tsx` (2), `search-field.tsx`, `menu-guide.tsx` | The buttons of the bars above a list: sizes that follow the bar, a drawing inside, a loupe that moves |
| `menu-category.tsx`, `menu-filter.tsx`, `filter-sheet.tsx` (2), `sign-in-column.tsx`, `sign-in-card.tsx`, `password-form.tsx` | Words with the drawn underline that do something on the page |
| `menu-dish.tsx` | The price in the colours of that group of the card |
| `package-steps.tsx` | The element that the shadcn Item becomes, through `render` |
| `dish-dots.tsx`, `dish-categories.tsx` | Dots and names of the dish show, with the sizes of `dish-room.css` |
| `screen-viewer.tsx`, `design-card.tsx`, `receipt-line.tsx` | A picture of a menu screen that opens, and the zoom number |
| `sliced-dish.tsx` | The whole drawn dish on the page "not found" |

Next to these, `content/admin/leave.tsx` stands in Payload's own admin and wears its class, and the page `onderdelen` shows examples to the builders only.

Movements of this part, each with the values of P05: cards and rows come in (`card`, `row`, `dish`), the window comes from below or in the middle and its steps slide, the marker of the categories and of the guide glides, a list fades out and in, the dishes in the drawn bag change with the category, the counter opens from the plus, a small photo changes the large one, the total glides to its new width.

Waiting: buttons show nothing extra. Lists, prices and windows use Skeleton with a soft fade. With reduced motion everything changes at once and nothing moves by itself.

## Files

Web files are under `shop/apps/web/src/`, Medusa files under `shop/apps/medusa/src/`.

| Folder | Holds |
| --- | --- |
| `features/menu/` | Order actions, visitor, prices, badges, heart, cards, rows |
| `features/menu/catalogue/` | Order page, categories, filters |
| `features/menu/card/` | Menu card of `/menu/` |
| `features/menu/packages/` | List of packages |
| `features/dish/` | Choices, windows, dish page, package page, allergen settings, stock alert |
| `features/reviews/` | Reviews with form |
| `blocks/product-overview/`, `blocks/product-selection/`, `blocks/bundle/` | The three blocks |
| `content/globals/packages-page.ts` | The four settings of the packages page |
| `app/(site)/product/`, `product-category/`, `product-tag/`, `allergen/`, `ingredient/`, `diet/`, `pakketten/` | Pages |
| Medusa `api/store/shop/{menu,dishes,packages,reviews,stock-alerts}/`, `api/store/shop/me/{dishes,allergens}/`, `api/rules/menu.ts` | Routes and their rules |
| Medusa `workflows/menu/` | Reading steps, and the small workflows of customers |

Other features use only `features/menu/index.ts`, `features/dish/index.ts` and `features/reviews/index.ts`.

### How the window and the cart know each other

The window must add to the cart (P12), and the cart opens the window to change choices. To keep one direction, this part defines `OrderActions` in `features/menu/order-actions.ts`: `addDish`, `changeDish`, `addPackage`, `changePackage`, `setAmount`, `amountOf`, `countOf` (the number in the whole cart, a package as one), `piecesPerDish` (all pieces of each dish, also those in packages, for the limits of an order) and `isBusy`. Every change returns a `CartView` or a `ShopProblem` and never throws. The cart gives the working version through its provider. P11 imports nothing from P12.

### Cached pages and one visitor

Pages are made from cached data and hold nothing of one visitor (content.md). `VisitorProvider` loads allergens and saved dishes after the page is there, and only for a signed-in visitor. Warnings and hearts fade in without moving anything. The server checks allergens again at every add, so a slow warning can never lead to a wrong order. `VisitorProvider` fills the place `providers` in `slots.tsx`, next to the cart's.

The list of a visitor never stands in an address: the filter `_product_allergens` holds what somebody chose in the filters, not what the account keeps.

Whether ordering is on comes with the settings of the cached page. Only when it is off, `VisitorProvider` asks once per page whether this visitor may order after all, which is true only for the owner's own test order. It asks through its property `readOrdering`. This part only defines that property; P13-T029 makes the function, and the lead puts it in at the place `providers`. Without it the answer is no, so this part can be built and merged first. Normally this costs no request.

`GET /me/allergens` gives the list with the state of its consent: given, or still to be asked. The second is a list from the old shop, with an empty time. It warns and refuses in the same way. P14 asks the question; the answer goes through `POST /me/allergens` of this part: yes writes time and text, no deletes the list.

## Rules worth writing down

| Subject | Rule, as today |
| --- | --- |
| "vanaf" | Only when a required group has available answers with different prices |
| Action on the dish page | Choices: window. No choices: straight into the cart with an amount. Not orderable: "Bekijk alle gerechten" |
| Order of groups | Required groups first, then the others, each in their own order. A group that depends on another stands directly below that one. A group without choices, or one that is not published, is left out |
| Start answer | The choice that is linked to an ingredient of this dish, in a group with one answer; else the default; else, for a required group, the first available one |
| How a chosen answer is written | Alone, such as "Knoflooksaus"; "Geen", "Ja" and "Nee" with the name of their group in front. `choiceText` in `@minomarkt/shared/choices/choice-text`, used by cart, order page, receipts and mails |
| Order of dishes | First the block's categories in their order, then the dish's own position |
| Filters | Within one filter "or", between filters "and"; "Vegetarisch" and "Pittig" together mean both |
| Address of one category | Its own page `/product-category/<category>/`; several categories stay in the parameter |
| Groups of categories | Pizza kinds, by the kind of the category, and every link in the main menu that names two or more categories, today also `drinken,nagerechten` and `wraps-en-broodjes,turkse-pizza-s`. A group has the title of the link, its own breadcrumb, a row of its kinds and a button for everything: "Alle pizza's" for pizzas, "Allebei" for two kinds, otherwise the title. P25 takes title and breadcrumb from the same function |
| Text of a card | The short text of the dish. Without one, the names of its ingredients with a comma, except when the name of the dish already holds them all. One function in Medusa (T002), so cards, dishes in a package and the menu for Google (P27) never differ |
| Packages filter | When no package holds a burger, the choice for the burger category is called "Patat en snacks" |
| Ingredients in the filter | The 16 most used, the rest behind "Toon alle 98 ingrediënten", in order of the alphabet |
| Dishes per page | 12 on the order page, 6 packages per page, rows of at most 6, chosen dishes at most 12, reviews 20 |
| Related dishes | Next dishes of the same kind, then in turn drinks, salads and desserts; own title, text and link of the dish when filled |
| Packages row on the order page | Packages with a dish of the chosen category; none fits: all chosen packages |
| Largest amount of a package | What the limits per dish and per order still allow |
| Package price in the window | Package price on the basic dish prices, plus extra costs of choices times the amount of that dish; the whole times the number of packages. From `packages/money`, as everywhere |
| What a counter says to a screen reader | The group is named "Aantal Kapsalon"; the number is read out after each change. A dish with choices says "2 in je winkelmandje" behind its button |
| Best sold dishes per category | `Menu` names per category the ids of the 4 dishes with the best `sales_rank` that are on sale. P15 fills the rank (`count-sales-rank`); without a rank the own order counts. P23 uses it below articles |
| Text on the order button | "Bestellen", "Volgende" inside a package, "Opslaan" when changing |

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `catalogue/_opening.scss`, `_bag.scss`, `_layout.scss`, `_list.scss`, `_about.scss`, `shared/_cart-link-bar.scss` | P11-T020 |
| `catalogue/_bar.scss`, `_sheet.scss`, `_chips.scss`, `shared/_side-list.scss`, `_dish-drawing.scss` | P11-T019 |
| `catalogue/_filters.scss` | P11-T018 |
| `catalogue/_dishes.scss`, `shared/_dish-tile.scss`, `components/_photo.scss`, `_price-from.scss`, `_price-deposit.scss` | P11-T005, T008 |
| `shared/_dish-tiles.scss` | P11-T009 |
| `shared/_package-card.scss`, `_package-price.scss` | P11-T010 |
| `shared/_photo-labels.scss`, `components/_dish-notice.scss`, `_preorder-notice.scss` | P11-T006 |
| `components/_wishlist-toggle.scss` | P11-T007 |
| `components/_qty-stepper.scss` | P11-T005 |
| `components/_dish-choices.scss` | P11-T011 |
| `menu/` | P11-T027, T028; the opening, the ordering panel and the facts P23-T030 |
| `product/_opening.scss`, `_photos.scss`, `_price.scss`, `_order.scss`, `_bar.scss` | P11-T030 |
| `product/_usage.scss`, `_row.scss` | P11-T031 |
| `product/_reviews.scss`, `_review-form.scss`, `components/_rating.scss` | P11-T034 |
| `bundle/`, `shared/_drawing-labels.scss` | P11-T032 |
| `bundles/` | P11-T025 |

## Limits and faults

| What | Handling |
| --- | --- |
| Product options, 300 in 1 hour | On `/dishes` and `/packages` through `api/rules/menu.ts`; a full window reads its data from the page or the menu when it is already there |
| Product review, 5 in 1 hour | "Je hebt het afgelopen uur al een paar beoordelingen geplaatst. Probeer het later opnieuw." |
| Medusa gives no answer | The cached page stays; a window that needs fresh data closes with "Er ging iets mis. Probeer het opnieuw." |
| Answer takes longer than 20 seconds | "Dit duurt te lang. Controleer je internet en probeer het opnieuw." |
| Search gives no answer | State "Zoeken lukt nu even niet", see P15 |
| Old page, new price | The server uses today's price; the cart shows it |
| A file of the site cannot be loaded, for a window, the filters or the review form | `showMissingPart` of P05. A dish without scripts or with a failed window can still be opened on its own page |

## Own code, and why

| Own code | Reason |
| --- | --- |
| Choice window logic (order of groups, folded choices, lost choices) | Medusa's Product Builder guide has only required text fields; the rules come from the shared package |
| Steps of a package | shadcn has no stepper; searched its component list on 26 December 2026 |
| Guide that follows the scroll | shadcn has none; the browser's IntersectionObserver through Motion's `useInView` does the watching |
| `send-review`, `save-dish-for-customer`, `save-allergens`, `ask-stock-alert` | Medusa's own guides are examples to copy, not packages |

## Where the contracts settle it

| Subject | Contract |
| --- | --- |
| Kind, short name, place and hidden places of a category; `sales_rank` | data-model.md, "What Medusa keeps" and `dish` |
| What a block gets, and "Anchor" at every block | content.md, "Page blocks" |
| The place `providers`, `OrderActions`, `searchSite`, `PickupStatus`, `lineAllergens` | between-parts.md |
| Browser events | between-parts.md, "From other parts": the functions of P26 |
| Codes, also `choice_too_few`, `line_gone` and `package_gone` | shared-types.md. Their Dutch texts are in `components/problem-text/cart.ts` of P12; this part has no file of its own there |
| `/diet/<name>/` and the filter names `_menu_search`, `_menu_labels`, `_bundle_search`, `_bundle_category` | machine-addresses.md |
| `send-review`, `save-dish-for-customer`, `save-allergens`, `ask-stock-alert` | workflows.md, "Customers and accounts" |

The choice rules themselves are in `packages/shared/src/choices/` (P02).

## Constitution check

- [x] VI Existing solutions first: tables above. No new library.
- [x] V and C11: same design, colours from the theme only, errors in the brown of the theme, never red.
- [x] III: no visitor data in cached pages; allergens only after consent; no private data in events.
- [x] VII: every state of today's cards, windows and pages is in spec.md.
- [x] VIII: tests are written in the tasks and not run.
