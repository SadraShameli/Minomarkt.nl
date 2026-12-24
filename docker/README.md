# Docker deployment

Run commands from the repository root with Docker Compose v2 and BuildKit. The staging network override requires Compose 2.24.4 or newer.

## Files and images

All container configuration lives under `docker/`. One `docker/Dockerfile` builds the `development`, `php`, and `web` targets. One `docker/wp-config.php` configures WordPress in development, staging, and production from environment variables.

`docker/compose.development.yaml` is the local source-mounted environment. It runs its own
Nginx, MySQL and Redis on project-private networks. It does not use a work proxy, work checkout,
external Docker network or work TLS key. The readable hostname uses the dedicated loopback address `127.0.0.2`. On macOS,
Docker Desktop binds published ports to all IPv4 addresses even when a host IP is configured.
A project-specific `com.apple/minomarkt` packet-filter anchor forwards only this address's ports
80/443 to Minomarkt's saved high ports. Startup ensures the system packet filter is enabled without
flushing global rules or modifying `/etc/pf.conf`. Other local sites keep their existing routing.
On Linux, a small Compose override binds Nginx directly to the dedicated address.

The permanent local URL is **https://minomarktnl.test/**. HTTP redirects to HTTPS. `make up`
automatically maps only this hostname to `127.0.0.2` in `/etc/hosts`, replacing older IPv4/IPv6
entries for it while preserving other hostnames. An IPv4-mapped IPv6 entry prevents AAAA lookups
from falling through to an unavailable work DNS resolver. On macOS it also ensures the loopback alias
exists, including after a reboot. Administrator access may be requested when host setup is needed;
subsequent starts of a healthy stack do not need it. A reboot, stopped stack, changed mapping or
port reset can require administrator access to restore forwarding. Linux uses its
existing loopback range. Automatic host setup supports macOS and Linux.

All caches are off locally: the Nginx page cache, Redis object cache, compiled Twig templates, the theme's own data caches and long browser caching of assets. Set `MINO_CACHE_DISABLED=false` in `.env` and run `make up` to test with caches. Login links, flash notices and rate limits keep working either way.

Run `make up` separately before `bun dev`, which starts only Vite on its saved loopback port.
Nginx proxies Vite assets and its secure WebSocket under `https://minomarktnl.test/__vite/`,
so HTTPS pages never load development scripts over HTTP.

`bun run build` writes standalone assets and clears the Vite hot marker. The site then uses
the generated manifest without a Vite process. If an interrupted dev session leaves a stale
marker, WordPress checks the development server and falls back to the existing built assets
when it is unavailable. Reload pages after switching between live reload and built assets.

The first command to need ports selects four available loopback ports and saves only their
numbers in the ignored `.env.development.local` file. Later starts reuse those settings for
the direct HTTP/HTTPS listeners, Vite and phpMyAdmin. Existing three-port settings gain only
the HTTPS port, keeping the Google callback unchanged. Changing them does not change the readable URL
of the normal site. The Google test callback uses its saved localhost port and must be updated
in Google Cloud only after an explicit port reset. The Compose wrapper always selects the `minomarkt` project and reads the root
`.env` for application settings. It overrides old WordPress home/site URL values with the
readable HTTPS URL. Production asset builds do not allocate ports or configure local TLS.

The loopback HTTP listener provides a development-only callback relay for Google, which rejects
`.test` callback domains. Start and finish login, signup and linking on the readable HTTPS site.
Only the OAuth callback passes through localhost before returning automatically to the canonical
callback, where Nextend validates the original browser session and OAuth state. No localhost login page
or separate login session is needed. `make dev-urls` prints the readable login and relay callback.

Local HTTPS setup is automatic during Compose startup. Install `mkcert` before the first start.
The setup installs its local development CA when issuing a certificate, then creates Minomarkt's
own certificate and private key under ignored `certs/`. The key has owner-only permissions and
is mounted read-only into Nginx. It does not reuse or modify a work project's TLS files.

Startup checks the certificate hostname, signing CA, matching key and expiry, renewing it when
missing, invalid or within seven days of expiry. The certificate fingerprint is part of the
Nginx service configuration, so `make up` automatically recreates Nginx after renewal.
No separate certificate-generation or reload command is needed.

| Command | Purpose |
| --- | --- |
| `make dev-setup` | Select and save ports if they have not been configured |
| `make dev-urls` | Print the stable site, Vite, phpMyAdmin and Google callback URLs |
| `make dev-ports-reset` | Explicitly replace the saved internal ports with available ports |
| `make migrate-urls` | Replace the stored home URL with the configured local URL, preserving serialized data and GUIDs, then clear local caches |

Ports remain stable even if another project later occupies one. Stop Minomarkt and Vite before
running `make dev-ports-reset`, then start them again. Port selection checks availability at
setup time; a later process can still take a saved port. The readable site URL stays unchanged.

Compose generates project-prefixed container names. Use
`./docker/development/compose.sh exec wordpress ...` instead of `docker exec wordpress ...`.
The existing `minomarkt_db` and `minomarkt_wordpress` volumes and uploads bind mount are preserved.
They are intended for one active local checkout. Local MySQL 26 cannot reuse an older major
version's data directory without a verified logical export/import.

Object Cache Pro has a dedicated Redis service and the `minomarkt-local` namespace. The wrapper
obtains its token from `OBJECTCACHE_TOKEN` or Composer's `objectcache.pro` credentials without
writing it to the generated port settings. `make up` rebuilds PHP as needed to match the
checked-in extension configuration.

`docker/compose.yaml` provides Nginx, PHP-FPM, MySQL, Redis, uploads storage, and an opt-in scheduler. `docker/compose.standalone.yaml` adds a loopback HTTP port. `docker/compose.staging.yaml` keeps MySQL and Redis on an internal network and gives PHP and the optional scheduler a separate network for outbound internet access.

Versions verified on 2026-12-23:

| Component | Version |
| --- | --- |
| WordPress | 7.2.0 |
| PHP | 8.5, currently 8.5.14 in the official WordPress image |
| Nginx | 1.31.11 |
| Composer | 2.11.4 |
| Bun | 1.5.0 |
| WP-CLI | 3.0.1 |
| MySQL | 26.10.0 |
| Redis server | 8.12.2 |
| PhpRedis extension | 6.4.0 |
| Object Cache Pro | 1.26.1 |
| Development phpMyAdmin | 5.2.3 |
| Development Xdebug / memcached extension | 3.5.3 / 3.4.0 |
| Excimer (development and production) | 1.2.6 |
| Development SPX | 0.4.22 |
| Load generator oha, speedscope | 1.17.0, 1.25.0 |
| Optional Grafana / Prometheus / Pyroscope | 13.4.1 / 3.17.0 / 2.5.1 |

Dockerfile image and extension versions are declared once at its top. Images use explicit release tags. PHP stays on 8.5: the stable Xdebug 3.5.3 does not support 8.6, the PHP 8.6 images no longer contain `pecl`, and the live host runs 8.5. MySQL 26.10 is a new major release: an existing MySQL data directory requires a supported upgrade or logical export/import. Do not start the updated development database against an older volume without a verified backup and upgrade plan. This change does not run any local database upgrade.

The asset build runs on the builder's native platform, avoiding Bun emulation during cross-platform builds. Independent `COPY --link` layers and separate Nginx layers for core, plugins, and themes let unchanged files stay cached when runtime configuration or theme code changes.

## Performance

Nginx serves static files separately from the PHP-FPM pool. Built CSS, JavaScript, and SVG files are precompressed, hashed asset paths receive long cache lifetimes, and dynamic responses use gzip. Object Cache Pro is bundled as a must-use plugin with its matching WordPress drop-in, backed by the PhpRedis extension and a private Redis service. It uses PHP serialization, LZ4 compression, persistent connections, prefetching, split autoloaded options, and asynchronous flushing. PHP 8.5 support in igbinary is currently a release candidate, so it is not included. Redis cache contents are disposable.

Defaults are configurable through the production environment:

| Setting | Default | Meaning |
| --- | --- | --- |
| `PHP_MEMORY_LIMIT` | `1G` | Per-request allocation ceiling, not a reservation or container memory limit |
| `PHP_FPM_MAX_CHILDREN` | `16` | Maximum concurrent PHP workers |
| `OPCACHE_MEMORY` | `512` | Shared opcode cache size in MiB |
| `OPCACHE_INTERNED_STRINGS` | `256` | Interned string area in MiB |
| `OPCACHE_MAX_FILES` | `65407` | Opcode cache script capacity |
| `MYSQL_BUFFER_POOL_SIZE` | `1G` | InnoDB data/index cache |
| `REDIS_MAX_MEMORY` | `256mb` | Redis object cache capacity, using LRU eviction |

These are starting allocations for the observed 30 GiB Ubuntu host, not benchmark-derived optimums. The shared WordPress configuration sets `WP_MEMORY_LIMIT` and `WP_MAX_MEMORY_LIMIT` to PHP's configured limit, so WordPress and WooCommerce report the same budget. Monitor worker RSS, FPM queueing, OPcache occupancy/restarts, and Redis hit rate before increasing them. A higher PHP ceiling does not speed up requests that already fit in memory. OPcache is shared by FPM workers; increasing an unused cache does not improve its hit rate. The pool and the rest of the host must fit together, especially when multiple requests approach their PHP memory ceiling.

The initial staging check used a production database copy with live integrations disabled: 24 homepage requests at concurrency 4 had a 299 ms median origin TTFB and a 323 ms 95th percentile. FPM reported a 46 MiB request memory peak, no queueing, and no exhausted worker capacity. No OPcache restarts were observed. These are origin observations, not browser Core Web Vitals or measurements of production payment integrations.

Production disables timestamp checks because code is released in immutable images. Development retains timestamp checks. PHP JIT is disabled; the stack makes no unmeasured claim that JIT improves this WordPress workload. No full-page cache is added without a tested invalidation path for catalogue updates, availability, carts, checkout, sessions, and nonces. Application logging remains enabled on stderr.

## Profiling

Our collector shows where PHP spends its time on real requests. It is off everywhere until somebody switches it on, always for a limited time, and it goes off by itself.

| Part | Where | Use |
| --- | --- | --- |
| Excimer | Development and production image | Takes a sample of the running code every 2 ms. The collector uses it. |
| `tideways_xhprof` | Only on Hostinger, built and maintained by the host | Used by the same collector when Excimer is missing. The upstream project is archived, so nothing in this project needs it. |
| SPX | Development image only | Screen with timeline, flame graph and call counts for one request. |
| Sentry tracing | Everywhere, without an extension | Times of requests, Twig, cart totals, pickup times, database and outside calls. |

### Commands

They are the same in development, on Dokploy and on Hostinger.

| Command | Purpose |
| --- | --- |
| `wp mino profile start` | On for 15 minutes and 2% of the requests. Options: `--minutes` (at most 1440), `--share` (percent), `--kind` (`page`, `admin`, `ajax`, `wc-ajax`, `rest`, `login`, `cron`, `cli`), `--min-ms`, `--period` (ms between samples), `--clock=cpu` |
| `wp mino profile status` | Shows the engine, the end time, the folder and the runs |
| `wp mino profile report [<run>]` | Per address the median, slowest, processor time, queries and database time, then the slowest functions and the hot path. `--address=<part>` selects, `--compare=<earlier run>` compares |
| `wp mino profile export [<run>]` | Writes a flame graph for speedscope to the output |
| `wp mino profile stop` | Off before the end time |
| `wp mino profile clean [<run>] [--all]` | Deletes runs older than 14 days, one run, or everything |

Administrators can also switch it on under Gereedschap, Snelheidsmeting. There is no switch in the address, a cookie or a header.

Files are written to `profiles` beside the public folder, never inside it. `MINO_PROFILE_DIR` changes the folder. At 500 files or 50 MB (`MINO_PROFILE_MAX_FILES`, `MINO_PROFILE_MAX_MB`) or on any error the collector switches itself off and writes one line to the error log; the page is not affected. Runs older than `MINO_PROFILE_KEEP_DAYS` disappear daily.

A file has times, function names and a general address such as `page /product/{name}`. It never has cookies, form data, query values, IP addresses, names, order numbers, keys or function arguments. Excimer recognises a function by file and line, so functions written on one line are counted as one.

What it costs, in processor time per page:

| State | Extra |
| --- | --- |
| Collector off | About 0.002 ms |
| Excimer loaded, nothing measured | Not measurable |
| Excimer measuring this request | 1 to 4% in undisturbed runs, 4 to 11% in the middle of a busy series, plus a few ms for the file after the visitor has the page |
| `tideways_xhprof` loaded, nothing measured | About a third in our own build, so only switch it on for a session |
| `tideways_xhprof` measuring this request | About double, so keep the share small |

With the default share of 2%, 98 of 100 visitors notice nothing at all.

### In development

`make up` includes Excimer. Start a run, visit the pages or run `make load`, then read the report:

```sh
./docker/development/compose.sh exec wordpress wp mino profile start --share=100
make load requests=10 parallel=3
./docker/development/compose.sh exec wordpress wp mino profile report
make flamegraph
```

`make load` takes the addresses from the local sitemap and refuses every host except `minomarktnl.test`. `make flamegraph run=<run>` opens the run in speedscope on this computer.

`make spx` restarts PHP with SPX and prints the address of its screen. `make up` switches it off again. `MINO_PHP_TOOL=xdebug make up` does the same for Xdebug. Only one of them can be loaded, and our collector rests while one is. SPX reports hold complete addresses, so keep them on this computer.

### Profiling on Dokploy

1. Create a Docker Compose service with Compose Path `docker/compose.yaml`, and add the domain to service `web`, port `8080`. Put the values of `docker/production.env.example` under Environment.
2. Deploy. Excimer is in the image and does nothing yet. The named volume `profiles` keeps the files after a new deploy. Only `php` and `cron` have it; Nginx does not.
3. Open a terminal in the `php` container and run `wp mino profile start --minutes=15 --share=2`. The switch is in the database, so it works for all containers at once.
4. Run `wp mino profile report`. All containers on one server write to the same volume, so this is one report over all of them. With Docker Swarm on several servers, every server has its own volume: run it once per server, or fetch the files together.
5. To look at a flame graph on your own computer, fetch the files and then delete them on the server:

```sh
mkdir -p logs/profiles
ssh <server> 'docker exec <php container> tar -C /usr/src/profiles -cf - .' | tar -C logs/profiles -xf -
ssh <server> 'docker exec <php container> wp mino profile clean --all'
make flamegraph run=<run>
```

SPX is not in the production image. It is switched on by a cookie or the address, its reports contain complete addresses with order keys and login links, and its authors advise against production use. Limiting it by IP address does not help: behind Traefik and Nginx an SSH tunnel and other traffic inside the server arrive from the same private Docker addresses.

### On Hostinger

Start with Sentry: set "Traces sample rate" under the Sentry options to `0.1`. It needs no extension. Every request then has a 10% chance to be measured, also when a visitor sends a tracing header. SQL text, addresses, visitors and form data are removed before sending. The free plan has 5 million spans a month.

For functions as well:

1. hPanel, Websites, Dashboard of minomarkt.nl, Advanced, PHP Configuration, tab PHP Extensions: tick `tideways_xhprof` and save.
2. `ssh minomarkt`, `cd domains/minomarkt.nl/public_html`, `wp mino profile start --minutes=15 --share=2`.
3. `wp mino profile report`, or on your own computer `make profiles-fetch`, which moves the files to `logs/profiles`. Then use the same report and compare commands in development.
4. Untick `tideways_xhprof` when you are done. This extension also costs time while no run is active.

## Dashboards

An optional set with Grafana, Prometheus and Pyroscope. It is off by default and the same on the Mac and on Dokploy. Everything comes from files in `docker/observability`; nothing has to be clicked together.

| Dashboard | For | Shows |
| --- | --- | --- |
| Mino | Owner | Is the shop up, page speed, errors today, receipts that wait, failed background jobs, memory and disk |
| Mino techniek | Developers | Slowest 5% and requests per address, PHP processes, database, cache hits, processor, memory, Nginx, and the flame graph of a running measurement |

### On the Mac

Put `MINO_GRAFANA_PASSWORD` (at least 12 characters) in `.env`, then:

| Command | Purpose |
| --- | --- |
| `make observe` | Start the set beside the running site |
| http://127.0.0.1:3300 | Open Grafana, user `mino` |
| `make observe-stop` | Stop the set and the counting |

### On Dokploy

1. In the Compose service, open Advanced, Command, and add `-f docker/compose.observability.yaml` after `-f docker/compose.yaml`.
2. Under Environment, set `COMPOSE_PROFILES=observability`, `MINO_METRICS=true`, `MINO_PYROSCOPE_URL=http://pyroscope:4040` and `MINO_GRAFANA_PASSWORD`. Keep `scheduler` in `COMPOSE_PROFILES` when it is used: `scheduler,observability`.
3. Deploy. On your own computer run `ssh -L 3300:127.0.0.1:3300 <server>` and open http://127.0.0.1:3300.
4. To stop, clear `COMPOSE_PROFILES`, set `MINO_METRICS=false`, clear `MINO_PYROSCOPE_URL` and deploy again.

Only Grafana has a port, only on the server itself, and always behind its login. Never add it to the domain of the shop. The other services have no port. Nginx gives its numbers on port 9145 inside the Docker network; the shop answers 404 on the same addresses.

Dokploy already shows processor, memory and network per container, keeps that for two days and can warn about a full server. So this set does not measure containers. It adds what Dokploy cannot know: page times per address, errors, receipts, background jobs, database, cache and flame graphs.

### What it stores

- `MINO_METRICS=true` counts every request in Redis after the visitor has the page: general address, duration and error, never a person.
- During `wp mino profile start` each measurement also goes to Pyroscope, with the address type, kind, environment and version. This happens after the response with a limit of 1.5 seconds. Without Pyroscope the files are still written. A measurement becomes visible after about half a minute.
- A new address first appears as 0 and gets its real number half a minute later. Prometheus needs that zero to see the first visits.
- Only receipts of open orders count as waiting.
- Everything is kept for 7 days.

Three alerts are included and paused: shop down, disk above 90%, many errors. Choose a contact point in Grafana first, then set `isPaused` to `false` in `docker/observability/grafana/alerting/mino.json`.

### What it costs

Measured: about 220 MB of memory at rest and 410 MB while somebody looks at the developer dashboard; the limits together are 832 MB. The images take about 2.5 GB of disk. Prometheus keeps at most 256 MB. Pyroscope used 70 MB after 60 fully measured requests, so use a small share for long measurements. Reading the numbers of the shop costs two PHP requests a minute.

Grafana Alloy can also profile PHP 8.5 through eBPF, without our collector. It needs root, the process list of the whole server and Linux, and it does not know the address of a page. Pushing our own samples needs none of that, so that is what we use.

## Environment

`docker/production.env.example` lists the variable names and non-secret defaults. Set secrets in the hosting platform or process environment; the root development `.env` is excluded from production builds.

Required: `WP_HOME`, `WORDPRESS_DB_PASSWORD`, and `OBJECTCACHE_TOKEN`. Set the Object Cache Pro license token in the hosting platform's protected runtime environment, never in Git, build arguments, or images. Staging and production also require all eight `WORDPRESS_*_KEY` / `WORDPRESS_*_SALT` variables in the platform's protected runtime environment. Provision them once using a cryptographically secure generator, using WordPress's normal 64-character values for new installations. Each value must be distinct and at least 32 bytes long; WordPress bootstrap rejects missing, short, or duplicated values. Coolify's existing application secrets supply these values.

Only local and development environments permit WordPress to generate missing salts and persist them in site options. This is a development convenience: database-backed salts do not protect credentials against a stolen database dump. Production salts must stay outside the WordPress database. Preserve the corresponding salts when moving encrypted credentials; changing them invalidates sessions and stored credentials. `WP_SITEURL` defaults to `WP_HOME`. Preserve `WORDPRESS_TABLE_PREFIX` when importing a database. Compose supplies database host/user/name defaults; other container hosts must supply their managed database connection.

Notification and search credentials use libsodium authenticated encryption with a key derived from `wp_salt('auth')` and `wp_salt('secure_auth')`. There is one supported ciphertext format, `sodium:v2:`, and no separate encryption secret or plaintext fallback. Plaintext, older formats, malformed encodings, wrong keys, and tampered ciphertext are rejected. Blank password submissions retain only a valid encrypted value for their exact repeater row; invalid values are cleared on save and must be re-entered.

Use distinct `MINOMARKT_IMAGE`, `MINOMARKT_WEB_IMAGE`, and Compose project names for staging and production. `WP_REDIS_PREFIX` separates cache namespaces. `REMOTE_UPLOADS` is optional and redirects media URLs to a remote uploads base URL.

Object Cache Pro is configured only through `WP_REDIS_CONFIG` in the shared WordPress configuration. Its unmodified plugin files and loader are vendored under `.wordpress/mu-plugins/`, and the Dockerfile copies the plugin's own drop-in stub. Update the plugin and its stub together. Each deployment has a dedicated Redis service and database; prefixes do not isolate a database-wide flush. Clear only that deployment's cache after changing plugins, serialization, or compression.

The PHP image listens on `9000`, runs as UID/GID `33:33`, and serves `/usr/src/wordpress`. The web image listens on `8080`, runs as Nginx's unprivileged user, and uses `PHP_FPM_HOST` (default `php:9000`) to reach PHP. Mount persistent uploads at `/usr/src/wordpress/wp-content/uploads`, writable by PHP and read-only in Nginx. Do not persist the WordPress root, themes, or plugins: doing so hides code from newer images. The official PHP image's unused `/var/www/html` volume is outside this application's document root.

## Compose platforms and standalone hosts

For Coolify, select Docker Compose, set Base Directory to `/docker` and Docker Compose Location to `/compose.yaml`, and route the domain to `web:8080`. No Coolify-specific labels, networks, or extensions are embedded in the stack. Other platforms can use the same Compose definition or build the `php` and `web` targets individually with the repository root as the context.

For a standalone host with a local HTTPS reverse proxy:

```sh
docker compose -f docker/compose.yaml -f docker/compose.standalone.yaml config --quiet
docker compose -f docker/compose.yaml -f docker/compose.standalone.yaml up -d --build db redis php web
```

HTTP is bound to `127.0.0.1:8080`; `HTTP_BIND_ADDRESS` and `HTTP_PORT` override it. The base Compose file publishes no host ports. Keep PHP, MySQL, and Redis private. WordPress recognizes HTTPS from the trusted proxy's `X-Forwarded-Proto` header.

The scheduler is opt-in. After migration and integration checks, run one worker:

```sh
docker compose -f docker/compose.yaml --profile scheduler up -d cron
```

It runs `wp mino schedule run` and `wp cron event run --due-now` sequentially once per loop, then waits 60 seconds. Container logs record failures; the restart policy recovers a failed worker. Do not also schedule those commands on the old host or in the platform scheduler. Keep the scheduler off for an imported staging copy.

## Staging and database copies

Use `WP_ENVIRONMENT_TYPE=staging`, `MINOMARKT_PRIVATE=true`, a private Tailscale staging route, a separate database and uploads volume, and `docker/compose.staging.yaml` alongside the base definition. Nginx accepts loopback and Tailscale clients only when private mode is enabled. It trusts forwarded addresses only from private proxy networks; keep its port unpublished. The staging must-use guard blocks email and payment gateways, disables Sentry DSN options, and prevents indexing. PHP has normal outbound internet access, including Object Cache Pro license verification. MySQL and Redis stay on the internal backend network. The override replaces platform-added backend networks rather than merging them. The scheduler remains off. Production analytics, newsletter, payment, and mail integrations stay disabled in the staging copy. The imported database still contains customer data and credentials, so access must remain private.

Stream the production database into the separate staging database without saving plaintext dumps. Preserve the source table prefix and authentication keys. Copy uploads to the staging uploads volume. Change site URLs through configuration and use a serialized-data-aware WP-CLI search-replace dry run before applying domain changes. Validate homepage, catalogue, media, login, cart, and checkout independently; a passing `/healthz` endpoint only proves Nginx can reach FPM.

On the existing MariaDB host, WP-CLI export works with PHP shell functions enabled for that process and supported exporter flags such as `--single-transaction --quick --skip-comments`. Its exporter does not accept WP-CLI's rewritten `--no-tablespaces` flag. Remove MariaDB's initial client-only sandbox directive when streaming that dump into a MySQL client; preserve the SQL statements and data. Disable production analytics, search analytics, newsletter, payment, and mail integrations in the staging copy before opening it for review.

For production migration, take a verified encrypted backup first and verify payments, webhooks, email, notifications, and scheduled tasks before switching DNS. Bundling plugins does not activate them on a fresh database. A copied database retains its active theme and plugin configuration. Credentials in an already initialized database are not changed merely by changing the MySQL image environment.

## Git deployments

The `staging` and `release` branches are intended for separate Coolify applications and environments. Automatic deployment hooks select the corresponding branch. Never push directly to `release` from this setup task. The legacy Hostinger workflow is manual and excludes Object Cache Pro, whose container-specific setup is not deployed to that host.

Coolify 4.5.3 runs custom Compose start commands from the checkout root even when Base Directory is `/docker`. Additional Compose files in that command need `docker/` paths, plus an explicit, unique `--project-name` for each application. The staging start command combines `compose.yaml`, `compose.staging.yaml`, and `compose.standalone.yaml`; its loopback port is served over private Tailscale HTTPS. The public Funnel exposes only the signed GitHub webhook route. Pushes deploy code while keeping database and uploads volumes; refreshing staging data is a separate operation.

The prepared release application combines `docker/compose.yaml` and `docker/compose.standalone.yaml`, with its own loopback HTTP port and private Tailscale HTTPS route. Its production environment and runtime license are configured in Coolify. Merge these deployment files into `release` before its first deployment. Production data migration, public URLs, and the live DNS cutover remain separate steps.

## References

- [Official Docker image manifests](https://github.com/docker-library/official-images/tree/master/library)
- [PHP memory limits](https://www.php.net/manual/en/ini.core.php#ini.memory-limit)
- [PHP OPcache settings](https://www.php.net/manual/en/opcache.configuration.php)
- [Coolify Compose deployment](https://coolify.io/docs/applications/builds/docker-compose)
