# The New Minomarkt Shop

The site for customers (Next.js, with Payload for the pages) and the shop system behind it (Medusa, with its dashboard for staff). Everything runs on Bun.

| Read | For |
| --- | --- |
| [CLAUDE.md](CLAUDE.md) | The rules for code in this folder |
| [building.md](../specs/001-nextjs-shop/building.md) | How an agent builds and reports |
| [plan.md](../specs/001-nextjs-shop/plan.md) | How it fits together, and the folder tree |
| [contracts/](../specs/001-nextjs-shop/contracts/) | What the parts agree on |
| [roadmap.md](../specs/001-nextjs-shop/roadmap.md) | Who builds what, and who owns which file |

## Folders

| Folder | Holds |
| --- | --- |
| `apps/web` | The site, with Payload inside it |
| `apps/medusa` | The shop system: server, worker and dashboard from the same code |
| `apps/render` | Makes PDF files and images |
| `packages/` | What the apps share: types, money, theme, messages, printing |
| `tests/` | Browser tests, example carts, load tests |
| `infra/` | Local start, invented data, images, the final round |
| `docker-compose.dokploy.yml`, `docker-compose.production.yml` | The shop on the server. Dokploy builds and starts it from these, see [running.md](infra/running.md) |

## Start

Needed: Bun 1.5.0 and Docker, which must be running. `mkcert` is optional: with it the browser trusts the local address at once.

Run from `shop/`:

| Command | Does |
| --- | --- |
| `bun install` | Installs all parts |
| `bun run local` | Starts the databases, Medusa, the worker, the site and the render service, with invented data. The screen shows the addresses, and a staff member and a customer to sign in with |
| `bun run local:empty` | The same with tables and settings, but no dishes, customers or orders |
| `bun run mails` | Shows every mail, SMS and Telegram text, and the messages that the local shop kept |
| `bun run printer` | A pretend printer for the print connector |

An agent starts the shop only when its brief says so, because everyone on this computer shares it.

Locally nothing goes outside: messages are kept on the computer, and a pretend Mollie answers the payments. It proves nothing about money.

## Modes

`SHOP_MODE` is `local`, `test` or `live`. Without it the shop is `test`, and no message reaches a real customer. What may go outside in each mode is in the [plan of P01](../specs/002-base/plan.md#decisions).

## Settings

`.env.example` has the names of the settings, without values. `bun run local` writes `.env.local` with free ports and new random keys. Git ignores that file; never commit it or copy live keys into it.

## When a start fails

| What you see | What to do |
| --- | --- |
| Docker is not running, or another version of Bun | Start Docker, or install Bun 1.5.0, and start again |
| The start stopped halfway | Start again. It goes on where it was; nothing has to be cleaned by hand |
| A program names a setting and stops | That setting is missing or wrong in `.env.local`. Compare the names with `.env.example`. The value is never shown |
| The shop refuses the pretend Mollie | It works only with `SHOP_MODE=local` |
| A port is taken by another program | Ports are chosen once and kept in `.env.local`. Stop the other program, or remove the port's line there and start again |
| A loader of invented data is named as missing | That part is not merged yet. The start goes on without it |
| One program stops, the others run | Its last lines are on the screen with its name. Repair that and start again |
| The browser warns about the certificate | Without `mkcert` that happens once. Accept it for `localhost` |
| You cannot stay signed in | Open the `https://localhost` address from the screen, not the port of the program itself |
| A package is not found | Run `bun install` in `shop/`, not in a folder below it |

Still stuck: report the program's name and its last lines, without keys or addresses. Do not remove databases, containers or volumes: others use them.

## Checks and the final round

Tests, lint, format, type check and builds are blocked until every line of the shop is written and merged. Then the lead opens the final round, `bun run final-round`, on the owner's word. What it checks is in [quickstart.md](../specs/001-nextjs-shop/quickstart.md#the-final-round).

| Command | Does |
| --- | --- |
| `bun run final-round` | The whole round, from the beginning |
| `bun run final-round --failed` | Only what is red or did not run yet |
| `bun run final-round --done <step> "what you saw"` | Ticks a step that a person checks. The report names these steps |

The report stands in `.local/final-round/report.md`, in Dutch. The round is green only when everything passed in one go on one version.

Before the round:

1. Commit everything in `shop/`, stop `bun run local`, and let GitHub build the images of this commit with a tag `shop-image-*`. When they are private, sign in with `docker login ghcr.io`.
2. Install k6 (`brew install k6`), `wp`, and the browsers: `bunx --bun --no-install playwright install chromium webkit`.
3. Give Docker 8 GB of memory: Docker Desktop, Settings, Resources. The four programs run from images for the server's processor, so on a Mac they are emulated.
4. Put `CURRENT_SHOP_FOLDER` in `.env.local`, the folder of the current shop on this computer, and start that shop with its database.
5. Make `.env.release`. For the money checks at Mollie itself: `MOLLIE_TEST_KEY`. Today's shop keeps that key in the option `mollie-payments-for-woocommerce_test_api_key`: read only that name with `wp option get`, straight into the file, and never show it. Do not search on a part of the name, because that also finds the live key. These checks need internet, and refuse a key that does not start with `test_`. For the 50 people at once, the shop in the mode `test` on the server, filled with the invented data: `SHOP_MODE=test`, `MEDUSA_URL`, `MEDUSA_DATABASE_URL`, `REDIS_URL`, `RENDER_URL`, `SITE_URL`, `SITE_KEY` and `MEDUSA_PUBLISHABLE_KEY`. A name that is missing makes its step red; it never falls back to the local shop.
6. Close what uses much memory, and start between 06:00 and 17:00.

`bun infra/final-round/ready.ts` says what is still missing, in a few seconds. The round starts with the same look, and goes on with everything that is possible.

What the round does by itself:

- **A fault stops nothing.** Every step has a longest time and its own log, and the report names all faults at once. Only when the shop does not start, or runs another version, the steps in that shop wait for the next time.
- **A step in which no test ran is red**, and a file of which nothing ran in any step stands under "Zonder test".
- **Memory.** The checks of the code go one after the other, next to the tests against Medusa. After that they are done, and only then the shop and the browsers start.
- **Speed.** Today's shop is measured in the same round, just before the new one: 50 visits, reading only. Nothing of that is committed. On a computer with another processor than the server a time that is too high proves nothing; the report then asks for a measurement on the server.
- **After a repair:** commit, a new tag `shop-image-*`, then `--failed`. When all is green: the whole round once more.

For the other parts the round starts its own shop from those images, with `SHOP_MODE=local`, a new database and the invented data. Afterwards that shop is thrown away, with the kept messages and the payments of the pretend Mollie in `.local`. The same shop to look at: `bun infra/local/start.ts --image <commit>`.
