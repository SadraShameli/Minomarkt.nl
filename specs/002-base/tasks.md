# Tasks: P01 Base

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/` unless they start with `.github/`. Nobody runs a test, lint, format, type check or build. `[P]` means: can run side by side with the other `[P]` tasks whose waits are met. Every task falls under FR-089 or carries the foundation that the roadmap gives P01. This part waits for no other part.

## Ground

- [x] **P01-T001** [P] Make the workspace.
  - Files: `package.json`, `bunfig.toml`, `bun.lock`, `turbo.json`, `tsconfig.json`, `.gitignore`, `.dockerignore`, `.env.example`
  - Holds: workspaces `apps/*` and `packages/*`; `packageManager` Bun 1.5.0; the two lines for `bunfig.toml` from research.md; trusted packages by name; exact versions from research.md, section 5; the scripts `local`, `local:empty`, `mails`, `printer`, `final-round` of quickstart.md; the turbo step `make-files`, which runs the script of that name in every app and package that has one; `.env.example` with names and no values
  - Waits for: nothing
  - Done when: `bun install` finishes without a missing package, and no script names another tool than Bun
- [x] **P01-T002** [P] Write the rules of the folder.
  - Files: `CLAUDE.md`, `README.md`
  - Holds: the owner's hard rules; Tailwind and shadcn, no SCSS; no comments; types; colours from the theme only; never red; Dutch with "je"; no real data; who owns which shared file; the commands and what to do when a start fails
  - Waits for: nothing
  - Done when: every rule of the root `CLAUDE.md` that counts for the new shop is in it, and nothing about WordPress
- [x] **P01-T003** [P] Make the empty packages.
  - Files: `packages/{shared,money,print,connector,emails,theme}/package.json`, `tsconfig.json` in each, `packages/{money,print,connector,emails,theme}/src/index.ts`
  - Holds: `packages/shared` has no `src/index.ts`: its `package.json` opens each file by its own path, so two parts never change one list
  - Waits for: P01-T001
  - Done when: each package can be imported by its name from an app, and a file of `packages/shared` by its path
- [x] **P01-T004** [P] Write the three modes, with their unit tests.
  - Files: `packages/shared/src/mode.ts`, `packages/shared/src/mode.test.ts`
  - Holds: the table "Three modes" of the plan as one typed map; `ShopMode` with `local`, `test` and `live`; `mayLeave(service, receiver?)`; the two services `key-check` and `google-sign-in` that `test` allows; a live key of Mollie that is never used in `test`; without a mode the answer is that of `test`
  - Waits for: P01-T003
  - Done when: every cell of the table has a test

## Programs

- [x] **P01-T005** [P] Make the Medusa app start as server and as worker.
  - Files: `apps/medusa/package.json`, `apps/medusa/tsconfig.json`, `apps/medusa/medusa-config.ts`, `apps/medusa/src/environment.ts`, `apps/medusa/src/environment.test.ts`
  - Holds: Redis modules for events, workflows, locks and cache; two-step sign-in; the dashboard on `/app`, off in the worker; Medusa's paid cloud plugin off; settings checked by zod; the pretend Mollie refused outside `local`
  - Waits for: P01-T004
  - Done when: server and worker start from the same code with another `WORKER_MODE`, and a missing setting stops the start with its name
- [x] **P01-T006** [P] Make the site start.
  - Files: `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/next.config.ts`, `apps/web/src/environment.ts`, `apps/web/src/environment.test.ts`, `apps/web/src/proxy.ts`, `apps/web/src/proxy.test.ts`, `apps/web/src/app/(site)/layout.tsx`, `apps/web/src/app/(site)/page.tsx`
  - Holds: `skipTrailingSlashRedirect` on; `proxy.ts` that puts the slash at the end of pages only and refuses `/internal` for anyone without the key; `noindex` in the modes `local` and `test`; the security headers of today; no value of a place in the browser code
  - Waits for: P01-T004
  - Done when: an empty page opens, an address without a slash goes to the one with it, and `/internal` gives 404 from outside
- [x] **P01-T007** [P] Make the render service, with its unit tests.
  - Files: `apps/render/package.json`, `apps/render/tsconfig.json`, `apps/render/src/{server,browser,queue,schemas}.ts`, `apps/render/src/{queue,schemas}.test.ts`
  - Holds: `POST /pdf` and `POST /image` with HTML or a path of the site itself, paper size or pixels, scale, waiting for `data-ready`, the text of `data-failed` as error, and the `x-site-key`; at most 10 MB of HTML, an answer of at most 40 MB, 20 seconds; `GET /internal/alive` and `/internal/state`; the limits of the plan
  - Waits for: P01-T004
  - Done when: both addresses give a file for a small page, and an address outside the shop is refused
- [x] **P01-T008** [P] Make the addresses for alive and state.
  - Files: `apps/medusa/src/api/internal/state/route.ts`, `apps/medusa/src/jobs/worker-state.ts`, `apps/web/src/app/internal/{alive,state}/route.ts`, `infra/docker/health.sh`
  - Holds: alive says only that the program runs; state gives commit, mode, database and Redis; the job `worker-state` with the worker's commit and mode in Redis every minute, with an end after 3 minutes, without `defineJob` so that it also runs while jobs are stopped; the health script asks alive, never state, and uses Bash only, as sadra.nl does, because the Bun image has no `curl`
  - Waits for: P01-T005, P01-T006, P01-T007
  - Done when: a stopped database changes the state and never the health of a program, the worker's commit and mode are known without a route, and without the key nobody learns anything

## Local start

- [x] **P01-T009** [P] Start the databases.
  - Files: `infra/local/compose.yaml`, `infra/local/databases.sql`, `infra/redis/redis.conf`
  - Holds: the two official images; databases `medusa` and `payload`, each with its own user that cannot read the other; Redis with saving to disk and `noeviction`; ports only on this computer
  - Waits for: P01-T001
  - Done when: both start healthy and keep their data after a stop
- [x] **P01-T010** [P] Write the local gateway.
  - Files: `infra/local/gateway.ts`, `infra/local/certificate.ts`
  - Holds: `x-forwarded-proto: https` on every request to Medusa and the site, because Medusa sends its secure session cookie only then
  - Waits for: P01-T001
  - Done when: site and dashboard open on `https://localhost`, someone can sign in at the dashboard and stays signed in, and live connections and the reload of Next.js pass through
- [x] **P01-T011** [P] Write the invented data.
  - Files: `infra/start-data/data/{dishes,choices,packages,terms,customers,orders,settings,pages,requests}.ts`, `infra/start-data/data/photos/`
  - Holds: enough of every kind to see every state: all choice kinds with a condition, both VAT rates, deposit, preorder, offer, stock, switched off, the four package rules, every order state, guest and customer, all three forms; addresses that end in `example.test`, numbers from a range that nobody has; photos that are drawn or free to use
  - Waits for: P01-T003
  - Done when: no name, number, address, price list or order is copied from the live shop, and every order state of money-rules.md occurs
- [x] **P01-T012** [P] Write the runner for start data, and the loaders for Medusa's own records.
  - Files: `infra/start-data/run.ts`, `infra/start-data/run.test.ts`, `apps/medusa/src/start-data/{020-catalogue,030-customers,040-staff}.ts`
  - Holds: files in order of their number, from both apps; a loader that finds its data does nothing; region, tax, pickup way and hidden products are there already, because `shop-base.ts` of P02 runs with the tables; 110 to 149 are P10's loaders and 150 and on P02's; refuses in the mode `live`; a staff member and a customer with passwords that the start shows on the screen
  - Waits for: P01-T005, P01-T011
  - Done when: loading twice gives the same shop, and a loader that is not there yet is named and skipped
- [x] **P01-T013** [P] Write the pretend Mollie, with its unit tests.
  - Files: `infra/local/mollie/{server,store,page}.ts`, `infra/local/mollie/server.test.ts`
  - Holds: making, reading, closing and listing payments; refunds; chargebacks; the list of payment methods; the key against repeating; a page with the choices paid, failed, expired, cancelled, late, double, no answer, refund refused, refund queued; the message to the shop's own address
  - Waits for: P01-T001
  - Done when: `@mollie/api-client` with `apiEndpoint` can use every one of these, and the page says in large letters that it is not real
- [x] **P01-T014** [P] Write the pretend printer.
  - Files: `infra/local/printer/{server,page}.ts`
  - Holds: IPP and ESC/POS; the answers printed, slow, silent and stopped halfway; a list of receipts that can be opened. The private example `test-tools/harness` may be the start
  - Waits for: P01-T001
  - Done when: `bun run printer` shows its two addresses and keeps every receipt it gets, with the number of the job
- [x] **P01-T015** [P] Write the page with all messages.
  - Files: `infra/local/mails/{server,page}.ts`
  - Holds: a list of every template file in `packages/emails`, shown wide, on a phone, dark and as plain text; SMS with its length; Telegram texts; next to it the messages that the local shop kept instead of sending
  - Waits for: P01-T003
  - Done when: a new template appears without a change here, an empty folder gives an empty list and no error, and a kept message can be opened with its links
- [x] **P01-T016** [P] Write the one command.
  - Files: `infra/local/start.ts`, `infra/local/ports.ts`, `infra/local/ports.test.ts`
  - Holds: checks of Bun and Docker; ports; settings with new random keys in `.env.local`; databases; the step `make-files`; tables of both apps; start data; all programs with `bun --bun`; the addresses on the screen; a clean stop; `local:empty`
  - Waits for: P01-T007, P01-T008, P01-T009, P01-T010, P01-T012, P01-T013
  - Done when: scenarios 1, 2, 3 and 5 of the spec work on a computer that never had the shop

## Tests and the final round

- [x] **P01-T017** [P] Set up the unit and module tests.
  - Files: `vitest.config.ts`, `tests/integration/start.ts`
  - Holds: unit tests in `tests/` of each app and package (shop/CLAUDE.md, "Tests"); tests of modules and workflows against a started Medusa with an own empty database, as research.md chose; `happy-dom` and `@testing-library/react` for the `.test.tsx` files, whose lines in `package.json` the lead adds (L008)
  - Lines: FR-089
  - Waits for: P01-T003
  - Done when: a part can add a `.test.ts` file without touching this setup
- [x] **P01-T018** [P] Set up the browser tests.
  - Files: `tests/e2e/playwright.config.ts`, `tests/e2e/fixtures/{shop,staff,mollie,messages}.ts`, `tests/e2e/pages/README.md`, `tests/flows.ts`
  - Holds: phone and computer, Chromium and WebKit; the 14 flows of quickstart.md as a typed list, each with the part that writes it; nothing outside this computer is called except Mollie in test mode
  - Lines: FR-089
  - Waits for: P01-T003
  - Done when: each part has its own folder in `tests/e2e/`, and shared steps stand in `pages/` and `fixtures/`
- [x] **P01-T019** [P] Set up the load test.
  - Files: `tests/load/shop.js`, `tests/load/README.md`
  - Holds: the shared base for k6: the address and the site key of the local shop, 50 people who start at the same moment, how a run ends red, and where each part puts its script. The script that orders, with the counts of SC-006, is P02-T060
  - Lines: FR-089
  - Waits for: P01-T001
  - Done when: a part adds a load script with only its own steps, and one red count makes the whole result red
- [x] **P01-T020** [P] Set up the code checks.
  - Files: `bunfig.toml` (the parts `[lint]` and `[fmt]`), `lint/`, `stylelint.config.ts`, `knip.config.ts`
  - Holds: no comments, no `any`, no red, no colour outside the theme, no import across a border of "Who may use whom", no call to an outside service without `mayLeave`
  - Waits for: P01-T001
  - Done when: each rule of `shop/CLAUDE.md` that a program can check is in one of these files
- [x] **P01-T021** [P] Write the final round.
  - Files: `infra/final-round/{run,parts,report,missing}.ts`, `infra/final-round/{report,missing}.test.ts`
  - Holds: `make-files` before the first check; the 14 parts of quickstart.md, side by side where they can; the lock; only the failed parts again; one report that the owner can read; the list of parts and flows without a test
  - Lines: FR-089
  - Waits for: P01-T016, P01-T017, P01-T018, P01-T019, P01-T020
  - Done when: without the lead's file it refuses, and a flow without a test makes it red

- [x] **P01-T024** [P] Write the watcher for a restart.
  - Files: `infra/docker/restart-watch.ts`, `infra/docker/restart-watch.test.ts`
  - Holds: the plan's "Restarting": writes `restart:started:<program>` at the start with the id it found; looks every 10 seconds at `restart:wanted`; stops with `SIGTERM` when the mark is new and the program before it has started with that id; does nothing without Redis, and tries again
  - Waits for: P01-T001
  - Done when: the tests cover the first, second and last program, a mark that is older than the start, a program that does not come back, and a second press during a restart

## Images

- [x] **P01-T022** [P] Write the images.
  - Files: `infra/docker/shop.Dockerfile`, `infra/docker/render.Dockerfile`
  - Holds: `oven/bun:1.5.0-slim` in every stage; packages first and code after, so layers are kept; the step `make-files` before the programs are built, with its results in the image; own user without rights; the health script; start commands of `web`, `medusa` and `worker` that load `restart-watch.ts` first; the version (the commit when it is given, otherwise the moment of the build) in the file `version`, as a setting and as Next.js' `deploymentId`; the heavy steps with low priority on at most four processors; Chromium and the fonts only in `render`
  - Waits for: P01-T008, P01-T024
  - Done when: no stage starts from a Node.js image, no build argument holds a secret or address, and one image starts as `web`, `medusa` and `worker`
- [x] **P01-T023** [P] Let Dokploy build them.
  - Files: `docker-compose.dokploy.yml`, `docker-compose.production.yml`
  - Holds: `build:` with both Dockerfiles, names as `localhost/minomarkt/<image>:current`, no image from a registry of ours. This replaces the images that GitHub built (C51)
  - Waits for: P01-T022
  - Done when: the build asks for no database and no secret, and a missing setting stops the deploy by its name

## Order

| Together | Tasks |
| --- | --- |
| First | T001, T002 |
| Then | T003, T009, T010, T013, T014, T019, T020 |
| Then | T004, T011, T015, T017, T018 |
| Then | T005, T006, T007 |
| Then | T008, T012, T024 |
| Then | T016, T022 |
| Last | T021, T023 |

Other parts start as soon as the exact task they wait for is merged ([roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits)). T001 and T003 to T006 are merged first.
