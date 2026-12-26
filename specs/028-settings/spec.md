# Part P28: Settings and Status

**Overall spec**: [spec.md](../001-nextjs-shop/spec.md) | **Roadmap**: [roadmap.md](../001-nextjs-shop/roadmap.md) | **Lines**: [coverage.md](../001-nextjs-shop/coverage.md), marked P28 | **Plan**: [plan.md](plan.md) | **Tasks**: [tasks.md](tasks.md)

## What this part does

- **The owner** changes every setting of the shop in the dashboard, stops and restarts ordering and the jobs, manages staff, reads the action log, and sees whether jobs, messages and connections work.
- **Staff** see which messages keep failing.
- **Customers** notice it when ordering is off, and when a new opening time or phone number is on the site within a minute.
- **The lead and the owner** have the same maintenance commands on the server as today, and can run each one first without sending or changing anything.

The store behind the settings, the check of a person and the log table are P03. The jobs and messages are P04. The workflows that stop and restart ordering are P02.

## Lines of this part

| Lines | Number | Where they stand |
| --- | --- | --- |
| FR-023, FR-039, FR-041, FR-042 | 4 | tasks.md |
| Live values: Staff; Newsletter, search, Google menu, error reports | 2 | plan.md, "Start values", and tasks.md |
| Staff actions: Empty the caches; Stop or restart online ordering; Add, change or remove staff | 3 | tasks.md |
| Settings the owner can change, also the seven under "Also in use, missing above" | 143 | plan.md, "Every setting", one table per group |
| Commands, also jobs, and "Commands that send can also run without sending" | 31 |
| Page to start, stop and remove measurements of slow pages | 1 | plan.md, "The commands" |

## Scenarios

### Story 1: Change a setting (P1)

1. **Given** the owner opens "Instellingen", **When** they pick a group, **Then** every setting of the inventory is there with a Dutch label, a short explanation and its present value.
2. **Given** a wrong value, such as a closing time before the opening time, **When** they save, **Then** the field says what is wrong, nothing is saved and nothing typed is lost.
3. **Given** new opening hours, **When** they are saved, **Then** visitors see them and the checkout offers the new times within one minute.
4. **Given** orders on times that no longer exist after the change, **When** the owner saves, **Then** they first see how many and which orders these are. The orders keep their time.
5. **Given** a saved key, **When** the page opens, **Then** the owner reads "ingesteld" and never the key. An empty field keeps it.
6. **Given** a mistake, **When** the owner opens the earlier versions, **Then** they see who changed what and when, and put one back.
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
6. **Given** a Telegram number that is already linked, **When** it is given to someone else, **Then** it is refused with the name of who has it.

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
6. **Given** a slow shop, **When** the owner starts "Snelheidsmeting" on the page "Status" for 15 minutes, **Then** it stops by itself, and the measurement stands in the list with its size, to download or remove.

### Story 6: Commands on the server (P3)

1. **Given** a command that sends or changes, **When** it is started with the word `test`, **Then** it shows exactly what it would do and does nothing.
2. **Given** the same command without `test` and without `confirm`, **When** it needs a confirmation, **Then** it shows the effect and stops.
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

## Success

It prepares parts 6 and 12 of the final round in [quickstart.md](../001-nextjs-shop/quickstart.md), flow 11 (the owner's ten everyday changes), and SC-009.
