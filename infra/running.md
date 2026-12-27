# Running the shop

## The current shop

The WordPress shop stays live until the switch. Its deploy, `.github/workflows/deploy-theme.yml`, starts by hand or by a push to `release`. Work on the new shop must never start it, and must never reach the old server.

Two lists in that file take care of this:

- `paths-ignore`: a push that changes only these paths starts no deploy.
- The filters of the step "Deploy theme to server" that start with `H` (hide): these paths are never copied to the server, also when another change starts a deploy. A hidden path that is on the server already is removed there.

### What the new shop uses

| Folder or file in the root | Holds                                          | Starts no deploy | Stays off the server |
| -------------------------- | ---------------------------------------------- | ---------------- | -------------------- |
| `shop/`                    | The whole new shop                             | `'shop/**'`      | `H /shop/`           |
| `specs/`                   | Specs, plans, contracts and tasks              | `'specs/**'`     | `H /specs/`          |
| `.agents/`                 | Skills for the agents                          | `'.agents/**'`   | `H /.agents/`        |
| `.claude/`                 | Settings, the hook and the lock while building | `'.claude/**'`   | `H /.claude/`        |
| `.specify/`                | Templates, scripts and the constitution        | `'.specify/**'`  | `H /.specify/`       |
| `docs/`                    | Notes in which private figures were removed    | `'docs/**'`      | `H /docs/`           |
| `CLAUDE.md`                | The owner's hard rules                         | `'CLAUDE.md'`    | `H /CLAUDE.md`       |

### Rules

1. Everything of the new shop stands in `shop/`. It has no workflow at GitHub and no git hook.
2. No other file or folder is made in the root, and no other one is changed for the new shop. That also counts for `.gitignore`, `.env.example`, `package.json`, `bun.lockb`, `tsconfig.json`, `README.md` and `tests/`: a change in one of these starts a deploy. The new shop has its own ones in `shop/`.
3. When a new root path is really needed, both lists get it first, in a pull request of its own that changes only `.github/`.
4. A change in a file of the current shop is an emergency change. It gets its own branch from `release`, and the owner's word.

### What a push does

| Push to `release`                                       | What happens                                                                                                            |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Only paths of the table                                 | No deploy                                                                                                               |
| One other file among them                               | The whole deploy starts and closes the current shop for some minutes. The paths of the table still stay off the server  |
| More than 1,000 commits at once                         | The deploy always starts, whatever changed. GitHub then does not look at the paths                                      |
| A change so large that GitHub cannot compare it in time | The same: the deploy always starts                                                                                      |
| More than 3,000 changed files                           | GitHub looks only at the first 3,000. A change of the current shop after those can be missed, and then no deploy starts |
| The button "Run workflow"                               | The deploy always starts. It does not look at the paths                                                                 |

The limits are those of [GitHub's documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), read on 26 December 2026.

### Before a merge to `release`

1. `git fetch origin release`
2. `git show origin/release:.github/workflows/deploy-theme.yml` shows `paths-ignore` with the eight lines of the table. When it does not, the pull request must bring that change of `deploy-theme.yml` itself, because GitHub reads the workflow from the commit that is pushed. Without it every merge deploys.
3. `git diff --name-only origin/release...HEAD` shows only paths of the table.
4. `git rev-list --count origin/release..HEAD` stays under 1,000.

When one of these is not so, the merge is a deploy of the current shop and needs the owner's word. The merge of the whole new shop comes only after the start by a push was taken out of `deploy-theme.yml`, on the evening of the switch.

## The new shop: what runs where

The whole shop is **one Compose service in Dokploy**, as at the owner's other projects. Dokploy reads [docker-compose.dokploy.yml](../docker-compose.dokploy.yml), which brings in [docker-compose.production.yml](../docker-compose.production.yml), builds both images on the server and starts everything. Disks, memory, addresses, order and commands stand in that second file and nowhere else. Change them there, never in the panel.

| Service                   | Holds                                                                                                                       | Stays on              |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `web`, `medusa`, `render` | The site, the shop system with the dashboard, and PDF and pictures                                                          | Yes                   |
| `worker`                  | Jobs and messages                                                                                                           | Yes                   |
| `database`                | PostgreSQL with both databases, `medusa` and `payload`                                                                      | Yes                   |
| `redis`                   | Sessions, limits, locks and the schedule of the jobs. Not copied                                                            | Yes                   |
| `save`                    | Writes both databases to the disk `saved` before the tables change                                                          | Runs once per release |
| `migrate`                 | Changes the tables, makes the database `payload` when it is not there, and gives Medusa the key of `MEDUSA_PUBLISHABLE_KEY` | Runs once per release |
| `look`, `open-pages`      | Ask each program for its mode, database and Redis, and open every category, dish and package once                           | Run once per release  |

"Deploy", "Containers", "Backups", "Volume Backups", "Schedules" and "Environment" in this guide are the button and the tabs of this Compose service. "The terminal of `medusa`" is the tab "Containers", the menu behind that container, "Terminal", with `bash`. `<app>` is the name that Dokploy gave the service; it stands on top of its page. All containers, networks and disks begin with it.

**Who can reach what.** Dokploy also runs other programs on this server.

| Network                                                  | Who is in it                                                                                                                            |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `<app>_backend`                                          | All services. It has no way out and no way in. `database`, `redis` and `render` stand **only** here                                     |
| `<app>`, which Dokploy makes with "Isolated Deployments" | `web`, `medusa` and `worker` as well: the first two because the proxy must reach them, and all three because they call outside services |

No program of another project and not the other place stands in one of these. Never add one, and never add `dokploy-network` to a service of the shop. PostgreSQL and Redis also ask for a password.

**Memory and disk.** The server is shared, so what the shop may take is counted here:

| Service                                                               | Limit                                     |
| --------------------------------------------------------------------- | ----------------------------------------- |
| `web`, `medusa`, `render`                                             | 1.5 GB each                               |
| `database`                                                            | 2 GB                                      |
| `worker`                                                              | 1 GB                                      |
| `redis`                                                               | 0.75 GB, of which 0.5 GB for data         |
| `migrate`, during a release                                           | 1 GB                                      |
| `save`, `look`, `open-pages`, during a release                        | 0.25 GB each, one after the other         |
| A second `web`, `medusa` or `render`, one at a time, during a release | 1.5 GB                                    |
| **Together**                                                          | **8.25 GB, and 9.75 GB during a release** |

So one place needs 10 GB that is free, besides the other projects, Dokploy, its proxy and Linux, **and room for building beside it**. **Never run `live` and `test` side by side** without looking first (`free -g`). The disk needs 20 GB that stays free: images, databases, photos, and the file that Dokploy makes of the photos before it sends it. The logs of a program take 30 MB at most.

**Building on the shared server.** The two heavy steps of the build run with the lowest priority and on four processors at most, so other programs go first. Neither Dokploy nor Compose can put a hard limit on the memory of a build. What a build takes is measured in the final round, on the owner's computer; look at `free -g` before the first one on the server. The kept layers of builds (cache) are removed by Dokploy's own daily cleaning, "Settings", "Web Server". That cleaning counts for all projects, so switching it on is the owner's choice. After it a build takes its full time once.

Settings and passwords stand in the tab "Environment" and with the owner. A changed setting counts after "Deploy". The owner's store also holds the key of the place for copies, and its encryption key when that is on: without them no copy can be read after the loss of the server.

Commands of the shop run in the terminal of `medusa`:

```bash
cd /shop/apps/medusa/.medusa/server
bun --bun /shop/apps/medusa/node_modules/.bin/medusa exec ./src/scripts/<name>.js <words>
```

| `<name>`        | For                                                                                                                                                          | Example of `<words>`                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `shop`          | Everything the dashboard can do. Without words it lists its commands. A change needs who does it and `confirm`                                               | `jobs run name=refresh-search person=<email address of the owner> confirm`                     |
| `shop`          | One test mail with invented data, only to the address of a staff member                                                                                      | `mails send to=<email address> only=order_ready`                                               |
| `shop`          | One test SMS with invented data, only when SMS is on (the key of Bird is filled in). `mails list` shows the kinds, `test` instead of `confirm` sends nothing | `mails sms to=<phone number> only=order_ready_sms person=<email address of the owner> confirm` |
| `after-restore` | The steps after a restore, below                                                                                                                             | `restored=2027-01-09T21:30:00+01:00 confirm`                                                   |
| `measure`       | Measuring slow pages. Without words it lists its commands                                                                                                    | `start minutes=15`                                                                             |

**Data that did not come through the programs.** The site keeps pages, menus and dishes in its own container. A stopped and started container still has them; a new one starts with nothing kept. That is why each restore, and the evening of the switch, stops `web` before the data changes and presses "Deploy" afterwards: that removes stopped containers and makes new ones. Do not press "Start" at `web` there. Were databases filled or changed directly while `web` ran, then run `shop` with `refresh person=<email address of the owner> confirm`. Otherwise a page can still be missing at the first visit, however long ago the change was.

Every deploy, restore and change of a key on the live shop needs the owner's word.

## Setting up a place

Once for `live` and once for `test`, each a Compose service of its own.

1. Four host names lead to the server: the shop's address, `www.` in front of it, the second domain and the staff address. All four need a certificate, also at the place `test`; give it names of its own. Before the switch the names still lead to the old server: then the certificates come by the DNS check, from a resolver in Dokploy's proxy whose name goes in `CERTIFICATE_RESOLVER`.
2. In Dokploy, "Create Service", "Compose", type "Docker Compose". Connect this repository and choose the branch. "Compose Path" is `docker-compose.dokploy.yml`, "Watch Paths" is `shop/**`. Under "Advanced" switch "Isolated Deployments" on. Leave "Domains" empty, because the compose file holds the addresses, and add no mounts.
3. Under "Advanced", "Command", this one line, with the name of the service at each `<app>`. **Without it every release closes the shop for minutes**, because Dokploy's own command stops all programs first. The plan of P29 explains each part, and a test compares the line with the compose file.

    ```text
    compose -p <app> -f docker-compose.dokploy.yml build && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --wait database redis && docker compose -p <app> -f docker-compose.dokploy.yml run --rm -T --no-deps save && docker compose -p <app> -f docker-compose.dokploy.yml run --rm -T --no-deps migrate && docker compose -p <app> -f docker-compose.dokploy.yml rm --force render medusa worker web && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --no-recreate render medusa web && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --wait --no-recreate --scale render=2 render && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --wait render && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --wait --no-recreate --scale medusa=2 medusa && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --wait worker && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --wait medusa && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --wait --no-recreate --scale web=2 web && docker compose -p <app> -f docker-compose.dokploy.yml up -d --no-deps --wait --remove-orphans web && docker compose -p <app> -f docker-compose.dokploy.yml run --rm -T --no-deps open-pages && docker compose -p <app> -f docker-compose.dokploy.yml run --rm -T --no-deps look
    ```

4. Fill in "Environment". A name that is missing stops the deploy and is named in its log.

    | Setting                                                                                                            | Holds                                                                                                             |
    | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
    | `SHOP_MODE`                                                                                                        | `test` or `live`                                                                                                  |
    | `SITE_HOST`, `DASHBOARD_HOST`, `SECOND_HOST`                                                                       | Host names without `https://`                                                                                     |
    | `CERTIFICATE_RESOLVER`                                                                                             | The resolver of the proxy. Empty is `letsencrypt`                                                                 |
    | `DATABASE_PASSWORD`, `REDIS_PASSWORD`                                                                              | Only letters and digits, because they stand inside addresses: `openssl rand -hex 32`                              |
    | `SITE_KEY`, `SETTINGS_KEY`, `JWT_SECRET`, `COOKIE_SECRET`, `MFA_ENCRYPTION_KEY`, `PAYLOAD_SECRET`, `ALTCHA_SECRET` | `openssl rand -hex 32`, each its own                                                                              |
    | `MEDUSA_PUBLISHABLE_KEY`                                                                                           | `pk_` and then `openssl rand -hex 32`. Every release gives this key to Medusa, also in a new or restored database |
    | `PERSON_KEY`                                                                                                       | The key of the old shop                                                                                           |
    | `TEST_RECEIVERS`, `SENTRY_DSN`, `SENTRY_ORGANIZATION`, `SENTRY_READ_KEY`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`                  | May stay empty. The last two are only for the build, see "Error reports at Sentry"                                |

5. "Deploy". Building needs no database and no secret. An empty server gets its databases and tables by itself. **This first deploy ends red at `web`, and no address works yet**: an empty shop has no home page, and Dokploy joins its proxy to the shop only after a green deploy. Now the data goes in, with `database` running: a copy by "Restore", or the result of the move by "The first data of the new server" in [evening.md](../specs/030-data-move/evening.md#the-first-data-of-the-new-server). "Stop" `web`, `medusa`, `worker` and `render` before it, and "Deploy" after it: that one must be green.
6. Make the copies of the next chapter, and in "Schedules" one entry: service `database`, shell `bash`, every day (`0 3 * * *`), command `find /saved -mindepth 1 -mtime +13 -delete`. Without it old customer data stays on the disk `saved`.
7. Only for `live`, after the switch: "Auto Deploy" on, and the webhook address that Dokploy shows added to the repository at GitHub, for pushes, with content type `application/json`. GitHub must be able to reach that address. When it cannot, a release starts with the button "Deploy".

## Release

1. The pull request is good and the owner says yes to the merge. A merge to `release` that touches `shop/` starts Dokploy by itself while "Auto Deploy" is on; otherwise press "Deploy".
2. Look at the disk first: `df -h /` and `free -g` on the server.
3. Follow the log in "Deployments". **The old programs serve visitors during all of this.** A new copy starts beside the old one, gets visitors only when it is healthy, and only then the old one stops. A new `web` is healthy when home page, menu, cart and checkout open.

| Step                                           | When it fails                                                                                                                                                                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build, `save`, `migrate`                       | Nothing changed for visitors. Tables only get something new, so the old version keeps working                                                                                                                                                                       |
| `render`, `medusa` or `web` beside the old one | The old copy stays and keeps the visitors. The programs before it in the line run the new version already; the next "Deploy" takes the bad copy away                                                                                                                |
| `worker`, which stops first and then starts    | The shop is open, but messages and jobs wait until a good version runs: go the way back at once                                                                                                                                                                     |
| `open-pages`                                   | Empties the kept pages, because a change during the release can have reached only the old copy, and opens each page once. A page that fails stops nothing and stands in the log. The deploy is red only when the site does not answer or its list of pages is empty |
| `look`                                         | The deploy is red and the new version runs. The log names the program and the fault                                                                                                                                                                                 |

4. A deploy that was cut off, or red: "Deploy" again is allowed. Each step can be done twice.
5. "Is unhealthy" about an **old** container: "Stop" it under "Containers" and press "Deploy" again. It is then replaced instead of waited for.

What people notice: nothing at `web`, `medusa` and `render`. `worker` is away from its stop until its start, so a message can come some tens of seconds later; that number is an estimate until part 13 measured it. **A change of `database` or `redis` itself** (their version, limits or settings) stops them for some seconds: then kept pages stay, ordering shows our own page with a fault, and such a release belongs to the night. The same counts for a change of the addresses in the compose file: while two copies with other addresses run, the proxy uses neither.

A page that somebody has open loads itself again at the next step, and what is typed in the checkout stays.

A change that takes a table, a field or an address between our programs away is only allowed in a release after the one that stopped using it.

### The way back

1. A version that does not start changes nothing for visitors. Go this way when it runs but does something wrong, or when `worker` did not start.
2. GitHub, the merged pull request, "Revert", and merge that one. Dokploy builds the version before and puts it beside the bad one, as in every release. Orders and tables stay.
3. Without a merge: choose a branch in Dokploy that stands on the older commit, "Deploy", and put `release` back afterwards.
4. **The change of the tables itself was wrong**: that is a restore, below. `save` wrote the files just before it, on the disk `saved`.
5. Good are the files whose moment, in UTC, is just after the start of the **bad** deploy in "Deployments". The way back writes newer ones: never take the newest.

## Copies

Dokploy makes them itself, to the place that the owner's other projects use too. Somebody makes these entries once per place; nothing of ours runs for it.

| Where                                                                                                      | What                            | When                      | Kept          |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------- | ------------- |
| "Backups": service `database`, type PostgreSQL, user `shop`, database `medusa`; and the same for `payload` | Both databases, each on its own | Every hour, `10 * * * *`  | The newest 48 |
| The same two once more                                                                                     | Both databases                  | Every night, `30 1 * * *` | The newest 30 |
| "Volume Backups": service `web`, disk `<app>_photos`, without stopping the container                       | The photos                      | Every night, `50 1 * * *` | The newest 14 |

Give each entry a prefix of its own, such as `live-medusa-hourly`, so nobody mixes them up in a restore.

- **At most one hour of orders can be lost** when the disk of the server breaks. What customers paid stands at Mollie, and `after-restore` below names it.
- `save` writes both databases to the disk `saved` before each release. That is for a wrong change of the tables, not for a broken disk: it is the same server.
- Dokploy counts copies, not days. While copies fail, the old ones stay.
- Look at it: both tabs show the last runs with a log.

## Restore

First ask: is a restore needed? A wrong price, a deleted dish or a bad release is not a reason. A restore loses what came after the copy. **After a wrong change of the tables** it is: take the files of that release, see "The way back".

**The times are estimates until part 13 of the final round measured them.**

### On the same server

| #   | Do                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Minutes |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | "Auto Deploy" off. Only after a wrong change of the tables: first do "The way back", so that the good version is built, whether it starts or not. Then, in "Containers", "Stop" at every `worker`, `web`, `medusa` and `render`, in that order. Leave `database` and `redis` on                                                                                                                                                                                                                                                                            | 5       |
| 2   | In the terminal of `database` empty both databases, because Dokploy's restore leaves tables that the copy does not know: `for name in medusa payload; do dropdb --username=shop --force $name; createdb --username=shop $name; done`. **Only when the copy of step 3 is there**: look at the list first                                                                                                                                                                                                                                                    | 5       |
| 3   | "Backups", "Restore Backup": service `database`, user `shop`, the place, the file and the name of the database. First the copy of `medusa` in `medusa`, then the one of `payload` of the same hour in `payload`. It ends with "Restore completed successfully". After a wrong change of the tables instead: the pair of the bad release, see "The way back", never the newest. In the terminal of `database`: `ls /saved`, and for both names `pg_restore --username=shop --dbname=medusa --no-owner --no-acl --exit-on-error /saved/<moment>-medusa.dump` | 10      |
| 4   | Only when photos are gone too: "Volume Backups", "Restore", disk `<app>_photos`. It works only while no container has that disk, also not a stopped one, so first remove `web`: Dokploy's page "Docker", the menu behind the container, "Remove Container"                                                                                                                                                                                                                                                                                                 | 10      |
| 5   | Only when the programs are newer than the copy, and those programs were good: on the server `of_shop run --rm --no-deps migrate`, see below                                                                                                                                                                                                                                                                                                                                                                                                                | 5       |
| 6   | On the server `of_shop rm --force medusa worker web render`, and then `of_shop up -d --no-deps --wait medusa`. In the terminal of `medusa` the command `after-restore`, with the moment of the copy, such as `2027-01-09T21:10:00+01:00`; `+02:00` in summer time. **Copy what it prints**: the payments without an order stand nowhere else                                                                                                                                                                                                               | 10      |
| 7   | At once after it: "Deploy". It makes `web`, `worker` and `render` again, and looks at the shop                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 10      |
| 8   | Look at home page, menu, cart, checkout and the board "Afhalen". Read the page "Status"                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 10      |
| 9   | Go through the payments that step 6 named, see below. Run the jobs `refresh-search` and `google-menu` once, because the search list and Google still hold what came after the copy. "Auto Deploy" on again                                                                                                                                                                                                                                                                                                                                                 | 10      |

Together 75 minutes at most, and the time of a build when the layers of the last one are gone.

`of_shop` is this line, once per window on the server:

```bash
of_shop() { (cd /etc/dokploy/compose/<app>/code && docker compose -p <app> -f docker-compose.dokploy.yml "$@"); }
```

What `after-restore` does: Redis is emptied, so staff sign in again; the jobs stop; 100 numbers of orders, receipts, refund receipts and invoices are skipped, so a lost number is never given twice; payments that have an order are booked, payments without one are listed, the jobs go on and the programs restart. When it stops halfway the jobs stay off: repair the cause and start it again. That skips another 100 numbers, which does no harm. It never makes an order or a refund.

**Old keys.** `SETTINGS_KEY` and `MFA_ENCRYPTION_KEY` must be the ones **of the moment of the copy**, or no key in the dashboard and no second step can be read. The owner's store keeps the old ones with their dates.

The gap in the numbers of receipts and invoices is explained by the restore: write its day and moment down for the bookkeeping.

**A payment without an order.** The customer paid, but the order was lost. Find the payment at Mollie by its number, look for the order in the mailbox of the shop, which got every new order, and call the customer. Then enter the order in the dashboard, or give the money back at Mollie. Tell the owner about each one.

### On a new, empty server

Have ready: the owner's store with all settings and the key of the place for copies. **The old server must stay off**: take its network away at the provider, or two workers send messages.

| #   | Do                                                                                                                                                     | Minutes |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| 1   | Install Dokploy, give its proxy the certificates by DNS under the name in `CERTIFICATE_RESOLVER`, and add the place for copies under "S3 Destinations" | 25      |
| 2   | "Setting up a place", steps 2 to 4, with the settings of the owner's store and the branch `release`. "Auto Deploy" stays off                           | 5       |
| 3   | "Deploy". It builds the shop and starts it empty. It ends red at `web`, because an empty shop has no pages yet. That is right                          | 20      |
| 4   | Steps 1 to 7 of the table above, with the photos. The programs are as new as the copy or newer, so step 5 always                                       | 45      |
| 5   | Look at the shop at the new server, with the shop's host name pointed there on your own computer only (its hosts file). Take that line out again       | 5       |
| 6   | On the owner's word: the address records point to the new server                                                                                       | 10      |
| 7   | "Setting up a place", steps 6 and 7. Then steps 8 and 9 of the table above                                                                             | 10      |

Together 120 minutes; the shop is open after 110.

## Alarms

"Status" in the dashboard shows the same facts. An alert comes once a day per subject, so look whether it is still there before you repair.

| Alert                    | First look                                                         | Do                                                                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `job_failed`             | The log of `worker`, and the job on "Status"                       | Repair the cause. `shop` with `jobs run name=<job> person=<email address> confirm` runs it once more. A part in the text, such as `clean-up (site)`, names what failed; the other parts are done |
| `keys_unreadable`        | Which service, and why: missing, unreadable, refused, or no credit | Fill the key in again in the settings, or add credit. "Unreadable" for all at once means that `SETTINGS_KEY` changed: put the old one back                                                       |
| `figures_differ`         | The period in the alert                                            | Do not send the tax report. Compare the period with Mollie, and find the order                                                                                                                   |
| `erase_failed`           | The request on "Klantgegevens"                                     | It names the source that failed. Repair it and start again; the law gives one month                                                                                                              |
| `search_refresh_refused` | Are the dishes there on the site?                                  | When they are, start the refresh again. When they are not, find out why first                                                                                                                    |
| `google_failed`          | The text of the alert                                              | Most often the permission: connect Google again in the settings                                                                                                                                  |
| `choice_stock_wrong`     | The dish and the choice                                            | Count the stock and fill it in                                                                                                                                                                   |

### What Dokploy tells

**Nobody watches from outside.** When the whole server is away, no message comes: a customer or staff notice it first. What Dokploy itself sees goes to Telegram. The owner switches it on once, in Dokploy under "Settings", "Notifications", "Add Notification", "Telegram": the token of a bot, the number of the chat, and these actions:

| Action                                | Tells                                                                                                                                                                       |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "App Build Error"                     | A build, a change of the tables, a start or the look at the shop failed                                                                                                     |
| "Database Backup" and "Volume Backup" | Every copy, the good ones too: 50 messages a day for this shop. Give them a quiet topic or chat of their own, and look for a red cross. Dokploy has no choice "only failed" |
| "Dokploy Restart"                     | The panel started again                                                                                                                                                     |
| "Server Threshold"                    | Processor or memory above the limit that is set under "Monitoring"                                                                                                          |

**Dokploy has no message for a full disk.** Look at it before each release and once a month: `df -h /` on the server. A disk that is full stops the databases.

What the shop itself notices goes to staff by Telegram and mail as in the table above, and Docker starts every program again that stops. A program that hangs is ended by its own health check after three questions without an answer, in about two minutes, and then starts again too. PostgreSQL and Redis have no such end: "Containers" shows them as unhealthy, and "Restart" in the menu helps.

## Error reports at Sentry

The address stands in Dokploy as `SENTRY_DSN`, for the programs and for the build of the site. After another address: "Deploy". Without it, and in the modes `local` and `test`, nothing goes to Sentry. One in ten visits is measured, and the browser records only after an error and a yes to statistics.

**Readable errors.** Our own code on the site is squeezed together. A build with these three settings in Dokploy sends the source maps to Sentry, so a report names our own file and line. Without them the build works too, and says that it sends nothing. A wrong token does not stop the build: the log says so, and the errors of that version stay unreadable.

| Setting               | Holds                                                                                                                                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SENTRY_AUTH_TOKEN`   | A token of the organization, made at Sentry under "Settings", "Auth Tokens". Only the build gets it, as a build secret: it stands in no image, layer or log. Docker does not see a changed secret as a change: after a new token, build once without the cache or wait for the next change of the code |
| `SENTRY_ORGANIZATION` | The short name of the organization. Medusa uses it too, with `SENTRY_READ_KEY`, for the figures about speed                                                                                                                                                                                            |
| `SENTRY_PROJECT`      | The short name of the project                                                                                                                                                                                                                                                                          |

The maps are deleted before the image is made, and a build that leaves one behind fails. The release at Sentry has the name of the version, the moment of the build in UTC, as in every report of the site, Medusa and the worker. Medusa, its worker and `render` need no maps: their code is not squeezed.

**Reports of visitors** go to `/monitoring` on the site, which passes them on, so an ad blocker does not hide a fault. It takes only reports for that address, at most 1 MB each and 200 in 10 minutes for one visitor, and leaves out the visitor's internet address and the page they came from.

## Sender records of the shop's mail

Belongs to step "Days before" of [switch-plan.md](../specs/001-nextjs-shop/switch-plan.md). The records are set on the owner's word. Real values stand only in the dashboards of the services and the DNS of the domain, never here. `<domain>` is the domain of the shop's email address.

### Who sends and who receives

| Who         | Does                                                                                  | From                                     | Answers go to                                                                                                |
| ----------- | ------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Lettermint  | Every mail of the shop, on the route `transactional`; a review request on `broadcast` | The address of the shop, `company.email` | The same address, or the customer's for a mail to the shop about a customer. The function `senderOf` decides |
| Brevo       | The newsletter and the mail that confirms a signup                                    | `nieuwsbrief@<domain>`                   | The address set at Brevo                                                                                     |
| The mailbox | What people write themselves, and everything that comes in                            | The address of the shop                  |                                                                                                              |

### What stays

These records belong to the mailbox. Nobody changes or removes them.

| Record                       | Name                                 | Why                                                              |
| ---------------------------- | ------------------------------------ | ---------------------------------------------------------------- |
| MX                           | `<domain>`                           | Mail arrives in the normal mailbox                               |
| TXT with `v=spf1`            | `<domain>`                           | Lets the mailbox send. A domain has only one: never add a second |
| DKIM of the mailbox provider | `<its selector>._domainkey.<domain>` | Signs what people write                                          |

### What must be there

Copy names and values from the dashboard of the service. They differ per account.

| Service                    | Type                                                     | Name                                                                | Value                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lettermint, DKIM           | Two CNAME records                                        | `<prefix>1._domainkey.<domain>` and `<prefix>2._domainkey.<domain>` | From Lettermint. Keep both: it changes its keys between them                                                                                                      |
| Lettermint, return path    | CNAME                                                    | `lm-bounces.<domain>`                                               | From Lettermint. This makes SPF right for its mails, so the SPF record of the domain stays as it is                                                               |
| Brevo, owner of the domain | TXT                                                      | `<domain>`                                                          | From Brevo                                                                                                                                                        |
| Brevo, DKIM                | Two CNAME records, or one TXT record in an older account | From Brevo                                                          | From Brevo. When it is there already, leave it                                                                                                                    |
| DMARC, for all three       | One TXT record                                           | `_dmarc.<domain>`                                                   | `v=DMARC1; p=none` at least. A stricter policy that is there already stays. It never has `aspf=s`, because Lettermint sends with its own subdomain as return path |

Rules:

- One DMARC record and one SPF record per domain, never two.
- Add records, never replace the whole list.
- CNAME records point straight to the service, without a proxy in between.

Read on 26 December 2026: [Lettermint, domains](https://lettermint.co/docs/platform/domains/introduction), [Lettermint, SPF](https://lettermint.co/docs/platform/domains/spf), [Brevo, authenticate your domain](https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC).

### What is checked, and when

| When                               | Check                                                                                                                                                                  | Good when                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Days before, before a change       | Write down every record of the domain                                                                                                                                  | The list is in the private folder of the switch                                           |
| Days before, after the change      | The state of the domain at Lettermint and Brevo                                                                                                                        | Both say verified                                                                         |
| Days before                        | One mail of each group (Bestellingen, Account, Meldingen aan de winkel) and one review request, sent with `mails send` to a staff address at Gmail, Outlook and iCloud | In the inbox, and its source says `pass` for SPF, DKIM and DMARC                          |
| Days before                        | An answer to one mail of each group                                                                                                                                    | It arrives in the mailbox. For a mail about a customer it goes to that customer's address |
| Days before                        | A mail that a person writes from the mailbox, and one that comes in from outside                                                                                       | Both arrive, with `pass` for DKIM                                                         |
| The evening, before the shop opens | One mail to the owner, and an answer to it                                                                                                                             | Both arrive                                                                               |
| The day after                      | An answer to a real confirmation, the reports of Lettermint, the blocked addresses                                                                                     | The answer is in the mailbox, and no address is blocked that should not be                |

### What the owner does

1. Fills in the email address of the shop under "Instellingen". Without it `senderOf` refuses, so no mail leaves without a sender.
2. Gives the word for the records.

## Changing a key

Always: make a copy first ("Backups", the button that runs it now), change the value in "Environment" **and** in the owner's store, press "Deploy", and look at "Status". For some minutes old and new programs run side by side with another key and can refuse each other, so do it at night.

Keys of outside services, such as Mollie and Lettermint, are changed in the dashboard and count at once. The keys of Bird (SMS) and Postcode.eu (address search) may stay empty (C45): then both parts are off, "Status" says "uit", nothing warns, and no text on the site names them. With a key the part works at once (SMS also has its own switch, which starts off), and the site and the privacy text follow within a minute. Only a new address of Sentry and the customers' sign-in with Google need the restart button.

| Key                      | Used by                                                                                                                                                                                     | What people notice                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `SITE_KEY`               | All programs                                                                                                                                                                                | Nothing more                                                                      |
| `JWT_SECRET`             | `medusa`, `worker`                                                                                                                                                                          | Every customer and staff member signs in again                                    |
| `COOKIE_SECRET`          | `medusa`, `worker`                                                                                                                                                                          | Staff sign in again                                                               |
| `PAYLOAD_SECRET`         | `web`                                                                                                                                                                                       | Pages behind a password ask for it again                                          |
| `ALTCHA_SECRET`          | `medusa`, `worker`, `web`                                                                                                                                                                   | A form that is open at that moment has to be sent again                           |
| `MEDUSA_PUBLISHABLE_KEY` | `web`; `migrate` gives it to Medusa                                                                                                                                                         | Nothing more                                                                      |
| `DATABASE_PASSWORD`      | All that ask the database. **First in the database itself**, in the terminal of `database`: `psql --username=shop --dbname=medusa`, then `\password`. Then the setting and "Deploy" at once | Faults in between                                                                 |
| `REDIS_PASSWORD`         | `redis` and all programs                                                                                                                                                                    | Its disk stays, so nobody signs in again                                          |
| `SETTINGS_KEY`           | `medusa`, `worker`. **All keys in the dashboard become unreadable** and are filled in again                                                                                                 | No payments or messages until then                                                |
| `MFA_ENCRYPTION_KEY`     | `medusa`, `worker`                                                                                                                                                                          | The second step of all staff stops working and is set up again. Only after a leak |
| `PERSON_KEY`             | **Never.** Refusals, blocked addresses and limits per person hang on it. A leak is a decision of the owner                                                                                  |                                                                                   |

## Updating

One thing at a time, never on Friday to Sunday, and never together with own changes. Everything runs in the mode `test` first.

**PostgreSQL, a small version** (18.7 to 18.8): the number stands twice in `docker-compose.production.yml` (`database` and `save`) and once in `local/compose.yaml`. Make a copy, and then a normal release.

**PostgreSQL, a big version** (18 to 19): the files on the disk change. Make a copy, give `database` a new, empty disk under another name in the same change, release it, and restore both copies. First on the place `test`.

**Redis**: the number stands in `docker-compose.production.yml` and `local/compose.yaml`. A normal release. Its disk stays, so sessions and the schedule of the jobs stay. **When Redis ever starts empty, use the restart button**: only a start of `worker` writes the schedule again.

**Medusa**: read [hooks.md](../specs/001-nextjs-shop/contracts/hooks.md) first. For each hook and each workflow named there, compare the source of the old and the new version. Then:

1. All `@medusajs` packages go to the same version, and `bun install` renews `bun.lock`.
2. Read the list of changes of every version in between, and the new addresses: the test on `api/rules` names each one that is not in our lists.
3. Restore a copy on the test system, and press "Deploy" there. Look how long `db:migrate` takes.
4. The whole final round. Then a normal release.

`db:migrate` can be silent for a minute while its last part runs. Never stop it with a short time limit.

## What stays how long at other services

The shop cleans its own data every night at 04:00. Elsewhere:

| Service                                                               | Period                                                      | Where                                                                                                                                                                                   |
| --------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google Analytics                                                      | 14 months                                                   | In its administration, "Data retention": both choices on 14 months. **Has to be set by hand**                                                                                           |
| Sentry                                                                | At most 90 days                                             | Belongs to the plan. Look again when the plan changes                                                                                                                                   |
| Lettermint, Clarity, Algolia, Mollie                                  | As on the privacy page                                      | Fixed by the service                                                                                                                                                                    |
| Bird, Postcode.eu                                                     | As on the privacy page, only when their key is filled in    | Fixed by the service                                                                                                                                                                    |
| Brevo                                                                 | Until somebody unsubscribes                                 | The shop takes the address off the list                                                                                                                                                 |
| Telegram                                                              | Until 90 days after the order                               | The shop makes its cards anonymous                                                                                                                                                      |
| The shop's mailbox                                                    | Until it is deleted                                         | By hand, by the owner                                                                                                                                                                   |
| Backblaze, in the European Union: the copies                          | Databases about 30 days, photos about 14                    | Dokploy keeps a number, see "Copies". Old versions of a deleted file go only when the rule of the bucket says so: "keep only the last version", **to be set by the owner at Backblaze** |
| Backblaze: the kept copy of the old shop, in the folder `oude-winkel` | 7 years from the end of the year, per year                  | By hand, by the owner, every January. It is locked with a passphrase that is not on the server. Never let a rule of the bucket or a cleaning of Dokploy reach this folder               |

Before the switch P30 compares this table with what each service shows. The privacy page in Payload is the list of all outside services: what each one gets, why, how long and in which country. The owner edits it there (C57), also when a period changes or a service comes or goes. No release writes a text of a page.

## Part 13 of the final round

On the server, in the place `test`, with **invented data and the keys of test accounts only**. No copy of live data. It runs alone, after everything else. Write down what you saw and how long it took, then: `bun run final-round --done <step> "what you saw"`. The steps are `first-release` (rows 1 to 5), `worker-order` (6), `bad-version` (7 and 8), `restart-button` (9), `backup` (10 to 12 and 18), `staff-address` (13), `large-photo` (14) and `day-under-load` (15). Rows 16, 17, 19 and 20 belong to `first-release`. Row 15 is the only one on the PC: a test under load never runs on the server (C50).

| #   | Do                                                                                                                                                                                                                                            | Good when                                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | "Setting up a place" for `test`, steps 1 to 6. The data is that of the round's own shop with invented data: `pg_dump --format=custom` of both databases there, and `pg_restore` as in step 3 of "Restore". Look at `free -g` during the build | The second deploy is green. Four host names have a certificate. The other projects on the server keep answering                                                          |
| 2   | Fill in keys of test accounts: Mollie's key that starts with `test_`, and `TEST_RECEIVERS` with addresses of the lead only                                                                                                                    | "Status" shows each as filled in                                                                                                                                         |
| 3   | Read the log of the green deploy                                                                                                                                                                                                              | `look` says of each program that it is good, and pages say `noindex`                                                                                                     |
| 4   | **From `test` to `live`.** Read once more that no key and no receiver is real. Set `SHOP_MODE` to `live`, and "Deploy"                                                                                                                        | Every program says `live`, also the worker. Pages lose `noindex`. A new job runs at its first turn                                                                       |
| 5   | "Deploy" once more without a change                                                                                                                                                                                                           | Green, and the first `web`, `medusa`, `worker` and `render` still run                                                                                                    |
| 6   | A release with a small change. During it ask for the menu and put a dish in the cart every second, from outside, and measure how long `worker` is away                                                                                        | No answer fails. The old `worker` stopped before the new one started. A filled-in checkout stays, and an open page goes on after it. The measured time goes in "Release" |
| 7   | One after the other: a commit that does not build, one whose table change fails, one whose `web` does not start, and one whose checkout gives a fault                                                                                         | Each time the old version keeps the visitors, the deploy is red, and Telegram gives a message. The next good release takes the bad copy away                             |
| 8   | The way back: the branch on the commit before, and "Deploy"                                                                                                                                                                                   | The version before runs, and orders made meanwhile are still there                                                                                                       |
| 9   | The restart button in the settings. Then let a program hang: in the terminal of the server `docker exec <container of web> bash -c 'source /tmp/shop/program; kill -STOP $PROGRAM_ID'`                                                        | `worker`, `web` and `medusa` come back one after the other, never two at once. The one that hangs is started again by itself within three minutes                        |
| 10  | Look at the copies that Dokploy made: both databases and the photos. Look in `/saved` in the terminal of `database`                                                                                                                           | A file of this hour, and one of tonight. In `/saved` one pair of files per release, and none older than 14 days                                                          |
| 11  | Make three orders and pay two. Restore the copy from between them, with the tables above and a clock                                                                                                                                          | Open within 2 hours; the lost payment is named once, and the next order number skips 100. The measured minutes go in the tables above                                    |
| 12  | The photos: remove `web`, restore the disk, and "Deploy"                                                                                                                                                                                      | Every photo is there                                                                                                                                                     |
| 13  | At the staff address ask for `/static/x`, `/store/products`, `/internal/state`, `/hooks/x` and `/health`                                                                                                                                      | 404 each, from the server in front. `/app` opens                                                                                                                         |
| 14  | A photo of 19 MB through the site                                                                                                                                                                                                             | It is stored and shown                                                                                                                                                   |
| 15  | On the owner's PC, with the shop of the final round and the limits of `docker-compose.production.yml` in `infra/local/image.yaml` and `compose.yaml`: a day under load                                                                        | No restart that nobody asked for, and steady memory                                                                                                                      |
| 16  | In the log of the first build and of one more: the time, `free -g`, and how the images get their names                                                                                                                                        | Six services share two images, nowhere stands "already exists", and the other projects keep their memory. The measured time and memory go in "Release"                   |
| 17  | Ask for a page at `www.` and at the second domain, over http and https                                                                                                                                                                        | `www.` goes to the same page for good, and the second domain to the shop for now, each in one step after https                                                           |
| 18  | Restore both databases from the first pair of files in `/saved`, as in "Restore"                                                                                                                                                              | The shop of before that release opens                                                                                                                                    |
| 19  | With a token of a test organization at Sentry, "Deploy" and make a test error on the site and on its server, in a browser with and without an ad blocker. Then look with `docker history` and in the log of the build                         | Both errors name our own `.ts` file and line and hold no IP address. The token stands nowhere                                                                            |
| 20  | While the shop says `live` (row 4), with a Tag Manager and Analytics of a test account: say yes to statistics, take it back, and watch the network panel                                                                                      | No more `/g/collect` after the refusal, and the requests of the site itself still work                                                                                   |
| 21  | Set `SHOP_MODE` to `test`, "Deploy", then "Stop", and remove the invented data                                                                                                                                                                | Nothing of it is left                                                                                                                                                    |
