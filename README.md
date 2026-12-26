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
| `tests/e2e/` | Tests that use the shop in a real browser. Never deployed. |

## Local development

Use macOS or Linux with Make, PHP 8.5, Composer 2, Bun, Docker with Compose v2 and BuildKit, and `mkcert`. The deployment workflow uses Bun 1.5.0. The [Docker guide](docker/README.md) covers HTTPS and the host setup that may require administrator access.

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

To find out why a page is slow, see [Profiling](docker/README.md#profiling).

### Tests in the browser

The tests order, pay and scroll like a customer. They find their dishes and prices in the shop itself, so a new menu or price does not break them.

| Command | Purpose |
| --- | --- |
| `bun run test:e2e` | Everything, on the local site: phone, small phone, computer and iPhone browser. |
| `bun run test:e2e:core` | The short set, about 2 minutes: ordering, paying and the homepage. |
| `bun run test:e2e:live` | A look at <https://minomarkt.nl>, right after a release. It puts one dish in a cart and stops at the checkout. |

Before the first run, install the browsers with `bunx playwright install chromium webkit`. The local site has to run (`make up`) with a production build, and Mollie needs its test key.

What to know:

- The tests check the site that runs now, so the checkout of the running containers. The first lines of a run name its commit.
- They start a second PHP and nginx (`docker/development/e2e/`) and stop them again. Those read the same files and database, but cannot change files, send mail or messages, or reach anything outside except Mollie in test mode. Google is measured there with an invented number, and nothing leaves the computer.
- Every order and cart of a test carries a mark. They are removed after each run, and what a broken run left behind goes at the start of the next one. Only order numbers are skipped.
- A run takes about 8 to 10 minutes. It prints the load of the computer, how many answers of the shop were slow and how often the test browser had stopped drawing. With a load above 60, or answers of more than 10 seconds, a test can run out of time: run it again when it is quieter, and do not give the test more time.
- Start one run at a time. A second run stops the first one.
- `bunx playwright show-report tests/e2e/.output/report` shows what went wrong. That folder stays out of git.
- `old-faults.spec.ts` puts earlier faults back inside the browser and expects the checks to fail. Add a case there with every new check.

Not covered yet: the forms, the account and search. Check those by hand. See [CLAUDE.md](CLAUDE.md) for code conventions and verification guidance.

## Deployment

Every merge to `release` goes to the test site on the VPS by itself ([Docker guide](docker/README.md#the-test-site-on-dokploy)). There are no version tags or GitHub releases.

The live shop is still on Hostinger. The [Hostinger workflow](.github/workflows/deploy-theme.yml) builds and syncs the theme over SSH and only runs by hand: `gh workflow run deploy-theme.yml --ref release`. In order, it:

1. Decides whether the standard plugins must go along. They do when it is started by hand, or when `.wordpress/plugins` differs from the commit in `domains/<domain>/.deployed-revision` (the last deploy that finished) or from the one in the theme's `.release-revision`. Without a `.deployed-revision` no deploy has finished yet, and they always go along.
2. Checks with `deployment/check-content.php` that every page, block, category and photo that the one-time change needs is there. The deploy stops here when something is missing, while the shop is still open. When the change has been done before, there is nothing to check.
3. Saves the database as `~/backups/<domain>/<UTC time>-<commit>.sql.gz` on the server, outside the public folder, and keeps the last five and everything of the last 14 days. The deploy stops here when that fails, before anything has changed.
4. Closes the shop with `wp-content/maintenance.php`. It stays closed until step 6, however long the deploy takes. The screen also empties the LiteSpeed page cache and the PHP code cache, and it tries again every minute.
5. Syncs the theme, the plugins when needed, and the must-use plugins (without Object Cache Pro and without deleting files of the host). Files of earlier builds in `dist/assets` stay for 30 days after they were replaced, because open and stored pages still ask for them (`deployment/old-assets.sh`).
6. Verifies the credentials and the object cache, opens the shop, then tries the homepage, Eten bestellen, the cart and the checkout with a dish in a test cart. No order is placed.

After the first release with the double opt-in, run `wp mino newsletter template` once on the server. It puts the confirmation mail in Brevo and can be run again after a change to that mail. Until then newsletter signups are kept and wait; nobody is added without a click.

Close every wp-admin tab before a release that changes the content of pages: saving an old tab afterwards puts the old content back. `wp mino content upgrade --again --dry-run` shows after the release whether that happened, and without `--dry-run` it repairs it. It does not look at the photos of Winkel and the photos beside the questions of Contact and Catering: run the photo script of the release again for those. That script only fills an empty spot and leaves another photo alone.

When a deploy stops halfway, the shop stays closed on purpose. Run the deploy again, or go back as described below. To open the shop by hand, delete `public_html/.maintenance` on the server.

### Photos

The photos on Home, Winkel, Contact, Catering and Pakketten come from WordPress. An empty photo field means no photo on that spot; the theme has no photos of its own, only logos and drawings.

Every photo is offered as AVIF first, with the normal WebP, JPEG or PNG behind it, through `<picture>` in `views/components/photo.twig`. The server never chooses by the `Accept` header, so a CDN or page cache cannot mix them up. The copies are in `wp-content/uploads/mino-avif`, apart from the files of Smush and LiteSpeed.

After the first release with this, make the copies of the existing photos once on the server:

1. `wp mino photos make --dry-run` counts what is missing and estimates the disk space.
2. `wp mino photos make --seconds=300` works for five minutes. Run it again until it says that all photos are ready. It may be stopped at any moment. At the end of each run it empties the page cache.

New and replaced photos wait in a queue. `wp mino schedule run` makes their copies within five minutes; until then visitors get the normal file. A file whose AVIF would not be smaller keeps the normal file.

To switch AVIF off at once, delete the folder `wp-content/uploads/mino-avif` and empty the page cache. Photos then use the normal files. `wp mino photos make` makes the folder again. Keep AVIF and WebP off in Smush and LiteSpeed, otherwise the same work is done twice.

### Way back

All commands run on your own computer, from this repository. `deployment/` holds the scripts; each one is sent to the server over SSH.

1. Before a release that updates or removes plugins, save the version that is live now: `ssh <server> 'bash -s -- <domain> 1.17' < deployment/keep-version.sh`. It copies the theme, plugins and must-use plugins, and refuses to overwrite an earlier copy. Live plugins can be newer than the ones in this repository.
2. To go back, first cancel a deploy that still runs, then: `ssh <server> 'bash -s -- <domain> 1.17' < deployment/go-back.sh`. It closes the shop, puts the copy back, empties the caches and opens the shop. It needs neither GitHub nor a working new version, and orders made after the release stay. When it stops halfway the shop stays closed; run it again. A cut connection does not stop the work on the server, so a second run refuses while the first one still works.
3. Going back to 1.17 or older also needs Complianz, Gravity Forms with its ACF add-on and FacetWP with its Relevanssi add-on switched on, and the old revision of Cookiebeleid and Privacybeleid, because the old theme does not know their new blocks. A script for that can be given as the third word of step 2; it runs before the shop opens. Entries sent after the release stay in the table `mino_form_entries`, which the old theme does not show.
   Going back to 2.1 ignores the photos and texts that `wp mino content upgrade` put in the pages. When a page was edited in 2.1 after that, 2.1 has dropped those new fields of the edited blocks. Run `wp mino content upgrade --again` after the next deploy: it fills only what is missing and leaves texts and photos of the owner alone. `--dry-run` shows what it would do.
   2.1 finds its pages and dish groups by their first address. When the owner changed the address of a page or a category, first give it the old one back in WordPress, and let the catering button on the homepage point to `/catering/` again. `wp option get mino_former_page_addresses` and `wp option get mino_former_category_addresses` show the old addresses with the number of the page or category. Without this, those pages lose their design and those dishes leave the homepage.
4. Only when the data itself is broken, restore a backup: `ssh <server> 'bash -s -- <domain> <file>.sql.gz' < deployment/restore-database.sh`. **This takes away every order, account and form entry made after that backup.** The script closes the shop, pauses the jobs of WP-CLI, waits until running jobs have ended, and first saves the newest data as `before-restore-<date>.gz`, which no deploy removes. The orders that are gone can be read from that file. When the import stops halfway, run it again: the last lines name the file with the complete newest data, also in `~/backups/<domain>/restores.txt`. To open the shop by hand after a stopped restore, delete both `public_html/.maintenance` and `public_html/wp-content/mu-plugins/0-pause.php`, or the jobs of WP-CLI stay off.
5. Open the menu, cart and checkout.

Without a copy of step 1: in GitHub, open Actions, Deploy Hostinger, Run workflow, after merging a pull request that reverts the change. This sends the theme and plugins of `release`, but it cannot start when the new version crashes WordPress while the shop is closed by the old workflow.

A deploy keeps the last five database backups, and every backup of the last 14 days.

The workflow uses the GitHub Actions secrets `SSH_HOST`, `SSH_USER`, `SSH_PORT`, `SSH_DOMAIN`, `SSH_PRIVATE_KEY` and `SSH_KNOWN_HOSTS`, and the repository variable `HOSTINGER_DEPLOY_HANDOFF`.

Bundled third-party WordPress plugins keep their own licences.

## Licence

Proprietary. All rights reserved. No licence is granted; see [LICENSE](LICENSE).
