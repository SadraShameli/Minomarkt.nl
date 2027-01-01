# P15 Search

This file says what the part does and which states it has. It points to the overall spec and changes no rule of it.

## What it does

**For customers:** find a dish, package, article or page with everyday words, parts of words, other names and spelling mistakes: in the header, on the search page, on the page for a missing address, on the order page and on the menu card.

**For staff:** nothing to do. Changes to dishes and pages reach the search by themselves, and the best-selling dishes come first.

## Scenarios

### Story 1: Find a dish while typing (P1)

1. **Given** the header, **When** the search panel opens without a word, **Then** it shows the favourite dishes of the home page.
2. **Given** a typed word, **When** the visitor pauses for 0.2 seconds, **Then** at most 8 results show in groups "Gerechten", "Pakketten", "Kennisbank" and "Pagina's", with photo, name with the found letters marked, short text and price.
3. **Given** results, **When** the visitor uses the arrow keys and Enter, **Then** the marked result opens. Without a marked one, Enter opens the search page.
4. **Given** a word that is exactly the name of a page, such as "catering", **When** it is typed, **Then** the group of that page comes first.
5. **Given** quick typing, **When** an older answer comes later, **Then** it is ignored.
6. **Given** no result, **When** the panel shows, **Then** it says "Geen gerechten gevonden. Probeer een ander woord, zoals döner of pizza."
7. **Given** results, **When** "Alle resultaten bekijken" is pressed, **Then** the search page opens with that word.
8. **Given** an open list below a field, **When** Escape is pressed, **Then** the list closes and the word stays. In the header Escape closes the whole panel and the focus goes back to its button.
9. **Given** a screen reader, **When** the results change, **Then** it hears their number once typing stopped, "8 resultaten", or the sentence of 6, and per result its name, group and price. While the list waits it says nothing.

### Story 2: Everyday words (P1)

| Typed                      | Finds                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| shoarma, sjoarma, shawarma | Dishes with shoarma, also "Kipshoarma"                                                                                    |
| spicy, pikant              | Dishes with "Pittig"                                                                                                      |
| friet, frietjes, patatje   | Patat                                                                                                                     |
| lahmacun                   | Turkse pizza                                                                                                              |
| kebab                      | Döner                                                                                                                     |
| vis                        | Tonijn, garnalen, mosselen, ansjovis                                                                                      |
| kipburger                  | A burger with chicken, also when its name says "burger" and "kip" apart                                                   |
| kapsaln                    | Kapsalon                                                                                                                  |
| vegan, veganistisch, halal | Only that exact word: no guess by spelling, because a wrong guess would promise something about the food that is not true |
| pizza met kip              | Both words count, "met" does not                                                                                          |

### Story 3: Search page (P2)

1. **Given** `/zoeken/?zoek=pizza`, **When** it opens, **Then** it says "24 resultaten voor “pizza”" and shows a part per kind: dishes as cards, packages in a row, articles and pages.
2. **Given** more than one kind, **When** one is chosen, **Then** only that kind shows, with its pages, and the address remembers it.
3. **Given** no word, **When** the page opens, **Then** it asks "Waar ben je naar op zoek?", with four words to try, favourites and all categories. The field types example words by itself, for at most 5 seconds and until the visitor does something.
4. **Given** no result, **When** the page opens, **Then** it says "Geen resultaten voor “...”", "Probeer een ander zoekwoord", with favourites and categories.
5. **Given** a visitor without scripts, **When** they send the form, **Then** the page works the same, without suggestions.

### Story 4: Algolia is down (P1)

1. **Given** Algolia gives an error or no answer in 2 seconds, **When** someone searches, **Then** our own search answers in the same form, in the panel, on the search page, on the order page and on the menu card.
2. **Given** both fail, **When** someone searches, **Then** they read "Zoeken lukt nu even niet" with "Probeer het zo nog eens, of kies hieronder een gerecht of categorie.", and nothing else on the page stops.
3. **Given** Algolia is back, **When** the next search starts, **Then** it is used again without anyone doing something.

### Story 5: Always up to date (P1)

Comparing and counting records must use zero search requests even when all
eight lists are checked every five minutes. A round without a change asks
Algolia nothing at all. A used-up quota answers 403, like a wrong key, and is
told as what it is: nobody has to make a new key. Algolia counts
[Browse as indexing](https://support.algolia.com/hc/en-us/articles/17245378392977).
Turning off analytics on a search still spends a search request.

1. **Given** a changed name, text, photo or category, **When** it is published, **Then** the search follows within one minute.
2. **Given** a dish that is hidden, unpublished or deleted, **When** that is saved, **Then** it is gone from the search. A dish that is off stays findable and shows as "Uitverkocht" on its card.
3. **Given** a new price, **When** someone searches, **Then** the price comes from the shop and not from the search.
4. **Given** a changed page or article, **When** it is published, **Then** the search follows within 5 minutes. Drafts and pages with a password never come in.
5. **Given** a change that did not reach Algolia, **When** the next round of 5 minutes runs, **Then** it is sent again. At 05:00 the whole list is made new: missing ones are added, old ones removed, settings and synonyms set again.
6. **Given** the sales of the last 90 days, **When** the jobs of 04:00 and 05:00 have run, **Then** of two equally good results the one that sold more comes first.
7. **Given** a full rebuild that finds far fewer dishes and pages than the list holds, **When** it notices this, **Then** the old list stays in use and staff get an alert.
8. **Given** new keys for Algolia, **When** the owner saves them, **Then** the list is filled at once, without a restart.

### Story 6: Privacy (P1)

1. **Given** a visitor who did not say yes to statistics, **When** they search and click, **Then** no cookie is set, no visitor number is sent, and the request asks Algolia not to count it.
2. **Given** a yes, **When** they click a result, **Then** the click is counted, and for a dish the shop remembers for 14 days which search it came from, for at most 20 dishes (P26 keeps that cookie).
3. **Given** a withdrawn yes, **When** it is saved, **Then** counting stops at once.
4. **Given** the search words of our own list, **When** they are kept, **Then** only day, words, number of results and times are stored, for 90 days, without a visitor.

## Edge cases

- Only signs and no letters or numbers: no question is sent, and there are no results.
- Our own search knows pages and articles without their accents and capitals: "doner" finds "Döner", and "iletisim" finds "İletişim".
- A word of more than 100 signs, or one of its words above 30: our own search gives no results instead of a slow question.
- Words with code in them are shown as text only.
- A result whose dish no longer exists in the shop is left out, and the number counts only what is shown.
- The panel is open on a phone with the keyboard: the list stays above it, and rows are not cut in half at the bottom.
- The back button returns to the search page with the word that belongs to it.
- Page 9 of 3 opens the last page.
- The old and the new shop run side by side before the switch: they never write to the same list at Algolia.

## Own code, and why

| Own code                      | Reason                                                                                                                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider for Algolia          | Medusa has an official way to write one and none is ready ("Why a provider")                                                                                                                                                    |
| `seed` and `consume`          | Medusa's helpers `graphSeed` and `graphConsume` read plain fields. Ours add words, packages, and pages of another program                                                                                                       |
| Extra words                   | Parts of compound words at Algolia come from Algolia itself. Own are only joined forms, kinds of meat and synonyms for half typed words, and the parts of long words for both lists. The lists exist and are tuned to this menu |
| Search client with a fallback | react-instantsearch takes any client; a switch between two sources is not in it                                                                                                                                                 |
| Magnifier, typing words       | The shop's own movement                                                                                                                                                                                                         |
