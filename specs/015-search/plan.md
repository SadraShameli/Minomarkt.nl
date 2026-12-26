# Implementation Plan: P15 Search

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Date**: 2026-12-26

Nothing here was run. Read on this date: today's code, Medusa's own search packages 2.25.5 in source, Medusa's guide [How to Create a Search Module Provider](https://docs.medusajs.com/resources/references/search/provider), and the official documents of Algolia, Payload and Base UI (C37).

## Contracts it follows

[store-api.md](../001-nextjs-shop/contracts/store-api.md), "Search", `GET /search` and `POST /search/words`; [workflows.md](../001-nextjs-shop/contracts/workflows.md), `refresh-search` and `count-sales-rank`; [between-parts.md](../001-nextjs-shop/contracts/between-parts.md), `readSearchList`, `searchSite`, `GET /internal/search-pages` and `defineOutsideCopy`; [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), `shop.dish.changed`, `shop.settings.changed` and the jobs `best-sellers`, `refresh-search` and `outside-copies`; [data-model.md](../001-nextjs-shop/data-model.md), `sales_rank`, `outside_copy` and `search_word`; [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), `/?s=`.

## What is used first

| Need | Existing solution | Left for us |
| --- | --- | --- |
| Keeping both lists up to date | Medusa's Search Module: starts at events, fills a new list next to the old one, changes over at once, keeps the old one when filling fails | Two definitions with our documents |
| Algolia behind that module | Medusa's `AbstractSearchProviderService`, by its official guide, and `algoliasearch` 5 | The provider: eight small functions |
| Search in the browser | react-instantsearch 7.57.0, the newest of version 7 (14 December 2026). Version 8 came out on the same day and is left alone: too young (C3). Its hooks for field, results and settings | Its look, in shadcn |
| Search when Algolia is down | The same module with Medusa's own PostgreSQL provider (`@medusajs/medusa/search-postgres`), in Dutch: parts of the last word, spelling mistakes, weights | Extra words |
| Pages and articles as records | `@payloadcms/plugin-search`: keeps one record per page, removes drafts and deleted ones | Text without blocks that only show dishes |

### Why a provider

| Way | Finding |
| --- | --- |
| **An own Search Module provider for Algolia** | Chosen. Medusa's documents advise it, there is an official guide, and no ready one exists: the list has only PostgreSQL and Medusa's own cloud service. Synonyms, parts of words and best-seller order all fit in it ([research.md](../001-nextjs-shop/research.md), "Algolia through the Search Module") |
| Medusa's Algolia guide with an own subscriber | Deprecated since 2.21.1. We would build comparing, sending, refreshing and changing over ourselves |
| Medusa's PostgreSQL provider alone | No synonyms, and its source refuses highlighting. Good enough when Algolia is down |
| `@medusajs/instantsearch-adapter` | Sends every search through Medusa's `/store/search`, which is closed in our contract |

## Screens and shadcn

| Screen or piece | First choice from shadcn | Own component, with reason |
| --- | --- | --- |
| Field with suggestions | Combobox with Input Group, groups and an empty state. Own filtering is off (`filter={null}`), items are links | None |
| Panel in the header | Same Combobox, shown inside the panel of the header (`inline`) | None |
| Waiting | Skeleton rows after 0.15 seconds | None |
| Kinds on the search page | Toggle Group look on links | None |
| Results | Cards and rows of P11; Item for pages; Pagination | None |
| Nothing found, search fails | Empty | None |
| Words to try, categories | Badge as link; Item with photo | None |
| Magnifier with a dish | None | The shop's own drawing: it follows what is found |
| Example words that type themselves | None | Movement of this shop; the placeholder stays readable for screen readers. It stops within 5 seconds (WCAG 2.2.2), where the current shop goes on, and is still with reduced motion |

Command was looked at too: shadcn builds it on `cmdk`, a second system next to Base UI. Combobox does the same.

## Files

Web files are under `shop/apps/web/src/`, Medusa files under `shop/apps/medusa/src/`.

| Folder | Holds |
| --- | --- |
| Medusa `modules/algolia/` | The provider |
| Medusa `search/site.ts`, `search/dishes.ts` | The two definitions. Medusa loads this folder itself, so it holds only these |
| Medusa `workflows/search/` | Words, documents, settings, filling, reading the name of the list, rebuilding, counting sales |
| Medusa `outside-copies/algolia.ts`, `subscribers/algolia/settings-changed.ts`, `jobs/best-sellers.ts`, `jobs/refresh-search.ts` | When something is tried again or rebuilt |
| Medusa `api/store/shop/search/`, `api/rules/search.ts` | Our own search for the site |
| `features/search/server/` | Asking Algolia or the fallback, results for pages |
| `features/search/` | Field, panel, search page, magnifier, clicks |
| `content/plugins/search.ts`, `features/search/content/`, `app/internal/search-pages/` | Payload's search plugin, the page records, and their address for Medusa |
| `app/(site)/zoeken/` | The search page, shown at `/?s=` |

Other parts use only `features/search/index.ts` and `features/search/server/index.ts`.

`medusa-config.ts` is the lead's (L009). This part hands over the lines: the Search Module with both providers, Dutch for PostgreSQL, and `index_prefix` with the environment.

## The two lists

| | `site` | `dishes` |
| --- | --- | --- |
| Provider | `algolia` | `search-postgres` |
| Holds | Dishes, packages, pages and articles | Dishes and packages |
| `events` | `shop.dish.changed` | `shop.dish.changed` |
| `seed` | Own one: dishes and packages from Medusa, pages and articles from `GET /internal/search-pages` | Own one: dishes and packages |
| Asked by | Browser and site, straight at Algolia | `GET /search`, through the Search Module |

### The provider

By the guide, in `modules/algolia/`, with `static identifier = "algolia"`.

| Function | Does at Algolia |
| --- | --- |
| `upsertIndex` | Sets the settings and replaces all synonyms, both from `settings.provider_options.algolia` of the definition |
| `upsertDocuments` | Saves the documents, with their `id` as `objectID` |
| `deleteDocuments` | Deletes by id. Another filter is refused with an error, as the guide asks: nothing of us uses one |
| `clearIndex`, `deleteIndex` | Empties a list; removes an old version |
| `listIndexes` | The lists with our name in front, with their number of records |
| `search` | Asks the list `index.physical_name` and returns that name in `provider_metadata.index` |
| `waitForTask` | Waits until Algolia has done a write, because it takes writes first and does them later. Without this, Medusa would change over to a list that is not full yet |

It asks `mayLeave` and reads the keys with `readKey` at each call, so new keys count without a restart. Without a key, when search is off, or when `mayLeave` says no, it sends nothing: a write answers "succeeded", a search gives nothing found with the name of the list, and `listIndexes` gives none.

## The record at Algolia

Same fields and settings as today, so the same words find the same dishes. A change of settings or synonyms in the code changes the definition, and then Medusa builds a new list by itself.

| Field | Holds |
| --- | --- |
| `id`, at Algolia `objectID` | Medusa id of dish or package, `page:<id>` for a page or article |
| `group`, `groupTitle` | Kind of result |
| `title`, `dishName`, `titleWords` | Name; only for dishes and packages; parts and other forms of the name |
| `excerpt`, `excerptWords`, `content` | Short text, its extra words, text up to 4000 signs |
| `categories`, `categoryWords` | Categories, ingredients, allergens, diets, tags, topics, and their extra words |
| `url`, `image` | Address and photo |
| `weight` | 2 for dish and package, 1.5 for article, 1 for page |
| `salesRank` | From `sales_rank` of `dish_details` and `package_details`. 1 is best sold; never shown |

| Setting | Value |
| --- | --- |
| Where it looks, in order | `dishName`; `title,titleWords`; `categories,categoryWords`; `excerpt,excerptWords`; `content` |
| Order of results | typo, geo, words, filters, attribute, weight, proximity, exact, custom: weight high to low, sales rank low to high |
| Language | Dutch: plurals equal, small words left out |
| Compound words | `decompoundedAttributes: { nl: ["dishName", "title", "excerpt", "categories"] }`: Algolia splits Dutch compound words by itself, in records and in what is typed. Each name in it also stands in the attributes above, as Algolia asks |
| Spelling | `min`, not for vegan, veganistisch and halal |
| Nothing found | All words optional |
| Synonyms | One word to one word as `altCorrection1`; the rest is in the extra words |
| Only for filtering or never given out | Kind is a filter; sales rank and extra words are never given out |

**Compound words.** Algolia finds words from their start. For the parts inside a word it has a Dutch dictionary of its own, and `compounds` entries for the words of our menu that are not in it, such as "kipshoarma" = "kip" + "shoarma". A part must stand in the word itself, and an entry with only the word itself prevents a wrong split. **One dictionary counts for every list of the same Algolia account** ([guide](https://www.algolia.com/doc/guides/managing-results/optimize-search-results/handling-natural-languages-nlp/how-to/customize-segmentation)), also for the list of the old shop. So:

| | |
| --- | --- |
| Who writes it | Only `upsertIndex` of our provider, only in the mode `live`, with `saveObjects` on the dictionary `compounds`; every entry has an `objectID` that starts with `mino-`. Entries of ours that are not in the code any more are removed; others are never touched |
| Test systems | Use an Algolia account of their own and never write the dictionary: there only Algolia's own splitting and the parts in the record count |
| Way back | The old shop reads its own list, which does not ask for splitting in its records. A command of P28, `search forget-compounds`, takes our entries out if the old shop finds something else than before |

**Extra words.** What the dictionary cannot do, stays in the record: joined forms of words that stand apart ("kipburger" for a burger with chicken), the kind of meat, and synonyms, which do not work on half typed words. The documents of both lists also hold the parts of long words, as today: our own search on PostgreSQL knows no compound words at all, and the dictionary does not hold every word. The 23 groups of equal words, the 4 one-way words and the lists of parts move unchanged from `src/Search`. Our own search uses the same extra words, which gives it synonyms too.

**Allergens are found but never promised.** A search for "gluten" finds dishes that contain it, as today.

**Name of the list.** Medusa makes it: the name in front (the environment, never the old shop's), then `site`, then the version, such as `_v3`. So test systems never touch the live list, and the old shop keeps its own list before the switch and after going back. The name changes with every full rebuild, so nobody writes it down: `readSearchList` asks the Search Module for it, keeps it 60 seconds, and `GET /settings` gives it to the site. Medusa keeps the version before until the next build, so a page that is open keeps working.

## How a search goes

1. In the browser react-instantsearch asks through one search client of ours, with the name of the list from the settings. That client asks Algolia; after an error or 2 seconds it calls a Server Action, which asks our own search and gives the answer in Algolia's form.
2. On the server (`searchSite`) the same steps run for the search page, the order page and the menu card, through Algolia's own client and not through Medusa. An answer of Algolia is kept for 10 minutes per name of the list, a fallback answer never.
3. Ids become cards from the menu data of the shop, so price, photo and availability are today's. Unknown ids fall away.
4. Pages in the fallback come from Payload's search collection, dishes and packages from Medusa.

## Keeping it up to date

| Moment | What |
| --- | --- |
| `shop.dish.changed` | Medusa calls `consume` of both definitions. It gives the new documents of those dishes and packages, and a `delete` for each that may no longer be found. A package follows its dishes |
| Every 5 minutes, job `outside-copies` (P04) with our file `algolia.ts` | A partial rebuild of `site` since the last good turn, which stands in `outside_copy`. So what Algolia did not take is sent again, and changed pages and articles come in |
| 04:00 `best-sellers` | `count-sales-rank`: sold pieces per dish, and packages sold, in orders of the last 90 days that were received and not cancelled, from `order_line_amount`; equal numbers share a rank. Writes `sales_rank`. It sends nothing: the rebuild of 05:00 takes the new ranks along |
| 05:00 `refresh-search` | A full rebuild of both lists through Medusa's own `reindex`, with settings and synonyms. Searches keep working on the old list until the new one is full |
| `shop.settings.changed` with search switched on, another application or another key | `refresh-search` at once, because nothing was sent before |

### Which rounds went well

Medusa sets a list to "error" after a failed partial rebuild as well as after a failed full one (read in `failSync`, `seeding.js`), so that state cannot tell them apart. We keep two rows in `outside_copy` under the service `algolia`, both written by `sendOutsideCopy` of P04 with our file `outside-copies/algolia.ts`: `site` with the moment at which the last good partial round began, and `site:full` with the last full rebuild and its error. **Everyone who wants a full rebuild calls `sendOutsideCopy(scope, algolia, FULL_REBUILD)`**: the job of 05:00, the subscriber and the command of P28. After an error in `site:full` the job `outside-copies` tries it again every 5 minutes. A partial round starts a full rebuild only when no list is in use at all; an outage of Algolia during a partial round never does. A rebuild that was refused because of too few documents is not tried again before 05:00.

"Changed since then" is found by comparing: `seed` makes every document again, reads what the list in use holds, and gives only the documents of which a shown or searched field differs, and a `delete` for each that is gone. So a renamed category, a removed tag or a lost link that Algolia missed is sent again, whatever its cause, and no moments of ten tables have to be compared. The extra words follow from those fields. A new sales rank alone comes along at 05:00.

### What `seed` gives

Read in `seeding.js` of `@medusajs/search`: Medusa calls `seed` for a full rebuild, once more for what changed meanwhile, and for a partial one. For the last two it passes the moment as `catchup.since`, also when `reindex` was called with `since`.

| Call | Gives |
| --- | --- |
| Full | Every document, sorted by id, going on after `last_key` when an earlier run stopped. First it counts: fewer than half of what the list in use holds, while that list has 20 or more, stops it with an error. What the list in use holds comes from the Search Module, through Medusa's own container |
| `catchup.since` | Documents of dishes, packages, pages and articles that differ from what the list in use holds, and a `delete` for each id in it that may no longer be found. A list of more than 1000 documents stops it with an error |
| `filters` | The named dishes and packages |
| The site gives no answer | Full: stops with an error, so the old list with its pages stays. Partial: goes on with dishes and packages, and deletes no page |

Medusa waits for `reindex` and passes the error on. So `refresh-search` catches a stop because of too few documents and raises `search_refresh_refused`; `seed` itself cannot raise an alert.

The key that may write stays in Medusa. The browser gets only the search key.

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `search/_opening.scss`, `_magnifier.scss`, `_start.scss`, `_notice.scss` | P15-T017 |
| `search/_section.scss`, `_pages.scss` | P15-T016 |
| `search/_form.scss` | P15-T018 |
| `shared/_search-tips.scss`, `components/_search-field.scss`, and the search panel in `layout/_header-bar.scss` | P15-T014, T015. While the list below a field is open, the order bar is away |

## Limits and faults

| What | Handling |
| --- | --- |
| Algolia slow or down while searching | Fallback after 2 seconds |
| Algolia down while sending | The old document stays. The job `outside-copies` tries again after 5 minutes, without end; the error is in `outside_copy` and shows under "Status" |
| Wrong or empty key, or the credit is used up | Our own search is used. The alert `keys_unreadable`, once a day |
| The name of the list is no longer there, on a page that was open for more than a day | Counts as an error of Algolia: the fallback answers, and the page asks the settings again |
| The script of the search cannot be loaded | `showMissingPart` of P05, and the form opens the search page |
| Someone sends very many words | The limit "Own search", 300 in 1 hour per visitor; a word above the length in spec.md gives no question |
| A rebuild stops halfway | The old list stays in use, because Medusa changes over only when the new one is full. The next one starts again |
| A rebuild finds far fewer documents than the list holds | It stops, the old list stays, alert `search_refresh_refused` |
| Something is saved while a rebuild runs | Medusa's second call of `seed` takes it along; for pages the next round of 5 minutes too |

## Own code, and why

| Own code | Reason |
| --- | --- |
| Provider for Algolia | Medusa has an official way to write one and none is ready ("Why a provider") |
| `seed` and `consume` | Medusa's helpers `graphSeed` and `graphConsume` read plain fields. Ours add words, packages, and pages of another program |
| Extra words | Parts of compound words at Algolia come from Algolia itself. Own are only joined forms, kinds of meat and synonyms for half typed words, and the parts of long words for both lists. The lists exist and are tuned to this menu |
| Search client with a fallback | react-instantsearch takes any client; a switch between two sources is not in it |
| Magnifier, typing words | The shop's own movement |

## Where the contracts settle it

| Subject | Contract |
| --- | --- |
| Both lists, their providers, the event, the name in front, the keys, the full and partial rebuild | store-api.md, "Search" |
| The lines for `medusa-config.ts` | tasks.md of the lead, L009 |
| `GET /internal/search-pages` and `readSearchList` | between-parts.md |
| `POST /search/words`, the limit "Own search" | store-api.md |
| `/?s=` shown by a rewrite to `/zoeken/`, and `_site_type` | machine-addresses.md; the lead places the rewrite (L010) |
| The cookies `_ALGOLIA` and `mino_algolia_attribution` belong to P26 | store-api.md, "Cookies of the shop's address" |
| The order at Algolia is sent by P26 (`send-algolia-order`) | workflows.md, "Reports, Google and statistics" |

## Constitution check

- [x] VI: official parts first, own code with its reason above. No library outside research.md.
- [x] III: no visitor in our list of words; nothing measured before a yes.
- [x] IV: price and stock come from the shop only; one list of words for both searches.
- [x] VIII: tests are written in the tasks and not run.
