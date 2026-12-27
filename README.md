# Mino Grill & Toast

The web shop of a restaurant in Alkmaar: the site for customers (Next.js, with Payload for the pages) and the shop system behind it (Medusa, with its dashboard for staff). Everything runs on Bun.

## Start

Needed: Bun 1.5.0, Make and Docker.

```sh
make install
bun run fakes
bun run dev
bun run seed
```

`make install` makes `.env`, installs the packages, starts PostgreSQL and Redis and makes the tables. `bun run fakes` (a pretend Mollie, Telegram, Google and Brevo) and `bun run dev` each keep a window of their own. `bun run seed` fills an empty shop once, while both run. Use `make down` to stop the containers. The [Makefile](Makefile) has the other local targets.

| Address | Is |
| --- | --- |
| http://localhost:3000 | The site |
| http://localhost:9000/app | The dashboard, for `eigenaar@example.test` and `medewerker@example.test` |
| http://localhost:4100 | The pretend Mollie |
| http://localhost:4200 | The pretend Telegram |

The passwords stand in `.env`. No message leaves the computer: each one is kept in `.local/messages`. `make reset` empties the shop, and `bun run seed` fills it again.

## Commands

| Command | Does |
| --- | --- |
| `bun run check`, `bun run fix` | All checks of the code, and repairing what can be repaired |
| `bun run test` | The unit tests. All others: [testing.md](docs/testing.md) |
| `bun run emails` | Shows the mails at http://localhost:3001 |
| `bun run shop` | The commands of the shop, as in the dashboard |

## Read

| | |
| --- | --- |
| [CLAUDE.md](CLAUDE.md) | The rules for the code |
| [plan.md](specs/001-nextjs-shop/plan.md) | How it fits together, and the folders |
| [deployment.md](docs/deployment.md) | Deploy, go back, restore |
| [measuring.md](docs/measuring.md) | Google Analytics and Tag Manager |
| [mail-records.md](docs/mail-records.md) | The DNS records for the shop's mail |
