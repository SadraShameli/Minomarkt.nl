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
5. "Backups", service `database`, user `minomarkt`: `medusa` and `payload`, each every hour (`10 * * * *`, keep 48) and every night (`30 1 * * *`, keep 30). "Volume Backups": `<app>_photos`, every night, keep 14.

Keep the settings also in the owner's own store: without `SETTINGS_KEY` and `MFA_ENCRYPTION_KEY` of the moment of a copy, no key and no second step in it can be read.

## Release

1. Look at the room on the server: `df -h /` and `free -g`. The shop may take 8.25 GB.
2. Run the backups of `medusa` and `payload` by hand when the release changes tables.
3. Merge to `release`, or press "Deploy". The images are built, `migrate` changes the tables, and the programs start again one after the other. The shop is away for that short time, so release while it is closed.
4. Open the home page, the menu, the cart, the checkout and "Status" in the dashboard.

A build that fails leaves the old version running. When `migrate` fails, the deploy is red and the programs do not start: go back one version at once. A change that takes a table or field away is only allowed in a release after the one that stopped using it.

## Go back one version

Revert the merge and merge that, or set the branch in Dokploy on the older commit and press "Deploy". Tables only grow, so the older version works and orders stay. When the change of the tables itself was wrong, it is a restore.

## Restore

Orders after the copy are lost, so ask first whether it is needed.

1. "Auto Deploy" off. "Containers": "Stop" at `worker`, `web`, `medusa` and `render`.
2. In the terminal of `database`: `for name in medusa payload; do dropdb --username=minomarkt --force $name; createdb --username=minomarkt $name; done`
3. "Backups", "Restore Backup": the copies of `medusa` and `payload` of the same hour. Photos only when they are gone: "Volume Backups", "Restore".
4. Only when the programs are newer than the copy, on the server in `/etc/dokploy/compose/<app>/code`: `docker compose -p <app> -f docker-compose.dokploy.yml run --rm --no-deps migrate`.
5. "Containers": "Start" at `medusa` only, so nobody can order yet. In its terminal: `bun run cli after-restore --restored 2027-01-09T21:10:00+01:00 --confirm`, with the moment of the copy. It empties Redis, skips 100 numbers of orders and receipts, books the known payments and **lists the payments without an order: copy that list**.
6. "Deploy". It starts the other programs, and `worker` writes the schedule of the jobs again. Then in the dashboard, "Instellingen", "Onderhoud": "Site opnieuw laden", or the site keeps showing pages of before the restore.
7. Look as after a release, run the jobs `refresh-search` and `google-menu` on "Status", and "Auto Deploy" on. For each listed payment: call the customer, then enter the order or pay it back at Mollie.

On a new server: "Set up", then this list. The old server stays off, or two workers send messages.

## By hand

- **Commands**: in the terminal of `medusa`, `bun run cli --help` lists them all. A command that changes something needs `--confirm`; `--dry-run` only shows what would happen.
- **A new key**: change it in "Environment" and in the owner's store, and press "Deploy". Not `MEDUSA_PUBLISHABLE_KEY`: that one stands in the database too, and must be equal. `POSTGRES_PASSWORD` first in the database, with `\password`. A new `SETTINGS_KEY` makes every key in the dashboard unreadable. New keys for signing in with Google count after a restart of the programs.
- **A new version of PostgreSQL** (19 to 20): a new, empty disk in the same change, and then "Restore".
- **Dokploy tells it in Telegram** when a deploy or copy fails, once the owner switches that on under "Notifications". It says nothing about a full disk: look once a month.
- **A full disk**: Dokploy's "Settings", "Web Server" removes old builds. That counts for all projects.

## Different from sadra.nl, and why

| Here                                                                                               | Why                                                                                              |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| PostgreSQL logs with `log_error_verbosity=terse` and `log_min_error_statement=panic`               | Without them the log of a failed query holds its values: names, addresses and phone numbers      |
| Two databases, `medusa` and `payload`                                                              | Medusa and Payload each make and change their own tables                                         |
| Redis                                                                                              | Medusa keeps its events, locks and workflows in it                                               |
| Four programs (`web`, `medusa`, `worker`, `render`) from three images instead of one               | Medusa runs apart from its worker, the site is Next.js with Payload, and `render` needs Chromium |
| `migrate` runs Medusa's and Payload's own commands, with the packages in the image                 | Both make their own tables, there is no `migrate.js` of Drizzle                                  |
| The site starts with `next start`, without `output: 'standalone'` and without one compiled program | Not proven with Payload, see below                                                               |
| `medusa` and `worker` get 120 seconds to stop                                                      | A lock on an order or cart lasts 120 seconds, so work that has started can finish                |
| A disk `photos`                                                                                    | Payload keeps the photos of the owner there                                                      |
| Higher limits for memory                                                                           | Medusa, Payload and Chromium need more than one site                                             |

**To try before `standalone`.** Payload 3.97 allows it, and `outputFileTracingRoot` is already the whole repository. The image would hold `.next/standalone` with `apps/web/server.js`, and `.next/static` beside it. Three things need a real build:

1. `server.js` holds the settings of Next.js as fixed text and never reads `next.config.ts`. The check of `src/environment.ts` at the start must move to `src/instrumentation.ts`, or a missing key is only seen at the first visitor.
2. `sharp`, the drivers of PostgreSQL and the linked packages of Bun must all be in the traced files, and `server.js` must run on Bun.
3. `migrate` needs the whole source and all packages for `content:upgrade`, so it needs an image of its own. The room is only won in the image of the site.
