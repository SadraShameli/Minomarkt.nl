# Is the site as fast as Next.js allows?

Research of the morning of 27 December 2026, on commit `788ed73ac`, Next.js 16.5.3, React 19.3.1, Payload 3.97.0. Parts 1 to 3 and 5 describe that commit. What happened since stands here and in part 4.

**Better, not yet as fast as it can be.** Since the research:

- A public link loads its page ahead when a pointer rests on it or the keyboard reaches it.
- Nobody waits for renewed data: the kept answer goes out at once, for at most 1 hour ([Fresh data](../contracts/store-api.md#fresh-data)).
- A page of Payload loads about 620 kB of compressed JavaScript instead of 845, counted from the build of 27 December 13:29. Of the 620, about 30 more go with change 2; that is worked out, not built yet.
- Every page was still made again at every visit. On 28 December the owner decided to keep whole pages after all (C100): [P32](../../032-kept-pages/spec.md).
- Since the evening of 28 December the lists are kept as well, also with a filter or a page number, and the browser answers a press on them itself: [the numbers](../../032-kept-pages/spec.md#the-lists-28-december).

**The trial of 27 December 2026 (changes 3 and 10), decided against that day and for on 28 December.** Built twice from the same shop, once as it is and once with `cacheComponents`, both as compiled programs with the moved data, asked in turns, the middle of 12 times until the first byte:

| Page     | As it is | Kept whole             |
| -------- | -------- | ---------------------- |
| Home     | 20 ms    | 4 ms                   |
| Menu     | 34 ms    | 5 ms                   |
| A dish   | 17 ms    | 3 ms                   |
| Contact  | 20 ms    | 3 ms                   |
| Packages | 24 ms    | 42 ms                  |
| Search   | 55 ms    | 55 ms, without results |
| Cart     | 22 ms    | 36 ms                  |

A visitor does not see 15 to 30 ms. For it the site would need 100 changed files, a way around the random numbers of Sentry that leans on the inside of Next.js, and prices that lag up to an hour on a page. Look again when the menu takes longer than 200 ms, or when Next.js and Sentry go together without help.

## 28 December 2026: what the browser does with a page

Measured on the compiled site of commit `ec8418041` and on the same site with the changes below, in turns, the middle of 3 runs. "Slow phone" is what Lighthouse calls mobile: 390 wide, the processor 4 times slower, 1.5 Mbit and 0.56 seconds of waiting per request, behind a proxy with HTTP/2 and Brotli as Traefik does. "Blocked" is the total blocking time, counted until 3.5 seconds after the page has loaded.

| Page          | First paint  | Largest paint | Blocked        | HTML, packed |
| ------------- | ------------ | ------------- | -------------- | ------------ |
| Home          | 2.64 to 2.64 | 2.64 to 2.64  | 177 to 111 ms  | 73 kB        |
| Dish list     | 2.20 to 2.20 | 10.2 to 2.3   | 1483 to 147 ms | 65 kB        |
| Dish          | 2.21 to 2.16 | 3.29 to 3.24  | 273 to 51 ms   | 45 kB        |
| Package       | 2.26 to 2.19 | 7.1 to 2.3    | 1451 to 130 ms | 56 kB        |
| Packages      | 2.24 to 2.17 | 3.15 to 3.08  | 104 to 59 ms   | 58 kB        |
| Menu          | 1.99 to 1.98 | 2.91 to 2.89  | 185 to 157 ms  | 66 kB        |
| Search        | 1.88 to 1.87 | 1.88 to 1.87  | 1622 to 112 ms | 51 kB        |
| Cart, filled  | 1.90 to 1.93 | 6.8 to 3.1    | 850 to 76 ms   | 48 kB        |
| Cart, empty   | 1.88 to 1.88 | 6.8 to 6.8    | 777 to 67 ms   | 44 kB        |
| Checkout      | 1.85 to 1.85 | 2.86 to 2.87  | 56 to 95 ms    | 41 kB        |
| Signing in    | 2.02 to 2.08 | 2.92 to 2.98  | 208 to 251 ms  | 60 kB        |
| Catering      | 1.87 to 1.88 | 2.78 to 2.78  | 51 to 47 ms    | 75 kB        |
| Contact       | 1.88 to 1.89 | 6.5 to 6.5    | 44 to 35 ms    | 46 kB        |
| Store         | 2.27 to 2.26 | 2.91 to 2.90  | 42 to 24 ms    | 43 kB        |
| Article       | 2.25 to 2.25 | 2.28 to 2.25  | 263 to 31 ms   | 42 kB        |
| Not found     | 1.87 to 1.86 | 3.05 to 3.04  | 51 to 34 ms    | 46 kB        |
| Home, Persian | 2.86 to 2.86 | 2.86 to 2.86  | 175 to 139 ms  | 76 kB        |

Paints are in seconds. The rows of the checkout and signing in did not change; they show how much the Mac itself varies. Nothing jumps: the layout shift is 0.001 at most. The server makes a page in 15 to 40 ms, and in 63 to 79 ms with a cart, before and after. A computer on a fast line paints first after 0.06 to 0.24 seconds.

| Press on a slow phone           | Slowest answer      |
| ------------------------------- | ------------------- |
| Typing in the search            | 968 to 88 ms        |
| The arrow of the dishes at home | 328 to 88 ms        |
| Another group of dishes at home | 240 to 144 ms       |
| Opening the menu                | 232 to 104 ms       |
| Filter, order window, amount    | 72 to 56 ms at most |

What was wrong, and is repaired:

- **One changed word styled the whole page again.** A rule such as `has-data-[width=paired]:[&>:not([data-width=paired])]:col-span-full` has `:has()` before a child without a class, tag or attribute of its own. The browser then cannot know which elements it is about and takes them all, on every page, also without a form. So a child behind `:has()` always gets a class, a tag or an attribute, and never `*` or only `:not()`.
- **Hidden words in a sliding row made the page of a phone wide.** They are `absolute` and escaped a row that was not `relative`. Until the scripts ran, a phone laid the page out 1560 wide and 3376 high: header and order bar beyond the screen, and photos far down loaded at once. On these pages the parts below the screen now enter while scrolling, as on every other page; before they were simply there.
- All 54 dishes of the home page got a new place at every step of the slider, also the hidden ones. Now only those near the front: 5 instead of 40 ms per step.
- Measuring a short text put a new node in the page at each try: 0.03 instead of 0.6 ms now.
- The fourth and fifth photo of the home page come after the page has loaded. The page is loaded 0.4 seconds earlier.
- Photos have a width of 1080 besides 900 and 1200, for a phone that shows them over its whole width: 60 instead of 78 kB for the photo of a package.
- The photos of the first three lines of the cart come with the page.

Left as it is:

- **Entering texts.** On a dish, the packages, the menu, the checkout, signing in, catering and not found, the largest paint is a text that enters from see-through, and Chrome counts it when that movement ends: 0.9 to 1.2 seconds after the first paint. Without movement both are the same moment. Repaired on 1 January 2027: nothing moves in any more (C111), and that text stands there at the first paint: 1.44 to 0.36 seconds on a dish, 1.31 to 0.39 on the packages, 1.28 to 0.34 on catering and 1.14 to 0.30 on the checkout, on an imitated phone 4 times slower with 10 Mbit.
- **The cookie notice** is the largest text on contact and comes after the scripts, at 6.5 seconds. Lighter scripts bring it forward.
- **Cart, empty:** the edge of the first package stands on the first screen and waits behind the scripts. Loading it early costs 32 kB before the first paint.
- **A scope for the styles of a text** (`@scope`) saves about 10 ms on a slow phone, and a Safari before 17.4 would lose those styles. Not taken.
- A photo was kept by the browser for 4 hours, and its address held the name of the release, so every deploy asked for all photos again. Repaired on 1 January 2027, see below.
- The page after ordering was not measured: it needs an order.

## 28 December 2026: what the browser downloads

Counted from production builds of the same day, before and after the changes below. First load of JavaScript, gzip:

| Page                                      | Before   | After    |
| ----------------------------------------- | -------- | -------- |
| Shared by all public pages                | 268.3 kB | 251.2 kB |
| Home                                      | 384.3 kB | 368.7 kB |
| `[...path]`: menu, contact, cart and more | 437.9 kB | 425.7 kB |
| Dish                                      | 407.2 kB | 391.6 kB |
| Category, tag, diet and more              | 420.9 kB | 408.7 kB |
| Packages                                  | 397.2 kB | 385.2 kB |
| One package                               | 408.6 kB | 392.9 kB |
| Search                                    | 420.7 kB | 408.7 kB |
| Article                                   | 433.9 kB | 421.8 kB |
| Account                                   | 391.3 kB | 375.6 kB |
| Checkout                                  | 328.0 kB | 312.0 kB |
| Order received                            | 386.7 kB | 371.1 kB |

- The page of a broken site loaded next-intl a second time on every page: 5 kB.
- Tag Manager comes through `next/script` instead of a package of its own: 3 kB.
- The filters in the address are only loaded where there are filters: 4.5 kB.
- The movement of the cookie notice comes with the notice: 3.5 kB.
- The order window loads the form for a stock alert only for a dish that is sold out: 59 instead of 76 kB when a dish opens.
- With reports of errors on, each visit loads 8 kB less.

Since the account answers a change in the browser, its pages load 17 to 21 kB more than on `320d597c8`: [measured](../../032-kept-pages/spec.md#the-account-28-december).

Left as it is: zod is 23 kB on every page, because cookies are read through a zod shape. Sentry is 95 kB, loaded after the page. The menu of the computer was 40 kB and also came on a phone: [since 1 January 2027](#1-january-2027-less-script-at-opening) no longer.

## 1 January 2027: less script at opening

Counted from production builds of `2de4c37e7` and of the changes below. First load of JavaScript, gzip, the heaviest page of each kind:

| Kind of page                 | Before | After  |
| ---------------------------- | ------ | ------ |
| Home                         | 393 kB | 325 kB |
| Content                      | 415 kB | 364 kB |
| Content with a list          | 442 kB | 392 kB |
| Article                      | 419 kB | 357 kB |
| List of dishes               | 410 kB | 347 kB |
| Dish                         | 412 kB | 353 kB |
| Packages                     | 418 kB | 361 kB |
| Search                       | 423 kB | 370 kB |
| Cart                         | 405 kB | 341 kB |
| Checkout                     | 349 kB | 338 kB |
| Order                        | 384 kB | 315 kB |
| Account                      | 414 kB | 358 kB |
| Form of the account          | 414 kB | 358 kB |
| Page behind a link in a mail | 384 kB | 315 kB |
| Screen                       | 262 kB | 257 kB |
| Preview                      | 453 kB | 404 kB |
| Admin                        | 866 kB | 861 kB |
| Not found                    | 375 kB | 306 kB |

All the script of a first visit, until 4.5 seconds after loading, gzip, in Chromium on this Mac, without reports of errors:

| Page                | Phone         | Computer      |
| ------------------- | ------------- | ------------- |
| Home                | 492 to 467 kB | 504 to 525 kB |
| Menu                | 543 to 540 kB | 533 to 566 kB |
| Order page          | 554 to 547 kB | 543 to 583 kB |
| Dish                | 498 to 479 kB | 488 to 515 kB |
| Category            | 553 to 547 kB | 542 to 584 kB |
| Packages            | 503 to 487 kB | 493 to 513 kB |
| Contact             | 487 to 466 kB | 464 to 476 kB |
| Cart                | 556 to 547 kB | 531 to 567 kB |
| Search              | 515 to 502 kB | 504 to 528 kB |
| Account, signed out | 464 to 437 kB | 441 to 458 kB |

- The menu of the header comes after the page. Until then its links and hidden panels are plain HTML. A computer loads it right after opening. A phone loads it with the first press on the search: 60 kB that most visits never need.
- The newsletter line and the amount of a dish are plain fields. They brought the forms of Base UI to every page.
- The links of the account no longer use the navigation menu: about 37 kB.
- The page of a broken site had the button a second time: 5 kB on every page.
- The texts about the cart stay on the page, although they are 4 kB: a visitor whose connection drops must read that it went wrong.
- The window of the phone menu, about 39 kB, still loads on every phone right after opening, so that the first press on Menu does not wait.
- **Heavier than before:** a computer loads 12 to 42 kB more in total. Turbopack puts parts that several late windows share in more than one file.

Left as it is: zod, 23 kB. The common code already uses `zod/mini`; less is only possible with own checks of cookies instead of a shape. TanStack Query, the joining of Tailwind classes (9 kB), the dates (9 kB) and the speed measuring (4 kB) stay as well.

## How sure each number is

| Mark               | Meaning                                                                                                                                                                                                                                            |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Read**           | Stands in our code, the code of Next.js or its documentation                                                                                                                                                                                       |
| **Counted**        | Size of a file or an answer                                                                                                                                                                                                                        |
| **Derived**        | Worked out from a production build of the morning of 27 December. Its exact commit is unknown and it is older than the new packages page. The parts on a page come from the development server, their files from that build. Not seen in a browser |
| **To be measured** | Needs a real build                                                                                                                                                                                                                                 |

Paths starting with `next/` are in `node_modules/next/dist/`, and `docs/` is `next/docs/app/`. Other paths without a folder in front are in `apps/web/src/`.

## 1. What a visitor gets now

### When pages are made

| Fact                                                       | Evidence                                                   |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| Only the font for mails and two error pages are made ahead | Read: `prerender-manifest.json` of the build               |
| Every page of the site waits for a visitor                 | `app/(site)/layout.tsx:12,24`                              |
| The checkout reads a header for its nonce                  | `app/(checkout)/layout.tsx:23`                             |
| This was chosen, and a test guards it                      | `apps/web/tests/app/when-made.test.ts:23-83`               |
| The reason: a build has no database and no Medusa          | `specs/002-base/spec.md:21`, `docker/app/Dockerfile:42-44` |

### Per route

All of them are made at every visit. "Extra" is what they need besides the layout. HTML is counted on the development server, so it is somewhat larger than the real page.

| Route                                       | Extra that belongs to one request                                          | HTML, raw / gzip | JavaScript, gzip, derived |
| ------------------------------------------- | -------------------------------------------------------------------------- | ---------------- | ------------------------- |
| `/`                                         | `connection()` `(site)/page.tsx:10,15`                                     | 551 / 80 kB      | 845 kB                    |
| `/menu/` by `[...path]`                     | none found                                                                 | 916 / 98 kB      | 845 kB                    |
| `/contact/` by `[...path]`                  | none found                                                                 | 300 / 56 kB      | 845 kB                    |
| `/kennisbank/` by `[...path]`               | page and topic in the address, `views/content-page.tsx:51,77`              | 428 / 87 kB      | 845 kB                    |
| `/cart/` by `[...path]`                     | the cart                                                                   | 410 / 58 kB      | 845 kB                    |
| A page with a password                      | cookie, `server/page-password.ts:87`                                       | not measured     | 845 kB                    |
| A page with the menu designs                | staff header, `blocks/menu-board/menu-board.tsx:56`                        | not measured     | 845 kB                    |
| A category, tag, diet, allergen, ingredient | `connection()` and filters, `blocks/product-overview/place-page.tsx:49,90` | 568 / 87 kB      | 798 kB                    |
| An article                                  | none found                                                                 | 258 / 50 kB      | 801 kB                    |
| A dish                                      | cookie only in a preview, `server/preview.ts:43-47`                        | 263 / 49 kB      | 647 kB                    |
| A package                                   | the same                                                                   | 426 / 67 kB      | 631 kB                    |
| `/pakketten/`                               | `connection()` and filters, `pakketten/page.tsx:71,95`                     | 1002 / 136 kB    | to be measured, new page  |
| `/zoeken/`                                  | the word, `zoeken/page.tsx:21`                                             | not measured     | 653 kB                    |
| `/account/`                                 | session                                                                    | 330 / 70 kB      | 847 kB                    |
| `/afrekenen/`                               | nonce, cart                                                                | 147 / 31 kB      | 832 kB                    |

### What is kept

| Read                                                | Kept                       | Cleared by                                           |
| --------------------------------------------------- | -------------------------- | ---------------------------------------------------- |
| Menu, dish, package: `server/shop.ts:414,425,438`   | 60 s                       | `shop.dish.changed`, `app/internal/refresh/route.ts` |
| Settings, status: `server/shop.ts:418,451`          | 60 s                       | `shop.settings.changed`                              |
| All content of Payload: `server/content/read.ts:71` | 60 s                       | Payload after saving, `content/hooks/refresh.ts`     |
| Page behind a password, drafts, previews            | Never                      | Correct                                              |
| Search, cart, account, orders, points               | Never                      | Correct                                              |
| The same read twice in one page                     | Once, with React's `cache` | Correct                                              |

`keep.ts:41-55` has a cost. When something is older than 60 seconds, the visitor waits for the new answer, for at most 2 seconds per read. Reads after each other add up: list of pages, page, then its parts. In a quiet hour that is nearly every visitor. The specification asks for it: "never longer than 60 seconds" (`contracts/store-api.md`, "Fresh data").

**A second wait comes before every page.** `proxy.ts` looks up each address in a list. When that list is 60 seconds old, the visitor waits for a new one, for at most 3 seconds, or 10 the first time (`features/addresses/address-book.ts:71-79`, `features/addresses/answer-for.ts:16-17,78`). Pages that are kept would wait for it too.

### The menu of 736 kB is not the problem

Counted from the shop's own cache: 735,940 bytes, 38 kB compressed, 115 dishes. Choices are 59% of it. Reading the text back takes 0.6 ms. It stays on the server; it is not sent to the browser as a whole.

### What the browser downloads

| Part                             | Size                                          | Why                                                                                                   |
| -------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| JavaScript shared by every route | 295 kB gzip, derived                          | React, Next.js, Sentry and shared code                                                                |
| JavaScript of the site's layout  | 321 kB gzip, derived; partly the same files   | Cart, cookie notice, header, messages, animation                                                      |
| JavaScript of `[...path]`        | 551 kB gzip, derived; partly the same files   | One route holds all 10 designs and 26 blocks                                                          |
| CSS                              | 517 kB raw, 88 kB gzip, 63 kB brotli, counted | One file for site, checkout, account and menu screens. About 10% is only for the screens, an estimate |
| Letters                          | 34 kB, loaded ahead; 12 kB more when needed   | Good                                                                                                  |
| Photos                           | AVIF and WebP, 1 or 2 early, the rest late    | Good                                                                                                  |

Contact, menu, cart and home get the same 45 files. `views/index.ts:9-42` loads each design with `dynamic()`, but Next.js says: "When a Server Component dynamically imports a Client Component, automatic code splitting is currently **not** supported" (`docs/guides/lazy-loading.md:82`). The build lists the same 33 files for all 71 parts of that route, and React loads every file in the list (`next/compiled/react-server-dom-turbopack/cjs/react-server-dom-turbopack-client.browser.production.js:86-95`). What was done about it: [change 2](#change-2-what-splits-and-what-does-not).

### Going from page to page

- A page that is made per visit is loaded ahead only when it has a `loading` file (`docs/guides/prefetching.md:35`). Only eight account pages have one.
- After a click on any other link the old page stays until the server has made the new one. The header and footer stay, because they are in the shared layout.
- The waiting looks of the account keep the frame and hide only the personal part. No waiting look was found that hides a static page.

## 2. Every feature

| Feature                                               | State                                   | Here                                                                                      | Because                                                                                                                                                                    |
| ----------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cacheComponents`                                     | Stable, advised for all apps since 16.4 | Not used                                                                                  | See part 3                                                                                                                                                                 |
| `'use cache'`                                         | Stable, needs the above                 | Not used                                                                                  | In production the standard memory gives nothing back after `revalidate` (`next/server/lib/cache-handlers/default.js:77-81`). The reason in `contracts/content.md` is right |
| `'use cache: remote'`                                 | Stable                                  | Does not fit                                                                              | One server; the standard memory is enough                                                                                                                                  |
| `'use cache: private'`                                | Stable                                  | Does not fit now                                                                          | Needs `cacheComponents`                                                                                                                                                    |
| `unstable_cache`                                      | Works, also with Cache Components       | Used, `server/keep.ts:33`                                                                 | Keeps the last answer when a source is silent                                                                                                                              |
| `cacheLife`, `cacheTag`                               | Stable                                  | Not used                                                                                  | Belong to `'use cache'`                                                                                                                                                    |
| `revalidateTag`                                       | Stable                                  | Used, `app/internal/refresh/route.ts:56`                                                  | Good                                                                                                                                                                       |
| `updateTag`, `refresh()`                              | Stable                                  | Not used                                                                                  | Our own data of a visitor is never kept. Nothing to gain                                                                                                                   |
| `partialPrefetching`                                  | Stable, needs `cacheComponents`         | Not used                                                                                  | See part 3                                                                                                                                                                 |
| `prefetch`, `navigation()`, `ensureStatic`, `instant` | Stable, need `cacheComponents`          | Not used                                                                                  | Later                                                                                                                                                                      |
| `prefetch` of a link                                  | Stable                                  | Turned off on cart, checkout, filters; standard elsewhere                                 | Standard does nothing for our pages                                                                                                                                        |
| Suspense and streaming                                | Stable                                  | Partly, `components/frame/place-boundary.tsx:21`                                          | Page bodies wait as a whole                                                                                                                                                |
| Static shell                                          | Stable                                  | No                                                                                        | Part 3                                                                                                                                                                     |
| `generateStaticParams`                                | Stable                                  | Not used                                                                                  | No data at build. An empty list is possible without `cacheComponents`                                                                                                      |
| `after()`                                             | Stable                                  | Used, `features/addresses/answer-for.ts:99`, `features/search/page/search-screen.tsx:255` | Good                                                                                                                                                                       |
| React Compiler                                        | Stable                                  | Used in production, `next.config.ts:52`                                                   | Good. The Rust version is experimental and only makes builds faster                                                                                                        |
| `Activity`                                            | Comes with `cacheComponents`            | Not used                                                                                  | Would keep the state of a page when going back                                                                                                                             |
| View Transitions                                      | Stable in React 19.3                    | Not used                                                                                  | Looks smoother, loads nothing faster                                                                                                                                       |
| Image formats and sizes                               | Stable                                  | Used, `content/utilities/photo-settings.ts`                                               | Good. A made photo is kept for the standard 4 hours; longer is possible when a changed photo gets a new address, not checked                                               |
| First image with priority                             | Stable                                  | Used, `components/photo/photo.tsx:18`                                                     | Good                                                                                                                                                                       |
| Local fonts                                           | Stable                                  | Used, `fonts/fonts.ts`                                                                    | Good                                                                                                                                                                       |
| `next/script`                                         | Stable                                  | Used for reviews; measuring follows the cookie choice                                     | Good                                                                                                                                                                       |
| `optimizePackageImports`                              | Experimental                            | Not set                                                                                   | `lucide-react` and `date-fns` are in the standard list. sadra.nl adds its animation package; gain here unknown                                                             |
| `serverExternalPackages`                              | Stable                                  | Set by Payload                                                                            | No gain for a visitor                                                                                                                                                      |
| `inlineCss`                                           | Experimental                            | Does not fit                                                                              | It would put 517 kB of CSS in every page                                                                                                                                   |
| `cssChunking`                                         | Experimental, on                        | Standard                                                                                  | Tailwind makes one file, so it cannot split it                                                                                                                             |
| Compression                                           | Stable, gzip                            | Done after this research: Traefik packs in Brotli                                         | [What travels packed](../../../docs/deployment.md#the-compiled-site)                                                                                                       |
| Cache headers                                         | Stable                                  | Standard                                                                                  | Files of the build are kept for a year, pages made per visit never (`docs/guides/self-hosting.md:103-105`). Good for what they are                                         |
| Preloading                                            | Stable                                  | Font and first photo; no own `preload` or `preconnect`                                    | Good                                                                                                                                                                       |
| `staleTimes`                                          | Experimental                            | Standard: 0 s for our pages, 300 s for fully loaded links                                 | See change 1                                                                                                                                                               |
| Cache handlers                                        | Stable                                  | Not used                                                                                  | Own code, only needed with several servers                                                                                                                                 |
| Shared Turbopack runtime                              | On by itself                            | Used                                                                                      |                                                                                                                                                                            |
| Component chunks                                      | Experimental                            | Not used                                                                                  | Helps later pages, not the first                                                                                                                                           |
| `typedRoutes`                                         | Stable                                  | Not used, sadra.nl does                                                                   | Catches wrong links, no speed                                                                                                                                              |
| `useOffline`                                          | Experimental                            | Not used                                                                                  | For a bad connection, not for speed                                                                                                                                        |
| Safe mode for images                                  | Experimental                            | Not used                                                                                  | Safety, not speed                                                                                                                                                          |
| Go routes                                             | Experimental                            | Does not fit                                                                              | Another language                                                                                                                                                           |

**sadra.nl** has `cacheComponents`, `partialPrefetching`, `typedRoutes`, the React Compiler and `optimizePackageImports`. Its public pages read no data at the build, as far as was checked. Ours read everything, also the header.

**shiftpilot** has no Cache Components. Its public pages are made at the first visit and then kept: `generateStaticParams` returns an empty list. Its links load ahead when a pointer, finger or keyboard reaches them.

## 3. Cache Components and partial prefetching

**Switching on:** probably possible with Payload 3.97, not proven. **Instant pages from it:** not with the present build, because the build has nothing to put in the pages.

| What stands in the way                                                                                                                                                                         | Evidence                                                                                                               | Solution                                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The build has no data.** Header, footer and text come from Medusa and Payload. With `connection()` the prepared page is nearly empty; without it the build asks a database that is not there | `specs/002-base/spec.md:21`, `components/frame/frame-data.ts:189-200`                                                  | A decision, below                                                                                                                                                                                                 |
| **60 seconds is too short.** The shared part that links load ahead only takes data that may be 5 minutes old in the browser; an `expire` under 5 minutes is left out of prepared pages         | `docs/api-reference/functions/cacheLife.md:270-272`                                                                    | Allow 5 minutes in the browser. The cart and the order still read the real price                                                                                                                                  |
| Payload 3.97 only puts a `Suspense` around its admin                                                                                                                                           | `@payloadcms/next/dist/layouts/Root/index.js:33-38`                                                                    | `instant = false` and `await connection()` in our three files in `app/(payload)/`. This copies [Payload's own repair](https://github.com/payloadcms/payload/pull/18694), which is in 4.0 beta. Not proven on 3.97 |
| More repairs of the admin, such as old data after going back                                                                                                                                   | Named in that pull request, #18702                                                                                     | Test the admin by hand, or wait for Payload 4                                                                                                                                                                     |
| The clock is read outside a cache                                                                                                                                                              | `server/keep.ts:41`, `server/shop.ts:466`, `components/frame/frame-data.ts:231`, `blocks/google-map/google-map.tsx:73` | `await io()` inside Suspense, or inside the cache. `instant = false` does not help (`docs/guides/migrating-to-cache-components.md:84`)                                                                            |
| Two old settings give an error                                                                                                                                                                 | `app/mail/gabarito-latin.woff2/route.ts:6`, `app/staff/start/route.ts:9`                                               | Remove them                                                                                                                                                                                                       |
| Layouts wait for the visitor                                                                                                                                                                   | `app/(site)/layout.tsx:24`, `app/(checkout)/layout.tsx:23`                                                             | Move into Suspense; the checkout keeps `instant = false`                                                                                                                                                          |
| An error of our own loses its kind in `'use cache'`                                                                                                                                            | `server/shop.ts` uses `instanceof Refused`                                                                             | Keep `keep.ts`; `unstable_cache` may stay (`docs/guides/migrating-to-cache-components.md:419`)                                                                                                                    |
| Next.js promises this only on Node.js                                                                                                                                                          | `docs/api-reference/config/next-config-js/cacheComponents.md:31`                                                       | sadra.nl runs it on Bun; test here                                                                                                                                                                                |

Three ways to give the pages their data:

| Way                                                                           | For                    | Against                                                                                                                                                                                  |
| ----------------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Make pages at the first visit, without Cache Components**, as shiftpilot | No data at the build   | Pages must not read the query, a cookie or a header. An empty list is an error with Cache Components (`docs/guides/migrating-to-cache-components.md:611`), so it is thrown away at way B |
| **B. Cache Components, with data at the build**                               | The complete new model | Breaks the rule of a build without a database                                                                                                                                            |
| **C. Cache Components, build without data**                                   | No new rule            | The prepared page is only a waiting look                                                                                                                                                 |

**Chosen on 27 December: C, without the waiting look.** The language is a parameter above the root layout. When a build does not know such a parameter, Next.js never sends a half page for it: it waits for the whole page at the first visit and keeps that (`next/build/static-paths/app.js:215`, `next/build/templates/app-page-runtime.js:389,752`). So the build needs no data, and a kept page has its own status and no late part. The rules: [store-api.md](../contracts/store-api.md#pages-kept-whole).

| Step                                       | State                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Where the build gets its data           | Nowhere. It knows only the language `-`, and `lib/i18n/request.ts` stops there                                                                                                                                                                                                                                                                                                                                                          |
| 2. Five minutes in the browser             | Not needed: that limit is for `'use cache'`, and our data is kept by `unstable_cache`. A page loaded ahead still lives 30 seconds                                                                                                                                                                                                                                                                                                       |
| 3. Trial with both settings                | Built and measured on 27 December, and again on 28 December                                                                                                                                                                                                                                                                                                                                                                             |
| 4. Two old settings                        | Removed. The letters of the mails are read with `'use cache'` at the build                                                                                                                                                                                                                                                                                                                                                              |
| 5. The admin                               | `instant = false` and `connection()` in the three files. To be tried by hand                                                                                                                                                                                                                                                                                                                                                            |
| 6. `instant = false`                       | On the root layouts, which covers every page below                                                                                                                                                                                                                                                                                                                                                                                      |
| 7. The clock                               | `lib/present-moment.ts`, as Next.js itself advises (`next/server/node-environment-extensions/date.js:8`), and `shopTime` for every date in words ([why](../contracts/store-api.md#pages-kept-whole)). Found in the trial of 27 December: the year in the footer stopped every page                                                                                                                                                      |
| 8. One page at a time                      | Home, dish, package, article and most pages of texts are kept, not the order page and the list of the knowledge base, because they read the query. The menu reads its filter only in the browser, or it would be made at every visit                                                                                                                                                                                                    |
| 9. `partialPrefetching`                    | Off for the whole site, and on per page for the pages that are kept ([why](../contracts/store-api.md#pages-kept-whole)). Every link waits for 80 ms of rest before it loads anything ahead                                                                                                                                                                                                                                              |
| 10. `when-made.test.ts`                    | Replaced                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 11. Left pages                             | `template.tsx` empties a left page, so the searches below find nothing. The bar of a page and the footer of the home page take their mark away in the same moment. Emptying comes a moment after hiding, so what searches the page while it changes skips what is hidden: `isWindowOpen` for the cookie notice and `features/dish/order-window-place.tsx`. Another query in the same address hides nothing: the page stays the same one |
| 12. The back button and windows            | Cache Components puts the frame in an `<Activity>`, which React brings to life after the router. Our listener for Back then came second. `instrumentation-client.ts` now starts it first ([own code](../../006-design-base/spec.md))                                                                                                                                                                                                    |
| 13. Reports of a fault                     | `Date.now()` in a log line and a random number of Sentry stop a page that is being made, and just then Medusa is silent. `apps/web/src/server/outside-page.ts` takes both outside of the page. The shared files of `packages/observability` stay as in the other projects                                                                                                                                                               |
| 14. Typed text that asks before it is lost | Nothing to do: React cleans the effects of a hidden page, so its question, `beforeunload` and the hold on Back are gone. The same for the count of waiting buttons                                                                                                                                                                                                                                                                      |
| 15. The age of a page                      | `expireTime` is 1 hour, as the contract says. Without it the first visitor after a quiet night saw the page of the evening before                                                                                                                                                                                                                                                                                                       |

### Styles and searches that reach a left page

**Without `cacheComponents` a left page is not kept in the document.** Read in Next.js 16.5.3: one page is kept without `cacheComponents` and three with it (`next/client/components/bfcache-state-manager.js:13`), and only then a left page stays in the document, inside a hidden `<Activity>` (`next/client/components/layout-router.js:518-519`). The switch is `config.cacheComponents` (`next/build/define-env.js:55,86`). Payload only reads it (`@payloadcms/next/dist/withPayload/withPayload.js:26`). So this counts for the branch only.

Two corrections. The open page always stands before the left ones (`next/client/components/bfcache-state-manager.js`), so a search for one fixed id already found the right part. And the list misses `data-messages-beside` and the colours of `components/page/panels.tsx:39-43`. All of them are solved by emptying a left page.

With Cache Components these places must change in the same merge. `:has()` and `querySelector` also find what is hidden. React does run the clean-up of effects when it hides a page, so a mark that an effect sets on `<html>` and takes away again is right, as `usePageMark` of sadra.nl does.

| Mark of a page              | Set in                                                                                    | Read in                                                                                                 | What goes wrong on the next page                                        |
| --------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `data-page-bar`             | `components/frame/page-bar.tsx:9`, for a dish, a package, the menu, the cart and catering | `components/frame/order-bar.tsx:70`, `packages/theme/src/tokens.css:334`                                | The order bar is missing, and messages keep room for a bar that is gone |
| `data-no-order-bar`         | `components/frame/no-order-bar.tsx`, for the menu designs and the checkout                | `components/frame/order-bar.tsx:70`, `components/ui/sonner.tsx:44`, `packages/theme/src/tokens.css:339` | The order bar is missing, and messages stand too low                    |
| `data-messages-above="bar"` | `components/frame/order-bar.tsx:37`, also inside a page through `PageBar`                 | `packages/theme/src/tokens.css:339`, `lib/focus-in-view.ts:5`                                           | Room for a hidden bar, and the hidden bar is measured                   |
| `data-menu-board`           | `blocks/menu-board/menu-board.tsx:80`                                                     | `components/frame/site-footer.tsx:364`                                                                  | Too much room under the footer                                          |
| `data-sign-in-form`         | `features/account/sign-in/sign-in-card.tsx:218`                                           | `components/frame/order-bar.tsx:70`                                                                     | The order bar is missing on a low screen                                |
| `data-search-tips`          | `features/search/search-suggestions.tsx:293`, when the field stands in a page             | `components/frame/order-bar.tsx:70`                                                                     | The order bar is invisible                                              |
| `data-checkout-part`        | `features/checkout/checkout-parts.tsx:111`                                                | `features/checkout/checkout-steps.tsx:126`                                                              | The steps stay above a page without them                                |

These searches in the whole document can find a part of a left page first:

- What was typed: `components/messages/shown-messages.tsx:145`, `components/frame/keep-presses.ts:102`, and `KEPT_FIELD` in `features/account/frame/session-watch.tsx`. A left form then counts as filled in.
- The title or the main part: `features/account/preferences/allergen-consent.tsx:21`, `features/dish/order-window.tsx:117`.
- Buttons and links that open something: `features/dish/order-window-place.tsx:33`, `features/dish/order-window.tsx:88`, `features/menu/catalogue/chosen-filters.tsx:18`.
- Fixed ids that two pages of the same kind both have: `features/checkout/checkout-form.tsx:131,135`, `features/checkout/checkout-steps.tsx:43`, `features/requests/request-start.tsx:55`, `features/menu/card/use-menu-guide.ts:180,221`, `features/menu/catalogue/catalogue-wish.tsx:112`, `features/cart/page/line-focus.ts:20,23`, `features/account/addresses/opened-title.tsx:17`, `features/account/addresses/address-card.tsx:86`, `features/account/overview/claim-orders.tsx:57`, `views/parts/contents.tsx:50`.

These stay right, because the mark stands in the shared layout and not in a page: `data-site-footer`, `data-sonner-toast` and `data-consent-notice`. `:has()` inside one part, such as a field or a card, only sees its own page. The menu screens in `features/menu-designs/screens.css:12` have a layout of their own.

### Which pages suit way A

| Page                        | Suits                       | First                                                                                                                                                                                       |
| --------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dish, package               | Best candidates, not proven | The conditions below                                                                                                                                                                        |
| Article                     | Probably                    | Check that none of its blocks reads the query                                                                                                                                               |
| Home                        | Only below `[locale]`       | A page without a parameter would be made at the build                                                                                                                                       |
| Contact, about, legal, menu | Not in `[...path]`          | Give pages with a password, a list or staff parts a route of their own. A kept page may not start reading a cookie or the query later (`next/docs/messages/app-static-to-dynamic-error.md`) |
| Category, packages, search  | No                          | Filters are in the address                                                                                                                                                                  |
| Cart, account, checkout     | No                          | Personal                                                                                                                                                                                    |

Conditions for way A:

- `connection()` leaves the layout, so every page without a parameter that must not be made at the build needs its own. `account/voorkeuren` and `account/bewerken` have none in their page file now.
- A silent Medusa gives an error and not a kept "not found" (`views/parts/shop-answer.ts:10-13`). But the header and footer leave out what failed (`components/frame/frame-data.ts:98-124`), so a page with half a header could be kept. That has to become an error too.
- `server/keep.ts:45` can read outside `unstable_cache`, with a request that is never kept. Test that this does not turn a kept page into an error.

A page older than 60 seconds is then shown once more while the new one is made. That breaks the present promise. The changes that Medusa and Payload report still clear it at once.

## 4. Changes, best first

Gains are expectations until a real build is measured. Effort: S is hours, M is one or two days, L is more.

| #   | State on 27 December, 16:30          | Commit or reason                                                                                                                                                                                                                                         |
| --- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Done**                             | `f6858d451`, `28e81fa41`: after 80 ms of rest, only public pages (`lib/i18n/link.tsx`). A page loaded ahead is used for 30 seconds (`staleTimes` in `next.config.ts`). On a phone only a touch longer than that counts: links in view load nothing ahead |
| 2   | **Done**, about 30 kB instead of 200 | `61499fe85` for the cart, the menu, the order page, the checkout, signing in and the dishes of the home page; `17d43bf36` for what was left and worth it. See below                                                                                      |
| 3   | **Replaced by 10**                   | On the branch of 10 these pages are kept after the first visit, and `connection()` is out of the layout. Without that branch it still stands there                                                                                                       |
| 4   | **Done**                             | `4684247e6`, `cfcd8a6a9`; the owner agreed (C83)                                                                                                                                                                                                         |
| 5   | **Done**                             | `d4cd3166a`, `1a3db8b5b`, `bfeecac77`                                                                                                                                                                                                                    |
| 6   | **Done**                             | `113242253`                                                                                                                                                                                                                                              |
| 7   | **Open**                             | No `loading` file or Suspense on category, packages and search. Change 1 covers a mouse and a keyboard, and hardly a finger. Cache Components asks for the same Suspense, so do it there                                                                 |
| 8   | **Partly done, open**                | `18ea33408` sends only the shown parts of a dish, `6d0abc425` each drawing once. The structured data still stands in the page twice: as HTML and in what Next.js sends to React                                                                          |
| 9   | **Done**                             | `ed692781f`                                                                                                                                                                                                                                              |
| 10  | **Done on 28 December**              | [P32](../../032-kept-pages/spec.md)                                                                                                                                                                                                                      |

None was refused.

| #   | Change                                                                                                                                                                                                                                                                                                                                                                                  | Expected gain                                                                   | Effort | Risk                                                                                                                                                           | Collides with                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1   | Load a page ahead when a pointer, finger or keyboard reaches its link, as the `IntentLink` of shiftpilot, but with `prefetch={true}`, because that loads the whole page ahead, also one that is made per visit (`docs/api-reference/components/link.md:303`). On a phone at most a few main links in view. Only public pages: not account, cart, checkout or addresses that are no page | A click can show the page at once                                               | S to M | Each one is a whole page for the server; the menu has 205 links, so never all links in view. A loaded page may be 5 minutes old: set `staleTimes.static` to 60 | Languages: links are changed there. Cart: its links stay as they are |
| 2   | Split the 10 designs, so a page brings only its own code. Heavy parts through `lazy()` in a client component, or a route per kind of page                                                                                                                                                                                                                                               | Up to about 200 kB less on contact, menu and home, judged by the package page   | M to L | A part appears late when it is split wrongly                                                                                                                   | Languages moves the same files                                       |
| 3   | Keep dish and package pages after the first visit (way A), then articles and home. Only useful together with 4                                                                                                                                                                                                                                                                          | No making of the page for most visitors                                         | M      | Old page once; memory; the conditions in part 3                                                                                                                | **Languages**, **Bun AOT**                                           |
| 4   | Do not let a visitor wait for `keep.ts` or for the list of addresses: give the kept answer and renew behind it                                                                                                                                                                                                                                                                          | Removes up to 2 s per read and up to 3 s before the page, after a quiet minute  | S      | One visitor sees an answer older than 60 s; needs a decision                                                                                                   | None                                                                 |
| 5   | Load the cookie notice, messages and order questions only when needed                                                                                                                                                                                                                                                                                                                   | Part of the 321 kB of the layout; to be measured                                | M      | Notice must still come before measuring                                                                                                                        | Cart                                                                 |
| 6   | **Done.** Brotli at Traefik, which asks Next.js for a plain answer, because a proxy normally leaves an answer that is already gzip alone. Not with `compress: false`: a site without the proxy still packs                                                                                                                                                                              | CSS from 88 to 63 kB at the very best, at the highest setting; less in practice | S      | Work for the processor                                                                                                                                         | None                                                                 |
| 7   | A `loading` file or Suspense on category, packages and search                                                                                                                                                                                                                                                                                                                           | Something changes at once after a click                                         | S to M | A look that hides too much. Change 1 may be enough                                                                                                             | Languages                                                            |
| 8   | Send less in the page: the structured data of the menu is 64 kB and stands in it twice; a row of the home page is 97 kB                                                                                                                                                                                                                                                                 | Smaller pages, less work on a phone. Little after compression                   | M      | Google must keep its data                                                                                                                                      | None                                                                 |
| 9   | Give the menu screens a style file of their own                                                                                                                                                                                                                                                                                                                                         | About 10% of the CSS, an estimate                                               | S      | A class that is missing on a screen                                                                                                                            | None                                                                 |
| 10  | Cache Components and partial prefetching                                                                                                                                                                                                                                                                                                                                                | Every page opens from a prepared part                                           | L      | Admin of Payload, Bun, freshness                                                                                                                               | All three                                                            |

Do a real build and a measurement on a phone profile **before** 1, and after every change.

### Change 2: what splits and what does not

`dynamic()` in `views/index.ts` splits only the code of the server. A client file with `dynamic()` does split: Turbopack gives the imported file its own group of files, and the server puts a preload for them in the HTML (`next/shared/lib/lazy-dynamic/preload-chunks.js`). In the build of 13:29 the cart, the menu and the other parts of `61499fe85` stand in such groups (`react-loadable-manifest.json` of the route), outside the first load.

Weighed with the module graph of the analysis of 27 December 13:04 (`next analyze export`). All designs and blocks together brought 97 kB on top of the layout, so 200 kB was never there to win. Sizes are what only that part brings:

| Part                                                                       | Size             | Now                                                                              |
| -------------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------- |
| The layers of the home page, with the scroll code of the animation library | 12 kB            | Gone on 28 December: the parts stand still                                       |
| Dish cards of a chosen selection and of the welcome page                   | 12 kB            | Late, `blocks/product-selection/on-demand.tsx` and `features/menu/on-demand.tsx` |
| The sliding row, with its library                                          | 11 kB            | Late, `components/page/on-demand.tsx`                                            |
| Search, choices and pages of the list of articles                          | 8 kB             | Stays: four parts on the first screen                                            |
| About 40 others                                                            | 0.1 to 4 kB each | Stay: a file of their own costs a request                                        |

Together 35 kB; packed as files about 30. The home page itself gets nothing lighter: it needs its layers. A route per kind of page would win the same and need the design of a page in the proxy, so it was not chosen.

Rules for a late part: a whole part and never one per card, because each shows its own notice when its file fails; no `loading`, so the HTML of the server stays. After a click inside the site a late part asks one request more than before, while the old page stays. With Cache Components nothing changes: these are client files, and their HTML can stand in the prepared page.

Not split and not a mistake: `check-page-weight.ts` counts what a route loads first. It does not count late parts, so the home page seems 12 kB lighter there and is not.

### What the first load carries

Counted on 27 December from the module graph of 13:04 and the build of 13:29, with today's imports. For commit `efb3cd269` the counted sum came within 2% of the measured weight of a dish list, a dish, the home page and the checkout. Sizes are gzip. A new build has to confirm them: `bun run weight`.

| Part                                                     | Home    | Dish    | Not found | Needed at once                       |
| -------------------------------------------------------- | ------- | ------- | --------- | ------------------------------------ |
| React and Next.js                                        | 176     | 172     | 154       | Yes                                  |
| Own code                                                 | 121     | 144     | 10        | Mostly                               |
| Sentry                                                   | 82      | 82      | 82        | No: now late                         |
| Base UI: header, phone menu, windows, fields             | 74      | 75      | 6         | Partly                               |
| zod, the small one, at most                              | 20      | 20      | 20        | Yes, but no longer in the start code |
| Showing the texts of a language                          | 8       | 8       | 0         | Yes                                  |
| Dates                                                    | 10      | 10      | 0         | Yes                                  |
| tailwind-merge                                           | 8       | 8       | 8         | Yes                                  |
| Forms: react-hook-form                                   | 0       | 13      | 0         | No: now late                         |
| The rest: icons, the sliding row, filters in the address | 10      | 16      | 1         | Mostly                               |
| **Together, as measured**                                | **507** | **547** | **280**   |                                      |

The parts are counted; React and Next.js is what remains of the measured weight, with the small part of Motion (5 to 9 kB) in it.

"Not found" is `/_not-found`, what every page brings. A visitor with a wrong address gets `~missing` with the whole frame, about as heavy as the home page.

| Change                                                                    | Expected                                                                                                                                       |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Sentry loads when the page is quiet, or at the first error                | About 82 kB less on every page; the same bytes come later                                                                                      |
| The look of a broken page loads when a page breaks                        | 7 to 17 kB less on every page of the site                                                                                                      |
| The form for a stock alert only for a dish that is sold out               | 14 kB less on a dish                                                                                                                           |
| A request form only on a page that shows one                              | 19 kB less on content, articles and dish lists                                                                                                 |
| No large part of Motion on the home page, in the cart and in the checkout | About 41 to 44 kB less each. On the home page and in the cart it was a late part that shows at once, so `bun run weight` does not see it there |

The start code also lost zod with Sentry, so `/_not-found` loses about 97 kB.

The second round of 27 December:

| Change                                                                                                          | Expected                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| The window of the phone menu loads on a narrow screen only, after the start                                     | 23 kB less on most pages, 7 to 16 where folding parts stay. A computer never gets it, a phone gets it later                                       |
| The window that asks for a yes or no loads after the page that can open it                                      | 14 to 17 kB less on the details of the account, on paying an order and on most account pages                                                      |
| The library for phone numbers loads at the first focus, or when a number is filled in. Every check waits for it | 29 kB less on the details of the account; in the checkout it was a late part that shows at once                                                   |
| The sign-in card glides without Motion                                                                          | 44 kB less on the pages for a sign-in link and a forgotten password. On the other pages that ask to sign in it was a late part that shows at once |

What `bun run weight` should show, in kB. "Expected" is the measured weight less the counted difference:

| Page                   | Measured at `efb3cd269` | Expected |
| ---------------------- | ----------------------- | -------- |
| Home                   | 507                     | 393      |
| Dish                   | 547                     | 410      |
| Dish list              | 559                     | 434      |
| Content                | 576                     | 451      |
| Article                | 572                     | 447      |
| Search                 | 544                     | 431      |
| Packages               | 520                     | 405      |
| Checkout               | 449                     | 323      |
| Paying an order        | 499                     | 348      |
| Account                | 520                     | 405      |
| Details of the account | 582                     | 438      |
| Sign-in link           | 554                     | 398      |
| Forgotten password     | 571                     | 415      |
| `/_not-found`          | 280                     | 184      |
| Menu screen            | 353                     | 265      |

Left:

- The menu of the computer, 33 to 41 kB. The search in the header of a phone uses the same part of Base UI. Its buttons work only inside that part, so loading it later means replacing the links of the header while somebody reads or tabs through them, or an own menu.
- Dates, 10 kB: the opening hours in the footer and the state of the shop are shown with them at once.
- zod, at most 20 kB: the cookie choice, the speed of the page and the origin of an order are read with it at once.
- The sliding row on a dish (9 kB) is on the page anyway. Google's script loader (7 kB) decides when measuring starts.

## 5. Running work

| Work                         | Collision                                                                                                                                                                                                                                                                                                                  | What to do                                                                                                                                                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Languages**                | The most urgent. Its specification reads the language from a header and rules out `generateStaticParams` (`specs/031-languages/spec.md` on its branch, the table of differences). That closes way A, and leaves the prepared page of Cache Components nearly empty. `[locale]` itself is a help: it gives home a parameter | Before it is merged: take the language from the address in pages, and the header only in actions and route handlers. Six languages also means six times as many kept pages                                                  |
| **Bun AOT, read-only files** | The branch had nothing written yet, so this follows from the settings of sadra.nl. Kept pages stay only in memory and are made again after each release. sadra.nl also turns off the disk cache for photos                                                                                                                 | Give the photo cache a folder that can be written, or check that photos are not made again at every request. Look at `cacheMaxMemorySize`: 50 MB is little for 166 addresses in six languages, and the site may use 1536 MB |
| **Instant cart**             | Small. It no longer makes the whole page again after a change, which suits kept pages                                                                                                                                                                                                                                      | Merge it first. The count of the cart must stay in the browser                                                                                                                                                              |

## 6. Not proven

- Any time of a real page, and LCP, INP and CLS.
- The JavaScript that a browser really loads. The build says it, no browser confirmed it.
- Times of Medusa: it refused the example keys, and other keys were not looked for.
- How often a visitor waits in `keep.ts`, and how long.
- That Payload 3.97 works with Cache Components after the repair in part 3.
- That kept pages and Cache Components work in our Bun AOT build.
- Whether every block of an article stays away from the query.
- The gain of changes 1 to 10 in a browser. For change 2: `bun run build`, then `bun run weight` in `apps/web`, before and after `17d43bf36`.

## Sources

Documentation inside Next.js 16.5.3, and [16.3](https://nextjs.org/blog/next-16-3), [16.4](https://nextjs.org/blog/next-16-4), [16.5](https://nextjs.org/blog/next-16-5), [chunking](https://nextjs.org/blog/turbopack-chunking), [Payload #18694](https://github.com/payloadcms/payload/pull/18694).

## 1 January 2027: photos and measuring on a phone

Nearly all customers use a phone, so the phone comes first (C112). What a Pixel 7 loads before anybody scrolls, live before and the built site after:

| Page       | Photos before | Photos after |
| ---------- | ------------- | ------------ |
| Home       | 644 kB        | 56 kB        |
| Order page | 621 kB        | 66 kB        |
| Packages   | 214 kB        | 34 kB        |
| A dish     | 161 kB        | 40 kB        |
| Cart       | 429 kB, empty | 12 kB        |

- **Only when it comes near.** A browser starts a lazy photo up to 2,500 pixels away, also far to the side in a row. `load-near.ts` keeps a photo out of its reach until it is 600 pixels below the screen or 200 beside it. Without scripts, and in a browser that does not know `scripting`, the browser decides, as before.
- **Sharp enough.** A dense screen gets 0.7 of its points, about two for each CSS pixel. More cannot be seen on a photo of food, and costs about twice as much. `auto` in `sizes` is gone, because nothing can be taken off it.
- **Kept a year.** A photo never changes at its address: every upload gets a name of its own, and the address no longer holds the release.
- **Tag Manager**, 193 kB, starts at the first touch, key or scroll, or after 4 seconds. A visitor from a campaign does not wait, or the campaign would be lost. A visit that ends earlier without a touch is not counted.
