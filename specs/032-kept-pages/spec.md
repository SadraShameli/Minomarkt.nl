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
| Category, tag, diet, allergen, ingredient, `/pakketten/`                 | Kept whole without a filter. The browser reads the filter from the address, as the menu does       |
| Search                                                                   | The page is kept, the results are of the word                                                      |
| Cart, checkout, account, order                                           | Per visit. The server starts the reading, the answer stands in the page, the browser renews it    |
| A page with a password, a draft, a preview                               | Per visit, never kept                                                                              |

- A build has no database and asks nothing. The first visitor after a deploy makes a page, in each language.
- A kept page is the same for everybody: no name, no cart, no nonce, no address of a visitor, no answer that depends on a cookie.
- An answer that is missing makes a page that is not kept. A page is never older than 1 hour ([Fresh data](../001-nextjs-shop/contracts/store-api.md#fresh-data)).
- What depends on the clock, such as open or closed, the first pickup time and the end of an offer, is worked out in the browser or asked there. It never stands still in a kept page.
- The cart has a route of its own, so the other pages do not load its code.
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
| `GET /api/menu/now` on the site      | `MenuNow`, never kept                                                                                    |
| `GET /api/menu/now?ids=` on the site | `ItemsNow`, never kept                                                                                   |

`MenuNow` and `ItemsNow` are picked from `DishCard`, `Dish` and `Package`, so a price has one shape. The browser asks the list once for all pages, under one key, and an opened dish or package under its own.

Questions for the list at the same moment share one reading, and nothing is kept after it ([Fresh data](../001-nextjs-shop/contracts/store-api.md#fresh-data)).

## Never slower

Each page is measured on the compiled site against commit `320d597c8`, in turns. No page may become slower for a visitor, on the server or on a phone. On 27 December the packages, the cart and the search did.
