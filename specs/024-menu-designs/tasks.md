# Tasks P24: Menu Designs

**Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md) | All paths are under `shop/`, except those that start with `specs/`, and those that start with `assets/` or `src/ThirdParty/` in "Does": they are the current shop and are only read

Tests are written with the code and not run (C6, C7). `[P]`: can run side by side with the other `[P]` tasks whose "waits for" is done. Every task waits for P05-T004 and P06-T010. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits".

## Order

| Group | Tasks |
| --- | --- |
| First, side by side | T001, T002 after P11-T029, T006 |
| After T001, side by side | T003, T004, T005 |
| After T005 and T006, side by side | T007, T008, T009 |
| Designs, side by side after T003, T004, T007 to T009 | T010, T011, T012, T013, T014, T015 |
| Board, after T005 and T006 | T016, then T017, T018, T019 side by side |
| Files, after the designs | T020, then T021, then T022 |
| Joining | T023, T024 |
| Last | T025, T026 |

## Fields and data

- [ ] **P24-T001 [P] Words and kinds of fields**
  - Files: `apps/web/src/features/menu-designs/words.ts`, `design-fields.ts`, `index.ts`
  - Does: the 110 words of the plan, typed, with filling in; the five kinds of settings (categories, products, text, toggle, image) as Payload fields with label and start value, and one schema that turns what is stored into values, with the start value for an empty text
  - Lines: `own settings and downloads as image PDF or bundle`, `Menu board`
  - Waits for: P06-T014
  - Done when: a design is described by one list, from which both its fields and its type follow; no word stands in a component
  - Tests: `words.test.ts`: filling in, singular and plural; `design-fields.test.ts`: empty text, toggle never set, dish that is gone, wrong value

- [ ] **P24-T002 [P] Block Menu book**
  - Files: `apps/web/src/blocks/menu-book/config.ts`, `MenuBook.tsx`, `menu-settings.ts`, `sections.ts`
  - Does: the ten fields of the plan, "Anchor" among them, with their conditions and today's help texts, turned into the settings of `MenuCard`; the list of sections for the header by the same rule of P11, which fills the place `menuSections`
  - Lines: `Menu book`
  - Waits for: P11-T026, P11-T029
  - Done when: story 5 holds; header and page name the same categories with the same places
  - Tests: `menu-settings.test.ts`: automatic, chosen, category that is not in the list, category that is gone, "Hier niet tonen", choice group that is gone; `sections.test.ts`: same result as the card

- [ ] **P24-T003 [P] Settings of Classic, Table menu and Grill menu**
  - Files: `apps/web/src/content/designs/classic.ts`, `table.ts`, `grillmenu.ts`
  - Does: the 4, 14 and 10 settings of the plan with the same names, labels and start values
  - Lines: `own settings and downloads as image PDF or bundle`, `two designs for the shop TV`, `a table menu`, `a grill menu`
  - Waits for: P24-T001
  - Done when: choosing the kind in the content admin shows exactly these settings, in this order

- [ ] **P24-T004 [P] Settings of Crème, Tri-fold and Menu card**
  - Files: `apps/web/src/content/designs/creme.ts`, `trifold.ts`, `menucard.ts`
  - Does: the 48, 27 and 25 settings of the plan, in groups per screen or side so a long form can be read
  - Lines: `own settings and downloads as image PDF or bundle`, `two designs for the shop TV`, `a tri-fold`, `a menu card for print`
  - Waits for: P24-T001
  - Done when: as T003

- [ ] **P24-T005 [P] Menu for the designs**
  - Files: `apps/web/src/features/menu-designs/menu/menu-data.ts`, `menu-index.ts`, `menu-item.ts`, `business.ts`, `fact.ts`, `load-designs.ts`
  - Does: turns the menu, the settings and the published designs into today's shapes: categories with direct and lower dishes, sizes, prices, extra prices, facts by the five known choice groups, titles from names ("Pizza's & meer"), hours joined per day, no preorders. Reads through the two doors of P06
  - Lines: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`
  - Waits for: P24-T001, P06-T016, P11-T002
  - Done when: the shapes hold the same content as `MenuBoardPayload` for the same dishes; a changed price is there within a minute
  - Tests: `menu-index.test.ts`: titles for 1, 2, 3 and 5 categories, for kinds of one name, and a typed title that is the name of one of them; `menu-item.test.ts`: sizes, extra price of a side, text that only repeats the name; `business.test.ts`: hours that are equal, closed day, landline and mobile number

## Shared parts of the designs

- [ ] **P24-T006 [P] Formats and tokens**
  - Files: `apps/web/src/features/menu-designs/format/screen-format.ts`, `print-page.ts`, `file-type.ts`, `apps/web/src/features/menu-designs/designs.css`, `apps/web/src/features/menu-designs/kit/surface.tsx`, `apps/web/src/features/menu-designs/designs/registry.ts` with a first folder per design
  - Does: the four formats of the plan, paper sizes, tokens of light and dark, smallest letters, the surface that gives a screen its own size apart from the theme's phone values, and the list of the six designs, each with one empty screen at the start; the task of a design takes over its own folder
  - Lines: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`, `Light and dark choice on the menu board`
  - Waits for: P05-T001
  - Done when: an empty screen of each format has the right pixels in a browser window of any width, light and dark

- [ ] **P24-T007 [P] Letters that fit**
  - Files: `apps/web/src/features/menu-designs/kit/fit/use-fit-scale.ts`, `fit-search.ts`
  - Does: first titles, then columns that share one size, then boxes with their own; again after fonts, photos or a new size; tells when it is ready
  - Lines: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`
  - Waits for: P24-T005, P24-T006
  - Done when: the same text gets the same size as today, and nothing falls out of a column
  - Tests: `fit-search.test.ts`: fits at once, fits at the smallest, eight steps

- [ ] **P24-T008 [P] Kit: dishes and lists**
  - Files: `apps/web/src/features/menu-designs/kit/items/` with item row, item name, item list, grouped items, sizes, labels, extra price of a side, legend, section title, subtitle, chips, facts
  - Does: the parts of `assets/scripts/menu-book-tv/variants/kit` for text, in Tailwind
  - Lines: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`
  - Waits for: P24-T005, P24-T006
  - Done when: each part next to its current one looks the same, light and dark
  - Tests: `items.test.tsx`: sizes as columns, dishes without sizes in between

- [ ] **P24-T009 [P] Kit: boxes, photos and extra pages**
  - Files: `apps/web/src/features/menu-designs/kit/sheet.tsx`, `boxes.tsx`, `photos.tsx`, `price-badge.tsx`, `halal-seal.tsx`, `qr-code.tsx`, `board-footer.tsx`, `opening-hours.tsx`, `drinks.tsx`, `icons.tsx`, `apps/web/src/features/menu-designs/kit/overflow/`
  - Does: sheet, light box, tinted box, dark panel, photos with name and price, halal mark, QR code, foot with ways to order, hours, compact drinks; and the extra pages: which categories have no place, dividing over columns and pages, "vervolg"
  - Lines: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`
  - Waits for: P24-T005, P24-T006
  - Done when: as T008; a menu with a new category gives an extra page by itself
  - Tests: `overflow.test.ts`: nothing left, one long category over two columns, at least 3 dishes at the start and 2 at the end, compact drinks, sizes that take more room

## The six designs

- [ ] **P24-T010 [P] Classic for the TV**
  - Files: `apps/web/src/features/menu-designs/designs/classic/`
  - Does: three columns that fill as many screens as needed: headings, sizes, dishes, photo per category, allergens, capitals, background picture; the largest letters that keep the number of screens
  - Lines: `two designs for the shop TV`
  - Waits for: P24-T003, P24-T007, P24-T008, P24-T009
  - Done when: with the invented menu and the four settings each screen looks as today, light and dark
  - Tests: `flow.test.ts`: heading never alone, two dishes together, "vervolg", exact fit, scale

- [ ] **P24-T011 [P] Crème for the TV**
  - Files: `apps/web/src/features/menu-designs/designs/creme/`
  - Does: the seven screens, special pizzas with dark panel, pizzas in two columns, three screens of three columns, grill, snacks, and extra screens with a photo and the drinks in a free column
  - Lines: `two designs for the shop TV`
  - Waits for: P24-T004, P24-T007, P24-T008, P24-T009
  - Done when: each screen looks as today; a screen without dishes is left out
  - Tests: `screens.test.ts`: which screens show, title from categories, drinks in a free column and on their own

- [ ] **P24-T012 [P] Tri-fold**
  - Files: `apps/web/src/features/menu-designs/designs/trifold/`
  - Does: outside with flap, how to order with QR card and front; inside with three columns, dark panel and box; dishes that do not fit move by the rule of today's `InsideLayout`
  - Lines: `a tri-fold`
  - Waits for: P24-T004, P24-T007, P24-T008, P24-T009
  - Done when: both sides look as today, and folding lines fall between the panels
  - Tests: `inside-layout.test.ts`: all fits, one column too long, empty column

- [ ] **P24-T013 [P] Table menu**
  - Files: `apps/web/src/features/menu-designs/designs/table/`
  - Does: the grill card and the kapsalon card, with photo, box, second list and drinks; says which kinds of dishes are on it
  - Lines: `a table menu`
  - Waits for: P24-T003, P24-T007, P24-T008, P24-T009
  - Done when: both cards look as today on A5

- [ ] **P24-T014 [P] Grill menu**
  - Files: `apps/web/src/features/menu-designs/designs/grillmenu/`
  - Does: front with dark frame, photo beside the last category; back with three columns in balance, photo and last line
  - Lines: `a grill menu`
  - Waits for: P24-T003, P24-T007, P24-T008, P24-T009
  - Done when: both sides look as today on A4
  - Tests: `balance.test.ts`: one section, two equal ones, a very long one

- [ ] **P24-T015 [P] Menu card**
  - Files: `apps/web/src/features/menu-designs/designs/menucard/`
  - Does: front with photo and price, pizza page over two columns, grill page with halal line, back with split drinks, how to order, address, hours and catering
  - Lines: `a menu card for print`
  - Waits for: P24-T004, P24-T007, P24-T008, P24-T009
  - Done when: the four pages look as today on A4
  - Tests: `flow-columns.test.ts`: section that is divided, at least two dishes on each side, everything in one column

## The page Menu TV

- [ ] **P24-T016 State of the board**
  - Files: `apps/web/src/features/menu-designs/board/board-state.ts`, `board-context.tsx`, `screens.ts`
  - Does: designs in groups with their screens, what is on the receipt, theme, kinds of print files and last download; in the address with nuqs, else from the browser's memory, else the start value
  - Lines: `Menu board`, `Light and dark choice on the menu board`, `own settings and downloads as image PDF or bundle`
  - Waits for: P24-T005, P24-T006
  - Done when: an address of today with `view`, `theme`, `print` and `selection` gives the same page; a screen that is gone falls off the receipt
  - Tests: `board-state.test.ts`: address before memory, unknown values, at least one kind of print file, screen that is gone

- [ ] **P24-T017 [P] Groups and cards**
  - Files: `apps/web/src/features/menu-designs/board/design-groups.tsx`, `design-card.tsx`, `screen-preview.tsx`, `fly-to-receipt.ts`
  - Does: rows that fill evenly, cards with small real screens, arrows, dashes, swipe and arrow keys, what is on it, "Zet op de bon", the flight to the receipt
  - Lines: `Menu board`, `Light and dark choice on the menu board`
  - Waits for: P24-T016
  - Done when: story 1, scenarios 1, 3 and 5, hold at 390, 800 and 1280 pixels; screens far away are not drawn
  - Tests: `design-groups.test.ts`: rows for 1 to 7 designs per width

- [ ] **P24-T018 [P] Receipt**
  - Files: `apps/web/src/features/menu-designs/board/menu-receipt.tsx`, `receipt-line.tsx`, `receipt-action.tsx`, `board-words.ts`, `theme-choice.tsx`
  - Does: paper receipt with lines, small screens, light or dark, kinds of files, and the button in its states: download, busy with number and stop, failed with reasons and again. Bar at the bottom on a phone
  - Lines: `own settings and downloads as image PDF or bundle`, `Light and dark choice on the menu board`
  - Waits for: P24-T016
  - Done when: every state of today can be seen with invented results
  - Tests: `board-words.test.ts`: screens and pages together, number of files per kind, each reason of a fault

- [ ] **P24-T019 [P] Viewer**
  - Files: `apps/web/src/features/menu-designs/board/screen-viewer.tsx`
  - Does: Dialog with film, zoom to 4 times in steps of a half, the click, wheel, drag and keys of the plan's row "Viewer", fit, place, light or dark, on the receipt, and download of this one screen
  - Lines: `Menu board`, `Light and dark choice on the menu board`, `own settings and downloads as image PDF or bundle`
  - Waits for: P24-T016
  - Done when: story 1, scenario 4, holds by mouse, finger, trackpad and keyboard; focus returns to the card

## Files

- [ ] **P24-T020 The page that becomes a file**
  - Files: `apps/web/src/app/internal/menu-designs/layout.tsx`, `apps/web/src/app/internal/menu-designs/[design]/page.tsx`, `print-sheets.tsx`, `ready-mark.tsx`
  - Does: an own root layout with the theme, its fonts and `designs.css` and without the frame; only the asked screens, each on its own sheet with its paper size, in the asked theme; `data-ready` and `data-failed`. For Classic it measures first and then keeps the asked screens
  - Lines: `own settings and downloads as image PDF or bundle`, `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`
  - Waits for: P24-T010, P24-T011, P24-T012, P24-T013, P24-T014, P24-T015
  - Done when: opened with the internal key, the page of each design prints from a browser to the right number of sheets; without the key it answers 404

- [ ] **P24-T021 Address of a file**
  - Files: `apps/web/src/app/(site)/menu-bestanden/[file]/route.ts`, `apps/web/src/features/menu-designs/files/make-file.ts`, `file-names.ts`, `file-store.ts`
  - Does: the five steps of the plan: name to design, check, render service, answer with the right kind and name; the same file made once; the limit "Menu files" per visitor
  - Lines: `own settings and downloads as image PDF or bundle`
  - Waits for: P24-T020, P01-T007, P03-T008
  - Done when: each kind of file can be saved from the address bar on the local shop, with the names of today; a made-up name gives 404 and starts nothing
  - Tests: `file-names.test.ts`: every design and screen, dark, made-up names; `make-file.test.ts` with a pretend render service: ready, busy, photo missing, gone, two asking at once

- [ ] **P24-T022 Download job in the browser**
  - Files: `apps/web/src/features/menu-designs/files/download-job.ts`, `bundle.ts`, `save-file.ts`, `files-to-make.ts`
  - Does: makes the files one after another with progress per screen, stop, only the failed again, one file or a bundle with fflate, and the messages at the end
  - Lines: `own settings and downloads as image PDF or bundle`
  - Waits for: P24-T016, P24-T021
  - Done when: story 3 holds, also with a download that was stopped halfway
  - Tests: `files-to-make.test.ts`: TV and print together, PDF per design, both kinds; `download-job.test.ts`: stop, one fails, all fail, again, no internet

## Joining and checking

- [ ] **P24-T023 Block Menu board**
  - Files: `apps/web/src/blocks/menu-board/config.ts`, `MenuBoard.tsx`, `apps/web/src/features/menu-designs/board/board-page.tsx`
  - Does: the field "Anchor", and the whole page: opening with drawing and the sentence of today, board, receipt beside it, waiting shapes, fault with "Opnieuw proberen", no published design, other blocks below, P05's `NoOrderBar`, `noindex` as today through P25
  - Lines: `Menu board`, `Light and dark choice on the menu board`
  - Waits for: P24-T017, P24-T018, P24-T019, P24-T022
  - Done when: the page of today and the new one lie side by side at 390, 1024 and 1440 pixels without a difference that is not on the list

- [ ] **P24-T024 [P] Invented designs**
  - Files: `apps/web/src/content/start-data/050-menu-designs.ts`
  - Does: six designs on the invented dishes, with one category that has no place, one long name, one dish without photo and one that is gone
  - Lines: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`, `own settings and downloads as image PDF or bundle`
  - Waits for: P24-T003, P24-T004
  - Done when: `bun run local` shows every state of the board without the owner's data

- [ ] **P24-T025 Browser tests**
  - Files: `tests/browser/menu-designs/board.spec.ts`, `files.spec.ts`, `menu-book.spec.ts`
  - Does: stories 1 to 5 on phone and computer: groups, swipe, viewer, light and dark, receipt, one file, bundle with its content, stop, failed photo, changed price, settings; accessibility tool of P05
  - Lines: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`, `own settings and downloads as image PDF or bundle`, `Menu board`, `Menu book`, `Light and dark choice on the menu board`
  - Waits for: P24-T002, P24-T023, P24-T024
  - Done when: each scenario of the spec has a test or a line in the list for looking by hand
  - Tests: itself

- [ ] **P24-T026 Six designs next to today's**
  - Files: `specs/024-menu-designs/checklists/designs-for-the-owner.md`
  - Does: per screen and page: the current file and the new one (kept outside git), light and dark, the print sizes measured on paper, and a place for "goed" or a remark. The lead shows it to the owner; each remark becomes a change in this part
  - Lines: `two designs for the shop TV`, `a tri-fold`, `a table menu`, `a grill menu`, `a menu card for print`, `own settings and downloads as image PDF or bundle`, `Light and dark choice on the menu board`
  - Waits for: P24-T021, P24-T023
  - Done when: the owner has approved every screen and page, and one print of each kind was held in the hand
  - Tests: itself

## Lines and their tasks

| Line | Task |
| --- | --- |
| `two designs for the shop TV` | T003, T004, T005 to T011, T020, T024 to T026 |
| `a tri-fold` | T004, T012, T020, T024 to T026 |
| `a table menu` | T003, T013, T020, T024 to T026 |
| `a grill menu` | T003, T014, T020, T024 to T026 |
| `a menu card for print` | T004, T015, T020, T024 to T026 |
| `own settings and downloads as image PDF or bundle` | T001, T003, T004, T016, T018 to T022, T024 to T026 |
| `Menu board` | T001, T016, T017, T019, T023, T025 |
| `Menu book` | T002, T025 |
| `Light and dark choice on the menu board` | T006, T016 to T019, T023, T025, T026 |
