# Tasks: P15 Search

**Input**: [spec.md](spec.md), [plan.md](plan.md) | **Rules**: `shop/CLAUDE.md`, [owner-constraints.md](../001-nextjs-shop/owner-constraints.md)

- `[P]`: can run next to the other tasks of its group; no two tasks share a file.
- "Waits for" names tasks of this part, or whole parts and tasks of others. The parts in "Waits for" of the roadmap are always merged first and are not repeated.
- Tests are written next to the code and are not run (C6). No task runs a test, lint, format, type check or build.
- "Done when" is judged by reading the code and by looking at the page on the local shop.
- A missing point in a contract stops the task and goes to the lead.

## Group A: What is searched

- [ ] **P15-T001** [P] Words
  - **Files**: `shop/apps/medusa/src/workflows/search/synonyms.ts`, `shop/apps/medusa/src/workflows/search/dish-words.ts`, `shop/apps/medusa/src/workflows/search/dish-words.test.ts`
  - **Lines**: FR-005
  - **Waits for**: nothing
  - **Does**: Takes over the groups of equal words, the one-way words, the meats, the parts and the kinds of dishes from today's `src/Search/SearchSynonyms.php` and `DishWords.php`, and the rules that split and join words.
  - **Done when**: The test holds the words of story 2 and at least 40 dish names with the extra words the current code gives.

- [ ] **P15-T002** [P] Sales rank
  - **Files**: `shop/apps/medusa/src/workflows/search/sales-rank.ts`, `shop/apps/medusa/src/workflows/search/sales-rank.test.ts`
  - **Lines**: Best-seller order in search, over 90 days
  - **Waits for**: nothing
  - **Does**: Counts pieces per dish in the last 90 days, in orders that are received, preparing, ready or picked up, dishes in packages included; equal numbers share a rank; no sales means no rank.
  - **Done when**: The test covers equal numbers, a cancelled order, an unpaid order and the edge of 90 days in Dutch time.

- [ ] **P15-T003** [P] Records of dishes and packages
  - **Files**: `shop/apps/medusa/src/workflows/search/dish-record.ts`, `shop/apps/medusa/src/workflows/search/dish-record.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T001, P15-T002
  - **Does**: Builds the record of plan.md from a dish or package. Leaves out drafts and hidden dishes; keeps dishes that are off.
  - **Done when**: Every field of the table is filled as today, and the test compares whole records of a dish, a drink and a package.

- [ ] **P15-T004** [P] Settings of the list
  - **Files**: `shop/apps/medusa/src/workflows/search/index-settings.ts`, `shop/apps/medusa/src/workflows/search/index-settings.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T001
  - **Does**: The settings and `altCorrection1` synonyms of plan.md and the name of the list per environment.
  - **Done when**: The values equal today's, and the name can never be the old shop's.

- [ ] **P15-T005** [P] Records of pages and articles
  - **Files**: `shop/apps/web/src/content/plugins/search.ts`, `shop/apps/web/src/features/search/content/page-records.ts`, `shop/apps/web/src/features/search/content/page-records.test.ts`, `shop/apps/web/src/app/internal/search-pages/route.ts`
  - **Lines**: FR-005
  - **Waits for**: nothing
  - **Does**: Settings for `@payloadcms/plugin-search` with pages and articles, their short text, plain text without blocks that only show dishes, topic, photo and weight. Drafts, planned pages, pages with a password and the pages for cart, checkout and account stay out. `page-records.ts` gives all records, and `GET /internal/search-pages` hands them to Medusa with the internal key.
  - **Done when**: A page that is unpublished is out of the collection, and P06's list maker finds the plugin by itself.

- [ ] **P15-T006** [P] Medusa's own search
  - **Files**: `shop/apps/medusa/src/search/dishes.ts`, `shop/apps/medusa/src/workflows/search/search-shop.ts`, `shop/apps/medusa/src/workflows/search/search-shop.test.ts`
  - **Lines**: Search that keeps working when Algolia is down
  - **Waits for**: P15-T003
  - **Does**: Index definition with `defineSearchIndex` for dishes and packages, with weights in the same order as at Algolia and the extra words as fields, kept up to date by Medusa's events and `shop.dish.changed`. `search-shop.ts` asks it with `query.search` and gives ids in order: all words first, any word when nothing is found, no guess for vegan, veganistisch and halal.
  - **Done when**: Each word of story 2 finds its dishes in the test without Algolia, except what is written there as a known difference.

- [ ] **P15-T007** [P] Address of our own search
  - **Files**: `shop/apps/medusa/src/api/store/shop/search/route.ts`, `shop/apps/medusa/src/api/store/shop/search/words/route.ts`, `shop/apps/medusa/src/api/rules/search.ts`
  - **Lines**: Search that keeps working when Algolia is down
  - **Waits for**: P15-T006
  - **Does**: `GET /search` with word and kind, lengths of spec.md, a limit per visitor, and ids with the fields the panel shows. `POST /search/words` adds a word of the search page to `search_word`: day, words in small letters, number of results, times.
  - **Done when**: No visitor, address or cookie is stored with a word, and a word that looks like an email address or phone number is not stored.

- [ ] **P15-T008** Searching on the server
  - **Files**: `shop/apps/web/src/features/search/server/index.ts`, `shop/apps/web/src/features/search/server/search-site.ts`, `shop/apps/web/src/features/search/server/search-algolia.ts`, `shop/apps/web/src/features/search/server/search-fallback.ts`, `shop/apps/web/src/features/search/server/search-site.test.ts`
  - **Lines**: FR-005, Search that keeps working when Algolia is down
  - **Waits for**: P15-T004, P15-T005, P15-T007
  - **Does**: `searchSite(word, kinds)` asks Algolia for at most 2 seconds, then our own search together with Payload's search collection, and gives ids per kind or "no answer". Sends the word of the search page to our own list. Used by the search page and, through this door, by P11.
  - **Done when**: The test covers an error, a slow answer, both failing, and Algolia coming back; signs without letters send no question.

## Group B: Keeping it up to date

- [ ] **P15-T009** [P] Sending
  - **Files**: `shop/apps/medusa/src/workflows/search/send-to-search.ts`, `shop/apps/medusa/src/workflows/search/send-to-search.test.ts`, `shop/apps/medusa/src/subscribers/algolia/dish-changed.ts`, `shop/apps/medusa/src/subscribers/algolia/settings-changed.ts`
  - **Lines**: FR-005, Search refresh
  - **Waits for**: P15-T003, P15-T004
  - **Does**: Workflow that compares fingerprints in `outside_copy` and sends or removes records, in the worker only. Starts at `shop.dish.changed`, also for packages with that dish, and as a full refresh when the search keys changed. Errors stay in the row for the next try.
  - **Done when**: The same event twice sends nothing the second time, and a failed send is found by the job `outside-copies`.

- [ ] **P15-T010** [P] Pages in the list
  - **Files**: `shop/apps/medusa/src/workflows/search/send-pages.ts`, `shop/apps/medusa/src/workflows/search/send-pages.test.ts`
  - **Lines**: FR-005, Search refresh
  - **Waits for**: P15-T005, P15-T009
  - **Does**: Reads the page records from the site inside the server's network, compares, sends, and removes what is gone. Started by `outside-copies` and by the refresh.
  - **Done when**: A changed page is found within 5 minutes, and a site that gives no answer never empties the list.

- [ ] **P15-T011** [P] Nightly jobs
  - **Files**: `shop/apps/medusa/src/jobs/best-sellers.ts`, `shop/apps/medusa/src/jobs/refresh-search.ts`, `shop/apps/medusa/src/workflows/search/refresh-search.ts`, `shop/apps/medusa/src/workflows/search/refresh-search.test.ts`
  - **Lines**: Best-seller order in search, over 90 days, Search refresh
  - **Waits for**: P15-T002, P15-T009, P15-T010
  - **Does**: 04:00 sends records whose rank changed. 05:00 sets settings and synonyms and replaces all records in one step with `replaceAllObjects`, then writes the fingerprints. Both write `job_run` and run once per day, also when missed, within one hour. Refuses to replace the list when far fewer records are found than are in it now, and gives an alert.
  - **Done when**: A stop halfway leaves the old list in use, and the test covers a missed job, a double start and an empty answer of the shop.

## Group C: In the browser

- [ ] **P15-T012** [P] Search client
  - **Files**: `shop/apps/web/src/features/search/search-client.ts`, `shop/apps/web/src/features/search/search-client.test.ts`, `shop/apps/web/src/features/search/fallback-action.ts`
  - **Lines**: FR-005, Search that keeps working when Algolia is down
  - **Waits for**: P15-T008
  - **Does**: One stable client for react-instantsearch on `algoliasearch/lite` with the search-only key. After an error or 2 seconds it asks the Server Action and turns the answer into Algolia's form. Without a yes to statistics it sends `analytics: false` and `clickAnalytics: false` and no visitor number.
  - **Done when**: The test covers the switch to the fallback and back, and shows that no counting is asked before a yes.

- [ ] **P15-T013** [P] Clicks after a yes
  - **Files**: `shop/apps/web/src/features/search/search-clicks.ts`, `shop/apps/web/src/features/search/search-clicks.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T012
  - **Does**: Loads and starts Algolia's Insights through react-instantsearch only after a yes to statistics and stops it at a no. Sends "Result Viewed" and "Result Clicked". Keeps for a clicked dish the search it came from in the cookie `mino_algolia_attribution`: 14 days, at most 20 dishes. P26 reads it for the order.
  - **Done when**: Without a yes the script is not even loaded, and withdrawing removes the cookies.

- [ ] **P15-T014** [P] Field with suggestions
  - **Files**: `shop/apps/web/src/features/search/search-suggestions.tsx`, `shop/apps/web/src/features/search/suggestion-list.tsx`, `shop/apps/web/src/features/search/suggestion-groups.ts`, `shop/apps/web/src/features/search/suggestion-groups.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T012, P15-T013
  - **Does**: Combobox with `useSearchBox` and `useHits`: 0.2 seconds pause, at most 8 results in groups, the exact name first, marked letters as safe text, photo, short text, price from the shop, "Alle resultaten bekijken", empty text, waiting rows after 0.15 seconds that fade. Arrow keys, Enter, Escape, "Zoekterm wissen". Works in two ways: under the field, and inside the header's panel.
  - **Done when**: Story 1 can be followed on the local shop with keys and with a screen reader, on a phone above the keyboard.

- [ ] **P15-T015** [P] Header panel and field for other pages
  - **Files**: `shop/apps/web/src/features/search/header-search.tsx`, `shop/apps/web/src/features/search/site-search-field.tsx`, `shop/apps/web/src/features/search/search-data.ts`, `shop/apps/web/src/features/search/index.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T014
  - **Does**: `HeaderSearch` for the place `search` in P05's `slots.tsx`: "Zoek een gerecht", favourites when empty, "Wissen". `SiteSearchField` for the page of a missing address (P23). `search-data.ts` gives prices, drawings and favourites from the cached menu. The script loads when someone comes near the field.
  - **Done when**: Without scripts the form opens the search page, and a page without a search in use loads no search script.

## Group D: Search page

- [ ] **P15-T016** [P] Results
  - **Files**: `shop/apps/web/src/features/search/page/search-screen.tsx`, `shop/apps/web/src/features/search/page/search-section.tsx`, `shop/apps/web/src/features/search/page/search-pages.tsx`, `shop/apps/web/src/features/search/page/search-address.ts`, `shop/apps/web/src/features/search/page/search-address.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T008, P11-T015
  - **Does**: For `/?s=`: number and word, choice of kind with counts when there is more than one, and a part per kind: 15 dishes, packages in a row, 6 articles, 6 pages, each with its own pages. `_site_type` and `_paged` as today. A page whose name is the word comes first. Changing kind or page keeps the rest and moves the focus to the first result.
  - **Done when**: Story 3, scenarios 1 and 2, can be followed on the local shop, and old addresses give the same result.

- [ ] **P15-T017** [P] Opening, start and empty states
  - **Files**: `shop/apps/web/src/features/search/page/search-opening.tsx`, `shop/apps/web/src/features/search/page/search-start.tsx`, `shop/apps/web/src/features/search/page/magnifier.tsx`, `shop/apps/web/src/features/search/page/typed-words.tsx`
  - **Lines**: FR-005, Search that keeps working when Algolia is down
  - **Waits for**: P15-T014, P11-T015
  - **Does**: Large field with suggestions once something is typed, words to try, favourites, all categories with photo and number, and the texts of story 3 and 4. The magnifier shows the kind of dish that is found most, an empty plate with a short shake for nothing. Example words type themselves for at most 5 seconds and stop at the first key, press or scroll.
  - **Done when**: With reduced motion the drawings change at once and no word types itself.

- [ ] **P15-T018** Search page address
  - **Files**: `shop/apps/web/src/app/(site)/zoeken/page.tsx`
  - **Lines**: FR-005
  - **Waits for**: P15-T016, P15-T017
  - **Does**: The page behind `/?s=`, also with an empty word. The lead's `proxy.ts` shows it at that address with a rewrite, so the home page never has to look at the address and can stay in the cache. `/zoeken/` typed by hand goes to `/?s=`. Stays out of Google, and out of the cache when no search answered.
  - **Done when**: `/?s=pizza` shows results and `/` still shows the home page of P23.

## Group E: Flows

- [ ] **P15-T019** [P] Events of this part
  - **Files**: `shop/apps/web/src/features/search/measure-search.ts`, `shop/apps/web/src/features/search/measure-search.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T015
  - **Does**: Sends `search` 1.2 seconds after the last word, from 2 signs, once per word, and `filter_menu` for the kind, with today's content through the shared browser events function. Results use the list name `search_results`.
  - **Done when**: Typing "pizza" gives one event and not five.

- [ ] **P15-T020** [P] Browser tests: searching
  - **Files**: `shop/tests/browser/search/suggestions.spec.ts`, `shop/tests/browser/search/search-page.spec.ts`, `shop/tests/browser/search/everyday-words.spec.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T015, P15-T018
  - **Does**: Stories 1 to 3 on phone and computer, with keys only once, with an invented Algolia that answers from the records of the local shop.
  - **Done when**: Every scenario and every row of story 2 has a test.

- [ ] **P15-T021** [P] Browser tests: down, up to date and private
  - **Files**: `shop/tests/browser/search/algolia-down.spec.ts`, `shop/tests/browser/search/up-to-date.spec.ts`, `shop/tests/browser/search/search-consent.spec.ts`
  - **Lines**: Search that keeps working when Algolia is down, Search refresh, Best-seller order in search, over 90 days
  - **Waits for**: P15-T011, P15-T018
  - **Does**: Stories 4 to 6, with Algolia off, slow and back, a changed dish and page, the two nightly jobs, and what leaves the browser before and after a yes.
  - **Done when**: Every scenario of the three stories has a test.

## What can run side by side

| Moment | Side by side |
| --- | --- |
| Start | T001, T002, T005 |
| Then | T003, T004, then T006, T009, then T007, T010, then T008, T011 |
| After T008 | T012, then T013, then T014, then T015; next to them T016 |
| Then | T017, then T018 |
| Last | T019 to T021 |

T008 goes first through the lead, because P11 needs it for the order page and the menu card (P11-T020, P11-T028). One agent can do this part; a second one can take groups C and D after T008.

## Closing the part

The part is finished when every line above is built, `/?s=` and the header's search can be seen on the local shop next to the current shop on a phone and a computer, and the lead has read and merged it. The tests run in the final round only.
