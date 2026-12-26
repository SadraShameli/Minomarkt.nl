# Tasks P05: Design Base

**Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md) | All paths are under `shop/`, except those that start with `assets/` or `views/`: they are the current shop and are only read

Every task waits for P01-T003 and P01-T006. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits".

Tests are written with the code and not run (C6, C7). `[P]`: can run side by side with the other `[P]` tasks whose "waits for" is done. The page `/onderdelen` (T031) shows each part as soon as its task is merged, because each task has its own example file.

## Order

| Group | Tasks |
| --- | --- |
| First, side by side | T001, T013, T031, T034 |
| After T031, side by side | T011, T012 |
| After T001, side by side | T002, T003 |
| After T001 to T003 and T031 | T004 |
| After T010 | T035, then T037 |
| After T004 | T036 |
| After T004, side by side | T005, T006, T007, T008, T009 |
| After T003, T013 and T031 | T014, then T015 to T018 side by side; T016 to T018 also after T012 |
| Page parts, side by side after T005 to T009, T011 and T014 | T019, T020, T021, T022, T030 |
| After T019 and T022 | T023 |
| Side by side | T010 after T005, T009 and T011; T024 after T020; T026 after T013; T027 after T015 and T022 |
| After T024 | T025 |
| After the named tasks of P06 | T028, then T029 |
| Last | T032, T033 |

## Theme

- [ ] **P05-T001 [P] Colours, sizes and screens**
  - Files: `packages/theme/package.json`, `packages/theme/src/colors.ts`, `colors.css`, `tokens.css`, `index.css`, `packages/theme/scripts/write-colors.ts`
  - Does: the theme of the plan: colours from `assets/styles/abstracts/_colors.scss`, phone sizes from `_scale.scss`, screens from `_mixins.scss` and `_variables.scss`, corners, shadows, easing, shadcn names with `destructive` 950. Tailwind's own colours, corners, shadows and text sizes are switched off
  - Lines: `SC-013`
  - Waits for: nothing more
  - Done when: every row of the private theme table that a current screen uses has its class with the value for computer and phone; the names that are left out are the ones of the plan; no red and no colour outside `colors.ts`
  - Tests: `packages/theme/src/colors.test.ts`: `colors.css` equals `colors.ts`, no red hue, and each pair of the table "Colours together" has the contrast written there

- [ ] **P05-T002 [P] Letters, base rules and paper**
  - Files: `packages/theme/fonts/`, `packages/theme/src/fonts.css`, `base.css`, `print.css`
  - Does: Gabarito with its stand-in faces, the halal letters of Vazirmatn, base rules (letter size, line height, balance of titles, focus ring, scroll place under the header, smooth scrolling only with motion) and the print rules
  - Lines: `SC-013`
  - Waits for: P05-T001
  - Done when: a page with plain text looks as today at 390 and 1280 pixels; without the font files the lines break at nearly the same place

- [ ] **P05-T003 [P] Small tools and rich text**
  - Files: `packages/theme/src/utilities.css`, `typeset.css`, `motion.css`
  - Does: the underline that draws itself (`link-line`, `-strong`, `-always`), `tap-target`, `fit-words`, `field-focus`, the preset `typeset-site` for headings, lists, tables, quotes and pictures in texts, and the 14 shared keyframes
  - Lines: `SC-013`
  - Waits for: P05-T001
  - Done when: an article text with every element of `assets/styles/base/_general.scss` and `article/_content.scss` looks as today with one class

## Parts from shadcn

- [ ] **P05-T004 shadcn in the site**
  - Files: `apps/web/components.json`, `apps/web/src/app/globals.css`, `apps/web/src/lib/utils.ts`, `apps/web/src/components/ui/`, `apps/web/src/lib/use-back-closes.ts`, `apps/web/src/lib/press-guard.ts`, `apps/web/src/lib/unbroken.ts`, `apps/web/src/components/page/short-text.tsx`
  - Does: shadcn set up with style `base-nova` and lucide, all parts of the plan's list installed by name with `bunx shadcn@4.24.1 add`, and `cn` with our own names. The four small parts that no library has, by the table "Own code, and why" of the plan: `useBackCloses`, the guard against a second press, `unbroken` and `ShortText`. The list of packages that came along goes to the lead for exact versions
  - Lines: `SC-013`
  - Waits for: P05-T001, P05-T002, P05-T003, P05-T031
  - Done when: each part of the list stands in `components/ui` as the command made it, and the theme colours are on it
  - Tests: `apps/web/src/lib/utils.test.ts`: two sizes, two corners and two text sizes of our own names never stay together; `press-guard.test.ts`: same button, same spot, another button, after half a second; `unbroken.test.ts`: number with word, two times, price; `short-text.test.ts`: ends after an ingredient, at a word, a loose "met", a text that fits; `use-back-closes.test.ts`: back, closing with the cross leaves no step, an address that changes in between, one window over another

- [ ] **P05-T005 [P] Look of buttons and marks**
  - Files: `apps/web/src/components/ui/button.tsx`, `button-group.tsx`, `badge.tsx`, `toggle.tsx`, `toggle-group.tsx`, `kbd.tsx`, `spinner.tsx`, `avatar.tsx`, `apps/web/src/app/(site)/onderdelen/examples/buttons.tsx`
  - Does: the look of `assets/styles/layout/_action.scss`, `_choice-chips.scss`, `shared/_step-buttons.scss` and `components/_product-labels.scss` as variants; removing is neutral, without change on hover
  - Lines: `SC-013`
  - Waits for: P05-T004
  - Done when: every current button has one variant with the same height, corner, letters and hover

- [ ] **P05-T006 [P] Look of fields**
  - Files: `apps/web/src/components/ui/field.tsx`, `input.tsx`, `input-group.tsx`, `input-otp.tsx`, `textarea.tsx`, `label.tsx`, `select.tsx`, `native-select.tsx`, `combobox.tsx`, `checkbox.tsx`, `radio-group.tsx`, `switch.tsx`, `slider.tsx`, `calendar.tsx`, `apps/web/src/app/(site)/onderdelen/examples/fields.tsx`
  - Does: the look of `layout/_field.scss`, `_field-grid.scss`, `_checkbox.scss`, `_choice-list.scss`, `_calendar.scss`; letters of at least 16 pixels in a field, error in 700 with a mark and tied to the field, calendar in Dutch from Monday
  - Lines: `SC-013`
  - Waits for: P05-T004
  - Done when: a form with each field looks as today in rest, focus, filled, wrong and off

- [ ] **P05-T007 [P] Look of windows**
  - Files: `apps/web/src/components/ui/dialog.tsx`, `alert-dialog.tsx`, `drawer.tsx`, `sheet.tsx`, `popover.tsx`, `tooltip.tsx`, `hover-card.tsx`, `dropdown-menu.tsx`, `context-menu.tsx`, `menubar.tsx`, `command.tsx`, `apps/web/src/app/(site)/onderdelen/examples/windows.tsx`
  - Does: the look of `layout/_window.scss`: window in the middle on a computer, from below on a phone, dimmed page, round close button "Sluiten", foot that stays in view; the closing words in Dutch
  - Lines: `SC-013`
  - Waits for: P05-T004
  - Done when: opening, closing, Escape and focus work with Base UI alone, without own focus code, and the back button closes each window through `useBackCloses` of T004

- [ ] **P05-T008 [P] Look of navigation and folding**
  - Files: `apps/web/src/components/ui/navigation-menu.tsx`, `breadcrumb.tsx`, `pagination.tsx`, `tabs.tsx`, `accordion.tsx`, `collapsible.tsx`, `sidebar.tsx`, `scroll-area.tsx`, `carousel.tsx`, `resizable.tsx`, `apps/web/src/app/(site)/onderdelen/examples/navigation.tsx`
  - Does: the look of `shared/_trail.scss`, `_pager.scss`, `_questions.scss`, `_moving-row.scss`; Dutch names on arrows and pages. Of a group of questions one is open; it folds in 0.32 seconds, and the question that was clicked keeps its place on the screen while another one above it closes
  - Lines: `SC-013`
  - Waits for: P05-T004
  - Done when: each part looks as its current one and can be used with the keyboard

- [ ] **P05-T009 [P] Look of cards, tables and signs**
  - Files: `apps/web/src/components/ui/card.tsx`, `item.tsx`, `table.tsx`, `separator.tsx`, `aspect-ratio.tsx`, `alert.tsx`, `empty.tsx`, `progress.tsx`, `skeleton.tsx`, `chart.tsx`, `apps/web/src/app/(site)/onderdelen/examples/cards.tsx`
  - Does: the look of cards, `shared/_opening-hours.scss`, `vendor/woocommerce/_notices.scss` and the warnings; alert without red
  - Lines: `SC-013`
  - Waits for: P05-T004
  - Done when: each part looks as its current one on white and on a coloured panel

## Messages

- [ ] **P05-T010 [P] Messages on screen**
  - Files: `apps/web/src/components/ui/toast.tsx`, `apps/web/src/components/messages/messages.ts`, `message-place.tsx`, `index.ts`, `apps/web/src/app/(site)/onderdelen/examples/messages.tsx`
  - Does: `showMessage`, `replaceMessages`, `showMissingPart` and the place, by the table "Messages" of the plan: kinds, time, same message once, at most 4, undo, photo, link, tilted stack, count button, reading out, place above bar, window, field and keyboard, texts through `unbroken`, and the message for a part that could not be loaded
  - Lines: `SC-013`
  - Waits for: P05-T005, P05-T009, P05-T011
  - Done when: all five scenarios of story 4 can be seen on `/onderdelen`; no message covers the order bar at 390 pixels
  - Tests: `messages.test.ts`: id of a message, which one leaves as fifth, time per kind and screen, a missing part twice on one page; `tests/browser/design-base/messages.spec.ts`: undo, error stays, swipe, F6, count button, in its place from the first frame, never on the bar, a window that opens and closes under a confirmation and under an error

## Icons, drawings and movement

- [ ] **P05-T011 [P] Icons**
  - Files: `apps/web/src/components/icons/index.ts`, `icon.tsx`, `brands.tsx`, `apps/web/src/app/(site)/onderdelen/examples/icons.tsx`
  - Does: the list of the plan from lucide with line 2.2 and 2.8; the 13 brand icons of `simple-icons`, each imported by name; and the three own SVG files linkedin, twitter and `google-colors`
  - Lines: `SC-013`
  - Waits for: P05-T031
  - Done when: every file of `assets/icons/line` and every brand icon of `assets/icons` has its name here, looked at side by side

- [ ] **P05-T012 [P] All drawings**
  - Files: `apps/web/src/components/drawings/*.tsx`, `index.ts`, `drawing.tsx`, `motions/index.ts`, `apps/web/src/app/(site)/onderdelen/examples/drawings.tsx`
  - Does: the 69 drawings of the plan (41, 10, 15 and 3) with theme colours and a name on each moving part; `index.ts` gives the list with Dutch names for the choice in the content admin; `motions/index.ts` names the 38 movements, each with a file that does nothing at the start
  - Lines: `SC-013`
  - Waits for: P05-T031
  - Done when: each drawing next to its current SVG shows no difference
  - Tests: `index.test.ts`: every name has a drawing, and every part a movement names exists in it

- [ ] **P05-T013 [P] Base of movement**
  - Files: `apps/web/src/components/motion/timing.ts`, `in-view.ts`, `reduced.ts`, `pointer.ts`
  - Does: the four easings, the order in which parts of one view follow each other (at most 1400 ms), one answer for reduced motion, and "a mouse came in" (not touch, not after scrolling under a still mouse)
  - Lines: `SC-013`
  - Waits for: nothing more
  - Done when: no other file asks the browser about motion or sets an easing by hand
  - Tests: `timing.test.ts`: order and waiting time of parts

- [ ] **P05-T014 Entrances**
  - Files: `apps/web/src/components/motion/enter.tsx`, `effects.ts`, `split-title.tsx`, `apps/web/src/app/(site)/onderdelen/examples/entrances.tsx`
  - Does: the 19 effects of the plan, the first screen from the server with CSS alone, focus shows a waiting part at once, a part that left below the screen waits again
  - Lines: `SC-013`
  - Waits for: P05-T003, P05-T013, P05-T031
  - Done when: each effect on `/onderdelen` looks as on the current site; without scripts and with reduced motion everything stands there
  - Tests: `effects.test.ts`: every effect has its time and step; `tests/browser/design-base/movement.spec.ts`: without scripts, with reduced motion, and with focus on a waiting part

- [ ] **P05-T015 [P] Details inside an entrance**
  - Files: `apps/web/src/components/motion/details.ts`, `count-up.tsx`, `digits.tsx`, `bars.tsx`, `photo-opens.tsx`, `reveal.tsx`, `apps/web/src/app/(site)/onderdelen/examples/details.tsx`
  - Does: photos that open, numbers that count (a screen reader hears the end number once), digits that roll, bars that fill, marks that pop, lines that draw themselves, and `Reveal` for the 14 shared keyframes
  - Lines: `SC-013`
  - Waits for: P05-T014
  - Done when: the same moments and times as `assets/scripts/motion/details.ts` and `count-up.ts`
  - Tests: `count-up.test.ts`: Dutch thousands, zero, text around the number

- [ ] **P05-T016 [P] Movements of food drawings**
  - Files: `apps/web/src/components/drawings/motions/` for burger, stacked-burger, pizza, cut-pizza, heart-pizza, points-pizza, wrap, wheat, plate, platter, round-dish, served-dish, dinner, cloche, grill, butcher, `apps/web/src/app/(site)/onderdelen/examples/food-drawings.tsx`
  - Does: `enter` and `hover` of each, with the values of `assets/scripts/motion/drawings`
  - Lines: `SC-013`
  - Waits for: P05-T012, P05-T014
  - Done when: each looks as today on entering and on hover; a repeating one stops within 5 seconds

- [ ] **P05-T017 [P] Movements of order drawings**
  - Files: `apps/web/src/components/drawings/motions/` for bag, takeaway, parcel, groceries, coin, coins, card, clock, calendar, cookie, menu-screen, `apps/web/src/app/(site)/onderdelen/examples/order-drawings.tsx`
  - Does: the same
  - Lines: `SC-013`
  - Waits for: P05-T012, P05-T014
  - Done when: as T016

- [ ] **P05-T018 [P] Movements of drawings of people and contact**
  - Files: `apps/web/src/components/drawings/motions/` for envelope, phone, receiver, chat, route, lock, house, heart, birthday, gathering, review, `apps/web/src/app/(site)/onderdelen/examples/people-drawings.tsx`
  - Does: the same
  - Lines: `SC-013`
  - Waits for: P05-T012, P05-T014
  - Done when: as T016

## Page parts

- [ ] **P05-T019 [P] Panels, title and opening**
  - Files: `apps/web/src/components/page/panels.tsx`, `page-title.tsx`, `words.tsx`, `page-opening.tsx`, `trail.tsx`, `arrow-link.tsx`, `page-actions.tsx`, `parts.tsx`, `apps/web/src/app/(site)/onderdelen/examples/openings.tsx`
  - Does: panels with their tones, order and the colour of the last panel under the footer; the title that fits by its longest word and its number of letters, in which "e-mail" never breaks at its hyphen; the opening in four layouts with its places; breadcrumb, links and actions
  - Lines: `SC-013`
  - Waits for: P05-T005, P05-T008, P05-T011, P05-T014
  - Done when: the openings of Winkel (framed), Contact (plain), Catering (split) and Menu (collage) can be made from these parts with the same look
  - Tests: `page-title.test.ts`: longest word, size step, amount at the end, words with a hyphen

- [ ] **P05-T020 [P] Rows and steps**
  - Files: `apps/web/src/components/page/moving-row.tsx`, `step-buttons.tsx`, `step-list.tsx`, `category-cards.tsx`, `apps/web/src/app/(site)/onderdelen/examples/rows.tsx`
  - Does: a row on Embla that starts and stops at a card, hides its buttons when all fits and brings a focused card into view; the list of steps; the category cards, with the photo given as a ready element
  - Lines: `SC-013`
  - Waits for: P05-T005, P05-T008, P05-T009, P05-T014
  - Done when: a row works with finger, trackpad, buttons and keyboard, and never loops
  - Tests: `tests/browser/design-base/moving-row.spec.ts`: buttons at both ends, focus on a card out of view

- [ ] **P05-T021 [P] Lists**
  - Files: `apps/web/src/components/page/list-bar.tsx`, `list-status.tsx`, `list-empty.tsx`, `pager.tsx`, `apps/web/src/app/(site)/onderdelen/examples/lists.tsx`
  - Does: the bar with search word and choices as a normal GET form that also works without scripts, the number found as a status, "Wis filters", the empty state, and pages with room for a phone, all by the table "Lists" of the plan; a choice that leads to nothing is grey and cannot be chosen
  - Lines: `SC-013`
  - Waits for: P05-T005, P05-T006, P05-T008, P05-T009
  - Done when: a list of today (articles) can be made with the same look; choices that give nothing are off
  - Tests: `pager.test.ts`: which numbers and gaps show for 1, 7 and 30 pages on both screens; `tests/browser/design-base/lists.spec.ts`: every row of the table "Lists"

- [ ] **P05-T022 [P] Hours and contact**
  - Files: `apps/web/src/components/page/opening-hours.tsx`, `opening-status.tsx`, `opening-text.ts`, `contact-details.tsx`, `apps/web/src/app/(site)/onderdelen/examples/hours.tsx`
  - Does: the table with equal days joined and today marked, the status that follows the clock each minute with days that differ, its text through `unbroken`, and the list of contact details with the phone number in groups of 3, 3 and 4 numbers; all from typed values
  - Lines: `SC-013`
  - Waits for: P05-T009, P05-T011, P05-T014
  - Done when: the texts equal those of `src/Helpers/OpeningStatus.php` for each moment
  - Tests: `opening-text.test.ts`: before opening, open, after closing, closed day, day with other hours, tomorrow closed, both clock changes

- [ ] **P05-T023 [P] Notice page**
  - Files: `apps/web/src/components/page/notice-page.tsx`, `notice-sign.tsx`, `apps/web/src/app/(site)/onderdelen/examples/notice.tsx`
  - Does: the page with the hanging sign (`views/notice`): drawing, title, text and one action; the sign turns to its other side after an answer and shakes softly after a refusal; below it "Verder op de site" with menu, shop and contact
  - Lines: `SC-013`
  - Waits for: P05-T019, P05-T022
  - Done when: the three notices of today (password, newsletter, stop link) can be made with it; the title gets the focus after an answer
  - Tests: `tests/browser/design-base/notice.spec.ts`: the answer is read out, the hidden side cannot be reached

## Frame

- [ ] **P05-T024 [P] Header**
  - Files: `apps/web/src/components/frame/site-header.tsx`, `header-panel.tsx`, `panel-pictures.tsx`, `skip-link.tsx`, `navigation.ts`, `apps/web/src/app/(site)/onderdelen/examples/header.tsx`
  - Does: bar, logo from `company.logo`, account and cart that stay when ordering is off, navigation with four panel layouts, picture that follows the link, dim layer, search, account and cart as links with their place, and `navigation.ts` that turns the main menu, packages, categories and menu sections into panels
  - Lines: `SC-013`
  - Waits for: P05-T004, P05-T008, P05-T011, P05-T020
  - Done when: story 2 works at 1081 pixels and wider, by mouse and keyboard, and without scripts
  - Tests: `navigation.test.ts`: each switch of a menu item, categories that no link names, item without lower items; `tests/browser/design-base/header.spec.ts`: open, Escape, click beside, Tab order

- [ ] **P05-T025 Menu on a phone**
  - Files: `apps/web/src/components/frame/phone-menu.tsx`, `apps/web/src/app/(site)/onderdelen/examples/phone-menu.tsx`
  - Does: the panel with folding groups, small photos, overview links, account and contact; the browser's back button closes it
  - Lines: `SC-013`
  - Waits for: P05-T007, P05-T024
  - Done when: story 2 works at 320, 390 and 1080 pixels and with letters at 200%
  - Tests: `tests/browser/design-base/phone-menu.spec.ts`: one group open, back button, link to the current page

- [ ] **P05-T026 [P] Order bar**
  - Files: `apps/web/src/components/frame/order-bar.tsx`, `use-bar-room.ts`, `bar-rules.ts`, `page-bar.tsx`, `apps/web/src/app/(site)/onderdelen/examples/order-bar.tsx`
  - Does: the bar with its two links or with what a page brings, and the rules when it hides. When ordering is off it leaves out "Bestel online". `PageBar` and `NoOrderBar` let a page replace or drop the bar, by the rule of the plan. It writes its height for the messages. The click on Thuisbezorgd carries the place where it stood, for measuring (P26)
  - Lines: `SC-013`
  - Waits for: P05-T005, P05-T011, P05-T013
  - Done when: story 3 holds on home, article, contact and catering length of page; the bar never covers a field or button
  - Tests: `bar-rules.test.ts`: form in view, footer, short stay, reading down, scrolling up, low screen, ordering off with and without a Thuisbezorgd link; `tests/browser/design-base/order-bar.spec.ts`: no focus in a hidden bar, never a change without scrolling, right at every place along a dish, a package, the cart and five reading pages, away at the footer after an order by keyboard, away on a lying phone, and there after 3 seconds when the scripts do not come

- [ ] **P05-T027 [P] Footer**
  - Files: `apps/web/src/components/frame/site-footer.tsx`, `footer-parts.tsx`, `apps/web/src/app/(site)/onderdelen/examples/footer.tsx`
  - Does: all parts of the plan's table: links in two columns, address with hours and route, phone, WhatsApp and email, social links, partner logos (DHL on its yellow ground), line that draws itself, newsletter with its place, legal links, year and name, large logo from `company.logo`; each group comes in on scroll
  - Lines: `Footer: Footer`, `Footer: Logos`, `Footer: Nieuwsbrief`, `Footer: Nieuwsbrief titel`, `Footer: Nieuwsbrief beschrijving`, `Footer: Nieuwsbriefformulier tonen`, `Footer: Show Logo`, `Footer: Show Logos`, `Footer: Show Socials`
  - Waits for: P05-T005, P05-T011, P05-T015, P05-T022
  - Done when: the footer looks as today at 390, 801, 1080 and 1600 pixels, and each switch takes away exactly its own part
  - Tests: `tests/browser/design-base/footer.spec.ts`: each switch, logo without link, WhatsApp opens in a new tab

- [ ] **P05-T028 Footer fields in the content admin**
  - Files: `apps/web/src/content/globals/footer.ts`
  - Does: the global `footer`, which P06's list maker finds by itself, with Dutch labels and help texts: logos (from `logos`, in order), newsletter title, text and switch, and the group "Instellingen" with the three switches. Start values as today: logo off, partner logos and social links on, form on
  - Lines: `Footer: Footer`, `Footer: Logos`, `Footer: Nieuwsbrief`, `Footer: Nieuwsbrief titel`, `Footer: Nieuwsbrief beschrijving`, `Footer: Nieuwsbriefformulier tonen`, `Footer: Settings`, `Footer: Show Logo`, `Footer: Show Logos`, `Footer: Show Socials`
  - Waits for: P05-T027, P06-T002, P06-T006, P06-T010
  - Done when: the owner can change every field, look at it before publishing and go back to an earlier version

- [ ] **P05-T029 The site's layout**
  - Files: `apps/web/src/app/(site)/layout.tsx`, `apps/web/src/components/frame/site-frame.tsx`, `frame-data.ts`, `footer-edge.tsx`
  - Does: takes over the first layout of P01, puts the frame inside `PageBase` (T035) and joins it to menus, footer and page links of Payload, and to company with logo, hours, ordering on or off and Thuisbezorgd link of `GET /settings`, with the cache names `menus`, `site`, `settings` and `hours`; an error boundary around each place. `FooterEdge` lets the home page tell bar and footer where its last layer ends
  - Lines: `SC-013`, `Footer: Footer`
  - Waits for: P05-T010, P05-T024, P05-T025, P05-T026, P05-T027, P05-T028, P05-T035, P06-T017
  - Done when: a page shows the frame with the invented local data; each fault of the plan's table gives the frame without that part
  - Tests: `frame-data.test.ts`: menus missing, no settings and so no logo, no hours, no Thuisbezorgd link

- [ ] **P05-T030 [P] Waiting**
  - Files: `apps/web/src/components/page/waiting.tsx`, `apps/web/src/app/(site)/onderdelen/examples/waiting.tsx`
  - Does: one look for waiting, by the table "Waiting" of the plan: the old content fades and stays in its place, or soft grey-brown shapes of the same size; at least 0.4 seconds once shown, one beat for all, a number that glides to its new width, never a jump; "Even geduld" for a screen reader
  - Lines: `SC-013`
  - Waits for: P05-T009, P05-T013
  - Done when: menu, articles and cart parts can wait with the same component

## Looking and checking

- [ ] **P05-T031 [P] Page with all parts**
  - Files: `apps/web/src/app/(site)/onderdelen/page.tsx`, `example-list.ts`
  - Does: the page that shows the examples in a fixed order, by the names of the 23 example files that stand in the other tasks. Each file starts empty here and belongs to its own task, which shows its part in all states with invented content. It answers 404 in the mode `live` (`SHOP_MODE` of P01). Kept out of Google and the sitemap
  - Lines: `SC-013`
  - Waits for: nothing more
  - Done when: a filled example shows by itself; the live shop answers 404
  - Tests: `tests/browser/design-base/parts-page.spec.ts`: 404 in the mode `live`

- [ ] **P05-T032 Tool for the accessibility check**
  - Files: `tests/browser/fixtures/accessibility.ts`
  - Does: one function that checks an open page with axe for WCAG 2.2 A and AA, and one that walks a flow with Tab and tells which element had no visible focus, no name or was covered. Every part uses it in its own flows
  - Lines: `SC-013`
  - Waits for: P05-T029, L008
  - Done when: a part can check a page with one line, and the report names page, element and rule
  - Tests: itself

- [ ] **P05-T033 Check of the frame**
  - Files: `tests/browser/design-base/accessibility.spec.ts`
  - Does: the tool on `/onderdelen` and on the frame, on phone and computer, with panel, phone menu, message and window open, at 200% letters, 320 pixels wide and with reduced motion
  - Lines: `SC-013`
  - Waits for: P05-T023, P05-T030, P05-T031, P05-T032, P05-T036, P05-T037
  - Done when: each rule of the plan's table "Reachable for everyone" has a check here or a line in the list for looking by hand (screen reader VoiceOver and NVDA)
  - Tests: itself

- [ ] **P05-T034 [P] The door for events**
  - Files: `apps/web/src/lib/measure.ts`, `apps/web/src/lib/measure.test.ts`
  - Does: `measure(event: BrowserEvent) => void` and `connectMeasure(send)` as in the plan: keeps events until P26 connects it, passes them on in order, does nothing without consent
  - Lines: `SC-013`; it also helps `FR-061`, which P26 finishes
  - Waits for: nothing more
  - Done when: P26 can connect it from its own files without a change here, and an event of before the connection is neither lost nor sent twice
  - Tests: `measure.test.ts`: before and after connecting, a refusal in between, order of events

- [ ] **P05-T035 One base for the site and the checkout**
  - Files: `apps/web/src/components/frame/page-base.tsx`, `apps/web/src/app/(site)/slots.tsx`
  - Does: `PageBase` of the plan, which gives `lang="nl"`, theme, fonts, the place `early` as first script of the head, `providers` around everything, the messages, `messagesFromCart` and `consent`. `slots.tsx` starts with every place of the plan empty. T029 and P13-T014 put their own frame in it, and nothing of this stands in a layout itself. It calls `early-presses.tsx` of T037 by its path
  - Lines: `SC-013`
  - Waits for: P05-T002, P05-T010
  - Done when: both root layouts are this part with another frame inside, and a line that the lead adds in `slots.tsx` works on the site and in the checkout
  - Tests: `page-base.test.tsx`: the early script stands before every other script, and an empty place leaves a working page

- [ ] **P05-T036 [P] Words that belong together**
  - Files: `apps/web/src/lib/unbroken.ts`, `apps/web/src/lib/unbroken.test.ts`, taken over from T004
  - Does: words that belong together never break over two lines: number and unit, "voor 2", times with "tot", "en" and "uur", day and date, month and year, street and number, the phone number, "De Mare" and "Coca-Cola". One function, with every rule of `src/Core/UnbrokenText.php` of today. The parts of P05 that show a text use it; other parts call it by its path
  - Lines: `SC-013`
  - Waits for: P05-T004
  - Done when: each rule of today's file has its line, and a text without such words stays the same to the letter
  - Tests: `unbroken.test.ts`: one case per rule, and an address and a key that must not change

- [ ] **P05-T037 [P] Presses before the scripts are ready**
  - Files: `apps/web/src/components/frame/early-presses.tsx`, `early-presses.test.ts`
  - Does: as `src/Core/early-clicks.js` today. A press before the scripts are ready is kept and done afterwards. A button that still slides stands still when pressed. A form is not sent twice within 30 seconds. After 20 seconds without scripts the page says that a part did not load. What React does by itself with an early press comes first; own code only for the rest. `PageBase` of T035 calls it by its path, after the place `early`, so it counts for the site and the checkout
  - Lines: `SC-013`
  - Waits for: P05-T010, P05-T035
  - Done when: a dish that is pressed at once is in the cart once, a link opened in a new tab is left alone, and the text after 20 seconds also shows when no script came
  - Tests: `early-presses.test.ts`: one press, counting presses, a press with a key held down, a form twice, 20 seconds without scripts

## Lines and their tasks

| Line | Task |
| --- | --- |
| `SC-013` | T001 to T037; finished by T032 and T033, and used by every part |
| `Footer: Footer` | T027, T028, T029 |
| `Footer: Logos` | T027, T028 |
| `Footer: Nieuwsbrief` | T027, T028 |
| `Footer: Nieuwsbrief titel` | T027, T028 |
| `Footer: Nieuwsbrief beschrijving` | T027, T028 |
| `Footer: Nieuwsbriefformulier tonen` | T027, T028 |
| `Footer: Settings` | T028 |
| `Footer: Show Logo` | T027, T028 |
| `Footer: Show Logos` | T027, T028 |
| `Footer: Show Socials` | T027, T028 |
