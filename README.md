# Mino Grill & Toast

The web shop of a restaurant in Alkmaar: the site for customers (Next.js, with Payload for the pages) and the shop system behind it (Medusa, with its dashboard for staff). Everything runs on Bun.

## Start

Needed: Bun 1.5.0, Make, Docker and Google Chrome, which draws receipts, reports and menu files. Another Chromium goes in `CHROMIUM_PATH` of `.env`.

```sh
make install
bun run fakes
bun run dev
```

`make install` makes `.env` with keys of its own, installs the packages, starts PostgreSQL and Redis and makes the tables. `bun run fakes` (a pretend Mollie, Telegram, Google and Brevo) and `bun run dev` each keep a window of their own. The shop starts empty. Its data comes from the move and nothing else: [030-data-move](specs/030-data-move/spec.md). `make pgadmin` shows the databases at http://localhost:5051, with `admin@example.com` and `admin_password`; the server in it is `postgres`, with `minomarkt` as name and password. Use `make down` to stop the containers. The [Makefile](Makefile) has the other local targets.

| Address                   | Is                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| http://localhost:3300     | The site                                                                                                         |
| http://cms.localhost:3300 | Payload, the page editor                                                                                         |
| http://localhost:9000/app | The dashboard. The first owner: `bun run cli staff owner --email <address> --name <name> --confirm` gives a link |
| http://localhost:4100     | The pretend Mollie                                                                                               |
| http://localhost:4200     | The pretend Telegram                                                                                             |

A phone on the same Wi-Fi opens the site at the address of this computer, such as `http://192.168.1.10:3300`. `bun run email:preview` starts the preview through `packages/emails/tests/stubs/email-preview.ts`: by itself react-email sends each opened mail to react.email for a spam check, and that file stops it. No message leaves this computer: each one is kept in `.local/messages`. `make reset` empties the shop, also the moved data, and asks first.

**A `.env` from before 29 December 2026** also needs `CMS_ADDRESS=http://cms.localhost:3300`, or the site does not start. Chrome finds that name by itself.

**Paying with test money.** Mollie refuses `localhost`, and the cart and signing in on a phone need https as well. Put an https address that leads to this computer in `.env` as `SITE_ADDRESS`, with `SHOP_MODE=test` and the four pretend addresses empty, and a test key of Mollie in the dashboard under "Instellingen".

**The shop as it goes live.** `make preview` builds the images of [docker-compose.production.yml](docker/docker-compose.production.yml) and starts them in the steps of a deploy, with a copy of the local databases. [docker-compose.preview.yml](docker/docker-compose.preview.yml) and [preview.env](docker/preview.env) hold all that differs. Docker needs 8 GB of memory for the build.

**A checkout from before the database was renamed** takes its data along once, before the first `make dev`. Without this the databases are empty:

```sh
bun run compose --profile tools down --remove-orphans
bun run compose create database
bun run compose run --rm --no-deps --volume minomarkt_postgres_data:/from:ro --entrypoint cp database -a /from/. /var/lib/postgresql/
```

With an own `COMPOSE_PROJECT_NAME`, that name stands in the place of `minomarkt`.

**A second checkout beside this one** gets a `COMPOSE_PROJECT_NAME` of its own in its `.env`, and with it databases of its own, and other numbers at the seven ports there and in the addresses of the pretend services.

**A `.env` from before 27 December 2026** still names the ports 3000, 5432 and 6379. Take over the ports and the addresses with a port from [.env.example](.env.example); the keys and the local databases stay as they are.

## Commands

| Command                              | Does                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `bun run check`, `bun run fix`       | All checks of the code, and repairing what can be repaired               |
| `bun run verify`                     | Repairs first, then the checks that `fix` does not do                    |
| `bun run test`, `bun run test:watch` | The unit tests. All others: [testing.md](docs/testing.md)                |
| `bun run test:e2e`                   | Builds the shop and tests that build in a browser, on ports of its own   |
| `bun run build`                      | Makes the generated files, then Medusa and the site                      |
| `bun run start`                      | Starts what `build` made, on the ports of `dev`: stop `dev` first        |
| `make preview`, `make preview-stop`  | The shop in the same containers as live, with a copy of the local data   |
| `bun run profile`                    | Which pages are slow, slowest first: [profiling.md](docs/profiling.md)   |
| `bun run weight`                     | Compares the last build with `apps/web/scripts/weight-limits.json`       |
| `bun run weight:save`                | Makes the weight of the last build, plus a little, the new limits        |
| `bun run make-files`                 | The colours of the theme first, then the styles for paper that read them |
| `bun run ncu`                        | Shows newer versions of all packages, to choose from                     |
| `bun run email:preview`              | Shows the mails at http://localhost:3001                                 |
| `bun run cli`                        | The commands of the shop. `--help` works at every level                  |

**The real site** is one program, `apps/web/.next/site`, made with Bun's experimental AOT compiler as in sadra.nl. Build it on the system it must run on. How it differs from development: [deployment.md](docs/deployment.md#the-compiled-site).

A version that two packages use stands once, in `catalog` of the root `package.json`. sadra.nl is one package and does not need it; here two versions of React or Zod side by side would break the shop.

## Read

|                                          |                                       |
| ---------------------------------------- | ------------------------------------- |
| [AGENTS.md](AGENTS.md)                   | The rules for the code                |
| [plan.md](specs/001-nextjs-shop/plan.md) | How it fits together, and the folders |
| [deployment.md](docs/deployment.md)      | Deploy, certificates, restore         |
| [docker/README.md](docker/README.md)     | The Docker files, names and command   |
| [measuring.md](docs/measuring.md)        | Google Analytics and Tag Manager      |
| [mail-records.md](docs/mail-records.md)  | The DNS records for the shop's mail   |

## Licence

Proprietary. All rights reserved. No licence is granted; see [LICENSE](LICENSE). Parts made by others keep their own licences: [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES).
