# The Evening of the Switch

**Steps, times and reasons**: [switch-plan.md](../001-nextjs-shop/switch-plan.md) | **Server**: [running.md](../../infra/running.md) | **Task**: P30-T025

The 24 steps of switch-plan.md under the same numbers, with their commands. Follow it from top to bottom. A step starts only when the one before it is good. Nothing here was run yet: the two rehearsals (P30-T027 and T028) fill in "Measured" and repair the text.

- **OWNER** marks everything the owner must do or say. The list of all of them is at the end.
- `WAITS` marks what cannot be done yet and for whom it waits. The list is at the end. **No rehearsal starts while one of them is open, except those that name the rehearsal itself.**
- "Lead" is the AI lead. A second reader reads every command before it runs, and keeps the list "Only one shop acts".
- Before each command that changes the old shop, the new server, address records or GitHub, the lead says which step it is, and has the owner's word for it.

## Names

Real values stand only in `evening/evening-private.md` of the private folder. It is one block that sets these names in the shell. Load it in every new window, and never show it on a shared screen.

| Name | Holds |
| --- | --- |
| `PRIVATE` | The private folder of the move, with the scripts and the invented shop |
| `MOVE` | The encrypted place that `real.sh open` makes, with the same scripts and the real copy. Everything made from customer data stays in it |
| `OLD_BACKUPS` | The folder with the backups on the old server |
| `REPO`, `SHOP` | A clean checkout of exactly `COMMIT`, and its folder `shop` |
| `COMMIT` | The whole commit that passed the final round |
| `APP` | The name that Dokploy gave the Compose service of the live shop. Containers, networks and disks begin with it |
| `BRANCH` | The branch of the new shop at GitHub, from which Dokploy builds until step 24 |
| `GITHUB_REPO` | The repository at GitHub, as `owner/name` |
| `SITE`, `STAFF` | Host names of the shop and of the staff address |
| `OLD`, `OLD_SITE`, `OLD_MOVE` | SSH name of the old server, the folder of the old site, and a folder outside that site for the five files |
| `OLD_IP`, `OLD_USER` | Address of the old server, and the name with which the lead signs in at the old dashboard |
| `NEW`, `NEW_IP`, `NEW_IP6` | SSH name of the new server, and its addresses. `NEW_IP6` is empty when it has none |
| `RESOLVERS` | Three public name servers of different companies |
| `OWNER` | The address with which the owner signs in |
| `OPENS`, `OPENS_UTC` | The promised hour of opening, in Dutch time as `2027-01-10 11:00` and in UTC as `2027-01-10T10:00:00Z` |

And these short forms:

```bash
old() { ssh -n "$OLD" "cd '$OLD_SITE' && MINO_MOVE=1 wp $*"; }
inside() { local program=$1; shift; ssh "$NEW" "docker exec -i \$(docker ps --quiet --filter label=com.docker.compose.project=$APP --filter label=com.docker.compose.service=$program) $*"; }
shop() { inside medusa "bash -c 'cd /shop/apps/medusa/.medusa/server && bun --bun /shop/apps/medusa/node_modules/.bin/medusa exec ./src/scripts/$*'"; }
unseen() { curl --silent --show-error --max-time 30 --resolve "$SITE:443:$NEW_IP" "$@"; }
ask() { inside database "psql --username=shop --set=ON_ERROR_STOP=1 --tuples-only --no-align --dbname=$1"; }
photos() { ssh "$NEW" "docker run --rm --interactive --volume ${APP}_photos:/photos --workdir /photos --entrypoint bash postgres:18.7-trixie -c '$*'"; }
move_settings() {
    export MOVE_SIDE=evening MOVE_SHOP_FOLDER="$SHOP" MOVE_ASK_MOLLIE=1 MOVE_PREPARED="${1:-yes}" MOVE_REOPENS_AT="$OPENS_UTC"
    unset MOVE_NOW
    export MOVE_OLDER_FOLDER="$MOVE/copy/older-real" MOVE_UPLOADS_FOLDER="$MOVE/copy/site/wp-content/uploads"
}
here() { docker exec -i "$(docker ps --quiet --filter name=minomarkt-data-move-evening-postgres)" "$@"; }
```

`shop` starts a command of the shop, as in running.md. `unseen` asks the new server for the shop before the address records point to it. `ask` reads its SQL from what is put into it. `photos` does something on the photo disk of the new server. `here` does something in the PostgreSQL of the move on this computer.

`move_settings` sets what the scripts of the move ask for. Start it in every new window. **The moment of the copy is never set by hand:** `load` writes it beside the copy, every script takes it from there, and one of an older copy in the window is refused.

## Rules for the whole evening

1. **From step 4 on: no deploy, no "Way back" and no restore of the old shop.** They would open it, and orders after the copy would be lost. `deployment/go-back.sh` and `deployment/restore-database.sh` refuse while the shop is closed for the move, but only the versions that "Before the evening" brings to `release`. Use no older checkout.
2. The five files go to the old server **once**, in step 1. `close-old.sh` keeps the usual closed page at two places: next to the five files in `state`, and in the folder with the backups of the shop (`backups/<name of the shop>/.closed-for-move`). One of them is enough for `open-old.sh`, and without both it still opens the shop.
3. Nobody repairs a new database by hand. A mistake means: repair the script, and give the command of step 9 again, which begins with empty databases.
4. The times "at most" and "ready by" stop the evening, not the wish to finish.
5. Write down of every step when it started, when it ended and what was seen, in `reports/evening.md` inside the encrypted place.
6. A script is repaired in `PRIVATE`, never in `MOVE`. Then `bash "$PRIVATE/real.sh" open` brings it into the open place; it leaves data, decisions and results there alone.
7. **After step 10 is green, never start `write/run.ts` or `rehearse.ts` again in `MOVE`.** Both begin by deleting `write/out/numbers.json`, which says which old record became which new one. The way back needs it until day 8. Step 13 keeps it apart with `bun back/run.ts keep`. From then on `write/run.ts` refuses by itself, but **`rehearse.ts` and `export/run.ts` do not**: they first replace the exports of the evening, from which the kept copy of day 8 is made.
8. On a real copy a script prints only counts, steps and its own sentences. Everything else stands in `reports/logs/`, inside the encrypted place. Read it there, and never put a line of it in a message or a chat.
9. **From step 8 until step 10 has loaded the new server: never stop Docker, never restart this computer.** The databases of the copy stand in its memory. `bun write/databases.ts save` keeps them in between, inside the place.
10. The privacy and cookie texts go along with the pages, from `write/legal`. That happens once: afterwards the owner edits them in Payload, and no release writes them again (C57). A last change before the evening is made in `PRIVATE/write/legal`.

## The copy of the live shop

For the early run, both rehearsals and the evening it is the same. **OWNER says yes before each first command**, because it reads the live shop. On the old server it only reads: nothing is written, left behind, started or closed there.

```bash
bash "$PRIVATE/real.sh" open
cd "$MOVE"
bash real.sh fetch
```

| Part of `fetch` | What it does on the old server | What comes here |
| --- | --- | --- |
| `database` | `wp db export -` with `--single-transaction`: no table is locked, and no file is made there | `copy/real/old-shop.sql.gz`, and the moment at which it began in `copy/real/moment` |
| `keys` | `wp config list` of the eight keys and salts and the start of the table names. Its database password and other keys are not read | `copy/real/keys.json` |
| `site` | `rsync` reads the program: WordPress, plugins, theme, languages. Never `wp-config.php` | `copy/site` |
| `photos` | `rsync` reads `uploads`, without smaller copies and logs | `copy/site/wp-content/uploads` |
| `older` | `rsync` reads the backups | Only the prices of dishes and choices, in `copy/older-real`. The backups themselves are thrown away at once |

- **On the way** everything goes through SSH. **Here** it stands in one encrypted image (AES-256) that only this account can open; its key is in the keychain and in no file. It is left out of Time Machine and of the search of this computer. The databases of the move run only on `127.0.0.1`.
- **The loader** `bun copy/shop.ts load` puts the copy in a database of its own, with the keys of the old shop, and stops when a locked key does not open. In that copy no mail, no call to the outside and no job can start: the program runs in a sandbox that reaches this computer only. The one exception is the question to Mollie, only reading, and only with `MOVE_ASK_MOLLIE=1`.
- **After work** `bash "$PRIVATE/real.sh" close`. It keeps the databases inside the place, removes them from Docker and locks the image. After `open`: `bun copy/shop.ts load`, `bun write/databases.ts up` and `bun write/databases.ts back`.
- **After use** `bash "$PRIVATE/real.sh" throw-away`: the image, its key, the databases and their volumes, in one command. It ends with "Nothing is left". After the early run and after each rehearsal, as soon as the report is read; the copy of the evening on day 8, **only after the kept copy was made, locked and opened by the owner** (see "Day 8"), and never later.
- `bash "$PRIVATE/real.sh" look` says what still exists.

**One command from copy to comparison**, with the time of each step. The early run and both rehearsals use it whole, and the evening too:

```bash
cd "$MOVE"
move_settings
bun rehearse.ts
```

It ends with `GREEN in <minutes>`, or with `RED at "<step>"` and the first faults without addresses and long numbers. Everything that was said stands in `reports/rehearsals/<moment>/`, inside the encrypted place, with `times.json`. `move_settings none` only in the very first run, when there is no prepared shop yet; every later run first loads that shop as in step 8.

It begins with numbers only: how many old cases this copy holds, such as orders with a deleted coupon or points of an erased customer. `--from=<step>` goes on after a repair: `databases`, `load`, `what this copy holds`, `every field is known`, `export`, `mollie`, `move`, `compare`, `addresses`. It ends with `Good from "<step>" on`. **Only a whole run ends with `GREEN`, and only that proves anything.**

**Nobody else works on this computer** while a real copy is loaded: no other agent, no other shop in Docker, no large program. The old shop stands in the computer's memory (up to 2 GB, for a while twice) with PHP beside it (up to 2 GB). Look with `docker ps`: only containers whose name starts with `minomarkt-data-move-`, and none of the invented shop.

`MOVE_SIDE` is `real` or `evening` on a real copy; any other is refused. `throw-away` names what it cannot remove, see "Day 8" at the end.

**Prices of 30 days.** The backups on the old server go back about two weeks, and a "was" price needs 30 days. `bun "$PRIVATE/prices.ts"` reads what every visitor sees: the list of dishes and each dish page, at most three at a time. It keeps one dated file with numbers, names, prices, offers and the prices of choices, and nothing of a customer. The lead runs it every day until the evening. `open` takes the files along, and the move reads them next to the backups. Its report names each dish that no page showed because it was hidden or off.

## Before the evening

All of "Before the evening" in switch-plan.md is done. In particular these, because a step below depends on them:

| What | Good when | Done by |
| --- | --- | --- |
| **The keys of the move are those of the new server.** In `write/.env-evening`: `SETTINGS_KEY`, `MFA_ENCRYPTION_KEY`, `JWT_SECRET`, `COOKIE_SECRET`, `ALTCHA_SECRET` and `PAYLOAD_SECRET` as in Dokploy. Made keys of the script itself make every taken-over key and second step unreadable | The query at the end of step 9 is good in the rehearsal | Lead |
| **`PERSON_KEY` in Dokploy is the key of the old shop**, as export 01 gives it (`data.environment`). Without it no refusal counts any more | The hash of a known refusal is equal in both shops (`compare 12`) | Lead |
| `write/.env-evening`, inside the encrypted place, names `SHOP` as `MOVE_SHOP_FOLDER`; the setting in the window does not count once that file exists. The file is made by the first `bun write/databases.ts up`, with keys of its own: **replace them (the row above) before the first run**. The day before the evening the templates are made from `COMMIT`: `move_settings`, `bun write/databases.ts up`, then `bun write/databases.ts templates` | The last line of Payload says that all migrations were carried out, and both templates are there | Lead |
| The address records were read, and the exact commands of step 16 and their order stand in the private file. A record of the kind `ALIAS` or `CNAME` at the same name may have to go before an `A` is accepted | Read days before, with P30-T029. No rehearsal changes them | Lead |
| All photos of the old shop were moved once: `write/photos` is filled, and stands on the photo disk of the new server. Never empty `write/photos` | A run copies only new ones | Lead |
| Prices of the last 30 days are kept: from the backups (`fetch older`) and each day from the pages (`prices.ts`) | The oldest in `copy/older-real` is more than 30 days old, or `write/decisions.json` says why not | Lead |
| **The new server has room**, because it also runs other projects of the owner: 10 GB of memory, room for a build beside it, and 20 GB of disk that are free. The place `test` is stopped before `live` starts | `ssh -n "$NEW" 'free -g; df -h /'`. Cleaning that disk is the owner's word, because it touches the other projects | Lead; **OWNER** for cleaning |
| **The Compose service of the live shop stands in Dokploy**, by "Setting up a place" of running.md, steps 1 to 6: `BRANCH`, the field "Command", all settings also in the owner's store, "Isolated Deployments" on and **"Auto Deploy" off**. It is done before the early run, because its first deploy ends red at `web` until data is in: see "The first data of the new server" below | The second "Deploy", in the mode `test` and with data, is green. After the last rehearsal the same with `COMMIT` | Lead |
| **Certificates for `www` too**: the shop's address, `www` in front of it, the staff address and the second domain | Each is seen on the new server, with P30-T029 | Lead |
| The day before: a whole new copy, `bash real.sh fetch`, and a green `bun rehearse.ts` on it. So on the evening only the database, new photos and small changes have to come | `GREEN`, and the time of each step is written down | Lead, on the owner's yes for that copy |
| **A small pull request to `release`, some days before**: it brings `go-back.sh` and `restore-database.sh` of `COMMIT` to the old server, which refuse while the shop is closed for the move. It is a real deploy of the old shop. See "The small pull request" below | Both files on the server name "closed for the move" | Lead; **OWNER** says yes to the merge and its hour |
| **Traefik on the new server is 3.3.6 or newer.** Since that version it cleans `/../` and double slashes out of an address before it chooses a program; an older one can be led past the closed paths of the staff address | `ssh -n "$NEW" 'docker exec dokploy-traefik traefik version'` | Lead |
| **Dokploy's copies work on the live place itself**: started by hand once, for both databases and the photos | Tabs "Backups" and "Volume Backups": each last run is good, and the files are there | Lead |
| Dokploy's notifications to Telegram are on, as in running.md | A copy that was started by hand gives a message | **OWNER**, once |
| `BRANCH` at GitHub stands on `COMMIT`, and nobody pushes to it any more until step 24 | `git ls-remote origin "$BRANCH"` names `COMMIT` | Lead |
| The time of a whole build on the new server is known. Dokploy's own daily cleaning can throw the kept layers away just before the evening, so count on a whole one in step 13 | Measured in both rehearsals, with the other projects of the server still answering | Lead |
| Staff know: nobody works in the old dashboard after 20:45, and all tabs of it are closed | Said | **OWNER** |
| The owner is signed in at Google Merchant Center, GitHub and the staff address in the browser that is used on the evening | Each page opens without a password | **OWNER**, once, before the evening |
| **Google goes over without the owner.** Export 01 has to read today's connection inside the old shop, and writer 01 has to lock it again with the new `SETTINGS_KEY`; both are private and were not looked at when this was written. See "The connection with Google" below | "Status" in the prepared shop shows all four permissions as working | Lead |
| The hour that visitors read (`OPENS`) is chosen. Planned opening is 09:45, and 11:15 is the latest of the plan, so best not earlier than 11:15 | In writing | **OWNER** |

### The first data of the new server

Once, after the early run of the move is green on this computer. The order is the one of "Setting up a place" in running.md:

1. "Deploy". It makes empty databases with their tables and **ends red at `web`**, because an empty shop has no home page. No address works yet, also not the staff address. That is right.
2. "Stop" at `web`, `worker`, `medusa` and `render` under "Containers". `database` and `redis` stay on.
3. The empty databases go. **Only here, and only when both are empty**, so look first: `ask medusa <<<'SELECT count(*) FROM "order"'` says `0`.

   ```bash
   inside database 'psql --username=shop --dbname=postgres --set=ON_ERROR_STOP=1' <<'SQL'
   DROP DATABASE medusa;
   DROP DATABASE payload;
   SQL
   ```

4. The result of the run goes in with the commands of step 10, from `CREATE DATABASE` up to and including the comparison of the rows and photos.
5. "Deploy" again. Now it is green, and Dokploy joins its proxy to the shop: `https://$STAFF/app` opens. This is the first prepared shop.

Every later run finds a prepared shop. Then steps 8 to 13 count as they stand, with one "Deploy", which must be green.

### The connection with Google

Read on 27 December 2026, in the old shop and in Google's console: customers sign in, and the shop reads its own services, through **one and the same Google client**. Today's lasting token has all four permissions of the new shop: business profile, Analytics, Search Console and Merchant Center. A lasting token belongs to the client and the account, not to an address to return to. So the new shop can go on with it, and the owner does not connect again.

| What | From the old shop | To the group `google` |
| --- | --- | --- |
| Client for the shop's own services | `google_oauth_client_id`, `google_oauth_client_secret` | `clientId`, key `clientSecret` |
| Client for customers | `nsl_google`, with its secret unlocked by the old shop itself | `customerClientId`, key `customerClientSecret` |
| Lasting token | `mino_google_oauth_connection`, unlocked by the old shop itself | Key `refreshToken` |
| Permissions | The scopes that stand with it, only the four that the new shop knows | `permissions.given` |
| Mark of the client | Not taken over: made in the new shop with `fingerprintOfClient`, in the place where it runs | `permissions.fingerprint` |

- **The mark holds the staff address.** With the mark of another place the connection counts as ended. So the writer makes it again in every run, also when the row comes from the prepared shop.
- **Nobody withdraws the token**, not on the evening and not on day 8: both shops use the same one, so "withdrawn" for the old shop also ends the new one. On day 8 the old shop only loses its copy.
- **Address to return to for customers:** `/account/google/` on the shop's address was added at the client on 27 December 2026. Those of the old shop stay until day 8, for the way back. The one on `localhost`, for trying it out, can go before the evening.
- **Address to return to for staff:** `/admin/shop/google/callback` on the staff address is not there yet. It is needed only when somebody presses "Verbind Google" again. The lead adds it before the evening, so that this always works.
- **Not tried yet:** the new shop has not used the token, because the old shop needs it. The rehearsal proves it. If Google refuses it there, the owner connects once more in the prepared shop.
- **Customers' sign-in was not tried with the real Google either.** Do it on the place `test` of the new server, whose own `/account/google/` has to be added at the client first: a new customer; the same one again; connect Google to an existing account and disconnect it; an address with an unconfirmed account; close Google's window halfway; go back; use one return address twice.

### The small pull request

Some days before, **not at lunch or dinner time**: `deployment/` is a part of the old shop, so this merge is a real deploy and closes the shop for some minutes.

```bash
git -C "$REPO" fetch origin
git -C "$REPO" worktree add -b keep-closed-for-move "$PRIVATE/evening/keep-closed" origin/release
cd "$PRIVATE/evening/keep-closed"
git checkout "$COMMIT" -- deployment/go-back.sh deployment/restore-database.sh
git diff --cached --stat
git commit --message 'fix(deployment): keep the old shop closed while it is closed for the move'
git push origin keep-closed-for-move
gh pr create --repo "$GITHUB_REPO" --base release --head keep-closed-for-move --title 'fix(deployment): keep the old shop closed while it is closed for the move' --body 'Two checks for the evening of the switch. This deploys the shop.'
```

The diff shows two files with four new lines each, and nothing else. **OWNER says yes to the merge and its hour.** Then:

```bash
gh pr merge keep-closed-for-move --repo "$GITHUB_REPO" --merge
gh run watch --repo "$GITHUB_REPO" <number of the run of deploy-theme.yml>
ssh -n "$OLD" "grep -c 'closed for the move' '$OLD_SITE'/wp-content/themes/minomarkt/deployment/go-back.sh '$OLD_SITE'/wp-content/themes/minomarkt/deployment/restore-database.sh"
```

- **Good:** the deploy is green, the shop is open, and neither number is `0`. The merge stands in `emergency-changes.md`. Then `git -C "$REPO" worktree remove "$PRIVATE/evening/keep-closed"`.
- **When it fails:** as with every deploy of the old shop, "Way back" in `README.md`. Without this pull request rule 1 is the only guard on the evening.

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
```

Then the five files, only when `OLD_MOVE` is empty:

```bash
cd "$MOVE/evening"
rsync -a close-old.sh open-old.sh closed-page.php pause.php fingerprint.php "$OLD:$OLD_MOVE/"
```

Read how the server's list of jobs starts WP-CLI (`ssh -n "$OLD" 'crontab -l'`, or the hosting's panel). Closing waits for every command that starts `wp`, a versioned `wp-cli` or `wp-cron.php`. When another program stands there, step 4 gets `JOB_PROGRAM='<a part of that command>'` in front of `bash`.

Then the scripts of the way back look whether they could work there. This changes nothing on the server:

```bash
cd "$MOVE" && bun back/run.ts probe --server
```

- **Good:** no line of that look says `OPEN`. Every merge in that list stands in `emergency-changes.md` with where it was taken over, or changed only the paths of the new shop. `BRANCH` stands on `COMMIT`. No deploy runs, and "Auto Deploy" is off in Dokploy. Both disks have room for twice the databases. Dokploy's last copies of both databases and the photos are good. The page "Status" of the prepared shop asks for nothing. Everybody who is needed answers.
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

- **OWNER says yes to this merge.** Then `gh pr merge evening-no-push --repo "$GITHUB_REPO" --merge`. Write its merge commit down: way back 1 turns it back.

```bash
git fetch origin release
git show origin/release:.github/workflows/deploy-theme.yml | sed -n '/^on:/,/^concurrency:/p'
gh run list --repo "$GITHUB_REPO" --workflow deploy-theme.yml --limit 3
```

- **Good:** only `workflow_dispatch:` stands between `on:` and `concurrency:`, the pull request changed one file, and no deploy started. Then `git -C "$REPO" worktree remove "$PRIVATE/evening/no-push"`.
- **When it fails:** another evening. Turn the merge back, as in way back 1.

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

1. In Dokploy, tab "Containers" of the prepared shop: "Stop" at `web`, `worker`, `medusa` and `render`, in that order. Do not start them again there: step 13 removes stopped containers and makes new ones, so no page and no setting of `test` stays behind. `database` and `redis` stay on. **Not the "Stop" of the whole service**, which stops the databases too.
2. Take the prepared databases from the server. **Never `write/databases.ts keep`**: that keeps the last run on this computer, without what staff and owner did.

```bash
cd "$MOVE"
move_settings
for name in medusa payload; do
    inside database "pg_dump --username=shop --format=custom $name" > "evening/out/prepared-$name.dump"
done
bun write/databases.ts up
here psql --username=postgres --set=ON_ERROR_STOP=1 <<'SQL'
DROP DATABASE IF EXISTS prepared_medusa WITH (FORCE);
CREATE DATABASE prepared_medusa OWNER medusa;
SQL
here pg_restore --username=postgres --role=medusa --no-owner --no-acl --dbname=prepared_medusa --exit-on-error < evening/out/prepared-medusa.dump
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

This one command does steps 9 and 10: it loads the copy once more, counts the old cases, looks that every table, option and field is known, exports everything again from the one copy, asks Mollie, moves, compares, and looks at every old address. It says per step whether it was good and how long it took. The last writer is `old-dates`: it gives dishes, packages, categories, choices and prices their old dates.

When it says `good  move`, look what was left out:

```bash
bun -e 'for await (const file of new Bun.Glob("*.report.json").scan("write/out")) for (const [kind, { read, written, skipped = [], notes = [] }] of Object.entries(await Bun.file(`write/out/${file}`).json())) if (skipped.length + notes.length > 0 || read !== written) console.log(file.replace(".report.json", ""), kind, { read, written, skipped: skipped.length, notes: notes.length })'
```

- **Good:** `good` behind every step up to `move`. For each kind `written` plus `skipped` is `read`, and the numbers of `skipped` and `notes` are those of the rehearsals. The reasons stand in the same files; read a new one there.
- **OWNER**, only when the move stops at something a person must decide: two customers with one address in two spellings, or an order that does not add up. The answer goes in `export/decisions.json` or `write/decisions.json` inside the place; the README of the private folder names each form.
- **When it fails:** repair the script in `PRIVATE`, `bash "$PRIVATE/real.sh" open`, and give the same command again. The prepared shop of step 8 is still loaded. No repair in the database.

### 10. The comparison, and to the new server

Planned 00:10 | at most 50 min: 30 to compare, 20 to load | ready by 07:25, green by 07:05 | measured: – | decides: lead

The command of step 9 goes on with the comparison by itself.

- **Good:** the last line is `GREEN in <minutes>`: all counts, and of every order total, VAT per rate, discount and refunds, are equal to the cent. `reports/vat-per-quarter.json` has two equal numbers per quarter. `WAITS` findings 7 to 12: their repairs are written and not proven yet.
- **When it fails:** `reports/comparison.json` names each record by its old number. Repair as in step 9 and give its command again. One more turn takes at most 135 minutes, without the time to repair. Red at 07:05: way back 1.

At once after `GREEN`, keep what the way back and staff need:

```bash
bun -e 'const { data } = await Bun.file("export/out/unpaid.json").json(); for (const order of Object.keys(data.paid)) console.log(order)' > evening/out/paid-at-mollie.txt
wc -l evening/out/paid-at-mollie.txt
```

`paid-at-mollie.txt` holds the numbers of orders that looked unpaid in the old shop but were paid at Mollie. They move as received. **Their customers never got a confirmation, and staff never saw them.** Steps 18 and 23 use this list.

As soon as it is green, while the owner reads step 11, the result goes to the new server. No program runs there. The prepared databases are put aside, not deleted:

```bash
inside database 'psql --username=shop --dbname=postgres --set=ON_ERROR_STOP=1' <<'SQL'
ALTER DATABASE medusa RENAME TO prepared_medusa;
ALTER DATABASE payload RENAME TO prepared_payload;
SQL
```

"Is being accessed by other users" means that Dokploy makes its hourly copy at that moment: wait a minute and do it again. On a second turn they stand aside already. Then only what the first turn made goes: `DROP DATABASE medusa; DROP DATABASE payload;`. Look first that `prepared_medusa` and `prepared_payload` are there (`\l`).

```bash
inside database 'psql --username=shop --dbname=postgres --set=ON_ERROR_STOP=1' <<'SQL'
CREATE DATABASE medusa;
CREATE DATABASE payload;
SQL
for name in medusa payload; do
    here pg_dump --username=postgres --format=custom "move_$name" > "evening/out/$name.dump"
    inside database "pg_restore --username=shop --no-owner --no-acl --dbname=$name --exit-on-error" < "evening/out/$name.dump"
done
photos 'find . -type f -printf "%p %s\n"' | LC_ALL=C sort > evening/out/photos-there.txt
(cd write/photos && find . -type f ! -name copied.json -exec stat -f '%N %z' {} +) | LC_ALL=C sort > evening/out/photos-here.txt
LC_ALL=C comm -13 evening/out/photos-there.txt evening/out/photos-here.txt | sed 's/ [0-9]*$//' > evening/out/photos-new.txt
wc -l evening/out/photos-new.txt
COPYFILE_DISABLE=1 tar -C write/photos -cf - -T evening/out/photos-new.txt | photos 'tar -xf - --no-same-owner'
photos 'chown -R 1000:1000 .'
inside redis 'redis-cli flushall'
```

Only photos that are new or have another size are sent. When there is none, leave the line with `tar` out.

The comparison saw the databases on this computer, so the server's must be the same ones:

```bash
rows() { grep --invert-match --extended-regexp '^\\(un)?restrict ' | shasum -a 256; }
for name in medusa payload; do
    here pg_dump --username=postgres --data-only "move_$name" | rows
    inside database "pg_dump --username=shop --data-only $name" | rows
done
photos 'find . -type f -printf "%p %s\n"' | LC_ALL=C sort | LC_ALL=C comm -13 - evening/out/photos-here.txt | wc -l
```

- **Good:** the two lines of each database are equal. The last number is `0`: no photo is missing there.
- **When it fails:** drop the two new databases on the server and load them again.

### 11. The owner reads the result

Planned 00:40, beside the loading of step 10 | at most 10 min | ready by 07:25 | measured: – | decides: **OWNER**

The lead sends the owner: green or red, the number of orders, customers and dishes in both shops, the order value and VAT of the last quarter in both, the list of what was left out with the reason, and how many orders stand in `paid-at-mollie.txt`. No name and no address in a message.

- **OWNER says "go on"**, or gave it in step 1 for the case that everything is green.
- **When it fails:** red at 07:05, or the owner says no: way back 1.

## C. The new shop goes live, still unseen

### 12. From `test` to `live`

Planned 01:00 | at most 5 min | ready by 07:30 | measured: – | decides: lead

1. In Dokploy, tab "Environment": `SHOP_MODE` gets `live`. Save. All programs read it from there.
2. Open the tab again and read the line back. `MEDUSA_PUBLISHABLE_KEY` stays as it is: step 13 gives this key to the new database.

- **Good:** the line says `live`. No program runs, so nothing can start in the wrong mode; the new value counts from step 13.
- **When it fails:** set it again.

### 13. The first release

Planned 01:05 | at most 40 min | ready by 08:10 | measured: – | decides: lead, on the owner's word of step 11

```bash
test "$(git -C "$REPO" ls-remote origin "$BRANCH" | cut -f1)" = "$COMMIT" && echo 'BRANCH IS GOOD'
```

Then, in Dokploy, the button "Deploy". Follow the log under "Deployments". Dokploy builds `COMMIT`, `save` writes both new databases to the disk `saved`, `migrate` changes the tables and gives Medusa its key, the four programs start one after the other, `web` only counts as good when home page, menu, cart and checkout open, and `look` asks each program for its mode, database and Redis. That ordering is off is seen in step 14.

```bash
ssh -n "$NEW" "git -C /etc/dokploy/compose/$APP/code rev-parse HEAD"
ssh -n "$NEW" "docker ps --filter label=com.docker.compose.project=$APP --format '{{.Names}} {{.Status}}'"
```

- **Good:** the deploy is green; the first answer is `COMMIT`; near the end of its log `look` says of `render`, `medusa`, `web` and `worker` that each is good; six containers are healthy. Then start the hourly copies of `medusa` and `payload` under "Backups" by hand: both are good, so tonight's data stands outside the server.
- **Right after "good"**, keep the numbers of the move until day 8:

  ```bash
  cd "$MOVE" && bun back/run.ts keep
  ```

  "Something is kept already" is only right when this step is done a second time on the same evening.
- **"Medusa made no publishable key":** look whether step 10 loaded `medusa` on the server (`ask medusa <<<"SELECT count(*) FROM api_key WHERE type = 'publishable'"`), and try again.
- **The build stops, or the server is slow:** `ssh -n "$NEW" 'free -g; df -h /'`. Nothing of the shop runs yet, so press "Deploy" again when there is room.
- **When it fails:** the programs that started stay on. Nobody sees them, ordering is off and the jobs are stopped. Read the step that the log names, repair a setting, and "Deploy" **once** more. Still wrong: way back 1.

### 14. The look from inside

Planned 01:45 | at most 25 min | ready by 08:35 | measured: – | decides: lead; **OWNER** signs in

For the looks in a browser, start one that knows the new server. The address records still lead to the old one:

```bash
open -na 'Google Chrome' --args --user-data-dir="$MOVE/evening/out/browser" --host-resolver-rules="MAP $SITE $NEW_IP" "https://$SITE/"
```

What was made in `test` goes first:

```bash
shop "shop.js refresh person=$OWNER confirm"
shop "shop.js jobs run name=refresh-search person=$OWNER confirm"
```

| Look | Command or act | Good when |
| --- | --- | --- |
| Search engines | `unseen "https://$SITE/robots.txt"` | Lets everybody in and names the sitemap |
| No `noindex` | `for page in / /producten/ /contact/; do unseen --include "https://$SITE$page" \| grep -ic noindex; done` | `0`, three times |
| Closed to machines | `unseen --output /dev/null --write-out '%{http_code}' "https://$SITE/internal/state"` | `404` |
| Mollie's live key, and every other service | "Status", block "Verbindingen" | Mollie answers. No key of Bird or Postcode.eu is no fault (C45) |
| Ordering | Home page, menu and checkout in that browser | Each says that ordering is off, with the hour of `OPENS` |
| Search | `/zoeken/` in that browser; and the number of records at Algolia | A known dish is found. The number of records is that of the dishes, packages, pages and articles that may be found |
| Mail | `shop "shop.js mails send to=$OWNER only=password_reset person=$OWNER confirm"` (its names: `shop "shop.js mails list"`) | **OWNER** has it, not in spam. It is a test text with an invented link |
| SMS | "Status" | "Bird (sms)" says "Uit". The shop has no account for text messages (C45), so nobody gets one and nothing waits for it |
| Staff | **OWNER** opens the staff address and signs in with the password and second step of before | The page "Bestellingen" opens |
| Quiet | "Status" and Instellingen, "Automatische taken" and "Online bestellen" | "Alle taken stoppen" is on. Ordering is off, with the hour of `OPENS`. No key is unreadable, and none is missing except those of text messages and addresses (C45) |

- **When it fails:** a setting: repair it, and press "Deploy". A fault in the program: way back 1.

### 15. The last moment to go back without losing anything

Planned 02:10 | at most 10 min | ready by 08:45 | measured: – | decides: **OWNER**

- **OWNER says "go on"**, or gave it in step 1 for the case that all of step 14 is good. A mail that did not arrive is not "all good".
- **When it fails:** way back 1. The old shop is open within 15 minutes.

## D. Visitors come to the new shop

### 16. The address records

Planned 02:20 | at most 15 min | ready by 09:00 | measured: – | decides: **OWNER** says yes to the DNS change

The records of the shop's domain are changed through the API of the company that keeps them. The private file sets `zone`, the address of the domain there, and `dns`, a `curl` that signs in without showing the key. First the old state, which way back 2 needs:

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

- **Good:** the three servers give only the new address, `MX` is as before, the certificate is right, and the page says when ordering opens. `www` answers without a certificate fault, with 301 or 308 to the same page. Look also on a phone **without** Wi-Fi. The old server keeps answering 503 for who still comes there.
- **When it fails:** put the records back as in way back 2, and then way back 2.

### 17. The connections

Planned 02:35 | at most 20 min | ready by 09:20 | measured: – | decides: lead

One connection that fails stops nothing. Telegram or the printer must work before step 22.

| Connection | Do | Good when |
| --- | --- | --- |
| **Telegram** | `shop "shop.js telegram connect person=$OWNER test"` shows the plan, then the same with `confirm`. It gives every bot the new secret and the commands; the address stays the same, and the old shop's secret ends with it | `shop 'shop.js telegram status'` shows every bot connected. **OWNER** sends a command, such as `/vandaag`, and gets an answer |
| **Merchant Center, off** | In Merchant Center, end the source and the connection of the old plugin. The lead does it in the browser where the owner is signed in. **OWNER** only when Google asks to sign in | The old source is gone |
| **Merchant Center, on** | `shop "shop.js jobs run name=google-menu person=$OWNER confirm"`: it also sends the dishes that Google does not have yet | One source, and a known dish stands there **once**, with the same id |
| **Brevo** | Nothing: address and key stay the same | "Status" shows it connected |
| **Print connectors** | Nothing: address and key stay the same | "Status" shows each paired station online. A computer that is off at night comes in step 18 |

**Pause until 08:00**, when the time allows it. Nothing watches from outside (C47), so before the pause and once an hour the lead opens the home page.

### 18. The look from outside

Planned 08:00 | at most 30 min | ready by 09:50 | measured: – | decides: lead, with **OWNER** and staff

On a phone without Wi-Fi and on a computer, each time in a new private window. The lead does the lines without a name.

| # | Look | Good when |
| --- | --- | --- |
| 1 | Home page and menu | Photos, prices and "weer open op" are there |
| 2 | A dish with choices, and a package | Price changes with the choices. Allergens are there |
| 3 | Cart and checkout | It says that ordering is off, and until when. Nothing can be paid |
| 4 | **OWNER** or staff sign in to an own customer account with the old password | Old orders and the balance of points are there. Take also one of somebody who works here and orders as a customer: orders and points come along for them too. `WAITS` finding 11, written and not proven |
| 5 | A sign-in with Google | The same account |
| 6 | Old addresses: a dish, a category, an article, a printed QR code, and an order link from an old mail | The page itself or one redirect |
| 7 | `robots.txt`, `sitemap.xml` and the second domain | The sitemap has only addresses of the shop; the second domain leads to it |
| 8 | **Staff** sign in at the staff address, each with their own password and second step | Everybody gets in |
| 9 | Board "Afhalen" | The orders for today and later stand there, with time and dishes. **Look first for each number of `paid-at-mollie.txt`**: when its time is today or already over, staff call the customer now |
| 10 | Telegram: **staff** open the list of orders | The same orders |
| 11 | **Staff** print a test receipt at each station | Paper comes out |
| 12 | "Status" | Nothing under "Hier moet je naar kijken" that is not explained |

- **When it fails:** a small fault is repaired or noted. Something that ordering needs: way back 2.

### 19. Open payments

Planned 08:30 | at most 15 min | ready by 10:05 | measured: – | decides: lead

```bash
shop "shop.js jobs run name=sync-payments person=$OWNER confirm"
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

Messages go out while the jobs are stopped, because each one is sent at the moment it is made. Only trying again waits for step 22. A message that stays behind: `shop "shop.js jobs run name=messages person=$OWNER confirm"`.

- **Good:** all of 4, and after the refund: the order is cancelled, its time is free again, and **Mollie accepted the refund**. The money is on the account some days later.
- **When it fails:** paying: read the state at Mollie, repair, and make a new link. The refund is refused: record it by hand in the dashboard, and pay it back in Mollie's screens. Not solved at 10:35: way back 2.

### 21. The missed daily jobs

Planned 09:15 | at most 30 min | ready by 11:05 | measured: – | decides: lead

One by one, in this order:

```bash
shop "shop.js jobs run name=expire-points person=$OWNER confirm"
shop "shop.js jobs run name=best-sellers person=$OWNER confirm"
shop "shop.js jobs run name=clean-up person=$OWNER confirm"
shop "shop.js jobs run name=refresh-search person=$OWNER confirm"
shop "shop.js jobs run name=morning-report person=$OWNER confirm"
shop "shop.js jobs run name=google-figures person=$OWNER confirm"
```

- **Good:** each one ran. That it ran already is good for `refresh-search`, which ran at step 14. The morning report stands in the chats.
- **When it fails:** after a fault in `expire-points` or `clean-up`, stop: read the fault, repair, and start that line again before the next one. Another job that fails stops nothing and runs again at its own time.

### 22. Ordering opens

Planned 09:45 | at most 10 min | ready by 11:15 | measured: – | decides and does: **OWNER**

1. **OWNER**: Instellingen, "Automatische taken": "Alle taken stoppen" goes off. Save.
2. **OWNER**: Instellingen, "Online bestellen": "Bestellen weer aanzetten".

- **Good:** a phone that never saw the shop can put a dish in the cart and choose a time. After 5 minutes "Status" shows a good turn of `messages`, `expire-holds`, `sync-payments` and `outside-copies`.
- **When it fails:** **OWNER** or the lead presses "Bestellen stoppen". Then as at 23.
- **Not open at 11:20:** **OWNER** chooses: a later opening, or way back 2. That one starts at 11:25 at the latest.

### 23. The first real order

Planned 09:55 | at most 45 min | measured: – | decides: **OWNER**

- **Good:** the first order of a customer is on the board, in Telegram and on paper, and the customer's confirmation went out ("Status", messages).
- **When it fails:** **OWNER** decides: "Bestellen stoppen" and repair, or way back 3.

**Staff**, as soon as ordering is open, for each number of `paid-at-mollie.txt`: open the order, block "Berichten", "Bericht sturen", choose the confirmation of the order, "Versturen". It then says "Verstuurd". Whoever has no address that works is called.

### 24. The code goes to `release`

Planned 10:40 | at most 20 min | measured: – | decides: **OWNER** says yes to the merge

```bash
cd "$REPO" && git fetch origin
merged=$(git merge-tree --write-tree origin/release "$COMMIT") && git show "$merged:.github/workflows/deploy-theme.yml" | sed -n '/^on:/,/^concurrency:/p'
```

**`push:` may not stand in that last answer, and "Auto Deploy" must still be off in Dokploy.** Otherwise the merge starts the old deploy, which can open the old shop, or a release that nobody planned. When `push:` is there, or the two do not merge by themselves: first take it out on the branch of the new shop too, and look again.

- **OWNER says yes to the merge.** It is a merge commit, never a squash: `COMMIT` itself must be on `release`.

```bash
gh pr merge <number of the pull request> --repo "$GITHUB_REPO" --merge
git fetch origin && git merge-base --is-ancestor "$COMMIT" origin/release && echo 'IS ON RELEASE'
gh run list --repo "$GITHUB_REPO" --limit 5
```

- **Good:** `IS ON RELEASE`, no run of `deploy-theme.yml` worked at anything, and Dokploy started no deploy. Only then, in Dokploy: the branch becomes `release`, and "Auto Deploy" goes on as in step 7 of "Setting up a place" in running.md. Do not press "Deploy": the shop runs `COMMIT` already.
- **When it fails:** another day. The shop does not need it.

## Only one shop acts

The second reader ticks each line, and keeps the list all evening.

| What | Old shop off | New shop on | Way back 1 | Way back 2 | Way back 3 |
| --- | --- | --- | --- | --- | --- |
| Taking orders | 4 | 20 for one order, 22 for everybody | Old on | Old on | New off in 1, old on in 6 |
| Jobs | 5 | 21 once, 22 for good | Old on; new were never on | Same | New off in 2, old on in 6 |
| Mail | 5 | 14 to the owner, 20 for one order, 22 | Old on | Same | New off in 5, old on in 6 |
| Mollie's messages | 4 (503) | 16, because the address leads there | Old on: Mollie repeats them | With the address | With the address |
| Telegram | 5; its secret ends in 17 | 17 | Nothing changed | Old secret again | Old secret again |
| Merchant Center | 17 | 17 | Nothing changed | Connected again | Connected again |
| Google's menu, search and Brevo | 5 | 14 search, 17 Google, 20 Brevo | Old on | Same; run them once in the old shop | Same |
| Printers | 5 | 16, with the address | Old on | With the address | With the address |
| Releases | 2 (push), the button stays | 13 by hand, 24 by a merge | Push on again | Same | New off in 5 ("Auto Deploy"), push on again |

## Way back

**OWNER decides, always.** Until day 8 the old shop and the button of its deploy stay ready.

### 1. Before the addresses point to the new shop

From step 5 up to step 15 | at most 15 min | measured: –

| # | Do | Good when |
| --- | --- | --- |
| 1 | From step 12 on: `SHOP_MODE` back to `test` under "Environment". Then "Stop" at `web`, `worker`, `medusa` and `render` under "Containers" | `docker ps` on the new server shows of the shop only `database` and `redis` |
| 2 | `ssh "$OLD" "bash '$OLD_MOVE/open-old.sh' '$OLD_SITE'"`: closed page away, and mail, jobs, Telegram, Google and Brevo go on | "The old shop is open, and its jobs run again." |
| 3 | `open-old.sh` empties both caches and looks at the home page itself. Only when it says that one was not emptied: `old cache flush` or `old litespeed-purge all` | It ends without a warning |
| 4 | Open home page, menu, cart and checkout, and put a dish in the cart | A free time can be chosen |
| 5 | Payments that Mollie reported meanwhile come by themselves, because Mollie repeats its message. For each payment that step 6 or Mollie's screens show as paid and the old shop as open, once: `old "eval 'App\\ThirdParty\\Mollie\\MollieWebhook::deliver(\"<number of the payment>\");'"` | No paid order is open |
| 6 | Turn the merge of step 2 back: `git revert -m 1 <merge commit>` on a branch, pull request, **OWNER says yes to the merge**. It changes only `.github/`, so it starts no deploy | `push:` stands in `deploy-theme.yml` on `release` again |
| 7 | When step 10 already loaded the new server: the prepared shop comes back, see below. Without this the next evening takes the failed move for the prepared shop | Staff sign in at the staff address again |

Part 7 has no hurry: the old shop is open already. Look first with `\l` that `prepared_medusa` and `prepared_payload` are there. The databases of this evening go away, so **after way back 2 only when its part 7 is done**, and after way back 3 not before the owner says so:

```bash
inside database 'psql --username=shop --dbname=postgres --set=ON_ERROR_STOP=1' <<'SQL'
DROP DATABASE medusa;
DROP DATABASE payload;
ALTER DATABASE prepared_medusa RENAME TO medusa;
ALTER DATABASE prepared_payload RENAME TO payload;
SQL
inside redis 'redis-cli flushall'
```

Press "Deploy", in the mode `test`; the four programs were stopped in part 1. It gives the prepared database the same key again and starts all programs.

From step 13 on the numbers of this evening were kept, and the next move refuses while they are there. So **after this part, and never before it**: `rm -r "$MOVE/back/out/kept"`. The next evening makes and keeps its own.

**The old shop does not open.** `open-old.sh` opens it also when both kept pages are gone, because it knows `0-pause.php` of the move by its text. It refuses only when something else closed the shop, or when a deploy, backup or restore still works. By hand, when the script itself cannot run: look that `wp-content/mu-plugins/0-pause.php` says "closed for the move"; remove `.maintenance` in the folder of the site; remove `0-pause.php`. Then go on at 3. **After way back 2 or 3** its last line can say that the home page answers something else than 200, because the server may still find the new shop at the address: look with a browser.

### 2. After that, before ordering opened

From step 16 up to step 21 | at most 30 min | measured: –

| # | Do | Good when |
| --- | --- | --- |
| 1 | The address records go back: for each record of `zone-before.json` that step 16 changed or removed, the same `PUT` with its old value and `ttl` 300. **OWNER says yes to the DNS change** | The three servers of step 16 give the old address, also `AAAA` |
| 2 | Refund the test order when that was not done, and write its number, payment and refund in `reports/evening.md`. The old shop does not know it | Mollie accepted the refund |
| 3 | Way back 1, parts 1 to 6. Leave `web` and `medusa` on until 10 minutes after 1, for who still comes there. The databases stay | As there |
| 4 | Telegram: `old mino chat webhook sync --user="$OLD_USER" --confirm`, then `old mino chat commands sync --user="$OLD_USER" --confirm` | `old mino chat webhook status` is good, and **OWNER** gets an answer to a command |
| 5 | Merchant Center: connect the old plugin again, in the dashboard of the old shop. **OWNER** signs in at Google when it asks | The dishes stand there once |
| 6 | `old mino algolia reindex` and `old mino google menu sync` | Search finds a dish |
| 7 | The same day, while the old shop is open: what visitors left in the new shop goes to the old one, **erasings first** | Green, see below |

**Part 7.** `medusa` of the new shop is off, but its databases are there: requests, signups and stops, new accounts, changed details, reviews and erasings go over, without orders. First "Reading the new shop" below. Then:

```bash
BACK_MODE=visitors bun back/run.ts write --server
BACK_MODE=visitors bun back/run.ts compare --server
```

- **Good:** "Written into the old server, mode visitors", and then `GREEN`. The old shop stays open meanwhile, and was saved first as `$OLD_MOVE/before-way-back-<time>.sql.gz`.
- **OWNER says yes to the mails** with a link for a new password. Then `BACK_MODE=visitors bun back/run.ts passwords --server`. When it says "still to send", start it again the next day.
- **When it fails:** `back/out/server.log` holds what the old server said. Start the same command again: nothing stands twice.

### 3. After ordering opened, for 7 days

At most 2 hours with ordering closed | measured: – | numbers and times as in switch-plan.md

| # | At most | Do | Good when |
| --- | --- | --- | --- |
| 1 | 10 min | "Reading the new shop" below, then `bun back/run.ts list`. It makes `back/out/list-for-owner.md`: what does not come along (texts, photos, packages, choice groups, settings). **OWNER** reads it and says "go back". Then **OWNER** or the lead: "Bestellen stoppen", with the hour of opening | The command ends with "No refund waits at Mollie". It stops and names the order while a refund waits: look again after some minutes, and only then "go back". A new phone cannot order |
| 2 | 15 min | `sync-payments` as in step 19. Then "Alle taken stoppen" on. Start both hourly copies under "Backups" in Dokploy by hand. Go through every line `OPEN payment` of part 1. "Paid, but it belongs to nothing" is money that somebody gives back by hand in Mollie's screens | No payment is open, or it stands in the list. The copy is new |
| 3 | 40 min | Look that the old shop is still closed: `curl --silent --output /dev/null --write-out '%{http_code}' --resolve "$SITE:443:$OLD_IP" "https://$SITE/"` gives `503`. **Never `look.ts` here**: the address leads to the new shop. "Reading the new shop" once more, because ordering is closed now. Then `bun back/run.ts write --server`. It saves the old shop first, as `$OLD_MOVE/before-way-back-<time>.sql.gz`, and refuses when that shop is open or a refund still waits. **First every finished erasing**, then orders, payments, refunds, points, coupon use, refusals, requests, customers, prices, offers, availability, days and hours, signups and reviews. Cut off halfway: start it again, nothing stands twice | "Written into the old server, mode all". The report `back/out/report.json`: read, written, skipped with the reason. No mail left |
| 4 | 15 min | `bun back/run.ts compare --server` | It ends with `GREEN` |
| 5 | 20 min | Way back 2, parts 1, 4 and 5. "Auto Deploy" off in Dokploy. `SHOP_MODE` to `test`, and "Stop" at the four programs under "Containers". The printers follow the address | The list "Only one shop acts" |
| 6 | 20 min | Way back 1, parts 2 to 6. After the opening, customers with a new password get a link to set it again: **OWNER says yes to these mails**, then `bun back/run.ts passwords --server`. When it says "still to send", start it again the next day: 50 a day, because the mailbox takes 100 | A real order goes the whole way: board, Telegram, paper |

**Reading the new shop.** From the databases on the new server to databases of their own on this computer. It changes nothing in either shop:

```bash
bash "$PRIVATE/real.sh" open
cd "$MOVE"
move_settings
bun write/databases.ts up
for name in medusa payload; do
    inside database "pg_dump --username=shop --format=custom $name" > "back/out/$name.dump"
done
bun back/run.ts load
```

- **Good:** "The newest state of the new shop is loaded".
- "Nothing was kept of the move": `keep` of step 13 was forgotten. Do it now, when `write/out/numbers.json` is still that of the evening.
- On the server everything belongs to the database user `shop`. `load` restores without owners, as step 8 does. A real dump of that user comes first in the rehearsal, so look at this step there.

**Every one of the seven days** the way back is tried on the copy of the old shop, which stands on this computer since the evening. Nothing goes to the old server, and its copy is not fetched again, because that shop has not changed since step 5:

```bash
bun copy/shop.ts load > evening/out/load.log 2>&1; tail -n 1 evening/out/load.log
bun back/run.ts write && bun back/run.ts compare
```

It starts with "Reading the new shop" and ends with `GREEN`. Without `--server` both commands work only in the copy.

When the old deploy is used after step 24, its button builds what stands on `release`: the theme is still there, so it stays usable until day 8.

## What the owner does or says

| Step | What |
| --- | --- |
| Before | Switch Dokploy's notifications to Telegram on; yes to every copy of the live shop; yes to the small pull request to `release` and its hour, some days before; sign in at Merchant Center, GitHub and the staff address in the browser of the evening; tell staff; choose the hour that visitors read |
| 1 | "Go", and whether 11 and 15 may go on by themselves when all is green |
| 2 | Yes to the merge that takes the start by a push away |
| 3 | Say that the evening report arrived |
| 4 | "Close" |
| 9 | Only when asked: a decision about one customer or order |
| 11 | "Go on", after reading the comparison |
| 14 | Look for one mail; sign in at the staff address with the second step |
| 15 | "Go on": the last moment without loss |
| 16 | Yes to the change of the address records |
| 17 | Send one command to the bot; sign in at Google only when it asks |
| 18 | Sign in as a customer; staff sign in and print |
| 20 | One real order with iDEAL, and its refund |
| 22 | Jobs on, ordering on |
| 23 | Decide when the first order does not arrive; staff send the confirmations that were never sent |
| 24 | Yes to the merge into `release` |
| Way back | Every one of the three, its DNS change, its merge, the list of what does not come along, the mails for a new password, and connecting Merchant Center again |
| Day 8 | Choose the passphrase of the kept copy, put it at both places, and open an old order from each; then yes to throwing the copy away |

## Day 8

**When the switch is final**, on the owner's word. The order counts: what is thrown away in part 5 cannot be made again.

| # | Do | Good when |
| --- | --- | --- |
| 1 | `bash "$PRIVATE/real.sh" open`, `cd "$MOVE"`, then `bun kept-copy/make.ts`. It makes the readable copy of all old orders per year, from the exports and the comparison of the evening. It may be done on any day after the evening | It ends with `GREEN`. It refuses when the comparison is older than the export, or has a difference |
| 2 | **OWNER**, in an own window on this Mac: `bash kept-copy/lock.sh` in the same folder. It asks twice for a passphrase of at least 20 characters. That stands only in the owner's password manager, as "Oude winkel, bestellingen"; the lead never sees it | "locked and opened again" for each file, then `GREEN` |
| 3 | Everything in `reports/kept-copy/locked` goes to both places: the folder `oude-winkel` in the bucket of the copies at Backblaze, and "Oude winkel" on the owner's Mac. Only these locked files, never the folder `out` | Both places have as many files, and `shasum -a 256 -c SHA256.txt` is good in a copy that came back from Backblaze |
| 4 | **OWNER opens an old order from each of the two places**, as `LEES-MIJ.txt` says: open `bedragen-<year>`, look for its number in `bonnen.html`, and find its name in `namen-<year>` | The order is right. **Only now the old hosting may end**, and only now part 5 |
| 5 | `bash "$PRIVATE/real.sh" throw-away`. After it no way back is possible any more | "Thrown away", and it names what it cannot remove |
| 6 | **By hand, on the new server**: `DROP DATABASE prepared_medusa; DROP DATABASE prepared_payload;`, after a look with `\l` that `medusa` and `payload` are other ones. Dumps of the prepared shop that stand there go too | Only `medusa`, `payload` and `postgres` are left |
| 7 | **By hand, on the old server**: the files of the move in `OLD_MOVE`, also every `before-way-back-*.sql.gz`, because those hold customers. Look first with `ssh -n "$OLD" "ls -A '$OLD_MOVE'"` | That folder is empty |
| 8 | What somebody copied out of the place by hand | Nothing is left |

**When they went back for good**, the old shop still has its own orders, so parts 1 to 4 fall away. Then parts 5, 7 and 8, and on the new server all databases of the shop.

## What still waits

"Finding" is a number of the reading of all scripts, `reports/reading-all.md` in the private folder. Four people repair them; the lines above are read once more when they are done.

| Step | Waits for | What comes here |
| --- | --- | --- |
| 10 | Findings 7 to 12: written, not proven. The final run on the invented shop, `reports/final-run.md` | "Good" without a mark |
| 18 | Finding 11: written, not proven. The same run | "Good" without a mark |
| Names | The Compose service of the live shop in Dokploy | `APP` in the private file |
| 16 | P30-T029 | The exact commands for the address records, after reading them |
| Way back 2, part 7, and way back 3 | `load` of `back/run.ts`, which must restore without owners. The final run of the way back, `reports/final-run-way-back.md`; the real old server only in the first rehearsal, with `probe --server` | Measured times |
| All | P30-T027 and T028 | "Measured", and the exact words of every "good" |
