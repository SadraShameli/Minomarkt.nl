# Deployment

The shop is one Compose service in Dokploy, set up as sadra.nl. Dokploy reads [docker-compose.dokploy.yml](../docker-compose.dokploy.yml), which brings in [docker-compose.production.yml](../docker-compose.production.yml), builds the images on the server and starts everything. Change addresses, limits and commands there, never in the panel. Every deploy and restore of the live shop needs the owner's word.

## Set up

1. In Dokploy: "Create Service", "Compose", type "Docker Compose". "Compose Path" is `docker-compose.dokploy.yml`. "Isolated Deployments" on, "Domains" empty, no mounts.
2. "Advanced", "Command": `compose -p <app> -f docker-compose.dokploy.yml build && docker compose -p <app> -f docker-compose.dokploy.yml up -d --wait --remove-orphans`, with the name of the service at `<app>`.
3. "Environment". A missing name stops the deploy and stands in its log.

    | Setting                                                                                                                                 | Holds                                                                                                           |
    | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
    | `SHOP_MODE`                                                                                                                             | `test` or `live`                                                                                                |
    | `SITE_HOST`, `DASHBOARD_HOST`, `SECOND_HOST`                                                                                            | Host names without `https://`. They and `www.` lead to the server                                               |
    | `POSTGRES_PASSWORD`, `SITE_KEY`, `SETTINGS_KEY`, `JWT_SECRET`, `COOKIE_SECRET`, `MFA_ENCRYPTION_KEY`, `PAYLOAD_SECRET`, `ALTCHA_SECRET` | `openssl rand -hex 32`, each its own                                                                            |
    | `MEDUSA_PUBLISHABLE_KEY`                                                                                                                | `pk_` and `openssl rand -hex 32`. A new database gets this key; after a restore it must be the key of the copy  |
    | `PERSON_KEY`                                                                                                                            | Never change it, also not for the move: refusals and blocked addresses hang on it                               |
    | `TEST_RECEIVERS`, `SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`                                                     | May stay empty. `SENTRY_DSN` is the address for error reports, the last three send source maps during the build |

4. "Deploy". An empty shop starts green. Then the data goes in, see "Restore".
5. "Backups", service `database`, user `minomarkt`: `medusa` and `payload`, each every hour (`10 * * * *`, keep 48) and every night (`30 1 * * *`, keep 30). "Volume Backups": `<app>_media`, every night, keep 14.

Keep the settings also in the owner's own store: without `SETTINGS_KEY` and `MFA_ENCRYPTION_KEY` of the moment of a copy, no key and no second step in it can be read.

## Release

1. Look at the room on the server: `df -h /` and `free -g`. The shop may take 8.25 GB.
2. Run the backups of `medusa` and `payload` by hand when the release changes tables.
3. Merge to `release`, or press "Deploy". The images are built, `migrate` changes the tables, and the programs start again one after the other. The shop is away for that short time, so release while it is closed.
4. Open the home page, the menu, the cart, the checkout and "Status" in the dashboard.

A build that fails leaves the old version running. When `migrate` fails, the deploy is red and the programs do not start: go back one version at once. A change that takes a table or field away is only allowed in a release after the one that stopped using it.

## Go back one version

Revert the merge and merge that, or set the branch in Dokploy on the older commit and press "Deploy". Tables only grow, so the older version works and orders stay. The one exception is the release with the languages (`20261227_104025_languages`), which moves the words of the pages to other tables: going back past it is a restore. No server has run anything older. When the change of the tables itself was wrong, it is a restore.

## Restore

Orders after the copy are lost, so ask first whether it is needed.

1. "Auto Deploy" off. "Containers": "Stop" at `worker`, `web`, `medusa` and `render`.
2. In the terminal of `database`: `for name in medusa payload; do dropdb --username=minomarkt --force $name; createdb --username=minomarkt $name; done`
3. "Backups", "Restore Backup": the copies of `medusa` and `payload` of the same hour. Media only when they are gone: "Volume Backups", "Restore".
4. Only when the programs are newer than the copy, on the server in `/etc/dokploy/compose/<app>/code`: `docker compose -p <app> -f docker-compose.dokploy.yml run --rm --no-deps migrate`.
5. "Containers": "Start" at `medusa` only, so nobody can order yet. In its terminal: `bun run cli after-restore --restored 2027-01-09T21:10:00+01:00 --confirm`, with the moment of the copy. It empties Redis, skips 100 numbers of orders and receipts, books the known payments and **lists the payments without an order: copy that list**.
6. "Deploy". It starts the other programs, and `worker` writes the schedule of the jobs again. Then in the dashboard, "Instellingen", "Onderhoud": "Site opnieuw laden", or the site keeps showing pages of before the restore.
7. Look as after a release, run the jobs `refresh-search` and `google-menu` on "Status", and "Auto Deploy" on. For each listed payment: call the customer, then enter the order or pay it back at Mollie.

On a new server: "Set up", then this list. The old server stays off, or two workers send messages.

## By hand

- **Commands**: in the terminal of `medusa`, `bun run cli --help` lists them all. A command that changes something needs `--confirm`; `--dry-run` only shows what would happen.
- **Photos**: `content:photos` runs from the image of Medusa, on the server in `/etc/dokploy/compose/<app>/code`: `docker compose -p <app> -f docker-compose.dokploy.yml run --rm --no-deps --workdir /app/apps/web migrate bun run content:photos count`. `content:photos make` makes all copies that are not on the disk yet, so no visitor waits; the site must run. Copies of photos that are gone stay there: remove the disk `photo_cache` when it gets large, it fills itself again. `content:upgrade test` goes the same way and shows which changes of the tables are done.
- **A new key**: change it in "Environment" and in the owner's store, and press "Deploy". Not `MEDUSA_PUBLISHABLE_KEY`: that one stands in the database too, and must be equal. `POSTGRES_PASSWORD` first in the database, with `\password`. A new `SETTINGS_KEY` makes every key in the dashboard unreadable. New keys for signing in with Google count after a restart of the programs.
- **A new version of PostgreSQL** (19 to 20): a new, empty disk in the same change, and then "Restore".
- **Dokploy tells it in Telegram** when a deploy or copy fails, once the owner switches that on under "Notifications". It says nothing about a full disk: look once a month.
- **A full disk**: Dokploy's "Settings", "Web Server" removes old builds. That counts for all projects.

## Different from sadra.nl, and why

| Here                                                                                 | Why                                                                                              |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| PostgreSQL logs with `log_error_verbosity=terse` and `log_min_error_statement=panic` | Without them the log of a failed query holds its values: names, addresses and phone numbers      |
| Two databases, `medusa` and `payload`                                                | Medusa and Payload each make and change their own tables                                         |
| Redis                                                                                | Medusa keeps its events, locks and workflows in it                                               |
| Four programs (`web`, `medusa`, `worker`, `render`) from three images instead of one | Medusa runs apart from its worker, the site is Next.js with Payload, and `render` needs Chromium |
| `migrate` runs Medusa's and Payload's own commands, with the packages in the image   | Both make their own tables, there is no `migrate.js` of Drizzle                                  |
| `migrate` has internet, through `edge`                                               | Medusa makes a new or changed search list at Algolia while it migrates                           |
| The compiled site keeps copies of photos on the disk `photo_cache`                   | A photo is made in 14 sizes and kinds. Without a disk every visitor waits for that again         |
| `migrate`, `medusa` and `worker` are not compiled                                    | Medusa cannot be, see below, and Payload reads its migrations from a folder                      |
| `medusa` and `worker` get 120 seconds to stop                                        | A lock on an order or cart lasts 120 seconds, so work that has started can finish                |
| A disk `media`                                                                       | Payload keeps the photos and files of the owner there                                            |
| `web` waits until `medusa` answers                                                   | Otherwise a dish page can open before the shop knows its price                                   |
| Higher limits for memory                                                             | Medusa, Payload and Chromium need more than one site                                             |

## The compiled site

As in sadra.nl, `bun run build` lets Next.js make its standalone server, and `apps/web/scripts/compile-site.ts` turns that into one program, with the code in `scripts/program/` that all projects of the owner share letter for letter, with Bun's experimental AOT compiler: `apps/web/.next/site`. It only runs on the system and processor it was built on. Its own files stand inside it and cannot change.

| What                                     | Where it is now                                                                                                                                                                                                                   |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages and data that are kept for a while | In memory, see "What is kept in memory", and empty after a restart                                                                                                                                                                               |
| Copies of photos (`/_next/image`)        | The disk `photo_cache`, on `cache` beside the program, through `src/server/image-cache.ts`: Next.js's own way to keep them elsewhere, its folder itself is fixed. They need no backup and stay after a deploy                       |
| What makes the copies of photos          | The files of `sharp`, in `/app/node_modules/.bun/@img+sharp-*`: see "Nothing can be written"                                                                                                                                      |
| The photos of the owner                  | The disk `media`, as before                                                                                                                                                                                                       |
| The settings                             | Read when the site starts, in `src/instrumentation.ts`. A missing one stops the site. The version stands in `.env` beside the program                                                                                             |
| `content:upgrade` and `content:photos`   | Not in the program. They run from the image of Medusa, which has the source and all packages: see "By hand"                                                                                                                       |
| Fonts, texts, admin screens              | Inside the program                                                                                                                                                                                                                |

The program starts with three files, in this order: the start code of Sentry, `scripts/program/prepare-runtime.ts` and Next.js's own `server.js`. The middle one gives Next.js a clock it may replace, and tells zod to write no code while it runs: a compiled program can only interpret such code, which is slower than zod's normal way.

**What goes in.** The packages in the list that Next.js makes, not a second library for photos that this site does not use (`@next/safe-image-optimization`), and of `.next` only what the server reads: no source maps, no lists, and no code that is already compiled. One thing is missing in that list. `@sentry/nextjs` has other files for Bun than for Node, and Next.js lists those for Node. So `compile-site.ts` adds all packages of `@sentry`. `pg`, `pino`, `redis`, `dataloader` and `sharp` are in the list, also where Payload asks for them. A new package that has a `bun` entry in the `exports` of its `package.json` and is not built into the pages needs the same line.

**Nothing can be written.** The container of `web` is read-only, except `/media` and `/app/cache`. Bun would unpack the library of `sharp` in `/tmp` when the site loads it. Where that is not allowed, Next.js sends the original photo with status 200 and reports nothing. So that library stays outside the program, as in sadra.nl and shiftpilot: `compile-site.ts` leaves out every `.node` file, and the `Dockerfile` puts them where they were at the build. The folder of the build, `/app`, is therefore also the folder of the container. When the library does not load, the log and Sentry get an error with the mark `photos` at the start.

**A photo in the final round.** Start the built image with `docker-compose.production.yml`, so with the read-only disk, and ask for one photo of the site in a size nobody opened yet:

```bash
photo=https://<SITE_HOST>/api/media/file/<photo>.jpg
curl --silent --output /dev/null --write-out 'original %{content_type} %{size_download}\n' "$photo"
curl --silent --output /dev/null --header 'Accept: image/avif,image/webp' --write-out '%{http_code} %{content_type} %{size_download}\n' "https://<SITE_HOST>/_next/image?url=%2Fapi%2Fmedia%2Ffile%2F<photo>.jpg&w=640&q=75"
```

The second line must say `200 image/avif` or `200 image/webp`, with fewer bytes than the original. Anything else means that `sharp` did not load. Then repair it and empty the disk `photo_cache`: Next.js keeps an original it had to send in the same place as the good copies.

**What is kept in memory.** `cacheMaxMemorySize` in `next.config.ts` is 128 MB, instead of the 50 MB of Next.js. The menu alone is 736 kB per language, so 6 MB for eight, and every dish and page is kept per language as well. When it is full, the longest unused answer goes and the next visitor waits for a new one. Next.js counts letters, not bytes: a text with one sign outside Latin, such as € or Arabic, takes two bytes per letter. So the real limit is 256 MB of the 1536 MB of the container. To measure it, start the site with `NEXT_PRIVATE_DEBUG_CACHE=1` and open every address of `/sitemap.xml` twice within a minute, in all languages:

- Too small: in the second round the log has lines `FileSystemCache: get ... FETCH false` for something that was kept in the first round. With enough room there are none.
- Too large: `docker stats --no-stream` shows `web` above 1 GB after that round. Photos that are made and files that staff upload need the rest.

**What travels packed.** Traefik packs the answers of the site, in Brotli and for old browsers in gzip. `minomarkt-plain` asks Next.js for a plain answer, so nothing is packed twice; without Traefik in front Next.js still packs in gzip itself. `minomarkt-pack` stands first, or Traefik would not see what the browser accepts. It names the kinds of files that are packed, so photos, fonts, PDFs, films and event streams stay as they are, and so does a kind that nobody thought of. It packs from the first byte: a small first part of a page would otherwise wait for more. The dashboard is not in it: Medusa packs its files itself. Traefik has no limit on visitors here, so files below `/_next/static/` are never counted.

"Domains" in Dokploy is empty, so Dokploy writes no rules of its own and these labels are all there is. They are meant for Traefik 3.8.3. Before the first deploy, look on the server with `docker exec dokploy-traefik traefik version`: a version that does not know a label ignores the whole container. The proof, after a deploy:

```bash
curl --silent --output /dev/null --header 'Accept-Encoding: br, gzip' --write-out '%{http_code} %header{content-encoding} %{size_download}\n' https://<SITE_HOST>/
```

It must say `200 br`. Next.js itself only knows gzip, so `gzip` means that Traefik does not pack, and nothing at all that only `minomarkt-plain` works.

A page in parts still arrives in parts: another project of the owner sent three parts 0.7 seconds apart through Traefik 3.8.3, and they came 0.7 seconds apart. Here it shows in a browser: signed in, `/account/bestellingen/` draws its waiting look before the orders are there.

**Which code may run.** The checkout has a policy with a mark that is new at every visit (`lib/checkout-policy.ts`). Every other page of the shop has one fixed policy (`lib/site-policy.ts`), which the proxy adds, so the pages themselves can be kept. It has to allow code inside the page: Next.js writes the data of a page as such code, and that differs per page. A new mark per visit would mean that no page can be kept, and shiftpilot measured the third way, `experimental.sri` of Next.js 16.5.3: 67 of the 68 pieces of code in a page were blocked and the page did not work (its ADR 0041). The fixed policy still stops code of an unknown host, code in an attribute, plug-ins and another base address. `'unsafe-eval'` and the hosts of the map are what Google writes down for Maps and for own variables in Tag Manager. Pictures and requests are free, as on the checkout, because Google asks for an own address in every country. The admin of Payload and the page preview have no policy, because Payload loads an editor from another host. A new service that loads a script or a frame needs its host in this file. The checkout has a root layout of its own, so opening it is always a whole new page with its own policy; Mollie would be blocked otherwise.

**Why Medusa is not compiled** (2.25.5). Medusa finds its routes, jobs, subscribers, links, modules and migrations by listing folders and loading each file by its path (`@medusajs/framework/dist/utils/resource-loader.js:59`, `@medusajs/utils/dist/common/dynamic-import.js:30`). A compiled program only has the files that were named to it, so all files of Medusa's own packages would have to be listed by hand and kept right at every update. Medusa's own `medusa build --bundle` makes one file, but replaces Node's loader while it runs (`@medusajs/bundler/dist/runtime/entry.js:73` and `:122`), and Bun's compiler does not support that. That file also has no `medusa exec`, which `bun run cli` needs.

**Why `render` and the print connector are not compiled.** `render` is a few files around Chromium, which decides its size, memory and speed. The print connector runs on Windows and macOS, and the compiler only builds for the system it runs on: every update would need a build on both.
