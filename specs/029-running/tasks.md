# Tasks: P29 Running

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/` unless they start with `.github/`. Nobody runs a test, lint, format, type check or build; the search for secrets may run (C6). Nothing on a server happens without the owner's word. `[P]` means: can run side by side with the other `[P]` tasks whose waits are met. T001 to T004 and T021 wait for no other part. The exact waits are in [roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits).

**Changed on 27 December 2026 (C47)**: T005 to T007, T009 and T012 to T014 were built and taken out again, with what the other tasks held of them: no second server, no image for PostgreSQL, no check of the shop. Dokploy makes the copies. The texts below stay as they were built; what counts is [plan.md](plan.md).

## Keeping things private

- [x] **P29-T001** [P] Write the rules of the search for secrets.
  - Files: `infra/secrets/gitleaks.toml`, `infra/secrets/README.md`
  - Holds: gitleaks' own rules; private network names and internet addresses; SSH targets; Dutch phone numbers and email addresses outside a short list (`example.test`, the shop's public ones); export files (SQL, dumps, table files) and order lists; amounts next to words for turnover. The file never holds a real private value: those come from a list outside the repository, `SHOP_PRIVATE_WORDS`
  - Lines: FR-073
  - Waits for: nothing
  - Done when: each kind named in FR-073 has a rule with an invented example that it catches
- [x] **P29-T002** Stop a push that holds something private.
  - Files: `infra/secrets/pre-push`, `infra/secrets/install.ts`, `.github/workflows/secret-search.yml`
  - Holds: the hook searches only the commits that are being pushed, for the whole repository; install puts the hook and its rules in the shared git folder, because branches such as `release` have no `shop/`, so every branch and worktree is covered; the workflow also goes to `release` with an own pull request, which deploys nothing; the workflow does the same on every push, with values hidden, because Actions logs are public; actions pinned to their commit
  - Lines: FR-073
  - Waits for: P29-T001
  - Done when: from every branch, a push with an invented phone number is refused with file and line only, and no other check runs in the workflow
- [x] **P29-T003** Search the files that are in the repository now.
  - Files: `infra/secrets/gitleaks.toml` (exceptions, each with its reason in the pull request)
  - Holds: one run over all files, not over the history (C32); a list of findings for the lead outside git. A real secret is replaced at its service first. A change in a file of the current shop goes to the owner as an emergency change (C16)
  - Lines: FR-073
  - Waits for: P29-T002
  - Done when: a second run finds nothing that is not a named exception
- [x] **P29-T004** [P] Check that work on the new shop deploys nothing.
  - Files: `infra/running.md` (section "The current shop")
  - Holds: read `deploy-theme.yml`: it ignores `shop/**`, `specs/**`, `.github/**` and hides `/shop/` and `/specs/` from the server; the rule that no other new root file may be made; what a mixed merge does
  - Lines: FR-082
  - Waits for: nothing
  - Done when: every folder and root file that the new shop uses is named with the line that ignores it, or reported to the lead

## Saving and putting back

- [x] **P29-T005** [P] Write the image and settings of PostgreSQL.
  - Files: `infra/docker/postgres.Dockerfile`, `infra/postgres/{postgresql.conf,pgbackrest.conf,start.sh}`, `infra/postgres/first/{010-databases.sh,020-monitor.sql}`
  - Holds: `postgres:18.7-trixie` with pgBackRest, restic and an SSH client, which restic needs for SFTP; the two databases with own users; `monitor.pgbackrest_info()` in a third small database; memory for a limit of 2 GB; the restore at the start as the plan says; passphrases only from settings
  - Lines: FR-083
  - Waits for: P01-T009
  - Done when: a start without a restore wish never touches data, and the same `RESTORE_ID` twice does nothing the second time
- [x] **P29-T006** Write the copies.
  - Files: `infra/postgres/{backup.sh,photos.sh}`
  - Holds: whole on Sunday, changes every night, photos every hour from the photo disk, and putting the photos back; own removal after the period; a lock so two never run together; exit codes that Dokploy and the release can read
  - Lines: FR-083, FR-071
  - Waits for: P29-T005
  - Done when: no copy can be older than 35 days, and a failed copy never removes an older one
- [x] **P29-T007** [P] Write the restore test.
  - Files: `infra/postgres/restore-test.sh`, `infra/restore/compare.ts`, `infra/restore/compare.test.ts`
  - Holds: puts the newest copy in a scratch folder with `--archive-mode=off`, starts it on an inner port with little memory, compares tables, counts, newest order and sum of `amount_row` with the live database at that moment, writes the time it took, cleans up also after a stop; every first day of a quarter at 04:30
  - Lines: FR-083
  - Waits for: P29-T006
  - Done when: it can write neither in the live folder nor in the copies, and a difference or a missing turn gives an alert
- [x] **P29-T008** [P] Find the payments that a restore lost.
  - Files: `infra/restore/missing-payments.ts`, `infra/restore/missing-payments.test.ts`, `apps/medusa/src/workflows/running/after-restore.ts`, `apps/medusa/src/scripts/after-restore.ts`
  - Holds: the steps after a restore in the plan's "Putting back", as the workflow `after-restore` with the command that starts it; `running.jobsStopped` on at the start and off at the end; the list for staff through the alert `restore_check`; never makes an order or refund by itself
  - Lines: FR-083
  - Waits for: P29-T005, P02-T045, P04-T002
  - Done when: a payment with an order is left to `sync-payments`, one without is shown once with amount, time and description
- [x] **P29-T009** [P] Write the job that watches the copies.
  - Files: `apps/medusa/src/jobs/backup-check.ts`, `apps/medusa/src/workflows/running/read-backup-state.ts`, `apps/medusa/src/workflows/running/read-backup-state.test.ts`
  - Holds: every 5 minutes the last change sent; at 06:00 also the last copy, last photo copy and last restore test; writes the settings of the group `errors` in Redis again; the alert `backup_late` once per fault, with what to do
  - Lines: FR-083, FR-084
  - Waits for: P29-T005, P04-T002, P04-T007
  - Done when: a change that is not sent for 5 minutes and a copy older than 26 hours both count as "not good"

## Watching

- [x] **P29-T010** [P] Write the package that cleans error reports.
  - Files: `packages/observing/{package.json,tsconfig.json}`, `packages/observing/src/{clean,sentry,settings,index}.ts`, `packages/observing/src/clean.test.ts`
  - Holds: the list of what may leave; the search in texts; the settings of group `errors` with P28's field names, followed through Redis. The private example `staff-sign-in/shop/apps/medusa/instrument.ts` may be the start
  - Lines: FR-071, FR-084
  - Waits for: P01-T003, P03-T022
  - Done when: an invented name, phone number, email address, private link, cookie and internet address are each caught by a test
- [x] **P29-T011** [P] Send the errors of all programs.
  - Files: `apps/medusa/instrument.ts`, `apps/render/instrument.ts`, `apps/web/src/instrumentation.ts`, `apps/web/src/instrumentation-client.ts`, `apps/web/src/app/global-error.tsx`, `apps/medusa/src/subscribers/errors/settings-changed.ts`
  - Holds: the subscriber on `shop.settings.changed` that puts new values of the group `errors` in Redis; `--preload` for Medusa, worker and render; the site through Sentry's own Next.js package; replay with everything hidden and only after a yes; the general sentence for customers with the "try again" button
  - Lines: FR-084, FR-072
  - Waits for: P29-T010, P01-T005, P01-T006, P01-T007
  - Done when: without a key nothing is sent and nothing breaks, and in the modes `local` and `test` nothing leaves
- [x] **P29-T012** [P] Write the check of the shop.
  - Files: `apps/medusa/src/workflows/running/read-shop-state.ts`, `apps/medusa/src/workflows/running/read-shop-state.test.ts`, `apps/medusa/src/api/internal/check/route.ts`, `apps/medusa/src/api/rules/running.ts`, `apps/web/src/app/api/shop-check/route.ts`
  - Holds: every part of the plan's table; one time limit of 5 seconds per part, so one slow service does not hide the rest; failed jobs from `job_run`; the note of the job `worker-state` in Redis; a wrong key gives 404
  - Lines: FR-084, Measuring slow pages: waiting prints and failed jobs
  - Waits for: P29-T009
  - Done when: an order without a sent message to staff turns it "not good" after 2 minutes, and the answer holds no number, name or address. P28 can show the same state on its page through `read-shop-state`
- [x] **P29-T013** [P] Write the check in a browser.
  - Files: `infra/watch/check-shop.ts`, `infra/watch/cart.ts`
  - Holds: menu, a dish with a required choice, cart, checkout with form and times; when ordering is off or it is closed it looks for that text instead; one cart that is emptied again; no statistics; reports to Uptime Kuma; can also run once from GitHub for a release, at the shop's address or at a server's own address with the shop's host name
  - Lines: FR-084, FR-085
  - Waits for: P01-T007, P11-T031, P12-T023, P13-T020
  - Done when: it never presses the last button, and a second run finds the cart of the first
- [x] **P29-T014** [P] Write the watching server.
  - Files: `infra/watch/compose.yaml`, `infra/watch/monitors.md`
  - Holds: Uptime Kuma and the browser check; every monitor with address part, time, number of misses and text of the alert in Dutch, also the push monitor of each job; the own Telegram bot and mail; copy of its data folder; no real address
  - Lines: FR-084
  - Waits for: P29-T012, P29-T013
  - Done when: by the numbers in the list each fault of FR-084 gives an alert within 5 minutes

## Releasing

- [x] **P29-T015** [P] Describe the applications.
  - Files: `infra/release/{applications,dokploy,make-applications}.ts`, `infra/release/dokploy.test.ts`
  - Holds: `web`, `medusa`, `worker`, `render`, `postgres`, `redis` and `step`, for live and test; memory limits of the overall plan; process limit; health check; the disks: photos (site and PostgreSQL), database, room for changes that wait to be sent, Redis, files of measuring; the whole "Update config" for each, because Dokploy fills in nothing once a part of it is given: "start first" with rollback for `web`, `medusa` and `render`, "stop first" with rollback for `worker`, "stop first" for PostgreSQL and Redis; started again after every stop, also a normal one; the list of paths that the staff address lets through, and 404 for the rest; the redirect of the owner's second domain to the shop, temporary as now, by the server in front; time to stop of 2 minutes for Medusa, longer than a call to Mollie; schedules for the copies, the restore test and the steps of a release; names of settings without values; Dokploy's own alerts for memory and disk
  - Lines: FR-085, FR-086; The second domain of the owner that sends visitors to the shop, for now with a temporary redirect
  - Waits for: P01-T022
  - Done when: `dokploy.test.ts` compares the paths of the staff address with machine-addresses.md and finds `/static`, `/store`, `/internal`, `/hooks` and `/health` closed; `worker` is never started before the old one stopped; a new server gets all applications from this list, and a question to Dokploy is repeated while a start never is
- [x] **P29-T016** [P] Write the release and the way back.
  - Files: `infra/release/{release,step,go-back}.ts`, `infra/release/release.test.ts`
  - Holds: the seven steps of the plan; the form `first` of the plan's "The first release", with the check at the new server's address and stopping the programs as its way back; opening every category, dish and package once after the check; `check-shop.ts` of T013 called by its path, `infra/watch/check-shop.ts`, so this task does not wait for the pages; output without addresses or answers of Dokploy
  - Lines: FR-085
  - Waits for: P29-T006, P29-T015
  - Done when: with a pretend Dokploy each of the seven steps has a test for its failure, and none of them leaves two commits running; the form `first` is refused when a last good commit in the mode `live` exists and allowed after any number of runs in `test`, never opens the public address, stops when one program says another mode than the settings, and leaves no program running after a failure
- [x] **P29-T017** Start releases from GitHub.
  - Files: `.github/workflows/shop-release.yml`
  - Holds: a merge to `release` that touches `shop/**`, only when `SHOP_LIVE` is `true`; a tag `shop-release-*`; one at a time; Tailscale's action with a key that lives for that run only; GitHub's own machines; a button for the way back once the file is on the default branch
  - Lines: FR-085, FR-082
  - Waits for: P29-T016, P01-T023
  - Done when: before the switch no merge can start it, and the image of the final round is used as it is

## Old data and texts

- [x] **P29-T018** [P] Write the clean-up of orders and of what belongs to them.
  - Files: `apps/medusa/src/workflows/running/clean-up/{orders,periods}.ts`, `apps/medusa/src/workflows/running/clean-up/orders.test.ts`
  - Holds: 7 years after the end of the year in which the order was finished; what waits; `amount_row` goes only with its order; the points entries stay and lose the link to the order
  - Lines: FR-071
  - Waits for: P02-T008, P04-T007
  - Done when: the tests cover the last day of a year, an order finished in another year than it was made, an open refund, and an equal balance
- [x] **P29-T019** [P] Write the clean-up of everything else in Medusa's own tables.
  - Files: `apps/medusa/src/workflows/running/clean-up/{requests,technical,links,carts,people}.ts`, `apps/medusa/src/workflows/running/clean-up/kinds.test.ts`
  - Holds: the rows of the plan's table and of "How long data stays" that no other part removes; closing requests that nobody touched; the search log after 90 days; signups, stock alerts and privacy requests; `telegram_update`, links, confirmations and sessions after 7 days; carts by `ordering.cartDays` and `ordering.cartDaysAccount`; report files and order exports of P19 after 24 hours
  - Lines: FR-071, Clean-up of old measurements, and of the search log after 90 days
  - Waits for: P29-T018
  - Done when: each kind has a test for the day before and the day after its period
- [x] **P29-T020** [P] Join all kinds in the one job.
  - Files: `apps/medusa/src/jobs/clean-up.ts`, `apps/medusa/src/workflows/running/clean-up/{index,elsewhere}.ts`, `apps/medusa/src/workflows/running/clean-up/elsewhere.test.ts`
  - Holds: the order of the steps; the site's own clean-up through `POST /internal/clean-up`; `forgetReceiver`, `clearOldContent` and `forget-card`; a count per kind in `job_run`; one failed kind does not stop the others and gives the alert `job_failed`
  - Lines: FR-071, Clean-up of old measurements, and of the search log after 90 days
  - Waits for: P29-T018, P29-T019, P04-T010, P06-T022, P17-T015, P18-T006
  - Done when: every table with personal data in data-model.md is in one step, or is named with the reason why it stays
  - Joined: `forget-card` and `forget-messages` of P17, orders, carts, guests, loose addresses, `forgetReceiver`, `clearOldContent`, the site's `POST /internal/clean-up`, requests, signups, stock alerts, privacy requests, links, confirmations, Telegram's sessions and messages, measuring, Mollie's messages, errors of copies, search words, report files, turns of jobs and the action log
  - Stays, with the reason: `message_refusal` and `blocked_address` hold a keyed hash and must keep working; `review` until the customer asks; `points_entry`, `customer_profile` and `saved_dish` as long as the account; `coupon_rule` as long as the coupon; `staff_member` and `staff_account`, so the log keeps the name; `telegram_chat` as long as the chat is used
- [x] **P29-T021** [P] Write the list of services and the two legal texts.
  - Files: `infra/legal/{services.ts,privacybeleid.html,cookiebeleid.html}`
  - Holds: the privacy text and the cookie text, both in "je". The cookie notice and the cookie list are P26's. From the current texts in `deployment/legal`, brought to the new shop: Mollie, Lettermint, Brevo, Bird, Telegram, Google with each of its services, Microsoft, Algolia, Sentry, Postcode.eu, the hosting and the second server; for each the data, purpose, period, country and link; the periods of C20; right to see, change and erase; the saved allergens with their consent, also the ones that moved and are asked once; Dutch with "je". Services that stop are out: WPMU DEV and the hosting of the old shop
  - Lines: FR-072, FR-071
  - Waits for: nothing
  - Done when: every outside service in technical-direction.md stands in both list and text, and each fact has its source in the pull request. The owner reads it before the switch

## Slow pages

- [x] **P29-T022** [P] Write measuring on and off.
  - Files: `packages/observing/src/{measuring,profile}.ts`, `packages/observing/src/measuring.test.ts`
  - Holds: end time (15 minutes, at most a day), share of the visits (2%), kind (page, dashboard, address for machines, job), only requests slower than a chosen number of milliseconds, kept in Redis with an own end, so it stops by itself; the profiler of Bun in short pieces; at most 500 files or 50 MB, then it stops itself; no address with a name, number or key; `startMeasuring`, `stopMeasuring`, `readMeasurements`, `removeMeasurement` and `measurementFile`, which P28's block "Snelheidsmeting" and the commands of T023 both use; time between two samples (2 ms, at most 100) and clock (real time or processor time)
  - Lines: Measuring slow pages: start, Measuring slow pages: stop
  - Waits for: P29-T010
  - Done when: after the end time nothing is measured, also after a restart, and an error in measuring never reaches a visitor
- [x] **P29-T023** [P] Write the report and the commands.
  - Files: `apps/medusa/src/scripts/measure.ts`, `apps/medusa/src/workflows/running/read-speed.ts`, `apps/medusa/src/workflows/running/read-speed.test.ts`
  - Holds: start, stop, state, report, compare with an earlier time, export, remove; per address the number, middle value, slowest 5% and database time from Sentry; the slowest functions from the files; waiting prints and failed jobs; only addresses with a chosen part, number of rows (15), and removing one measurement or all
  - Lines: Measuring slow pages: report and export, Measuring slow pages: figures per address, Measuring slow pages: waiting prints and failed jobs
  - Waits for: P29-T012, P29-T022
  - Done when: everything that the current commands `wp mino profile` can do has a place here, and an exported file opens in Chrome

## Test systems and the guide

- [x] **P29-T024** [P] Prove that test systems reach nobody.
  - Files: `tests/integration/running/test-mode.test.ts`, `tests/e2e/running/test-mode.spec.ts`
  - Holds: one case for Mollie, Lettermint, Bird, Telegram, Brevo, Google, Merchant Center, Algolia, Tag Manager and robots, each with live keys in the settings and the mode `test`; also Postcode.eu, Sentry and Clarity, which get nothing in `test` except the question whether a key works
  - Lines: FR-086
  - Waits for: P01-T004, P01-T017, P01-T018, P02-T057, P04-T013, P15-T009, P17-T004, P22-T010, P26-T016, P27-T001
  - Done when: a new provider without a case makes this test red
- [x] **P29-T025** [P] Write the browser and module tests of this part.
  - Files: `tests/integration/running/{clean-up,shop-state,after-restore}.test.ts`, `tests/e2e/running/{shop-check,errors}.spec.ts`
  - Lines: FR-071, FR-083, FR-084
  - Waits for: P29-T008, P29-T011, P29-T012, P29-T013, P29-T019, P29-T020
  - Done when: scenarios 1, 5 to 8, 13 and 14 of the spec each have a test
  - Written: 1 in `after-restore.test.ts`, 6 in `shop-state.test.ts`, 8 in `errors.spec.ts`, 13 in `clean-up-orders.test.ts`, 14 in `clean-up.test.ts`; the day before and after each period in `clean-up-kinds.test.ts`
  - Still to write in `tests/e2e/running/shop-check.spec.ts`: 5 and 7, with `infra/watch/check-shop.ts` (P29-T013)
- [x] **P29-T026** Write the guide.
  - Files: `infra/running.md`
  - Holds: release, way back, restore on the same and on a new server with the time per step, each alarm with what to do, the quarterly test, changing a key, updating PostgreSQL, Redis, Medusa (hooks.md first) and Uptime Kuma; which periods are set at which service; the steps for part 13 of the final round, also: the change from `test` to `live` with the first release, invented data and the keys of test accounts, the order "stop first", the restart button, and the closed paths of the staff address. No real name or address
  - Lines: FR-083, FR-084, FR-085, FR-071
  - Waits for: P29-T004, P29-T007, P29-T014, P29-T017, P29-T019, P29-T021, P29-T023
  - Done when: someone who did not build it can restore from this text alone, and the steps add up to less than 2 hours
  - Written: everything except the watching server
  - Still to write, after P29-T014: updating Uptime Kuma, what to do with each of its monitors, and putting its data folder back. The minutes of the restore are estimates until part 13 measured them

## Order

| Together | Tasks |
| --- | --- |
| At once, before anything of the new shop is pushed | T001, T004, T021, then T002, then T003 |
| After P01-T009 and P01-T022 | T005, T015 |
| Then | T006 |
| When their waits in P02, P03 and P04 are merged | T008, T009, T010, T018 |
| Then | T007, T011, T012, T019, T022 |
| After P06-T022, P17-T015 and P18-T006 | T020; T023 waits for T012 and T022 only |
| After T006 and T015 | T016, then T017 |
| When their waits in the pages and the providers are merged | T013, T024 |
| Then | T014, T025 |
| Last | T026 |
