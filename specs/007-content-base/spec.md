# P06 Content Base

This file repeats no rule. Where it is shorter than the overall spec, the overall spec counts.

## What it does

**For the owner:** one place, Payload's own admin in Dutch, for pages, articles, questions, quotes, partner logos, menus, photos in folders and the settings of the menu designs. The owner signs in once, at the staff dashboard, and can preview, plan, publish and restore.

**For customers:** pages that never wait for new data and follow a change at once, with photos in the right size and without hidden location data.

**For other parts:** the only two doors to data for the site, `server/shop.ts` and `server/content/`, the one file for a customer's session, `server/session.ts`, the cache names, and folders in which each part adds its own block, global or design without changing a shared file.

## Scenarios

### Signing in

1. **Given** someone without a session, **When** they open `/admin`, **Then** they go to the staff address, sign in there with the second step, and come back signed in.
2. **Given** a code that was used, is older than 60 seconds, or is opened in another browser, **When** it is sent, **Then** it is refused.
3. **Given** a signed-in owner who is removed or becomes staff, **When** they click anything in Payload, **Then** it is refused at that click.
4. **Given** a member of staff who is not an owner, **When** they open `/admin`, **Then** they read that only the owner can change the content, and see no content.
5. **Given** two owners who use one browser after each other, **When** the second one signs in, **Then** Payload shows the second person.
6. **Given** another website that sends a request with the owner's cookie, **When** it arrives, **Then** it is refused.

### Photos

7. **Given** a photo from a phone with a place in it, **When** it is uploaded, **Then** the stored file has no place, time or camera in it, and stands upright.
8. **Given** a file that is called `.jpg` but is something else, a file of a kind that is not on the list, or one that is too large, **When** it is uploaded, **Then** it is refused with a Dutch reason and nothing is stored. A photo of up to 20 MB is stored whole.
9. **Given** an SVG with a script in it, **When** it is uploaded, **Then** the script is gone. What cannot be cleaned is refused.
10. **Given** a photo that is used on a page, a dish, a category and a package, or as the logo or the photo of the business in the settings, **When** the owner puts a new file under it, **Then** all of them show the new photo within one minute.
11. **Given** folders in folders, **When** the owner moves a folder into itself or into a folder below it, **Then** it is refused.
12. **Given** a folder with photos or folders in it, **When** the owner deletes it, **Then** it is refused with the number of things in it.
13. **Given** a photo that is still used, **When** the owner deletes it, **Then** they read where it is used and it stays.
14. **Given** a new photo, **When** the first visitor opens the page, **Then** a fitting AVIF or WebP copy is made at that moment. No job is needed.

### Pages

15. **Given** a changed page, **When** the owner saves a draft, **Then** visitors see the old page and the owner sees the draft next to the form.
16. **Given** a planned page, **When** its time comes, **Then** it is live within two minutes, also when nobody opened Payload since the last start.
17. **Given** an earlier version, **When** the owner restores it, **Then** the page is as it was then, and the version of before the restore is still there.
18. **Given** a page with a password, **When** a visitor opens it, **Then** they see the title and a password field, and nothing of the content is in the answer.
19. **Given** a block with a dish that no longer exists, **When** a visitor opens the page, **Then** that dish is left out. The owner sees a note at the block and on the first screen of Payload.
20. **Given** pages, questions, quotes, logos and menu items, **When** the owner copies one or drags it to another place, **Then** the site follows that order.

### Reading and refreshing

21. **Given** a changed dish, setting or page, **When** the message to the site is lost, **Then** the first visit after 60 seconds starts the renewal, the visits after it show the change, and nothing older than 1 hour is shown.
22. **Given** Medusa gives no answer, **When** a visitor opens a cached page, **Then** the page is shown from the cache.
23. **Given** a visitor with a cart or account, **When** a page comes from the cache, **Then** nothing of that visitor is stored in the cache.

## Edge cases

- Two owners change the same page: Payload shows that someone else is busy and offers to take over. That is its own function.
- A page gets an address that another page, an article list or a fixed page of the shop has (for example `cart`): refused with the name of the page that has it.
- An address with a slash, capitals, spaces or accents: cleaned like today. A slash stays possible, because a page may stand under another one today.
- A planned page is planned by someone who has left since: it still goes live, because it was allowed when it was planned.
- The staff address or Medusa is down: nobody can sign in to Payload. Visitors notice nothing.
- An old upload that is not on the list of kinds (for example a video or a PDF): the data move (P30) reports it by name, and the lead asks before it is left out.
- Many wrong passwords for a page with a password: the limit on attempts answers.
- The disk with photos is full: the upload fails with a clear message, and the page keeps its old photo.

## When a page is made, and how old it can be

How old an answer may get, and why: [store-api.md](../001-nextjs-shop/contracts/store-api.md#fresh-data). What is older than 60 seconds is shown at once and renewed behind the page.

Read in the source of Next.js 16.5.3 and in every file of `apps/web/src/app`. The build makes no page of the shop, because it has no data. **A public page without a question is made at the first visit in its language and then kept whole; every other page is made at every visit.** Which ones, and why: [store-api.md](../001-nextjs-shop/contracts/store-api.md#pages-kept-whole). The layouts give the build only the language `-`, which no address reaches, and `lib/i18n/request.ts` stops there. A page never exports `dynamic` or `revalidate`, which Cache Components refuses. `tests/app/when-made.test.ts` guards this.

| Address                                                                                                                                         | Made                                                                                                        | Data kept, and made old by                                                                                                                                  | Oldest possible                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Home, content pages, articles, dishes, packages                                                                                                 | At the first visit in a language, then kept whole. With a question in the address: every visit              | Menu, reviews: `menu`. Settings, status: `settings`, `hours`. Payload: `content` and its own names                                                          | No limit for the page itself: once, after a quiet time. The moment for "open now" is that of the page, and the browser then follows the clock |
| Order page, lists, all packages, search, "Deze pagina is op"                                                                                    | Every visit, because of the question                                                                        | As above                                                                                                                                                    | 1 hour, only after a lost message                                                                                                             |
| Search at Algolia                                                                                                                               | Every visit                                                                                                 | Found numbers per word, by time only. Names and prices come from the menu                                                                                   | 1 hour                                                                                                                                        |
| `(site)/account/**`, `mijn-gegevens`, `afmelden`, `winkelmail`, `voorraadmelding`, `nieuwsbrief/bevestigd`, `bestelling-ontvangen`, the receipt | Every visit, by the layout and by the session or the question                                               | What belongs to the visitor: never. Around it: as above                                                                                                     | Own data 0, frame 1 hour                                                                                                                      |
| `(checkout)/**`                                                                                                                                 | Every visit, by the layout (`headers()`)                                                                    | Cart, order, times: never. Settings: as above                                                                                                               | Own data 0, settings 1 hour, whether ordering is on 0                                                                                         |
| `(preview)/**`, a dish with a preview code                                                                                                      | Every visit                                                                                                 | The draft: never                                                                                                                                            | 0                                                                                                                                             |
| `(payload)/**`                                                                                                                                  | Every visit, by Payload's own layout                                                                        | Payload keeps nothing here                                                                                                                                  | 0                                                                                                                                             |
| `/api/menu/dishes`, `/api/menu/packages`                                                                                                        | Every visit                                                                                                 | As the dish page; the browser keeps an opened window 60 seconds more                                                                                        | 1 hour; ordering reads the price again                                                                                                        |
| `sitemap.xml`, `robots.txt`, `manifest.webmanifest`                                                                                             | Every visit, only because each has its own `connection()`: Next.js makes these three at the build otherwise | As the pages                                                                                                                                                | 1 hour                                                                                                                                        |
| `feed`, `llms.txt`, `/internal/menu-book`, `search-pages`, `menu-designs`                                                                       | Every visit; a route with `GET` is never kept by itself                                                     | As the pages                                                                                                                                                | 1 hour                                                                                                                                        |
| Every address of a page (`proxy.ts`)                                                                                                            | Every visit                                                                                                 | The list of addresses, in memory: renewed behind a visit after 10 seconds, waited for after 1 hour and after a start. An unknown address asks again at once | 1 hour                                                                                                                                        |
| `/mail/logo.png`                                                                                                                                | Every visit                                                                                                 | The picture for 1 day, until something is saved in Payload; the mail program may keep it 1 day                                                              | 2 days, only after a lost message                                                                                                             |
| `/mail/gabarito-latin.woff2`, `/mail/gabarito-latin-ext.woff2`                                                                                  | **At the build** (`'use cache'`), the only two                                                              | Nothing: a file of the image                                                                                                                                | Until the next version                                                                                                                        |
| All other routes: `staff/**`, `api/**`, `/internal/**`, `.well-known`, `voorbeeld`, `menu-bestanden`                                            | Every visit                                                                                                 | Nothing of their own                                                                                                                                        | 0                                                                                                                                             |
| The two fault pages of Next.js itself, `/_not-found` and `/_global-error`                                                                       | At the build                                                                                                | No data in them                                                                                                                                             | Until the next version                                                                                                                        |

"Oldest possible" counts while Medusa and Payload answer. When they are silent, the last answer stays until they are back or the site starts again. The settings can be 5 seconds older, because Medusa keeps them that long itself.

`Link` loads a page ahead once a pointer, a finger or the keyboard rests on it for 80 ms, never for every link in view. Of a public page that is everything made of kept data, and the browser keeps it for 30 seconds (`staleTimes`), on top of the times above. Of a page of one visitor, or an address with a question, it is only what Next.js can make without asking Medusa: the waiting look of the account. That answer goes to this browser alone (`no-store`) and is never kept on the server. `mayLoadAhead` in `lib/i18n/link.tsx` decides which of the two. An answer above 2 MB is not kept at all (Next.js' own limit); the log then says so at every visit.

A route without a page that reads nothing of its visit, such as `feed`, `sitemap.xml` and `/mail/logo.png`, awaits `connection()` before it asks for data: Next.js would make it at the build otherwise, and there is no Medusa or Payload then.

## Own code, and why

| Own code               | Searched                                                                                          | Why not ready                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Sign-in strategy       | Payload's auth plugins; `payload-totp` (170 stars, refused)                                       | Payload's custom strategy is the official way; the meaning is ours |
| Two folder checks      | Payload's `folders/hooks`                                                                         | Payload allows both                                                |
| Cleaning SVG in a hook | svgo (22,894 stars, 230 million downloads a month, MIT) does the cleaning; the hook only calls it | Payload refuses but does not clean                                 |
| `shopItems` field      | Payload's relationship field                                                                      | It only knows Payload's own collections                            |
| `replace-photo`        | Medusa's `updateProductsWorkflow` does the writing for dishes                                     | It does not know who uses a photo                                  |
