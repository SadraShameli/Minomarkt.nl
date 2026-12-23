# Minomarkt.nl

Minomarkt.nl is the website and online ordering storefront for Mino Markt, a Turkish food shop in Alkmaar, Netherlands.

- Browse the menu, including Turkish pizzas (lahmacun) and meal deals.
- Search for dishes and view ingredient and allergen information.
- Choose a pickup time and pay online through WooCommerce checkout.
- Submit catering enquiries.

## Stack

- WordPress and WooCommerce, with a custom theme in the repository root.
- PHP 8.5 and Composer, with Timber rendering Twig templates.
- Bun and Vite for assets, with TypeScript, React and SCSS.
- Docker Compose for local development, with Nginx, MySQL and Redis.

## Project layout

| Path | Purpose |
| --- | --- |
| `functions.php`, `src/` | Theme entry point and application code. Composer maps the `App` namespace to `src/` via PSR-4. |
| `views/`, `woocommerce/` | Twig templates and WooCommerce template overrides. |
| `assets/` | Frontend and admin scripts, styles and static assets. |
| `.wordpress/plugins/`, `.wordpress/mu-plugins/` | Bundled WordPress plugins and must-use plugins. |
| `.wordpress/maintenance.php` | Page WordPress shows with status 503 while the site is being updated. |
| `content/` | Branding and product imagery. |
| `docker/`, `Makefile` | Container configuration and local development commands. |
| `.github/workflows/`, `deployment/` | Deployment workflow and WP-CLI helpers. |
| `docs/` | Architecture and integration notes. |

## Local development

Use macOS or Linux with Make, PHP 8.5, Composer 2, Bun, Docker with Compose v2 and BuildKit, and `mkcert`. The deployment workflow uses Bun 1.4.4. The [Docker guide](docker/README.md) covers HTTPS and the host setup that may require administrator access.

From the repository root, copy the example configuration, start the stack and install dependencies, then start Vite for live reload.

```sh
cp .env.example .env
make install
bun run dev
```

`make install` runs `make up`, installs Composer and Bun dependencies, and builds the theme assets. `make up` sets up the local host and ports through the development Compose wrapper. Open <https://minomarktnl.test/>. Use `make dev-urls` to print the development URLs or `make down` to stop the stack. On a fresh database, set up WordPress and activate the theme and required plugins to serve the storefront.

## Build and checks

| Command | Purpose |
| --- | --- |
| `bun run build` | Build production assets. |
| `bun run lint` | Check formatting, TypeScript lint and SCSS lint. |
| `bun run typecheck` | Run the TypeScript compiler without emitting files. |
| `composer run lint` | Apply PHP and Twig formatting fixes, then run PHPStan. |
| `make lint` | Sort package metadata, apply frontend lint fixes, type-check and run the Composer checks. |

Feature behaviour is checked manually in a browser. See [CLAUDE.md](CLAUDE.md) for code conventions and verification guidance.

## Deployment

The [Hostinger workflow](.github/workflows/deploy-theme.yml) builds and syncs the theme over SSH. It runs on tag pushes or manual dispatch. For tag runs, the tagged commit must be in the history of `release`. The workflow syncs standard plugins on manual runs or when it detects plugin changes. It also syncs must-use plugins, with Object Cache Pro excluded from that sync. The maintenance screen goes to `wp-content/maintenance.php` before maintenance mode starts.

The workflow uses the GitHub Actions secrets `SSH_HOST`, `SSH_USER`, `SSH_PORT`, `SSH_DOMAIN`, `SSH_PRIVATE_KEY` and `SSH_KNOWN_HOSTS`, and the repository variable `HOSTINGER_DEPLOY_HANDOFF`.

Bundled third-party WordPress plugins keep their own licences.

## Licence

Proprietary. All rights reserved. No licence is granted; see [LICENSE](LICENSE).
