# Deployment

The shop is one Compose service in Dokploy, set up as sadra.nl. Dokploy builds the images on the server and starts everything, from [docker-compose.production.yml](../docker/docker-compose.production.yml) together with [docker-compose.dokploy.yml](../docker/docker-compose.dokploy.yml), the file at Dokploy's Compose Path, which starts nothing alone. What each file in `docker/` is, the names and the command: [docker/README.md](../docker/README.md). The routes, their certificates and who may come in are labels in the production file; the host names come from "Environment", and "Domains" stays empty. Every deploy and restore of the live shop needs the owner's word.

## Set up

`<app>` is the name that Dokploy gives the service. Images, Traefik's names, networks and disks begin with it, so a place `test` and the live shop on one server share nothing.

1. In Dokploy: "Create Service", "Compose", type "Docker Compose", source the GitHub App with the branch `release`. "Compose Path" is `./docker/docker-compose.dokploy.yml`, never the production file, no mounts. Under "Advanced", "Isolated Deployments" is on, "Randomize" off and no suffix: Dokploy then uses the network `<app>` of step 2 instead of `dokploy-network`.
2. Once by hand on the server, before the first deploy. Without one of them Compose stops before it touches anything:

    ```sh
    docker network create --attachable <app>
    docker network connect <app> dokploy-traefik
    docker volume create <app>_postgres19_data
    docker volume create <app>_media
    ```

    The network is for Traefik and the two programs it sends visitors to, `web` and `medusa`. The two disks hold what exists only once, the databases and the photos. They belong to no deploy, so "Deploy with Fresh Volumes" and deleting the service leave them alone.

3. "Advanced", "Command": the line of [docker/README.md](../docker/README.md#command).

4. "Environment". A missing name stops the deploy and stands in its log.

    | Setting                                                                                               | Holds                                                                                                                                                                                                      |
    | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | `SHOP_MODE`                                                                                           | Exactly `test` or `live`. Another word stops the programs                                                                                                                                                  |
    | `SITE_HOST`, `DASHBOARD_HOST`                                                                         | Host names without `https://`, of the shop and for staff. The shop builds its links and redirects with them                                                                                                |
    | `CLOUDFLARE_ADDRESSES`                                                                                | The [ranges of Cloudflare](https://www.cloudflare.com/ips/), IPv4 and IPv6, with commas and no spaces. Whoever comes from another address gets a 403. When Cloudflare adds a range, add it here and deploy |
    | `EMAIL_FROM`                                                                                          | The address that mails come from, on the domain that is verified at Lettermint                                                                                                                             |
    | `POSTGRES_PASSWORD`                                                                                   | `openssl rand -hex 32`, for `minomarkt`, the owner of both databases. Only `migrate`, the backups and a restore use it. The database keeps the first one                                                   |
    | `SITE_DATABASE_PASSWORD`                                                                              | `openssl rand -hex 32`, for `site`, with which the site reads and writes the rows of `payload`. `migrate` sets it at every run                                                                             |
    | `MEDUSA_DATABASE_PASSWORD`                                                                            | The same for `medusa`, with which `medusa` and `worker` use the database `medusa`                                                                                                                          |
    | `SITE_KEY`, `SETTINGS_KEY`, `JWT_SECRET`, `COOKIE_SECRET`, `MFA_ENCRYPTION_KEY`, `PAYLOAD_SECRET`     | `openssl rand -hex 32`, each its own                                                                                                                                                                       |
    | `MEDUSA_PUBLISHABLE_KEY`                                                                              | `pk_` and `openssl rand -hex 32`. A new database gets this key; after a restore it must be the key of the copy                                                                                             |
    | `PERSON_KEY`                                                                                          | Never change it, also not for the move: refusals and blocked addresses hang on it                                                                                                                          |
    | `TEST_RECEIVERS`, `SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`                   | May stay empty. `SENTRY_DSN` is the address for error reports: the site gets it during the build, Medusa and the worker when they start. The last three send source maps during the build                  |
    | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`                                                          | Cloudflare's captcha on the public forms, a widget in "Managed" mode for the host `<SITE_HOST>`. Both or neither: with one the site does not start. Without them the forms work unchecked                  |
    | `COMPOSE_PROFILES`, `GRAFANA_HOST`, `GRAFANA_PASSWORD`, `ALERT_TELEGRAM_TOKEN`, `ALERT_TELEGRAM_CHAT` | Leave them out for a shop without Grafana, see "Grafana"                                                                                                                                                   |
    | `TRAEFIK_ENABLE`                                                                                      | Leave it out. `false` hides the shop from Traefik, for a start on an own computer                                                                                                                          |

5. "Domains" stays empty: a row there would be a second route for the same host, open to whoever goes around Cloudflare, and one for `DASHBOARD_HOST` would open all of that program to the internet. Let the address records of both hosts pass through Cloudflare's proxy, or everybody gets a 403. No other host is the shop's: `www.` and the second domain are sent on at Cloudflare's edge, Payload is at `<SITE_HOST>/admin`, and the dashboard at `https://<DASHBOARD_HOST>/app`, where only the paths of staff pass. A change takes effect at the next "Deploy".

6. The certificates, when the addresses do not lead to this server yet: see "Certificates before the address records change".
7. "Deploy". An empty shop starts green. Then the data goes in, see "Restore".
8. "Backups", service `database`, user `minomarkt`: `medusa` and `payload`, each every hour (`10 * * * *`, keep 48) and every night (`30 1 * * *`, keep 30). "Volume Backups": `<app>_media`, every six hours (`20 */6 * * *`, keep 56), so a lost server costs at most six hours of photos.

Keep the settings also in the owner's own store: without `SETTINGS_KEY` and `MFA_ENCRYPTION_KEY` of the moment of a copy, no key and no second step in it can be read.

## Certificates before the address records change

Traefik asks Let's Encrypt for a certificate by itself, but only for an address that leads to this server already. For the days before that, the lead brings one certificate. Traefik takes it over without a restart, asks for none of its own for those names, and the other projects on the server notice nothing.

1. **Before the first deploy**, on an own computer. The key `HOSTINGER_API_TOKEN` may change the address records of these domains, so it needs the owner's yes and never goes to the server. lego adds a text record per name and removes it again; it leaves all other records alone.

    ```sh
    brew install lego
    export HOSTINGER_API_TOKEN=<key>
    lego run --dns hostinger --domains <SITE_HOST>
    ```

    It asks for the terms of Let's Encrypt and says where it writes the certificate (`.crt`) and its key (`.key`). `DASHBOARD_HOST` is not in the list when its address leads to this server from the start. Otherwise add it.

2. In Dokploy: "Certificates", "Add Certificate". The whole `.crt` goes under the certificate, the whole `.key` under the private key.
3. Look, for each name: `curl --silent --output /dev/null --write-out '%{ssl_verify_result} %{http_code}\n' --resolve <name>:443:<address of the server> https://<name>/`. The first number must be `0`. It is the same before and after the change of the records.
4. **Afterwards**, once the records lead here, in an hour in which the shop is closed and within 60 days: delete the certificate in Dokploy. Traefik asks for its own at once. Until it is there, some seconds, visitors get a warning that they cannot click away. Look again with step 3. When a name still has no certificate after a few minutes, add the same one in Dokploy again and look in Traefik's log for the reason. Once all are good, delete the files on the own computer.

**To undo it** at any moment: delete the certificate in Dokploy. Nothing else was changed.

## Release

1. Look at the room on the server: `df -h /` and `free -g`. The shop may take 10.25 GB, Grafana included.
2. Merge to `release`, or press "Deploy". The images are built, `migrate` changes the tables, and only then the programs start again one after the other. The shop is away during that last part, so release while it is closed. `migrate` has the profile `deploy`, so an `up` by hand never changes a table: run the step before it too.
3. Open the home page, the menu, the cart, the checkout and "Status" in the dashboard.
4. Look under "Instellingen", "Telegram" whether the chat of the developer has "Techniek en storingen". While no chat has it, every open chat gets those alerts.

When `build`, the start of the databases or `migrate` fails, the old shop keeps running. When the last step fails, `web` and `worker` can stay stopped: repair the fault and "Deploy" again. When a program does not get healthy within 10 minutes, the deploy is red and the log names it. There is no older version to go back to: a fault is repaired with the next release.

A page of the dashboard that was open during a release can miss a new answer or field: staff reload it once.

After each merge, look whether the deploy started: Dokploy forgets a push that comes while it restarts. Only the two steps with `--wait` have a time limit, so a build or a `migrate` that hangs has to be stopped in Dokploy, or the next deploy waits behind it.

**A release that changes `database` or `redis`** in the compose file, or `POSTGRES_PASSWORD`, replaces that container in the last step, while the shop is away anyway. `migrate` has worked on the old one by then. Give such a change a release of its own, with the shop closed. When the new container does not get healthy, every next deploy stops at its second step: repair the setting, remove the container by hand with `docker rm --force <container>`, and "Deploy". The data stands on the disks and stays.

**A release only adds.** For a moment, and after a failed start for longer, the old programs work on the new tables. What a program no longer uses goes one release later. The migrations that were made before the first deploy do not follow this, and need not: no server ran anything older. They are `languages`, `addresses_per_language`, `no_redirects` and `menu_design_words` of Payload, and of Medusa `Migration20261227135500` (`dish`), and `Migration20261227153500`, `Migration20261227190000` and `Migration20261227191000` (`orders`).

**After the shop was away for more than an hour**, a daily job may have lost its turn: it starts up to 60 minutes after its time and otherwise waits until tomorrow. "Status" shows which ones were missed. Start each in the terminal of `medusa`: `bun run cli jobs run --name <job> --person <owner> --confirm`.

## The database disk gets its new name, once

For a place that has the disk `<app>-postgres19`. The shop is closed from step 2 until the deploy is green. Do not merge before step 6.

1. "Auto Deploy" off, and under "Backups" make both copies by hand.
2. `docker stop <app>-worker-1 <app>-web-1 <app>-medusa-1 <app>-render-1 <app>-database-1`, then `docker logs --tail 5 <app>-database-1`: it says `database system is shut down`.
3. `docker rm <app>-database-1`. **Never skip this:** the deploy starts a stopped container again with its old disk, so `migrate` would change the old one and the last step would put the untouched copy under the shop.
4. Make the new disk and fill it at once. An empty one would let a deploy start an empty shop.

    ```sh
    docker volume create <app>_postgres19_data
    docker run --rm --volume <app>-postgres19:/from:ro --volume <app>_postgres19_data:/to postgres:19.0-alpine cp -a /from/. /to/
    ```

5. Compare. It says `SAME`: the same files with the same owners, modes, sizes and contents.

    ```sh
    docker run --rm --volume <app>-postgres19:/from:ro --volume <app>_postgres19_data:/to:ro postgres:19.0-alpine sh -ec 'list() { cd "$1"; find . -exec stat -c "%u:%g %a %n" {} + | sort; find . -type f -exec stat -c "%s %n" {} + | sort; }; [ "$(list /from)" = "$(list /to)" ]; diff -r /from /to; echo SAME'
    ```

6. Merge, with the command of "Set up", and "Deploy". Then `docker inspect <app>-database-1 --format '{{range .Mounts}}{{.Name}}{{end}}'` says `<app>_postgres19_data`. Look as after a release, and "Auto Deploy" on.
7. Only after that, and on the owner's word: `docker volume rm <app>-postgres19`.

To go back before step 7: revert the merge, `docker rm --force <app>-database-1`, and "Deploy". Everything written since the copy is then gone.

## Restore

Orders after the copy are lost, so ask first whether it is needed.

1. "Auto Deploy" off. "Containers": "Stop" at `worker`, `web`, `medusa` and `render`.
2. In the terminal of `database`: `for name in medusa payload; do dropdb --username=minomarkt --force $name; createdb --username=minomarkt $name; done`
3. "Backups", "Restore Backup": the copies of `medusa` and `payload` of the same hour. Media only when they are gone: "Volume Backups", "Restore".
4. **Always**, on the server in `/etc/dokploy/compose/<app>/code`: `docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml run --rm --no-deps migrate`. A copy brings no rights along, so before this no program can read its database. It also changes the tables when the programs are newer than the copy.
5. "Containers": "Start" at `medusa` only, so nobody can order yet. In its terminal: `bun run cli after-restore --restored 2027-01-09T21:10:00+01:00 --confirm`, with the moment of the copy. It empties Redis, skips 100 numbers of orders and receipts, books the known payments and **lists the payments without an order: copy that list**.
6. "Deploy". It starts the other programs, and `worker` writes the schedule of the jobs again. Then in the dashboard, "Instellingen", "Onderhoud": "Site opnieuw laden", or the site keeps showing pages of before the restore.
7. Look as after a release, run the jobs `refresh-search` and `google-menu` with `bun run cli jobs run --name <job> --person <owner> --confirm` in the terminal of `medusa`, and "Auto Deploy" on. For each listed payment: call the customer, then enter the order or pay it back at Mollie.
8. `content:photos count`, see "By hand", names each photo that has no file. The photos are copied less often than the databases, so ask the owner for those.

On a new server: "Set up", then this list. The old server stays off, or two workers send messages.

## Grafana

What it shows and why: [spec.md](../specs/033-telemetry/spec.md). The release that brings it changes nothing by itself. To switch it on, with the shop closed, because `web`, `medusa`, `worker` and `render` start again:

1. Look at the room: `free -g` and `df -h /`. It may take 2 GB of memory. On the disk the figures stop at 2 GB; traces, profiles and log lines are kept 7 days without a limit in size, less than 1 GB a day even under constant load, so at most about 9 GB together.
2. At Cloudflare: an address record `grafana` of the shop's domain to this server, through the proxy, as the other two hosts. Otherwise everybody gets a 403.
3. In Telegram: a bot of its own for the developer, made at BotFather, never the shop's. Send it a message, and read the number of the chat at `https://api.telegram.org/bot<token>/getUpdates`. May also come later.
4. "Environment", and the same in the owner's store:

    | Setting                                       | Holds                                                                                   |
    | --------------------------------------------- | --------------------------------------------------------------------------------------- |
    | `COMPOSE_PROFILES`                            | `telemetry`                                                                             |
    | `GRAFANA_HOST`                                | The host name without `https://`                                                        |
    | `GRAFANA_PASSWORD`                            | `openssl rand -hex 32`, for the login `admin`. Shorter than 16 characters stops Grafana |
    | `ALERT_TELEGRAM_TOKEN`, `ALERT_TELEGRAM_CHAT` | The bot and the one chat of step 3. Without both the alerts show in Grafana only        |

5. "Deploy". Then open `https://<GRAFANA_HOST>` and sign in as `admin`. After two minutes "Programma's aan" says 4, and "Geheugen" names `web`, `medusa`, `worker`, `render`, `database`, `redis` and `telemetry`. A name that is missing there: Docker keeps its containers in another folder than `/sys/fs/cgroup/system.slice`.
6. Test the message: "Alerting", "Contact points", "Developer", "Test".
7. After a day, and again after a week: `docker system df -v | grep telemetry_data`, and `docker stats --no-stream <app>-telemetry-1`.

- **When Grafana does not start**, the deploy is red although the shop runs: the log of `telemetry` says why.
- **Off**: take `COMPOSE_PROFILES` and `GRAFANA_HOST` out, "Deploy", and then `docker rm --force <app>-telemetry-1`, because Compose leaves it running. The disk `<app>_telemetry_data` stays until somebody removes it.
- **Another password**: Grafana reads the setting only the first time. In the terminal of `telemetry`: `GF_PATHS_DATA=/data/grafana/data ./grafana/bin/grafana cli --homepath ./grafana admin reset-admin-password <new one>`.
- It needs no backup: after a loss it starts empty.

## By hand

- **Commands**: in the terminal of `medusa`, `bun run cli --help` lists them all. A command that changes something needs `--confirm`; `--dry-run` only shows what would happen.
- **Photos**: `content:photos` runs from the image of Medusa, on the server in `/etc/dokploy/compose/<app>/code`: `docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml run --rm --no-deps --workdir /app/apps/web migrate bun run content:photos count`. `content:photos make` makes all copies that are not on the disk yet, so no visitor waits; the site must run. Copies of photos that are gone stay there: remove the disk `photo_cache` when it gets large, it fills itself again. `content:upgrade test` goes the same way and shows which changes of the tables are done.
- **A photo that must be gone** (rights, or a person in it): removing it in Payload takes it off the pages, but copies stay for up to a year, because a photo never changes under its name. Empty the disk in the terminal of `web`, `rm -rf cache/photos/*`, and at Cloudflare purge its address. Who saw it already keeps it in the own browser.
- **A new key**: change it in "Environment" and in the owner's store, and press "Deploy". `migrate` puts new passwords of `site` and `medusa` in the database itself. Not `MEDUSA_PUBLISHABLE_KEY`: that one stands in the database too, and must be equal. `POSTGRES_PASSWORD` first in the database, with `\password`. A new `SETTINGS_KEY` makes every key in the dashboard unreadable. New keys for signing in with Google count after a restart of the programs.
- **A new version of PostgreSQL** (19 to 20): close the shop and make both copies by hand first. Then a new, empty disk with the new number in its name, made by hand, in the same change, and then "Restore". The old disk stays until the owner says it can go.
- **Dokploy tells it in Telegram** when a deploy or copy fails, once the owner switches that on under "Notifications". It says nothing about a full disk: look once a month.
- **Once a month, newer Chromium**: the image of `render` keeps the version of its first build. On the server in `/etc/dokploy/compose/<app>/code`: `docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml build --no-cache --pull render`, and then "Deploy".
- **Large uploads**: Traefik stops reading a request after 60 seconds, and a file may be 95 MB, because Cloudflare takes 100 MB in one request. When an upload breaks off: Dokploy, "Traefik File System", `traefik.yml`, and under `entryPoints`, `websecure`: `transport: { respondingTimeouts: { readTimeout: 600s } }`. It counts after "Reload" of Traefik under "Web Server", which takes every project on the server away for some seconds, so ask the owner. To undo it, take the line out and reload.
- **After an update of Traefik or Dokploy**: open the site. `docker network inspect <app> --format '{{range .Containers}}{{.Name}} {{end}}'` must name `dokploy-traefik`; otherwise connect it again, see "Set up".
- **A full disk**: Dokploy's "Settings", "Web Server" removes old builds. That counts for all projects. Never clean up while a program or the database is stopped or removed: a disk that no container uses can go with it, also one that was made by hand.

## Different from sadra.nl, and why

| Here                                                                                 | Why                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `medusa` may make tables in its own database, and owns its search tables             | Every rebuild of the search list makes a new table and drops an old one (`search/dist/utils/seeding.js:327`, `versions.js:100`, `search-postgres/dist/services/postgres-search.js:109` and `:168` of Medusa 2.25.5) |
| `medusa` is in `edge` too, beside the site and Traefik                               | Staff open the dashboard in `medusa`. Both programs also reach the internet through it                                                                                                                              |
| `worker` and `migrate` are in a network `outside`, which Compose makes itself        | They call Mollie, Google, Algolia and the mail, and nobody calls them: Traefik is not in it                                                                                                                         |
| `apps/medusa/instrument.mts` gives Medusa's server `KEEP_ALIVE_TIMEOUT`              | Medusa has no setting for it, and Bun closes a quiet connection after 5 seconds while Traefik keeps it for 90: staff could get a 502. It listens to Node's event `tracing:net.server.listen:asyncStart`             |
| The disk `media` is made by hand, as that of the database                            | It holds the only photos of the owner                                                                                                                                                                               |
| The container of `database` is not read-only                                         | Compose writes the file that makes the second database into it, and refuses that for a read-only one                                                                                                                |
| `render` may start 512 processes, the others 256                                     | Chromium starts many for each page. Not measured yet                                                                                                                                                                |
| Two databases, `medusa` and `payload`                                                | Medusa and Payload each make and change their own tables                                                                                                                                                            |
| Redis                                                                                | Medusa keeps its events, locks and workflows in it                                                                                                                                                                  |
| Four programs (`web`, `medusa`, `worker`, `render`) from three images instead of one | Medusa runs apart from its worker, the site is Next.js with Payload, and `render` needs Chromium                                                                                                                    |
| `migrate` runs Medusa's and Payload's own commands, with the packages in the image   | Both make their own tables, there is no `migrate.js` of Drizzle                                                                                                                                                     |
| `migrate` has internet, through `outside`                                            | Medusa makes a new or changed search list at Algolia while it migrates                                                                                                                                              |
| The compiled site keeps copies of photos on the disk `photo_cache`                   | A photo is made in 18 sizes and kinds. Without a disk every visitor waits for that again                                                                                                                            |
| `migrate`, `medusa` and `worker` are not compiled                                    | Medusa cannot be, see below, and Payload reads its migrations from a folder                                                                                                                                         |
| `medusa` and `worker` get 120 seconds to stop, `web` 60                              | A lock on an order or cart lasts 120 seconds, so work that has started can finish. Placing an order takes at most 45, so `web` cuts off whoever still waits after 50 (`apps/web/src/server/stopping.ts`)            |
| A disk `media`                                                                       | Payload keeps the photos and files of the owner there                                                                                                                                                               |
| `web` waits until `medusa` answers                                                   | Otherwise a dish page can open before the shop knows its price                                                                                                                                                      |
| Higher limits for memory                                                             | Medusa, Payload and Chromium need more than one site                                                                                                                                                                |

## The compiled site

As in sadra.nl, `bun run build` lets Next.js make its standalone server, and `apps/web/scripts/compile-site.ts` turns that into one program, with the code in `scripts/program/` that all projects of the owner share letter for letter, with Bun's experimental AOT compiler: `apps/web/.next/site`. It only runs on the system and processor it was built on. Its own files stand inside it and cannot change.

| What                                     | Where it is now                                                                                                                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages and data that are kept for a while | In memory, see "What is kept in memory", and empty after a restart                                                                                                                                            |
| Copies of photos (`/_next/image`)        | The disk `photo_cache`, on `cache` beside the program, through `src/server/image-cache.ts`: Next.js's own way to keep them elsewhere, its folder itself is fixed. They need no backup and stay after a deploy |
| What makes the copies of photos          | The files of `sharp`, in `/app/node_modules/.bun/@img+sharp-*`: see "Nothing can be written"                                                                                                                  |
| The photos of the owner                  | The disk `media`, as before                                                                                                                                                                                   |
| The settings                             | Read when the site starts, in `src/instrumentation.ts`. A missing one stops the site. The version stands in `.env` beside the program                                                                         |
| `content:upgrade` and `content:photos`   | Not in the program. They run from the image of Medusa, which has the source and all packages: see "By hand"                                                                                                   |
| Fonts, texts, admin screens              | Inside the program                                                                                                                                                                                            |

The program starts with three files, in this order: the start code of Sentry (only in a build with `SENTRY_DSN`), `scripts/program/prepare-runtime.ts` and Next.js's own `server.js`. The middle one gives Next.js a clock it may replace, and tells zod to write no code while it runs: a compiled program can only interpret such code, which is slower than zod's normal way.

**What goes in.** The packages in the list that Next.js makes, not a second library for photos that this site does not use (`@next/safe-image-optimization`), and of `.next` only what the server reads: no source maps, no lists, and no code that is already compiled. One thing is missing in that list. `@sentry/nextjs` has other files for Bun than for Node, and Next.js lists those for Node. So `compile-site.ts` adds all packages of `@sentry`, in a build with `SENTRY_DSN`. Without it nothing of Sentry starts. `pg`, `pino`, `redis`, `dataloader` and `sharp` are in the list, also where Payload asks for them. A new package that has a `bun` entry in the `exports` of its `package.json` and is not built into the pages needs the same line.

**Nothing can be written.** The container of `web` is read-only, except `/media`, `/app/cache` and `/tmp`, which is memory from which no program can start. Bun would unpack the library of `sharp` in `/tmp` when the site loads it. Where it cannot start, Next.js sends the original photo with status 200 and reports nothing. So that library stays outside the program, as in sadra.nl and shiftpilot: `compile-site.ts` leaves out every `.node` file, and the `Dockerfile` puts them where they were at the build. The folder of the build, `/app`, is therefore also the folder of the container. When the library does not load, the log and Sentry get an error with the mark `photos` at the start.

**A photo in the final round.** Start the built image with `docker/docker-compose.production.yml`, so with the read-only disk. On an own computer that takes the network and the two disks of "Set up", `APP_NAME`, invented values for all settings, `TRAEFIK_ENABLE=false`, and a second compose file that opens port 3000 of `web`. Ask for one photo of the site in a size nobody opened yet:

```bash
photo=https://<SITE_HOST>/api/media/file/<photo>.jpg
curl --silent --output /dev/null --write-out 'original %{content_type} %{size_download}\n' "$photo"
curl --silent --output /dev/null --header 'Accept: image/avif,image/webp' --write-out '%{http_code} %{content_type} %{size_download}\n' "https://<SITE_HOST>/_next/image?url=%2Fapi%2Fmedia%2Ffile%2F<photo>.jpg&w=640&q=75"
```

The second line must say `200 image/avif` or `200 image/webp`, with fewer bytes than the original. Anything else means that `sharp` did not load. Then repair it and empty the disk `photo_cache`: Next.js keeps an original it had to send in the same place as the good copies.

**What is kept in memory.** `cacheMaxMemorySize` in `next.config.ts` is 128 MB, instead of the 50 MB of Next.js. The menu alone is 736 kB per language, so 6 MB for eight, and every dish and page is kept per language as well. When it is full, the longest unused answer goes and the next visitor waits for a new one. Next.js counts letters, not bytes: a text with one sign outside Latin, such as € or Arabic, takes two bytes per letter. So the real limit is 256 MB of the 1536 MB of the container. To measure it, start the site with `NEXT_PRIVATE_DEBUG_CACHE=1` and open every address of `/sitemap.xml` twice within a minute, in all languages:

- Too small: in the second round the log has lines `FileSystemCache: get ... FETCH false` for something that was kept in the first round. With enough room there are none.
- Too large: `docker stats --no-stream` shows `web` above 1 GB after that round. Photos that are made and files that staff upload need the rest.

**What travels packed.** Traefik packs the answers of the site, in Brotli and for old browsers in gzip. `<app>-plain` asks Next.js for a plain answer, so nothing is packed twice; without Traefik in front Next.js still packs in gzip itself. `<app>-pack` stands before it, or Traefik would not see what the browser accepts. It names the kinds of files that are packed, so photos, fonts, PDFs, films and event streams stay as they are, and so does a kind that nobody thought of. It packs from the first byte: a small first part of a page would otherwise wait for more. The dashboard is not in it: Medusa packs its files itself. Traefik has no limit on visitors here, so files below `/_next/static/` are never counted.

All rules and middlewares are labels of the production file. They are meant for Traefik 3.8.3. Before the first deploy, look on the server with `docker exec dokploy-traefik traefik version`: a version that does not know a label ignores the whole container. The proof, after a deploy:

```bash
curl --silent --output /dev/null --header 'Accept-Encoding: br, gzip' --write-out '%{http_code} %header{content-encoding} %{size_download}\n' https://<SITE_HOST>/
```

It must say `200 br`. Next.js itself only knows gzip, so `gzip` means that Traefik does not pack, and nothing at all that only `<app>-plain` works.

A page in parts still arrives in parts: another project of the owner sent three parts 0.7 seconds apart through Traefik 3.8.3, and they came 0.7 seconds apart. Here it shows in a browser: signed in, `/account/bestellingen/` draws its waiting look before the orders are there.

**Only https.** Traefik adds `Strict-Transport-Security` to every answer of these addresses, also to photos, files and redirects: two years, for all subdomains, and with leave to put the domain on the list in browsers. So every subdomain of these domains must have https, also one of another service: look at the list of address records before the shop goes live. A browser that has seen it does not go back for two years.

**Which version runs.** The build makes one name from its moment and the commit in the folder of Dokploy, such as `20270109-201500-0a1b2c3d4e5f`. It stands in `.env` in the images of the site and of Medusa: as `NEXT_DEPLOYMENT_ID` for Next.js, and as `SENTRY_RELEASE` for the error reports of the site, Medusa and the worker, and for the note of the worker in Redis (`redis-cli get state:worker`, under `commit`). The render service has none: it reports nothing itself, its caller does. The image has no label with the commit: Dokploy gives a build no commit, and its "Command" refuses the signs that could fetch it.

**Which code may run.** The checkout has a policy with a mark that is new at every visit (`lib/checkout-policy.ts`). Every other page of the shop has one fixed policy (`lib/site-policy.ts`), which the proxy adds, so the pages themselves can be kept. It has to allow code inside the page: Next.js writes the data of a page as such code, and that differs per page. A new mark per visit would mean that no page can be kept, and shiftpilot measured the third way, `experimental.sri` of Next.js 16.5.3: 67 of the 68 pieces of code in a page were blocked and the page did not work (its ADR 0041). The fixed policy still stops code of an unknown host, code in an attribute, plug-ins and another base address. `'unsafe-eval'` and the hosts of the map are what Google writes down for Maps and for own variables in Tag Manager. Pictures and requests are free, as on the checkout, because Google asks for an own address in every country. The admin of Payload and the page preview have no policy, because Payload loads an editor from another host. A new service that loads a script or a frame needs its host in this file. `static.cloudflareinsights.com` is one: Cloudflare puts its Web Analytics script in the pages by itself, and no code of the shop loads it. The checkout does not allow it. The checkout has a root layout of its own, so opening it is always a whole new page with its own policy (`lib/i18n/own-document.ts`, for every link and press in both directions); Mollie would be blocked otherwise.

**Why Medusa is not compiled** (2.25.5). Medusa finds its routes, jobs, subscribers, links, modules and migrations by listing folders and loading each file by its path (`@medusajs/framework/dist/utils/resource-loader.js:59`, `@medusajs/utils/dist/common/dynamic-import.js:30`). A compiled program only has the files that were named to it, so all files of Medusa's own packages would have to be listed by hand and kept right at every update. Medusa's own `medusa build --bundle` makes one file, but replaces Node's loader while it runs (`@medusajs/bundler/dist/runtime/entry.js:73` and `:122`), and Bun's compiler does not support that. That file also has no `medusa exec`, which `bun run cli` needs.

**Why `render` and the print connector are not compiled.** `render` is a few files around Chromium, which decides its size, memory and speed. The print connector runs on Windows and macOS, and the compiler only builds for the system it runs on: every update would need a build on both.
