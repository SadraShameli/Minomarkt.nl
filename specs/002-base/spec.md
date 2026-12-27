# P01 Base

This part gives every other part a place to build in: the folders, one command that starts the whole shop on a computer, and images that run on Bun only. Customers see nothing of it. Staff see nothing of it.

## Who uses it

| Who | For what |
| --- | --- |
| Who builds | Start the shop, see their page, write tests in a fixed place |
| Lead | Run all checks, let Dokploy build the shop |
| Owner | Look at finished pages on the local shop |

## Scenarios

1. **Given** a computer with Bun 1.5.0 and Docker, **When** someone runs `bun install` and `bun run local`, **Then** the database, Redis, Medusa, the worker, the site and the render service start, and the screen shows the address of the site and of the dashboard.
2. **Given** a running local shop, **When** the menu opens, **Then** it shows invented dishes, and nothing in it comes from a real customer or order.
3. **Given** `bun run local:empty`, **When** the shop opens, **Then** it has tables and settings, and no dishes, customers or orders.
4. **Given** a local order that is paid online, **When** the customer is sent to pay, **Then** the pretend Mollie opens, and its page lets the visitor choose paid, failed, expired, cancelled, late, double or no answer.
5. **Given** a shop that does not run in local mode, **When** it is told to use the pretend Mollie, **Then** it refuses to start and says why.
6. **Given** the unchanged print connector, **When** `bun run printer` runs, **Then** a receipt arrives at the pretend printer and can be opened as a file.
7. **Given** `bun run mails`, **When** the page opens, **Then** every mail, SMS and Telegram text in `packages/emails` is there, with invented content, in light and dark.
8. **Given** a commit, **When** Dokploy builds it, **Then** the build asks for no database and no secret, the image holds no Node.js, no secret and no address of a server, and the same image can run as a test shop and as the live shop.

## Edge cases

| Case | What happens |
| --- | --- |
| Docker is not running, or another Bun version is used | The start stops with one sentence that says what to do |
| A port is taken by another project | The start chooses free ports once, keeps them, and shows them |
| The start is stopped halfway | The next start goes on; nothing has to be cleaned by hand |
| The start data is loaded twice | The second time changes nothing |
| A program crashes during `bun run local` | Its last lines are shown with its name; the others keep running |
| A setting is missing or wrong | The program does not start and names the setting, never its value |
| A mode is not given | The shop runs as a test system: nothing reaches real people (FR-086) |
| A live key of Mollie stands in a test system | It is never used; the shop says that paying does not work here |

## What may leave the shop

`SHOP_MODE` is `local`, `test` or `live`. Without it the shop is `test`. `packages/shared/src/mode.ts` is the only place that answers "may this leave the shop", with `mayLeave(service, receiver?)`, and every provider asks it before it calls outside (FR-086).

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
| Error reports to Sentry | Nothing | Nothing | On |

The two rows with keys and signing in are there because the owner and staff prepare the new shop before the switch, while it still runs in `test` ([switch-plan.md](../001-nextjs-shop/switch-plan.md#before-the-evening)). They have own names, `key-check` and `google-sign-in`, so no other call can use them. The addresses of staff stand in `TEST_RECEIVERS`, so invitations and password links reach them.

**A live key in the mode `test`** may be stored, but never used: `mayLeave("mollie")` looks at the key and refuses one that starts with `live_`. The move needs this, because the old shop's key moves before the mode changes.

## Programs

**Alive and state are two questions.** The health check of a container asks only whether the program runs: Medusa's own `/health`, and `GET /internal/alive` on the site and the render service. It never asks the database or Redis. Otherwise a short restart of the database would make every program unhealthy, and the hosting would replace them all. `GET /internal/state` gives the commit of the image, the mode (`local`, `test` or `live`) and whether the database and Redis answer. It is for a release. Both `/internal` addresses need the header `x-site-key`, as every internal address (P03), and are not reachable from the internet.

**State of the worker.** Medusa loads no routes in the mode `worker` (read in `dist/loaders/index.js` of 2.25.5: `loadEntrypoints` stops there), so only `/health` answers. The job `worker-state` writes the worker's commit and mode in Redis every minute, with an end after 3 minutes. That also shows that the worker really runs jobs. It is the only job without P04's `defineJob`, because it must also run while `running.jobsStopped` is on.

## Own code, and why

| Own code | Why nothing ready does it |
| --- | --- |
| Pretend Mollie | Mollie has a test mode, but it needs the internet and a key, cannot send a payment twice or late on demand |
| Pretend printer | The connector must talk to a printer that can be slow or silent. `ippeveprinter` from CUPS answers IPP, but not ESC/POS, and cannot stop halfway on demand. The first version is in the private examples |
| `packages/shared/src/mode.ts` | A rule of this shop |
