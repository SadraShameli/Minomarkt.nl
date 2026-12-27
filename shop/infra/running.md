# Running the shop

## The current shop

The WordPress shop stays live until the switch. Its deploy, `.github/workflows/deploy-theme.yml`, starts by hand or by a push to `release`. Work on the new shop must never start it, and must never reach the old server.

Two lists in that file take care of this:

- `paths-ignore`: a push that changes only these paths starts no deploy.
- The filters of the step "Deploy theme to server" that start with `H` (hide): these paths are never copied to the server, also when another change starts a deploy. A hidden path that is on the server already is removed there.

### What the new shop uses

| Folder or file in the root | Holds | Starts no deploy | Stays off the server |
| --- | --- | --- | --- |
| `shop/` | The whole new shop | `'shop/**'` | `H /shop/` |
| `specs/` | Specs, plans, contracts and tasks | `'specs/**'` | `H /specs/` |
| `.github/` | `shop-images.yml`, `secret-search.yml`, `shop-release.yml` | `'.github/**'` | `H /.github/` |
| `.agents/` | Skills for the agents | `'.agents/**'` | `H /.agents/` |
| `.claude/` | Settings, the hook and the lock while building | `'.claude/**'` | `H /.claude/` |
| `.specify/` | Templates, scripts and the constitution | `'.specify/**'` | `H /.specify/` |
| `docs/` | Notes in which private figures were removed | `'docs/**'` | `H /docs/` |
| `CLAUDE.md` | The owner's hard rules | `'CLAUDE.md'` | `H /CLAUDE.md` |

### Rules

1. Everything of the new shop stands in `shop/`. Only its workflows stand in `.github/workflows/`.
2. No other file or folder is made in the root, and no other one is changed for the new shop. That also counts for `.gitignore`, `.env.example`, `package.json`, `bun.lockb`, `tsconfig.json`, `README.md` and `tests/`: a change in one of these starts a deploy. The new shop has its own ones in `shop/`.
3. When a new root path is really needed, both lists get it first, in a pull request of its own that changes only `.github/`.
4. A change in a file of the current shop is an emergency change. It gets its own branch from `release`, and the owner's word.

### What a push does

| Push to `release` | What happens |
| --- | --- |
| Only paths of the table | No deploy |
| One other file among them | The whole deploy starts and closes the current shop for some minutes. The paths of the table still stay off the server |
| More than 1,000 commits at once | The deploy always starts, whatever changed. GitHub then does not look at the paths |
| A change so large that GitHub cannot compare it in time | The same: the deploy always starts |
| More than 3,000 changed files | GitHub looks only at the first 3,000. A change of the current shop after those can be missed, and then no deploy starts |
| The button "Run workflow" | The deploy always starts. It does not look at the paths |

The limits are those of [GitHub's documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), read on 26 December 2026.

### Before a merge to `release`

1. `git fetch origin release`
2. `git show origin/release:.github/workflows/deploy-theme.yml` shows `paths-ignore` with the eight lines of the table. When it does not, the pull request must bring that change of `deploy-theme.yml` itself, because GitHub reads the workflow from the commit that is pushed. Without it every merge deploys.
3. `git diff --name-only origin/release...HEAD` shows only paths of the table.
4. `git rev-list --count origin/release..HEAD` stays under 1,000.

When one of these is not so, the merge is a deploy of the current shop and needs the owner's word. The merge of the whole new shop comes only after the start by a push was taken out of `deploy-theme.yml`, on the evening of the switch.

## The new shop: what runs where

One Dokploy application per program, and one PostgreSQL service of Dokploy itself. Their whole description, with disks, memory, addresses and commands, stands in `release/applications.ts`. Never change those in the panel: `make-applications.ts` puts them there.

| Application | Holds | Order at a new version |
| --- | --- | --- |
| `web`, `medusa`, `render` | The site, the shop system with the dashboard, and PDF and pictures | The new one starts first, then the old one stops |
| `worker` | Jobs and messages | **Stop first.** An old worker that meets a job it does not know takes its schedule away for good |
| `postgres` | Both databases, `medusa` and `payload`: Dokploy's own PostgreSQL service with the official image | **Stop first.** Two programs may never open the same files |
| `redis` | Sessions, limits, locks and the schedule of the jobs. Not copied | **Stop first** |
| `step` | Changes tables and asks the programs. Runs only during a release | Stop first |

**Who can reach what.** Dokploy also runs other programs on this server, and all of them share its network `dokploy-network`. The shop has networks of its own: `shop-live` and `shop-test`. `make-applications.ts` makes them through Dokploy, and no other program may join them.

| Network | Who is in it |
| --- | --- |
| `shop-live` or `shop-test` | All programs of that place. PostgreSQL, Redis, `render`, `worker` and `step` stand **only** here, so no program of another project and not the other place can open them |
| `dokploy-network` | `web` and `medusa` as well, because the proxy must reach them |

**Memory and disk.** The limits stand in `release/applications.ts`. The server is shared, so what the shop may take is counted here:

| Program | Limit | While a release starts the new one next to it |
| --- | --- | --- |
| `web`, `medusa`, `render` | 1.5 GB each | One of them twice: 1.5 GB more |
| `postgres` | 2 GB | |
| `worker` | 1 GB | |
| `redis` | 0.75 GB, of which 0.5 GB for data | |
| `step` | 1 GB, only during a release | |
| **Together** | **9.25 GB** | **10.75 GB** |

So one place needs 11 GB that is free, besides the other projects, Dokploy, its proxy and Linux. **Never run `live` and `test` side by side** without looking first (`free -g`): together they may take 20 GB. The disk needs 20 GB that stays free: images, databases, photos, and the file that Dokploy makes of the photos before it sends it. The logs of a program take 30 MB at most. Dokploy's own cleaning counts for all projects on the server, so it is the owner's choice, never ours.

Never give another program one of the shop's networks in the panel, and never add `dokploy-network` to PostgreSQL or Redis. Both also ask for a password. The passwords stand inside addresses, so they hold only letters and figures: `openssl rand -hex 32`.

Settings and passwords stand in Dokploy, in the environment of the shop, and with the owner. A changed setting counts only after the program is deployed again. The owner's store also holds the key of the place for copies, and its encryption key when that is on: without them no copy can be read after the loss of the server.

"Terminal" in this guide is the tab of that name of an application in Dokploy, with `bash`. "Start the command" means: the tab "Schedules" of that application, the button that runs it once, and then reading its log until it says that it is done.

Commands of the shop run in the terminal of the application `medusa`:

```bash
cd /shop/apps/medusa/.medusa/server
bun --bun /shop/apps/medusa/node_modules/.bin/medusa exec ./src/scripts/<name>.js <words>
```

| `<name>` | For | Example of `<words>` |
| --- | --- | --- |
| `shop` | Everything the dashboard can do. Without words it lists its commands. A change needs who does it and `confirm` | `jobs run name=refresh-search person=<email address of the owner> confirm` |
| `shop` | One test mail with invented data, only to the address of a staff member | `mails send to=<email address> only=order_ready` |
| `shop` | One test SMS with invented data, only when SMS is on (the key of Bird is filled in). `mails list` shows the kinds, `test` instead of `confirm` sends nothing | `mails sms to=<phone number> only=order_ready_sms person=<email address of the owner> confirm` |
| `after-restore` | The steps after a restore, below | `restored=2027-01-09T21:30:00+01:00 confirm` |
| `measure` | Measuring slow pages. Without words it lists its commands | `start minutes=15` |

**Data that did not come through the programs.** The site keeps pages, menus and dishes in its own container. Every deploy of `web` makes a new container, so it starts with nothing kept. That is why each restore, and the evening of the switch, stops `web` before the data changes and deploys it afterwards. Were databases filled or changed directly while `web` ran, then run `shop` with `refresh person=<email address of the owner> confirm`. Otherwise a page can still be missing at the first visit, however long ago the change was.

Every deploy, restore and change of a key on the live shop needs the owner's word.

## Release

1. The pull request is green and the owner says yes to the merge. While the repository variable `SHOP_LIVE` is `true`, a merge to `release` that touches `shop/` starts "Release the shop" by itself. A tag `shop-release-<name>` on a commit starts one by hand.
2. Follow it in GitHub. Each step names itself:

| Step | When it fails |
| --- | --- |
| 1 Look whether the release may start | Nothing changed. Read the reason: another release runs, the image is missing, or a newer commit exists |
| 2 Save the data | Nothing changed. Dokploy could not make a copy of both databases: read the log of the backup at `postgres`, repair it, and start again |
| 3 Change the tables | The old version runs on. Tables only get something new, so it keeps working |
| 4 Start the programs, 5 ask them, 6 look at the shop | All four programs go back to the previous version by themselves |
| 7 Write the good commit down | The programs went back too. Start again |

3. "Dokploy is not as applications.ts says" names a program and what differs, such as `web (env)`. Nothing changed. A release brings only the image, so a new setting, limit, address or time comes with `make-applications.ts`: fill in new settings in Dokploy, then run it with the commit that is live now, and start the release again.
4. **A run that was cut off** (cancelled, or its machine was lost) goes back nowhere: the programs can run two versions. Start `go-back` as below. It sees that not every program runs the good version, and brings them all to that one.
5. "Going back is not finished, look at once" means that a program did not come back. Open it in Dokploy, read its log, and give it by hand the image of the commit that the message names.
6. "This page failed" stops nothing. Open that page and repair it in the next release.

A change that takes a table or field away is only allowed in a release after the one that stopped using it.

### The way back

GitHub, "Release the shop", "Run workflow", `go-back`. All four programs get the good version before this one. Orders and tables stay. It works once: after it there is no earlier version written down until the next release. A merge or a second start waits behind it and never takes its place.

### The first release

Only on the evening of the switch and in part 13, by a tag `shop-release-first-<name>`. It makes no copy first, because the shop was never live, and **stops all programs** when something fails, because there is nothing to go back to. It is refused once the shop was live. `MEDUSA_PUBLISHABLE_KEY` may still be empty: every release reads the key from the database after Medusa's tables are made, and writes it in the environment before the programs start.

## Copies

Dokploy makes them itself, to the place that the owner's other projects use too. `make-applications.ts` writes them down in Dokploy; nothing of ours runs for it.

| What | When | Kept |
| --- | --- | --- |
| Both databases, each on its own | Every hour, and once before every release | The newest 48 |
| Both databases | Every night | The newest 30 |
| The photos | Every night | The newest 14 |

- **At most one hour of orders can be lost** when the disk of the server breaks. What customers paid stands at Mollie, and `after-restore` below names it.
- Dokploy counts copies, not days. While copies fail, the old ones stay.
- Look at it: `postgres` in Dokploy, tab "Backups", and `web`, tab "Volume Backups". Each has its last runs with a log.

## Restore

First ask: is a restore needed? A wrong price, a deleted dish or a bad release is not a reason. A restore loses what came after the copy. **After a wrong change of the tables** it is: take the copy that the release made just before.

**The times are estimates until part 13 of the final round measured them.**

### On the same server

| # | Do | Minutes |
| --- | --- | --- |
| 1 | Set the repository variable `SHOP_LIVE` to `false`. Stop `worker`, `web`, `medusa` and `render` in Dokploy, in that order. Leave `postgres` and `redis` on | 5 |
| 2 | In the terminal of `postgres` empty both databases, because Dokploy's restore leaves tables that the copy does not know: `for name in medusa payload; do dropdb --username=shop --force $name; createdb --username=shop $name; done`. **Only when the copy of step 3 is there**: look at the list first | 5 |
| 3 | `postgres`, tab "Backups", "Restore Backup": choose the place, the file and the name of the database. First `medusa-hourly-...` in `medusa`, then `payload-hourly-...` of the same hour in `payload`. It ends with "Restore completed successfully" | 10 |
| 4 | Only when photos are gone too: `web`, tab "Volume Backups", "Restore". It wants a disk that nobody uses, so `web` stays stopped | 10 |
| 5 | Only when the programs are newer than the copy, and those programs were good: deploy `step`, start its command `change-tables`, wait until it is done, and stop `step`. After a wrong change of the tables: give the four programs the image of the commit before it instead | 5 |
| 6 | Deploy `medusa` and wait until it is healthy. In its terminal the command `after-restore`, with the moment of the copy, such as `2027-01-09T21:10:00+01:00`; `+02:00` in summer time. **Copy what it prints**: the payments without an order stand nowhere else | 10 |
| 7 | At once after it: deploy `worker`, `render` and `web`. `medusa` may start once more by itself | 10 |
| 8 | Look at home page, menu, cart, checkout and the board "Afhalen". Read the page "Status" | 10 |
| 9 | Go through the payments that step 6 named, see below. Run the jobs `refresh-search` and `google-menu` once, because the search list and Google still hold what came after the copy. Set `SHOP_LIVE` back | 10 |

Together 75 minutes at most.

What `after-restore` does: Redis is emptied, so staff sign in again; the jobs stop; 100 numbers of orders, receipts, refund receipts and invoices are skipped, so a lost number is never given twice; payments that have an order are booked, payments without one are listed, the jobs go on and the programs restart. When it stops halfway the jobs stay off: repair the cause and start it again. That skips another 100 numbers, which does no harm. It never makes an order or a refund.

**Old keys.** `SETTINGS_KEY` and `MFA_ENCRYPTION_KEY` must be the ones **of the moment of the copy**, or no key in the dashboard and no second step can be read. The owner's store keeps the old ones with their dates.

The gap in the numbers of receipts and invoices is explained by the restore: write its day and moment down for the bookkeeping.

**A payment without an order.** The customer paid, but the order was lost. Find the payment at Mollie by its number, look for the order in the mailbox of the shop, which got every new order, and call the customer. Then enter the order in the dashboard, or give the money back at Mollie. Tell the owner about each one.

### On a new, empty server

Have ready: the owner's store with all settings and the key of the place for copies, and a computer with Bun and this repository, in which `bun install --frozen-lockfile` has run in `shop/`. **The old server must stay off**: take its network away at the provider, or two workers send messages.

| # | Do | Minutes |
| --- | --- | --- |
| 1 | Set `SHOP_LIVE` to `false`. Install Dokploy, make the project and environment, give its proxy the certificates by DNS under the name in `CERTIFICATE_RESOLVER`, and add the place for copies under "S3 Destinations" | 25 |
| 2 | Paste the settings of the owner's store into the environment | 5 |
| 3 | From `shop/`, with `DOKPLOY_URL`, `DOKPLOY_API_KEY` and `DOKPLOY_ENVIRONMENT_ID`: `bun infra/release/make-applications.ts --place=live --commit=<the last good commit>`. The commit is the last release at GitHub that is green. It names every setting that is missing | 5 |
| 4 | Give `medusa`, `worker`, `web`, `render` and `step` the image of that commit: `ghcr.io/<owner>/minomarkt-shop:<commit>`, and `minomarkt-render` for `render`. When the images are not public, fill in the login of the registry at each of them | 5 |
| 5 | Deploy `redis` and `postgres`. In the terminal of `postgres`: `createdb --username=shop payload`. Then step 3 of the table above. The names of the files start with the old name of the service | 15 |
| 6 | Step 4 of the table above: the photos, before `web` was ever started | 10 |
| 7 | Always: deploy `step`, start its command `change-tables`, and wait until it is done. The last line of its log is `Publishable key: pk_...`. Put that key in the environment at `MEDUSA_PUBLISHABLE_KEY`, also when a key stands there already. Then stop `step` | 5 |
| 8 | Steps 6 and 7 of the table above | 20 |
| 9 | Look at the shop at the new server, with the shop's host name pointed there on your own computer only (its hosts file). Take that line out again | 5 |
| 10 | On the owner's word: the address records point to the new server | 10 |
| 11 | Write the good commit in the description of `step`, or the next release is refused: `{"live":{"before":null,"now":"<commit>"}}`. Give GitHub the new values of `DOKPLOY_URL`, `DOKPLOY_API_KEY` and `DOKPLOY_ENVIRONMENT_ID`. Then step 9 of the table above | 10 |

Together 115 minutes; the shop is open after 105.

## Alarms

"Status" in the dashboard shows the same facts. An alert comes once a day per subject, so look whether it is still there before you repair.

| Alert | First look | Do |
| --- | --- | --- |
| `job_failed` | The log of `worker`, and the job on "Status" | Repair the cause. `shop` with `jobs run name=<job> person=<email address> confirm` runs it once more. A part in the text, such as `clean-up (site)`, names what failed; the other parts are done |
| `keys_unreadable` | Which service, and why: missing, unreadable, refused, or no credit | Fill the key in again in the settings, or add credit. "Unreadable" for all at once means that `SETTINGS_KEY` changed: put the old one back |
| `figures_differ` | The period in the alert | Do not send the tax report. Compare the period with Mollie, and find the order |
| `erase_failed` | The request on "Klantgegevens" | It names the source that failed. Repair it and start again; the law gives one month |
| `search_refresh_refused` | Are the dishes there on the site? | When they are, start the refresh again. When they are not, find out why first |
| `google_failed` | The text of the alert | Most often the permission: connect Google again in the settings |
| `choice_stock_wrong` | The dish and the choice | Count the stock and fill it in |

### What Dokploy tells

**Nobody watches from outside.** When the whole server is away, no message comes: a customer or staff notice it first. What Dokploy itself sees goes to Telegram. The owner switches it on once, in Dokploy under "Settings", "Notifications", "Add Notification", "Telegram": the token of a bot, the number of the chat, and these actions:

| Action | Tells |
| --- | --- |
| "App Build Error" | A deploy failed |
| "Database Backup" and "Volume Backup" | Every copy, the good ones too: 50 messages a day for this shop. Give them a quiet topic or chat of their own, and look for a red cross. Dokploy has no choice "only failed" |
| "Dokploy Restart" | The panel started again |
| "Server Threshold" | Processor or memory above the limit that is set under "Monitoring" |

**Dokploy has no message for a full disk.** Look at it before each release and once a month: `df -h /` on the server. A disk that is full stops the databases.

What the shop itself notices goes to staff by Telegram and mail as in the table above, and every program is started again by its own health check.

## Error reports at Sentry

The addresses and the shares stand in the dashboard, under "Foutmeldingen". Without an address, with the switch off, and in the modes `local` and `test` nothing goes to Sentry.

**Readable errors.** Our own code on the site is squeezed together. A build with these three settings in Dokploy sends the source maps to Sentry, so a report names our own file and line. Without them the build works too, and says that it sends nothing. A wrong token does not stop the build: the log says so, and the errors of that version stay unreadable.

| Setting | Holds |
| --- | --- |
| `SENTRY_AUTH_TOKEN` | A token of the organization, made at Sentry under "Settings", "Auth Tokens". Only the build gets it, as a build secret: it stands in no image, layer or log |
| `SENTRY_ORGANIZATION` | The short name of the organization. Medusa uses it too, with `SENTRY_READ_KEY`, for the figures about speed |
| `SENTRY_PROJECT` | The short name of the project |

The maps are deleted before the image is made, and a build that leaves one behind fails. The release at Sentry has the name of the version (`SHOP_COMMIT`), as in every report. Medusa, its worker and `render` need no maps: their code is not squeezed.

**Reports of visitors** go to `/monitoring` on the site, which passes them on, so an ad blocker does not hide a fault. It takes only reports for the address in the settings, at most 1 MB each and 200 in 10 minutes for one visitor, and leaves out the visitor's internet address and the page they came from.

## Changing a key

Always: make a copy first (`postgres`, tab "Backups", the button that runs it now), change the value in Dokploy **and** in the owner's store, deploy the programs named here, and look at "Status".

Keys of outside services, such as Mollie and Lettermint, are changed in the dashboard and count at once. The keys of Bird (SMS) and Postcode.eu (address search) may stay empty (C45): then both parts are off, "Status" says "uit", nothing warns, and no text on the site names them. With a key the part works at once (SMS also has its own switch, which starts off), and the site and the privacy text follow within a minute. Only a new address of Sentry and the customers' sign-in with Google need the restart button.

| Key | Deploy | What people notice |
| --- | --- | --- |
| `SITE_KEY` | `render`, `worker`, `medusa`, `web`, close after each other | Some minutes of faults, because the programs refuse each other. Do it at night |
| `JWT_SECRET` | `medusa`, `worker` | Every customer and staff member signs in again |
| `COOKIE_SECRET` | `medusa`, `worker` | Staff sign in again |
| `PAYLOAD_SECRET` | `web` | Pages behind a password ask for it again |
| `ALTCHA_SECRET` | `medusa`, `worker`, `web` | A form that is open at that moment has to be sent again |
| `MEDUSA_PUBLISHABLE_KEY` | Never by hand. Each release reads it from the database and writes it in Dokploy. It changes only with another database: copy it to the owner's store after the first release | |
| `DATABASE_PASSWORD` | `postgres` in Dokploy, "Change Password", which changes it in the database too. Then the setting, then `medusa`, `worker` and `web` | Faults until the programs are deployed |
| `REDIS_PASSWORD` | `redis`, then `render`, `worker`, `medusa`, `web`, close after each other | Some minutes of faults. Do it at night. Its disk stays, so nobody signs in again |
| `SETTINGS_KEY` | `medusa`, `worker`. **All keys in the dashboard become unreadable** and are filled in again | No payments or messages until then |
| `MFA_ENCRYPTION_KEY` | `medusa`, `worker` | The second step of all staff stops working and is set up again. Only after a leak |
| `PERSON_KEY` | **Never.** Refusals, blocked addresses and limits per person hang on it. A leak is a decision of the owner | |
| `DOKPLOY_API_KEY`, `TAILSCALE_CLIENT_SECRET` | The secrets of the repository at GitHub | Nothing |

## Updating

One thing at a time, never on Friday to Sunday, and never together with own changes. Everything runs in the mode `test` first.

**PostgreSQL, a small version** (18.7 to 18.8): the number stands in `release/applications.ts` and `local/compose.yaml`. Merge, make a copy, run `make-applications.ts` with the new commit, and deploy `postgres` (closed for about a minute).

**PostgreSQL, a big version** (18 to 19): the files on the disk change. Make a copy, stop the programs, make a new service with the new version, and restore both copies in it. First on the place `test`.

**Redis**: the number stands in `release/applications.ts` and `local/compose.yaml`. Run `make-applications.ts` and deploy `redis`. Its disk stays, so sessions and the schedule of the jobs stay. **When Redis ever starts empty, use the restart button**: only a start of `worker` writes the schedule again.

**Medusa**: read [hooks.md](../../specs/001-nextjs-shop/contracts/hooks.md) first. For each hook and each workflow named there, compare the source of the old and the new version. Then:

1. All `@medusajs` packages go to the same version, and `bun install` renews `bun.lock`.
2. Read the list of changes of every version in between, and the new addresses: the test on `api/rules` names each one that is not in our lists.
3. Restore a copy on the test system, and run the release there. Look how long `db:migrate` takes.
4. The whole final round. Then a normal release.

`db:migrate` can be silent for a minute while its last part runs. Never stop it with a short time limit.

## What stays how long at other services

The shop cleans its own data every night at 04:00. Elsewhere:

| Service | Period | Where |
| --- | --- | --- |
| Google Analytics | 14 months | In its administration, "Data retention": both choices on 14 months. **Has to be set by hand** |
| Sentry | At most 90 days | Belongs to the plan. Look again when the plan changes |
| Lettermint, Clarity, Algolia, Mollie | As in `legal/services.ts` | Fixed by the service |
| Bird, Postcode.eu | As in `legal/services.ts`, only when their key is filled in | Fixed by the service |
| Brevo | Until somebody unsubscribes | The shop takes the address off the list |
| Telegram | Until 90 days after the order | The shop makes its cards anonymous |
| The shop's mailbox | Until it is deleted | By hand, by the owner |
| Backblaze, in the European Union: the copies | Databases about 30 days, photos about 14 | Dokploy keeps a number, see "Copies". Old versions of a deleted file go only when the rule of the bucket says so: "keep only the last version", **to be set by the owner at Backblaze** |

Before the switch P30 compares this table with what each service shows. A period that changes is changed in `legal/services.ts` and the privacy text too.

## Part 13 of the final round

On the server, in the place `test`, with **invented data and the keys of test accounts only**. No copy of live data. It runs alone, after everything else. Write down what you saw and how long it took, then: `bun run final-round --done <step> "what you saw"`. The steps are `first-release` (rows 1 to 5), `worker-order` (6), `bad-version` (7 and 8), `restart-button` (9), `backup` (10 to 12), `staff-address` (13), `large-photo` (14) and `day-under-load` (15).

| # | Do | Good when |
| --- | --- | --- |
| 1 | Make the applications with `--place=test`. In the panel, compare order, failure action and restart of each with `applications.ts` | Equal, with "stop first" for `worker`, `postgres`, `redis` and `step` |
| 2 | Fill in keys of test accounts: Mollie's key that starts with `test_`, and `TEST_RECEIVERS` with addresses of the lead only | "Status" shows each as filled in |
| 3 | The first release in the mode `test`: from `shop/`, `release.ts --place=test --commit=<commit> --first` with the settings of the workflow | All programs answer with the commit and the mode `test`; pages say `noindex` |
| 4 | **From `test` to `live`.** Read once more that no key and no receiver is real. Set `SHOP_MODE` to `live`, and run the first release again | Every program says `live`, also the worker. Pages lose `noindex`. A new job runs at its first turn |
| 5 | Once more with `--first` | Refused, because the shop was live |
| 6 | A normal release. During it look at the programs that run | `worker` stops before the new one starts; the others start first. An open page keeps working, and a filled-in checkout stays |
| 7 | A commit that does not start, and one that fails the check | All four programs go back together, and orders made meanwhile are still there |
| 8 | `go-back` by hand | The version before runs |
| 9 | The restart button in the settings | `worker`, `web` and `medusa` come back one after the other, never two at once |
| 10 | Look at the copies that Dokploy made: both databases and the photos | A file of this hour, and one of tonight |
| 11 | Make three orders and pay two. Restore the copy from between them, with the tables above and a clock | Open within 2 hours; the lost payment is named once, and the next order number skips 100. The measured minutes go in the tables above |
| 12 | The photos: stop `web`, restore the disk, and start it | Every photo is there |
| 13 | At the staff address ask for `/static/x`, `/store/products`, `/internal/state`, `/hooks/x` and `/health` | 404 each, from the server in front. `/app` opens |
| 14 | A photo of 19 MB through the site | It is stored and shown |
| 15 | A day under load, within the memory limits | No restart that nobody asked for, and steady memory |
| 16 | Set `SHOP_MODE` to `test`, stop the programs, and remove the invented data | Nothing of it is left |
