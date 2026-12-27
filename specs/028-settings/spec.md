# P28 Settings and Status

## What this part does

- **The owner** changes every setting of the shop in the dashboard, stops and restarts ordering and the jobs, manages staff, reads the action log, and sees whether jobs, messages and connections work.
- **Staff** see which messages keep failing.
- **Customers** notice it when ordering is off, and when a new opening time or phone number is on the site within a minute.
- **The lead and the owner** have the same maintenance commands on the server as today, and can run each one first without sending or changing anything.

The store behind the settings, the check of a person and the log table are P03. The jobs and messages are P04. The workflows that stop and restart ordering are P02.

## Scenarios

### Story 1: Change a setting (P1)

1. **Given** the owner opens "Instellingen", **When** they pick a group, **Then** every setting of the inventory is there with a Dutch label, a short explanation and its present value.
2. **Given** a wrong value, such as a closing time before the opening time, **When** they save, **Then** the field says what is wrong, nothing is saved and nothing typed is lost.
3. **Given** new opening hours, **When** they are saved, **Then** visitors see them and the checkout offers the new times within one minute.
4. **Given** orders on times that no longer exist after the change, **When** the owner saves, **Then** they first see how many and which orders these are. The orders keep their time.
5. **Given** a saved key, **When** the page opens, **Then** the owner reads "ingesteld" and never the key. An empty field keeps it.
6. **Given** a mistake, **When** the owner opens the log, **Then** they see who changed which fields and when.
7. **Given** a staff member, **When** they open a settings page by its address, **Then** they read that only the owner can do this, and the log has a line.

### Story 2: Stop and restart ordering (P1)

1. **Given** ordering is on, **When** the owner stops it and confirms, **Then** no new order can be placed from that moment, also not by someone who is at the checkout. They keep their cart and read that ordering is off.
2. **Given** ordering is off, **When** a visitor opens the menu, **Then** it is complete, says that ordering is off, and has no order button that does nothing.
3. **Given** ordering is off, **When** a customer opens an unpaid order that still has its time, **Then** they can view and pay it.
4. **Given** ordering is off, **When** the owner enters an order by hand, **Then** that works.
5. **Given** ordering is on again, **When** a visitor reloads, **Then** they can order.
6. **Given** ordering is off and an hour of opening is filled in, **When** a visitor opens the menu, cart or checkout, **Then** they read when ordering opens again.
7. **Given** ordering is off, **When** the owner allows one own test order and opens its link, **Then** the owner can order and pay through the real checkout once, for at most 60 minutes, and every other visitor still reads that ordering is off.

### Story 3: Staff (P1)

1. **Given** a new colleague, **When** the owner adds a name, email address and role, **Then** the colleague gets a mail with a link, chooses a password, sets up the second step and can work.
2. **Given** a colleague, **When** the owner fills in their Telegram number, **Then** the bot answers them with the commands of their role.
3. **Given** a colleague who leaves, **When** the owner removes them and confirms, **Then** dashboard, content admin and Telegram refuse them at the next click. What they did stays in the log with their name.
4. **Given** a lost phone, **When** the owner resets the second step, **Then** that person sets up a new one at the next sign-in.
5. **Given** one owner is left, **When** they try to remove themselves or become staff, **Then** it is refused.
6. **Given** a new sign-in address that the owner filled in, **When** that person confirms it with the mail, **Then** it counts and the shop gets the alert that a sign-in address changed. Only the owner can start this, and only the address they filled in last counts. While it waits, the page and the form show it; saving it again sends a new mail, and saving the old address stops it.
7. **Given** a Telegram number that is already linked, **When** it is given to someone else, **Then** it is refused with the name of who has it.

### Story 4: The log (P2)

1. **Given** a cancelled order, **When** the owner opens "Logboek", **Then** they see person, time, channel, action, order and result.
2. **Given** a refused, cancelled or expired action, or a view of personal data, **When** the owner filters on it, **Then** those lines appear.
3. **Given** any line, **When** anybody tries to change or delete it, **Then** there is no button and no address for it, and the database refuses.

### Story 5: Does everything run? (P2)

1. **Given** the page "Status", **When** the owner opens it, **Then** each job shows its last good run, how long it took and whether it is late.
2. **Given** a job that did not run in time or failed, **When** the page opens, **Then** it stands on top with what to do.
3. **Given** the bot is disconnected or the printer is silent, **When** the page opens, **Then** it says so in words, not only in colour.
4. **Given** a message that failed for the last time, **When** staff open the page, **Then** they see the kind, the order, the reason and what to do. The owner can also try it again.
5. **Given** an outside service does not answer, **When** the page loads, **Then** the rest shows within a few seconds and that service says "geen antwoord".

### Story 6: Commands on the server (P3)

1. **Given** a command that sends or changes, **When** it is started with `--dry-run`, **Then** it shows exactly what it would do and does nothing.
2. **Given** the same command without `--dry-run` and without `--confirm`, **When** it starts, **Then** it changes nothing and says which flag is missing.
3. **Given** a command that shows or changes personal data, **When** no person is named, **Then** it refuses. With a person, the role counts and the log has a line.

## Edge cases

- The same setting is open in two windows: the second save is refused with "is intussen gewijzigd".
- Two groups of opening hours are both marked as pickup hours, or none is: saving is refused.
- A day has other hours and later a closure: the closure wins, and reopening brings the other hours back.
- A welcome code that does not exist, is switched off, or is not marked as the welcome offer: saving is refused.
- A key with a space or line break around it: they are taken off, as now.
- The main key of the server changed: every key says "kan niet worden gelezen", and the page lists which to fill in again.
- The invitation has expired: the owner sends it again; the old link stops working.
- The invited address is already a member of staff: refused with a clear sentence.
- Removing someone who has form requests assigned: the requests stay and become unassigned.
- An owner empties the caches at a busy moment: pages are made again one by one; the menu keeps answering.
- A test shop: the page shows a line that messages, payments and Google are switched off here.

## The commands

Started with `bun run cli <group> <command> --flag <value>`, made with citty as in sadra.nl: `apps/medusa/src/cli/`. `--help` works at every level. `medusa exec` starts it, because the commands need Medusa's container; the `--` in the script keeps its own options apart from ours. `cli/base/` is the same in all projects of the owner, letter for letter: change it everywhere or not at all.

| Flag                                        | Means                                                                                                                       |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `--dry-run`                                 | Shows what would happen. Sends, prints, saves and calls nothing                                                             |
| `--confirm`                                 | Needed for every command that changes or sends something                                                                    |
| `--person <email>`                          | Who does it. Required for personal data and for changes; that they exist, are on and have the role is checked as everywhere |
| `--format table`, `csv` or `json`, `--page` | For lists                                                                                                                   |

A fault ends with exit code 1. Flags come after the command. An unknown flag, a loose word that the command does not ask for, or a flag whose value is forgotten stops it before anything is done; an unknown flag is named with the flags there are, never with its value.

| Line                                            | Commands                                                                                                                                                                                                                                                               | Does it through                                                                                                                                              |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| action log                                      | `log [--result] [--by <email>] [--order] [--limit]`: `--by` is whose actions, because `--person` says who reads                                                                                                                                                        | `readLog`                                                                                                                                                    |
| roles                                           | `staff list`, `staff owner --email --name`: this one asks no `--person`, because it also makes the first owner                                                                                                                                                         | `readStaff`; P03's `makeOwner`                                                                                                                               |
| jobs                                            | `jobs list`: every job with its times, last run and next turn. `jobs run --name <job>`: one job once, also while all are stopped; action `job.run`, owner only, needs `--confirm`; the log says who, which job and whether it worked                                   | `readJobs` and `runJobOnce` of P04                                                                                                                           |
| search settings                                 | `search settings`: puts settings and synonyms in place at Algolia again, without touching a dish                                                                                                                                                                       | P15, `putSearchSettings`, which shares `putSettings` with `upsertIndex`                                                                                      |
| ranking                                         | `search ranking`: counts, and sends what changed to the lists                                                                                                                                                                                                          | P15, `count-sales-rank`                                                                                                                                      |
| rebuild and sync                                | `search rebuild`, `search sync [--dish]`                                                                                                                                                                                                                               | P15, `refresh-search`                                                                                                                                        |
| availability                                    | `availability list [<words>]`, `off` and `on`, each with `<words>` or `--id`                                                                                                                                                                                           | P10, `set-availability`                                                                                                                                      |
| caches                                          | `refresh`                                                                                                                                                                                                                                                              | `refresh-site`                                                                                                                                               |
| Telegram commands and webhook                   | `telegram status`, `telegram commands`, `telegram connect`                                                                                                                                                                                                             | P17, `telegram-setup`                                                                                                                                        |
| content upgrade                                 | `content:upgrade`, `content:upgrade test`, from the image of Medusa                                                                                                                                                                                                    | Payload's migrations and their status                                                                                                                        |
| coupons                                         | `coupons list`, `coupons make --code --kind --amount [--minimum] [--limit] [--until]`                                                                                                                                                                                  | P21, `save-coupon`                                                                                                                                           |
| customer lookup                                 | `customers <words>`, `customers --id`                                                                                                                                                                                                                                  | P21, `findPeople`, `readPerson`                                                                                                                              |
| deposits                                        | `deposits [--category]`                                                                                                                                                                                                                                                | P19, `readDeposits`                                                                                                                                          |
| both reports                                    | `report morning`, `report evening`                                                                                                                                                                                                                                     | P19, jobs `morning-report` and `evening-report`                                                                                                              |
| forms                                           | `requests recent [--days]`, `requests show --id`                                                                                                                                                                                                                       | P22, `readRequests`                                                                                                                                          |
| Google menu                                     | `google-menu`                                                                                                                                                                                                                                                          | P27, `sync-google-menu`                                                                                                                                      |
| points correction                               | `points correct --customer --points --reason [--reference]`                                                                                                                                                                                                            | P21, `correct-points`                                                                                                                                        |
| expiry and figures                              | `points expire`, `points figures [--days]`                                                                                                                                                                                                                             | P21, `expire-points`; P19, `readPointsFigures`                                                                                                               |
| all mails as a test                             | `mails list`, `mails send --to [--only] [--order]`, `mails sms --to [--only]`: one SMS, owner only, `mails export`                                                                                                                                                     | `cli/commands/mails/`. A mail only to an address of a staff member                                                                                           |
| newsletter signups and template                 | `newsletter signups [--id] [--retry]`, `newsletter template`, `newsletter template-export`                                                                                                                                                                             | P22, `send-signup`, `prepare-template`                                                                                                                       |
| stock of choices                                | `choices stock [--order]`                                                                                                                                                                                                                                              | P10, `check-choice-stock`                                                                                                                                    |
| orders                                          | `orders today [--state]`, `orders open`                                                                                                                                                                                                                                | P16, `readBoard`                                                                                                                                             |
| photos                                          | `content:photos count`, `content:photos make [seconds=]`, from the image of Medusa                                                                                                                                                                                     | Counts photos without a file or alternative text, and asks the site for each size once, so the first visitor does not wait. May be stopped and started again |
| closing and moving pickup                       | `pickup close --day [--reason]`, `pickup reopen --day`, `pickup move --order --to "morgen 17:30" [--full]`. A day may be typed as in Telegram                                                                                                                          | `change-pickup-day`, `move-order`                                                                                                                            |
| preorders                                       | `preorders`                                                                                                                                                                                                                                                            | P19, `readPreorders`                                                                                                                                         |
| print                                           | `print status [--order]`, `print again --order`                                                                                                                                                                                                                        | P18, `readPrinting`, `print-receipt`                                                                                                                         |
| reminders                                       | `reminders customers [--order]`, `reminders staff`. With a number also before the last 4 hours and once more, as today, but never for an order that is not open, was placed less than 6 hours before, or for who refused                                               | P20, `send-reminders`; P17, job `order-alerts`                                                                                                               |
| review requests                                 | `reviews request [--order]`                                                                                                                                                                                                                                            | P20, `send-review-requests`                                                                                                                                  |
| screens as text                                 | `screen <command> [words]`                                                                                                                                                                                                                                             | Any of P17's 33 screens, written as text                                                                                                                     |
| after a restore                                 | `after-restore --restored <moment>`: asks no `--person`, because it also runs when nobody can sign in                                                                                                                                                                  | P29, `after-restore`                                                                                                                                         |
| Commands that send can also run without sending | `--dry-run`, for every command that sends or changes                                                                                                                                                                                                                   | The type of `change` in `cli/work.ts` asks for a `preview`                                                                                                   |

Not taken over: copying old form entries (P30 moves them once) and the queue for smaller photos (`next/image` makes them). Running the daily jobs is P04's own script.
