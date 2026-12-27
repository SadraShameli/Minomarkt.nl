# Contract: Content and Shop Together

## Who owns what

| Medusa                                                                                                                                                                 | Payload                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Everything of a dish, category, choice and package: name, text, price, stock, terms, search title                                                                      | Pages, articles, questions, quotes, logos, menus, menu designs, footer, page settings, redirects                                                                              |
| Which photo a dish has: the photo's number and address                                                                                                                 | The photo file itself, its folder and its alternative text                                                                                                                    |
| Opening hours, company data and every shop setting, with the logo (`company.logo`) and the photo of the business (`restaurant.photo`) as number and address of a photo | Only page settings: links to pages (also the welcome page and "Over ons"), footer, packages page, error pages, the icon of the site and the standard picture for social media |

- Payload refers to a dish, category, package or choice group by Medusa's id. The page reads name, price and photo at that moment. An id that no longer exists shows nothing and gives staff a note.
- The dashboard reads Payload's photos through `GET /admin/shop/photos`, for the owner. A widget at the dish in Medusa opens them and stores the choice as the product's image, with the photo's number. `replace-photo` puts a new file under the same number, so it changes everywhere. In use, or no answer from Medusa: a photo cannot be deleted.
- The dashboard never edits a page, and Payload never edits a dish.

## Reading

`apps/web/src/server/` holds the only two doors: `shop.ts` (Medusa, with the site key) and the folder `content/`, one file per subject (Payload's own functions in the same process). Pages and actions use only these. Both use the cache names below. `session.ts` is the only file that writes the cookie of a signed-in customer. All three are P06's.

Medusa reads from the site only through the internal addresses in [machine-addresses.md](machine-addresses.md#internal-addresses): photos, page records for the search, and the categories of the menu page (`GET /internal/menu-book`, P27).

| Cache name                                                                                             | Cleared by                |
| ------------------------------------------------------------------------------------------------------ | ------------------------- |
| `menu`, `dish:<id>`, `package:<id>`, `category:<id>`                                                   | `shop.dish.changed`       |
| `settings`, `hours`                                                                                    | `shop.settings.changed`   |
| `page:<id>`, `menus`, `site`, `redirects`                                                              | Payload, after saving     |
| `content`, on everything read from Payload, because a page shows addresses and photos of other records | Payload, after every save |

**Languages.** Payload keeps the words of a page in all languages of `Locale`, with Dutch where one is missing. `readKept` puts the language in the name of the cache; the lists of addresses, redirects and the sitemap are always asked in Dutch. Which fields have a language: [P31](../../031-languages/spec.md#payload).

A cached part never holds anything of one visitor. Cart, account and order parts are loaded apart, so a page can come from the cache and still show the visitor's cart.

Both doors remember through `keep.ts`, on `unstable_cache`, and not with `use cache` and `cacheTag` as sadra.nl: in production the memory that Next.js 16.5 has for `use cache` gives nothing back once `revalidate` has passed, so a read that fails has no old answer left, and the shop promises that the last answer stays ([store-api.md](store-api.md#fresh-data)). `keep.ts` gives an answer older than 60 seconds at once, while `unstable_cache` renews it behind the page, and waits only for one older than 1 hour. Only a cache handler of our own could keep it, and that is more code than `keep.ts`.

## Staff sign-in for Payload

Payload has no passwords of its own. Its admin accepts a staff member of Medusa through Payload's custom sign-in:

1. Someone without a session is sent to the staff address, signs in there with the second step, and comes back with a code that works once and for 60 seconds (`POST /admin/shop/content-link`).
2. The site's server exchanges the code at Medusa (`POST /internal/staff/exchange`) for the person and the role, and sets its own cookie (`__Host-`, `HttpOnly`, `Secure`), tied to that person's Medusa session. Another person who signs in in the same browser never gets the first one's Payload session.
3. At every request Payload asks Medusa (`POST /internal/staff/check`) whether the person is still on and which role they have (`requireStaff`). No answer within 3 seconds counts as "not signed in".

Owners edit everything. Staff have no rights in Payload, because the inventory gives them no action there. They come back signed in at the site only to download the menu designs. This way worked on 26 December: the code worked once, also when sent ten times at once, not in another browser, and not without the second step; a removed person was refused at the next click. A cookie shared by both addresses is refused, because that cookie alone opened Medusa's staff addresses.

## Preview, planning and versions

|                   | Dishes and packages                                                                                                                              | Pages                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Draft and publish | Medusa's product status                                                                                                                          | Payload                                                                                           |
| Planned           | `publish_at` with the job `publish-planned`                                                                                                      | Payload's planned publishing. Its clock starts with the first question to Payload after a restart |
| Earlier versions  | `catalogue_version`                                                                                                                              | Payload's versions. A replaced photo is not kept (C63)                                            |
| Preview           | The site's preview mode, with a signed code for one dish that works for one hour. `GET /dishes/:address` and `/packages/:address` take that code | Payload's live preview, for pages, articles, questions and menus                                  |

## Page blocks

One folder per block in `apps/web/src/blocks/<name>/`, with the fields (`config.ts`) and the part that shows it (`<name>.tsx`). The 26 names and their fields are the list in inventory.md, "Page blocks". Blocks that are a screen (cart, checkout, account, menu) only place the feature; the feature lives in `src/features/`.

| Agreement                                     | Detail                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What a block gets                             | `{ block, page, place }` and the search parameters. `page` has title, address and all blocks of the page. `place` is `whole` when the block is the page's screen, and `part` when it stands among others                                                                                                                                                   |
| Screen blocks                                 | Product overview, Cart, Checkout, Account dashboard, Welcome offer and Menu board. Such a block gets the whole page and shows the other blocks of that page itself                                                                                                                                                                                         |
| Known pages                                   | Home, catering and contact are one block each, with exactly the fields of that page; the block gives the page its view in `src/views/<name>/` (P23). Shop, about, articles, menu and the legal pages have a view there that places their blocks. Other pages show each block in its plain look                                                             |
| Name                                          | The slug of a block is the name of its folder, also in `address.ts`, which gives `cart`, `afrekenen` and `account` only to a page with the block `cart`, `checkout` or `account-dashboard`                                                                                                                                                                 |
| Fields                                        | Every field that today's code has counts, also where the inventory does not name it. The list per block is its `config.ts`. Every block that can stand anywhere has "Anchor"                                                                                                                                                                               |
| Large parts for the browser                   | One address of Next.js serves every page of Payload, so a page would load the scripts of all blocks and views. A large part that only some pages need goes through `on-demand.tsx` beside it, a client file with `next/dynamic`. `dynamic` in a Server Component does not split them. It keeps the server's HTML and gets no `loading`, so nothing flashes |
| Large files                                   | Up to 100 MB. They go to `/api/media`, which `proxy.ts` does not touch ([machine-addresses.md](machine-addresses.md#addresses-for-visitors))                                                                                                                                                                                                               |
| Adding a block, global, plugin or menu design | One file in its folder, and a line in its list: `content/lists/`, for a plugin `payload.config.ts`, and for the look of a block `views/block-views.ts`                                                                                                                                                                                                     |

| Blocks                                                                                                                                                                                   | Part                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Accordion, Company details, Counter, Hero header compact, Image grid, Knowledge base, Latest articles, Ordering facts, Photo gallery, Shop hero, Slider quote, Split content, Split icon | P23                                                                    |
| Product overview, Product selection, Bundle                                                                                                                                              | P11                                                                    |
| Cart, Welcome offer                                                                                                                                                                      | P12                                                                    |
| Checkout                                                                                                                                                                                 | P13                                                                    |
| Account dashboard                                                                                                                                                                        | P14                                                                    |
| Form                                                                                                                                                                                     | P22                                                                    |
| Menu board, Menu book                                                                                                                                                                    | P24. The menu card that Menu book shows is `features/menu/card` of P11 |
| Consent switches, Cookie list, Google map                                                                                                                                                | P26                                                                    |

The texts of the privacy and cookie page are written by P29, the cookie notice and the cookie list by P26. All say "je".

Payload never changes a table by itself (`push` is off), also not locally. After every change of a field: `payload migrate:create <name>` in `apps/web`, and commit its files.
