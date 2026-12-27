# Plan: P06 Content Base

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md), F10

"Read" below means: read in the source of Payload 3.97.0, Next.js 16.5.3 or Medusa 2.25.5 on 26 December 2026. Nothing was run for this plan (C37). The earlier try-out of the sign-in, folders and photos is in the private folder `trials/staff-sign-in` and may be used as a start.

## Contracts it follows

[content.md](../001-nextjs-shop/contracts/content.md), [store-api.md](../001-nextjs-shop/contracts/store-api.md) ("Who talks to whom", "Fresh data"), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [admin-api.md](../001-nextjs-shop/contracts/admin-api.md) ("Who gets in"), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md) (internal addresses, `openPage`, the session), "What Payload keeps" in [data-model.md](../001-nextjs-shop/data-model.md).

## What is used first

| Need | Ready function | What we add |
| --- | --- | --- |
| Admin screens, Dutch texts | Payload's admin with `nl` from `@payloadcms/translations` | Dutch names and help texts of our fields |
| Drafts, versions, restoring, two people at once | `versions.drafts`, `versions.maxPerDoc`, document locking | Nothing |
| Planned publishing | `versions.drafts.schedulePublish` with Payload's jobs | The start of its clock, see "Planning" |
| Live preview | `admin.livePreview`, and `@payloadcms/live-preview-react` for a page made on the server | The address of the preview |
| Copying | Payload's own "Duplicate" | Nothing |
| Own order by dragging | `orderable: true` on a collection (read: `collections/config/types.d.ts`) | Nothing |
| Folders in folders | Payload's `folders` | Two checks, see "Folders" |
| Kind and content of a file | `upload.mimeTypes` and Payload's own check of the first bytes (read: `uploads/checkFileRestrictions.js`) | The list of kinds |
| Location data | Payload writes the file again through sharp, which leaves hidden data out (read: `uploads/generateFileData.js`, `optionallyAppendMetadata.js`) | The setting that makes it do so |
| Dangerous SVG | Payload refuses scripts, foreign content and `javascript:` in an SVG (read: `uploads/validateSvg.js`) | Cleaning before that check, with svgo |
| All sizes, AVIF and WebP | `next/image` | The widths and one component |
| Redirects | `@payloadcms/plugin-redirects`, which has Dutch texts | A target inside Medusa, see P25 |
| Search title and description of pages, articles and topics | `@payloadcms/plugin-seo`, which has Dutch texts | The checkbox "Niet in Google" (`meta.outOfGoogle`): `noindex`, and out of the sitemap and llms.txt |
| Rich text | `@payloadcms/richtext-lexical` | The list of allowed parts |
| Reading in the same process | Payload's Local API | One door, `server/content.ts` |
| Caching | Next.js' cache with tags | The names of content.md |

No screen of this part is made with shadcn: Payload's admin is ready (C5). The one screen for visitors, the password field of a page, is delivered as a function to P23, which owns the pages.

## Files

```text
apps/web/src/
├── payload.config.ts
├── content/
│   ├── lists/           make-lists.ts and the lists it makes
│   ├── sign-in/         strategy, cookies, questions to Medusa
│   ├── access/          who may read and write
│   ├── collections/     one file per collection
│   ├── globals/         one file per global
│   ├── plugins/         one file per plugin; other parts add theirs here
│   ├── fields/          fields that more than one collection uses
│   ├── folders/         the two checks
│   ├── hooks/           refresh, clean SVG, used photo
│   ├── admin/           small Payload components: to the staff address, missing dishes, shop items
│   └── start-data/      loaders for invented content
├── server/              shop.ts, content.ts, session.ts, cache-names.ts, photo.ts, preview.ts,
│                        page-password.ts
├── components/photo/    photo.tsx
└── app/                 (payload)/, staff/, internal/, (site)/voorbeeld/
apps/medusa/src/
├── api/internal/photos/, api/admin/shop/photos/, api/rules/content.ts
├── workflows/content/       replace-photo.ts, photo-use.ts
└── subscribers/site/        refresh.ts
tests/e2e/content/
```

## Decisions

### Each part adds a file, never a line in a shared file

Payload needs one list of blocks, globals and plugins. The parts build side by side, so such a list would be changed by nine parts at once. A folder cannot be read while Next.js builds, because Payload's config is loaded both by Next.js and by Payload's own commands. So `content/lists/make-lists.ts` reads these folders and writes `content/lists/made.ts` for Payload, in the order of the alphabet, and `content/lists/made-views.tsx` with the part that shows each block, for P23:

| Folder | Gives |
| --- | --- |
| `blocks/<name>/config.ts` | The page blocks |
| `content/globals/<name>.ts` | The globals |
| `content/plugins/<name>.ts` | Plugins and hooks of other parts, such as the redirects of P25 |
| `content/designs/<name>.ts` | The settings per menu design (P24) |

The made files are not in git. They are made before the site starts, before the image is built and before the type check.

### Sign-in

As in content.md. P03 makes Medusa's half (steps 2, 4 and the answer of 6, its task P03-T017), this part the site's half. The steps and their guards:

| Step | Where | Guard |
| --- | --- | --- |
| 1. `/admin` without a session goes to `/staff/start` | Payload's own `login` view, replaced by a redirect | A random state in a `__Host-` cookie for 10 minutes, with the page of the site to come back to |
| 2. The dashboard page `/app/inhoud/<state>` asks Medusa for a code | `POST /admin/shop/content-link` | `requireStaff`, second step done, state of 43 characters |
| 3. The browser comes back to `/staff/callback` | Site | State equals the cookie; goes on to that page, else to `/admin` |
| 4. The site gives code and state to Medusa | `POST /internal/staff/exchange` with `x-site-key` | Once, under a lock, within 60 seconds |
| 5. The site sets `__Host-staff`, `HttpOnly`, `Secure`, `SameSite=Lax`, 10 hours | Site | Holds a random handle, no person |
| 6. At every request | `POST /internal/staff/check` | Session at Medusa still there, person on, role |

- Requests that change something must come from the shop's own origin. A cookie alone is not enough.
- Payload's collection `users` holds the Medusa id and name only. Its password functions are off (`disableLocalStrategy`), and create, change and unlock are closed.
- Signing out in Payload ends only Payload's session and goes back to the dashboard. Signing out at Medusa ends both, because step 6 then fails.
- No answer from Medusa within 3 seconds counts as "not signed in".
- The state of step 1 is in the cookie `__Host-staff_state`.

### The session of a customer

`server/session.ts` has `readSession`, `writeSession` and `clearSession`, and is the only file that touches the cookie `__Host-mino_customer`: `HttpOnly`, `Secure`, `SameSite=Lax`, 14 days with "Ingelogd blijven", otherwise until the browser closes. It makes no token and knows no customer: P14 hands over the token with its end, and is the only one that writes or clears. P11 to P13 only read. It has nothing to do with the sign-in for Payload above.

### Who may do what

| Who | Pages and other content | Files | Payload's own collections |
| --- | --- | --- | --- |
| Owner | Everything | Everything | Reads what the admin needs |
| Staff | Nothing | Nothing | Nothing; they read one sentence and a link back |
| Visitor | Nothing through `/api`: pages read through `server/content.ts` | One published file by its name, because `next/image` and mails need it. No list | Nothing |
| Payload's own planned job | Publish and unpublish | Nothing | |

Payload tells the access function when a single file is asked for (`isReadingStaticFile`, read in `uploads/checkFileAccess.js`), so files can be open while the list is closed. GraphQL is switched off: nothing uses it.

The planned job loads the person from `users` without our sign-in (read: `versions/schedule/job.js`), so that person has no role. The access rule therefore knows two users: one with `_strategy: "medusa-staff"`, which needs the role owner, and one without a strategy, which only Payload's own job can have, because all other ways to sign in are off. That one may only change `_status`.

### Photos

| Rule | Choice | Reason |
| --- | --- | --- |
| Kinds | JPEG, PNG, WebP, AVIF, GIF, SVG | Everything Payload can rewrite, and SVG, which it checks. Another kind would keep its hidden data |
| Size | 20 MB per file, one limit in `upload.limits.fileSize`, with `abortOnLimit` | Phone photos fit. Payload answers 413 |
| Large files and the proxy | `/api/media` and everything below it stand outside the `matcher` of `proxy.ts` (L010) | When a proxy runs, Next.js keeps only the first 10 MB of a body and passes that on without an error (read: Next.js docs, `proxyClientMaxBodySize`), so a photo of 12 MB would be cut off. The setting that raises this is called experimental there, so the matcher is the way. The proxy has nothing to do for these addresses |
| Rewriting | `formatOptions` with WebP at quality 95 | Rewriting is what removes the hidden data. WebP keeps see-through parts and moving pictures; JPEG would lose them |
| Many pixels | At most 6,000 pixels on the long side, through `resizeOptions` with `withoutEnlargement` | One original for screen and print |
| Files from another address | `pasteURL: false` | The server never fetches an address that someone types |
| SVG | A `beforeOperation` hook cleans the file with svgo (`removeScripts`, no other change of the drawing), then Payload's own check runs. SVG answers get `Content-Security-Policy: script-src 'none'` and `nosniff` through `modifyResponseHeaders` | The inventory asks for cleaned SVG. Payload only refuses |
| Alternative text | Its own field; empty is allowed only with the tick "Alleen versiering" | WCAG |
| Focus point | Payload's own | Today's photos have one |
| Old address | Hidden field `oldAddress`, unique, filled by the move | P25 needs it |

A new file under the same photo gets a new file name (read: `getSafeFilename.js`), so no cache can keep the old one. Pages follow through their own refresh. Records in Medusa hold a copy of the address, so Payload tells Medusa, and the workflow `replace-photo` changes the address at every product image, product thumbnail, category, package and term with that photo number, and in the settings `company.logo` and `restaurant.photo`, in one run that can be repeated.

Before a photo is deleted, a hook looks for its number in Payload's own collections and asks Medusa the same (`GET /internal/photos`), also about the two settings. In use, or no answer from Medusa: refused.

`next/image`: AVIF first, then WebP; widths 480 and 900 as today, with 640, 1200, 1600 and 2048; only the address of our own files is allowed (`images.localPatterns`). Browsers and mail programs that know neither get JPEG from Next.js itself.

### Folders

Payload moves the child up when a folder is moved into a folder below it, and lets a folder be put inside itself (found in the try-out). It deletes the folders inside a deleted folder and leaves their photos without a folder (read: `folders/hooks/`). Both surprise an owner with 367 photos. Two hooks, added through `folders.collectionOverrides`, refuse: a parent that is the folder itself or stands below it, and deleting a folder that is not empty. Payload calls its folders beta, so its version is pinned and an update reads these files first.

### Collections and fields

| Collection | Fields | Address and list |
| --- | --- | --- |
| `pages` | title, address, text (rich text with blocks, for pages such as the legal ones), blocks, photo, password, search title, search description | Address unique; order by hand |
| `articles` | title, address, summary, text (rich text with blocks), photo, topic, date, search title, search description | Under `/kennisbank/`; newest first, not by hand |
| `topics` | name, address | Order by hand |
| `questions` | question, answer (rich text), group | Order by hand |
| `question-groups` | name | Order by hand |
| `quotes` | name, role, text, photo | Order by hand |
| `logos` | name, picture, link | Order by hand |
| `menus` | place (main, footer, legal), items | One per place |
| `menu-designs` | name, design, on, the settings of that design | Order by hand is the order on the menu board |
| `media` | alternative text, only decoration, folder, focus point, old address | |
| `redirects` | from, target (content, shop, own address, gone for good), lasting or temporary (308 or 307, empty when gone), made by, on | See P25 |
| `unknown-addresses` | address, times, first seen, last seen | Read and delete only; a button makes a redirect of it |
| `users` | Medusa id, name | Hidden |

A menu item has: text, target (page, article, category, package, own address), text below it (`Beschrijving`), picture (`Menuafbeelding`), `Tekst overzichtslink`, `Link onderaan submenu`, `Pakketten in submenu`, `Menusecties in submenu`, and items below it, one level deep as today.

Fields of today that nothing reads any more ("Featured" on every kind) are not made: a search in the code found no use. Pages, articles, topics, questions, quotes, logos, menus, designs and photos have a hidden `oldId`, because FR-074 asks for the old number of each record.

Versions: the last 50 per page, article, question, quote, logo, menu, design and global. Drafts: all of these except globals, which have versions and go live at once. A menu has drafts, so its preview can show it before it goes live (FR-055). Who writes a menu outside the admin gives `_status: 'published'`.

A replaced photo: the old file goes to the collection `earlier-photos` (folder `earlier` inside the photo folder, only for the owner), with its description and focus point. Putting it back is an ordinary change of the photo, so it goes everywhere, and the photo it replaces becomes the earlier one. The clean-up removes it after 90 days.

| Global | Fields | Made by |
| --- | --- | --- |
| `site` | icon of the site, standard picture for social media. Logo and photo of the business are settings in Medusa (`company.logo`, `restaurant.photo`) | P06 |
| `page-links` | order page, menu, shop, about, contact, catering, articles, privacy, cookies, and the welcome page, which stands nowhere else | P06 |
| `footer`, `error-pages`, `packages-page` | Their lines in coverage.md | P05, P23, P11, each in its own file |

`page-links` falls back to the usual address when a link is empty, as today.

### Choosing dishes in Payload

A block stores Medusa ids only. The field `shopItems` (kind: dish, category or package; one or more; order by hand) shows names with Payload's own select, filled through `server/shop.ts`. An id that Medusa no longer knows shows as "Bestaat niet meer". A panel on Payload's first screen names every page with such an id.

### Reading

- `server/shop.ts` is the only file that knows Medusa's address, the publishable key and `x-site-key`. It has one typed function per address of store-api.md and checks every answer with the shared schema. Reading the menu, dishes, packages, categories and settings goes through the cache; everything of a visitor is always `no-store`. It gives up after 10 seconds and gives a `ShopProblem`.
- `server/content.ts` is the only file that asks Payload. It never gives a draft, a password or a hidden field to a page, unless the preview is on and the person is the owner.
- `server/cache-names.ts` has the names of content.md as functions, so no name is typed twice.

### Refreshing

One address, `POST /internal/refresh`, takes names and calls `revalidateTag(name, { expire: 0 })`, so the next visitor gets the new page at once (read: Next.js docs, `revalidateTag`). Two senders use it: the one subscriber in Medusa for `shop.dish.changed` and `shop.settings.changed` (no other part refreshes the site for these), and one hook for all Payload collections and globals. Payload also uses the address and not the function, because its planned job runs outside a request, where Next.js cannot clear a cache. After 60 seconds a cached read counts as old. Next.js alone still gives that old answer once, to the next visitor, also after a whole night, and renews it behind it (read: `unstable-cache.js`, `patch-fetch.js`). So `server/keep.ts` keeps the time of reading with the answer: when it is older than its limit, the visitor waits for the new answer that Next.js is already fetching. Only when that fails or takes longer than 2 seconds does the old answer stay, so a silent Medusa or Payload does not empty the pages. "This does not exist" is an answer too, and ends the old one. Next.js' own limit for this, `expire` of `cacheLife`, needs `cacheComponents`, which stays off (research.md). Whoever fills the databases outside the programs still tells the site. The start data does that itself at its end (`infra/start-data/run.ts`), and on the server `web` always starts after the data is in.

### When a page is made, and how old it can be

Read in the source of Next.js 16.5.3 and in every file of `apps/web/src/app`. No page is made at the build. **Every page is made at every visit; what is kept is the data, not the page.** One line in a layout decides that for all pages below it: `await connection()` in `(site)/layout.tsx`, `await headers()` in `(checkout)/layout.tsx`. A page therefore never exports `generateStaticParams`, `dynamic` or `revalidate`: with an empty `generateStaticParams` Next.js calls the page static, and the line in the layout then makes each visit a fault 500, only on a built site. `tests/app/when-made.test.ts` guards this.

| Address | Made | Data kept, and emptied by | Oldest possible |
| --- | --- | --- | --- |
| Pages of `(site)`: home, content pages, articles, order page, lists, dishes, packages, search | Every visit, by the layout | Menu, dish, package: `menu`. Settings, status: `settings`, `hours`. Payload: `content` and its own names | 60 seconds. The moment for "open now" is always that of the visit |
| Search at Algolia | Every visit | Found numbers per word, by time only. Names and prices come from the menu | 10 minutes for which dishes are found, 60 seconds for what they show |
| `(site)/account/**`, `mijn-gegevens`, `afmelden`, `winkelmail`, `voorraadmelding`, `nieuwsbrief/bevestigd`, `order-received`, the receipt | Every visit, by the layout and by the session or the question | What belongs to the visitor: never. Around it: as above | Own data 0, frame 60 seconds |
| `(checkout)/**` | Every visit, by the layout (`headers()`) | Cart, order, times: never. Settings: as above | Own data 0, settings 60 seconds |
| `(preview)/**`, a dish with a preview code | Every visit | The draft: never | 0 |
| `(payload)/**` | Every visit, by Payload's own layout | Payload keeps nothing here | 0 |
| `/api/menu/dishes`, `/api/menu/packages` | Every visit | As the dish page; the browser keeps an opened window 60 seconds more | 2 minutes; ordering reads the price again |
| `sitemap.xml`, `robots.txt` | Every visit, only because each has its own `connection()`: Next.js makes these two at the build otherwise | As the pages | 60 seconds |
| `feed`, `llms.txt`, `/internal/menu-book`, `search-pages`, `menu-designs` | Every visit; a route with `GET` is never kept by itself | As the pages | 60 seconds |
| Old and unknown addresses (`proxy.ts`) | Every visit | The list of addresses, in memory: renewed behind a visit after 10 seconds, waited for after 60 seconds and after a start. An unknown address asks again at once | 2 minutes, 60 seconds for an unknown address |
| `/mail/logo.png` | Every visit | Settings as above; the mail program may keep the picture 1 day | 1 day |
| `/mail/gabarito-latin.woff2` | **At the build** (`force-static`), the only one | Nothing: a file of the image | Until the next version |
| All other routes: `staff/**`, `api/**`, `/internal/**`, `.well-known`, `wp-admin`, `wp-content`, `voorbeeld`, `bestelling-ontvangen`, `menu-bestanden`, `menu-scherm` | Every visit | Nothing of their own | 0 |
| The two fault pages of Next.js itself, `/_not-found` and `/_global-error` | At the build | No data in them | Until the next version |

"Oldest possible" counts while Medusa and Payload answer. When they are silent, the last answer stays until they are back or the site starts again. The settings can be 5 seconds older, because Medusa keeps them that long itself.

The browser keeps no page that was loaded ahead: no link loads a whole page ahead. An answer above 2 MB is not kept at all (Next.js' own limit); the log then says so at every visit.

At the build Next.js tries each page without a part in brackets once, to see whether it is static. So such a page awaits its question, session or `connection()` before it asks for data: there is no Medusa or Payload then.

### Planning

`jobs.autoRun` looks every minute for planned pages. Payload starts that clock only when something asks for Payload with `cron: true` (read: `payload/dist/index.js`), which its admin does. Without a visit to the admin after a restart nothing would be published. So `server/content.ts` asks with `cron: true`, and the first page view or health check starts it. Two sites at once are harmless: publishing twice gives the same page.

### Preview

- Pages, articles, questions and menus: `/voorbeeld/<collection>/<id>/`. A question stands in a page of its own, a menu around the home page. There, and nowhere else, the site shows drafts of questions, quotes, logos and menus too (`server/drafts.ts`). It opens only with the owner's session, never cached, `noindex`, shown inside Payload next to the form.
- Dishes and packages: `/voorbeeld/?code=&kind=dish&address=kebab` (or `kind=package`), because only Medusa can read the code, with a signed code from the dashboard (P10) that names one dish and ends after one hour. It turns on Next.js' draft mode and keeps the code in the cookie `__Host-mino_preview` for one hour. `shop.ts` sends the code along for that dish only, and Medusa checks it. Draft mode without a valid code shows nothing extra.

### Page behind a password

`content.ts` answers title and `needsPassword` only. `openPage(address, password)` compares in constant time and sets the cookie `mino_page_<page id>`, `HttpOnly`, with a signature over the page and its password, for 10 days as in WordPress. A changed password closes it for everyone. The password is stored readable for the owner, because they must be able to pass it on, and is never in an answer to a visitor. Such a page is `noindex` and not in the sitemap (P25).

### Clean-up

`POST /internal/clean-up` deletes unknown addresses that were last seen more than 90 days ago, used up jobs of Payload after 7 days, and answers the numbers. Medusa's job `clean-up` calls it, so there is one job, one log and one alert.

### Changing tables

`push` is off everywhere. The local start, the release image, the release and the data move all make the tables with `bun run content:upgrade` in `apps/web`. It runs Payload's own `migrate`. Before that it refuses a database that was once made by push, because `payload migrate` asks a question there that nobody answers. Afterwards it fails when a migration did not run. Every change of a field gets its own migration: `payload migrate:create <name>`, committed with the change.

## Limits and faults

| What | Handling |
| --- | --- |
| Sign-in to Payload | No password here; Medusa's limits "Login ip" and "Login user" count |
| Wrong page passwords | The limit "Page password" of `packages/shared/src/limits.ts`, counted by the site on Redis: 10 in 15 minutes per visitor address, then a sentence with the waiting time; without the counter: refuse |
| Medusa silent while someone saves in Payload | The save is refused and the form keeps the text |
| Medusa silent while a photo is replaced | The new file is saved, a mark "nog doorgeven" stays on the photo, and the next clean-up or save sends it again |
| Refresh fails | Logged; 60 seconds do the rest |
| Payload's database down | Cached pages stay; others show the error page of P23 |

## Own code, and why

| Own code | Searched | Why not ready |
| --- | --- | --- |
| Sign-in strategy | Payload's auth plugins; `payload-totp` (170 stars, refused in research.md) | Payload's custom strategy is the official way; the meaning is ours |
| `make-lists.ts` | Payload docs, "plugin", "blocks", Next.js docs | Nothing reads folders in a config that two programs load |
| Two folder checks | Payload's `folders/hooks` | Payload allows both |
| Cleaning SVG in a hook | svgo (22,894 stars, 230 million downloads a month, MIT) does the cleaning; the hook only calls it | Payload refuses but does not clean |
| `shopItems` field | Payload's relationship field | It only knows Payload's own collections |
| `replace-photo` | Medusa's `updateProductsWorkflow` does the writing for dishes | It does not know who uses a photo |

## Constraints this part must show

| Constraint | Where |
| --- | --- |
| C2, C3, C4 | "What is used first", "Own code" |
| C5 | Payload's admin as it is; small parts from `@payloadcms/ui` |
| C6, C7, C37 | Tests stand in the tasks and are not run |
| C13, C36 | Hidden old numbers and addresses; no import screen |
| C25 | One staff account, with the hand-over page of P03 inside Medusa's dashboard |
| C27 | Dutch admin texts with "je"; no real data in the start data |

## Where the contracts settle it

| Subject | Contract |
| --- | --- |
| `/internal/staff/exchange`, `/internal/staff/check` (P03), `/internal/photos` on both sides, `/internal/refresh`, `/internal/clean-up` (P06) | between-parts.md, "Internal addresses" |
| The preview code on `GET /dishes/:address` and `/packages/:address` | store-api.md; content.md, "Preview, planning and versions" |
| Payload's `/api`, the photo files, `/staff/start`, `/staff/callback`, `/staff/leave`, `/voorbeeld/` | machine-addresses.md, "Addresses for visitors" |
| svgo, sharp and Payload's own packages | research.md, section 5; the lead installs them (L008) |
| `make-lists.ts` in the local start, the image and the type check, and the photo settings in `next.config.ts` | content.md, "Page blocks"; the lead places both (L010), and leaves `/api/media` out of the proxy's `matcher` |
| `question-groups`, summary, `oldId`, the limit "Page password" | data-model.md, "What Payload keeps"; store-api.md, table of new limits |
| Payload's migrations | The first ones are there (L015). Every change of a field brings its own |
