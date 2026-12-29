# Docker

## Files

| File                              | Is                                                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `docker-compose.yml`              | Local development: PostgreSQL, Redis and pgAdmin, through `bun run compose` and the [Makefile](../Makefile) |
| `docker-compose.production.yml`   | The services on the server                                                                                  |
| `docker-compose.dokploy.yml`      | Dokploy's Compose Path: the file it writes the addresses into                                               |
| `docker-compose.preview.yml`      | What `make preview` changes of the production file                                                          |
| `app/Dockerfile`                  | The images of `web` and of `medusa`, `worker` and `migrate`                                                 |
| `render/Dockerfile`               | The image of `render`                                                                                       |
| `preview.env`                     | The settings of `make preview`                                                                              |
| `deploy-command-4be4e55d2b8b.env` | Stops a command of Dokploy that is no longer this one                                                       |

The build context is the root of the repository. Compose takes relative paths from this folder, the folder of the first file.

## Names

The server holds more projects, so every name carries `<app>`, the name that Dokploy gives the service, and nothing can meet. `tests/unit/deploy-command.test.ts` holds the production file to this.

| What                                | Name                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------- |
| Compose project                     | `<app>`, with `-p <app>` in the command                                |
| Container                           | `<app>-<service>-1`, made by Compose, never `container_name`           |
| Service                             | `web`, `worker`, `migrate`, `database`, `redis`, or the program's name |
| Network to Traefik                  | `<app>`, made outside the file                                         |
| Other networks                      | `<app>_<purpose>`, the file holds the short name                       |
| Disk                                | `<app>_<what>`, such as `<app>_postgres19_data` and `<app>_redis_data` |
| Image that is built here            | `localhost/<app>/<part>:current`                                       |
| Traefik router, service, middleware | `<app>-<purpose>`                                                      |
| Alias on a network                  | `<app>-<service>`, or the project's own name in front                  |

## Command

In Dokploy: the GitHub App as source with the branch `release`, "Compose Path" `./docker/docker-compose.dokploy.yml`, "Isolated Deployments" on, "Randomize" off and no suffix. Dokploy writes the settings to `docker/.env`. Under "Advanced", "Command", with the name of the app in the place of `<app>`:

```
compose -p <app> --env-file docker/deploy-command-4be4e55d2b8b.env --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml build && docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml up -d --wait --wait-timeout 300 --no-recreate database redis && docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml run --rm --no-deps -T migrate && docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml stop web worker && docker compose -p <app> --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml up -d --wait --wait-timeout 600 --remove-orphans
```

Dokploy keeps the command in its own database and nothing renews it there. So its first step names a file with a digest of all steps. When they change, an old command stops at once with "couldn't find env file", and the shop keeps running. Then paste the new line just before the merge.

## Steps

| Step                      | Does                                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `build`                   | Builds the images                                                                                                                        |
| `up ... database redis`   | Starts both when they do not run, as at the first deploy. `--no-recreate`: it never replaces them under the running shop                 |
| `run ... migrate`         | Changes the tables and gives the logins their rights. `--no-deps`: without it Compose would replace a changed database or Redis first    |
| `stop web worker`         | Both ask `medusa`, which the next step replaces. They finish their work first, within their time to stop, and the shop is away from here |
| `up ... --remove-orphans` | Replaces everything that changed, also the database and Redis, and starts it, also `web` and `worker`. Never `migrate`                   |

Setting up, releasing and restoring: [deployment.md](../docs/deployment.md).
