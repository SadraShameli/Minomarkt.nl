# Tasks P23: Pages

**Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md) | All paths are under `shop/`, except those that start with `specs/`, and those that start with `assets/` or `views/` in "Does": they are the current shop and are only read

Tests are written with the code and not run (C6, C7). `[P]`: can run side by side with the other `[P]` tasks whose "waits for" is done. Every task waits for P05-T004 to T009 and T014. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". The number T026 is no longer used: the topic page is a redirect of P25.

## Order

| Group | Tasks |
| --- | --- |
| First | T001 |
| Blocks, side by side | T002 to T011, T038 |
| After T001, side by side | T012, T013, T032, T033 |
| Views, side by side after T012 and their blocks | T014 to T025, T027 to T031; T015 and T017 before T016, T018 before T019 to T022, T023 before T022, T024 before T025, T027 before T028 and T029 |
| After all views | T034, then T035, then T036 |
| Last | T037 |

## Frame of pages and blocks

- [ ] **P23-T001 Page, block and view**
  - Files: `apps/web/src/views/types.ts`, `pick-view.ts`, `index.ts`, `render-blocks.tsx`, `block-boundary.tsx`, and a first `<name>-view.tsx` per view
  - Does: `BlockProps`, `PageContent`, the five rules of "Which view a page gets", blocks in their plain look with the title, text, lines, photos, actions and place of `views/blocks/section.twig`, and an error boundary per block. It puts the "Anchor" of a block on the page as the name of its place, also for blocks of other parts, and leaves it out when it is empty; two blocks with one name get it once. Each view gets its file at once, showing the plain look, and `index.ts` names them all; the task of a view takes over its own file, so no two tasks share one
  - Lines: `FR-057`, `Shop, company, opening hours, services and pages: Pages`, `Shop, company, opening hours, services and pages: Product Overview Page`, `Shop, company, opening hours, services and pages: Menupagina`, `Shop, company, opening hours, services and pages: Winkelpagina`, `Shop, company, opening hours, services and pages: Pagina Over ons`, `Shop, company, opening hours, services and pages: Contactpagina`, `Shop, company, opening hours, services and pages: Cateringpagina`, `Shop, company, opening hours, services and pages: Kennisbank pagina`, `Shop, company, opening hours, services and pages: Cookiebeleid`, `Anchor of every block`
  - Waits for: P06-T002, P06-T011, P06-T017, P06-T018
  - Done when: each page of the plan's table gets its view, also when the owner chose another page or left the choice empty
  - Tests: `pick-view.test.ts`: each link chosen, empty, pointing to a page that is gone, screen block, plain page, password; `render-blocks.test.tsx`: anchor filled in, empty and used twice

## Blocks

- [ ] **P23-T002 [P] Block Accordion**
  - Files: `apps/web/src/blocks/accordion/config.ts`, `Accordion.tsx`, `questions-of.ts`
  - Does: fields of the plan with their conditions: own questions, all questions of chosen groups, or chosen ones in order; shadcn Accordion with one answer open at a time, as today. `questions-of.ts` also gives the list to P25
  - Lines: `Accordion`
  - Waits for: P23-T001
  - Done when: each of the three ways gives the right questions; none: the block is gone
  - Tests: `questions-of.test.ts`: three ways, a question without answer, a question that was deleted

- [ ] **P23-T003 [P] Block Company details**
  - Files: `apps/web/src/blocks/company-details/config.ts`, `CompanyDetails.tsx`
  - Does: title, text, address, phone, email, KvK and BTW from the settings, link
  - Lines: `Company details`
  - Waits for: P23-T001
  - Done when: an empty KvK or BTW number leaves out its own line only

- [ ] **P23-T004 [P] Block Counter**
  - Files: `apps/web/src/blocks/counter/config.ts`, `Counter.tsx`, `google-rating.ts`
  - Does: the figures with words before and after, counting up; `google-rating.ts` finds the row about Google and gives the width of the five stars
  - Lines: `Counter`
  - Waits for: P23-T001
  - Done when: "4.8" shows as "4,8", and the home page can take the stars from it
  - Tests: `google-rating.test.ts`: 4.8, 5, 0, no row, a row with text instead of a number

- [ ] **P23-T005 [P] Block Hero header compact**
  - Files: `apps/web/src/blocks/hero-header-compact/config.ts`, `HeroHeaderCompact.tsx`
  - Does: the title; the photo only goes to search and sharing
  - Lines: `Hero header compact`
  - Waits for: P23-T001
  - Done when: the help text says that the photo is not on the page itself

- [ ] **P23-T006 [P] Blocks with photos**
  - Files: `apps/web/src/blocks/image-grid/config.ts`, `ImageGrid.tsx`, `apps/web/src/blocks/photo-gallery/config.ts`, `PhotoGallery.tsx`
  - Does: three photos with a link each; 2 to 6 photos in order, text of the photo or else the title for screen readers
  - Lines: `Image grid`, `Photo gallery`
  - Waits for: P23-T001
  - Done when: both refuse a wrong number of photos in the content admin, in Dutch

- [ ] **P23-T007 [P] Blocks with articles**
  - Files: `apps/web/src/blocks/knowledge-base/config.ts`, `KnowledgeBase.tsx`, `apps/web/src/blocks/latest-articles/config.ts`, `LatestArticles.tsx`, `apps/web/src/views/parts/article-card.tsx`, `article-row.tsx`, `article-facts.ts`
  - Does: all or the newest 1 to 12 articles as cards, without the article one is reading; card with photo, date, reading time, title and 24 words; the sliding row for the home page
  - Lines: `Knowledge base`, `Latest articles`
  - Waits for: P23-T001
  - Done when: a draft or planned article never shows
  - Tests: `article-facts.test.ts`: reading time, words of the short text, changed on the same and on another day

- [ ] **P23-T008 [P] Block Shop hero**
  - Files: `apps/web/src/blocks/shop-hero/config.ts`, `ShopHero.tsx`
  - Does: line, title, text, photo, up to 3 dishes, 1 or 2 buttons; the plain look. The views take the same values for their opening; the fields go through `forPages` of T038
  - Lines: `Shop hero`
  - Waits for: P23-T001
  - Done when: every field is used by at least one view or the plain look, and the help texts say where

- [ ] **P23-T009 [P] Block Slider quote**
  - Files: `apps/web/src/blocks/slider-quote/config.ts`, `SliderQuote.tsx`, `apps/web/src/views/parts/review-slider.tsx`, `quotes-of.ts`
  - Does: chosen quotes in order, or all; Carousel with arrows, swipe and reading out; name with role unless they are the same; "Beoordeel ons op Google" when the link is in the settings; the fields go through `forPages` of T038
  - Lines: `Slider quote`
  - Waits for: P23-T001
  - Done when: it looks and moves as `components/review-slider.twig`, and one quote has no arrows
  - Tests: `quotes-of.test.ts`: chosen, all, without text, emoji

- [ ] **P23-T010 [P] Blocks Split content and Split icon**
  - Files: `apps/web/src/blocks/split-content/config.ts`, `SplitContent.tsx`, `apps/web/src/blocks/split-icon/config.ts`, `SplitIcon.tsx`, `apps/web/src/views/parts/facts.tsx`, `drawing-list.tsx`, `drawing-choices.ts`
  - Does: text with photo, button and up to 4 facts with a drawing and a hidden explanation; 1 to 3 parts with drawing, text, photo and link; the two lists of drawings with the table of old icon names for the move; the fields go through `forPages` of T038
  - Lines: `Split content`, `Split icon`
  - Waits for: P23-T001
  - Done when: each drawing that can be chosen shows and moves; an icon without drawing shows the text alone
  - Tests: `drawing-choices.test.ts`: every old name of the plan has its drawing

- [ ] **P23-T011 [P] Block Ordering facts**
  - Files: `apps/web/src/blocks/ordering-facts/config.ts`, `OrderingFacts.tsx`, `ordering-facts.ts`
  - Does: the seven lines from the settings with the sentences of today: hours, blocks of minutes, first and last day, ways to pay in one sentence, parking, Thuisbezorgd
  - Lines: `Ordering facts`
  - Waits for: P23-T001, P03-T022
  - Done when: a change of the pickup settings changes the sentences by itself; `ordering-facts.ts` can be used by the welcome page (P12)
  - Tests: `ordering-facts.test.ts`: one, two and three ways to pay, no Thuisbezorgd link, no hours

- [ ] **P23-T038 [P] Help texts and hidden fields per page**
  - Files: `apps/web/src/content/page-fields.ts`, `page-fields.test.ts`
  - Does: `forPages(block, fields)`, which every `config.ts` of a block puts around its fields. It gives every help text of `src/ThirdParty/ACF/Editor/FieldNotes.php` that still applies, on the page where it counts, and hides fields that a page does not show, as `UnusedFields.php` does today, "Anchor" too. Known pages come from the page links. T002 to T011 and the blocks of P11, P12, P22 and P26 call it by its path
  - Lines: `FR-057`
  - Waits for: P23-T001
  - Done when: every row of both files of today has its place, or a written reason in the pull request why it no longer applies; another page shows every field
  - Tests: `page-fields.test.ts`: a field with a text on one page only, a field hidden on home and shown on catering, a page that is not known

## Routes

- [ ] **P23-T012 [P] Routes of pages**
  - Files: `apps/web/src/app/(site)/page.tsx`, `apps/web/src/app/(site)/[...path]/page.tsx`
  - Does: home and every other page by its address; `notFound()` before anything is sent; cache by `page:<id>`; preview through P06; pages with a password never from the public cache
  - Lines: `FR-057`, `Pages`
  - Waits for: P23-T001, P05-T029
  - Done when: each of the 15 pages of the inventory is found at its own address on the local shop and gets the right view or screen block
  - Tests: `tests/browser/pages-of-the-site/routes.spec.ts`: each page, unknown address, draft

- [ ] **P23-T013 [P] Plain page**
  - Files: `apps/web/src/views/plain/plain-view.tsx`, `apps/web/src/views/parts/contents.tsx`, `reading-line.tsx`, `headings.ts`
  - Does: opening with photo or cloche, contents from three headings on, the marker that follows the reading, the line on top, all blocks in order. As in `assets/scripts/reading`: a chosen link stays marked until the page has landed on its title, which then plays its entrance once more; the last title can always be reached by the marker; the list scrolls along when it is longer than the screen
  - Lines: `FR-057`
  - Waits for: P23-T001
  - Done when: a page with every block of this part looks as the current plain page; a contents link lands under the header
  - Tests: `headings.test.ts`: same title twice, signs and accents, fewer than three

## Home

- [ ] **P23-T014 [P] Data of the home page**
  - Files: `apps/web/src/views/home/home-data.ts`, `dish-groups.ts`
  - Does: the table "Home" of the plan: which block fills which layer, groups of dishes, one group for pizza, at most 6, photo needed, address sentence, drawing per quote
  - Lines: `FR-057`
  - Waits for: P23-T004, P23-T007, P23-T008, P23-T009, P23-T010, P11-T003
  - Done when: same groups, order and dishes as the current home page with the same data
  - Tests: `home-data.test.ts`: block missing, two Split content blocks in both orders; `dish-groups.test.ts`: hidden category, place, short name, dish without photo, off

- [ ] **P23-T015 Dishes on the home page**
  - Files: `apps/web/src/views/home/dishes/dish-show.tsx`, `dish-slide.tsx`, `dish-dots.tsx`, `dish-categories.tsx`, `use-dish-scroll.ts`, `dish-steps.ts`
  - Does: the first layer: categories, one dish at a time with words, price and "Bestellen" (P11), arrows, dots, swipe, trackpad and scroll that stay together; photos one behind and two ahead are loaded; "1 van 6" for screen readers; `view_item_list` and `select_item` as today, through `features/measuring` (P26), which also sees when half a card is in view
  - Lines: `FR-057`
  - Waits for: P23-T014, P11-T015, P26-T001
  - Done when: story 1, scenarios 1 to 4, hold at 390, 800, 900 and 1280 pixels and on a low screen
  - Tests: `dish-steps.test.ts`: place to dish, both ends, half step, other number of dishes; `tests/browser/pages-of-the-site/home-dishes.spec.ts`: category, arrows, keyboard, scroll place after a choice, and what today's own tests guard (`tests/e2e/specs/homepage.spec.ts`): a reload halfway shows the dish of that place, the arrows stay in place in every category, no text is cut or behind the bar, the price follows the text without a hole, the bar stays until the last dish

- [ ] **P23-T016 Layers of the home page**
  - Files: `apps/web/src/views/home/home-view.tsx`, `layers.tsx`, `use-layers.ts`, `layer-values.ts`
  - Does: the stack with footer as last layer: lift, corners, fade, colour behind, pause per layer, focus that brings its layer into view, and `FooterEdge` of P05 for bar and footer. Blocks that have no place are not shown, as today; the preview of the owner names them with "Dit blok staat niet op de homepagina"
  - Lines: `FR-057`
  - Waits for: P23-T014, P23-T015, P23-T017
  - Done when: it moves as today at 390 and 1280 pixels; with reduced motion the parts stand under each other
  - Tests: `layer-values.test.ts`: values at the start, halfway and at the end on both screens; `tests/browser/pages-of-the-site/home-layers.spec.ts`: Tab through all layers, link to `#onze-winkel`, reduced motion

- [ ] **P23-T017 [P] Shop, catering, reviews and steps on the home page**
  - Files: `apps/web/src/views/home/shop-layer.tsx`, `catering-layer.tsx`, `reviews-layer.tsx`, `steps-layer.tsx`, `google-stars.tsx`
  - Does: the four layers with their own entrances of `home/_entrance.scss`: photos that lift, facts that climb, stars that turn in, hours row by row, words of titles, row of articles. The clock turns, the pizza opens, the bag gets its receipt
  - Lines: `FR-057`
  - Waits for: P23-T014, P13-T009, P26-T013
  - Done when: each layer looks as today and is left out when its block is empty; the photo of the reviews is the first favourite dish

## Shop, about, contact and catering

- [ ] **P23-T018 [P] Shared parts of these pages**
  - Files: `apps/web/src/views/parts/visit.tsx`, `questions.tsx`, `photo-strip.tsx`, `rest.tsx`
  - Does: hours, contact, status and map by the switches of the block Google map; questions with title, text, photo and link; the sliding photo row; the panel for blocks that are left
  - Lines: `FR-057`
  - Waits for: P23-T002, P23-T006, P13-T009, P26-T013
  - Done when: each switch of the block Google map takes away only its own part

- [ ] **P23-T019 [P] Shop page**
  - Files: `apps/web/src/views/store/store-view.tsx`, `departments.tsx`
  - Does: opening with the photo behind a shutter and the shop's status, departments with photo or drawing, partner logos at "Pakket", photo row, visit
  - Lines: `FR-057`, `Shop, company, opening hours, services and pages: Winkelpagina`
  - Waits for: P23-T008, P23-T010, P23-T012, P23-T018
  - Done when: story 2, scenario 1, holds by mouse, finger and keyboard
  - Tests: `tests/browser/pages-of-the-site/store.spec.ts`: one department open, focus on its name

- [ ] **P23-T020 [P] About us**
  - Files: `apps/web/src/views/about/about-view.tsx`, `collage.tsx`
  - Does: opening, offer with drawings, collage of three or photo row, reviews, questions, visit
  - Lines: `FR-057`, `Shop, company, opening hours, services and pages: Pagina Over ons`
  - Waits for: P23-T008, P23-T009, P23-T010, P23-T012, P23-T018
  - Done when: with 2, 3 and 5 photos the page looks as today

- [ ] **P23-T021 [P] Contact**
  - Files: `apps/web/src/views/contact/contact-view.tsx`, `contact-options.tsx`, `contact-options.ts`
  - Does: opening with both statuses; four ways to contact with drawing: phone (with the text of the owner's own button), WhatsApp "Stuur een appje", email, route; other buttons beside; hours, map, company data with the link to About us; form card of P22; questions with photo
  - Lines: `FR-057`, `WhatsApp as a way to contact, in the footer and on Contact`, `Shop, company, opening hours, services and pages: Contactpagina`
  - Waits for: P23-T003, P23-T008, P23-T012, P23-T018, P22-T004
  - Done when: story 2, scenarios 3 to 5, hold; the WhatsApp link is the one of the settings, the same as in the footer
  - Tests: `contact-options.test.ts`: each channel missing, own text on the phone button; `tests/browser/pages-of-the-site/contact.spec.ts`: WhatsApp and route open in a new tab

- [ ] **P23-T022 [P] Catering: page**
  - Files: `apps/web/src/views/catering/catering-view.tsx`, `request-steps.ts`, `catering-bar.tsx`
  - Does: opening with `RequestStart` of P22, whose date and number fill the request form, occasions, request with `RequestForm` of P22, "Zo werkt het" by story 3, scenario 2, with the address from the settings in step 3, phone link, questions, reviews, and the own bar with "Bel ons" in P05's `PageBar`
  - Lines: `FR-057`, `Shop, company, opening hours, services and pages: Cateringpagina`
  - Waits for: P23-T008, P23-T009, P23-T010, P23-T012, P23-T018, P23-T023, P22-T004 to P22-T006
  - Done when: story 3, scenarios 1, 2 and 4, hold; without scripts the start form leads to the request
  - Tests: `request-steps.test.ts`: two, three and four sentences, sentence with a number and a dot; `tests/browser/pages-of-the-site/catering.spec.ts`: values arrive in the form, the bar goes away at the form

- [ ] **P23-T023 [P] Catering: amounts**
  - Files: `apps/web/src/views/catering/amounts.tsx`, `dome.tsx`
  - Does: dishes with advice from the form block, each photo under a dome that is lifted once it is in view, link to the chosen article
  - Lines: `FR-057`
  - Waits for: P23-T012, P22-T006
  - Done when: the dome looks and moves as today; a dish that is gone is left out; without scripts there is no dome

## Articles

- [ ] **P23-T024 [P] List of articles**
  - Files: `apps/web/src/views/knowledge-base/knowledge-base-view.tsx`, `article-list.tsx`, `list-address.ts`, `loupe.tsx`
  - Does: opening with the loupe, bar with word and topics, number, 5 per page with the first one large when the row is not full, pages, empty state. Works without scripts
  - Lines: `FR-057`, `Shop, company, opening hours, services and pages: Kennisbank pagina`, `Knowledge base`
  - Waits for: P23-T007, P23-T008, P23-T012
  - Done when: story 4, scenario 1, holds for topics and pages; the loupe rests within 5 seconds
  - Tests: `list-address.test.ts`: `_kb_category`, `_paged`, unknown topic, page too high; `tests/browser/pages-of-the-site/articles.spec.ts`: topic, back button, without scripts

- [ ] **P23-T025 Finding an article by a word**
  - Files: `apps/web/src/views/knowledge-base/find-articles.ts`, `article-list.tsx`
  - Does: the word goes to the search of P15 on the server, with parts of words and synonyms; topics that give nothing with that word are off
  - Lines: `FR-057`
  - Waits for: P23-T024, P15-T008
  - Done when: story 4, scenario 1, holds for a word; without answer the list stays with a sentence above it
  - Tests: `find-articles.test.ts`: order of the search, no answer, nothing found

- [ ] **P23-T027 [P] Article**
  - Files: `apps/web/src/views/article/article-view.tsx`, `article-text.tsx`, `related-articles.ts`, `apps/web/src/app/(site)/kennisbank/[article]/page.tsx`
  - Does: opening with photo and dates, contents and reading line, text with each allowed element and its entrance, "Meer uit de kennisbank"
  - Lines: `FR-057`
  - Waits for: P23-T007, P23-T013
  - Done when: the 8 articles can be shown with every element they use; related ones follow the plan's rule
  - Tests: `related-articles.test.ts`: same topic first, last article, only two articles

- [ ] **P23-T028 [P] Dish names as links**
  - Files: `apps/web/src/views/article/dish-links.ts`, `article-text.tsx`
  - Does: walks through the text of Payload and makes a link of each dish name in bullet lists, by the rule of the plan. Names come from the cached menu, so a new dish works without saving the article
  - Lines: `In articles: dish names become links by themselves, up to 4 matching dishes below, a catering invitation on the chosen article`
  - Waits for: P23-T027, P11-T003
  - Done when: the links are the same as today for the same text and dishes
  - Tests: `dish-links.test.ts`: numbered list, name inside a link, longer name first, capitals, name of one word, part of a word, signs such as "ö" and "&"

- [ ] **P23-T029 [P] Dishes and invitation below an article**
  - Files: `apps/web/src/views/article/article-order.tsx`, `article-dishes.ts`, `article-invitation.ts`, `article-view.tsx`
  - Does: up to 4 dishes by the rule of the plan with the dish card of P11 and the best sold dishes per category of `Menu`, and the two invitations
  - Lines: `In articles: dish names become links by themselves, up to 4 matching dishes below, a catering invitation on the chosen article`
  - Waits for: P23-T027, P11-T008
  - Done when: story 4, scenarios 3 and 4, hold
  - Tests: `article-dishes.test.ts`: only dishes, only categories, both, sold out, former address of a category; `article-invitation.test.ts`: chosen article, form without anchor

## Menu, legal and closed pages

- [ ] **P23-T030 [P] Menu page around the card**
  - Files: `apps/web/src/views/menu/menu-view.tsx`, `menu-opening.tsx`, `menu-order.tsx`, `menu-facts.tsx`
  - Does: opening with up to three dish photos, the block Menu book, "how to order" with two photos and button, facts with bag, wheat and cloche
  - Lines: `FR-057`, `Shop, company, opening hours, services and pages: Menupagina`
  - Waits for: P23-T008, P23-T010, P23-T012, P24-T002
  - Done when: the page looks as today at 390, 800 and 1280 pixels, with the card of P11 between

- [ ] **P23-T031 [P] Legal texts**
  - Files: `apps/web/src/views/legal/legal-view.tsx`, `legal-text.tsx`, `legal-print.css`
  - Does: shows the texts that P29 writes: opening with lock or cookie, first slanted sentence as introduction, "Beheer toestemming", contents, entrances per kind of line, the places for the blocks Consent switches and Cookie list, printing as a plain document with all folds open
  - Lines: `FR-057`, `Shop, company, opening hours, services and pages: Cookiebeleid`
  - Waits for: P23-T013, P26-T007
  - Done when: both pages look as today, also on paper
  - Tests: `tests/browser/pages-of-the-site/legal.spec.ts`: contents, link to the switches from the privacy page, print view

- [ ] **P23-T032 [P] Page behind a password**
  - Files: `apps/web/src/views/password/password-view.tsx`, `open-page-action.ts`
  - Does: the notice page of P05 with lock, field and "Pagina openen"; `openPage` of P06; the sign shakes softly after a wrong word and the field keeps its focus
  - Lines: `FR-057`
  - Waits for: P23-T001, P06-T021
  - Done when: story 6, scenario 3, holds, also after too many attempts
  - Tests: `tests/browser/pages-of-the-site/password.spec.ts`: wrong, right, too many, nothing of the page in the answer

- [ ] **P23-T033 [P] Page not found and page with a fault**
  - Files: `apps/web/src/app/(site)/not-found.tsx`, `apps/web/src/app/(site)/error.tsx`, `apps/web/src/views/missing/missing-view.tsx`, `sliced-dish.tsx`, `slices.ts`, `crumbs.tsx`, `missing-categories.tsx`, `apps/web/src/content/globals/error-pages.ts`
  - Does: the global with "404 Error Title" and "404 Error Description" (both needed, start values of today); the sliced dish between two fours, search field, categories with number and photo and after them the card "Pakketten" of P15, link home; and the fault page in Dutch with "Opnieuw proberen" and phone
  - Lines: `FR-057`, `Shop, company, opening hours, services and pages: 404 Error Title`, `Shop, company, opening hours, services and pages: 404 Error Description`
  - Waits for: P23-T001, P11-T003, P15-T015
  - Done when: story 6, scenarios 1, 2 and 4, hold; the answer of an unknown address is 404, never 200
  - Tests: `slices.test.ts`: nearest slice from a point, text for 1 and more; `tests/browser/pages-of-the-site/missing.spec.ts`: eat a dish with the keyboard, status text, search, reduced motion

## Joining and checking

- [ ] **P23-T034 Titles and data for Google on these pages**
  - Files: `apps/web/src/app/(site)/page.tsx`, `apps/web/src/app/(site)/[...path]/page.tsx`, `apps/web/src/app/(site)/kennisbank/[article]/page.tsx`
  - Does: calls the functions of P25 in each route: title, description, social picture, breadcrumb, structured data for page, article and questions
  - Lines: `FR-057`
  - Waits for: P23-T012, P23-T027, P25-T009, P25-T010, P25-T013
  - Done when: each route gives its content to P25 and has no title or data of its own

- [ ] **P23-T035 Speed of these pages**
  - Files: `apps/web/src/views/home/home-view.tsx`, `apps/web/src/views/article/article-view.tsx`, `apps/web/src/views/index.ts`
  - Does: one scroll value for all that follows the scroll, first photo first, movement scripts only on the pages that use them, no shift when fonts, status or prices arrive
  - Lines: `FR-057`
  - Waits for: P23-T016, P23-T028, P23-T029, P23-T034
  - Done when: reading the code, the home page sends no script for parts below the first screen before they are near; SC-005 is measured in the final round

- [ ] **P23-T036 [P] Browser test of all pages**
  - Files: `tests/browser/pages-of-the-site/all-pages.spec.ts`, `look.spec.ts`
  - Does: each page type on phone and computer: opens, no error, one `h1`, every link inside the shop works, accessibility tool of P05; pictures at 390 and 1280 pixels, ready to lie next to the current shop
  - Lines: `FR-057`, `SC-007`, `Pages`
  - Waits for: P23-T035, P23-T015, P23-T016, P23-T019, P23-T020, P23-T021, P23-T022, P23-T023, P23-T025, P23-T028, P23-T029, P23-T030, P23-T031, P23-T032, P23-T033, P23-T038
  - Done when: every row of the plan's table "Pages" is in it, also the pages of other parts
  - Tests: itself

- [ ] **P23-T037 List for the owner**
  - Files: `specs/023-pages/checklists/pages-for-the-owner.md`
  - Does: per page type the address, where both pictures stand (outside git), what to look at, the differences on purpose, and a place for "goed" or a remark. The lead asks the owner as pages finish; each remark becomes a change in this part
  - Lines: `SC-007`, `FR-057`, `Pages`
  - Waits for: P23-T036, P11-T042, P12-T032, P13-T026, P14-T033, P15-T021, P24-T026, P26-T020
  - Done when: every public page type has a line, and the owner has approved each one
  - Tests: itself

## Lines and their tasks

| Line | Task |
| --- | --- |
| `FR-057` | T001, T012 to T025, T027, T030 to T038 |
| `SC-007` | T036, T037 |
| `Pages` | T012, T036, T037 |
| `Shop, company, opening hours, services and pages: 404 Error Title` | T033 |
| `Shop, company, opening hours, services and pages: 404 Error Description` | T033 |
| `Shop, company, opening hours, services and pages: Pages` | T001 |
| `Shop, company, opening hours, services and pages: Product Overview Page` | T001 |
| `Shop, company, opening hours, services and pages: Menupagina` | T001, T030 |
| `Shop, company, opening hours, services and pages: Winkelpagina` | T001, T019 |
| `Shop, company, opening hours, services and pages: Pagina Over ons` | T001, T020 |
| `Shop, company, opening hours, services and pages: Contactpagina` | T001, T021 |
| `Shop, company, opening hours, services and pages: Cateringpagina` | T001, T022 |
| `Shop, company, opening hours, services and pages: Kennisbank pagina` | T001, T024 |
| `Shop, company, opening hours, services and pages: Cookiebeleid` | T001, T031 |
| `Anchor of every block` | T001 |
| `Accordion` | T002 |
| `Company details` | T003 |
| `Counter` | T004 |
| `Hero header compact` | T005 |
| `Image grid` | T006 |
| `Knowledge base` | T007, T024 |
| `Latest articles` | T007 |
| `Ordering facts` | T011 |
| `Photo gallery` | T006 |
| `Shop hero` | T008 |
| `Slider quote` | T009 |
| `Split content` | T010 |
| `Split icon` | T010 |
| `WhatsApp as a way to contact, in the footer and on Contact` | T021 (Contact); the link in the footer is made in P05-T027 |
| `In articles: dish names become links by themselves, up to 4 matching dishes below, a catering invitation on the chosen article` | T028, T029 |
