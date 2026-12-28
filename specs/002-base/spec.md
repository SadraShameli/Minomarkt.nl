# P01 Base

This part gives every other part a place to build in: the folders, one command that starts the whole shop on a computer, and images that run on Bun only. Customers see nothing of it. Staff see nothing of it.

## Who uses it

| Who        | For what                                                     |
| ---------- | ------------------------------------------------------------ |
| Who builds | Start the shop, see their page, write tests in a fixed place |
| Lead       | Run all checks, let Dokploy build the shop                   |
| Owner      | Look at finished pages on the local shop                     |

## Scenarios

1. **Given** a computer with Bun 1.5.0 and Docker, **When** someone follows [README.md](../../README.md), **Then** the site stands at http://localhost:3300 and the dashboard at http://localhost:9000/app, still empty. Until the data has moved there is no home page, so `/` shows the whole page "Deze pagina is op" with status 404.
2. **Given** a local shop with the data of the move ([030-data-move](../030-data-move/spec.md)), **When** the menu opens, **Then** it shows the real dishes and pages, and no message leaves the computer.
3. **Given** a local order that is paid online, **When** the customer is sent to pay, **Then** the pretend Mollie opens, and its page lets the visitor choose paid, failed, expired, cancelled, late, double or no answer.
4. **Given** a shop that does not run in local mode, **When** it is told to use the pretend Mollie, **Then** it refuses to start and says why.
5. **Given** the unchanged print connector, **When** a test sends a receipt, **Then** it arrives at the pretend printer once.
6. **Given** `bun run email:preview`, **When** the page opens, **Then** the mails show with invented content.
7. **Given** a commit, **When** Dokploy builds it, **Then** the build asks for no database and no secret, makes no page of the shop ahead ([why](../001-nextjs-shop/contracts/store-api.md#pages-kept-whole)), the image holds no Node.js, no secret and no address of a server.

## Edge cases

| Case                                         | What happens                                                         |
| -------------------------------------------- | -------------------------------------------------------------------- |
| A setting is missing or wrong                | The program does not start and names the setting, never its value    |
| A mode is not given                          | The shop runs as a test system: nothing reaches real people (FR-086) |
| A live key of Mollie stands in a test system | It is never used; the shop says that paying does not work here       |

## What may leave the shop

`SHOP_MODE` is `local`, `test` or `live`. Without it the shop is `test`; any other word stops the program. `packages/shared/src/mode.ts` is the only place that answers "may this leave the shop", with `mayLeave(service, receiver?)`, and every provider asks it before it calls outside (FR-086).

| Goes outside                                                                                        | `local`                                               | `test`                                                                    | `live`            |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------- | ----------------- |
| Mollie                                                                                              | Pretend Mollie                                        | Only a key that starts with `test_`                                       | Live key          |
| Mail                                                                                                | Kept on the computer, in `.local/messages`            | Only to addresses in `TEST_RECEIVERS`                                     | Everyone          |
| SMS                                                                                                 | Kept on the computer                                  | Only to numbers in `TEST_RECEIVERS`                                       | Everyone          |
| Telegram                                                                                            | Kept on the computer                                  | Only to chats in `TEST_RECEIVERS`                                         | Chats that are on |
| Google, Brevo, Merchant Center, statistics                                                          | Nothing                                               | Nothing                                                                   | On                |
| Algolia                                                                                             | Nothing                                               | Lists that start with `minomarkt_test_`                                   | Live index        |
| Search engines                                                                                      | Kept out                                              | Kept out, on every page                                                   | Allowed           |
| Asking a service only whether a key works (Telegram, Brevo, Algolia, Lettermint, Bird, Postcode.eu) | Nothing                                               | Allowed: it reads and changes nothing                                     | On                |
| Signing in at Google: connecting the shop's Google account, and customers' sign-in                  | Nothing                                               | Allowed: Google only gives a permission. No menu, dish or figure goes out | On                |
| Looking up an address at Postcode.eu                                                                | Nothing                                               | Allowed                                                                   | On                |
| Error reports to Sentry                                                                             | Only to a receiver on the own computer, for the tests | Nothing                                                                   | On                |

The two rows with keys and signing in are there because the owner and staff prepare the new shop before the switch, while it still runs in `test` ([switch-plan.md](../001-nextjs-shop/switch-plan.md#before-the-evening)). They have own names, `key-check` and `google-sign-in`, so no other call can use them. The addresses of staff stand in `TEST_RECEIVERS`, so invitations and password links reach them.

**A live key in the mode `test`** may be stored, but never used: `mayLeave("mollie")` looks at the key and refuses one that starts with `live_`. The move needs this, because the old shop's key moves before the mode changes.

## Programs

**The health check** of a container asks only whether the program runs: `/health` of Medusa and render, and `/robots.txt` of the site. It never asks the database or Redis: a short restart of the database would otherwise make every program unhealthy.

`/robots.txt` also starts Payload, and its answer does not wait for that (`startContent` in `apps/web/src/server/content/start.ts`). Whoever opens Payload first starts its timer of the jobs, and that timer keeps the visit it was started in for its error reports. Payload's own admin opens it inside the visit of a member of staff. Traefik sends nobody to a container before its health check is good, so the health check is always first, and it starts Payload for nobody.

**State of the worker.** Medusa loads no routes in the mode `worker` (read in `dist/loaders/index.js` of 2.25.5: `loadEntrypoints` stops there), so only `/health` answers. The job `worker-state` writes the worker's commit and mode in Redis every minute, with an end after 3 minutes. It is the only job without P04's `defineJob`, because it must also run while `running.jobsStopped` is on.

## Own code, and why

| Own code                                                                                                                            | Why nothing ready does it                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pretend Mollie                                                                                                                      | Mollie has a test mode, but it needs the internet and a key, cannot send a payment twice or late on demand                                                                                                                                                                                                         |
| Pretend printer                                                                                                                     | The connector must talk to a printer that can be slow or silent. `ippeveprinter` from CUPS answers IPP, but not ESC/POS, and cannot stop halfway on demand. The first version is in the private examples                                                                                                           |
| `packages/shared/src/mode.ts`                                                                                                       | A rule of this shop                                                                                                                                                                                                                                                                                                |
| `packages/observability/src/`: `scrub.ts`, `repeats.ts`, `browser-reports.ts`, `browser-sentry.ts`, `server-sentry.ts`, `tunnel.ts` | The Sentry setup of all five projects of the owner, letter for letter the same: never change it here alone. Only `choices.ts` is of this shop: that words leave cleaned, and which words of an address a report may show. Every other part becomes `*`. Medusa adds the words of its own rules in `instrument.mts` |
| `packages/observability/src/caller.ts`                                                                                              | Who asks Medusa: the shared file for that needs Next.js. `forNobody` in it does the same as the shared one and is the only one we use, also on the site: the counters of the limits run in both programs                                                                                                           |
| `start-recording.ts`                                                                                                                | Recordings are of this shop alone. The page hands it the recorder, and it knows a private page that opens meanwhile                                                                                                                                                                                                |
