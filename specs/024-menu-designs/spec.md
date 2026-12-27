# Spec P24: Menu Designs

**Roadmap**: [../001-nextjs-shop/roadmap.md](../001-nextjs-shop/roadmap.md) | **Overall spec**: [../001-nextjs-shop/spec.md](../001-nextjs-shop/spec.md) | **Plan**: [plan.md](plan.md) | **Tasks**: [tasks.md](tasks.md)

## What this part does

For the shop: six designs of the menu, two for the TV and four for print, always with today's dishes and prices. The page Menu TV shows them all, light or dark, lets one choose screens and pages on a receipt, and gives them as image, PDF or one bundle. The owner sets in the content admin which categories, dishes, texts and photos stand where.

For customers: the block Menu book, in which the owner sets which categories, sizes and dishes the menu card shows. The card itself is made by P11.

## Lines this part must finish

From [coverage.md](../001-nextjs-shop/coverage.md):

- Menu designs: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`, `own settings and downloads as image PDF or bundle`
- Page blocks: `Menu board`, `Menu book`
- `Light and dark choice on the menu board`

It helps with FR-057 (P23): "The menu board MUST keep its six TV and print designs with their settings and downloads, always with current dishes and prices."

## Scenarios

### 1. Looking at the designs

1. **Given** six published designs, **When** the page Menu TV opens, **Then** they stand in the groups "Voor de tv", "Om te printen" and "Om te vouwen", in the owner's order, each with its size, number of screens or pages and what is on it.
2. **Given** a price was changed and published, **When** the page is opened a minute after that, **Then** each design shows the new price.
3. **Given** a design with more than one screen, **When** the arrows, a swipe or the arrow keys are used, **Then** the next screen shows with its place, "2 van 5".
4. **Given** a screen is clicked, **When** it opens in a new tab, **Then** it is a plain picture of its own size that the browser itself zooms, also for a visitor who is not signed in, such as the television in the restaurant.
5. **Given** an address with `?view=` and the name of a design, **When** it opens, **Then** that design stands in the middle.

### 2. Light and dark

1. **Given** the choice "Donker", **When** it is made, **Then** all designs, an opened screen and the next files are dark.
2. **Given** a choice was made earlier in this browser, **When** the page opens again, **Then** it is the same. An address with `?theme=dark` wins.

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

1. **Given** a design in the content admin, **When** the owner chooses its kind, **Then** only the settings of that kind show, in Dutch, with today's start texts.
2. **Given** a category that has no place in a design, **When** the design is shown, **Then** its dishes come on an extra screen or page by themselves. The table menu is the exception: it is a choice of dishes and says so.
3. **Given** a title is empty, **When** the design is shown, **Then** the names of its categories are the title.
4. **Given** a dish that was chosen for a box is removed, **When** the design is shown, **Then** the box shows the others.

### 5. The block Menu book

1. **Given** "Automatisch", **When** the menu page is shown, **Then** all categories stand in the shop's order.
2. **Given** "Zelf kiezen" with some categories, **When** the page is shown, **Then** those come first in the chosen order, with chosen dishes, size column and extra choices; main categories with dishes that are not in the list follow by themselves.
3. **Given** "Hier niet tonen" at a category, **When** the menu page is shown, **Then** it is not on it in either way.
4. **Given** "Menusecties in submenu" on a menu item, **When** the header panel opens, **Then** it has the same categories as the page, with the right place on it.

## Edge cases

| Case | What happens |
| --- | --- |
| Text that is too long for its place | Letters of that screen get smaller, to 40% at the least; columns that belong together get the same size |
| More dishes than fit in the Classic design | A next screen; a category goes on with "vervolg" above it, and never leaves one dish alone |
| No photo for a dish that has a photo place | The place closes and the rest gets the room |
| A dish that is a preorder | Not on the menu designs, as today |
| A dish that is off for today | Stays on the designs, because paper cannot change; on the menu card it says "Tijdelijk niet beschikbaar" |
| Different prices per size | Columns with the sizes as heading |
| No published design | One sentence in place of the groups, no receipt |
| Menu cannot be read | "Het menu kon niet worden geladen." with "Opnieuw proberen" |
| Someone presses download many times | One download at a time in a browser |
| The internet goes away during a download | The receipt says "er is geen internet" at the failed ones |
| Settings changed while a file is made | That file has the old or the new menu, never a mix within one file |
| Reduced motion | No flight to the receipt, no gliding film |

## Out of this part

The menu card on `/menu/` with search and guide (P11), the page around it (P23), the frame of the designs in the content admin (P06), the service that turns a page into a picture or PDF (P01), and the choice of one TV design for good, which the overall spec leaves out.
