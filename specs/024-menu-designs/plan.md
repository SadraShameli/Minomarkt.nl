# Plan P24: Menu Designs

**Spec**: [spec.md](spec.md) | **Overall plan**: [../001-nextjs-shop/plan.md](../001-nextjs-shop/plan.md) | **Contracts**: [content.md](../001-nextjs-shop/contracts/content.md), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md)

All paths are under `shop/`, unless they start with `assets/` or `src/ThirdParty/`: those are the current shop and are only read.

## Summary

research.md, section 3, decided it: the current designs and their React code stay, their styling is rewritten in Tailwind. So the 11,000 lines of `assets/scripts/menu-book-tv` move in their parts: menu, designs and board nearly as they are; the 15 files that draw a page into PNG and PDF inside the browser go away. The render service (P01) makes the files from the same page, so a file looks like the screen in every browser. fflate makes the bundle, `react-zoom-pan-pinch` the viewer.

## Technical context

| Subject | Choice |
| --- | --- |
| Packages | `qrcode` 1.5.4, `react-zoom-pan-pinch` 4.4.0, fflate 0.8.4, nuqs 2.10.3, as in [research.md](../001-nextjs-shop/research.md), section 5 |
| Data | `GET /menu` and settings through `server/shop.ts`; designs through `server/content.ts` |
| Files | `puppeteer-core` in `apps/render` (P01) |
| Tests | Vitest for data, columns, names and the download; `tests/e2e/menu-designs/`. Written, not run |

## Constitution check

| Rule | Where it is kept |
| --- | --- |
| Nothing dropped (C1) | All 128 settings and 110 words of today are listed below; "What stays the same on the board" |
| Existing solutions first (C2 to C4) | Own PNG, PDF and ZIP code is replaced; see "Own code, and why" |
| shadcn (C5) | Table below. The designs themselves are the shop's own and have no ready part |
| Same design, no red (C11, C27) | Values of `assets/styles/menu-tv` in Tailwind with the theme of P05 |
| No public secrets | The render service has no public address; the page for it needs the internal key |
| Tests at the end (C6) | No task runs a check |

## Files

```text
apps/web/src/
├── content/designs/              classic.ts, creme.ts, trifold.ts, table.ts, grillmenu.ts, menucard.ts
├── content/start-data/050-menu-designs.ts
├── blocks/menu-book/             config.ts, menu-book.tsx, menu-settings.ts, sections.ts
├── blocks/menu-board/            config.ts, menu-board.tsx
├── features/menu-designs/
│   ├── index.ts
│   ├── words.ts                  the 110 words
│   ├── design-fields.ts          kinds of fields, values with their schema
│   ├── menu/                     menu-data.ts, menu-index.ts, menu-item.ts, business.ts, fact.ts, load-designs.ts
│   ├── format/                   screen-format.ts, print-page.ts, file-type.ts
│   ├── kit/                      parts that designs share, fit, overflow
│   ├── designs/                  classic/, creme/, trifold/, table/, grillmenu/, menucard/, design.ts, design-settings.ts, registry.ts
│   ├── board/                    the page Menu TV
│   ├── files/                    names, request, bundle, download job
│   └── designs.css
├── app/internal/menu-designs/    layout.tsx without the frame, [design]/page.tsx: the page the render service opens
└── app/(site)/menu-bestanden/[file]/route.ts       gives a file to the browser
tests/e2e/menu-designs/
```

`features/menu-designs` is used only through its `index.ts`. There is one exception: `menu/load-designs.ts` reads Payload, and Payload's own settings import `index.ts` for the fields. So `loadDesigns` never stands in `index.ts`; the block, the page for the render service and the file address import it by its path.

## From shadcn

| Screen or part | shadcn first | What we add |
| --- | --- | --- |
| Card of a design | Card, Carousel, Button | Preview of the real screen, made small |
| Groups and jumps between them | Button | Jumps show from 9 designs on, as today |
| Receipt beside the designs, below them on a phone | Card, Collapsible, Button | The look of a paper receipt |
| PDF or PNG, light or dark | Toggle Group | |
| "Op de bon" in the viewer | Checkbox, Field | |
| Progress of a download | Progress, Spinner | Mark per screen |
| Viewer | Dialog, Button | Film and zoom by `react-zoom-pan-pinch` |
| Waiting, fault, nothing there | Skeleton, Empty, Button | |
| Messages with "Ongedaan maken" | Toast of P05 | |
| Opening of the page | `PageOpening` of P05 with the drawing of a menu screen | |

## Own code, and why

| Own code | What was looked at first | Why it does not fit |
| --- | --- | --- |
| The six designs and their kit | Menu board projects have at most 9 stars (research.md) | The shop's own designs |
| Letters that shrink until a column fits | CSS has no such rule; container units know the width of a box and not the length of its text | 8 steps of halving, down to 40%, as today |
| Dividing dishes over columns and screens | CSS columns | They cannot repeat a heading with "vervolg", keep two dishes together or tell how many screens there are |
| Download job (one after another, stop, only the failed again) | The browser's own download | It cannot bundle, stop or retry |

Not taken over, because a library or the render service does it: `ScreenCapture`, `PageCopy`, `CaptureImages`, `UsedStyles`, `TiledPng`, `PngStream`, `PngChunk`, `PngImageData`, `Crc32`, `PdfFile`, `PrintDocument`, `DisposableImage`, `releaseBytes`, `whenLoaded`, `ImageMime` (render service), `ZipFile` (fflate) and `ZoomFilm` (`react-zoom-pan-pinch`).

## The block Menu book

| Field | Label | Rule |
| --- | --- | --- |
| `selectionMode` | Welke categorieën | "Automatisch (alle categorieën)" or "Zelf kiezen" |
| `categories` | Categorieën | Only with "Zelf kiezen" |
| `category` | Categorie | Needed, one |
| `columnGroup` | Kolom met keuzes | One choice group. Empty: the group "Formaat" |
| `extraGroups` | Extra keuzes | Choice groups, such as sauces |
| `dishes` | Gerechten | Empty: all dishes of the category |
| `isTall` | Hoog vak op het scherm | Field of today that no current design reads. It moves and stays, with a help text that says so |
| `showIngredients` | Ingrediënten tonen | Starts on |
| `showAllergens` | Allergenen tonen | Starts on |
| `anchor` | Anchor | Name of the place on the page |

`menu-settings.ts` turns them into the settings type of `MenuCard` (P11). `sections.ts` gives name and place of each category for the header (the place `menuSections` of P05, which this part fills), by the same rule of P11, so header and page can never differ. It reads the published menu page through the door of P06.

The block Menu board has no own fields besides `anchor`. It is a screen block: it shows the opening, the board and the page's other blocks below.

## Formats

| Format | Pixels | Scale of a picture | Paper | Room on an extra page |
| --- | --- | --- | --- | --- |
| TV | 1920 x 1080 | 2 | none | 3 columns of 14 |
| A4 lying | 1123 x 794 | 300/96 | 297 x 210 mm | 3 columns of 16 |
| A4 standing | 794 x 1123 | 300/96 | 210 x 297 mm | 2 columns of 30 |
| A5 standing | 559 x 794 | 300/96 | 148 x 210 mm | 1 column of 28 |

| Design | Format | Screens or pages |
| --- | --- | --- |
| Classic | TV | `1`, `2` and on: as many as the menu needs, letters up to 1.6 times larger to fill them. Never left out |
| Crème | TV | `speciale-pizzas`, `pizzas`, `scherm-3`, `scherm-4`, `scherm-5`, `grill`, `snacks`; one without dishes is left out; then `extra-1` and on |
| Tri-fold | A4 lying, folded | `buitenkant`, `binnenkant`, then `meer-1` and on |
| Table menu | A5 standing | `grill`, `kapsalon`; no extra pages |
| Grill menu | A4 standing | `voorkant`, `achterkant`, then `meer-1` and on |
| Menu card | A4 standing | `voorkant`, `pizza`, `grill`, `achterkant`, then `meer-1` and on |

What the data of the designs does by itself, as `menu/`, `variants/creme` and `variants/trifold` do today:

| Subject | Rule |
| --- | --- |
| Title typed by the owner | Counts, except when it is the name of one of more categories on that screen: then the names of all are the title |
| Phone number | 3, 3 and 4 numbers; a mobile number 2, 4 and 4 |
| Name with a number | The number never stands alone at the end of a line ("6 stuks") |
| Extra photos | From the lowest category of a column, each photo once per screen. A place that is too flat or lower than 90 pixels shows none |
| Drinks | One line per price with all names, and at most 4 small photos |
| Tri-fold | A column holds what fits; what does not goes to the emptiest column with room, else to an extra page. A category of 8 or more dishes with only a name and a price stands as a short list on the outside |
| Shop data | Name, logo, address, area ("locality"), phone, email, hours per group, photo of the shop and Thuisbezorgd address from `GET /settings`; the site's own name without `https://` for "Afhalen via" |

A screen or page without a rule of its own is always there, also when it has no dishes.

Choice groups that the designs know by name: "Formaat", "Stijl", "Bodemsaus", "Glazuur", "Patat of rijst". A renamed group gives a note in the content admin's help text and shows as a normal choice.

## What a design gets and gives

`loadDesigns()` in `menu/load-designs.ts` runs on the server and gives `{ menu, designs }`, or a refusal. It is plain data, so it can go to the browser as it is:

| Part | Holds |
| --- | --- |
| `menu` | `MenuData`: the categories that have dishes, the dishes with every text and price ready to show, and the shop's own data (`Business`) |
| `designs` | Per published design, in the owner's order: `id`, `name`, `key` (which of the six), `values` (its settings, already read) and `address`: the name in `?view=`, in file names and in a selection, such as `tri-fold-a4`. It is made from the name, so it is today's address; a second design with the same name gets `-2` |

`indexMenu(menu)` makes the lookups of `MenuIndex` from it, once per page, also in the browser.

Each folder in `designs/` calls `defineDesign<typeof ...Settings>({ ... })`, so its settings are typed without a cast. A design gets one argument, `source`: `{ menu: MenuIndex, values }`. It gives:

| Field | Holds |
| --- | --- |
| `screens(source)` | Its screens or pages, as `{ key, title, content }`, at once |
| `MeasuredScreens` | In place of `screens`, only for Classic, which knows how many screens it has after measuring its letters in the browser: a component with `source` and `onScreens(screens)` |
| `onlyKinds(source)` | Only for the table menu: names of the categories on it, for "Alleen grill en kapsalon." Empty when the whole menu is on it |

Who shows designs calls `screens` while rendering, and renders `MeasuredScreens` for a design that has it, with the answer in its state. `content` never holds a `Surface`: who shows it puts one around it, with format and theme. The server cannot know how many screens Classic has. So the file address accepts every whole number from 1 as a screen of Classic, and the page for the render service sets `data-failed` when that screen is not there.

### Names that designs and kit share

| Name | Meaning |
| --- | --- |
| `--kit-scale` | Size of everything on a sheet, set per design. 1 on the TV |
| `--kit-fit`, `--kit-title-fit` | How much letters were made smaller to fit, set by T007 |
| `--kit-item-size`, `--kit-item-meta-size`, `--kit-item-padding`, `--kit-item-price-gap`, `--kit-item-leading`, `--kit-item-meta-leading`, `--kit-side-size` | Own values of a design for dishes; without them the values of the kit count |
| `--kit-title-size`, `--kit-title-space`, `--kit-title-color`, `--kit-kind-size`, `--kit-category-gap`, `--kit-subtitle-size` | The same for titles and the room between categories |
| `data-fit-title`, `data-fit-name` | A title, and a name that may not stick out of its line |
| `data-fit-column`, `data-fit-own` | A column that shares its size with the others, and a box with its own size |
| `data-kit-panel` | On a dark panel: the colours of dark ground |
| `--kit-unit`, `--kit-fit-unit` | One pixel times the scale, and that times the fit. Only the kit's own sizes; a design may use them, never set them |
| `--kit-box-title-size` | Title of a box, in pixels before the scale; without it 24px |
| `--kit-photo-tilt`, `--kit-photo-shift` | How far the line behind a photo is turned (-3deg), and behind a round photo moved to the side (10 pixels) |
| `data-fit-ready` | Set by `Sheet` when fonts and photos are there and the letters fit; gone while they are not. A photo that failed counts as there, so who waits looks at the photos too |

In a class, `--kit-unit` is one pixel times the scale and `--kit-fit-unit` is that times the fit, so today's `fit(14px)` is `gap-[calc(14*var(--kit-fit-unit))]` and `scaled(3px)` is `calc(3*var(--kit-unit))`. Letters never go below `--kit-letter-min`, names below `--kit-name-min`, headings below `--kit-heading-min`: `text-[length:max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))]`. In `cn`, a line height stands behind the letter size, else it is dropped.

### Parts of `kit/items/`

All come from `kit/items/index.ts`. `items` are `MenuItem`s of the `MenuIndex`; a prop with `?` may stay away.

| Part | Props | Shows |
| --- | --- | --- |
| `ItemList` | `items`, `columns?`, `isLarge?`, `fillsColumn?` | Dishes with dots, price and text. `columns` are names of sizes: a price below each. `fillsColumn` spreads them over the height |
| `GroupedItems` | `items` | The same, in groups per set of sizes, each with its heading |
| `CategoryGroups` | `menu`, `categoryIds`, `excluded`, `hiddenName?`, `isLarge?`, `afterFirst?` | Categories below each other, each with its name, sizes and dishes. `hiddenName`: the category whose name already is the title. `afterFirst`: comes below the first one |
| `SizeHeader` | `columns`, `children?`, `hasLine?` | Names of the sizes on the right, with a title or legend on the left |
| `SectionTitle` | `title`, `aside?`, `intro?`, `hasLine?`, `staysOnLine?` | Title of a part. `staysOnLine` makes the letters smaller in place of breaking the line |
| `Subtitle` | `text` | Line below the title of a sheet; nothing without a text |
| `Facts` | `facts`, `isInline?` | "Stijl", "Bodemsaus" with their answers, from `menu.facts()` |
| `FactValues` | `values` | Only the answers, with a dot between them |
| `ChipList` | `title`, `names`, `isInline?` | Names in small frames, such as the glazes |
| `Legend` | `isFoot?` | Leaf and pepper with their words |
| `ItemName`, `SidePrice`, `PriceText` | `item`, `item`, `price` | Name with its marks; "met rijst + €1"; price with an old price and the deposit |

A design that gives a part inside the kit a rule of its own, as the tri-fold does, aims at its `data-slot`: `category-groups`, `category-group`, `category-name`, `sizes`, `sizes-start`, `size`, `item-group`, `item`, `item-text`, `side-price`, `facts`. For example `[&_[data-slot=sizes]]:items-baseline`.

`kit/items/` has the leaf and the pepper; `kit/icons.tsx` has the other icons.

### Boxes, photos and extra pages

Every screen or page of a design starts with one `Sheet`. It fills the `Surface`, and makes the letters fit. The design gives it its own room and `--kit-scale` through `className`, such as `[--kit-scale:0.47]`. All parts take the shapes of `menu/` as they are. An empty list or a missing photo shows nothing, so a design asks nothing first.

| Part | File in `kit/` | Props |
| --- | --- | --- |
| `Sheet` | `sheet.tsx` | `children`, `className` |
| `Box` | `boxes.tsx` | `children`, `className`, `isRaised`: white instead of tinted |
| `ItemBox` | `boxes.tsx` | `items`, `title`, `isRaised`. Title above the dishes, sizes as columns beside it. Today's `TintBox` "sized" |
| `SideTitleBox` | `boxes.tsx` | `items`, `title`, `note`, `isRaised`. Title left of the dishes. Today's `TintBox` "aside" |
| `DarkPanel` | `boxes.tsx` | `title`, `intro`, `photo` (any part, on the right), `children` |
| `DishPhoto` | `photos.tsx` | `item`, `className` with its size, `hasName`, `captionPlace` (`CaptionPlace.Middle`, `End` or `Inside`), `isRound`. **Round only with `isRound`**; today it is the other way around, with `rounded` for a corner |
| `PhotoFrame` | `photos.tsx` | The same with `photo`, `alternativeText` and `caption`, for a photo that is not of a dish |
| `FillingPhoto` | `photos.tsx` | `item`. Takes the room that is left in a column; hidden when that is too flat or lower than 90 pixels |
| `ShopLogo` | `photos.tsx` | `business`, `className` with its size |
| `PriceBadge` | `price-badge.tsx` | `item`, `hasName`, `className` with its place |
| `HalalSeal` | `halal-seal.tsx` | `className` with its size |
| `QrCode` | `qr-code.tsx` | `address`. As large as its parent |
| `BoardFooter` | `board-footer.tsx` | `business`, `children`, `className` |
| `OpeningHours` | `opening-hours.tsx` | `groups` (`business.openingGroups`), `isStacked` |
| `DrinksBox` | `drinks.tsx` | `items`, `title`, `className` |
| `KitIcon` | `icons.tsx` | `name` (`KitIconName`: check, delivery, phone, pickup, pin, star), `className` with its size |

`kit/overflow/` makes the extra pages:

| Name | What it is |
| --- | --- |
| `Placement` | `{ placedCategories, boxedDishes }`, two sets of ids: the categories that have a place on the design, and the dishes that stand in a box or panel of their own |
| `extraScreens({ format, menu, placement })` | The finished pages `meer-1` and on, for the four print designs. A design puts them behind its own: `screens: (source) => [...own, ...extraScreens(...)]`. The table menu does not call it |
| `extraPages({ format, menu, placement, drinks })` | The same division without the look, for Crème: per page `categoryIds` and `columns`. `drinks` holds the categories that become a compact price list. Crème names its keys `extra-1` and on |
| `ExtraSections` | `column`, `drinksClassName`: what stands in one column of such a page. Crème gives `drinksClassName="mt-0"` |
| `unplacedCategories(menu, placement)` | The categories without a place that still have dishes |

### What the live page shows

Read from the public Menu TV page on 26 December 2026:

| Subject | Fact |
| --- | --- |
| Categories | All are main categories. The menu of P02 does not say which category stands below another, so a design has no heading above categories. A category below another one would stand on its own |
| Price | "€16,00", without a space, and an extra price of whole euros as "€4". The columns of the designs are measured for that, so they keep it |
| Extra toppings | Today's code can print them under a dish, but only for a choice group with the internal name `extra-opties`. No dish has one, so nothing shows them and they are not taken over |
| Deposit, old price | Not in use now. `MenuPrice` holds them apart from the price, so they show when the owner uses them |

## Files, step by step

1. The browser asks `GET /menu-bestanden/<name>?screens=<keys>&theme=<light|dark>`, one file at a time. `<name>` is today's file name: `menu-<design>-<screen>.png` or `menu-<design>.pdf`, with `-donker` before the dot when dark.
2. The site checks design, screens and theme against the published designs. Nothing else from the address is used.
3. It asks the render service for the page `/internal/menu-designs/<design>?screens=...&theme=...`, as PNG with size and scale, or as PDF with the paper size.
4. That page shows only the screens, each on its own sheet. It sets `data-ready` when fonts and photos are there and the letters fit, and `data-failed` with the name of a photo that did not load.
5. The file goes back with its name. The browser counts, keeps it, and saves one file or a bundle.

When a file is not made, the browser reads the answer like this (`features/menu-designs/files/ask-file.ts`): status 429 is the limit per visitor; another fault with the body `{ "photo": "<name>" }` (`MenuFileFault`) names the photo that did not load; every other fault is "het bestand kon niet worden gemaakt." A PDF of one page, asked from the viewer, comes from `menu-<design>.pdf?screens=<key>`, and the browser saves it as `menu-<design>-<key>.pdf`, as today.

A PDF now holds real letters instead of a picture, so it is sharper and smaller; it looks the same.

The same file for the same menu is made once: the site keeps it in a temporary folder under a fingerprint of design, menu, theme, kind and release, 200 files at most, oldest out first. Two people who ask the same at once wait for the same file.

## What stays the same on the board

| Subject | Value of today |
| --- | --- |
| Cards per row | From 820 pixels: 2 for up to 4 TV designs, else 3; from 560: 2 or 3; below: 1. Rows are filled evenly |
| Previews | Real screens, made small; drawn when they come within 900 pixels, and only the current screen and its neighbours |
| In the address | `view`, `theme`, `print`, `selection` |
| In the browser's own memory | `mino-tv-theme-choice`, `mino-tv-print`, `mino-tv-last-download` |
| Putting on the receipt | The screen flies to the receipt in 480 ms |
| Taking off, emptying | Message with "Ongedaan maken" |
| Print files | PDF from the start; at least one kind stays on |
| Another choice | Light or dark, another kind of file, or a change of the receipt clears the result of the last download. While a download is busy, light and dark cannot be changed |
| Stopped or failed | Files that were ready are saved in both cases. "Gestopt, er is niets gedownload." shows only when there were none |
| Viewer | A click or tap makes a page larger at that spot, 2 times on a computer and 3 on a phone, and a second one makes it fit again. A click on the page beside it goes there. Ctrl or Command with the wheel and two fingers zoom at the pointer; a mouse drags an enlarged page. Keys: arrows for another page, plus, minus and 0. The number, such as "150%", is a button that makes it fit. `react-zoom-pan-pinch` gets these values |
| Receipt beside the designs | From 1001 pixels; its button then says "Download alles (24)", on a phone "Alles (24)" |
| Receipt on a phone | Bar at the bottom that folds open, away when the footer is in view |
| No order bar | The page has none |
| Words on the card | "Alleen grill en kapsalon." or "Het hele menu staat erop." |

## Look

`assets/styles/menu-tv` becomes Tailwind classes on the parts, with the theme of P05. Sizes inside a screen are multiplied by `--kit-scale` and `--kit-fit`, as today, because a screen has a fixed number of pixels and the phone values of the theme must not count in it. `designs.css` holds only the tokens of light and dark, the smallest letter per format and the paper sizes (`@page`).

| Token | Light | On dark ground |
| --- | --- | --- |
| Ground | 50 | 950 |
| Letters | 950 | white |
| Headings, prices | 700 | 300 |
| Quiet text | 800 | 200 |
| Lines | 200 | white at 20% |
| Raised | white | 900 |

The halal mark uses the letters of Vazirmatn from the theme. The QR code opens the Thuisbezorgd address from the settings.

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `menu-tv/abstracts/`, `menu-tv/board/_surface.scss` | P24-T006 |
| `menu-tv/kit/` | P24-T008 for text, T009 for boxes, photos and extra pages |
| `menu-tv/board/_board.scss` | P24-T010 (Classic) |
| `menu-tv/layouts/` | P24-T011 to T015, one file per design |
| `menu-board/_opening.scss`, `_layout.scss` | P24-T023 |
| `menu-board/_groups.scss`, `_card.scss` | P24-T017 |
| `menu-board/_receipt.scss`, `_controls.scss` | P24-T018 |
| `menu-board/_viewer.scss` | P24-T019 |

## Reachable for everyone

A preview is a picture for a screen reader: the button says "Bekijk" with name, place and title, and the small screen itself cannot be reached. The content of the menu is on `/menu/` as normal text. Arrow keys go through the screens, the viewer is a Dialog with focus inside, zoom has buttons, the state of a download is read out, and marks have a sign next to their colour.

## Limits and faults

| Fault or limit | What happens |
| --- | --- |
| Limit per visitor | 120 files in 10 minutes, then a clear sentence. Without the counter: refuse, because making files costs the server memory. It is the limit "Menu files" of `packages/shared/src/limits.ts`, counted by the site on Redis |
| Render service busy (2 at a time, P01) | The request waits, 20 seconds at most; then this screen counts as failed and can be tried again |
| Render service gone | Every screen fails with "het bestand kon niet worden gemaakt."; looking at the designs still works |
| A photo does not load | The file is not given; the receipt names the photo |
| Design with a kind we do not know | Left out, error to Sentry |
| A setting with a wrong value | The schema puts the start value in its place, error to Sentry |
| Chosen category or dish is gone | Skipped |
| Menu cannot be read | The fault state with "Opnieuw proberen" |

## Asked from others

| From | What |
| --- | --- |
| P01 | Render service, `POST /pdf` and `POST /image`: a path of the site itself, paper size or pixels and scale, waiting for `data-ready`, an error with the text of `data-failed`, an answer of at most 40 MB, 20 seconds (between-parts.md, "Internal addresses") |
| P05 | Theme with Vazirmatn, opening, messages, Toggle Group and Dialog in our look, the drawing `menu-screen` |
| P06 | Collection `menu-designs` with order, `shopItems`, a field for choice groups, the designs through `server/content.ts` |
| P11 | `MenuCard` with its settings type (P11-T029) and its reading of the menu into categories (P11-T026) |
| Contracts | `/menu-bestanden/<file>` without a slash at the end, `/internal/menu-designs/:design`, and the parameters `view`, `theme`, `print`, `selection`: machine-addresses.md and between-parts.md |

## Differences for the owner's list

1. PDF files hold letters instead of a picture.
2. Files are made on the server, so they also come out right on an old phone.

## The settings of the six designs

The names stay as they are, so the move (P30) copies them one to one. "Categories" and "products" hold Medusa ids in order. An empty text takes the start value.

### Classic (`classic`, "TV · Klassiek")

| Field | Label | Kind | Starts with |
| --- | --- | --- | --- |
| `classic_background_image` | Achtergrondafbeelding | image |  |
| `classic_show_images` | Categoriefoto's tonen | toggle | on |
| `classic_show_allergens` | Allergenen tonen | toggle | off |
| `classic_uppercase_names` | Productnamen in hoofdletters | toggle | on |

### Crème (`creme`, "TV · Crème")

| Field | Label | Kind | Starts with |
| --- | --- | --- | --- |
| `creme_special_title` | Scherm 1 · Titel (leeg = categorienamen) | text |  |
| `creme_special_eyebrow` | Scherm 1 · Bovenregel | text | Uit de oven · 100% halal |
| `creme_special_categories` | Scherm 1 · Hoofdlijst categorieën | categories |  |
| `creme_special_panel_categories` | Scherm 1 · Donker paneel categorieën | categories |  |
| `creme_special_panel_intro` | Scherm 1 · Donker paneel intro | text | Gevouwen en knapperig gebakken, afgetopt met zwart en wit sesamzaad. |
| `creme_classic_title` | Scherm 2 · Titel (leeg = categorienamen) | text |  |
| `creme_classic_eyebrow` | Scherm 2 · Bovenregel | text | Uit de oven · 100% halal |
| `creme_classic_categories` | Scherm 2 · Categorieën (twee kolommen) | categories |  |
| `creme_trio_one_title` | Scherm 3 · Titel (leeg = categorienamen) | text |  |
| `creme_trio_one_eyebrow` | Scherm 3 · Bovenregel | text | 100% halal |
| `creme_trio_one_left_categories` | Scherm 3 · Linkerkolom categorieën | categories |  |
| `creme_trio_one_middle_categories` | Scherm 3 · Middenkolom categorieën | categories |  |
| `creme_trio_one_right_categories` | Scherm 3 · Rechterkolom categorieën | categories |  |
| `creme_trio_two_title` | Scherm 4 · Titel (leeg = categorienamen) | text |  |
| `creme_trio_two_eyebrow` | Scherm 4 · Bovenregel | text | 100% halal |
| `creme_trio_two_left_categories` | Scherm 4 · Linkerkolom categorieën | categories |  |
| `creme_trio_two_middle_categories` | Scherm 4 · Middenkolom categorieën | categories |  |
| `creme_trio_two_right_categories` | Scherm 4 · Rechterkolom categorieën | categories |  |
| `creme_trio_three_title` | Scherm 5 · Titel (leeg = categorienamen) | text |  |
| `creme_trio_three_eyebrow` | Scherm 5 · Bovenregel | text | 100% halal |
| `creme_trio_three_left_categories` | Scherm 5 · Linkerkolom categorieën | categories |  |
| `creme_trio_three_middle_categories` | Scherm 5 · Middenkolom categorieën | categories |  |
| `creme_trio_three_right_categories` | Scherm 5 · Rechterkolom categorieën | categories |  |
| `creme_grill_title` | Grillscherm · Titel (leeg = categorienamen) | text |  |
| `creme_grill_eyebrow` | Grillscherm · Bovenregel | text | Van de grill · 100% halal |
| `creme_grill_left_categories` | Grillscherm · Linkerkolom categorieën | categories |  |
| `creme_grill_left_intro` | Grillscherm · Linkerkolom intro | text | Met rijst of patat, salade en saus |
| `creme_grill_panel_title` | Grillscherm · Donker paneel titel | text | Spareribs |
| `creme_grill_panel_products` | Grillscherm · Donker paneel producten | products |  |
| `creme_grill_photos` | Grillscherm · Foto's (twee producten) | products |  |
| `creme_grill_right_categories` | Grillscherm · Rechterkolom categorieën | categories |  |
| `creme_grill_right_intro` | Grillscherm · Rechterkolom intro | text | Met patat, salade en saus naar keuze |
| `creme_grill_box_title` | Grillscherm · Kader titel | text | Dönerbox |
| `creme_grill_box_note` | Grillscherm · Kader notitie | text | Met patat en salade |
| `creme_grill_box_products` | Grillscherm · Kader producten | products |  |
| `creme_snacks_title` | Snackscherm · Titel (leeg = categorienamen) | text |  |
| `creme_snacks_eyebrow` | Snackscherm · Bovenregel | text | 100% halal |
| `creme_snacks_left_categories` | Snackscherm · Linkerkolom categorieën | categories |  |
| `creme_snacks_left_intro` | Snackscherm · Linkerkolom intro | text | Met salade en saus naar keuze |
| `creme_snacks_box_title` | Snackscherm · Kader titel | text | Patat |
| `creme_snacks_box_products` | Snackscherm · Kader producten | products |  |
| `creme_snacks_middle_categories` | Snackscherm · Middenkolom categorieën | categories |  |
| `creme_snacks_middle_intro` | Snackscherm · Middenkolom intro | text | Dunne Turkse pizza (lahmacun) |
| `creme_snacks_photos` | Snackscherm · Foto's (twee producten) | products |  |
| `creme_snacks_right_categories` | Snackscherm · Rechterkolom categorieën | categories |  |
| `creme_snacks_right_intro` | Snackscherm · Rechterkolom intro | text | Mino burger: huisgemaakte runderburger van 120 gram |
| `creme_extra_eyebrow` | Extra schermen · Bovenregel | text | 100% halal |
| `creme_drinks_categories` | Dranken als compacte prijslijst (vrije kolom op het laatste scherm 3 tot 5, anders een extra scherm) | categories |  |

### Tri-fold (`trifold`, "Drukwerk · Tri-fold A4")

| Field | Label | Kind | Starts with |
| --- | --- | --- | --- |
| `trifold_flap_eyebrow` | Buitenkant links · Bovenregel | text | Snel en lekker |
| `trifold_flap_title` | Buitenkant links · Titel (leeg = eerste categorie) | text |  |
| `trifold_flap_categories` | Buitenkant links · Categorieën | categories |  |
| `trifold_order_title` | Buitenkant · Bestellen titel | text | Zo bestel je. |
| `trifold_address_note` | Buitenkant · Adres toelichting | text | ruim gratis parkeren |
| `trifold_qr_label` | Buitenkant · QR-kaart label | text | QR · Thuisbezorgd |
| `trifold_qr_title` | Buitenkant · QR-kaart titel | text | Laat bezorgen via Thuisbezorgd |
| `trifold_qr_rating` | Buitenkant · QR-kaart beoordeling (leeg = verbergen) | text |  |
| `trifold_qr_note` | Buitenkant · QR-kaart notitie | text |  |
| `trifold_cover_title` | Voorkant · Titel | text | Elke dag |
| `trifold_cover_accent` | Voorkant · Titel accent | text | vers. |
| `trifold_cover_intro` | Voorkant · Intro | text | Afhalen, bezorgen en catering in Alkmaar. |
| `trifold_cover_tagline` | Voorkant · Slogan | text | Pizza · Döner · Kapsalon · Schotels · 100% halal |
| `trifold_left_eyebrow` | Binnenkant links · Bovenregel | text | Uit de oven |
| `trifold_left_title` | Binnenkant links · Titel (leeg = eerste categorie) | text |  |
| `trifold_left_categories` | Binnenkant links · Categorieën | categories |  |
| `trifold_left_note` | Binnenkant links · Notitie onder stijl | text | Het complete menu staat op minomarkt.nl |
| `trifold_middle_eyebrow` | Binnenkant midden · Bovenregel | text | 100% halal |
| `trifold_middle_title` | Binnenkant midden · Titel (leeg = eerste categorie) | text |  |
| `trifold_middle_categories` | Binnenkant midden · Categorieën | categories |  |
| `trifold_middle_panel_title` | Binnenkant midden · Donker paneel titel | text | Spareribs |
| `trifold_middle_panel_products` | Binnenkant midden · Donker paneel producten | products |  |
| `trifold_right_eyebrow` | Binnenkant rechts · Bovenregel | text | Dagelijks vers |
| `trifold_right_title` | Binnenkant rechts · Titel (leeg = eerste categorie) | text |  |
| `trifold_right_categories` | Binnenkant rechts · Categorieën | categories |  |
| `trifold_right_box_title` | Binnenkant rechts · Kader titel | text | Dönerbox |
| `trifold_right_box_products` | Binnenkant rechts · Kader producten | products |  |

### Table menu (`table`, "Drukwerk · Tafelmenu A5")

| Field | Label | Kind | Starts with |
| --- | --- | --- | --- |
| `table_grill_title` | Grillkaart · Titel | text | Van de |
| `table_grill_accent` | Grillkaart · Titel accent | text | grill. |
| `table_grill_photo` | Grillkaart · Foto (product) | products |  |
| `table_grill_categories` | Grillkaart · Categorieën | categories |  |
| `table_grill_aside` | Grillkaart · Tekst naast sectietitel | text | 100% halal vlees |
| `table_grill_box_products` | Grillkaart · Kader producten | products |  |
| `table_kapsalon_eyebrow` | Kapsalonkaart · Bovenregel | text | Klein of groot |
| `table_kapsalon_title` | Kapsalonkaart · Titel (leeg = eerste categorie) | text |  |
| `table_kapsalon_photo` | Kapsalonkaart · Foto (product) | products |  |
| `table_kapsalon_categories` | Kapsalonkaart · Hoofdlijst categorieën | categories |  |
| `table_kapsalon_box_title` | Kapsalonkaart · Kader titel | text | Dönerbox |
| `table_kapsalon_box_products` | Kapsalonkaart · Kader producten | products |  |
| `table_second_categories` | Kapsalonkaart · Tweede lijst categorieën | categories |  |
| `table_drinks_categories` | Kapsalonkaart · Dranken categorieën | categories |  |

### Grill menu (`grillmenu`, "Drukwerk · Grill-menu A4")

| Field | Label | Kind | Starts with |
| --- | --- | --- | --- |
| `grillmenu_front_eyebrow` | Voorkant · Bovenregel | text | Menukaart · Afhalen en bezorgen |
| `grillmenu_front_title` | Voorkant · Titel (leeg = categorienamen) | text |  |
| `grillmenu_front_intro` | Voorkant · Intro | text | Elke dag vers bereid met 100% halal vlees en kip. |
| `grillmenu_front_categories` | Voorkant · Categorieën (eerste in donker kader) | categories |  |
| `grillmenu_front_photo` | Voorkant · Foto naast laatste categorie (product) | products |  |
| `grillmenu_back_left_categories` | Achterkant · Linkerkolom categorieën | categories |  |
| `grillmenu_back_middle_categories` | Achterkant · Middenkolom categorieën | categories |  |
| `grillmenu_back_right_categories` | Achterkant · Rechterkolom categorieën | categories |  |
| `grillmenu_back_photo` | Achterkant · Uitgelichte foto (product) | products |  |
| `grillmenu_tagline` | Achterkant · Slotregel | text | 100% halal vlees · dagelijks vers bereid |

### Menu card (`menucard`, "Drukwerk · Menukaart A4")

| Field | Label | Kind | Starts with |
| --- | --- | --- | --- |
| `menucard_cover_title` | Voorkant · Titel | text | Vers van de grill. |
| `menucard_cover_intro` | Voorkant · Intro | text | Pizza, döner, kapsalon en schotels. Elke dag vers bereid met 100% halal vlees en kip. |
| `menucard_cover_photo` | Voorkant · Foto met prijsbadge (product) | products |  |
| `menucard_cover_services` | Voorkant · Bovenregel onderbalk | text | Afhalen · Bezorgen · Catering |
| `menucard_pizza_title` | Pizzapagina · Titel | text | Pizza’s |
| `menucard_pizza_categories` | Pizzapagina · Categorieën (lopen door over twee kolommen) | categories |  |
| `menucard_grill_title` | Grillpagina · Titel | text | Grill en kapsalon |
| `menucard_grill_left_categories` | Grillpagina · Linkerkolom categorieën | categories |  |
| `menucard_grill_right_categories` | Grillpagina · Rechterkolom categorieën (onder de foto) | categories |  |
| `menucard_grill_photo` | Grillpagina · Foto met prijsbadge (product) | products |  |
| `menucard_halal_title` | Grillpagina · Halal kop | text | 100% halal vlees |
| `menucard_halal_note` | Grillpagina · Halal regel | text | Dagelijks vers bereid |
| `menucard_back_categories` | Achterkant · Categorieën | categories |  |
| `menucard_back_split_categories` | Achterkant · Categorieën in twee kolommen (zoals dranken) | categories |  |
| `menucard_back_photo` | Achterkant · Foto in het donkere paneel (product) | products |  |
| `menucard_promise_title` | Achterkant · Halal belofte kop | text | 100% halal gecertificeerd vlees |
| `menucard_promise_note` | Achterkant · Halal belofte regel | text | Dagelijks vers bereid, sinds 2019 |
| `menucard_order_title` | Achterkant · Bestellen titel | text | Zo bestel je |
| `menucard_pickup_note` | Achterkant · Afhalen toelichting | text | Bestel online en kies je afhaalmoment |
| `menucard_delivery_note` | Achterkant · Bezorgen toelichting | text | Zoek op Mino Grill & Toast |
| `menucard_address_note` | Achterkant · Adres toelichting | text | ruim gratis parkeren |
| `menucard_catering_title` | Achterkant · Catering titel | text | Catering |
| `menucard_catering_text` | Achterkant · Catering tekst | text | Voor kleine en grote groepen, dagelijks 12:00 tot 21:00. Vanaf 5 personen vooraf bestellen aanbevolen. |
| `menucard_extra_note` | Achterkant · Slotregel met vinkje (leeg = standaardtekst) | text | DHL- en Mondial Relay-punt |
| `menucard_described_categories` | Categorieën met hun beschrijving onder de titel | categories |  |

## The words of the board and the designs

All in `words.ts`, typed, with the same names as today. `%s` and `%1$s` are filled in.

| Word | Dutch |
| --- | --- |
| `board_theme` | Achtergrond |
| `board_theme_light` | Licht |
| `board_theme_dark` | Donker |
| `board_jump` | Ga naar |
| `group_tv` | Voor de tv |
| `group_print` | Om te printen |
| `group_fold` | Om te vouwen |
| `size_tv` | 1920 × 1080 |
| `size_a4_landscape` | A4 liggend |
| `size_a4_portrait` | A4 staand |
| `size_a5_portrait` | A5 staand |
| `size_a4_folded` | A4 gevouwen |
| `screen_one` | scherm |
| `screen_many` | schermen |
| `page_one` | pagina |
| `page_many` | pagina's |
| `screen_view` | Bekijk %s |
| `screen_download` | Download |
| `screen_capture_failed` | Het scherm kon niet als bestand worden gemaakt. |
| `screen_close` | Sluiten |
| `card_previous` | Vorige van %s |
| `card_next` | Volgende van %s |
| `card_position` | %1$s van %2$s |
| `card_add` | Zet op de bon |
| `card_add_all` | Alle %s op de bon |
| `card_add_both` | Beide op de bon |
| `card_remove` | Haal van de bon |
| `card_add_screen` | Alleen dit scherm |
| `card_add_page` | Alleen deze pagina |
| `card_remove_screen` | Dit scherm eraf |
| `card_remove_page` | Deze pagina eraf |
| `card_on_receipt` | Op de bon |
| `card_only` | Alleen %s. |
| `card_whole` | Het hele menu staat erop. |
| `receipt_title` | Jouw bon |
| `receipt_empty` | leeg |
| `receipt_count` | %s gekozen |
| `receipt_hint` | Nog leeg. Kies "%s" bij een ontwerp, of download alles in één keer. |
| `receipt_whole` | alle %s |
| `receipt_part` | %1$s van %2$s |
| `receipt_remove` | %s van de bon halen |
| `receipt_removed` | %s van de bon gehaald |
| `receipt_clear` | Bon leegmaken |
| `receipt_cleared` | Bon leeggemaakt |
| `receipt_again` | Zelfde als vorige keer |
| `receipt_formats` | Printen als |
| `download_all` | Download alles (%s) |
| `download_all_short` | Alles (%s) |
| `download_some` | Download %s |
| `download_busy` | Even geduld, %1$s van %2$s klaar |
| `download_stop` | Stoppen |
| `download_stopped` | Gestopt, er is niets gedownload. |
| `download_retry` | Opnieuw proberen |
| `download_failed` | Niet alles is gelukt |
| `download_done` | %s is gedownload. |
| `download_done_many` | %1$s bestanden gedownload, samen in %2$s. |
| `failed_photo` | een foto laadt niet. |
| `failed_photo_of` | de foto van %s laadt niet. |
| `failed_offline` | er is geen internet. |
| `failed_other` | het bestand kon niet worden gemaakt. |
| `viewer_previous` | Vorige |
| `viewer_next` | Volgende |
| `viewer_smaller` | Kleiner |
| `viewer_larger` | Groter |
| `viewer_fit` | Passend maken |
| `side_outside` | Buitenkant |
| `side_inside` | Binnenkant |
| `side_front` | Voorkant |
| `side_back` | Achterkant |
| `table_grill_card` | Grillkaart |
| `table_kapsalon_card` | Kapsalonkaart |
| `vegetarian` | Vegetarisch |
| `spicy` | Pittig |
| `opening_hours` | Openingstijden |
| `every_day` | dagelijks |
| `closed` | gesloten |
| `day_through` | t/m |
| `day_and` | en |
| `monday` | ma |
| `tuesday` | di |
| `wednesday` | wo |
| `thursday` | do |
| `friday` | vr |
| `saturday` | za |
| `sunday` | zo |
| `pickup` | Afhalen |
| `delivery` | Bezorgen |
| `pickup_or_visit` | Afhalen of langskomen |
| `call` | Bellen |
| `in_store` | In de winkel |
| `pickup_via` | Afhalen via |
| `delivery_via` | Bezorgen via |
| `call_number` | Bel |
| `address` | Adres |
| `continued` | vervolg |
| `and_more` | meer |
| `overflow_subtitle` | Ook op de kaart |
| `order_online` | Online bestellen en afhalen |
| `order_and_pickup` | Bestellen en afhalen |
| `order_via_delivery` | Of bestel via |
| `also_order_via` | Bestel ook via |
| `choose_glaze` | Kies je glazuur |
| `price_from` | vanaf |
| `price_with` | met %1$s + %2$s |
| `price_extra` | %1$s + %2$s |
| `logo_alt` | Mino |
| `halal` | HALAL |
| `halal_rim` | 100% HALAL |
| `halal_promise` | 100% halal |
| `allergens` | Allergenen |
| `allergens_unchecked` | nog niet gecontroleerd (new: with "Allergenen tonen", a dish that is not checked never looks as if it has none) |
