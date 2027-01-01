# P33 Telemetry

The shop has its own Grafana: is the shop healthy, how fast does it answer, do the tasks run, and where does the time go. It tells the developer in Telegram when something is wrong for longer. Errors stay with Sentry, and there are no logs here.

Nothing of it is needed to run the shop. Without `GRAFANA_HOST` no program measures anything, as on a computer of the builders, in tests and during a build.

## Scenarios

1. **Given** an evening without visitors, **When** nothing is wrong, **Then** no alert is sent.
2. **Given** an outside service that takes nothing for more than 30 minutes, as Algolia on 1 January 2027, **When** nothing else went to it since, **Then** the developer gets one message with the name of the service.
3. **Given** one dish that a service refuses, **When** other dishes still go there, **Then** there is no alert: "Status" in the dashboard of staff shows it.
4. **Given** a Grafana that is away or does not start, **When** a customer orders, **Then** the shop works the same and writes nothing about it.
5. **Given** a visitor who types a name in an address, **When** the request is measured, **Then** the name is in no figure, no trace and no profile.

## How it works

| What     | From                                                                                          | To                                | How often                                      |
| -------- | --------------------------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------- |
| Figures  | Every program, `packages/observability/src/figures.ts`, with OpenTelemetry                    | Prometheus, through the collector | Every minute                                   |
| The shop | The job `figures` of the worker, which reads the tables that exist                            | The same                          | Every minute                                   |
| Server   | `docker/telemetry/server.sh` and the collector, from read-only files of the server            | The same                          | Every minute                                   |
| Profiles | `packages/observability/src/profiles.ts` in `web`, `medusa` and `worker`, with Bun's profiler | Pyroscope                         | 15 seconds of every minute, one look per 10 ms |
| Traces   | `apps/medusa/src/lib/traces.ts` in `medusa` and `worker`, with Medusa's own `registerOtel`    | Tempo, through the collector      | One in ten requests                            |

Everything stands in one container, `telemetry`, from `docker/telemetry/`: the image `grafana/otel-lgtm` in the version of the trading bot, with our settings, dashboard and alerts inside. Nothing can be changed on the screen; a change goes through a release.

The two addresses are `TELEMETRY_URL` and `PROFILES_URL`. Compose fills both from `GRAFANA_HOST`. Leaving `PROFILES_URL` empty switches the profiles off alone.

**Not asked of `mayLeave`.** The container is a program of the shop, in its internal network, like the database. Nothing goes outside. Only Grafana's alerts do: a fixed sentence with the name of a program, task or service, to one chat of the developer.

## What is measured

| Name                                                                                       | With                                                                                 |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `http.server.request.duration`                                                             | Pattern of the address, method, `2xx` to `5xx`, or `left` when the visitor went away |
| `nodejs.eventloop.delay.p99`, `process.memory.usage`, `process.cpu.time`, `process.uptime` | Program                                                                              |
| `db.client.connection.count`, `db.client.connection.pending_requests`                      | Program, used or idle                                                                |
| `shop.job.duration`                                                                        | Task, outcome                                                                        |
| `shop.job.age`, `shop.job.late`                                                            | Task. Late is what "Status" calls late or failed                                     |
| `shop.messages.waiting`, `shop.messages.failed`                                            | Channel. Waiting: due, or tried before. Failed: of the last 24 hours                 |
| `shop.outside.waiting`, `shop.outside.failing`                                             | Service. Failing: seconds since the first refusal after the last success             |
| `shop.orders.today`, `shop.payments.today`                                                 | State. Counts of this Dutch day, no amounts                                          |
| `shop.figures.read`                                                                        | When the worker last read the tables                                                 |
| `container.*`, `server.disk.*`, `system.*`                                                 | Container. Those of other projects are one sum, `other`                              |

The pattern of an address is made with the list of known words that the error reports use: everything else is a star, and what is not there is `~missing`. Medusa's pattern is that of its route. A program sends at most 400 series per figure.

The name of a container comes from Docker's own name server, which only knows the containers in the shop's network. So the container needs no right over Docker.

## What never goes in

- Of a span only the fields in `KEPT` of `traces.ts` are sent. Medusa puts all headers, addresses and ids in them, so a list of what to remove would miss the next one.
- The text of a question to the database loses every value. MikroORM writes the values into the text, also names and phone numbers.
- No message of an error, no event, no id of a cart or order.
- A profile holds names of functions and files.

## Alerts

| Alert                               | When                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| Een programma staat stil            | `web`, `medusa`, `worker` or `render` sends nothing for about 13 minutes: longer than a release |
| De winkel antwoordt traag           | 1 in 20 answers takes more than 2 seconds for 10 minutes, with more than 30 answers             |
| Een taak is niet op tijd klaar      | Late or failed for 15 minutes, or the worker reads no figures for 10                            |
| Een dienst van buiten doet het niet | It takes nothing for 30 minutes, or messages of a channel wait that long                        |
| De schijf is bijna vol              | Less than 10% free for 15 minutes                                                               |
| Het geheugen is bijna vol           | A container of the shop above 90% of its limit, or the server above 95%, for 10 minutes         |
| Betalingen mislukken                | 3 or more failed in an hour and none succeeded. Cancelled and expired ones do not count         |

Without `ALERT_TELEGRAM_TOKEN` and `ALERT_TELEGRAM_CHAT` they show in Grafana only.

## What it costs

Measured on 1 January 2027 on a Mac, on the built programs, in turns with and without.

| What                                          | Without | With     |
| --------------------------------------------- | ------- | -------- |
| Menu answer of Medusa, figures and traces     | 188 ms  | The same |
| The same, in a minute with a profile going on | 188 ms  | 211 ms   |
| Kept page of the site                         | 2.57 ms | 2.62 ms  |
| Cart, made per visit                          | 27.3 ms | 27.7 ms  |

That is why a profile runs a quarter of the time. The seconds in a flame graph are a quarter of the real ones; the shares are right.

**Real names in the profile of the site**: `serverMinification: false`, only in the build of the program. The program grows from 257 to 312 MB, starts in 0.35 instead of 0.31 seconds, and is as fast. About 40% of the time is in the part that Next.js delivers ready-made, and keeps its short names.

## Choices

| Choice                             | Why                                                                                                                                                                                                |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No traces of the site              | Next.js writes spans to the one tracer that OpenTelemetry allows per program, and `@sentry/nextjs` holds that place. Ours was refused next to it. Sentry already follows one visit in ten          |
| One in ten, also of slow requests  | Keeping all slow ones means recording every request completely. The durations count every request                                                                                                  |
| Own sender of profiles             | `@pyroscope/nodejs` has a native part that does not work in Bun                                                                                                                                    |
| `telemetry` in `backend`           | Docker then names the containers, and no other container changes. The price: whoever breaks into Grafana reaches the shop's Redis, which has no password. So only Cloudflare gets in, with a login |
| Plain job without `defineJob`      | It must run while the jobs are stopped, and a row in `job_run` every minute would be read by nobody                                                                                                |
| Traefik's own figures are not read | It is the proxy of all projects on the server. It can send them; that is a decision for all projects                                                                                               |
| Kept 30 days                       | Prometheus also stops at 2 GB. Tempo and Pyroscope have no limit in size, only in time; the alert about the disk watches them                                                                      |

Followed: the trading bot of the owner, `docker/telemetry/`. Different: our files are in the image, because Dokploy replaces the folder of a mount at every deploy; the alerts also work without Telegram; the names of containers come from Docker's name server, because nothing here may reach Docker itself.
