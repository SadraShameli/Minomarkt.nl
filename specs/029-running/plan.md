# Plan: P29 Running

**Spec**: [spec.md](spec.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Data**: ["How long data stays"](../001-nextjs-shop/data-model.md)

## Files

```text
.github/workflows/       secret-search.yml, shop-release.yml
shop/packages/observing/ cleaning of error reports, Sentry's settings, measuring
shop/apps/medusa/        instrument.ts, src/workflows/running/, src/jobs/clean-up.ts,
                         src/subscribers/errors/settings-changed.ts,
                         src/scripts/measure.ts, src/scripts/after-restore.ts
shop/apps/web/           src/instrumentation.ts, src/instrumentation-client.ts, src/app/global-error.tsx
shop/infra/
├── secrets/             gitleaks.toml, pre-push, install.ts
├── release/             dokploy.ts, applications.ts, make-applications.ts, release.ts, step.ts, go-back.ts
├── legal/               services.ts, privacybeleid.html, cookiebeleid.html
└── running.md           the guide for release, way back, restore and alarms
```

## What is used

| Need | Used | Checked and refused |
| --- | --- | --- |
| Database and its copies | Dokploy's own PostgreSQL service with the official image, and Dokploy's own backup to the place that the owner's other projects use (C47) | pgBackRest to a second server: written first, and taken out again on 27 December 2026. It loses less than a minute instead of an hour, but asks for a server, an image, two passphrases and a restore of our own |
| Copy of the photos | Dokploy's own volume backup, to the same place | restic, for the same reason |
| Hosting | Dokploy applications, one per program, with "Failure action: Rollback". "Start first" for `web`, `medusa` and `render`, "stop first" for `worker`, `postgres` and `redis`. Both orders are fields of Dokploy's "Update config" (read in its documentation and in `docker/utils.ts` of 0.32.0) | Dokploy Compose: no automatic way back (research.md) |
| Running a command on the server | Dokploy's schedule on an application, started through its API with `schedule.runManually`. Read in the source of 0.32.0: it runs the command in the container and returns the result | An SSH key for GitHub: more rights than needed |
| Reaching Dokploy from GitHub | Tailscale's official action (4.4.0), because the panel is not on the internet | Opening the panel |
| Watching | Health checks of the programs, the alerts of the shop itself, and Dokploy's notifications to Telegram | Uptime Kuma on a second server: the owner wants none (C47) |
| Errors and speed | `@sentry/bun` in Medusa, worker and render, `@sentry/nextjs` in the site, 11.29.0 | Pyroscope: needs its own server (research.md) |
| Slow functions | Bun's own `node:inspector` profiler, which can start and stop while the program runs and gives a `.cpuprofile` for Chrome or speedscope | Excimer, SPX: PHP only |
| Figures per address | Sentry's official address "Query Explore Events in Table Format" | Prometheus and Grafana as now: two more programs to host for the same figures |
| Secrets | gitleaks 8.30.1 and GitHub's push protection | TruffleHog (research.md) |

Patterns taken from the owner's projects: asking Dokploy again but never starting twice, checking that the commit is still the newest (ShiftPilot, `release-deploy.sh`, `release-head.sh`); the copies through Dokploy and one user for the database (sadra.nl); the health check in Bash (sadra.nl, `Dockerfile`). Not taken: own machines as GitHub runners, because this repository is public, and dumps on the same disk.

## Saving

| | Databases | Photos |
| --- | --- | --- |
| How | Dokploy's backup: `pg_dump` of each database, sent on at once | Dokploy's volume backup: the whole disk as one file |
| When | Every hour with 48 kept, every night with 30 kept, and once before each release | Every night, 14 kept |
| Where | The one place for copies in Dokploy, in the European Union | The same |

- One PostgreSQL service holds `medusa` and `payload`. Dokploy's backup takes one database at a time, so each has its own two entries. Both belong to one user, because Dokploy puts a copy back without owners and rights.
- `make-applications.ts` makes the service, the entries and the photo copy through Dokploy's API. It takes the only place for copies that Dokploy knows, and stops when there is none or more than one. So no name of it stands in this repository.
- Dokploy keeps a number, not an age. When copies fail, the old ones stay. The rule of the bucket decides how long a deleted file still exists.
- A copy that is asked for by a release goes through `backup.manualBackupPostgres`. The answer can take longer than the request, so the release looks at the run itself until it is done (read in the source of 0.32.0).
- **What this costs, and the owner knows it** (C47): at most one hour of orders is lost when the disk breaks, and nobody outside sees that the whole server is away. That is less than FR-083 and FR-084 asked.
- PostgreSQL and Redis have the order **"stop first"**. Dokploy's normal order starts the new one first, and then two programs would open the same files.
- `worker` has **"stop first"** too. When an old and a new worker run side by side, the old one gets a job that only the new version has, does not know it, and takes its schedule away for good (read in `executeScheduledJob` of `workflow-orchestrator-storage.js`). The new job would then never run until the next restart. Without a worker for a minute nothing is lost: messages and events wait in PostgreSQL and Redis, and a missed turn is caught up.
- Dokploy fills in its own order and failure action **only when an application has no "Update config" at all** (read in `docker/utils.ts`). So `applications.ts` always writes the whole block for each one: order, failure action, waiting and watching time. It also writes that a program is started again after every stop, also a normal one, because the restart button counts on that. What Dokploy really does with these fields is checked in part 13 of the final round.
- Redis writes only its log of changes (`appendonly`). A snapshot next to it (`save`) is never read when that log is there, and each one needs room in memory for a second process. Its data may take 512 MB of the 768 MB of the container; the rest is for rewriting the log.
- Redis is not copied. After its loss people sign in again and limits start at zero. Orders, messages and jobs stand in PostgreSQL, and the jobs `repair-orders` and `messages` go on from there.

## Connections to PostgreSQL

Medusa 2.25.5 has one pool per process, shared by all modules (`pg-connection-loader.js`). Of `databaseDriverOptions.pool` it passes on `min`, `max` and three times for opening and closing; not the time a question waits, which stays 60 seconds. Without `max` it is 10. Payload has its own pool. The numbers are in `apps/medusa/src/database-pool.ts` and `apps/web/src/database-pool.ts`; `tests/infra/release/connections.test.ts` compares the sum with `max_connections`.

What is asked, measured on 27 December 2026 in a started shop with invented data:

| Work | Questions | Wanted at once |
| --- | --- | --- |
| One order (`readOrder`) | 29 | 14 |
| The board | 12 | 8 |
| The menu | 33 | 11 |
| 8 orders at once | 232 | 112, done in 0.12 seconds with 20 connections |
| 50 people ordering | | 43 in use at the peak, 15 in 95% of the time |
| All 29 jobs together | 42,347 | 55, all done with 20 connections |

More is asked than there are connections, and that is fine: a question takes a few milliseconds and the rest waits in line. 25 people ordering took as long with 20 connections as with 45 (12.7 to 18.4 against 11.8 to 15.5 seconds, development mode on a busy computer), and 12 people were also served with 5, so nothing blocks itself. With 45 per server, 96 of the 100 connections were open.

| At the busiest moment of a release | Connections |
| --- | --- |
| `medusa`, 20 for the old and 20 for the new copy ("start first") | 40 |
| `worker` ("stop first", so one copy) | 10 |
| `web`, Payload. Its second copy starts after the one of `medusa` is ready, and counts less | 10 |
| One command, or the step that changes the tables | 20 |
| Short ones: health and state of the programs 5, settings read at a start 3, Dokploy's copy 1, the publishable key 1 | 10 |
| **Together** | **90** |
| Allowed: `max_connections` 100, less 3 that PostgreSQL keeps for its administrator | **97** |

`max_connections` stays 100. Memory: 512 MB is shared, and `work_mem` is 8 MB for each sort. `random_page_cost` is 1.1, because nearly all data stays in memory and the usual 4 is for turning disks, and `jit` is off, because compiling a question takes longer than the short questions of a shop. In part 13 of the final round the use of the container is looked at under load, within its limit of 2 GB.

**Settings use the pool of Medusa.** They had a pool of their own: 2 connections, and an error after 5 seconds. When the server stood still for longer, as in development mode while it builds a page, that pool failed although PostgreSQL had nothing to do. The own pool is now only used before Medusa has started.

## Putting back

Dokploy's own restore, by hand in its panel, in the steps of `running.md`. It leaves tables that the copy does not know, so the databases are emptied first.

After a restore the lead starts one command, `scripts/after-restore.ts`, which runs the workflow `after-restore`, in this order: Redis is emptied; jobs stay off with `running.jobsStopped`, the setting that the switch also uses; the counter of order numbers goes up by 100, so a lost number is never given twice, and receipts, refund receipts and invoices also skip 100 numbers; `missing-payments.ts` lists every payment at Mollie from 10 minutes before the restored moment that the shop does not know; the payments that do have an order are booked by `sync-payments`; the others are printed with amount, time and description; then jobs go on. At the end the programs restart one after the other (`restart` of P28), because the times of the jobs stand in Redis too. The list is made in `workflows/running/missing-payments.ts`: Medusa's build cannot use a file from `infra/`.

A new server: `make-applications.ts` makes every Dokploy application from one typed list, the settings come from the owner's own store, databases and photos come back with Dokploy's restore, the address records are changed by the owner's word.

## Releasing

A merge to `release` that touches `shop/` starts a release, as the owner is used to. Until the switch this is off with the repository variable `SHOP_LIVE`. A tag `shop-release-*` on a commit starts one by hand; that is how the image of the final round goes live unchanged. A tag `shop-release-first-*` starts the form `first` below. A tag never builds an image: without one, step 1 stops. Merging and tagging are the owner's word (C27).

| Step | What | When it fails |
| --- | --- | --- |
| 1 | No release runs, and the image exists. After a merge also: the commit is still the newest, and the image is built by P01's workflow. A tag names its own commit, so documents that were added after the final round do not matter | Stop, nothing changed |
| 2 | Save: Dokploy makes a copy of both databases now. The first release has nothing to save | Stop, nothing changed |
| 3 | Start the application `step` with the new image. It serves nobody and exists only during a release. It makes the database `payload` when it is not there, and runs `medusa db:migrate --execute-safe-links` and `content:upgrade` (Payload's `migrate`, which fails when a migration did not run). Between the two it reads Medusa's publishable key from the database, and the release writes that key in the environment of Dokploy when another one, or none, stands there. So an empty server and a new database go right by themselves. It runs with a lock wait of 5 seconds | Stop; the old version runs on, because changes only add |
| 4 | Deploy `render`, `worker`, `medusa`, `web`. Each waits until it is healthy | Go back |
| 5 | `step` asks every program inside the network which commit and which mode it runs (`GET /internal/state`, and the note that P01's job `worker-state` writes in Redis). Dokploy's "done" is not enough: it can go back by itself afterwards | Go back |
| 6 | `step` asks home page, menu, cart and checkout inside the network. Then every page of a category, dish and package is opened once, so the first visitor does not wait | Go back for the first part. A page that only fails in the second part is named and stops nothing |
| 7 | Stop `step`, write the commit and the mode down as the last good one | |

**The first release** (step 13 of [switch-plan.md](../001-nextjs-shop/switch-plan.md)). Before it, no version was live, and the address of the shop still points to the old server. There is no copy to make and nothing to go back to. So `release.ts` has a form `first`, which it takes only when the lead asks for it and no last good commit was written down **in the mode `live`**. The note of step 7 holds the commit and the mode, so the final round and both rehearsals, which run in `test` on the same applications, never close the way for the evening:

| | Normal | First |
| --- | --- | --- |
| Step 2 | Makes a copy | Nothing to save |
| When a step fails | All four programs get the previous commit | All four programs stop. No visitor has seen them, and the old shop is still there |

**After a way back of the evening.** When the first release was good and the owner still chooses way back 1 or 2 of [switch-plan.md](../001-nextjs-shop/switch-plan.md#way-back), the lead takes `live` out of the note, which is the description of the application `step` in Dokploy. Otherwise the form `first` is refused on the next evening. The guide `running.md` (T026) and `evening.md` of P30 have this as a step.

**Open pages during a release.** A page that somebody opened before a release asks for files of that version. Each image has the commit as Next.js' `deploymentId`: when a page notices another version, it loads itself again at the next step instead of breaking (Next.js' own [setting](https://nextjs.org/docs/app/api-reference/config/next-config-js/deploymentId)). What is typed in the checkout stays, because it is kept in the tab. When a file still cannot be loaded, `showMissingPart` of P05 says so. Today the old files stay for 30 days; that is not needed any more.

Going back means: all four programs get the previous commit, also those that were fine, because they belong together. Tables stay as they are and nothing is migrated, so orders stay. A change that removes a table or field may only be in a release after the one that stopped using it; the list of changes shows that to the lead.

## What the staff address lets through

`applications.ts` holds the list of paths for the staff address, and `make-applications.ts` gives it to Dokploy's own proxy: `/app`, `/admin`, `/auth/user`, `/auth/session`, `/auth/token/refresh`, `/auth/mfa` and `/auth/verification`, each with what is below it. Everything else gets 404 there, before Medusa sees it. The list is the one of [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md); a test compares the two. Our own middleware stays behind it, but cannot stop `/static`, which Medusa serves earlier.

**Headers that are only for inside.** When the site passes a machine address on to Medusa, Next.js puts Medusa's inside address in the answer, in `x-middleware-rewrite`. `make-applications.ts` writes a rule in a Traefik file of its own (`dynamic/shop-<place>-headers.yml`, through Dokploy's `settings.updateTraefikFile`) and names it at both domains of the site, so the server in front removes that header. The key of Dokploy needs the permission for Traefik files.

**Networks and passwords.** The owner's server also runs other projects in Dokploy, and all of those share `dokploy-network`. So each place has an overlay network of its own, made with Dokploy's own `network.create` and closed for containers that want to join by hand. Only `web` and `medusa` also stand in `dokploy-network`, for the proxy. Redis asks for `REDIS_PASSWORD`, and PostgreSQL for `DATABASE_PASSWORD`. The network is not `internal`, because `worker` calls Mollie.

## Watching

Nothing looks from outside (C47). What there is:

| Who | Sees | Tells |
| --- | --- | --- |
| Docker, by the health check of each program | A program that does not answer | Starts it again |
| The shop itself | The alerts of [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md), such as an order that waits, a job that failed or a key that is refused | Staff, by Telegram, mail and dashboard |
| Dokploy | A deploy or copy that failed, its own restart, processor and memory above a limit | The owner, by Telegram, when that is switched on. `running.md` says how |

Dokploy 0.32.0 has no message for a full disk, and tells every good copy as well as a failed one.

## Error reports

`packages/observing` holds one list of what may leave: kind of error, place in the code, commit, program, address without its search part and with names and numbers replaced. Everything else goes, also cookies, bodies, headers, internet addresses and parts of database questions. Texts are searched for email addresses, phone numbers and private links. The settings are group `errors`, with the fields of [P28](../028-settings/plan.md). This part's subscriber on `shop.settings.changed` puts new values in Redis, where every program reads them, so they count at once; a new address of Sentry counts after a restart. When that event got lost, or Redis was emptied, the job `worker-state` writes the group again within a minute. When the owner switches `sendPersonalData` on, only the account number and email address are added. **Log lines.** `startReports` also cleans what every program writes to its own log: of each address the part after `?` or `#` and a name with password go, the rest stays readable. That counts for the lines of Next.js and Medusa themselves too, such as the one of Next.js with the whole address when Medusa is away. Session replay stays possible as today, hides all text and input, and runs only after a yes to statistics.

## Clean-up

One job at 04:00, one step per kind, at most 500 records at a time. Each step uses the owning module's own functions. Payload's kinds are removed by the site itself (P06), asked through `POST /internal/clean-up`. Receivers of messages go through `forgetReceiver` (P04), prints through `clearOldContent` (P18), and Telegram cards through `forget-card` (P17), so each rule stays with its owner. A part that failed gives the alert `job_failed`.

| Kind | Period | How |
| --- | --- | --- |
| The rows of "How long data stays" in data-model.md | As there | As there |
| `message` and Medusa's notifications | 90 days | Receiver and content go; the key stays, so nothing is sent twice |
| `job_run`, also the rows `mail-events` with the numbers of Lettermint's reports | 90 days | Deleted |
| Used or expired links, confirmations, sessions of Telegram, `telegram_update` | 7 days | Deleted, except `newsletter` links, which stay as long as their signup |
| Carts | `ordering.cartDays`, with an account `ordering.cartDaysAccount` | Deleted, unless it became an order |
| Newsletter signups that were never confirmed | 30 days | Deleted |
| Stock alerts | 30 days after sending; 1 year when never sent | Deleted |
| Privacy requests | 1 year after the answer; the file with data 7 days | Contact and file go, the fact stays |
| `message_refusal`, `blocked_address` | Stay | They hold a keyed hash only, and must keep working |
| Reviews | Stay until the customer asks | The name is the one the customer chose to show |
| Files of measuring | 14 days | Deleted, as now |
| Report files and order exports made in the background (P19) | 24 hours | Row and file go together: the file is stored encrypted in the database, so no disk holds names |

The periods stand in "How long data stays" of data-model.md; this table adds how each goes. Only the files of measuring are this part's own.

An order that goes after 7 years takes along its payments, refunds, chargebacks, amounts, document, prints, notes, booking and coupon use. Its points entries stay without the link to the order as long as the account exists, so the balance stays right.

**Outside the shop:** `services.ts` names per service what it gets, why, how long, in which country, and how old data goes there. Where a service has a setting for the period, the guide names it, and P30 checks it before the switch.

## Slow pages

Whether measuring is on stands in Redis under a key that ends by itself at the chosen time. So it always stops, also after a restart or a crash, and needs no setting. The figures per address come from Sentry, the slow functions from Bun's profiler, the waiting prints and failed jobs from the shop itself. A measurement can also be kept only for requests slower than a chosen number of milliseconds. The commands do what `wp mino profile` does today, and the block "Snelheidsmeting" on the page "Status" (P28) does what the page of that name does today. Both use the same functions of `packages/observing`.

## Test systems

The mode of P01 decides what may leave. This part checks that every outgoing call asks it, with one test per provider, and gives test systems an own set of applications, databases and keys. A copy of live data on a test system keeps its mode `test`, whatever settings came along.

## Contracts it follows

[events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) (the job `clean-up`, the alert `job_failed`, `raiseAlert` and `defineJob` of [P04](../005-messages-base/plan.md)), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#internal-addresses) (internal addresses), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md) ("Rules for every workflow", `clean-up`, `after-restore`), [data-model.md](../001-nextjs-shop/data-model.md).

## Own code, and why

| Own code | Why nothing ready does it |
| --- | --- |
| The first release as its own form | A normal one saves first and goes back to the version before; the first has neither |
| Release script | Dokploy deploys one application at a time and cannot save, change tables, check and take four programs back together |
| Missing payments | Only this shop knows which payments have an order |
| Clean-up | Neither Medusa nor Payload has periods |
| Cleaning error reports | Sentry's own settings leave out fields, not a phone number inside a text |
| Rules for gitleaks | Its own rules know keys, not phone numbers, server names or exports |

## Constraints that this part must show

| Constraint | Where |
| --- | --- |
| C6, C37 | Nothing is run while building except the search for secrets. A bad version, putting a copy back and a day under load are part 13 of the final round |
| C16, FR-082 | No file of the current shop changes. Everything stands in `shop/` and `.github/`, which its deploy ignores |
| C20 | "Clean-up" |
| C26 | Own programs and scripts on Bun or Bash |
| C40, C47 | Copies as the owner's other projects make them, by Dokploy; no second server |
| C27, C32 | gitleaks before the push; history stays |
| C27, decision on "je" | The privacy and cookie texts of T021 say "je". The cookie notice and the cookie list are P26's, also in "je" |
| C31 | The checks send no statistics |
