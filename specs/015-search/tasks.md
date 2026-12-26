# Tasks: P15 Search

**Input**: [spec.md](spec.md), [plan.md](plan.md) | **Rules**: `shop/CLAUDE.md`, [owner-constraints.md](../001-nextjs-shop/owner-constraints.md)

- `[P]`: can run next to the other tasks of its group; no two tasks share a file.
- Every task waits for P02-T001 to T011. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". "Nothing more" means that nothing comes on top.
- Tests are written next to the code and are not run (C6). No task runs a test, lint, format, type check or build.
- "Done when" is judged by reading the code and by looking at the page on the local shop.
- A missing point in a contract stops the task and goes to the lead.

## Group A: What is searched

- [ ] **P15-T001** [P] Words
  - **Files**: `shop/apps/medusa/src/workflows/search/synonyms.ts`, `shop/apps/medusa/src/workflows/search/dish-words.ts`, `shop/apps/medusa/src/workflows/search/dish-words.test.ts`
  - **Lines**: FR-005
  - **Waits for**: nothing more
  - **Does**: Takes over the groups of equal words, the one-way words, the meats, the parts and the kinds of dishes from today's `src/Search/SearchSynonyms.php` and `DishWords.php`, and the rules that split and join words.
  - **Done when**: The test holds the words of story 2 and at least 40 dish names with the extra words the current code gives.

- [ ] **P15-T002** [P] Sales rank
  - **Files**: `shop/apps/medusa/src/workflows/search/sales-rank.ts`, `shop/apps/medusa/src/workflows/search/sales-rank.test.ts`
  - **Lines**: Best-seller order in search, over 90 days
  - **Waits for**: nothing more
  - **Does**: Counts pieces per dish in the last 90 days, in orders that are received, preparing, ready or picked up, dishes in packages included, and per package how often it was sold; equal numbers share a rank; no sales means no rank. It only counts; `count-sales-rank` (T011) writes.
  - **Done when**: The test covers equal numbers, a cancelled order, an unpaid order, a package and the edge of 90 days in Dutch time.

- [ ] **P15-T003** [P] Documents of dishes and packages
  - **Files**: `shop/apps/medusa/src/workflows/search/dish-document.ts`, `shop/apps/medusa/src/workflows/search/dish-document.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T001, P11-T002
  - **Does**: Builds the document of plan.md from a dish or package, one shape for both lists, with the stored `sales_rank`. The parts of long words go only into the document for our own search; at Algolia the dictionary does that. Says for each id whether it may be found: drafts, hidden and deleted dishes may not; dishes that are off may.
  - **Done when**: Every field of the table is filled as today, and the test compares whole documents of a dish, a drink and a package.

- [ ] **P15-T004** [P] Provider for Algolia, with settings and synonyms
  - **Files**: `shop/apps/medusa/src/modules/algolia/index.ts`, `shop/apps/medusa/src/modules/algolia/service.ts`, `shop/apps/medusa/src/modules/algolia/service.test.ts`, `shop/apps/medusa/src/workflows/search/index-settings.ts`, `shop/apps/medusa/src/workflows/search/index-settings.test.ts`, `shop/apps/medusa/src/workflows/search/compounds.ts`
  - **Lines**: FR-005, Search refresh
  - **Waits for**: P15-T001
  - **Does**: The provider of plan.md on Medusa's `AbstractSearchProviderService`, by the official guide: `upsertIndex`, `upsertDocuments`, `deleteDocuments`, `clearIndex`, `deleteIndex`, `listIndexes`, `search` and `waitForTask`. `mayLeave` and `readKey` at each call; without a key or when search is off it answers "succeeded" and sends nothing. `index-settings.ts` holds the settings, with `decompoundedAttributes` for Dutch, and `altCorrection1` synonyms for `provider_options.algolia`. `compounds.ts` turns the parts of T001 into entries of Algolia's dictionary `compounds`, and holds the function that takes them out again; `upsertIndex` writes them by the rules of plan.md, "Compound words". The lines for `medusa-config.ts` go to the lead (L009).
  - **Done when**: The settings equal today's, plus the splitting of words; each part of an entry stands in its word; an entry that is not ours is never changed; the test runs each function against an invented Algolia, also slow, refusing and without a key; a delete by something else than ids is refused; a list without our name in front is never touched.

- [ ] **P15-T005** [P] Records of pages and articles
  - **Files**: `shop/apps/web/src/content/plugins/search.ts`, `shop/apps/web/src/features/search/content/page-records.ts`, `shop/apps/web/src/features/search/content/page-records.test.ts`, `shop/apps/web/src/app/internal/search-pages/route.ts`
  - **Lines**: FR-005
  - **Waits for**: P06-T017
  - **Does**: Settings for `@payloadcms/plugin-search` with pages and articles, their short text, plain text without blocks that only show dishes, topic, photo, weight and the moment of the last change. Drafts, planned pages, pages with a password and the pages for cart, checkout and account stay out. `page-records.ts` gives all records, and `GET /internal/search-pages` hands them to Medusa with the header `x-site-key`.
  - **Done when**: A page that is unpublished is out of the collection, P06's list maker finds the plugin by itself, and without the key the address answers 404.

- [ ] **P15-T006** [P] The two lists, and our own search
  - **Files**: `shop/apps/medusa/src/search/site.ts`, `shop/apps/medusa/src/search/dishes.ts`, `shop/apps/medusa/src/workflows/search/fill-list.ts`, `shop/apps/medusa/src/workflows/search/fill-list.test.ts`, `shop/apps/medusa/src/workflows/search/read-search-list.ts`, `shop/apps/medusa/src/workflows/search/read-search-list.test.ts`, `shop/apps/medusa/src/workflows/search/search-shop.ts`, `shop/apps/medusa/src/workflows/search/search-shop.test.ts`
  - **Lines**: FR-005, Search that keeps working when Algolia is down, Search refresh
  - **Waits for**: P15-T003, P15-T004
  - **Does**: `defineSearchIndex` for `site` with the provider `algolia` and for `dishes` with `search-postgres`, both with `shop.dish.changed` in `events`, weights in the same order and the extra words as fields. `fill-list.ts` has `consume` and `seed` by the table "What `seed` gives", with the stop at too few documents; the pages come from `page-documents.ts` (T010), by its path. `readSearchList` gives the name of the Algolia list in use, from `provider_metadata.index`, kept for 60 seconds. `search-shop.ts` asks `dishes` through the Search Module and gives ids in order: all words first, any word when nothing is found, no guess for vegan, veganistisch and halal.
  - **Done when**: Each word of story 2 finds its dishes in the test without Algolia, except what is written there as a known difference; the tests cover a changed, hidden and deleted dish, a package whose dish changed, and with `since` a renamed category, tag, term and choice while the dish itself did not change, a full rebuild that was stopped and goes on, too few documents, and the name of the list after a rebuild.

- [ ] **P15-T007** [P] Address of our own search
  - **Files**: `shop/apps/medusa/src/api/store/shop/search/route.ts`, `shop/apps/medusa/src/api/store/shop/search/words/route.ts`, `shop/apps/medusa/src/api/rules/search.ts`
  - **Lines**: Search that keeps working when Algolia is down
  - **Waits for**: P15-T006, P03-T005, P03-T010
  - **Does**: `GET /search` with word and kind, lengths of spec.md, the limit "Own search", and ids with the fields the panel shows. `POST /search/words`, with the same limit, adds a word of the search page to `search_word`: day, words in small letters, number of results, times.
  - **Done when**: No visitor, address or cookie is stored with a word, and a word that looks like an email address or phone number is not stored.

- [ ] **P15-T008** Searching on the server
  - **Files**: `shop/apps/web/src/features/search/server/index.ts`, `shop/apps/web/src/features/search/server/search-site.ts`, `shop/apps/web/src/features/search/server/search-algolia.ts`, `shop/apps/web/src/features/search/server/search-fallback.ts`, `shop/apps/web/src/features/search/server/search-site.test.ts`
  - **Lines**: FR-005, Search that keeps working when Algolia is down
  - **Waits for**: P15-T004, P15-T005, P15-T007, P06-T016
  - **Does**: `searchSite(word, kinds)` asks Algolia for at most 2 seconds, in the list that `GET /settings` names, then our own search together with Payload's search collection, and gives ids per kind or "no answer". Sends the word of the search page to our own list. Used by the search page and, through this door, by P11 and P23.
  - **Done when**: The test covers an error, a slow answer, a list that is gone, both failing, search switched off, and Algolia coming back; signs without letters send no question.

## Group B: Keeping it up to date

- [ ] **P15-T009** [P] Trying again, and new keys
  - **Files**: `shop/apps/medusa/src/outside-copies/algolia.ts`, `shop/apps/medusa/src/outside-copies/algolia.test.ts`, `shop/apps/medusa/src/subscribers/algolia/settings-changed.ts`, `shop/apps/medusa/src/subscribers/algolia/settings-changed.test.ts`
  - **Lines**: FR-005, Search refresh
  - **Waits for**: P15-T010, P15-T011, P04-T007, P04-T009
  - **Does**: The file of the service `algolia` for P04's job `outside-copies`, with `defineOutsideCopy`: every 5 minutes, without end, a partial `reindex` of `site` with `since` set to the moment at which the last good turn began, kept in the row `site` of `outside_copy`. When there is no list in use yet, or the row `site:full` holds an error, it starts `refresh-search` instead. It does not read Medusa's own state of the list, which is "error" after a failed partial turn too. The subscriber starts `refresh-search` at `shop.settings.changed` when search goes on or the application or a key changes. A key that Algolia refuses, or a used up credit, gives the alert `keys_unreadable`, once a day.
  - **Done when**: A dish that Algolia did not take is there after the next turn; a turn that failed is taken along by the one after it; an outage of an hour starts no full rebuild; other settings start nothing; one key fault gives one alert a day.

- [ ] **P15-T010** [P] Pages in the list
  - **Files**: `shop/apps/medusa/src/workflows/search/page-documents.ts`, `shop/apps/medusa/src/workflows/search/page-documents.test.ts`
  - **Lines**: FR-005, Search refresh
  - **Waits for**: P15-T005, P15-T006
  - **Does**: Reads the page records from `GET /internal/search-pages` inside the server's network and turns them into documents of `site` for `seed`: all of them for a full rebuild, the changed ones and a `delete` for each page that is gone for a partial one.
  - **Done when**: A changed page is found within 5 minutes; when the site gives no answer a full rebuild stops and a partial one deletes no page.

- [ ] **P15-T011** [P] Rebuilding and best sellers every night
  - **Files**: `shop/apps/medusa/src/jobs/best-sellers.ts`, `shop/apps/medusa/src/jobs/refresh-search.ts`, `shop/apps/medusa/src/workflows/search/refresh-search.ts`, `shop/apps/medusa/src/workflows/search/refresh-search.test.ts`, `shop/apps/medusa/src/workflows/search/count-sales-rank.ts`, `shop/apps/medusa/src/workflows/search/count-sales-rank.test.ts`
  - **Lines**: Best-seller order in search, over 90 days, Search refresh
  - **Waits for**: P15-T002, P15-T006, P15-T010
  - **Does**: `count-sales-rank` at 04:00 writes `sales_rank` of `dish_details` and `package_details` and sends no event. `refresh-search` at 05:00 starts Medusa's `reindex` for both lists, one after the other, and waits for it, and notes the outcome in the row `site:full` of `outside_copy`. When `seed` stopped because of too few documents, it raises `search_refresh_refused`; any other error makes the job fail as usual. Both jobs are made with `defineJob` of P04, once per day, also when missed, within one hour. P28 starts the same workflow by hand.
  - **Done when**: A stop halfway leaves the old list in use, and the test covers a missed job, a double start, an empty answer of the shop, a site without an answer, and new ranks that come into both lists.

## Group C: In the browser

- [ ] **P15-T012** [P] Search client
  - **Files**: `shop/apps/web/src/features/search/search-client.ts`, `shop/apps/web/src/features/search/search-client.test.ts`, `shop/apps/web/src/features/search/fallback-action.ts`
  - **Lines**: FR-005, Search that keeps working when Algolia is down
  - **Waits for**: P15-T008
  - **Does**: One stable client for react-instantsearch on `algoliasearch/lite` with the search-only key and the name of the list, both from `GET /settings` through the server. After an error or 2 seconds it asks the Server Action and turns the answer into Algolia's form. A list that is gone counts as an error, and then the settings are read again. Without a yes to statistics it sends `analytics: false` and `clickAnalytics: false` and no visitor number.
  - **Done when**: The test covers the switch to the fallback and back, and shows that no counting is asked before a yes.

- [ ] **P15-T013** [P] Clicks after a yes
  - **Files**: `shop/apps/web/src/features/search/search-clicks.ts`, `shop/apps/web/src/features/search/search-clicks.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T012, P26-T005, P26-T011
  - **Does**: Loads and starts Algolia's Insights through react-instantsearch only after a yes to statistics and stops it at a no. Sends "Result Viewed" and "Result Clicked". The answer whether it may measure, the visitor token and the place to keep a click come from `algoliaMeasuring` of P26, which owns the cookies `_ALGOLIA` and `mino_algolia_attribution`; this part writes no cookie.
  - **Done when**: Without a yes the script is not even loaded, a click is handed to P26 with its search and place, and after withdrawing nothing is sent any more.

- [ ] **P15-T014** [P] Field with suggestions
  - **Files**: `shop/apps/web/src/features/search/search-suggestions.tsx`, `shop/apps/web/src/features/search/suggestion-list.tsx`, `shop/apps/web/src/features/search/suggestion-groups.ts`, `shop/apps/web/src/features/search/suggestion-groups.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T012, P15-T013, P05-T006, P05-T011
  - **Does**: Combobox with `useSearchBox` and `useHits`: 0.2 seconds pause, at most 8 results in groups, the exact name first, marked letters as safe text, photo, short text with `ShortText` and names with `unbroken` of P05-T004, price from the shop, "Alle resultaten bekijken", empty text, waiting rows after 0.15 seconds that fade. Empty text in the header: "Geen gerechten gevonden. Probeer een ander woord, zoals döner of pizza."; on the search page and the page of a missing address: "Geen resultaten gevonden. Probeer een ander woord, zoals döner of pizza." Arrow keys, Enter, Escape, "Zoekterm wissen". Works in two ways: under the field, and inside the header's panel.
  - **Done when**: Story 1 can be followed on the local shop with keys and with a screen reader, on a phone above the keyboard.

- [ ] **P15-T015** [P] Header panel and field for other pages
  - **Files**: `shop/apps/web/src/features/search/header-search.tsx`, `shop/apps/web/src/features/search/site-search-field.tsx`, `shop/apps/web/src/features/search/search-data.ts`, `shop/apps/web/src/features/search/index.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T014, P05-T010, P05-T024
  - **Does**: `HeaderSearch` for the place `search` in P05's `slots.tsx`: "Zoek een gerecht", favourites when empty, "Wissen". `SiteSearchField` for the page of a missing address (P23). `search-data.ts` gives prices, drawings and favourites from the cached menu. The script loads when someone comes near the field; when it cannot be loaded, `showMissingPart` of P05 says so and the form still opens the search page. `search-data.ts` also gives the categories with the card "Pakketten" for P23.
  - **Done when**: Without scripts the form opens the search page, and a page without a search in use loads no search script.

## Group D: Search page

- [ ] **P15-T016** [P] Results
  - **Files**: `shop/apps/web/src/features/search/page/search-screen.tsx`, `shop/apps/web/src/features/search/page/search-section.tsx`, `shop/apps/web/src/features/search/page/search-pages.tsx`, `shop/apps/web/src/features/search/page/search-address.ts`, `shop/apps/web/src/features/search/page/search-address.test.ts`
  - **Lines**: FR-005
  - **Waits for**: P15-T008, P11-T015
  - **Does**: For `/?s=`: number and word, choice of kind with counts when there is more than one, and a part per kind: 15 dishes, packages in a row, 6 articles, 6 pages, each with its own pages. In rows of four the first and last row are filled with the neighbouring dishes of the page before and after, as today, so no row is half empty. `_site_type` and `_paged` as today. A page whose name is the word comes first. Changing kind or page keeps the rest and moves the focus to the first result.
  - **Done when**: Story 3, scenarios 1 and 2, can be followed on the local shop, and old addresses give the same result.

- [ ] **P15-T017** [P] Opening, start and empty states
  - **Files**: `shop/apps/web/src/features/search/page/search-opening.tsx`, `shop/apps/web/src/features/search/page/search-start.tsx`, `shop/apps/web/src/features/search/page/magnifier.tsx`, `shop/apps/web/src/features/search/page/typed-words.tsx`
  - **Lines**: FR-005, Search that keeps working when Algolia is down
  - **Waits for**: P15-T014, P11-T015
  - **Does**: Large field with suggestions once something is typed, words to try, favourites, all categories with photo and number, after them a card "Pakketten" with the photo of the first package that has one and "12 pakketten", not shown without packages, and the texts of story 3 and 4. The magnifier shows the kind of dish that is found most, an empty plate with a short shake for nothing. Example words type themselves for at most 5 seconds and stop at the first key, press or scroll.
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
  - **Waits for**: P15-T015, P26-T001, P26-T002
  - **Does**: Sends `search` 1.2 seconds after the last word, from 2 signs, once per word, and `filter_menu` for the kind, with today's content through the functions of `features/measuring` (P26). Results use the list name `search_results`.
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
  - **Waits for**: P15-T009, P15-T011, P15-T018
  - **Does**: Stories 4 to 6, with Algolia off, slow and back, a changed dish and page, a change that Algolia did not take, the two nightly jobs, a rebuild with too few documents, new keys, and what leaves the browser before and after a yes.
  - **Done when**: Every scenario of the three stories has a test.

## What can run side by side

| Moment | Side by side |
| --- | --- |
| Start | T001, T002, T005 |
| Then | T003, T004, then T006, then T007 and T010, then T008 and T011, then T009 |
| After T008 | T012, then T013, then T014, then T015; next to them T016 |
| Then | T017, then T018 |
| Last | T019 to T021 |

T008 goes first through the lead, because P11 needs it for the order page and the menu card (P11-T020, P11-T028). One agent can do this part; a second one can take groups C and D after T008.

## Closing the part

The part is finished when every line above is built, `/?s=` and the header's search can be seen on the local shop next to the current shop on a phone and a computer, and the lead has read and merged it. The tests run in the final round only.
