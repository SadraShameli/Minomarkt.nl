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
| Category, tag, diet, allergen, ingredient, `/pakketten/`, the order page | Kept whole, one page for every filter. The browser reads the filter from the address, as the menu does |
| Search                                                                   | The page is kept, the results are of the word                                                      |
| Cart, checkout, account, order                                           | Per visit. The server starts the reading, the answer stands in the page, the browser renews it    |
| A page with a password, a draft, a preview                               | Per visit, never kept                                                                              |

- A build has no database and asks nothing. The first visitor after a deploy makes a page, in each language.
- A kept page is the same for everybody: no name, no cart, no nonce, no address of a visitor, no answer that depends on a cookie.
- An answer that is missing makes a page that is not kept. A page is never older than 1 hour ([Fresh data](../001-nextjs-shop/contracts/store-api.md#fresh-data)).
- What depends on the clock, such as open or closed, the first pickup time and the end of an offer, is worked out in the browser or asked there. It never stands still in a kept page.
- The cart has a route of its own with all blocks that stand in a page. The account, the cart and the checkout only work at their own address, and a page has at most one block that fills it: Payload says so when somebody saves another page.
- The lower part of the home page may load its code later. Its words stay in the HTML, for Google and for a visitor without scripts.
- Next.js keeps left pages in the document, hidden. A left page has no marks, no windows, no ids that count and no typed words that somebody else can see.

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

**A page per visit** hands its answers over with `HandOver` of `lib/query/hand-over.tsx`: `answers` with the same key as in the browser. The page reads through `server/shop.ts` and leaves out a refusal, so the browser asks that itself. A query of such a page gets `...useAskedAgain()` of `lib/query/handed-over.tsx`. Then the browser

- asks nothing after a page that just came, and shows its answers at once, also over older ones it knew;
- asks again when a left page comes back, and never puts the old answers of that page back;
- asks again after a change, and when somebody returns to the tab.

`HydrationBoundary` of TanStack Query compares the clock of the server with that of the visitor and gives a known query its new answer after the first look, so it does neither of the first two.

**What belongs to one person** is asked with `askOwn` of `lib/query/ask-own.ts`: it names the person in `x-page-person`, and throws the answer away when somebody else signed in meanwhile. On the site its route answers through `answerOwner` of `app/api/account/for-owner.ts`: 401 without a session, 409 for somebody else, and `private, no-store`. Medusa compares the name with the token. After 401 and 409 the browser asks who it is.

**Ready words.** An answer for the account holds the texts, amounts and states as they are shown, made on the server by the same functions as before (`show-order.ts`, `read-order.ts`, `read-points.ts`). So the browser loads neither the rules of an order nor its words, and an amount is worked out in one place. Drawings and fixed words come from the page as props.

**What the server drew stays.** A page that only shows something keeps the HTML of the server. The code to draw it again stands in one late file with its question (`overview/late-overview.ts`) and is loaded when that question is asked. `useLiveView` compares the answer of the browser with the one that was handed over: while they say the same, the look of the server stays; after that the browser draws. `Arrived` around it keeps the opening movement from playing twice. So a visitor who only looks loads nothing extra.

**A kept list.**

1. The server makes the page without `searchParams`, in the page and in its metadata.
2. The browser reads the filter after it has started, as `features/menu/card/filter-in-address.tsx`: rendered with `useInBrowser`, so the first look equals the HTML.
3. The route gets `generateStaticParams` with `BUILD_ONLY` when it has a changing part, and `export const prefetch = 'partial'`.
4. Its folder joins `mayBeKept` in `features/addresses/kept-pages.ts`, and `isSameWithAnyQuery` in `answer-for.ts`. A block that no longer reads the query leaves `content/utilities/query-blocks.ts`.
5. `MenuNowPlace` stands around the cards.

**The clock.** What depends on it, and where it is worked out:

| What                                                      | Where                                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Open or closed, "order before", "tomorrow"                | Browser: `components/page/opening-status.tsx`, `features/pickup-status/order-hint.ts`             |
| The large title about opening on the home page            | Browser: `views/home/opening-title.tsx`                                                          |
| The row of today in the opening hours                     | Browser: `components/page/opening-hours.tsx`                                                     |
| Ordering is off until a moment                            | Browser: `isOrderingOn` in `order-hint.ts`, `views/home/shop-text.tsx`                           |
| The year in the footer                                    | Browser: `components/frame/shown-year.tsx`                                                       |
| End of an offer, last moment of a preorder, stock         | Asked there: `ItemsNowPlace` and `MenuNowPlace`, on a dish, a package and in the window          |
| The same on the cards of home, the menu and the lists     | Not yet: they get `MenuNowPlace` with the lists. Until then as old as the kept page, 1 hour at most |
| First pickup times to choose                              | Asked in the checkout, which is made per visit                                                   |

The page holds the hours and the moment it was made; the first look of the browser equals it, and `useClock` takes over after that.

**A mutation.** A Server Action started by `useMutation`, with `networkMode: 'always'`: without a connection it fails at once, and is never sent later by somebody else. `answered` of `lib/query/answered.ts` makes a refusal and a missing answer an error. In the account `useOwnChange` does all of it: one press at a time, the renewed questions in `touches`, and whose page it is. Afterwards `invalidateQueries` with the start of the keys it changes, as `askWindowAgain` in `features/dish/window-queries.ts`. What is certain after the answer, such as a removed address, is changed in the kept answer first, together with its message; the new question only confirms it.

## Who it is

The one question about the visitor is `GET /api/account/visitor`: the id, the saved dishes and the allergens. It fills the keys of that person, and everything of anybody else is thrown away at the same moment. The header, the hearts, the warnings, a review and the watch on a private page use it, so a page asks it once. A guest has no `mino_signed_in` and asks nothing.

A private page knows the value of `mino_signed_in` it was made with. When the cookie holds another one, the page hides before it asks: when the tab is seen again, after Back, and when a left page comes back. A browser that keeps a page keeps it hidden.

## The cart

The query of the cart is the only cart. What a press will do is worked out by pure functions on top of it (`provisional-cart.ts`), and quick presses still travel together. A refused press takes back only itself: what was pressed after it stays. After an error the cart is read again.

## Addresses

| Address                              | Answers                                                                                                  |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `GET /store/shop/menu/now`           | `MenuNow`: price, offer, stock and state of every dish and package, for every list. No choices, no words |
| `GET /store/shop/menu/now?ids=`      | `ItemsNow`: the same of these dishes and packages, with the choices, for what somebody opened            |
| `GET /store/shop/me`                 | `Account` without orders: who it is, points, choices                                                     |
| `GET /store/shop/me/overview`        | `AccountOverview`: the next order, the last ones, and how many earlier orders can be added               |
| `GET /store/shop/me/ordered-before`  | `OrderedBefore`: yes or no, for the welcome page                                                         |
| `GET /store/customers/me?fields=`    | Only the fields the site uses. Where only the id counts, only the id                                     |
| `GET /api/account/visitor` on the site | Who it is, with the saved dishes and the allergens. For a guest three times nothing |
| `GET /api/account/overview`, `/details`, `/addresses`, `/dishes`, `/orders`, `/orders/:number`, `/points` on the site | The answer of that page of the account, only for the person in `x-page-person` |
| `GET /api/orders/:number` on the site | An order that was opened with its key. The key stands in `x-order-key`, never in the address |
| `GET /api/menu/ordering` on the site | May this visitor order while ordering is off |
| `GET /api/menu/now` on the site      | `MenuNow`, never kept                                                                                    |
| `GET /api/menu/now?ids=` on the site | `ItemsNow`, never kept                                                                                   |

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
| Packages                            | 16.7 ms   | 17.7 ms   | 376 to 389 kB   |
| Category                            | 16.4 ms   | 17.7 ms   | 399 to 397 kB   |
| Search                              | 14.4 ms   | 16 ms     | 399 to 414 kB   |
| Account, signed in                  | 56 ms     | 59 ms     | 367 to 379 kB   |
| Cart, empty                         | 12.7 ms   | 13.3 ms   | 416 to 389 kB   |
| Cart, filled                        | 191 ms    | 161 ms    | 416 to 389 kB   |
| Checkout                            | 10 ms     | 10 ms     | 305 to 313 kB   |

- TanStack Query is about 13 kB on every page. The cart, the articles and the lists of dishes lost more or as much elsewhere.
- A page per visit takes 1 to 1.6 ms longer on the server since the browser remembers kept pages (the middle of 40). That ends for a list when it is kept.
- **Not live before the lists are kept:** the route `[...path]` says `prefetch = 'partial'`, so its pages per visit are sent twice. `/producten/` is 137 instead of 87 kB packed. Without that line the menu and the text pages open again in 183 instead of 52 ms.

On 27 December the packages, the cart and the search became slower because Next.js sent every page per visit twice ([what the browser remembers](../001-nextjs-shop/contracts/store-api.md#pages-kept-whole)).
