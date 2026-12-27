# The Evening of the Switch

**Steps, times and reasons**: [switch-plan.md](../001-nextjs-shop/switch-plan.md) | **Server**: [deployment.md](../../docs/deployment.md) | **Private values**: `evening/evening-private.md` of the private folder

We switch once (C60): until the yes of step 15 the owner can stop for the night, after it there is only forward.

The 24 steps of switch-plan.md under the same numbers, with their commands. Follow it from top to bottom. A step starts only when the one before it is good. Nothing here was run yet: the two rehearsals fill in "Measured" and repair the text.

- **OWNER** marks everything the owner must do or say. The list of all of them is at the end.
- "Lead" is the AI lead. A second reader reads every command before it runs, and keeps the list "Only one shop acts".
- Before each command that changes the old shop, the new server, address records or GitHub, the lead says which step it is, and has the owner's word for it.

## Names

Real values stand only in `evening/evening-private.md` of the private folder. It is one block that sets these names in the shell. Load it in every new window, and never show it on a shared screen.

| Name                          | Holds                                                                                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PRIVATE`                     | The private folder of the move, with the scripts and the invented shop                                                                                                                                        |
| `MOVE`                        | The encrypted place that `real.sh open` makes, with the same scripts and the real copy. Everything made from customer data stays in it                                                                        |
| `OLD_BACKUPS`                 | The folder with the backups on the old server                                                                                                                                                                 |
| `REPO`, `SHOP`                | A clean checkout of exactly `COMMIT`                                                                                                                                                                          |
| `COMMIT`                      | The whole commit that passed all checks                                                                                                                                                                       |
| `APP`                         | The name that Dokploy gave the Compose service of the live shop. Its images, containers, the network to Traefik and the disks begin with it: `$APP-postgres19` holds the databases, `${APP}_media` the photos |
| `BRANCH`                      | The branch of the new shop at GitHub, from which Dokploy builds until step 24                                                                                                                                 |
| `GITHUB_REPO`                 | The repository at GitHub, as `owner/name`                                                                                                                                                                     |
| `SITE`, `STAFF`, `SECOND`     | Host names of the shop, of the staff address and of the owner's second domain                                                                                                                                 |
| `OLD`, `OLD_SITE`, `OLD_MOVE` | SSH name of the old server, the folder of the old site, and a folder outside that site for the five files                                                                                                     |
| `OLD_IP`, `OLD_USER`          | Address of the old server, and the name with which the lead signs in at the old dashboard                                                                                                                     |
| `NEW`, `NEW_IP`, `NEW_IP6`    | SSH name of the new server, and its addresses. `NEW_IP6` is empty when it has none                                                                                                                            |
| `RESOLVERS`                   | Three public name servers of different companies                                                                                                                                                              |
| `OWNER`                       | The address with which the owner signs in                                                                                                                                                                     |
| `OPENS`, `OPENS_UTC`          | The promised hour of opening, in Dutch time as `2027-01-10 11:00` and in UTC as `2027-01-10T10:00:00Z`                                                                                                        |

And these short forms:

```bash
old() { ssh -n "$OLD" "cd '$OLD_SITE' && MINO_MOVE=1 wp $*"; }
inside() { local program=$1; shift; ssh "$NEW" "docker exec -i \$(docker ps --quiet --filter label=com.docker.compose.project=$APP --filter label=com.docker.compose.service=$program) $*"; }
cli() { inside medusa "bash -c 'cd /app/apps/medusa/.medusa/server && bun run cli $*'"; }
unseen() { curl --silent --show-error --max-time 30 --resolve "$SITE:443:$NEW_IP" "$@"; }
ask() { inside database "psql --username=minomarkt --set=ON_ERROR_STOP=1 --tuples-only --no-align --dbname=$1"; }
photos() { ssh "$NEW" "docker volume inspect ${APP}_media > /dev/null && docker run --rm --interactive --volume ${APP}_media:/media --workdir /media --entrypoint bash oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d -c '$*'"; }
move_settings() {
    export MOVE_SIDE=evening MOVE_SHOP_FOLDER="$SHOP" MOVE_ASK_MOLLIE=1 MOVE_PREPARED="${1:-yes}" MOVE_REOPENS_AT="$OPENS_UTC"
    unset MOVE_NOW
    export MOVE_OLDER_FOLDER="$MOVE/copy/older-real" MOVE_UPLOADS_FOLDER="$MOVE/copy/site/wp-content/uploads"
}
here() { docker exec -i "$(docker ps --quiet --filter name=minomarkt-data-move-evening-postgres)" "$@"; }
```

The private file sets the same short forms. **Lay both blocks side by side before each rehearsal: they must be equal, letter for letter.** `photos` looks first that its disk is there, because Docker would otherwise make an empty one without a word.

`cli` starts a command of the shop. `unseen` asks the new server for the shop before the address records point to it. `ask` reads its SQL from what is put into it. `photos` does something on the disk `media` of the new server. `here` does something in the PostgreSQL of the move on this computer.

`move_settings` sets what the scripts of the move ask for. Start it in every new window. **The moment of the copy is never set by hand:** `load` writes it beside the copy, every script takes it from there, and one of an older copy in the window is refused.

### Who `minomarkt` is

`minomarkt` is the owner of both databases on the new server. Every command here that reads, dumps, renames, drops or loads a database works as `minomarkt`, and so does `migrate`. The programs sign in with logins of their own: `site` for the site in `payload`, `medusa` for `medusa` and `worker` in `medusa`. The last part of `migrate`, [database-logins.ts](../../scripts/database-logins.ts), makes them and gives them their rights, at every run: to read and write every row, and for `medusa` also to make tables and to own the tables of the shop's own search list.

| Where this plan works as `minomarkt`                                        | What                                                                             |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `ask`, in steps 13 and 19 and "The first data of the new server"            | Reading                                                                          |
| Step 8                                                                      | `pg_dump` of the prepared databases                                              |
| Step 10                                                                     | `ALTER DATABASE`, `CREATE DATABASE`, `pg_restore` and the `pg_dump` of the check |
| "The first data of the new server", "Stopping for the night", "Cleaning up" | `DROP DATABASE`, `ALTER DATABASE`                                                |

**A loaded database gives the programs no rights.** It is loaded with `--no-owner --no-acl`: everything in it belongs to `minomarkt`, and nobody else may read a row. The logins themselves belong to the server and stay. So after every load `migrate` runs before a program starts. "Deploy" does that by itself; the button "Start" at a container does not. After a load always "Deploy", never "Start". A database that is only renamed keeps its rights.

On this computer `here` also signs in as `minomarkt`. That is another database, with a password of its own, and has nothing to do with the server.

## Rules for the whole evening

1. **From step 4 on: no deploy and no restore of the old shop.** They would open it, and orders after the copy would be lost. Its scripts `go-back.sh` and `restore-database.sh` refuse while the shop is closed for the move, but only the versions that "Before the evening" brings to `release`.
2. The five files go to the old server **once**, in step 1. `close-old.sh` keeps the usual closed page at two places: next to the five files in `state`, and in the folder with the backups of the shop (`backups/<name of the shop>/.closed-for-move`). One of them is enough for `open-old.sh`, and without both it still opens the shop.
3. Nobody repairs a new database by hand. A mistake means: repair the script, and give the command of step 9 again, which begins with empty databases.
4. The times "at most" and "ready by" stop the evening, not the wish to finish.
5. Write down of every step when it started, when it ended and what was seen, in `reports/evening.md` inside the encrypted place.
6. A script is repaired in `PRIVATE`, never in `MOVE`. Then `bash "$PRIVATE/real.sh" open` brings it into the open place; it leaves data, decisions and results there alone.
7. **After step 10 is green, never start `write/run.ts`, `export/run.ts` or `rehearse.ts` again in `MOVE`.** They replace what the comparison of this evening was made from.
8. On a real copy a script prints only counts, steps and its own sentences. Everything else stands in `reports/logs/`, inside the encrypted place. Read it there, and never put a line of it in a message or a chat.
9. **From step 8 until step 10 has loaded the new server: never stop Docker, never restart this computer.** The databases of the copy stand in its memory. `bun write/databases.ts save` keeps them in between, inside the place.
10. The privacy and cookie texts go along with the pages, from `write/legal`. That happens once: afterwards the owner edits them in Payload, and no release writes them again (C57). A last change before the evening is made in `PRIVATE/write/legal`.
11. **On the new server, after a load: "Deploy", never "Start"** (see "Who `minomarkt` is"). And never "Deploy with Fresh Volumes": it leaves the databases and photos alone, but empties Redis, with everybody's sign-in and the work that waits there.

## The copy of the live shop

For the early run, both rehearsals and the evening it is the same. **OWNER says yes before each first command**, because it reads the live shop. On the old server it only reads: nothing is written, left behind, started or closed there.

```bash
bash "$PRIVATE/real.sh" open
cd "$MOVE"
bash real.sh fetch
```

| Part of `fetch` | What it does on the old server                                                                                                   | What comes here                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `database`      | `wp db export -` with `--single-transaction`: no table is locked, and no file is made there                                      | `copy/real/old-shop.sql.gz`, and the moment at which it began in `copy/real/moment`                         |
| `keys`          | `wp config list` of the eight keys and salts and the start of the table names. Its database password and other keys are not read | `copy/real/keys.json`                                                                                       |
| `site`          | `rsync` reads the program: WordPress, plugins, theme, languages. Never `wp-config.php`                                           | `copy/site`                                                                                                 |
| `photos`        | `rsync` reads `uploads`, without smaller copies and logs                                                                         | `copy/site/wp-content/uploads`                                                                              |
| `older`         | `rsync` reads the backups                                                                                                        | Only the prices of dishes and choices, in `copy/older-real`. The backups themselves are thrown away at once |

- **On the way** everything goes through SSH. **Here** it stands in one encrypted image (AES-256) that only this account can open; its key is in the keychain and in no file. It is left out of Time Machine and of the search of this computer. The databases of the move run only on `127.0.0.1`.
- **The loader** `bun copy/shop.ts load` puts the copy in a database of its own, with the keys of the old shop, and stops when a locked key does not open. In that copy no mail, no call to the outside and no job can start: the program runs in a sandbox that reaches this computer only. The one exception is the question to Mollie, only reading, and only with `MOVE_ASK_MOLLIE=1`.
- **After work** `bash "$PRIVATE/real.sh" close`. It keeps the databases inside the place, removes them from Docker and locks the image. After `open`: `bun copy/shop.ts load`, `bun write/databases.ts up` and `bun write/databases.ts back`.
- **After use** `bash "$PRIVATE/real.sh" throw-away`: the image, its key, the databases and their volumes, in one command. It ends with "Nothing is left". After the early run and after each rehearsal, as soon as the report is read; the copy of the evening when the owner says that the switch is done (see "Cleaning up").
- `bash "$PRIVATE/real.sh" look` says what still exists.

**One command from copy to comparison**, with the time of each step. The early run and both rehearsals use it whole, and the evening too:

```bash
cd "$MOVE"
move_settings
bun rehearse.ts
```

It ends with `GREEN in <minutes>`, or with `RED at "<step>"` and the first faults without addresses and long numbers. Everything that was said stands in `reports/rehearsals/<moment>/`, inside the encrypted place, with `times.json`. `move_settings none` only in the very first run, when there is no prepared shop yet; every later run first loads that shop as in step 8.

It begins with numbers only: how many old cases this copy holds, such as orders with a deleted coupon or points of an erased customer. `--from=<step>` goes on after a repair: `databases`, `load`, `what this copy holds`, `every field is known`, `export`, `mollie`, `move`, `languages`, `search`, `compare`. After a stop in `languages` go on from `move`, not from `languages`: the words may stand there half. It ends with `Good from "<step>" on`. **Only a whole run ends with `GREEN`, and only that proves anything.**

### The languages are a part of the run

The old shop has only Dutch, so the other seven languages come from lists next to the scripts. The lists stand in `write/languages` of the private folder. `rehearse.ts` puts them in by itself, before the comparison. Nobody starts a part of it by hand at night. This is the order:

| #   | What                                                                                                                      | Why there                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1   | `write/databases.ts templates`: Medusa and Payload. After a new migration of Payload alone, `templates payload` is enough | The writers need the tables of `COMMIT`. `rehearse.ts` always makes both, as its first step                         |
| 2   | Everything Dutch: copy, exports, Mollie, writers                                                                          | The words are found by their Dutch text, so that must be there                                                      |
| 3   | `put-medusa`: dishes, categories, tags, choices, packages and their addresses                                             | Needs the seven languages that Medusa's own migration makes                                                         |
| 4   | `put-payload`: menus, pages, articles, questions, photos, footer                                                          | Reads each record back, and stops when another language changed                                                     |
| 5   | `put-quotes`: the line under a review                                                                                     |                                                                                                                     |
| 6   | `put-menu-designs`: the owner's own headlines in the menus                                                                |                                                                                                                     |
| 7   | The search lists are filled again                                                                                         | Proves that each language can be filled. The lists themselves are made again on the server, see step 14             |
| 8   | The comparison, `languages` included                                                                                      | **Red** when a word or address of a list is missing in a language, or when anything Dutch changed after the writers |

1 is the step `databases` of `rehearse.ts`, 3 to 6 are the step `languages`, 7 is `search` and 8 is `compare`.

**Yellow is not red.** What no list knows stays Dutch and is counted: a dish or page that is newer than the lists. **One new Dutch sentence keeps its whole page Dutch in all seven languages.** `rehearse.ts` shows these numbers as lines with `COUNT YELLOW` behind `compare`, and the names stand in `reports/languages.json`, inside the encrypted place. Read them in each rehearsal and put what is missing in the lists before the evening. A better translation is typed in a list too, not in the prepared shop: the next run would lose it there.

**Nobody else works on this computer** while a real copy is loaded: no other agent, no other shop in Docker, no large program. The old shop stands in the computer's memory (up to 2 GB, for a while twice) with PHP beside it (up to 2 GB). Look with `docker ps`: only containers whose name starts with `minomarkt-data-move-`, and none of the invented shop.

`MOVE_SIDE` is `real` or `evening` on a real copy; any other is refused. `throw-away` names what it cannot remove, see "Cleaning up" at the end.

**Prices of 30 days.** The backups on the old server go back about two weeks, and a "was" price needs 30 days. `bun "$PRIVATE/prices.ts"` reads what every visitor sees: the list of dishes and each dish page, at most three at a time. It keeps one dated file with numbers, names, prices, offers and the prices of choices, and nothing of a customer. The lead runs it every day until the evening. `open` takes the files along, and the move reads them next to the backups. Its report names each dish that no page showed because it was hidden or off.

## Before the evening

All of "Before the evening" in switch-plan.md is done. In particular these, because a step below depends on them:

| What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Good when                                                                                                                              | Done by                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **The keys of the move are those of the new server.** In `write/.env-evening`: `SETTINGS_KEY`, `MFA_ENCRYPTION_KEY`, `JWT_SECRET`, `COOKIE_SECRET`, `ALTCHA_SECRET`, `PAYLOAD_SECRET` and `MEDUSA_PUBLISHABLE_KEY` as in Dokploy. Made keys of the script itself make every taken-over key and second step unreadable                                                                                                                                                                                                           | In the rehearsal, after step 13: no key is unreadable on "Status", and somebody signs in with the second step of before                | Lead                                                             |
| **`PERSON_KEY` in Dokploy is the key of the old shop**, as export 01 gives it (`data.environment`). Without it no refusal counts any more                                                                                                                                                                                                                                                                                                                                                                                       | The hash of a known refusal is equal in both shops (`compare 12`)                                                                      | Lead                                                             |
| **The lists of the languages know every dish and page of the live shop.** The run of the day before says what is new since then                                                                                                                                                                                                                                                                                                                                                                                                 | The lines `COUNT YELLOW` of that run name only what somebody looked at and leaves Dutch                                                | Lead                                                             |
| **The short forms in the private file are those of this plan**, and every name of the table "Names" is set there, `SECOND` too                                                                                                                                                                                                                                                                                                                                                                                                  | Both blocks are equal, and `echo` of each name says something; only `NEW_IP6` may be empty                                             | Lead, before the early run                                       |
| `write/.env-evening`, inside the encrypted place, names `SHOP` as `MOVE_SHOP_FOLDER`. `MOVE_SHOP_FOLDER` in the window wins from the one in the file. The file is made by the first `bun write/databases.ts up`, with keys of its own: **replace them (the row above) before the first run**. In `SHOP` first: `bun install --frozen-lockfile` and `bun run make-files`. The day before the evening the templates are made from `COMMIT`: `move_settings`, `bun write/databases.ts up`, then `bun write/databases.ts templates` | Both end without an error, and `bun write/databases.ts ask "select datname from pg_database"` names `empty_medusa` and `empty_payload` | Lead                                                             |
| The address records were read, and the exact commands of step 16 and their order stand in the private file. A record of the kind `ALIAS` or `CNAME` at the same name may have to go before an `A` is accepted                                                                                                                                                                                                                                                                                                                   | Read days before. No rehearsal changes them                                                                                            | Lead                                                             |
| All photos of the old shop were moved once: `write/photos` is filled, and stands on the disk `media` of the new server. Never empty `write/photos`                                                                                                                                                                                                                                                                                                                                                                              | A run copies only new ones                                                                                                             | Lead                                                             |
| Prices of the last 30 days are kept: from the backups (`fetch older`) and each day from the pages (`prices.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                 | The oldest in `copy/older-real` is more than 30 days old, or `write/decisions.json` says why not                                       | Lead                                                             |
| **The new server has room**, because it also runs other projects of the owner: 10 GB of memory, room for a build beside it, and 20 GB of disk that are free. A place `test` shares no image, network or disk with the live shop, only the memory, so it is stopped before `live` starts                                                                                                                                                                                                                                         | `ssh -n "$NEW" 'free -g; df -h /'`. Cleaning that disk is the owner's word, because it touches the other projects                      | Lead; **OWNER** for cleaning                                     |
| **The Compose service of the live shop stands in Dokploy**, by [deployment.md](../../docs/deployment.md): `BRANCH`, the field "Command" with its four steps (see step 13), all settings also in the owner's store, and **"Auto Deploy" off**. "Isolated Deployments" is not needed. It is done before the early run, because its first deploy is an empty shop until data is in: see "The first data of the new server" below                                                                                                  | The second "Deploy", in the mode `test` and with data, is green. After the last rehearsal the same with `COMMIT`                       | Lead                                                             |
| **The network and both disks are made by hand, once**, before the first deploy: see "By hand on the new server" below. Without one of them Compose stops before it does anything                                                                                                                                                                                                                                                                                                                                                | The three looks there are good                                                                                                         | Lead                                                             |
| **The logins `site` and `medusa` have passwords in Dokploy**: `SITE_DATABASE_PASSWORD` and `MEDUSA_DATABASE_PASSWORD`, each `openssl rand -hex 32`, also in the owner's store. Without them the deploy stops                                                                                                                                                                                                                                                                                                                    | In a rehearsal, after a load and "Deploy": the query on rights in step 13 is good                                                      | Lead                                                             |
| **The search list can be filled again on loaded databases.** Medusa then makes a new table and drops an old one, which came in with the load. `migrate` gives such tables to `medusa`, or step 14 would fail and `refresh-search` every night after it                                                                                                                                                                                                                                                                          | In a rehearsal on the server: `cli "search rebuild ..."` of step 14 is good **twice**, one after the other                             | Lead                                                             |
| **`live` was practised once on the new server, with invented data and the keys of test accounts**, search at Algolia included. Going from `test` to `live` makes all nine search lists new, and `migrate` puts their settings at Algolia. The rehearsals stay in `test`, so they cannot show this                                                                                                                                                                                                                               | One "Deploy" right after `SHOP_MODE` went from `test` to `live` is green, and `cli "search rebuild ..."` after it                      | Lead; **OWNER** for a test application at Algolia                |
| **No migration comes after `COMMIT`.** Several of today take tables or columns away, in Payload and in Medusa. A program that is older than them cannot work on these databases, so from the first deploy on there is no older version to go back to. A fault is repaired forward                                                                                                                                                                                                                                               | `git -C "$REPO" diff --stat "$COMMIT" "origin/$BRANCH"` says nothing                                                                   | Lead                                                             |
| **The certificate is brought by hand**, before the first deploy, because Traefik can ask for one itself only when the address leads to the new server already: see "The certificate" below. Without it steps 14 and 16 stop                                                                                                                                                                                                                                                                                                     | The look there is good for all four names, also on the day before the evening, and it is less than 60 days old on the evening          | Lead; **OWNER** says yes to using the key of the address records |
| **Every address of the shop's domain and of the second domain has https.** From step 16 on the shop tells each browser to use only https, for two years and for all names below these domains. **That cannot be taken back.** For the shop's domain the lead looked: `www` is the only other web address, and it has https                                                                                                                                                                                                      | The list of address records of **both** domains names no other web address without https                                               | Lead                                                             |
| The day before: a whole new copy, `bash real.sh fetch`, and a green `bun rehearse.ts` on it. So on the evening only the database, new photos and small changes have to come                                                                                                                                                                                                                                                                                                                                                     | `GREEN`, and the time of each step is written down                                                                                     | Lead, on the owner's yes for that copy                           |
| **A small pull request to `release`, some days before**: it brings `go-back.sh` and `restore-database.sh` of `COMMIT` to the old server, which refuse while the shop is closed for the move. It is a real deploy of the old shop. See "The small pull request" below                                                                                                                                                                                                                                                            | Both files on the server name "closed for the move"                                                                                    | Lead; **OWNER** says yes to the merge and its hour               |
| **Traefik on the new server is 3.8.3 or newer**, the version for which the shop's labels are written. A version that does not know a label leaves the whole program out, so the shop gets no address. Before 3.3.6 `/../` and double slashes can lead past the closed paths of the staff address                                                                                                                                                                                                                                | `ssh -n "$NEW" 'docker exec dokploy-traefik traefik version'`                                                                          | Lead                                                             |
| **Dokploy's copies work on the live place itself**: started by hand once, for both databases and the photos                                                                                                                                                                                                                                                                                                                                                                                                                     | Tabs "Backups" and "Volume Backups": each last run is good, and the files are there                                                    | Lead                                                             |
| Dokploy's notifications to Telegram are on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A copy that was started by hand gives a message                                                                                        | **OWNER**, once                                                  |
| `BRANCH` at GitHub stands on `COMMIT`, and nobody pushes to it any more until step 24                                                                                                                                                                                                                                                                                                                                                                                                                                           | `git ls-remote origin "$BRANCH"` names `COMMIT`                                                                                        | Lead                                                             |
| The time of a whole build on the new server is known. Dokploy's own daily cleaning can throw the kept layers away just before the evening, so count on a whole one in step 13                                                                                                                                                                                                                                                                                                                                                   | Measured in both rehearsals, with the other projects of the server still answering                                                     | Lead                                                             |
| Staff know: nobody works in the old dashboard after 20:45, and all tabs of it are closed                                                                                                                                                                                                                                                                                                                                                                                                                                        | Said                                                                                                                                   | **OWNER**                                                        |
| The owner is signed in at Google Merchant Center, GitHub and the staff address in the browser that is used on the evening                                                                                                                                                                                                                                                                                                                                                                                                       | Each page opens without a password                                                                                                     | **OWNER**, once, before the evening                              |
| **Google goes over without the owner.** Export 01 has to read today's connection inside the old shop, and writer 01 has to lock it again with the new `SETTINGS_KEY`; both are private and were not looked at when this was written. See "The connection with Google" below                                                                                                                                                                                                                                                     | "Status" in the prepared shop shows all four permissions as working                                                                    | Lead                                                             |
| **`google.measurementSecret` is filled in**, in the prepared shop: Instellingen, Google, "Geheim voor metingen". The old shop does not have it, so the move cannot bring it; the move does take it over from the prepared shop. It exists at Google Analytics already, at the web stream under "Measurement Protocol API secrets". Without it `order_placed` and `purchase` are not counted, and they cannot be made up for later                                                                                               | Looked at again in step 14, **before the first order**: the field says that it is filled in                                            | Lead                                                             |
| The hour that visitors read (`OPENS`) is chosen. Planned opening is 09:45, and 11:15 is the latest of the plan, so best not earlier than 11:15                                                                                                                                                                                                                                                                                                                                                                                  | In writing                                                                                                                             | **OWNER**                                                        |

### By hand on the new server

Once, before the first deploy, with the owner's word. The names are those of `docker-compose.production.yml`, and [deployment.md](../../docs/deployment.md#set-up) has the same four lines:

```bash
ssh "$NEW" bash -e <<EOF
docker network create --attachable $APP
docker network connect $APP dokploy-traefik
docker volume create $APP-postgres19
docker volume create ${APP}_media
EOF
```

In Dokploy: the two passwords `SITE_DATABASE_PASSWORD` and `MEDUSA_DATABASE_PASSWORD` under "Environment", and under "Advanced", "Command", the command of four steps from [deployment.md](../../docs/deployment.md#set-up), with the value of `APP` at `<app>`.

Then look. The first line must name `dokploy-traefik`, the other two the disks:

```bash
ssh -n "$NEW" "docker network inspect $APP --format '{{range .Containers}}{{.Name}} {{end}}'"
ssh -n "$NEW" "docker volume inspect $APP-postgres19 --format '{{.Name}}'"
ssh -n "$NEW" "docker volume inspect ${APP}_media --format '{{.Name}}'"
```

Look at the first line again after each update of Traefik or Dokploy. The photos go on their disk only after the first deploy, which gives that disk its owner.

### The certificate

One certificate for the shop's address, `www` in front of it and the second domain, made with lego through the address records, and pasted in Dokploy. How: [Certificates before the address records change](../../docs/deployment.md#certificates-before-the-address-records-change). The staff address is in it only when it does not lead to the new server from the start.

| When                                          | What                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Before the first deploy                       | **OWNER says yes** to using the key. Make it, add it in Dokploy, and look as below          |
| On the evening it would be older than 60 days | Make a new one some days before the evening, add it and look again. It is valid for 90 days |
| The day before the evening, and in step 1     | Look again, for all four names                                                              |
| After the evening                             | It goes away again: "Cleaning up"                                                           |

This asks the new server itself, also while the address records still lead to the old one:

```bash
for name in "$SITE" "www.$SITE" "$SECOND" "$STAFF"; do
    printf '%s: ' "$name"
    curl --silent --output /dev/null --write-out '%{ssl_verify_result} %{http_code}\n' --resolve "$name:443:$NEW_IP" "https://$name/"
    openssl s_client -connect "$NEW_IP:443" -servername "$name" < /dev/null 2> /dev/null | openssl x509 -noout -issuer -enddate
done
```

- **Good:** each name says `0` first. After the first deploy the number behind it is `200` for the shop, a redirect for `www` and the second domain, and `404` for the staff address, which opens only at `/app`. The issuer is Let's Encrypt, and the last day lies after the evening.
- **`000`, or an issuer `TRAEFIK DEFAULT CERT`:** the certificate is not there for that name. Look in Dokploy under "Certificates" that the whole `.crt` and the whole `.key` were pasted, and in Traefik's log.

### The first data of the new server

Once, after the early run of the move is green on this computer. In this order:

1. "Deploy". It makes empty databases with their tables. The shop starts, and has no pages yet.
2. "Stop" at `web`, `worker`, `medusa` and `render` under "Containers". `database` and `redis` stay on.
3. The empty databases go. **Only here, and only when both are empty**, so look first: `ask medusa <<<'SELECT count(*) FROM "order"'` says `0`.

    ```bash
    inside database 'psql --username=minomarkt --dbname=postgres --set=ON_ERROR_STOP=1' <<'SQL'
    DROP DATABASE medusa;
    DROP DATABASE payload;
    SQL
    ```

4. The result of the run goes in with the commands of step 10, from `CREATE DATABASE` up to and including the comparison of the rows and photos.
5. "Deploy" again. `migrate` gives the programs their rights on the loaded databases. `https://$STAFF/app` opens. This is the first prepared shop.
6. Once the key of Algolia is in: `cli "search rebuild --person $OWNER --confirm"`. The lists of `test` were made on this computer, where Algolia cannot be reached, so they get their settings there only now.

Every later run finds a prepared shop. Then steps 8 to 13 count as they stand, with one "Deploy", which must be green. Step 12 stays out: a rehearsal stays in `test`.

### The connection with Google

Read on 27 December 2026, in the old shop and in Google's console: customers sign in, and the shop reads its own services, through **one and the same Google client**. Today's lasting token has all four permissions of the new shop: business profile, Analytics, Search Console and Merchant Center. A lasting token belongs to the client and the account, not to an address to return to. So the new shop can go on with it, and the owner does not connect again.

| What                               | From the old shop                                                                           | To the group `google`                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Client for the shop's own services | `google_oauth_client_id`, `google_oauth_client_secret`                                      | `clientId`, key `clientSecret`                 |
| Client for customers               | `nsl_google`, with its secret unlocked by the old shop itself                               | `customerClientId`, key `customerClientSecret` |
| Lasting token                      | `mino_google_oauth_connection`, unlocked by the old shop itself                             | Key `refreshToken`                             |
| Permissions                        | The scopes that stand with it, only the four that the new shop knows                        | `permissions.given`                            |
| Mark of the client                 | Not taken over: made in the new shop with `fingerprintOfClient`, in the place where it runs | `permissions.fingerprint`                      |

- **The mark holds the staff address.** With the mark of another place the connection counts as ended. So the writer makes it again in every run, also when the row comes from the prepared shop.
- **Nobody withdraws the token**, not on the evening and not afterwards: both shops use the same one, so "withdrawn" for the old shop also ends the new one.
- **Address to return to for customers:** `/account/google/` on the shop's address was added at the client on 27 December 2026. Those of the old shop go when everything is cleaned up. The one on `localhost`, for trying it out, can go before the evening.
- **Address to return to for staff:** `/admin/shop/google/callback` on the staff address is not there yet. It is needed only when somebody presses "Verbind Google" again. The lead adds it before the evening, so that this always works.
- **Not tried yet:** the new shop has not used the token, because the old shop needs it. The rehearsal proves it. If Google refuses it there, the owner connects once more in the prepared shop.
- **Customers' sign-in was not tried with the real Google either.** Do it on the place `test` of the new server, whose own `/account/google/` has to be added at the client first: a new customer; the same one again; connect Google to an existing account and disconnect it; an address with an unconfirmed account; close Google's window halfway; go back; use one return address twice.

### The small pull request

Some days before, **not at lunch or dinner time**: the two scripts are a part of the old shop, so this merge is a real deploy and closes the shop for some minutes. They stand ready in `evening/release/` of the private folder.

```bash
git -C "$REPO" fetch origin
git -C "$REPO" worktree add -b keep-closed-for-move "$PRIVATE/evening/keep-closed" origin/release
cd "$PRIVATE/evening/keep-closed"
cp "$PRIVATE"/evening/release/{go-back,restore-database}.sh deployment/
git add deployment/go-back.sh deployment/restore-database.sh
git diff --cached --stat
git commit --message 'fix(deployment): keep the old shop closed while it is closed for the move'
git push origin keep-closed-for-move
gh pr create --repo "$GITHUB_REPO" --base release --head keep-closed-for-move --title 'fix(deployment): keep the old shop closed while it is closed for the move' --body 'Two checks for the evening of the switch. This deploys the shop.'
```

The diff shows two files with four new lines each, and nothing else. **OWNER says yes to the merge and its hour.** Then:

```bash
gh pr merge keep-closed-for-move --repo "$GITHUB_REPO" --merge
sleep 15
gh run watch --repo "$GITHUB_REPO" "$(gh run list --repo "$GITHUB_REPO" --workflow deploy-theme.yml --limit 1 --json databaseId --jq '.[0].databaseId')"
ssh -n "$OLD" "grep -c 'closed for the move' '$OLD_SITE'/wp-content/themes/minomarkt/deployment/go-back.sh '$OLD_SITE'/wp-content/themes/minomarkt/deployment/restore-database.sh"
```

- **Good:** the deploy is green, the shop is open, and neither number is `0`. Then `git -C "$REPO" worktree remove "$PRIVATE/evening/keep-closed"`.
- **When it fails:** as with every deploy of the old shop, by the `README.md` on `release`. Without this pull request rule 1 is the only guard on the evening.

## A. The old shop closes

### 1. Last look

Planned 20:30 | at most 15 min | ready by 20:45 | measured: – | decides: **OWNER**

```bash
bash "$PRIVATE/real.sh" open
git -C "$REPO" fetch origin
git -C "$REPO" log --oneline 156c3785..origin/release
git -C "$REPO" ls-remote origin "$BRANCH"
gh run list --repo "$GITHUB_REPO" --workflow deploy-theme.yml --limit 3
ssh -n "$OLD" "df -h ~ && mkdir -p '$OLD_MOVE' && ls -A '$OLD_MOVE'"
ssh -n "$NEW" 'df -h / && docker ps --format "{{.Names}} {{.Status}}"'
ssh -n "$NEW" "docker network inspect $APP --format '{{range .Containers}}{{.Name}} {{end}}'"
```

Then the look of "The certificate", for all four names, and the five files, only when `OLD_MOVE` is empty:

```bash
cd "$MOVE/evening"
rsync -a close-old.sh open-old.sh closed-page.php pause.php fingerprint.php "$OLD:$OLD_MOVE/"
```

Read how the server's list of jobs starts WP-CLI (`ssh -n "$OLD" 'crontab -l'`, or the hosting's panel). Closing waits for every command that starts `wp`, a versioned `wp-cli` or `wp-cron.php`. When another program stands there, step 4 gets `JOB_PROGRAM='<a part of that command>'` in front of `bash`.

- **Good:** every merge in that list was taken over in the new shop. `BRANCH` stands on `COMMIT`. No deploy runs, and "Auto Deploy" is off in Dokploy. `dokploy-traefik` stands in the network of the shop, and the certificate is good for all four names. Both disks have room for twice the databases. Dokploy's last copies of both databases and the photos are good. The page "Status" of the prepared shop asks for nothing. Everybody who is needed answers.
- **OWNER says "go"**, in writing, and whether step 11 and 15 may go on without waking them when everything is green.
- **When it fails:** another evening. Nothing has changed.

### 2. The old deploy loses its start by a push

Planned 20:45 | at most 10 min | ready by 20:55 | measured: – | decides: **OWNER**

```bash
git -C "$REPO" worktree add -b evening-no-push "$PRIVATE/evening/no-push" origin/release
```

In `.github/workflows/deploy-theme.yml` of that folder, take out `push:` with everything below it, up to `concurrency:`. `workflow_dispatch:` stays. Then:

```bash
cd "$PRIVATE/evening/no-push"
git diff --stat
git add .github/workflows/deploy-theme.yml
git commit --message 'ci: start the old deploy only by hand'
git push origin evening-no-push
gh pr create --repo "$GITHUB_REPO" --base release --head evening-no-push --title 'ci: start the old deploy only by hand' --body 'The evening of the switch, step 2.'
```

- **OWNER says yes to this merge.** Then `gh pr merge evening-no-push --repo "$GITHUB_REPO" --merge`. Write its merge commit down: stopping for the night turns it back.

```bash
git fetch origin release
git show origin/release:.github/workflows/deploy-theme.yml | sed -n '/^on:/,/^concurrency:/p'
gh run list --repo "$GITHUB_REPO" --workflow deploy-theme.yml --limit 3
```

- **Good:** only `workflow_dispatch:` stands between `on:` and `concurrency:`, the pull request changed one file, and no deploy started. Then `git -C "$REPO" worktree remove "$PRIVATE/evening/no-push"`.
- **When it fails:** another evening. Turn the merge back, as in "Stopping for the night".

### 3. The evening report

Planned 21:00 | at most 10 min | ready by 21:10 | measured: – | decides: lead

- **Good:** the report of today stands in every chat that gets it. **OWNER** or staff say so, because the lead does not read those chats.
- **When it fails:** start it once with `old mino digest evening`. Still nothing: go on, and note it. The figures stay in the shop.

### 4. Ordering closes

Planned 21:10 | at most 5 min | ready by 21:15 | measured: – | decides: **OWNER**

- **OWNER says "close".**

```bash
ssh "$OLD" "bash '$OLD_MOVE/close-old.sh' '$OLD_SITE' '$OPENS'"
```

It puts the closed page up at once and then waits for visits and jobs to end, which is already step 5. So **at the same time, in a second window**:

```bash
cd "$MOVE" && bun evening/look.ts "https://$SITE" "${OPENS#* }"
```

`close-old.sh` makes the first visit itself, which empties the page cache, and stops when that visit does not get 503. This look checks all addresses.

- **Good:** `GREEN: 24 addresses give 503`. Open the shop on a phone too: it says that ordering opens again at the hour of `OPENS`.
- **Another hour:** run the closing again with it, which is allowed. An hour that does not exist or is over is refused, and nothing changes.
- **Cut off halfway:** the script says where it stopped: still open, closed or not, or closed. Run it again; it goes on where it was.
- **When it fails:** `ssh "$OLD" "bash '$OLD_MOVE/open-old.sh' '$OLD_SITE'"`, and another evening. When that says that it did not close this shop, see "The old shop does not open" below.

### 5. The old shop stands still

Planned 21:15 | at most 20 min | ready by 21:35 | measured: – | decides: lead

`close-old.sh` of step 4 ends with "No job runs any more". Then two looks:

```bash
look() { ssh -n "$OLD" "wp --path='$OLD_SITE' eval-file '$OLD_MOVE/fingerprint.php' --skip-wordpress"; }
look > "$MOVE/evening/out/first.txt"; sleep 300; look > "$MOVE/evening/out/second.txt"
wc -l "$MOVE"/evening/out/{first,second}.txt
diff "$MOVE"/evening/out/{first,second}.txt && echo 'STANDS STILL'
```

- **Good:** `STANDS STILL`, both files have as many lines as the database has tables, and none says `missing`.
- **When it fails:** `diff` names the table. Look with `ssh -n "$OLD" 'ps -u $(id -u) -o pid,etime,args'` for what still runs, wait for it or stop it, and look again. "A job does not end" from `close-old.sh` means the same: it names the job, and the shop stays closed. Stop that job and run it again. Not still at 21:35: open the old shop, another evening.
- From here on **the old shop sends, takes and prints nothing**.

### 6. Every unpaid order is asked at Mollie

Planned 21:35 | at most 20 min | ready by 21:55 | measured: – | decides: lead

The question needs the list of unpaid orders, and that comes from the copy. So the order is: **the first block of step 7, then this step, then the rest of step 7**. Together they take at most 50 minutes. With that copy loaded:

```bash
cd "$MOVE"
move_settings
bun export/run.ts 01 09 10 unpaid > evening/out/unpaid.log 2>&1 && echo ASKED
bun -e 'const { report: { payments }, data } = await Bun.file("export/out/unpaid.json").json(); console.log({ asked: payments.read, answered: payments.written, skipped: payments.skipped.length, named: payments.notes.length }, Object.values(data.payments).reduce((all, { state }) => ({ ...all, [state]: (all[state] ?? 0) + 1 }), {}))'
```

`unpaid` always runs after the others. On a real copy every script stops at once when a setting is missing or wrong, and names all of them in one list.

- **Good:** `ASKED`; `asked` is `answered` plus `skipped`; every one that was skipped "has no payment at Mollie" (in `unpaid.json`). It only reads (`GET`). The answers stand next to the copy, never in the old shop. Step 9 asks once more, so its answers are the ones that count.
- **An order without an answer** is asked three times and then named. It moves as "waiting for payment"; when its hold is over it becomes "payment expired", and when its pickup time has passed "cancelled". Step 19 asks about each of them again.
- **When it fails:** read `evening/out/unpaid.log`. When Mollie refuses the key, look at the key first. A payment that Mollie does not know is named and counts as expired; it stops nothing.

## B. The data moves

### 7. The last copy

Planned 21:55 | at most 30 min | ready by 22:25 | measured: – | decides: lead

The database, at once after step 5, and before step 6. Look with `docker ps` that nobody else works on this computer.

```bash
cd "$MOVE"
bash real.sh fetch database keys site
bun copy/shop.ts load > evening/out/load.log 2>&1; tail -n 1 evening/out/load.log
```

Then **the count before the first export**. It only reads the copy and prints numbers:

```bash
bun copy/shop.ts wp eval-file "$MOVE/export/count.php"
```

Each number is about that of the last rehearsal. A case that was never there before is looked at before step 9.

Then step 6, and beside it the photos that are new since yesterday:

```bash
bash real.sh fetch photos older
```

Compare the copy with the old shop:

```bash
ssh "$OLD" "MINO_MOVE=1 wp --path='$OLD_SITE' eval-file -" < evening/newest.php
bun copy/shop.ts wp eval-file "$MOVE/evening/newest.php"
```

- **Good:** `Loaded the real copy`, with all locked keys open, and both commands print the same line: number of orders, newest order and number of customers.
- **When it fails:** "Missing" or "cannot be opened" in `load.log`: `fetch keys site` again and load again. A copy that is not complete: fetch and load again, once. Still wrong at 22:25: open the old shop, another evening.

### 8. New databases, and what was prepared

Planned 22:25 | at most 15 min | ready by 05:05 | measured: – | decides: lead

1. In Dokploy, tab "Containers" of the prepared shop: "Stop" at `web`, `worker`, `medusa` and `render`, in that order. Do not start them again there: step 13 removes stopped containers and makes new ones, so no page and no setting of `test` stays behind. `database` and `redis` stay on. **From here on nobody presses "Start"**: the next start is the "Deploy" of step 13. **Not the "Stop" of the whole service**, which stops the databases too.
2. Take the prepared databases from the server. **Never `write/databases.ts keep`**: that keeps the last run on this computer, without what staff and owner did.

```bash
cd "$MOVE"
move_settings
for name in medusa payload; do
    inside database "pg_dump --username=minomarkt --format=custom $name" > "evening/out/prepared-$name.dump"
done
bun write/databases.ts up
here psql --username=minomarkt --dbname=postgres --set=ON_ERROR_STOP=1 <<'SQL'
DROP DATABASE IF EXISTS prepared_medusa WITH (FORCE);
CREATE DATABASE prepared_medusa;
SQL
here pg_restore --username=minomarkt --no-owner --no-acl --dbname=prepared_medusa --exit-on-error < evening/out/prepared-medusa.dump
bun write/databases.ts ask 'select (select count(*) from staff_member where removed_at is null), (select count(*) from provider_identity), (select count(*) from setting)' prepared_medusa
```

New databases from the template are made by step 9 itself, each time it starts, in the mode `test`, with all jobs stopped, ordering off and the hour of opening. It takes over what was prepared from `prepared_medusa`.

- **Good:** the numbers are those of the prepared shop, and staff are not zero.
- **When it fails:** start step 8 again. On the server nothing was deleted.

### 9. The move

Planned 22:40 | at most 90 min | ready by 06:35 | measured: – | decides: lead

```bash
cd "$MOVE"
move_settings
bun rehearse.ts
```

This one command does steps 9 and 10: it loads the copy once more, counts the old cases, looks that every table, option and field is known, exports everything again from the one copy, asks Mollie, moves, puts the seven other languages in, fills the search lists and compares. It says per step whether it was good and how long it took. The last writer is `old-dates`: it gives dishes, packages, categories, choices and prices their old dates.

When it says `good  move`, look what was left out:

```bash
bun -e 'for await (const file of new Bun.Glob("*.report.json").scan("write/out")) for (const [kind, { read, written, skipped = [], notes = [] }] of Object.entries(await Bun.file(`write/out/${file}`).json())) if (skipped.length + notes.length > 0 || read !== written) console.log(file.replace(".report.json", ""), kind, { read, written, skipped: skipped.length, notes: notes.length })'
```

- **Good:** `good` behind every step up to `search`. For each kind `written` plus `skipped` is `read`, and the numbers of `skipped` and `notes` are those of the rehearsals. The reasons stand in the same files; read a new one there.
- **OWNER**, only when the move stops at something a person must decide: two customers with one address in two spellings, or an order that does not add up. The answer goes in `export/decisions.json` or `write/decisions.json` inside the place; the README of the private folder names each form.
- **When it fails:** repair the script in `PRIVATE`, `bash "$PRIVATE/real.sh" open`, and give the same command again. The prepared shop of step 8 is still loaded. No repair in the database.

### 10. The comparison, and to the new server

Planned 00:10 | at most 50 min: 30 to compare, 20 to load | ready by 07:25, green by 07:05 | measured: – | decides: lead

The command of step 9 goes on with the comparison by itself.

- **Good:** the last line is `GREEN in <minutes>`: all counts, and of every order total, VAT per rate, discount and refunds, are equal to the cent, and no translation of the lists is missing. The numbers behind `COUNT YELLOW` are those of the day before, plus what changed since then. `reports/vat-per-quarter.json` has two equal numbers per quarter.
- **When it fails:** `reports/comparison.json` names each record by its old number. Repair as in step 9 and give its command again. One more turn takes at most 135 minutes, without the time to repair. Red at 07:05: stop for the night.

At once after `GREEN`, keep what staff need:

```bash
bun -e 'const { data } = await Bun.file("export/out/unpaid.json").json(); for (const order of Object.keys(data.paid)) console.log(order)' > evening/out/paid-at-mollie.txt
wc -l evening/out/paid-at-mollie.txt
```

`paid-at-mollie.txt` holds the numbers of orders that looked unpaid in the old shop but were paid at Mollie. They move as received. **Their customers never got a confirmation, and staff never saw them.** Steps 18 and 23 use this list.

As soon as it is green, while the owner reads step 11, the result goes to the new server. No program runs there. The prepared databases are put aside, not deleted:

```bash
inside database 'psql --username=minomarkt --dbname=postgres --set=ON_ERROR_STOP=1' <<'SQL'
ALTER DATABASE medusa RENAME TO prepared_medusa;
ALTER DATABASE payload RENAME TO prepared_payload;
SQL
```

"Is being accessed by other users" means that Dokploy makes its hourly copy at that moment, or that a program still runs: look with `docker ps`, wait a minute and do it again. An hourly copy that finds no `medusa` or `payload` between this and the loading fails, and Telegram says so: that is no fault. On a second turn they stand aside already. Then only what the first turn made goes: `DROP DATABASE medusa; DROP DATABASE payload;`. Look first that `prepared_medusa` and `prepared_payload` are there (`\l`).

```bash
inside database 'psql --username=minomarkt --dbname=postgres --set=ON_ERROR_STOP=1' <<'SQL'
CREATE DATABASE medusa;
CREATE DATABASE payload;
SQL
for name in medusa payload; do
    here pg_dump --username=minomarkt --format=custom "move_$name" > "evening/out/$name.dump"
    inside database "pg_restore --username=minomarkt --no-owner --no-acl --dbname=$name --exit-on-error" < "evening/out/$name.dump"
done
photos 'find . -type f -printf "%p %s\n"' | LC_ALL=C sort > evening/out/photos-there.txt
wc -l evening/out/photos-there.txt
(cd write/photos && find . -type f ! -name copied.json -exec stat -f '%N %z' {} +) | LC_ALL=C sort > evening/out/photos-here.txt
LC_ALL=C comm -13 evening/out/photos-there.txt evening/out/photos-here.txt | sed 's/ [0-9]*$//' > evening/out/photos-new.txt
wc -l evening/out/photos-new.txt
COPYFILE_DISABLE=1 tar -C write/photos -cf - -T evening/out/photos-new.txt | photos 'tar -xf - --no-same-owner'
photos 'chown -R 1000:1000 .'
inside redis 'redis-cli flushall'
```

**`photos-there.txt` must have about as many lines as there are photos.** `0` means that `photos` looks at a wrong, empty disk: stop, and lay the short forms next to those of this plan. Only photos that are new or have another size are sent. When there is none, leave the line with `tar` out.

The comparison saw the databases on this computer, so the server's must be the same ones:

```bash
rows() { grep --invert-match --extended-regexp '^\\(un)?restrict ' | shasum -a 256; }
for name in medusa payload; do
    here pg_dump --username=minomarkt --data-only "move_$name" | rows
    inside database "pg_dump --username=minomarkt --data-only $name" | rows
done
photos 'find . -type f -printf "%p %s\n"' | LC_ALL=C sort | LC_ALL=C comm -13 - evening/out/photos-here.txt | wc -l
```

- **Good:** the two lines of each database are equal. The last number is `0`: no photo is missing there.
- **What the check does not show:** the rights of the programs. `site` and `medusa` have none on these databases until `migrate` of step 13 ran.
- **When it fails:** drop the two new databases on the server and load them again.

### 11. The owner reads the result

Planned 00:40, beside the loading of step 10 | at most 10 min | ready by 07:25 | measured: – | decides: **OWNER**

The lead sends the owner: green or red, the number of orders, customers and dishes in both shops, the order value and VAT of the last quarter in both, the list of what was left out with the reason, and how many orders stand in `paid-at-mollie.txt`. No name and no address in a message.

- **OWNER says "go on"**, or gave it in step 1 for the case that everything is green.
- **When it fails:** red at 07:05, or the owner says no: stop for the night.

## C. The new shop goes live, still unseen

### 12. From `test` to `live`

Planned 01:00 | at most 5 min | ready by 07:30 | measured: – | decides: lead

1. In Dokploy, tab "Environment": `SHOP_MODE` gets `live`. Save. All programs read it from there.
2. Open the tab again and read the line back. `MEDUSA_PUBLISHABLE_KEY` stays as it is: the new database has this key already, from `write/.env-evening`.

- **Good:** the line says exactly `live`, in small letters and without a space. Another word stops `migrate` and with it the deploy of step 13, and names `SHOP_MODE`. **`test` does not stop anything**: the shop looks good and sends no mail. So step 13 reads it from the program itself. No program runs, so nothing can start in the wrong mode; the new value counts from step 13.
- **When it fails:** set it again.

### 13. The first release

Planned 01:05 | at most 40 min | ready by 08:10 | measured: – | decides: lead, on the owner's word of step 11

```bash
test "$(git -C "$REPO" ls-remote origin "$BRANCH" | cut -f1)" = "$COMMIT" && echo 'BRANCH IS GOOD'
```

Then, in Dokploy, the button "Deploy". Follow the log under "Deployments". The command has four steps, and each starts only when the one before it is good:

| Step                    | Does                                                                                                                                                     | When it fails                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `build`                 | Builds `COMMIT` on the server                                                                                                                            | Nothing changed. Press "Deploy" again when there is room                                        |
| `up ... database redis` | Starts the database and Redis when they do not run, and never replaces them                                                                              | Nothing changed. "Containers" shows the state of `database` and `redis`, and their log says why |
| `run ... migrate`       | Puts the tables right, makes the nine search lists with live names, 8 at Algolia, and gives `site` and `medusa` their rights on the databases of tonight | No program starts. Read the last lines: see below                                               |
| `up`                    | Starts the programs. It runs `migrate` once more, which finds nothing to do, and waits at most 10 minutes until all are healthy                          | The log names the program                                                                       |

That ordering is off is seen in step 14.

```bash
ssh -n "$NEW" "git -C /etc/dokploy/compose/$APP/code rev-parse HEAD"
ssh -n "$NEW" "docker ps --filter label=com.docker.compose.project=$APP --format '{{.Names}} {{.Status}}'"
inside redis 'redis-cli get state:worker'
for name in medusa payload; do ask "$name" <<<"SELECT grantee, count(DISTINCT table_name) FROM information_schema.role_table_grants WHERE table_schema = 'public' GROUP BY 1 ORDER BY 1"; done
```

- **Good:** the deploy is green; the first answer is `COMMIT`; six containers are healthy; the note of the worker says `"mode":"live"`, and what stands behind `commit` begins with the moment of tonight's build, in UTC, and ends in the first 12 characters of `COMMIT` (`echo "${COMMIT:0:12}"`). The note is there from a minute after the start. In `payload`, `site` has as many tables as `minomarkt`; in `medusa`, `medusa` has at least as many, because the tables of the search list are its own. Then start the hourly copies of `medusa` and `payload` under "Backups" by hand: both are good, so tonight's data stands outside the server.
- **`Cannot delete search index "test_..."` in the log is no fault.** A shop in `live` may not touch the lists of `test`. They go in "Cleaning up".
- **`migrate` stops at a search list:** Algolia did not answer or refuses the key. Nothing of the shop runs and no order can be lost. Look at Algolia's status page and at the rights of the key, and "Deploy" again.
- **A program says `permission denied`:** its login has no rights on the loaded database. "Deploy" again, so that `migrate` gives them. Still so: stop for the night. Nobody gives rights by hand, because the next deploy would not know them.
- **The pages show no dishes, and the log names the publishable key:** the key in the database is another one than in Dokploy. `ask medusa <<<"SELECT redacted FROM api_key WHERE type = 'publishable'"` shows its first and last signs. Put the key of `write/.env-evening` under "Environment", and "Deploy".
- **The build stops, or the server is slow:** `ssh -n "$NEW" 'free -g; df -h /'`.
- **When it fails:** nobody sees the programs, ordering is off and the jobs are stopped. Read the step that the log names, repair a setting, and "Deploy" **once** more. Still wrong: stop for the night.

### 14. The look from inside

Planned 01:45 | at most 25 min | ready by 08:35 | measured: – | decides: lead; **OWNER** signs in

For the looks in a browser, start one that knows the new server. The address records still lead to the old one:

```bash
open -na 'Google Chrome' --args --user-data-dir="$MOVE/evening/out/browser" --host-resolver-rules="MAP $SITE $NEW_IP" "https://$SITE/"
```

What was made in `test` goes first:

```bash
cli "refresh --person $OWNER --confirm"
cli "search rebuild --person $OWNER --confirm"
```

The second one names nine lists, each "opnieuw gevuld": the shop's own, and one per language at Algolia. "Is mislukt" right after the deploy can mean that the worker still fills that list for the first time: wait two minutes and give it again. It may run as often as needed. The job `refresh-search` may not: it runs once a day, and step 21 needs it.

| Look                                       | Command or act                                                                                                                                            | Good when                                                                                                                                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search engines                             | `unseen "https://$SITE/robots.txt"`                                                                                                                       | Lets everybody in and names the sitemap                                                                                                                                                     |
| No `noindex`                               | `for page in / /producten/ /contact/; do unseen --include "https://$SITE$page" \| grep -ic noindex; done`                                                 | `0`, three times                                                                                                                                                                            |
| Closed to machines                         | `unseen --output /dev/null --write-out '%{http_code}' "https://$SITE/internal/refresh/"`                                                                  | `404`. `405` means that the address stands open                                                                                                                                             |
| Packed                                     | `unseen --output /dev/null --header 'Accept-Encoding: br, gzip' --write-out '%{http_code} %header{content-encoding} %{size_download}\n' "https://$SITE/"` | `200 br`. `gzip` or nothing: Traefik does not pack, see [deployment.md](../../docs/deployment.md). It stops nothing                                                                         |
| Photos                                     | The home page and the menu in that browser                                                                                                                | Every photo is there. None at all: they went to a wrong disk, see step 10                                                                                                                   |
| Languages                                  | `/en/`, `/ar/` and one dish in each, through the switcher in that browser                                                                                 | The dish, its category and its address have the words of that language, and Arabic goes from right to left. Dutch dishes everywhere: the wrong databases were loaded, so stop for the night |
| Mollie's live key, and every other service | "Status", block "Verbindingen"                                                                                                                            | Mollie answers. No key of Bird or Postcode.eu is no fault (C45)                                                                                                                             |
| Ordering                                   | Home page, menu and checkout in that browser                                                                                                              | Each says that ordering is off, with the hour of `OPENS`                                                                                                                                    |
| Search                                     | `/zoeken/` in that browser; in Dutch and in one other language; and the number of records at Algolia                                                      | A known dish is found in both. Each of the eight lists `live_site...` has as many records as there are dishes, packages, pages and articles that may be found                               |
| Mail                                       | `cli "mails send --to $OWNER --only password_reset --confirm"` (its names: `cli "mails list"`)                                                            | **OWNER** has it, not in spam. It is a test text with an invented link                                                                                                                      |
| SMS                                        | "Status"                                                                                                                                                  | "Bird (sms)" says "Uit". The shop has no account for text messages (C45), so nobody gets one and nothing waits for it                                                                       |
| Staff                                      | **OWNER** opens the staff address and signs in with the password and second step of before                                                                | The page "Bestellingen" opens                                                                                                                                                               |
| Counting orders                            | Instellingen, Google, "Geheim voor metingen"                                                                                                              | It is filled in. Empty: fill it in now, before the first order                                                                                                                              |
| Quiet                                      | "Status" and Instellingen, "Automatische taken" and "Online bestellen"                                                                                    | "Alle taken stoppen" is on. Ordering is off, with the hour of `OPENS`. No key is unreadable, and none is missing except those of text messages and addresses (C45)                          |

- **When it fails:** a setting: repair it, and press "Deploy". A fault in the program: stop for the night.

### 15. The one moment: yes, or stop for the night

Planned 02:10 | at most 10 min | ready by 08:45 | measured: – | decides: **OWNER**

- **OWNER says "yes"**, or gave it in step 1 for the case that all of step 14 is good. A mail that did not arrive is not "all good". From here there is only forward.
- **What also cannot be taken back:** from step 16 on, each browser that opens the shop remembers for two years that this domain and all names below it have only https. Until now no visitor has seen that from the new server.
- **When it fails:** stop for the night. The old shop is open within 15 minutes.

## D. Visitors come to the new shop

### 16. The address records

Planned 02:20 | at most 15 min | ready by 09:00 | measured: – | decides: **OWNER** says yes to the DNS change

The records of the shop's domain are changed through the API of the company that keeps them. The private file sets `zone`, the address of the domain there, and `dns`, a `curl` that signs in without showing the key. First the old state, to see which records there are:

```bash
dns "$zone" > "$MOVE/evening/out/zone-before.json"
jq -r '.[] | select(.type | IN("A","AAAA","ALIAS","CNAME","MX","TXT")) | [.name, .type, .ttl, (.records | map(.content) | join(" "))] | @tsv' "$MOVE/evening/out/zone-before.json"
```

Look which records lead to the old server: `@` and `www`, each perhaps with `A`, `AAAA`, `ALIAS` or `CNAME`. **All of them change; a forgotten `AAAA` keeps a part of the visitors at the old shop.** `MX`, `TXT` and every record of mail, of the staff address and of the owner's second domain stay as they are.

```bash
jq -n --arg ip "$NEW_IP" '{overwrite: true, zone: [{name: "@", type: "A", ttl: 300, records: [{content: $ip}]}]}' > "$MOVE/evening/out/zone-new.json"
dns --request POST --data @"$MOVE/evening/out/zone-new.json" "$zone/validate"
dns --request PUT --data @"$MOVE/evening/out/zone-new.json" "$zone"
```

Records of another kind that point to the old server go away, one command per record that the list showed. With `NEW_IP6` the `AAAA` gets that address instead:

```bash
dns --request DELETE --data '{"filters":[{"name":"@","type":"AAAA"}]}' "$zone"
```

`www` stays when it is a `CNAME` to `@`; otherwise it gets the same change. Then from outside:

```bash
for server in "${RESOLVERS[@]}"; do dig +short "@$server" "$SITE" A "$SITE" AAAA "www.$SITE" A "www.$SITE" AAAA; done
dig +short "$SITE" MX
curl --silent --show-error --include "https://$SITE/" | head -20
curl --silent --show-error --output /dev/null --write-out '%{http_code} %{redirect_url}\n' "https://www.$SITE/menu/"
```

Then the same three looks as in step 14, now with `curl` instead of `unseen`: no `noindex`, `404` for `/internal/refresh/`, and `200 br`.

- **Good:** the three servers give only the new address, `MX` is as before, the certificate is right, and the page says when ordering opens. `www` answers without a certificate fault, with 301 or 308 to the same page. Look also on a phone **without** Wi-Fi. The old server keeps answering 503 for who still comes there.
- **When it fails:** repair the record and look again. The old server keeps answering 503, so nobody can order at two places.

### 17. The connections

Planned 02:35 | at most 20 min | ready by 09:20 | measured: – | decides: lead

One connection that fails stops nothing. Telegram or the printer must work before step 22.

| Connection               | Do                                                                                                                                                                                                                                                                                                                                                                                                                  | Good when                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Telegram**             | `cli "telegram connect --person $OWNER --dry-run"` shows the plan, then the same with `--confirm`. It gives every bot the new address (`https://$SITE/api/webhooks/telegram/<bot>`), the new secret and the commands, and the old shop's secret ends with it                                                                                                                                                        | `cli 'telegram status'` says "gekoppeld" behind every bot. **OWNER** sends a command, such as `/vandaag`, and gets an answer |
| **Merchant Center, off** | In Merchant Center, end the source and the connection of the old plugin. The lead does it in the browser where the owner is signed in. **OWNER** only when Google asks to sign in                                                                                                                                                                                                                                   | The old source is gone                                                                                                       |
| **Merchant Center, on**  | `cli "jobs run --name google-menu --person $OWNER --confirm"`: it also sends the dishes that Google does not have yet                                                                                                                                                                                                                                                                                               | One source, and a known dish stands there **once**, with the same id                                                         |
| **Brevo**                | **By hand, there is no command for it:** Brevo still tells somebody's unsubscribing to the address of the old shop. Copy the new one at Instellingen, "Nieuwsbrief" (`https://$SITE/api/webhooks/brevo?token=…`; never show it, the token is a secret). At Brevo, under the webhooks for marketing mail, put it in the place of the old address; the event stays "unsubscribed". The key and the list stay the same | A test address that unsubscribes at Brevo is off in the shop within a minute, and "Status" shows Brevo connected             |
| **Tag Manager**          | The version that waits since the days before, by [measuring.md](../../docs/measuring.md#clarity): the trigger of Clarity listens to `statistics_allowed`, and its paths have the new words. The lead publishes it. **OWNER says yes to publishing.** Never before step 16: the old shop needs the old name until then                                                                                               | On the shop, after a yes to statistics, the preview of Tag Manager shows `statistics_allowed` once and Clarity starts        |
| **Print connectors**     | On each computer of the shop, by `apps/print-connector/README.md`, "Een gekoppelde computer bijwerken": the new version was put there days before; now stop the old task and start the new one. `--site`, `--station` and `--printer` stay, and so does the pairing. **An old program prints nothing any more**, because its address is gone. Whoever is not there at night does it in step 18, before line 11      | "Bonnen" says "Printer verbonden" for each station within 45 seconds                                                         |

**Pause until 08:00**, when the time allows it. Nothing watches from outside (C47), so before the pause and once an hour the lead opens the home page.

### 18. The look from outside

Planned 08:00 | at most 30 min | ready by 09:50 | measured: – | decides: lead, with **OWNER** and staff

On a phone without Wi-Fi and on a computer, each time in a new private window. The lead does the lines without a name.

| #   | Look                                                                                                           | Good when                                                                                                                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Home page and menu                                                                                             | Photos, prices and "weer open op" are there                                                                                                                                                                                                |
| 2   | A dish with choices, and a package                                                                             | Price changes with the choices. Allergens are there                                                                                                                                                                                        |
| 2a  | The same dish and the menu in English and in Persian, and Menu TV at `/menu-tv/` and `/fa/menu-tv/`            | Words, addresses and the drawn menus are in that language                                                                                                                                                                                  |
| 3   | Cart and checkout                                                                                              | It says that ordering is off, and until when. Nothing can be paid                                                                                                                                                                          |
| 4   | **OWNER** or staff sign in to an own customer account with a link by mail, and choose a password at "Gegevens" | Old orders and the balance of points are there. The old password is refused, and the text names the link by mail and Google. Take also one of somebody who works here and orders as a customer: orders and points come along for them too. |
| 5   | A sign-in with Google                                                                                          | The same account                                                                                                                                                                                                                           |
| 6   | An article, a package, a printed QR code, and the link to stop messages from an old mail                       | The page itself. A dish at its old address, `/product/...`, and a link to an order of the old shop open the error page (C88)                                                                                                               |
| 7   | `robots.txt`, `sitemap.xml` and the second domain                                                              | The sitemap has only addresses of the shop, in eight languages; the second domain leads to it                                                                                                                                              |
| 8   | **Staff** sign in at the staff address, each with their own password and second step                           | Everybody gets in                                                                                                                                                                                                                          |
| 9   | Board "Afhalen"                                                                                                | The orders for today and later stand there, with time and dishes. **Look first for each number of `paid-at-mollie.txt`**: when its time is today or already over, staff call the customer now                                              |
| 10  | Telegram: **staff** open the list of orders                                                                    | The same orders                                                                                                                                                                                                                            |
| 11  | **Staff** print a test receipt at each station                                                                 | Paper comes out                                                                                                                                                                                                                            |
| 12  | "Status"                                                                                                       | Nothing under "Hier moet je naar kijken" that is not explained                                                                                                                                                                             |

- **When it fails:** a small fault is repaired or noted. Something that ordering needs: repair it, "Deploy", and look again. Ordering stays closed.

### 19. Open payments

Planned 08:30 | at most 15 min | ready by 10:05 | measured: – | decides: lead

```bash
cli "jobs run --name sync-payments --person $OWNER --confirm"
ask medusa <<<"SELECT r.visible_number, r.state FROM order_record r WHERE r.state = 'waiting_for_payment' AND r.deleted_at IS NULL ORDER BY 1"
```

Put that list next to the payments of the last three days in Mollie's own screens. Those of step 6 are in it too, because they moved with their number at Mollie.

- **Good:** no payment at Mollie without an order, and no order that is paid there and open here.
- **When it fails:** read the difference by hand. One that is not understood: ordering stays closed.

### 20. One real order

Planned 08:45 | at most 30 min | ready by 10:35 | measured: – | decides and does: **OWNER**

1. **OWNER**: staff address, Instellingen, "Online bestellen", block "Testbestelling": press "Eén testbestelling toestaan" and confirm. The link is shown once and works for 60 minutes. Send it to the own phone.
2. **OWNER** opens it on the phone, refuses cookies, chooses a dish and a free time, and pays with iDEAL.
3. The lead looks in another browser that everybody else still reads that ordering is off.
4. Look at the order before the refund: paid; on the board "Afhalen"; in Telegram; on paper; the confirmation reached the owner.
5. **OWNER** opens the order in the dashboard and refunds everything.

Messages go out while the jobs are stopped, because each one is sent at the moment it is made. Only trying again waits for step 22. A message that stays behind: `cli "jobs run --name messages --person $OWNER --confirm"`.

- **Good:** all of 4, and after the refund: the order is cancelled, its time is free again, and **Mollie accepted the refund**. The money is on the account some days later.
- **When it fails:** paying: read the state at Mollie, repair, and make a new link. The refund is refused: record it by hand in the dashboard, and pay it back in Mollie's screens. Not solved at 10:35: ordering stays closed, and the owner fills in a later hour at "Online bestellen".

### 21. The missed daily jobs

Planned 09:15 | at most 30 min | ready by 11:05 | measured: – | decides: lead

One by one, in this order:

```bash
cli "jobs run --name expire-points --person $OWNER --confirm"
cli "jobs run --name best-sellers --person $OWNER --confirm"
cli "jobs run --name clean-up --person $OWNER --confirm"
cli "jobs run --name refresh-search --person $OWNER --confirm"
cli "jobs run --name morning-report --person $OWNER --confirm"
cli "jobs run --name google-figures --person $OWNER --confirm"
```

- **Good:** each one says "is klaar". `refresh-search` takes the order of the best sellers along, so it comes after `best-sellers`. The morning report stands in the chats. `google-figures` sends only within an hour after the morning report: `{}` behind it means that it sent nothing, so give the two right after each other.
- **When it fails:** after a fault in `expire-points` or `clean-up`, stop: read the fault, repair, and start that line again before the next one. Another job that fails stops nothing and runs again at its own time.

### 22. Ordering opens

Planned 09:45 | at most 10 min | ready by 11:15 | measured: – | decides and does: **OWNER**

1. **OWNER**: Instellingen, "Automatische taken": "Alle taken stoppen" goes off. Save.
2. **OWNER**: Instellingen, "Online bestellen": "Bestellen weer aanzetten".

- **Good:** a phone that never saw the shop can put a dish in the cart and choose a time. After 5 minutes "Status" shows a good turn of `messages`, `expire-holds`, `sync-payments` and `outside-copies`.
- **When it fails:** **OWNER** or the lead presses "Bestellen stoppen". Then as at 23.
- **From here on a deploy that fails at `build` or `migrate` leaves the running shop alone.** One that fails at `up` does not. So a repair of the program waits for a quiet moment, with ordering stopped.
- **Not open at 11:20:** **OWNER** fills in a later hour at "Online bestellen". Every visitor sees it, and staff take orders by phone.

### 23. The first real order

Planned 09:55 | at most 45 min | measured: – | decides: **OWNER**

- **Good:** the first order of a customer is on the board, in Telegram and on paper, and the customer's confirmation went out ("Status", messages).
- **When it fails:** "Bestellen stoppen", repair, and "Bestellen weer aanzetten". Orders that are in stay.

**Orders that are still open** (`cli "orders open --person $OWNER"` lists them). Their customers have a mail of the old shop. Its links to the order, to the account and to order again do not work, and its photos are gone. So each of them gets the confirmation once more, with the new links. **There is no command for it:** `mails send` only sends tests to staff. Staff open each order, block "Berichten", "Bericht sturen", choose the confirmation, "Versturen". Whoever has no address that works is called. It can wait until the first quiet moment, and an order for today comes first.

**Staff**, as soon as ordering is open, for each number of `paid-at-mollie.txt`: open the order, block "Berichten", "Bericht sturen", choose the confirmation of the order, "Versturen". It then says "Verstuurd". Whoever has no address that works is called.

**Customers and their password.** Nobody has one after the switch. Whoever signs in reads how: a link by mail, or Google. The shop sends no mail about it by itself. A mail to every customer with an account is possible, for example through Brevo to who wants the newsletter; **only on the OWNER's word**, and not on this evening.

**The limit for account mails.** All customers together get at most 2000 links by mail in one day (`LimitName.AccountMailTotal`), enough for the first days, when many choose a new password. Who has no account yet counts apart, with 300 (`LimitName.NewAddressMailTotal`), so invented addresses use nothing of the 2000. Strangers with accounts of their own can use some of it: one visitor at most 100 a day. When one of the two is reached, the owner gets an alert. The plan at Lettermint must allow it: [how many mails](../../docs/mail-records.md#how-many-mails).

### 24. The code goes to `release`

Planned 10:40 | at most 20 min | measured: – | decides: **OWNER** says yes to the merge

The old shop and its deploy file are not on the branch of the new shop. `-s ours` keeps exactly the files of `COMMIT`; what changed on `release` was taken over before, see step 1.

```bash
cd "$REPO" && git fetch origin
git switch -c to-release "$COMMIT" && git merge -s ours --no-edit origin/release
git diff --quiet "$COMMIT" && echo 'SAME FILES'
git push origin to-release
gh pr create --repo "$GITHUB_REPO" --base release --head to-release --title 'feat: the new shop' --body 'The evening of the switch, step 24.'
```

**`SAME FILES` must stand there, and "Auto Deploy" must still be off in Dokploy.**

- **OWNER says yes to the merge.** It is a merge commit, never a squash.

```bash
gh pr merge to-release --repo "$GITHUB_REPO" --merge
git fetch origin && git merge-base --is-ancestor "$COMMIT" origin/release && echo 'IS ON RELEASE'
gh run list --repo "$GITHUB_REPO" --limit 5
```

- **Good:** `IS ON RELEASE`, no deploy of the old shop ran, and Dokploy started none. Only then, in Dokploy: the branch becomes `release`, and "Auto Deploy" goes on as in [deployment.md](../../docs/deployment.md). Do not press "Deploy": the shop runs `COMMIT` already.
- **When it fails:** another day. The shop does not need it.

**Google and Bing.** When ordering is open and it is quiet, the lead goes through [search-console.md](search-console.md): the new sitemap, asking for indexing, and removing the old folders. It can wait a day.

## Only one shop acts

The second reader ticks each line, and keeps the list all evening.

| What                            | Old shop off                        | New shop on                           | When we stop for the night  |
| ------------------------------- | ----------------------------------- | ------------------------------------- | --------------------------- |
| Taking orders                   | 4                                   | 20 for one order, 22 for everybody    | Old on                      |
| Jobs                            | 5                                   | 21 once, 22 for good                  | Old on; new were never on   |
| Mail                            | 5                                   | 14 to the owner, 20 for one order, 22 | Old on                      |
| Mollie's messages               | 4 (503)                             | 16, because the address leads there   | Old on: Mollie repeats them |
| Telegram                        | 5; its secret and address end in 17 | 17                                    | Nothing changed             |
| Merchant Center                 | 17                                  | 17                                    | Nothing changed             |
| Google's menu, search and Brevo | 5                                   | 14 search, 17 Google, 20 Brevo        | Old on                      |
| Printers                        | 5                                   | 16, with the address                  | Old on                      |
| Releases                        | 2 (push), the button stays          | 13 by hand, 24 by a merge             | Push on again               |

## Stopping for the night

**OWNER decides, always.** From step 5 up to step 15 | at most 15 min | measured: –

| #   | Do                                                                                                                                                                                                                                                                                                                                                                                                          | Good when                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | From step 12 on: `SHOP_MODE` back to `test` under "Environment". Then "Stop" at `web`, `worker`, `medusa` and `render` under "Containers"                                                                                                                                                                                                                                                                   | `docker ps` on the new server shows of the shop only `database` and `redis`                    |
| 2   | `ssh "$OLD" "bash '$OLD_MOVE/open-old.sh' '$OLD_SITE'"`: closed page away, and mail, jobs, Telegram, Google and Brevo go on                                                                                                                                                                                                                                                                                 | "The old shop is open, and its jobs run again."                                                |
| 3   | `open-old.sh` empties both caches and looks at the home page itself. Only when it says that one was not emptied: `old cache flush` or `old litespeed-purge all`                                                                                                                                                                                                                                             | It ends without a warning                                                                      |
| 4   | Open home page, menu, cart and checkout, and put a dish in the cart                                                                                                                                                                                                                                                                                                                                         | A free time can be chosen                                                                      |
| 5   | Payments that Mollie reported meanwhile come by themselves, because Mollie repeats its message. For each payment that step 6 or Mollie's screens show as paid and the old shop as open, once: `old "eval 'App\\ThirdParty\\Mollie\\MollieWebhook::deliver(\"<number of the payment>\");'"`                                                                                                                  | No paid order is open                                                                          |
| 6   | Turn the merge of step 2 back: `git revert -m 1 <merge commit>` on a branch, pull request, **OWNER says yes to the merge**. **This merge brings the start by a push back, so it would start a whole deploy at once and close the old shop again.** `[skip ci]` in its title stops that: `gh pr merge <branch> --repo "$GITHUB_REPO" --merge --subject 'ci: start the old deploy by a push again [skip ci]'` | `push:` stands in `deploy-theme.yml` on `release` again, and `gh run list` shows no new deploy |
| 7   | When step 10 already loaded the new server: the prepared shop comes back, see below. Without this the next evening takes the failed move for the prepared shop                                                                                                                                                                                                                                              | Staff sign in at the staff address again                                                       |

Part 7 has no hurry: the old shop is open already. Look first with `\l` that `prepared_medusa` and `prepared_payload` are there. The databases of this evening go away:

```bash
inside database 'psql --username=minomarkt --dbname=postgres --set=ON_ERROR_STOP=1' <<'SQL'
DROP DATABASE medusa;
DROP DATABASE payload;
ALTER DATABASE prepared_medusa RENAME TO medusa;
ALTER DATABASE prepared_payload RENAME TO payload;
SQL
inside redis 'redis-cli flushall'
```

Press "Deploy", in the mode `test`; the four programs were stopped in part 1. It starts all programs. The databases that came back were only renamed, so their rights are still there, and `migrate` gives them once more. Never "Start" instead: the containers would still have the mode `live`. The prepared database still has the key that stands in Dokploy.

**The old shop does not open.** `open-old.sh` opens it also when both kept pages are gone, because it knows `0-pause.php` of the move by its text. It refuses only when something else closed the shop, or when a deploy, backup or restore still works. By hand, when the script itself cannot run: look that `wp-content/mu-plugins/0-pause.php` says "closed for the move"; remove `.maintenance` in the folder of the site; remove `0-pause.php`. Then go on at 3.

## What the owner does or says

| Step                   | What                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Before                 | Switch Dokploy's notifications to Telegram on; yes to every copy of the live shop; yes to the small pull request to `release` and its hour, some days before; sign in at Merchant Center, GitHub and the staff address in the browser of the evening; tell staff; choose the hour that visitors read; yes to using the key of the address records for the certificate; a test application at Algolia |
| 1                      | "Go", and whether 11 and 15 may go on by themselves when all is green                                                                                                                                                                                                                                                                                                                                |
| 2                      | Yes to the merge that takes the start by a push away                                                                                                                                                                                                                                                                                                                                                 |
| 3                      | Say that the evening report arrived                                                                                                                                                                                                                                                                                                                                                                  |
| 4                      | "Close"                                                                                                                                                                                                                                                                                                                                                                                              |
| 9                      | Only when asked: a decision about one customer or order                                                                                                                                                                                                                                                                                                                                              |
| 11                     | "Go on", after reading the comparison                                                                                                                                                                                                                                                                                                                                                                |
| 14                     | Look for one mail; sign in at the staff address with the second step                                                                                                                                                                                                                                                                                                                                 |
| 15                     | "Yes": after it there is only forward                                                                                                                                                                                                                                                                                                                                                                |
| 16                     | Yes to the change of the address records                                                                                                                                                                                                                                                                                                                                                             |
| 17                     | Send one command to the bot; yes to publishing Tag Manager; sign in at Google only when it asks                                                                                                                                                                                                                                                                                                      |
| 18                     | Sign in as a customer; staff sign in and print                                                                                                                                                                                                                                                                                                                                                       |
| 20                     | One real order with iDEAL, and its refund                                                                                                                                                                                                                                                                                                                                                            |
| 22                     | Jobs on, ordering on                                                                                                                                                                                                                                                                                                                                                                                 |
| 23                     | Decide when the first order does not arrive; staff send the confirmations that were never sent                                                                                                                                                                                                                                                                                                       |
| 24                     | Yes to the merge into `release`                                                                                                                                                                                                                                                                                                                                                                      |
| Stopping for the night | The word for it, and the merge that gives the old deploy its start back                                                                                                                                                                                                                                                                                                                              |
| Cleaning up            | That the switch is done, and that everything of the old shop may go                                                                                                                                                                                                                                                                                                                                  |

## Cleaning up

On the owner's word, when the switch is done. The old orders all stand in the new shop, so nothing is kept.

| #   | Do                                                                                                                                                                                                                                                                                                                                                             | Good when                                                                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1   | `bash "$PRIVATE/real.sh" throw-away`                                                                                                                                                                                                                                                                                                                           | "Thrown away", and it names what it cannot remove                            |
| 2   | **By hand, on the new server**: `DROP DATABASE prepared_medusa; DROP DATABASE prepared_payload;`, after a look with `\l` that `medusa` and `payload` are other ones. Dumps of the prepared shop that stand there go too                                                                                                                                        | Only `medusa`, `payload` and `postgres` are left                             |
| 3   | **By hand, on the old server**: the files of the move in `OLD_MOVE`. Look first with `ssh -n "$OLD" "ls -A '$OLD_MOVE'"`                                                                                                                                                                                                                                       | That folder is empty                                                         |
| 4   | The old shop's connections to Telegram and Brevo, and its return addresses at the Google client. **Never withdraw the token itself**                                                                                                                                                                                                                           | The new shop still says that Google is connected                             |
| 5   | **By hand, at Algolia**: the lists that begin with `test_`, and those of the old shop. The shop in `live` cannot remove them itself                                                                                                                                                                                                                            | Only the eight that begin with `live_` are left, and `/zoeken/` finds a dish |
| 6   | **The certificate brought by hand**, only once the address records of all its names lead to the new server, also of the second domain, within 60 days after it was made and in an hour in which the shop is closed: step 4 of [deployment.md](../../docs/deployment.md#certificates-before-the-address-records-change). Then the two files on the own computer | The look of "The certificate" is good for each name, with a later last day   |
| 7   | The private folder of the move, the folder with the lists of the languages, and what somebody copied out of the place by hand                                                                                                                                                                                                                                  | Nothing is left                                                              |
