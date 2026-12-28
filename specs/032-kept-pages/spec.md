# P32 Kept pages and fresh data

The owner wants every advice of [Medusa's page about a fast shop](https://docs.medusajs.com/resources/storefront-development/production-optimizations) in this shop, with Cache Components of Next.js and TanStack Query (C100). Two things were refused: a CDN and Medusa Cloud (C101).

## What a visitor notices

- A page of the shop stands there at once: header, texts, dishes and photos come from memory.
- Price and stock are the ones of now. They come from the kept page and are asked again as soon as the page works in the browser.
- Nothing jumps and there is no grey waiting look (C96). What is not known yet keeps its place, and a page about one visitor comes whole.
- A press in the cart shows its result at once, also a new dish with its price. When the shop refuses, the cart goes back and says why.

## Which page is made when

| Page                                                                     | Made                                                                                               |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Home, dish, package, article, menu, contact and other pages of Payload   | Kept whole, renewed behind the page                                                                |
| Category, tag, diet, allergen, ingredient, `/pakketten/`, the order page | Kept whole, and one more for each filter and page number. The browser answers a press itself            |
| Search                                                                   | The page is kept. With a word it is made per visit and hands its results over                      |
| Cart, checkout, account, order                                           | Per visit. The server starts the reading, the answer stands in the page, the browser renews it    |
| A page with a password, a draft, a preview                               | Per visit, never kept                                                                              |

- A build has no database and asks nothing. The first visitor after a deploy makes a page, in each language.
- A kept page is the same for everybody: no name, no cart, no nonce, no address of a visitor, no answer that depends on a cookie.
- An answer that is missing makes a page that is not kept. A page is never older than 1 hour ([Fresh data](../001-nextjs-shop/contracts/store-api.md#fresh-data)).
- What depends on the clock, such as open or closed, the first pickup time and the end of an offer, is worked out in the browser or asked there. It never stands still in a kept page.
- The cart has a route of its own with all blocks that stand in a page. The account, the cart and the checkout only work at their own address, and a page has at most one block that fills it: Payload says so when somebody saves another page.
- The lower part of the home page may load its code later. Its words stay in the HTML, for Google and for a visitor without scripts.
- Next.js keeps left pages in the document, hidden. A left page has no marks, no windows, no ids that count and no typed words that somebody else can see.

## Old browsers

What reaches the browser works in Safari 16.4, because an iPhone 8 or X stays on iOS 16. Nothing adds what is missing there. Not used, with what to take instead:

| Missing                                                          | Instead                                                    |
| ---------------------------------------------------------------- | ---------------------------------------------------------- |
| `Object.groupBy`, `Map.groupBy`                                  | `groupedBy` of `@minomarkt/shared/grouped`                 |
| `checkVisibility()`                                              | `isShown` and `isVisible` of `lib/is-shown.ts`             |
| `URL.parse`, `URL.canParse`                                      | `urlOf` of `lib/url-of.ts`                                 |
| `URLSearchParams.size`                                           | The text of the parameters                                 |
| The popover functions                                            | `components/frame/open-list.ts` opens the list without them |
| `Promise.withResolvers`, `Promise.try`, `Array.fromAsync`, `AbortSignal.any`, new `Set` methods, `Iterator` helpers | Written out |

A browser test deletes them before the page loads and goes through the main flows.

## Data in the browser

- TanStack Query keeps what the browser knows of the shop. It is the only one: a store or a map of our own that does the same goes.
- The browser reads through a `GET` address of the site under `/api/`, never from Medusa. A change is a Server Action, started by a mutation.
- `staleTime` is 5 minutes for everything, and 0 for price, stock, cart, checkout and order.
- The keys stand in one file. The key of what belongs to one person holds that person's id, and everything with words holds the language. After signing in or out everything personal is gone.
- The server makes a new `QueryClient` for each request and never shares one. A page per visit hands its answers over, so the browser asks nothing twice.
- Nothing of it is written in the storage of the browser.
- An answer is read through its zod shape, as everywhere.

### How to add something

**A question.** Its address and its shape in `lib/query/`: the key in `query-keys.ts`, starting with `KeyOwner.Everybody`, or with `KeyOwner.Person` and the id of the customer; with the language when the answer has words. The browser asks through `askSite` of `ask-site.ts`, in a file that is loaded at the question (`features/menu/ask-menu-now.ts`), so that no page loads its shape at the start. `staleTime` only when it differs from `query-client.ts`.

**Price and stock on a page.** `MenuNowPlace` around a list asks the light list, `ItemsNowPlace ids` around an opened dish or package asks it with its choices (`features/menu/menu-now.tsx`). The part that shows a price takes `useDishNow` or `usePackageNow`; a card already does. What was asked and is missing from the answer is gone and cannot be ordered. Without an answer the price of the page stays.

**On a kept page** a query never gets `initialData` or a `HydrationBoundary`: TanStack Query then asks `Date.now()`, and Next.js stops making the page. The page gives its values as props, and the fresh answer comes over them. `placeholderData` does not fit either, because it goes away when a question fails.

**A page per visit** hands its answers over with `HandOver` of `lib/query/hand-over.tsx`: a new `QueryClient` for each request, and `answers` with the same key as in the browser. The page reads through `server/shop.ts` and leaves out a refusal, so the browser asks that itself. A query that a page hands over has `staleTime: 0` and `refetchOnMount: false`: the browser asks nothing twice after the page came, and asks again when somebody returns to the tab or after a change.

**A kept list.**

1. The route of the plain address gives `NOTHING_ASKED` as its question, says `prefetch = 'partial'` and gets `generateStaticParams` with `BUILD_ONLY`.
2. A second route below `~list/[question]` gives `askedQuestion(params)` to the same page. It is kept for every question without a word ([a question to a list](../001-nextjs-shop/contracts/store-api.md#a-question-to-a-list)).
3. One pure function makes the view of a question, for the server and for the browser: `catalogue-view.ts`, `packages-view.ts`, `list-address.ts`.
4. A part around the list holds the view: `catalogue-here.tsx`, `packages-here.tsx`, `articles-here.tsx`, `search-here.tsx`. It gives `answeredHere` to `List` and reads the address with `AddressHere`.
5. A page of Payload with a list has a route with its own view alone, so no other page loads its code: `~order`, `~articles`, `~board`. `features/addresses/make-address-book.ts` says which page goes there.

One page for all questions was considered first. The HTML of page 2 or a filter would then have been page 1: other dishes, title and canonical address for Google, and a change on the screen after the scripts. One page for each question that the router loads at a press does not work either: Next.js makes everything below a changed part of the path anew, so the filter window would close at every press.

**Code that may come later.** `nearPart` of `lib/near-part.tsx` for a part far down: a still version from the server stands in the page, and the living one takes its place when it is one screen away, as the opening hours at home. A `Suspense` around a part whose code waits does not work here: React drops its HTML as soon as the cart, the visitor or the cookie choice around it changes, and moves a large one to the end of the page, where a visitor without scripts does not see it.

**The clock.** What depends on it, and where it is worked out:

| What                                                      | Where                                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Open or closed, "order before", "tomorrow"                | Browser: `components/page/opening-status.tsx`, `features/pickup-status/order-hint.ts`             |
| The large title about opening on the home page            | Browser: `views/home/opening-title.tsx`                                                          |
| The row of today in the opening hours                     | Browser: `components/page/opening-hours.tsx`                                                     |
| Ordering is off until a moment                            | Browser: `isOrderingOn` in `order-hint.ts`, `views/home/shop-text.tsx`                           |
| The year in the footer                                    | Browser: `components/frame/shown-year.tsx`                                                       |
| First pickup times to choose                              | Asked in the checkout, which is made per visit, and again every minute                           |
| End of an offer, last moment of a preorder, stock         | Asked there: `ItemsNowPlace` and `MenuNowPlace`, on a dish, a package, in the window and on every card |

The page holds the hours and the moment it was made; the first look of the browser equals it, and `useClock` takes over after that.

**A mutation.** A Server Action started by `useMutation`. Afterwards `invalidateQueries` with the start of the keys it changes, as `askWindowAgain` in `features/dish/window-queries.ts`.

## The cart

The query of the cart is the only cart, and it holds only what the shop answered. What is shown is that cart with the presses that are under way on top, worked out by pure functions (`cart-state.ts`, `provisional-cart.ts`, `new-lines.ts`). A provisional cart is never written into the query: going back would then also undo what was pressed later.

- **Its key** starts with `KeyOwner.Visitor`: the cart belongs to this browser, through its cookie, and not to a customer. A kept page does not know who the customer is, and a second key would make a second cart. It is read again when `mino_signed_in` changes.
- **A press** is a mutation. It goes through `change-queue.ts`, one at a time and in order, and quick presses on one amount travel together. `scope` of TanStack Query does not fit: the second press would wait for the first, so nothing could be joined.
- **A reading** goes through `GET /api/cart`, never a Server Action: Next.js sends those one after another and cannot stop one, so a slow reading would hold up a press. A press stops a reading that is under way, and an answer that was asked before a press is left alone.
- **A refused press** takes back only itself. After no answer the cart is read again, and the same press keeps its key.
- **Without a network** nothing waits to be sent later: `networkMode` is `always`. By default a mutation starts by itself when the network is back, which could place an order that somebody had given up.
- **A new line** has an id of its own until the shop answers. What is pressed on it meanwhile is sent for the real line, and it keeps its place on the page.
- **What waits is marked** and never shown as certain: a price that comes from a page and not from now, the total with a coupon, points, a package or a welcome offer that may still come, the VAT of a dish that was not in the cart, and the subtotal and the total of somebody who signed in and may have an older cart.

- **Order again** is a press like the others. The cart opens at once, without a full page load, and the dishes stand in it with the prices of now: the browser asks them as soon as somebody touches the button (`GET /api/orders/<number>/again`), so the page of an order carries nothing for it. What is gone, sold out or changed is not shown; what the shop refuses goes back alone, and the cart says why.
- **What works out a press** (`cart-work.ts`: `provisional-cart.ts` with the amounts of `packages/money`, and `added-ids.ts`, which finds the ids of the shop for lines that were shown early) loads at the first sign of use. Until then the number in the header already counts.
- **A part of the page follows the cart by itself** (`useCart`, `useOrderActions`). The frame holds only what never changes: a change in it before a part works in the browser makes React draw that part anew, and what somebody typed or pressed in it is lost.

`GET /api/cart/checkout` renews the cart, the pickup times and whether ordering is on, every minute and when somebody returns to the tab. It is silent from the press on the order button until a refusal.

## Addresses

| Address                              | Answers                                                                                                  |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `GET /store/shop/menu/now`           | `MenuNow`: price, offer, stock and state of every dish and package, for every list. No choices, no words |
| `GET /store/shop/menu/now?ids=`      | `ItemsNow`: the same of these dishes and packages, with the choices, for what somebody opened            |
| `GET /store/shop/me`                 | `Account` without orders: who it is, points, choices                                                     |
| `GET /store/shop/me/overview`        | `AccountOverview`: the next order, the last ones, and how many earlier orders can be added               |
| `GET /store/shop/me/ordered-before`  | `OrderedBefore`: yes or no, for the welcome page                                                         |
| `GET /store/customers/me?fields=`    | Only the fields the site uses. Where only the id counts, only the id                                     |
| `GET /api/cart` on the site          | The cart of the cookie, or none, never kept                                                              |
| `GET /api/cart/checkout` on the site | That cart, its pickup times and whether ordering is on, never kept                                       |
| `GET /api/orders/<number>/again` on the site | What of an order can be ordered now, with its choices and the prices of now, never kept          |
| `GET /api/menu/now` on the site      | `MenuNow`, never kept                                                                                    |
| `GET /api/menu/now?ids=` on the site | `ItemsNow`, never kept                                                                                   |
| `GET /api/menu/list` on the site     | `DishList`: every listed dish as a card shows it, with what the filters need, in one language           |
| `GET /api/search/ids?soort=&zoek=`   | `FoundIds`: which dishes or articles fit a word, in order                                                |
| `GET /api/search/results?zoek=`      | `SearchResults`: what the search page shows for a word. Counts the word                                  |

`MenuNow` and `ItemsNow` are picked from `DishCard`, `Dish` and `Package`, so a price has one shape. The browser asks the list once for all pages, under one key, and an opened dish or package under its own.

Questions for the list at the same moment share one reading, and nothing is kept after it ([Fresh data](../001-nextjs-shop/contracts/store-api.md#fresh-data)).

## Never slower

Each page is measured on the compiled site against commit `320d597c8`, in turns. No page may become slower for a visitor, on the server or on a phone. On 27 December the packages, the cart and the search did.

Measured on 28 December on the compiled site, on a busy Mac: first byte, the middle of 12 in turns, `320d597c8` and this.

| Page                                | Before    | Now       | Scripts, packed |
| ----------------------------------- | --------- | --------- | --------------- |
| Home                                | 16 ms     | 2.6 ms    | 360 to 374 kB   |
| Menu, also with a filter            | 19 ms     | 3 ms      | 416 to 421 kB   |
| Contact                             | 14 ms     | 1.9 ms    | 416 to 421 kB   |
| A dish                              | 11 ms     | 2 ms      | 383 to 396 kB   |
| A package                           | 14 ms     | 2.2 ms    | 384 to 401 kB   |
| An article                          | 18 ms     | 2.9 ms    | 412 to 403 kB   |
| Account, signed in                  | 56 ms     | 59 ms     | 367 to 379 kB   |
| Cart, empty                         | 12.7 ms   | 13.3 ms   | 416 to 389 kB   |
| Cart, filled                        | 191 ms    | 161 ms    | 416 to 389 kB   |
| Checkout                            | 10 ms     | 10 ms     | 305 to 313 kB   |

- The cart in the query, 28 December, compiled, in turns, with load 16 to 18 on the Mac. First byte of the checkout, 40 rounds, twice: the middle 62.0 to 59.3 ms and 72.9 to 72.1 ms, per round 0.5 ms earlier and 2.0 ms later. Filled cart, 60 rounds: 83.8 to 83.9 ms, per round 3.3 ms later. That is not told apart from the noise: the Mac had more work than its 14 cores, and the version with only the lists and the home page was 0.5 ms earlier in one run and 4.3 ms later in the next. To be measured again on a quiet computer. Processor time per page: checkout 14.5 to 16.0 ms, cart 23.5 to 23.2 ms. Both pages ask the shop the same as before, nothing twice.
- Scripts on a phone: the checkout 449 to 466 kB at rest and 463 to 485 kB after the first touch, which loads what works out a press; a filled cart 566 to 564 kB and 578 to 584 kB. Of the 16 kB of the checkout, TanStack Query is 12; the lists and the home page brought 11.6 and the cart 4.6. The largest paint of the checkout on an imitated slow phone is 2,176 to 2,160 ms.
- TanStack Query is about 13 kB on every page. The cart, the articles and the lists of dishes lost more or as much elsewhere.
- A page per visit takes 1 to 1.6 ms longer on the server since the browser remembers kept pages (the middle of 40). A list is kept, so this only counts for a list with a typed word.

### The lists, 28 December

First byte: the middle of 40 in turns. Largest paint: the middle of 5 in turns on an imitated slow phone, 4 times slower with 1.6 Mbit, without the cookie notice. Scripts: the first load of the route, gzip.

| Page                             | First byte        | Largest paint    | Scripts          |
| -------------------------------- | ----------------- | ---------------- | ---------------- |
| Order page                       | 14.7 to 2.1 ms    | 1.78 to 1.74 s   | 426 to 405 kB    |
| Order page, page 2 or a filter   | 14.1 to 2.1 ms    | 1.78 to 1.74 s   | 426 to 405 kB    |
| Category, tag, diet and more     | 13.7 to 1.9 ms    | 1.70 to 1.68 s   | 409 to 405 kB    |
| Packages                         | 13.9 to 1.9 ms    | 2.53 to 2.51 s   | 385 to 412 kB    |
| Knowledge base                   | 10.6 to 1.7 ms    | 1.62 to 1.59 s   | 426 to 426 kB    |
| `/menu-tv/`                      | 11.0 to 1.4 ms    | 2.14 to 2.11 s   | 426 to 400 kB    |
| Search                           | 10.1 to 1.7 ms              | 1.20 to 1.19 s   | 409 to 426 kB    |
| Order page in Persian            | 17.4 to 2.5 ms              | 2.02 to 1.98 s   | 426 to 405 kB    |
| Order page with a typed word     | 19.0 to 22.1 ms              | not measured     | 426 to 405 kB    |
| Search with a typed word         | 46.4 to 46.7 ms              | not measured     | 409 to 426 kB    |
| Packages with a typed word       | 12.0 to 14.0 ms              | not measured     | 385 to 412 kB    |
| Knowledge base with a typed word | 13.1 to 14.3 ms   | not measured     | 426 to 426 kB    |
| Home                             | 14.1 to 2.4 ms              | 1.91 to 1.91 s   | 369 to 383 kB    |
| Menu                             | 20.5 to 3.1 ms              | 2.48 to 2.47 s   | 426 to 409 kB    |
| Contact                          | 10.9 to 1.7 ms              | 2.15 to 2.16 s   | 426 to 409 kB    |

The same on a phone from the press to the new list, the middle of 5 in turns. The slowest answer to a press is 80 ms, before and now.

| Press                        | Before  | Now    |
| ---------------------------- | ------- | ------ |
| Filter on the order page     | 674 ms  | 316 ms |
| Next page of dishes          | 682 ms  | 270 ms |
| Topic in the knowledge base  | 500 ms  | 136 ms |
| Filter on the packages       | 1408 ms | 941 ms |
| Opening a dish               | 912 ms  | 910 ms |

- No page is sent twice any more. `/producten/` is 88 kB packed again instead of 140, `/kennisbank/` 85 instead of 136, `/menu-tv/` 60 instead of 103.
- The menu and contact no longer load the code of the lists: 426 to 409 kB. The order page has a route of its own as well.
- **Heavier than before:** home, the packages and the search, by TanStack Query and, on the last two, by the code that answers a press in the browser. Their largest paint did not move.
- **Slower than before:** an address with a typed word that somebody opens directly, 1 to 3.5 ms in most tries. That is what a page per visit costs since the browser remembers kept pages. It was measured with a pause between two visits, because counting a searched word runs on after the page. Typing on a page asks no page any more, and the search in the header no longer loads the site anew.

On 27 December the packages, the cart and the search became slower because Next.js sent every page per visit twice ([what the browser remembers](../001-nextjs-shop/contracts/store-api.md#pages-kept-whole)).
