# Plan P23: Pages

**Spec**: [spec.md](spec.md) | **Overall plan**: [../001-nextjs-shop/plan.md](../001-nextjs-shop/plan.md) | **Contracts**: [content.md](../001-nextjs-shop/contracts/content.md), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [store-api.md](../001-nextjs-shop/contracts/store-api.md), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md)

All paths are under `shop/`, unless they start with `assets/`, `views/` or `src/Pages`, `src/Helpers`, `src/Homepage`, `src/Legal`, `src/Missing`: those are the current shop and are only read.

## Summary

Today a page is a list of blocks, but a known page is not simply its blocks under each other. Its own design takes the first opening, the first list of parts, the first form and so on, gives each a place, and puts what is left in a plain part below. The new shop keeps that:

1. **A route** finds the page by its address.
2. **A view** gives the page its design: home, store, about, contact, catering, articles, article, menu, legal, plain, password.
3. **A block** has fields and one plain look, for a page without its own design and for what a view leaves over.

## Technical context

| Subject | Choice |
| --- | --- |
| Reading | `server/content.ts` and `server/shop.ts` (P06). No other door |
| Pages | Next.js server components, kept in the cache until Payload or Medusa reports a change. Only the parts that move or listen are client components |
| Address of lists | nuqs on the server and in the browser |
| Movement | `components/motion` and `components/drawings` of P05; Motion's `useScroll` for the home page |
| Rich text | Payload's own converter for React (`@payloadcms/richtext-lexical/react`), inside the Typeset of P05 |
| Tests | Vitest next to rules; `tests/e2e/pages-of-the-site/`. Written, not run |

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `home/_dish.scss`, `_dishes.scss` | P23-T015. Without scripts the dishes stand in a row that scrolls sideways, with the link and without the button |
| `home/_layers.scss` | P23-T016 |
| `home/_catering.scss`, `_reviews.scss`, `_steps.scss`, `_visit.scss`, `_facts.scss`, `_drawings.scss`, `_entrance.scss` | P23-T017 |
| `shared/_photo-strip.scss`, `_page-rest.scss` | P23-T018 |
| `shared/_review-slider.scss` | P23-T009 |
| `shared/_drawing-list.scss` | P23-T010 |
| `shared/_article-row.scss`, `_article-tile.scss`, `_article-tiles.scss` | P23-T007 |
| `blocks/_ordering-facts.scss` | P23-T011 |
| `plain/`, `shared/_contents.scss`, `_reading-bar.scss` | P23-T013; `_contents.scss` also for the package page (P11-T032) |
| `store/` | P23-T019. Without scripts every department is open |
| `about/` | P23-T020 |
| `contact/` | P23-T021 |
| `catering/_opening.scss`, `_occasions.scss`, `_request.scss`, `_questions.scss` | P23-T022 |
| `catering/_amounts.scss` | P23-T023 |
| `knowledge-base/` | P23-T024 |
| `article/_opening.scss`, `_blocks.scss`, `_related.scss` | P23-T027 |
| `article/_order.scss` | P23-T029 |
| `menu/_opening.scss`, `_order.scss`, `_facts.scss` | P23-T030 |
| `legal/_opening.scss`, `_text.scss`, `_print.scss`, `_services.scss` | P23-T031 |
| `missing/` | P23-T033 |

## Constitution check

| Rule | Where it is kept |
| --- | --- |
| Nothing dropped (C1) | "Pages", "Blocks and their fields" and "Movements" name everything of today |
| Existing solutions first (C2 to C5) | "From shadcn" and "Own code, and why" |
| Same design, no red, "je" (C11, C27) | Parts of P05; every word of this part says "je". The texts of the privacy and cookie page are written by P29 (P29-T021), the cookie notice and the cookie list by P26, both in "je" |
| Food first | Home opens on a dish; restaurant and catering before the shop's other parts. Dish photos get the name of the dish as text and are never called a photo of the kitchen |
| Private data | None is read; the password of a page never leaves the server |
| One source of truth | Company data, hours, address, the logo (`company.logo`) and the photo of the business (`restaurant.photo`) come from the settings in Medusa, links from `page-links`; no page has its own copy |
| Tests at the end (C6) | No task runs a check |

## Files

```text
apps/web/src/
├── app/(site)/
│   ├── page.tsx                              home; first version by P01, taken over here
│   ├── [...path]/page.tsx                    every other page of Payload
│   ├── kennisbank/[article]/page.tsx
│   ├── not-found.tsx, error.tsx
├── views/
│   ├── pick-view.ts                          which view a page gets
│   ├── render-blocks.tsx                     blocks in their plain look
│   ├── types.ts                              BlockProps, PageContent
│   ├── parts/                                parts of more than one view
│   └── home/, store/, about/, contact/, catering/, knowledge-base/, article/, menu/, legal/, plain/, password/, missing/
├── blocks/                                   the 13 blocks below
└── content/globals/error-pages.ts
tests/e2e/pages-of-the-site/
```

### How a block and a page know each other

`BlockProps` is `{ block, page, place }`. `page` holds title, address and all blocks of the page. `place` is `whole` when the block is the page's screen, and `part` when it stands among others. A block that is a screen takes the page's other blocks itself, as the welcome page does today.

`render-blocks.tsx` gets the parts from `content/lists/made-views.tsx`, which P06's list maker writes, so adding a block changes no file of this part.

## Pages

| Address now | View | Made by | From today | shadcn first |
| --- | --- | --- | --- | --- |
| `/` | `home` | P23 | `views/front-page.twig`, `views/home`, `assets/scripts/home` | Carousel does not fit the dishes (see own code); Toggle Group for categories, Table for hours, Card for steps, Carousel for articles |
| `/producten/` "Eten bestellen" | Screen block Product overview | P11 | | |
| `/menu/` | `menu` | P23, with the block Menu book (P24) and its card (P11) | `views/menu/{page,opening,order,facts}.twig` | Card, Button |
| `/menu-tv/` | Screen block Menu board | P24 | | |
| `/winkel/` | `store` | P23 | `views/store` | Collapsible in Card, Table |
| `/catering/` | `catering` | P23, form by P22 | `views/catering` | Card, Accordion, Carousel; fields by P22 |
| `/over-ons/` | `about` | P23 | `views/about` | Accordion, Carousel, Table |
| `/contact/` | `contact` | P23, form by P22, map by P26 | `views/contact` | Item, Table, Accordion |
| `/kennisbank/` | `knowledge-base` | P23 | `views/knowledge-base` | Input Group, Toggle Group, Pagination, Card, Empty |
| `/kennisbank/<article>/` | `article` | P23 | `views/article` | Typeset, Collapsible, Card, Breadcrumb |
| `/kennisbank-onderwerp/<topic>/` | No page: a redirect to `/kennisbank/?_kb_category=<topic>`, as today | P25 | | |
| `/welkom/` | Screen block Welcome offer | P12 | | |
| `/cart/`, `/afrekenen/`, `/account/` | Screen blocks Cart, Checkout, Account dashboard | P12, P13, P14 | | |
| `/privacybeleid/`, `/cookiebeleid/` | `legal` | P23, switches and list by P26 | `views/legal` | Typeset, Accordion, Collapsible, Table |
| Every other page | `plain` | P23 | `views/plain` | Typeset |
| A page behind a password | `password` | P23, function by P06 | `views/password.twig`, `views/notice` | Card, Field, Input, Button |
| Unknown address | `missing` | P23 | `views/404.twig`, `views/missing` | Input Group (search field of P15), Item |
| A fault | `error.tsx` | P23 | New: WordPress showed its own English page | Empty, Button |

### Which view a page gets

1. Closed by a password and not opened: `password`.
2. Chosen in `page-links` (P06) as shop, about, contact, catering, articles, menu, privacy or cookies: that view. An empty link, or one to a page that is a draft or gone, counts for the page with the usual address, as `SitePage` does today; when that one is not there either, links to it are left out.
3. It holds a screen block: that block gets the whole page.
4. It holds the block Knowledge base or Menu book: that view.
5. Otherwise `plain`.

`Product Overview Page` is the order page of every "Bestel online" link. The welcome page is chosen in `page-links` too and is a screen block.

## Blocks and their fields

"Extra" are fields that were first missing in the list of inventory.md and now stand there too. Every block also has `Anchor`: the name of its place on the page, used in links with `#`.

| Block | Fields in inventory.md | Extra | Plain look |
| --- | --- | --- | --- |
| Accordion | Titel, Tekst, Vragen, Vraag, Vragen uit het menu FAQ gebruiken, Zelf vragen kiezen, Groepen vragen, Gekozen vragen | Antwoord, Foto, Link | Title, text, shadcn Accordion, one answer open at a time |
| Company details | Titel, Tekst | Link | Title, text, contact details with KvK and BTW |
| Counter | Cijfers, Voor het cijfer, Cijfer, Na het cijfer, Tekst | | Lines with the number that counts up |
| Hero header compact | Titel | Foto (only for search and sharing) | Title |
| Image grid | Titel, Tekst, Foto's met een link, Link | Foto | Three photos, links below |
| Knowledge base | Titel | | All articles as cards |
| Latest articles | Titel, Tekst, Aantal artikelen (1 to 12, starts at 3) | Link | Newest articles as cards |
| Ordering facts | Titel | | List from the settings: Adres, Telefoon, Eten afhalen, Bestellen, Betalen, Parkeren, Bezorgen |
| Photo gallery | Titel, Tekst, Foto's (2 to 6) | | Photos under each other or side by side |
| Shop hero | Regel boven de titel, Titel, Tekst, Gerechten in de opening (at most 3), Knoppen (1 or 2) | Foto, Knop | Title, line, text, photo, buttons |
| Slider quote | Titel, Beoordelingen | Link | Sliding quotes |
| Split content | Titel, Korte weetjes (at most 4), Woord, Tekening, Uitleg voor schermlezers, Gerechten op de foto's (at most 2) | Tekst, Knop, Foto | Title, text, facts, photo, button |
| Split icon | Titel, Onderdelen (1 to 3) | Tekening, Tekst, Foto, Link | List with drawings |

- A button has a link and a type: "Knop" or "Link met pijl".
- Choices `Tekening` in Split content are the seven of today: Grill, Vlees, Boodschappen, Pakket, Verjaardag, Groep mensen, Gedekte tafel.
- Choices `Tekening` in Split icon are drawings instead of icon names. The move (P30) changes them like this: `briefcase` Groep mensen, `cart` Boodschappen, `clock` Grill, `leaf` Vlees, `star` Verjaardag, `truck` Pakket, `user` Gedekte tafel; on the menu page `map-pin` Tas, `info` Tarwe, `user` Stolp. Any other icon has no drawing, as now.
- The help text of "Gerechten in de opening" says today that the shop fills up missing dishes. The code does not do that, so the new help text leaves it out.
- Dishes are stored as Medusa ids with the field `shopItems` of P06.
- Texts "Adres" to "Bezorgen" come from settings, as in `src/Shop/ShopFact.php`; without phone, hours, payment methods or Thuisbezorgd link their sentence is left out.

## Views in detail

### Home

| Layer | Filled by | Rule |
| --- | --- | --- |
| Dishes | Shop hero (hidden title), Product selection | Group "Favorieten" with the chosen dishes, then the categories by "Plek op de homepage" with "Korte naam op de homepage", without the ones with "Hier niet tonen". Kinds of pizza are one group. At most 6 dishes per group, only with photo and on sale |
| Shop | First Split content that does not link to Catering | Opening status as title, address sentence from settings with the text, facts, hours, map card |
| Catering | Split content whose button links to Catering | Photo, title, text, facts, button |
| Reviews | Slider quote, Counter | Stars and number from the row whose text names Google; photo of the first favourite; each quote with a drawing: burger, butcher or wrap by its words |
| Steps | Split icon | Three steps with pizza, clock and bag; numbers before the title fall away |
| Articles | Latest articles | A sliding row of all articles |
| Footer | P05 | Last layer |

Blocks that have no place in this design are not shown, as today. The owner's preview names them, so nobody searches for them in vain.

### Other views

| View | Takes | Order on the page |
| --- | --- | --- |
| store | Shop hero, Split icon, Photo gallery, Google map | Opening with photo and shop status, departments (open one at a time; "Pakket" shows the partner logos when it has no photo), photo row, rest, visit |
| about | Shop hero, Split icon, Photo gallery, Slider quote, Accordion, Google map | Opening, offer, collage of 3 or photo row, reviews with "Beoordeel ons op Google", questions, rest, visit |
| contact | Shop hero, Company details, Google map, Form, Accordion | Opening with pickup and shop status and four ways to contact, hours and map, company data, message form, rest, questions with photo |
| catering | Shop hero, Split icon, Form, Accordion, Slider quote | Opening with a start of the form, occasions, amounts per dish under a dome, request with three steps (two of the owner's sentences and the pickup step of the shop; the third sentence stands at the form), questions with photo, reviews, rest; own bar at the bottom |
| knowledge-base | Shop hero, Knowledge base | Opening with loupe, list bar, articles (5 per page), pages, link, rest |
| menu | Shop hero, Menu book, Split content, Split icon | Opening with three dish photos, menu card, how to order with two photos, facts, rest |
| legal | Text of the page | Opening with the first slanted sentence and "Beheer toestemming", contents, text, button that stays in view; prints as a plain document |
| plain | Everything | Opening with photo, or with the cloche, contents from three headings on, all blocks |

"Visit" (`views/parts/visit.tsx`) takes title, text and the switches of the block Google map: contact, hours, map, address, phone and email each on or off. The map itself is P26's.

### Article

| Part | Rule |
| --- | --- |
| Line under the title | Date, "Bijgewerkt op" when the day differs, "... min lezen" at 200 words a minute, at least 1 |
| Contents | From three `h2` headings; the current one is marked, on a phone it folds |
| Dish names become links | Only in bullet lists. Only names with a space in them, longest name first, whole words, capitals do not count, not inside a link. Dishes that are published |
| Dishes below | Dishes the owner linked in the text, then per linked category the best sold ones on sale (the ids that `Menu` names per category, `GET /menu`), one from each category in turn, together at most 4. Links that were made by themselves do not count |
| Invitation | Default "Zin gekregen?" with "Bestel online". On the article that is chosen as "Artikel uit de kennisbank" on the catering form: "Eten voor een groep?" with "Catering aanvragen" |
| "Meer uit de kennisbank" | Three articles, first with the same topic, starting after this one in the order of date |

### Address parameters

`_kb_search`, `_kb_category` and `_paged` for the articles, as today, so shared links keep working. Without scripts the bar is a normal GET form.

## Movements

| Movement | From today | How | Reduced motion or no scripts |
| --- | --- | --- | --- |
| Layers of the home page: the next one lies behind, the current one lifts with round corners (44 pixels, 28 on a phone) and fades in over 110 pixels | `home/layers.ts`, `_layers.scss` | CSS `sticky` and `clip-path`, values from Motion's `useScroll` | Parts under each other with round lower corners |
| Dishes follow the scroll, one per step, the last with half a step | `dish-scroll.ts`, `dish-show.ts` | Same | First group as a normal list |
| Dish changes: photo in 400 ms with 24 pixels from the side of travel, words out in 160 and in within 280 ms; waits at most 1 second for the photo | `dish-view.ts` | Motion | Changes at once |
| Pull with finger, mouse or trackpad; 40 pixels on a trackpad is one step | `dish-hand.ts` | Motion's `drag` and the wheel event | Works, without gliding |
| Parts of a layer come in when they are half in view, and again when they were gone | `reveals.ts`, `_entrance.scss` | `Reveal` of P05 | Stand there |
| Department opens in 600 ms | `departments.ts` | Collapsible and CSS | At once |
| Dome is lifted from a dish: 1700 ms, 130 ms after each other | `serving.ts` | CSS keyframes, started by `useInView` | No dome |
| Loupe over the drawing follows the mouse | `loupe.ts` | Motion springs | Loupe stands still |
| 404 dish: a slice lifts, flies away with crumbs, next dish rolls in | `assets/scripts/missing` | CSS mask per slice, Motion | Slices go without flying |
| Reviews change with swipe and arrows | `review-slider.ts` | Carousel, words and photo as effects of P05 | Changes at once |
| Reading line and contents marker | `reading` | CSS `animation-timeline: scroll()` where it exists, otherwise Motion's `useScroll` | Line stays, because it follows the reader |

By WCAG 2.2.2 nothing moves by itself for more than 5 seconds. So the inviting wave over the 404 dish plays once instead of every 6 seconds, and the loupe comes to rest within 5 seconds when no mouse moves.

## Own code, and why

| Own code | What was looked at first | Why it does not fit |
| --- | --- | --- |
| Dish show on the home page | shadcn Carousel (Embla) | Embla slides rows by itself; here the page's own scroll chooses the dish and photo and words move apart from each other |
| Layers | shadcn has none; CSS `animation-timeline` | Firefox and older Safari miss it; Motion measures in all |
| Sliced dish on the 404 page | Nothing like it exists | The shop's own joke; stays small in its own folder |
| Dome, loupe | Nothing like it exists | The shop's own drawings |
| Dish names as links | Payload's `LinkFeature` for rich text | It makes links the owner sets, or from typed web addresses, not from names. The names come from Medusa and change |
| Contents list | shadcn has none in its components list | A list of links with one marker |
| `pick-view.ts` | Payload's page template field | The owner would have to choose a design per page; today the page's place decides |

Everything else is made of shadcn parts and P05's page parts.

**Two files with own CSS, next to Tailwind (C11).** The parts on these pages have Tailwind classes; the two files hold only sizes, as variables, and three movements.

| File | What it holds | Why it is no Tailwind |
| --- | --- | --- |
| `views/home/dishes/dish-room.css` | The sizes of the dish show per width and height of the screen, as variables that are calculated from each other | Almost thirty rules for the screen, by width, height and shape together, change up to thirty variables at once, and the order of the rules decides. As classes that is one line of hundreds of long names, in which nobody sees that order |
| `views/missing/missing.css` | The same for the page "not found", and its three keyframes | The three movements belong to this page only and need the same variables. Tailwind also writes keyframes in CSS |

Both were measured on the screen and are equal to the shop of today. Writing them again would risk that for no difference a visitor sees.

## Limits and faults

| Fault | What happens |
| --- | --- |
| Medusa gives no answer | Pages come from the cache. Without cache: parts with dishes or hours are left out, the rest shows |
| Payload gives no answer | Pages come from the cache. Without cache: `error.tsx` |
| One block fails | Its own error boundary; the page goes on without it; Sentry gets block and page, no visitor data |
| Unknown address | `notFound()` before anything is sent, so the answer is really 404 (Next.js answers 200 once sending has begun). The catch-all route serves unknown addresses too, so Next.js' trial function `global-not-found` is not needed |
| Password | `openPage` of P06 with its limit; the page is never in the public cache |
| Search for articles fails | Sentence above the list; list without the word |
| Too many parts that listen to scroll | One scroll value per page for all layers, dishes and reveals (SC-005) |

## Asked from others

| From | What |
| --- | --- |
| P05 | Panels, opening, titles, rows, hours, contact details, notice page, movement, drawings |
| P06 | Functions for page by address, articles, topics, questions, quotes, logos and page links; `made-views.tsx`; `openPage` |
| P11 | `OrderButton`, price, dish card and row; kind, short name, place and the 4 best sold dishes of a category in `GET /menu` |
| P13 | `GET /status` for home and Contact. Contact shows it with `OpeningStatus` of P05, without the hint about ordering, as today |
| P15 | `searchSite` for articles, and `SiteSearchField` for the 404 page |
| P22 | `RequestForm`, `RequestStart`, and the block Form with its amounts |
| P25 | Metadata per type of page, breadcrumb, and structured data for article and questions |
| P26 | `ShopMap`, the blocks Consent switches and Cookie list, and `features/measuring`, also for "half a card in view" |
| P29 | The texts of the two legal pages (P29-T021) |

## Differences for the owner's list

1. The wave over the 404 dish plays once, and the loupe rests sooner.
2. A fault shows a Dutch page in the shop's look instead of WordPress' own.
