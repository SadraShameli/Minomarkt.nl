# Implementation Plan: P15 Search

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Date**: 2026-12-26

Nothing here was run. Read on this date: today's code, Medusa's own search packages 2.25.5 in source, and the official documents of Medusa, Algolia, Payload and Base UI (C37).

## Contracts it follows

[store-api.md](../001-nextjs-shop/contracts/store-api.md), "Search" and `GET /search`; [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), `shop.dish.changed` and the jobs `best-sellers` and `refresh-search`; [data-model.md](../001-nextjs-shop/data-model.md), `outside_copy` and `search_word`; [content.md](../001-nextjs-shop/contracts/content.md), cache names; [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), `/?s=`.

## What is used first

| Need | Existing solution | Left for us |
| --- | --- | --- |
| Search | Algolia, `algoliasearch` 5 | Record fields, extra words, synonyms, order |
| Search in the browser | react-instantsearch 7.49.1, its hooks for field, results and settings | Its look, in shadcn |
| Sending dishes | Medusa's workflow and subscriber, with its Algolia guide as the pattern | Our records |
| Search when Algolia is down | Medusa's Search Module with its PostgreSQL provider (`@medusajs/medusa/search-postgres`): parts of the last word, spelling mistakes, weights, filled and kept up to date by Medusa | Index definition, extra words |
| Pages and articles as records | `@payloadcms/plugin-search`: keeps one record per page, removes drafts and deleted ones | Text without blocks that only show dishes |
| Replacing everything at once | `replaceAllObjects` and `saveSynonyms` with `replaceExistingSynonyms` of Algolia's own client | None |

### Why not only one of Medusa's ways

| Way | Finding |
| --- | --- |
| Medusa's PostgreSQL provider alone | It has no synonyms, and its source refuses highlighting ("does not support highlighting"). Good enough when Algolia is down |
| A Search Module provider for Algolia | Medusa's documents now advise this and call the Algolia guide deprecated since 2.21.1. There is no ready provider; the list shows only PostgreSQL and Medusa's own cloud service. An own one must translate every search and manage indexes, while our browser asks Algolia directly. More own code without a gain |
| Medusa's workflow and subscriber | Least code. Chosen, as in store-api.md |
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
| Medusa `workflows/search/` | Words, records, settings, sending, refreshing |
| Medusa `search/dishes.ts` | Index definition for Medusa's own search. Medusa loads this folder itself, so it holds only that |
| Medusa `subscribers/algolia/`, `jobs/best-sellers.ts`, `jobs/refresh-search.ts` | When it runs |
| Medusa `api/store/shop/search/`, `api/rules/search.ts` | Our own search for the site |
| `features/search/server/` | Asking Algolia or the fallback, results for pages |
| `features/search/` | Field, panel, search page, magnifier, clicks |
| `content/plugins/search.ts`, `features/search/content/`, `app/internal/search-pages/` | Payload's search plugin, the page records, and their address for Medusa |
| `app/(site)/zoeken/` | The search page, shown at `/?s=` |

Other parts use only `features/search/index.ts` and `features/search/server/index.ts`.

## The record at Algolia

Same fields and settings as today, so the same words find the same dishes.

| Field | Holds |
| --- | --- |
| `objectID` | Medusa id of dish or package, `page:<id>` for a page or article |
| `group`, `groupTitle` | Kind of result |
| `title`, `dishName`, `titleWords` | Name; only for dishes and packages; parts and other forms of the name |
| `excerpt`, `excerptWords`, `content` | Short text, its extra words, text up to 4000 signs |
| `categories`, `categoryWords` | Categories, ingredients, allergens, diets, tags, topics, and their extra words |
| `url`, `image` | Address and photo |
| `weight` | 2 for dish and package, 1.5 for article, 1 for page |
| `salesRank` | 1 is best sold; counted, never shown |

| Setting | Value |
| --- | --- |
| Where it looks, in order | `dishName`; `title,titleWords`; `categories,categoryWords`; `excerpt,excerptWords`; `content` |
| Order of results | typo, geo, words, filters, attribute, weight, proximity, exact, custom: weight high to low, sales rank low to high |
| Language | Dutch: plurals equal, small words left out |
| Spelling | `min`, not for vegan, veganistisch and halal |
| Nothing found | All words optional |
| Synonyms | One word to one word as `altCorrection1`; the rest is in the extra words |
| Only for filtering or never given out | Kind is a filter; sales rank and extra words are never given out |

**Extra words.** Algolia only finds words from their start, and synonyms do not work on half typed words. So each dish also gets the parts of its long words ("kipshoarma" gives "kip" and "shoarma"), the kind of meat, joined forms ("kipburger"), and synonyms. The 23 groups of equal words, the 4 one-way words and the lists of parts move unchanged from `src/Search`. Our own search uses the same extra words, which gives it synonyms too.

**Allergens are found but never promised.** A search for "gluten" finds dishes that contain it, as today.

**Name of the list.** The name holds the environment and is another one than the old shop's. So test systems never touch the live list, and the old shop keeps its own list before the switch and after going back.

## How a search goes

1. In the browser react-instantsearch asks through one search client of ours. That client asks Algolia; after an error or 2 seconds it calls a Server Action, which asks our own search and gives the answer in Algolia's form.
2. On the server (`searchSite`) the same steps run for the search page, the order page and the menu card. An answer of Algolia is kept for 10 minutes, a fallback answer never.
3. Ids become cards from the menu data of the shop, so price, photo and availability are today's. Unknown ids fall away.
4. Pages in the fallback come from Payload's search collection, dishes and packages from Medusa.

## Keeping it up to date

| Moment | What |
| --- | --- |
| `shop.dish.changed` | Builds the records of those dishes and packages, compares the fingerprint in `outside_copy`, sends or removes. A package follows its dishes |
| Every 5 minutes, job `outside-copies` | Tries again what failed, and compares the pages and articles |
| 04:00 `best-sellers` | Counts sold pieces per dish in orders of the last 90 days that were received and not cancelled, from `order_line_amount`; equal numbers share a rank; sends the records whose rank changed. The rank is counted when needed and stored nowhere else |
| 05:00 `refresh-search` | Settings, synonyms, all records, old ones out. With `replaceAllObjects`, so searches keep working |
| New keys saved | The full refresh starts at once |

The key that may write stays in Medusa. The browser gets only the search key.

## Limits and faults

| What | Handling |
| --- | --- |
| Algolia slow or down while searching | Fallback after 2 seconds |
| Algolia down while sending | Row in `outside_copy` with the error; again after 5 minutes; shown under "Status" |
| Wrong or empty key | No sending, our own search is used, alert to staff once |
| Someone sends very many words | Our own search has a limit per visitor; a word above the length in spec.md gives no question |
| Refresh stops halfway | The old list stays in use, because the new one replaces it in one step |
| A page saved while a refresh runs | The next round of 5 minutes compares again |

## Own code, and why

| Own code | Reason |
| --- | --- |
| Extra words | Algolia has no parts of words in Dutch compounds that fit our dishes, and synonyms need whole words. The lists exist and are tuned to this menu |
| Search client with a fallback | react-instantsearch takes any client; a switch between two sources is not in it |
| Magnifier, typing words | The shop's own movement |

## Contract points this part relies on

Reported to the lead: waiting for P03, P06 and the first group of P11; the setup of Medusa's Search Module with Dutch in `medusa-config.ts`; an address for the page records; an address for search words; the rewrite of `/?s=` in `proxy.ts`; the old parameter `_site_type`.

## Constitution check

- [x] VI: official parts first, own code with its reason above. No library outside research.md.
- [x] III: no visitor in our list of words; nothing measured before a yes.
- [x] IV: price and stock come from the shop only; one list of words for both searches.
- [x] VIII: tests are written in the tasks and not run.
