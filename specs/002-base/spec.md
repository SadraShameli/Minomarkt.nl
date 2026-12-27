# Spec: P01 Base

**Part of**: [the overall spec](../001-nextjs-shop/spec.md) | **Roadmap**: [P01](../001-nextjs-shop/roadmap.md) | **Date**: 2026-12-26

This part gives every other part a place to build in: the folder `shop/`, one command that starts the whole shop on a computer, and images that run on Bun only. Customers see nothing of it. Staff see nothing of it.

## Lines of this part

| Line in [coverage.md](../001-nextjs-shop/coverage.md) | What this part does for it |
| --- | --- |
| FR-089 | Sets up Vitest, Playwright and k6, the one command for the final round, and the list that shows whether every part and every flow has its own new tests |

It also carries what the roadmap gives P01 without a line of its own: folder, Bun workspaces, rules, local start with invented data, images, and the base of `infra/`.

## Who uses it

| Who | For what |
| --- | --- |
| Agents of all other parts | Start the shop, see their page, write tests in a fixed place |
| Lead | Start and read the final round, let Dokploy build the shop |
| Owner | Look at finished pages on the local shop |

## Scenarios

1. **Given** a computer with Bun 1.5.0 and Docker, **When** someone runs `bun install` and `bun run local` in `shop/`, **Then** the database, Redis, Medusa, the worker, the site and the render service start, and the screen shows the address of the site and of the dashboard.
2. **Given** a running local shop, **When** the menu opens, **Then** it shows invented dishes, and nothing in it comes from a real customer or order.
3. **Given** `bun run local:empty`, **When** the shop opens, **Then** it has tables and settings, and no dishes, customers or orders.
4. **Given** a local order that is paid online, **When** the customer is sent to pay, **Then** the pretend Mollie opens, and its page lets the visitor choose paid, failed, expired, cancelled, late, double or no answer.
5. **Given** a shop that does not run in local mode, **When** it is told to use the pretend Mollie, **Then** it refuses to start and says why.
6. **Given** the unchanged print connector, **When** `bun run printer` runs, **Then** a receipt arrives at the pretend printer and can be opened as a file.
7. **Given** `bun run mails`, **When** the page opens, **Then** every mail, SMS and Telegram text in `packages/emails` is there, with invented content, in light and dark.
8. **Given** the building time, **When** someone runs `bun run final-round`, **Then** it refuses, because the lead has not opened the round.
9. **Given** the lead has opened the final round, **When** it runs, **Then** all its parts run side by side and one report names every finding, and which parts must run again.
10. **Given** a part without a test, or a flow of [quickstart.md](../001-nextjs-shop/quickstart.md) without a browser test, **When** the final round runs, **Then** the round is red and names it.
11. **Given** a commit, **When** Dokploy builds it, **Then** the build asks for no database and no secret, the image holds no Node.js, no secret and no address of a server, and the same image can run as a test shop and as the live shop.

## Edge cases

| Case | What happens |
| --- | --- |
| Docker is not running, or another Bun version is used | The start stops with one sentence that says what to do |
| A port is taken by another project | The start chooses free ports once, keeps them, and shows them |
| The start is stopped halfway | The next start goes on; nothing has to be cleaned by hand |
| The start data is loaded twice | The second time changes nothing |
| A part has not delivered its start data yet | The start names it and goes on, so other parts can work |
| A program crashes during `bun run local` | Its last lines are shown with its name; the others keep running |
| A setting is missing or wrong | The program does not start and names the setting, never its value |
| A mode is not given | The shop runs as a test system: nothing reaches real people (FR-086) |
| A live key of Mollie stands in a test system | It is never used; the shop says that paying does not work here |
| The owner restarts the programs | They stop one after the other, each only when the one before it is back |

## Not in this part

Tables and money, with the script that sets up every shop (P02), shadcn and the theme (P05), Payload's collections (P06), the database, copies, release and the search for secrets (P29), the code of the print connector (P18), the texts of messages (P20).
