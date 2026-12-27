# The New Minomarkt Shop

The site for customers (Next.js, with Payload for the pages) and the shop system behind it (Medusa, with its dashboard for staff). Everything runs on Bun.

| Read                                                | For                                       |
| --------------------------------------------------- | ----------------------------------------- |
| [CLAUDE.md](CLAUDE.md)                              | The rules for code in this folder         |
| [building.md](../specs/001-nextjs-shop/building.md) | How an agent builds and reports           |
| [plan.md](../specs/001-nextjs-shop/plan.md)         | How it fits together, and the folder tree |
| [contracts/](../specs/001-nextjs-shop/contracts/)   | What the parts agree on                   |
| [roadmap.md](../specs/001-nextjs-shop/roadmap.md)   | Who builds what, and who owns which file  |

## Folders

| Folder                                                        | Holds                                                                                               |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `apps/web`                                                    | The site, with Payload inside it                                                                    |
| `apps/medusa`                                                 | The shop system: server, worker and dashboard from the same code                                    |
| `apps/render`                                                 | Makes PDF files and images                                                                          |
| `packages/`                                                   | What the apps share: types, money, theme, messages, printing                                        |
| `tests/`                                                      | Browser tests, example carts, load tests                                                            |
| `infra/`                                                      | Local start, invented data, images, the final round                                                 |
| `docker-compose.dokploy.yml`, `docker-compose.production.yml` | The shop on the server. Dokploy builds and starts it from these, see [running.md](infra/running.md) |

## Start

Needed: Bun 1.5.0 and Docker, which must be running. `mkcert` is optional: with it the browser trusts the local address at once.

Run from `shop/`:

| Command               | Does                                                                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun install`         | Installs all parts                                                                                                                                                               |
| `bun run local`       | Starts the databases, Medusa, the worker, the site and the render service, with invented data. The screen shows the addresses, and a staff member and a customer to sign in with |
| `bun run local:empty` | The same with tables and settings, but no dishes, customers or orders                                                                                                            |
| `bun run mails`       | Shows every mail, SMS and Telegram text, and the messages that the local shop kept                                                                                               |
| `bun run printer`     | A pretend printer for the print connector                                                                                                                                        |

An agent starts the shop only when its brief says so, because everyone on this computer shares it.

Locally nothing goes outside: messages are kept on the computer, and a pretend Mollie answers the payments. It proves nothing about money.

## Modes

`SHOP_MODE` is `local`, `test` or `live`. Without it the shop is `test`, and no message reaches a real customer. What may go outside in each mode is in the [plan of P01](../specs/002-base/plan.md#decisions).

## Settings

`.env.example` has the names of the settings, without values. `bun run local` writes `.env.local` with free ports and new random keys. Git ignores that file; never commit it or copy live keys into it.

## When a start fails

| What you see                                     | What to do                                                                                                              |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Docker is not running, or another version of Bun | Start Docker, or install Bun 1.5.0, and start again                                                                     |
| The start stopped halfway                        | Start again. It goes on where it was; nothing has to be cleaned by hand                                                 |
| A program names a setting and stops              | That setting is missing or wrong in `.env.local`. Compare the names with `.env.example`. The value is never shown       |
| The shop refuses the pretend Mollie              | It works only with `SHOP_MODE=local`                                                                                    |
| A port is taken by another program               | Ports are chosen once and kept in `.env.local`. Stop the other program, or remove the port's line there and start again |
| A loader of invented data is named as missing    | That part is not merged yet. The start goes on without it                                                               |
| One program stops, the others run                | Its last lines are on the screen with its name. Repair that and start again                                             |
| The browser warns about the certificate          | Without `mkcert` that happens once. Accept it for `localhost`                                                           |
| You cannot stay signed in                        | Open the `https://localhost` address from the screen, not the port of the program itself                                |
| A package is not found                           | Run `bun install` in `shop/`, not in a folder below it                                                                  |

Still stuck: report the program's name and its last lines, without keys or addresses. Do not remove databases, containers or volumes: others use them.

## Checks and the final round

Tests, lint, format, type check and builds are blocked until every line of the shop is written and merged. Then the lead opens the final round, `bun run final-round`, on the owner's word. What it checks is in [quickstart.md](../specs/001-nextjs-shop/quickstart.md#the-final-round).

| Command                                            | Does                                                                                                       |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `bun install --frozen-lockfile`                    | First of all, in a new folder: the round itself needs its packages. The round repeats it as its first step |
| `bun run final-round`                              | The whole round, from the beginning                                                                        |
| `bun run final-round --failed`                     | Only what is red or did not run yet                                                                        |
| `bun run final-round --done <step> "what you saw"` | Ticks a step that a person checks. The report names these steps                                            |

The report stands in `.local/final-round/report.md`, in Dutch. The round is green only when everything passed in one go on one version.

**Where it runs.** On the owner's Mac, and on the owner's PC when it takes part. Never on the server, and nothing is built at GitHub. Settings in `.env.local`, never in git:

| Setting                 | Means                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FINAL_ROUND_MACHINES`  | `mac` (without a setting), `pc,mac` or `pc`. With `mac` everything runs on the Mac alone. The example carts need the Mac                                      |
| `FINAL_ROUND_PC`        | `<user>@<address>` of the PC on the private network                                                                                                           |
| `FINAL_ROUND_PC_FOLDER` | The folder in the home of that user, `minomarkt-final-round` without a setting. The round empties it at every start, and refuses a folder that is not its own |

Before the round, on the Mac:

1. Commit everything in `shop/` and stop `bun run local`.
2. Install k6 (`brew install k6`), `wp`, and the browsers: `bunx --bun --no-install playwright install chromium webkit`.
3. Give Docker 8 GB of memory: Docker Desktop, Settings, Resources.
4. Put `CURRENT_SHOP_FOLDER` in `.env.local`, the folder of the current shop on this computer, and start that shop with its database.
5. Make `.env.release` with `MOLLIE_TEST_KEY`, for the money checks at Mollie itself. Today's shop keeps that key in the option `mollie-payments-for-woocommerce_test_api_key`: read only that name with `wp option get`, straight into the file, and never show it. Do not search on a part of the name, because that also finds the live key. These checks need internet, and refuse a key that does not start with `test_`. The round hands the key only to the step that needs it, also on the PC, and writes it nowhere.
6. Close what uses much memory, and start between 06:00 and 17:00.

Once on the PC, with Debian:

1. Docker with its compose and buildx plugins, k6, and the Bun of `package.json` in `~/.bun`. The user of the round has number 1000, may use Docker, and signs in with a key of the Mac.
2. Start the round once, which brings the code, and stop it with Ctrl+C after the first look. Then, in `~/minomarkt-final-round/shop`: `bunx --bun --no-install playwright install --with-deps chromium webkit`.
3. A firewall lets containers reach the computer itself, because the pretend Mollie and Telegram run beside them. The PC does not go to sleep by itself.

`bun infra/final-round/ready.ts` says what is still missing, in a few seconds. The round starts with the same look on each computer, and goes on with everything that is possible.

What the round does by itself:

- **The order.** Types, then lint, format, Stylelint and Knip, then the unit tests, then the images, then everything that needs a running shop. The next group starts when the one before is done, also when something in it is red.
- **A fault stops nothing.** Every step has a longest time and its own log, and the report names all faults at once. Only when the shop does not start, or runs another version, the steps in that shop wait for the next time.
- **A step in which no test ran is red**, and a file of which nothing ran in any step stands under "Zonder test".
- **Memory.** Every part in `infra/final-round/parts.ts` says how much it needs, at most 7 GB with its containers, and what goes over it is ended. The Mac does one part at a time. The PC does as many next to each other as fit, with one shop at a time. A part starts only when a quarter of the memory stays free. On the Mac the memory of the containers does not count for that, because Docker keeps it. A computer with less than a quarter free stops at once. The programs in the containers get the same settings, rights and health checks as on the server, and the shop counts as started when Docker calls all four healthy. Containers have limits in `infra/local/image.yaml` and `compose.yaml`, and the images are built by a builder with a limit.
- **Speed** is measured with nothing else on that computer, on the PC when it takes part. Today's shop is measured just before the new one: 50 visits, reading only. Nothing of that is committed.
- **After a repair:** commit, then `--failed`. When all is green: the whole round once more.

What only a run can prove stands in [lines.md](infra/final-round/lines.md), from the reports of the agents. Each numbered row is a step that a person ticks; below them stand the tests that prove the other lines, and what waits for the server.

For the other parts the round starts its own shop from the images it built, with `SHOP_MODE=local`, a new database and the invented data. Afterwards that shop is thrown away, with the kept messages and the payments of the pretend Mollie in `.local`. The same shop to look at, after the images are built: `bun infra/local/start.ts --image <commit>`.
