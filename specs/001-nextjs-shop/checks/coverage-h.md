# Check H: menu designs, page blocks, fields and other customer lines

Lines 664 to 737 of [coverage.md](../coverage.md). Checked by reading: every field of `src/ThirdParty/ACF` and of WooCommerce next to the screen where the owner fills it in, and from there to the place on the site that shows it. Nothing was run, and nothing was seen in a browser; only the public pages of the live shop were read, for three fields. Not judged: whether every look is the same to the pixel.

**Open lines: none. Repaired: 2. Different on purpose: 3 fields.** The line "Coupon" is partly my own work and needs another reader.

Without another folder, files are under `apps/web/src/`. `M/` is `apps/medusa/src/`.

## Fields that today's shop does not use

Three fields of today's code are on no screen in the new shop. The public pages of the live shop, read on 26 December 2026, use none of them. Each has a line in [differences.md](../differences.md), "You, the owner".

| Line | Field of today | On the live site |
| --- | --- | --- |
| Dish | WooCommerce's "Beoordelingen inschakelen" per dish | The review form is on all 115 dish pages. Packages have no reviews in today's code |
| Dish (tags such as "Pittig") | The description of a product tag | One tag page, with exactly the sentence that the shop makes itself |
| Choices of a dish, Choice group | A surcharge below zero | 2,134 choices on 100 pages, from 0.00 to 10.00 euro, none below zero |

Public pages do not show dishes that are drafts or hidden, choices that are off or sold out, and tags without a dish. The data move must stop at a surcharge below zero, a dish with reviews off or a tag with a text.

## Menu designs

| Line | Main file | Result | Seen |
| --- | --- | --- | --- |
| Two designs for the shop TV | `content/designs/classic.ts`, `creme.ts`, `features/menu-designs/designs/` | built | 4 and 48 settings |
| A tri-fold | `content/designs/trifold.ts` | built | 27 settings |
| A table menu | `content/designs/table.ts` | built | 14 settings |
| A grill menu | `content/designs/grillmenu.ts` | built | 10 settings |
| A menu card for print | `content/designs/menucard.ts` | built | 25 settings |
| Own settings and downloads as image, PDF or bundle | `features/menu-designs/files/files-to-make.ts`, `apps/render/src/` | built | All 128 settings compared by script: same name, label and start value, and each is used by its design. Order, on and off, drafts. PDF has real letters: different on purpose, differences.md, "You, the owner" |

## Page blocks

Fields stand in `blocks/<name>/config.ts`. The home page, catering and contact each have one block with only their own fields: `blocks/home`, `blocks/catering` and `blocks/contact`.

| Line | Main file | Result | Seen |
| --- | --- | --- | --- |
| Accordion | `blocks/accordion/questions-of.ts` | built | Three ways to choose questions. The photo of Contact and Catering stands in their own block. Questions for Google in `views/page-records.tsx` |
| Account dashboard | `features/account/account-dashboard.tsx` | built | Both fields are shown. Today nothing reads them |
| Bundle | `blocks/bundle/bundle.tsx` | built | Empty is all packages, at most 6 in a row, as today |
| Cart | `blocks/cart/cart.tsx` | built | Also the switch for cross-sells |
| Checkout | `features/checkout/checkout-screen.tsx` | built | |
| Company details | `blocks/company-details/company-details.tsx` | built | |
| Consent switches | `features/consent/switches.tsx` | built | Anchor starts as `toestemming`, as today |
| Cookie list | `features/consent/cookie-table.tsx` | built | |
| Counter | `blocks/counter/counter.tsx` | built | The Google figure of the home page stands in its own block |
| Form | `blocks/form/form.tsx` | built | The dishes, advice and article stand in the block of catering |
| Google map | `blocks/google-map/google-map.tsx`, `views/parts/visit.tsx` | built | All seven switches |
| Hero header compact | `blocks/product-overview/order-page.tsx` | built | |
| Image grid | `blocks/image-grid/image-grid.tsx` | built | |
| Knowledge base | `views/knowledge-base/knowledge-base-view.tsx` | built | |
| Latest articles | `blocks/latest-articles/latest-articles.tsx` | built | |
| Menu board | `blocks/menu-board/menu-board.tsx` | built | |
| Menu book | `blocks/menu-book/menu-settings.ts`, `features/menu/card/card-data.ts` | built | "Hoog vak op het scherm" is kept but used by no design, exactly as today |
| Ordering facts | `blocks/ordering-facts/facts-from-settings.ts` | built | |
| Photo gallery | `blocks/photo-gallery/photo-gallery.tsx`, `views/parts/photo-strip.tsx` | built | |
| Product overview | `blocks/product-overview/order-page.tsx` | built | Repaired: the facts of the order page stood in a list, today they are cards (2022e989) |
| Product selection | `blocks/product-selection/product-selection.tsx` | built | |
| Shop hero | `blocks/shop-hero/shop-hero.tsx`, `views/parts/opening-of.ts` | built | Dishes in the opening on the menu page. The help text of today promises other dishes when fewer are chosen, but today's code does not do that either |
| Slider quote | `views/parts/quotes-of.ts` | built | Empty is all |
| Split content | `views/home/home-data.ts`, `views/menu/menu-order.tsx` | built | Facts with the text for screen readers |
| Split icon | `views/parts/drawing-choices.ts` | built | Repaired: the clock of the order page could not be chosen, and `drawingOfOldIcon` gave its old icons the wrong drawing (c38d0c58) |
| Anchor of every block | `views/anchors.ts` | built | On known pages the field is there only where today's page uses it |
| Welcome offer | `features/cart/welcome/read-welcome.ts` | built | |

## Fields per kind of content

| Line | Main file | Result | Seen |
| --- | --- | --- | --- |
| Dish | `M/admin/widgets/dish-*.tsx`, `features/dish/page/dish-page.tsx` | different on purpose | Two fields: differences.md, "You, the owner". All others are on a screen and used. Name, texts, address, categories, tags and weight are Medusa's own sections, which `M/api/rules/catalogue.ts` leaves visible |
| Choices of a dish | `M/admin/components/catalogue/choice-answers.tsx` | different on purpose | Only the surcharge below zero: differences.md, "You, the owner" |
| Choice group | `M/admin/components/catalogue/choice-group-form.tsx`, `choice-form.tsx` | different on purpose | Only the surcharge below zero: differences.md, "You, the owner". The condition is chosen instead of typed |
| Package | `M/admin/components/catalogue/package-form.tsx`, `features/dish/page/package-page.tsx` | built | The subtitle is used in search and for Google |
| Coupon | `M/admin/components/coupons/form.tsx` | built | Every field of the line. **Partly my own work: let someone else look** |
| Category | `M/admin/widgets/category-details.tsx` | built | Kind, three hidden places, short name and place on the home page, photo |
| Menu item | `content/collections/menus.ts`, `components/frame/navigation.ts` | built | The description is kept but shown nowhere, as today |
| Quote, partner logo, question, article | `content/collections/{quotes,logos,questions,articles}.ts` | built | "Featured", which today's code adds to each kind, is read by nothing and was left out |
| Address of a customer | `features/account/addresses/address-fields.tsx` | built | All fields, for staff in `M/admin/components/customers/address-book.tsx` |
| All content | `content/versions.ts`, `content/collections/pages.ts`, `content/hooks/clean-svg.ts` | built | Drafts, planned publishing with the job that does it, 50 versions, password, SVG without scripts. Menus go live at once, as today |

## Other things customers have

| Line | Main file | Result | Seen |
| --- | --- | --- | --- |
| Preferred pickup time | `features/account/preferences/pickup-time.tsx`, `M/workflows/checkout/read-pickup-for-cart.ts` | built | Chosen beforehand at the first day that has it free |
| WhatsApp in the footer and on Contact | `components/frame/site-footer.tsx`, `views/contact/contact-options.ts` | built | |
| News feed (RSS) of the articles | `app/feed/route.ts` | built | Named in the head of the pages |
| Pages per diet | `app/(site)/diet/[term]/page.tsx` | built | |
| In articles: links, dishes, catering invitation | `views/article/dish-links.ts`, `article-dishes.ts`, `article-invitation.ts` | built | Same rules: only names of more than one word, only in lists without numbers, at most 4 dishes |
| Search when Algolia is down | `features/search/server/search-fallback.ts` | built | Page and suggestions. Fewer words: differences.md, "Customers: looking and choosing" |
| The hint "order before ... for today" | `features/pickup-status/order-hint.ts` | built | Last 75 minutes, as today. Also on days with other hours: differences.md |
| Light and dark on the menu board | `features/menu-designs/board/theme-choice.tsx` | built | In the address and remembered |
| The owner's second domain | `docker-compose.production.yml` | built | Temporary redirect. It starts to work when the domain points to the new server (L049) |
