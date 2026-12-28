# P24 Menu Designs

## What this part does

For the shop: six designs of the menu, two for the TV and four for print, always with today's dishes and prices. The page Menu TV shows them all, light or dark, lets one choose screens and pages on a receipt, and gives them as image, PDF or one bundle. The owner sets in the content admin which categories, dishes, texts and photos stand where.

For customers: the block Menu book, in which the owner sets which categories, sizes and dishes the menu card shows. The card itself is made by P11.

## Scenarios

### 1. Looking at the designs

1. **Given** six published designs, **When** the page Menu TV opens, **Then** they stand in the groups "Voor de tv", "Om te printen" and "Om te vouwen", in the owner's order, each with its size, number of screens or pages and what is on it.
2. **Given** a price was changed and published, **When** the page is opened a minute after that, **Then** each design shows the new price.
3. **Given** a design with more than one screen, **When** the arrows, a swipe or the arrow keys are used, **Then** the next screen shows with its place, "2 van 5".
4. **Given** a screen is clicked, **When** it opens in a new tab, **Then** it is a plain picture of its own size that the browser itself zooms, also for a visitor who is not signed in, such as the television in the restaurant.
5. **Given** an address with `?ontwerp=` and the name of a design, **When** it opens, **Then** that design stands in the middle.

### 2. Light and dark

1. **Given** the choice "Donker", **When** it is made, **Then** all designs, an opened screen and the next files are dark.
2. **Given** a choice was made earlier in this browser, **When** the page opens again, **Then** it is the same. An address with `?thema=donker` wins.

### 3. Files

Only signed-in staff make files. A visitor sees "Inloggen om te downloaden" and comes back to the same receipt after signing in.

1. **Given** nothing is chosen, **When** "Download alles" is clicked, **Then** every screen and page comes in one bundle.
2. **Given** some screens are on the receipt, **When** "Download 3 schermen" is clicked, **Then** only those come: a TV screen as PNG, print as PDF, PNG or both.
3. **Given** two pages of one print design with PDF chosen, **When** they are downloaded, **Then** they are one PDF with two pages of the right paper size.
4. **Given** one file, **When** it is ready, **Then** it is saved under its own name; more files come as `menu-mino-<date>.zip`.
5. **Given** a download is busy, **When** "Stoppen" is clicked, **Then** nothing new is made and what was ready is saved.
6. **Given** a photo does not load, **When** the file is made, **Then** the receipt says which screen and which photo failed, the other files are saved, and "Opnieuw proberen" makes only the failed ones.
7. **Given** a download was done, **When** the receipt is empty the next time, **Then** "Zelfde als vorige keer" puts the same screens on it.

### 4. The owner's settings

1. **Given** a design in the content admin, **When** the owner chooses its kind, **Then** only the settings of that kind show, with Dutch labels, and with the start texts in the language of the form.
2. **Given** a category that has no place in a design, **When** the design is shown, **Then** a design for the TV gets an extra screen by itself, and a design on paper puts it in its emptiest column. The table menu is the exception: it is a choice of dishes and says so.
   Paper has a fixed number of sides, in every language: tri-fold 2, table menu 2, grill menu 2, menu card 4.
3. **Given** a title is empty, **When** the design is shown, **Then** the names of its categories are the title.
4. **Given** a dish that was chosen for a box is removed, **When** the design is shown, **Then** the box shows the others.

### 5. The block Menu book

1. **Given** "Automatisch", **When** the menu page is shown, **Then** all categories stand in the shop's order.
2. **Given** "Zelf kiezen" with some categories, **When** the page is shown, **Then** those come first in the chosen order, with chosen dishes, size column and extra choices; main categories with dishes that are not in the list follow by themselves.
3. **Given** "Hier niet tonen" at a category, **When** the menu page is shown, **Then** it is not on it in either way.
4. **Given** "Menusecties in submenu" on a menu item, **When** the header panel opens, **Then** it has the same categories as the page, with the right place on it.

## Languages

The page, the designs and their files are in the language of the address (27 December 2026). `/fa/menu-tv/` shows everything in Persian, from right to left.

| What                                          | Where it comes from                                                                                                                                                                                                                                               |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Texts of the page                             | `messages/<locale>/menu-board.ts`                                                                                                                                                                                                                                 |
| Fixed texts of the designs                    | `messages/<locale>/menu-sheets.ts`                                                                                                                                                                                                                                |
| Dishes, categories, choices, titles of groups | The menu in that language. Sizes, style, sauce, glaze and side are recognised by `isSize` and `dutchTitle`, never by the title that is shown                                                                                                                      |
| Texts that the owner types for a design       | Payload, per language. An empty field shows the start text of `messages/<locale>/menu-starts.ts` in that language, never the Dutch text of the owner, so `menu-designs` is read without a fallback. A field without a start text, such as the rating, stays empty |
| Days                                          | The short names of `format.ts`. Persian has the whole names, because its short ones are one letter                                                                                                                                                                |
| Names of the groups of opening hours          | Dutch: as staff typed them. Another language: "Pickup" and "Shop and parcel point", because Medusa does not translate them                                                                                                                                        |
| Name of a design                              | Payload, per language, or the usual name of its kind. Its address, such as `creme`, comes from the Dutch name in every language                                                                                                                                   |
| Title of the page                             | Payload, or `menuBoard.title` in a language without one                                                                                                                                                                                                           |
| Seal, logo                                    | The same in every language                                                                                                                                                                                                                                        |

- **From right to left** `Surface` has `lang` and `dir`. Columns, photos, badges, dotted lines and the order of the panels of the tri-fold mirror. The seal does not.
- **A file** has the language in its address and its name: `/menu-scherm/fa/creme`, `menu-creme-pizzas-fa.png`. A Dutch screen is `/menu-scherm/nl/creme`; the name of a Dutch file has no language. "Donker" and the side or screen stand in the name in that language, in the plain letters of an address: `menu-tri-fold-a4-aussenseite-dunkel-de.png`. Files are made anew each time and kept nowhere.
- **Longer words**: a title of a cover or a card shrinks until its longest word fits, and the names of sizes shrink to their column. Everything else goes to a next line, shrinks with its column or gets an extra screen on the TV, never an extra side on paper.

## Edge cases

| Case                                       | What happens                                                                                                                                                                                             |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text that is too long for its place        | Letters of that screen get smaller, to 40% at the least; columns that belong together get the same size. On paper letters stop at 7 points first, and go below that only when the side is still too full |
| More dishes than fit in the Classic design | A next screen; a category goes on with "vervolg" above it, and never leaves one dish alone                                                                                                               |
| No photo for a dish that has a photo place | The place closes and the rest gets the room                                                                                                                                                              |
| A dish that is a preorder                  | Not on the menu designs, as today                                                                                                                                                                        |
| A dish that is off for today               | Stays on the designs, because paper cannot change; on the menu card it says "Tijdelijk niet beschikbaar"                                                                                                 |
| Different prices per size                  | Columns with the sizes as heading                                                                                                                                                                        |
| A required choice that costs money         | The price of the dish and of each size counts the cheapest required answers in, so nobody reads an amount that cannot be paid. A surcharge beside it is what an answer costs above that                  |
| No published design                        | One sentence in place of the groups, no receipt                                                                                                                                                          |
| Menu cannot be read                        | "Het menu kon niet worden geladen." with "Opnieuw proberen"                                                                                                                                              |
| Someone presses download many times        | One download at a time in a browser                                                                                                                                                                      |
| The internet goes away during a download   | The receipt says "er is geen internet" at the failed ones                                                                                                                                                |
| Settings changed while a file is made      | That file has the old or the new menu, never a mix within one file                                                                                                                                       |
| Reduced motion                             | No flight to the receipt, no gliding film                                                                                                                                                                |

## What stays the same on the board

| Subject                     | Value of today                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cards per row               | From 820 pixels: 2 for up to 4 TV designs, else 3; from 560: 2 or 3; below: 1. Rows are filled evenly                                                                                                                                                                                                                                                                                                                             |
| Previews                    | Real screens, made small; drawn when they come within 900 pixels, and only the current screen and its neighbours                                                                                                                                                                                                                                                                                                                  |
| In the address              | `ontwerp`, `thema`, `bestand`, `keuze`                                                                                                                                                                                                                                                                                                                                                                                            |
| In the browser's own memory | `mino-board-theme`, `mino-board-print`, `mino-board-last-download`                                                                                                                                                                                                                                                                                                                                                                |
| Putting on the receipt      | The screen flies to the receipt in 480 ms                                                                                                                                                                                                                                                                                                                                                                                         |
| Taking off, emptying        | Message with "Ongedaan maken"                                                                                                                                                                                                                                                                                                                                                                                                     |
| Print files                 | PDF from the start; at least one kind stays on                                                                                                                                                                                                                                                                                                                                                                                    |
| Another choice              | Light or dark, another kind of file, or a change of the receipt clears the result of the last download. While a download is busy, light and dark cannot be changed                                                                                                                                                                                                                                                                |
| Stopped or failed           | Files that were ready are saved in both cases. "Gestopt, er is niets gedownload." shows only when there were none                                                                                                                                                                                                                                                                                                                 |
| Viewer                      | A click or tap makes a page larger at that spot, 2 times on a computer and 3 on a phone, and a second one makes it fit again. A click on the page beside it goes there. Ctrl or Command with the wheel and two fingers zoom at the pointer; a mouse drags an enlarged page. Keys: arrows for another page, plus, minus and 0. The number, such as "150%", is a button that makes it fit. `react-zoom-pan-pinch` gets these values |
| Receipt beside the designs  | From 1001 pixels; its button then says "Download alles (24)", on a phone "Alles (24)"                                                                                                                                                                                                                                                                                                                                             |
| Receipt on a phone          | Bar at the bottom that folds open, away when the footer is in view                                                                                                                                                                                                                                                                                                                                                                |
| No order bar                | The page has none                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Words on the card           | "Alleen grill en kapsalon." or "Het hele menu staat erop."                                                                                                                                                                                                                                                                                                                                                                        |

## Own code, and why

| Own code                                                      | What was looked at first                                                                     | Why it does not fit                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The six designs and their kit                                 | Menu board projects have at most 9 stars                                                     | The shop's own designs                                                                                                                                                                                                                                                              |
| `screens.css`, the styles of the six designs only             | One Tailwind file for everything, so every visitor loads the classes of the screens          | Loaded by `menu-scherm/[locale]/layout.tsx` and with the board. Its classes only count in the element around a `Surface`, so they never change the page around a preview. `globals.css` makes the one class that hides the measuring screen of Classic, because that stands outside |
| Letters that shrink until a column fits                       | CSS has no such rule; container units know the width of a box and not the length of its text | 8 steps of halving, down to 40%, as today                                                                                                                                                                                                                                           |
| Dividing dishes over columns and screens                      | CSS columns                                                                                  | They cannot repeat a heading with "vervolg", keep two dishes together or tell how many screens there are                                                                                                                                                                            |
| Download job (one after another, stop, only the failed again) | The browser's own download                                                                   | It cannot bundle, stop or retry                                                                                                                                                                                                                                                     |

Not taken over, because a library or the render service does it: `ScreenCapture`, `PageCopy`, `CaptureImages`, `UsedStyles`, `TiledPng`, `PngStream`, `PngChunk`, `PngImageData`, `Crc32`, `PdfFile`, `PrintDocument`, `DisposableImage`, `releaseBytes`, `whenLoaded`, `ImageMime` (render service), `ZipFile` (fflate) and `ZoomFilm` (`react-zoom-pan-pinch`).
