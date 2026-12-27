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
    | `PERSON_KEY`                                                                                                                            | The key of the old shop. Never change it: refusals and blocked addresses hang on it                             |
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
- **Photos**: `content:photos` runs from the image of Medusa, on the server in `/etc/dokploy/compose/<app>/code`: `docker compose -p <app> -f docker-compose.dokploy.yml run --rm --no-deps --workdir /app/apps/web migrate bun run content:photos count`. `content:photos make` makes all copies after a deploy, so no visitor waits; the site must run. `content:upgrade test` goes the same way and shows which changes of the tables are done.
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
| The compiled site keeps copies of photos on disk, in `cache` beside the program      | A photo is made in 14 sizes and kinds. Without a disk every visitor waits for that again         |
| `migrate`, `medusa` and `worker` are not compiled                                    | Medusa cannot be, see below, and Payload reads its migrations from a folder                      |
| `medusa` and `worker` get 120 seconds to stop                                        | A lock on an order or cart lasts 120 seconds, so work that has started can finish                |
| A disk `media`                                                                       | Payload keeps the photos and files of the owner there                                            |
| Higher limits for memory                                                             | Medusa, Payload and Chromium need more than one site                                             |

## The compiled site

As in sadra.nl, `bun run build` lets Next.js make its standalone server, and `apps/web/scripts/compile-site.ts` turns that into one program with Bun's experimental AOT compiler: `apps/web/.next/site`. It only runs on the system and processor it was built on. Its own files stand inside it and cannot change.

| What                                     | Where it is now                                                                                                                                                                                                                   |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages and data that are kept for a while | In memory, at most 50 MB, and empty after a restart                                                                                                                                                                               |
| Copies of photos (`/_next/image`)        | `cache/photos` beside the program, through `src/server/image-cache.ts`: Next.js's own way to keep them elsewhere: its folder itself is fixed. They need no backup, stay after a restart and start empty after a deploy, as before |
| The photos of the owner                  | The disk `media`, as before                                                                                                                                                                                                       |
| The settings                             | Read when the site starts, in `src/instrumentation.ts`. A missing one stops the site. The version stands in `.env` beside the program                                                                                             |
| `content:upgrade` and `content:photos`   | Not in the program. They run from the image of Medusa, which has the source and all packages: see "By hand"                                                                                                                       |
| Fonts, texts, admin screens              | Inside the program                                                                                                                                                                                                                |

The program has no `prepareRuntime.ts` of sadra.nl. That repairs the clock for `cacheComponents`, which this site does not use. Next.js therefore writes one harmless line at the start, "Failed to install `Date` class extension".

`compile-site.ts` does not name `node_modules/@img` as sadra.nl does: here that folder holds only links, which the compiler skips. `sharp` names its own library, and the compiler takes it along.

**Why Medusa is not compiled** (2.25.5). Medusa finds its routes, jobs, subscribers, links, modules and migrations by listing folders and loading each file by its path (`@medusajs/framework/dist/utils/resource-loader.js:59`, `@medusajs/utils/dist/common/dynamic-import.js:30`). A compiled program only has the files that were named to it, so all files of Medusa's own packages would have to be listed by hand and kept right at every update. Medusa's own `medusa build --bundle` makes one file, but replaces Node's loader while it runs (`@medusajs/bundler/dist/runtime/entry.js:73` and `:122`), and Bun's compiler does not support that. That file also has no `medusa exec`, which `bun run cli` needs.

**Why `render` and the print connector are not compiled.** `render` is a few files around Chromium, which decides its size, memory and speed. The print connector runs on Windows and macOS, and the compiler only builds for the system it runs on: every update would need a build on both.
