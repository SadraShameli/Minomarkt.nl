# Plan: P01 Base

**Spec**: [spec.md](spec.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) (F1 and F11) | **Commands**: [quickstart.md](../001-nextjs-shop/quickstart.md)

## Files

```text
shop/
├── CLAUDE.md, README.md, package.json, bunfig.toml, bun.lock, turbo.json, tsconfig.json
├── .gitignore, .dockerignore, .env.example
├── vitest.config.ts, stylelint.config.ts, knip.config.ts, lint/ with our own rules for bun lint
├── apps/medusa/      package.json, tsconfig.json, medusa-config.ts, src/environment.ts,
│                     src/api/internal/state/route.ts, src/jobs/worker-state.ts
├── apps/web/         package.json, tsconfig.json, next.config.ts, src/environment.ts, src/proxy.ts,
│                     src/app/(site)/layout.tsx, src/app/(site)/page.tsx, src/app/internal/{alive,state}/route.ts
├── apps/render/      package.json, tsconfig.json, src/
├── packages/*/       package.json, tsconfig.json for shared, money, print, connector, emails, theme;
│                     src/index.ts in each, except shared: it opens each file by its own path
├── packages/shared/src/mode.ts
├── tests/            e2e/ (config, fixtures, pages), load/, flows.ts
└── infra/            local/, start-data/, final-round/, docker/, redis/
.github/workflows/shop-images.yml
```

The first version of `medusa-config.ts`, `proxy.ts`, `turbo.json` and the packages is made here. After that they belong to the owners in the roadmap. The first `package.json` of a package and the first layout of the site go over to the part that fills them: P02, P04, P05 and P18.

## What is used

| Need | Used | Source and evidence |
| --- | --- | --- |
| Folder layout | Medusa's starter layout with Turborepo, on Bun workspaces | research.md, section 4 |
| Installing | Bun 1.5.0 with `linker = "isolated"` and `publicHoistPattern = ["@medusajs/*"]` | research.md, "Trial: Medusa with Bun" |
| Versions | Pinned exactly, from research.md, section 5; no `^` | research.md, section 5 |
| Medusa's modules for events, workflows, locks and cache | Medusa's own Redis modules | Medusa's deployment guide |
| Server and worker | One image, `WORKER_MODE` is `server` or `worker`; the dashboard is off in the worker | [Worker mode](https://docs.medusajs.com/learn/production/worker-mode) |
| Checking settings at the start | `@t3-oss/env-nextjs` in the site, zod in Medusa and render | technical-direction.md |
| Databases while building | Official images `postgres:18.7-trixie` and `redis:8.12.2-trixie`, both seen on Docker Hub on 26 December 2026 | Docker Hub |
| Pretend Mollie | The option `apiEndpoint` of `@mollie/api-client` 4.7.0, read in `dist/types/Options.d.ts` | The package itself |
| PDF and image | `puppeteer-core` 26.3.0 with Chromium from Debian | research.md, section 2 |
| Images | `oven/bun:1.5.0-slim`, built by GitHub Actions, kept in GitHub's registry | research.md, section 4 |
| Tests | Vitest, Playwright, k6 | research.md, section 4 |

No shadcn and no Payload screen is in this part.

## Contracts it follows

[shared-types.md](../001-nextjs-shop/contracts/shared-types.md) for the rules of `packages/shared`, [between-parts.md](../001-nextjs-shop/contracts/between-parts.md#internal-addresses) for the internal addresses and the render service, [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md#jobs) for the job `worker-state`, [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md) for what is closed, "Folder" and "How it fits together" in the overall plan.

## Decisions

**Settings to start.** `medusa-config.ts` uses `require` and `module.exports`. Payload's commands run with `--disable-transpile`. `baseUrl` is in no `tsconfig.json`. All three come from the trial in research.md.

**Three modes.** `SHOP_MODE` is `local`, `test` or `live`. Without it the shop is `test`. `packages/shared/src/mode.ts` is the only place that answers "may this leave the shop", with `mayLeave(service, receiver?)`, and every provider asks it before it calls outside. P29 checks that they do (FR-086).

| Goes outside | `local` | `test` | `live` |
| --- | --- | --- | --- |
| Mollie | Pretend Mollie | Only a key that starts with `test_` | Live key |
| Mail | Kept on the computer, shown by `bun run mails` | Only to addresses in `TEST_RECEIVERS` | Everyone |
| SMS | Kept on the computer | Only to numbers in `TEST_RECEIVERS` | Everyone |
| Telegram | Kept on the computer | Only to chats in `TEST_RECEIVERS` | Chats that are on |
| Google, Brevo, Merchant Center, statistics | Nothing | Nothing | On |
| Algolia | Nothing | Index names with a test prefix | Live index |
| Search engines | Kept out | Kept out, on every page | Allowed |
| Asking a service only whether a key works (Telegram, Brevo, Algolia, Lettermint, Bird, Postcode.eu) | Nothing | Allowed: it reads and changes nothing | On |
| Signing in at Google: connecting the shop's Google account, and customers' sign-in | Nothing | Allowed: Google only gives a permission. No menu, dish or figure goes out | On |

| Looking up an address at Postcode.eu | Nothing | Allowed | On |
| Error reports to Sentry, and the good turns of jobs to Uptime Kuma | Nothing | Nothing | On |

The two rows with keys and signing in are there because the owner and staff prepare the new shop before the switch, while it still runs in `test` ([switch-plan.md](../001-nextjs-shop/switch-plan.md#before-the-evening)). They have own names, `key-check` and `google-sign-in`, so no other call can use them. The addresses of staff stand in `TEST_RECEIVERS`, so invitations and password links reach them.

**A live key in the mode `test`** may be stored, but never used: `mayLeave("mollie")` looks at the key and refuses one that starts with `live_`. The move needs this, because the old shop's key moves before the mode changes.

**From `test` to `live`.** The mode is a setting of each program and is read at its start. Changing it on the evening of the switch is the first release (P29) with `SHOP_MODE=live`, not a restart by hand. What was made in `test` must not stay: the cache of pages, because those pages said `noindex`, and the search list, because it has a test name. The steps are in [switch-plan.md](../001-nextjs-shop/switch-plan.md).

**One shop image.** `web`, `medusa` and `worker` run from one image with another start command. They share one lockfile and most packages, so the server keeps one set of layers, and the three can never be of different versions. `render` has its own image because of Chromium. The image with PostgreSQL and pgBackRest is P29's.

**Nothing about a place in the image.** Keys, addresses and the mode are read when a container starts. No `NEXT_PUBLIC_` value depends on a place: the site's server gives the browser what it needs. No page asks Medusa or Payload for data while the image is built, because GitHub Actions has neither. Pages are made at every visit, from data that the running site keeps for at most 60 seconds (plan of P06, "When a page is made"). So the image that passed the final round is the one that goes live.

**No Next.js "standalone" output.** The image keeps the installed packages, because the commands that change tables need them, and because the trial ran this way.

**Tables are never changed at a start.** Locally `bun run local` does it before the programs start. On the server it is a step of the release (P29). An old image that starts after a way back must not touch the tables: Medusa's `db:migrate` also compares the links between modules and can offer to remove them.

**Alive and state are two questions.** The health check of a container asks only whether the program runs: Medusa's own `/health`, and `GET /internal/alive` on the site and the render service. It never asks the database or Redis. Otherwise a short restart of the database would make every program unhealthy, and the hosting would replace them all. `GET /internal/state` gives the commit of the image, the mode (`local`, `test` or `live`) and whether the database and Redis answer. It is for the release and the watching (P29). Both `/internal` addresses need the header `x-site-key`, as every internal address (P03), and are not reachable from the internet.

**State of the worker.** Medusa loads no routes in the mode `worker` (read in `dist/loaders/index.js` of 2.25.5: `loadEntrypoints` stops there), so only `/health` answers. The job `worker-state` writes the worker's commit and mode in Redis every minute, with an end after 3 minutes. That also shows that the worker really runs jobs. It is the only job without P04's `defineJob`, because it must also run while `running.jobsStopped` is on.

**Restarting.** The owner's button (P28) writes a mark in Redis. `infra/docker/restart-watch.ts` is loaded first by the start command of `web`, `medusa` and `worker` (Bun's `--preload`), and never by a command such as `medusa exec`. It looks every 10 seconds with Bun's own Redis client, waits for its turn and then sends its own program the normal signal to stop (`SIGTERM`), so running work is finished first. The server in front starts it again ([between-parts.md](../001-nextjs-shop/contracts/between-parts.md#internal-addresses)). That a program stops cleanly and comes back is checked in the final round.

**Local addresses.** A small gateway gives the site and the dashboard each an own port on `https://localhost`. HTTPS is needed because the cookies are `__Host-` cookies, which a browser refuses without `Secure`. Outside production Medusa sets its session cookie without it (read in `express-loader.js`), so the configuration sets it always (L009) and the gateway passes on `x-forwarded-proto: https`. Without that header Medusa sends no secure cookie, and nobody can sign in on the local shop. It uses `mkcert`, as the current shop does, when that is installed. Without it, it makes its own certificate and the browser shows a warning once.

**Start data.** `infra/start-data/data/` holds invented dishes, choices, packages, customers, orders and pages as plain typed lists. A runner loads files called `start-data/<number>-<name>.ts` that stand with the module or collection they fill. P01 writes the lists, the runner and the loaders for Medusa's own records. The numbers divide the work: 010 to 099 are P01's, 110 to 149, the catalogue with choices, packages and coupons, P10's, and 150 to 159, the orders, P02's. In the site 010 to 099 come before the packages, and 160 and on, the pages and menus of P06, after them. Region, tax region, pickup way, stock location, sales channel and the hidden products are no start data: `migration-scripts/shop-base.ts` of P02 makes them once in every shop. P01 waits for nobody.

**Files that are made.** Some files are made from others and are not in git: the lists of P06 and the receipt stylesheets of P18. One turbo step, `make-files`, makes them all. A package or app joins by having a script `make-files` in its own `package.json`. The step runs before every local start, in the image build before the programs are built, and before the type check of the final round. So nobody changes `start.ts` or a Dockerfile to add one.

**The final round.** `bun run final-round` starts only when the file `.claude/final-round` exists, which only the lead makes. It is the same lock the hook uses. It runs the parts of quickstart.md, keeps the result per part, and can run only the failed parts again.

## Own code, and why

| Own code | Why nothing ready does it |
| --- | --- |
| `infra/local/start.ts` | Turborepo starts programs, but does not choose ports, make tables, load data or start the databases. It starts Turborepo for the rest |
| Pretend Mollie | Mollie has a test mode, but it needs the internet and a key, cannot send a payment twice or late on demand, and is kept for the final round (C29) |
| Pretend printer | The connector must talk to a printer that can be slow or silent. `ippeveprinter` from CUPS answers IPP, but not ESC/POS, and cannot stop halfway on demand. The first version is in the private examples |
| `packages/shared/src/mode.ts` | A rule of this shop |
| `infra/final-round/run.ts` | Turborepo runs the parts; the lock, the list of flows and the single report are ours |
| Page for mails | The preview of `react-email` shows mails only, not SMS and Telegram texts |

## Limits and faults

| Fault | Handling |
| --- | --- |
| Port taken | Free ports are chosen once and kept in `.env.local`, which git ignores |
| Render gets a very large page, or one that never finishes | 20 seconds, at most 10 MB of HTML and an answer of at most 40 MB, 2 at a time, others wait; then a clear error. Chromium starts again after 100 files or a crash |
| Render is asked to open another address | Refused: it takes HTML or a path of the shop's own site, and opens nothing else |
| Memory of Bun on Linux | Bun ignores its own memory limit there (technical-direction.md), so the container limit counts, with an automatic restart |
| A page of the site is not ready to be drawn | Render waits for `data-ready`, and gives the text of `data-failed` as the error, as P24 needs |
| An image is built twice for one commit | The second build stops: the first one is used |
| Actions logs are public | No step prints a setting, an address or data |

## Constraints that this part must show

| Constraint | Where |
| --- | --- |
| C2 to C4 | "What is used" and "Own code" |
| C6, C37 | No task runs a check. The lock on the final round. Images are built by Actions only |
| C7 | Setup of the tests and the list of flows |
| C15 | All in `shop/`, on branch `nextjs-shop`; only the workflow file stands in `.github/` |
| C26 | Bun images; `node` in that image is a link to Bun; no `npm`, `npx`, `pnpm` or `yarn` in any script |
| C27 | `shop/CLAUDE.md`; invented data only |
