# Tasks: Joining, Test Round and Switch

**Plan**: [plan.md](plan.md) | **Parts and waits**: [roadmap.md](roadmap.md) | **Checks**: [quickstart.md](quickstart.md) | **Evening**: [switch-plan.md](switch-plan.md)

Only the lead's own work. The parts have their own `tasks.md`; the data move is P30, which the lead does too. Nothing here is optional, and nothing runs a test, lint, format, type check or build before "The one test round" (C6). Steps on the server, with DNS, with real data, real money or real customers wait for the owner's word (C27).

## Before the go

- [x] **L050** Dropped by the owner's word (C38): answering every line of every checklist by a second person
  - Waits for: Nothing
  - Result: 26 December 2026. What the documents answer is ticked with its place. The few lines that they did not answer became one line in the task they belong to
- [x] **L054** Dropped by the owner's word (C38): checking the repairs with new reviewers
  - Waits for: Nothing
  - Result: 26 December 2026. What is found while building is fixed there
- [ ] **L005** Ask the owner everything in one go
  - Does: The two lists of [plan.md](plan.md#what-only-the-owner-can-give), word for word. **At the go**, in writing: the three cases in which an amount is not the same as today (a package that is sometimes 1 cent cheaper, the other division of the VAT in rare orders such as 84 and 85, and the rare orders in which the amount to pay differs); the lines with "Your choice" in differences.md; one yes for the list of young or little used packages; Uptime Kuma on Node.js. **Later**, each with its date: the bookkeeper's three answers, the VAT number, Google connected once more, and the word for the server, DNS, live data, deploys and the date
  - Waits for: Nothing
  - Done when: Every point of the first list has an answer, and every point of the second an answer or a date. Until the bookkeeper answers, today's rules count
  - Result so far: 26 December 2026, the first list is answered with yes (C39). The second list is still open

## Before the building

- [ ] **L001** Make the branch and the rules for the agents
  - Does: Branch `nextjs-shop` from `release`, with these documents, and from it `nextjs-shop-build`, where every part is merged as soon as it is read. Branches of agents are called `nextjs-shop-<part>` and start from `nextjs-shop-build`. The hook that blocks checks counts for all of them, because it knows every name that starts with `nextjs-shop`. Every agent gets the owner's hard rules, owner-constraints.md, its own folder and the contracts
  - Waits for: L005, the owner's go
  - Done when: A push to one of these branches starts no deploy, and the hook refuses a test on it
- [x] **L002** Read the 22 redirects of today
  - Does: One read-only look at the live shop. The list goes to P25-T018, without anything private in it
  - Waits for: Nothing
  - Done when: All 22 are in the list with old and new address
  - Result: Read on 26 December 2026. All 22 are public addresses; they stand in the plan of P25
- [x] **L003** Get the list of known addresses from Search Console
  - Does: Export of addresses, without keys and without figures, for P25-T018
  - Waits for: L001
  - Done when: Every address that Google knows is in the list once
- [x] **L004** Read the fields filled in inside Google for WooCommerce, and which mails are on
  - Does: One read-only look at the live shop: fields per dish and local stock that was sent by hand. The result goes to P27-T008 and to P30-T006. In the same look: which mails are on today, also the ones of WordPress and plugins
  - Waits for: Nothing
  - Done when: Each field has a place in the new shop, or a written reason why nothing uses it. New lines are in inventory.md and coverage.md
  - Result: Read on 26 December 2026. No dish has a field filled in by hand and there are no mapping rules, so nothing is lost. The mails stand in inventory.md, "Live values"
- [ ] **L006** Prepare the accounts for testing
  - Does: Mollie in test mode, an own account at Algolia, because its dictionary of words counts for a whole account, a test chat in Telegram, a test sender at Lettermint, a test place at Sentry. Keys stand outside the repository
  - Waits for: L005
  - Done when: Nothing of the live shop is used by a test

## While the parts are built

These tasks come back at every merge.

- [ ] **L007** Read and merge every branch
  - Does: Into `nextjs-shop-build`, in the order of roadmap.md, "Merging first" and "Exact waits". A wait is met when the task is merged there. Per merge: the files are the ones of its tasks, its lines are built, no shared file was changed, the contracts are followed, C1 to C40 hold, and nothing private is in it
  - Waits for: L001
  - Done when: Every part is merged and read by someone who did not write it
- [ ] **L008** Own every `package.json` and `bun.lock`
  - Does: Exact versions from research.md, section 5, and nothing else. TypeScript 7.1.2, recharts 3.11.3 for site and dashboard, the list from P05-T004, `@axe-core/playwright` for P05-T032, `happy-dom` and `@testing-library/react` for P01-T017, `altcha` and `altcha-lib` for P22, `redis` for P03, `simple-icons` for P05, `react-instantsearch` 7.57.0 for P15, `svgo`, `sharp`, `feed` and `json-2-csv` for P06, P10 and P25. Not any more: `bcryptjs` (P14 uses `Bun.password.verify`) and `@googleapis/businessprofileperformance` (P27 calls that address through `google-auth-library`). The scripts that P18, P28 and P20 ask for
  - Waits for: P01-T001, P01-T003
  - Done when: No package is installed that research.md does not name
- [ ] **L009** Own `medusa-config.ts`
  - Does: The lines asked by P03 (session, second step), with `cookieOptions: { secure: true, sameSite: "lax", path: "/" }`, because Medusa leaves out `Secure` outside production and a browser then refuses the `__Host-` cookie; P04 (notifications, events and workflows on Redis), with `jobOptions` on the event bus: `attempts: 5` and `backoff: { type: "exponential", delay: 5000 }`, because the bus tries once by itself; P26 (analytics), P15 (Search Module with both providers and Dutch, name in front per environment) and P02 (list of modules, payment and tax providers). No File Module and no provider for files: Medusa's own exports are closed
  - Waits for: P01-T005, P02-T011
  - Done when: Each line has the part that asked for it in the pull request, and the program starts
- [ ] **L010** Own `proxy.ts` and `next.config.ts`
  - Does: In `proxy.ts`: first the headers `x-site-key` and `x-visitor-ip` are removed from every request that comes in; then they are set again on **every** rewrite to Medusa, the visitor's address from the server in front, so every caller of a machine address is counted by itself. `/api/media` stands outside the `matcher`, because Next.js cuts a body off after 10 MB where a proxy runs, without an error. Further `answerFor` of P25, the addresses of Mollie, Telegram, Brevo, Lettermint and the printer, `/print/` stylesheets, `/api/mail-events`, `/api/afmelden`, `/?s=` to `/zoeken/`, `/?mino_nieuwsbrief=`, `/?mino_auth=`, `/?mino_email_link=` and `/?mino_email_undo=` to `/account/link/open`, old stop links as `GET` and `POST`, and `Referrer-Policy` for private addresses. In `next.config.ts`: `deploymentId` with the commit of the image, the photo settings of P06, and the list maker of P06 before every start and image
  - Waits for: P01-T006, P25-T003
  - Done when: Every row of machine-addresses.md has its line, no machine address is redirected, every rewrite carries both headers, and a header with these names from outside never reaches Medusa
- [ ] **L011** Own the layouts after P05 and P13
  - Does: One line per place in `slots.tsx`, which through `PageBase` of P05 counts for the site **and** the checkout: `EarlyScript` of P26 in the place `early`, so Tag Manager starts on both with every choice refused, search (P15), cart number and messages (P12), account (P14), newsletter (P22), menu sections (P24), order window (P11), cookies (P26), and the providers around all pages (P11, P12), with `readOrderingForVisitor` of P13 given to `VisitorProvider` as `readOrdering`
  - Waits for: P05-T029, P05-T035
  - Done when: Every place is filled, and the checkout has the same early script, cookies, messages and cart as the other pages
- [ ] **L012** Change contracts when a part finds a gap
  - Does: The document first, then the announcement, then every user of it in the same merge
  - Waits for: L001
  - Done when: No part works from an old text
- [ ] **L013** Take over emergency changes of the current shop
  - Does: With the list that P30-T003 keeps until the evening. Each line the same day (C16)
  - Waits for: L001
  - Done when: Every line of that list is in the new shop. The last look is step 1 of the evening
- [ ] **L014** Show finished pages to the owner
  - Does: With the lists of P23-T037 and P24-T026: phone and computer, next to today's page. Each remark goes to its part
  - Waits for: P23-T037, P24-T026
  - Done when: Every page type and design has "goed" (SC-007)

- [ ] **L051** Take the build branch over into `nextjs-shop`
  - Does: `nextjs-shop-build` holds everything that was read. `nextjs-shop` gets it for the first time after the last reading of the money part (P02-T062), and from then on after every merge. A finding of that reading is first changed in every user of it. No task waits for this step while the parts are built
  - Waits for: P02-T062
  - Done when: Both branches are the same after the last merge

## Joining, after the last part is merged

- [x] **L015** Make Payload's migrations once
  - Does: One set, for all fields together. Medusa's migrations of all modules are put in order next to it, and `shop-base.ts` runs after them
  - Waits for: L007, L051, P06-T017, P02-T012
  - Done when: Both databases can be made from empty, and starting twice changes nothing
- [ ] **L016** Start the whole shop once and walk through it
  - Does: `bun run local`, every page and every screen of staff opened. Looking only, no test (C6)
  - Waits for: L015, L009, L010, L011, L008
  - Done when: Every address of the contracts answers, and every screen shows real parts instead of empty places
- [x] **L017** Lay the code next to coverage.md
  - Does: Every line with the file that does it. Split over the agents, nobody checks an own part
  - Waits for: L007, L051
  - Done when: No line is open. An open line is built first, whatever the date (C1)
- [ ] **L018** Independent review of all parts together
  - Does: New agents, with owner-constraints.md and without the lead's opinion: C1 to C40, money-rules.md against the code, contradictions between parts, own code where something ready exists
  - Waits for: L017, L016
  - Done when: No finding is open
- [ ] **L019** Take out what nobody uses
  - Does: shadcn parts, texts and files that no screen uses, found by reading; Knip checks it again in the round
  - Waits for: L018
  - Done when: Every line of the project is final. From here only faults are changed
- [ ] **L020** Check legal texts and differences
  - Does: The privacy page, which is the list of services, against what the code really calls, the periods, "je" everywhere, and differences.md against what was built. The owner reads both
  - Waits for: L018, P29-T021, P26-T004
  - Done when: The owner approved both

## The one test round

Starts on the owner's word, after every line is written, refactored and merged (C6). It runs on the owner's PC and Mac, never on the server (C50), and builds its own images (C51). The lead starts it with `bun run final-round`, which does L022 to L029 in the right order, keeps the result per part and goes on after a fault. The number in brackets is the row in [quickstart.md](quickstart.md#the-final-round).

- [ ] **L021** Open the round
  - Does: Fills `shop/infra/final-round/lines.md` with the lines from all reports. Prepares both computers as in the [README](../../shop/README.md#checks-and-the-final-round), chooses them with `FINAL_ROUND_MACHINES`, and stops every other program. Makes the file `.claude/final-round`, which opens the hook and the command. Removes `.claude/building`, which must never reach `release`: it would block the checks of the current shop too
  - Waits for: L019, L020, L006, L014
  - Done when: `bun infra/final-round/ready.ts` has nothing to say, and the checks may run only on this branch
- [ ] **L025** Types, then lint, format, Stylelint, Knip (4)
  - Does: The types alone first, because their faults explain others
  - Waits for: L021
  - Done when: No finding
- [ ] **L026** Unit tests, and later the tests of modules and workflows (5)
  - Does: The unit tests in four pieces. The tests against a started Medusa in six pieces, each with its own empty database and one shop at a time, after L022
  - Waits for: L025
  - Done when: All green
- [ ] **L022** Build the images (1)
  - Does: On each computer that takes part, from the Dockerfiles that Dokploy uses, by a builder with a limit of memory. A commit is built once per computer
  - Waits for: L026, its unit tests
  - Done when: The four programs start from them and are healthy
- [ ] **L023** Money checks 1 to 8 (2)
  - Does: With the pretend Mollie, and at Mollie itself in test mode, each with its own database
  - Waits for: L022
  - Done when: All as in technical-direction.md
- [ ] **L024** The example carts (3)
  - Does: All 112, on the Mac, next to the current shop
  - Waits for: L022
  - Done when: Equal to the cent, except the differences the owner approved in writing (carts 84 and 85)
- [ ] **L027** Browser tests with the check for WCAG (6, 9)
  - Does: Chromium and WebKit, phone and computer, each with a shop of its own; the 14 flows; keyboard and screen reader. When Playwright's WebKit does not start on Bun, the lead walks through the same 14 flows by hand in Safari, on an iPhone and on a Mac, and writes the result per flow in the report
  - Waits for: L022
  - Done when: All green and no finding, in both kinds of browser
- [ ] **L028** Old addresses, structured data, closed addresses, print connector (10, 11, 12, 14)
  - Does: In the shops of L027
  - Waits for: L022
  - Done when: As in quickstart.md
- [ ] **L029** Load, speed and Dokploy (7, 8, 13, 15)
  - Does: SC-004, SC-005 and then 50 people at once, with nothing else on that computer, on the PC when it takes part; a day under load on the PC. By a person, on the owner's word and with no test program on the server: a bad version, a restore, the first release with the change from `test` to `live`, with invented data and the keys of the test accounts; the worker that stops first; the restart button; a photo of 19 MB; the closed paths of the staff address. Then the lines of `lines.md`, each ticked with `--done`
  - Waits for: L023, L024, L026, L027, L028
  - Done when: As in quickstart.md, with the final memory limits written down
- [ ] **L030** Fix every finding, also the smallest
  - Does: By the agent of that part, who gets the log and starts nothing. After each set the lead runs only what failed: `bun run final-round --failed`
  - Waits for: L023, L024, L025, L026, L027, L028, L029
  - Done when: Nothing is red
- [ ] **L031** The whole round once more
  - Does: From the beginning, with new images of the last commit
  - Waits for: L030
  - Done when: Fully green in one go. The commit is written down, and Dokploy builds that commit
- [ ] **L032** Looked at by people
  - Does: Every mail on a real phone, light and dark; a day of test orders by staff (SC-009); signing in once with a real Google account; Tag Manager in preview; Safari on a real iPhone and Mac; a real receipt from the shop's printer
  - Waits for: L031
  - Done when: Each is approved by the one named in quickstart.md

## Rehearsals

The work is in P30; these tasks are what the lead decides and joins around it. Everything on the owner's word.

- [ ] **L033** Early run of the move on real data
  - Does: P30-T026. It does not wait for the final round
  - Waits for: P30-T020, P30-T021, P30-T022, L005
  - Done when: The comparison is green and every decision about an old record is written down
- [ ] **L034** First full rehearsal
  - Does: P30-T027, with the three ways back. The keys, the VAT number and the connection with Google are filled in before it
  - Waits for: L031, L033, P30-T025, L005
  - Done when: Both runs are equal and green
- [ ] **L035** Second full rehearsal, with a new copy
  - Does: P30-T028, from the final text of the evening. Its result stays on as the prepared shop
  - Waits for: L034
  - Done when: Green without a change. With a change another rehearsal follows
- [ ] **L036** Everything ready for the date
  - Does: P30-T029, T030 and T031: certificates, mail, the inventory line by line, staff. The tax report next to three past quarters (SC-012). Dokploy's notifications are on. The owner gives the date
  - Waits for: L035, L032, P29-T026
  - Done when: No line of coverage.md is open (FR-087, SC-014)

## The evening of the switch

[switch-plan.md](switch-plan.md) holds the 24 steps with their times; P30-T032 does them. Two people read along.

- [ ] **L037** Close the old shop (steps 1 to 6)
  - Does: The last look at the list of emergency changes; the old deploy loses its start by a push. After 21:00 and after the evening report: ordering closes, jobs through WP-CLI stop, Mollie gets 503, every unpaid order is asked at Mollie
  - Waits for: L036
  - Done when: No visit, job or message changes a row in the old shop
- [ ] **L038** Last copy, move and comparison (steps 7 to 11)
  - Does: The copy, empty databases in the mode `test`, what was prepared taken over, the move and the comparison
  - Waits for: L037
  - Done when: Everything is equal to the cent. If not, the old shop opens again
- [ ] **L052** From `test` to `live`, and the first release (steps 12 to 15)
  - Does: `SHOP_MODE=live` on every program; the first release of P29-T016, which looks at the new server's own address; cache and search list made again; robots file, Mollie's live key, one mail to the owner, signing in with the prepared account. Then the last moment to go back without loss
  - Waits for: L038
  - Done when: Every program answers with the same commit and with `live`, ordering is still off, and the owner said "go on"
- [ ] **L039** Point the addresses to the new shop (steps 16 to 19)
  - Does: The owner decides. The address records change, Telegram is connected, the old plugin's connection with Merchant Center is ended. Menu, cart, checkout, account, printer, dashboard and Telegram are looked at from outside, and all open payments of both shops are compared with Mollie
  - Waits for: L052
  - Done when: Everything that ordering needs is good, and no payment is without its order
- [ ] **L053** The owner's order through the checkout (step 20)
  - Does: One real order with the link that opens ordering only for the owner (P28-T043), paid with iDEAL and refunded at once, while every visitor still reads that ordering is off
  - Waits for: L039
  - Done when: The order was on the board, in Telegram and on paper, the confirmation arrived, and Mollie accepted the refund. That the money is back on the account is seen in L041
- [ ] **L040** Open ordering before 12:00 (steps 21 to 24)
  - Does: Missed jobs run in the order of switch-plan.md, then ordering opens, planned at 09:45 and at 11:15 at the latest. After the first real order the branch is merged into `release`, and Dokploy builds from `release`, with "Auto Deploy" on
  - Waits for: L053
  - Done when: The first real order reached staff in the dashboard, in Telegram and on paper

## The week after

- [ ] **L041** Watch every day for 7 days
  - Does: Payments, also the money of the owner's test order that came back, messages that fail, unknown addresses, jobs, copies, memory, errors, Search Console. A fault is fixed the same day through a release with its own copy first
  - Waits for: L040
  - Done when: Seven days without an open fault
- [ ] **L042** Keep the way back ready
  - Does: P30-T033: every day run on a copy
  - Waits for: L040
  - Done when: Seven green days, or the owner went back
- [ ] **L043** Make the kept copy
  - Does: P30-T034. Before the old hosting ends
  - Waits for: L040
  - Done when: The owner opened it and found an old order
- [ ] **L044** Look at SC-011
  - Does: Share of visitors who order, in Google Analytics, over four weeks after the switch against four weeks before
  - Waits for: L040
  - Done when: At most 10% lower. If it is more, the cause is found and fixed

## Removing the old shop

After day 8 and on the owner's word. The git history stays (C32).

- [ ] **L045** Check the start command of the print connector
  - Does: P30-T031 changed it before the switch, from the old folder to `shop/packages/connector`. Look on each computer in the shop that nothing starts from the old folder any more
  - Waits for: L042
  - Done when: A receipt is printed after a restart of each computer
- [ ] **L046** Take out the bridge to the old shop
  - Does: The prepared databases; writing the cookie `mino_consent` and its line in the cookie list; the scripts of P30 (P30-T035); the links to the old shop at Telegram, Brevo and Google
  - Waits for: L041, L042, L043
  - Done when: Nothing in the new shop knows a way back any more. Old links in mails and old numbers keep working
- [ ] **L047** Take the old shop's code out of the repository
  - Does: One pull request: `src/`, `views/`, `assets/`, `deployment/`, `tests/e2e`, and the theme's files in the root. The old deploy file is already gone (P30-T035). Before that a search that nothing under `shop/` or in a start command uses them
  - Waits for: L045, L046, P30-T035
  - Done when: The new shop builds and releases from what is left, and nothing under `shop/` changed, so Dokploy starts no release
- [ ] **L048** Write the rules for what is left
  - Does: Root `CLAUDE.md` and `README.md` without WordPress; the rules of `shop/` count for the whole repository
  - Waits for: L047
  - Done when: No rule names a file that is gone
- [ ] **L049** Close the old hosting
  - Does: The owner decides about the Hostinger plan (C24). The mailbox and its records stay. Before that the owner's second domain, whose redirect runs on the old hosting today, points to the new server, with its own certificate
  - Waits for: L043, L047
  - Done when: Mail to the shop still arrives, the second domain still opens the shop, and no address points to the old server

## Order

| When | Tasks |
| --- | --- |
| Before the go | L005, at the go. L002 and L004 are done; L050 and L054 are dropped |
| At once after the go | L001, then L003 and L006 side by side |
| At every merge | L007 to L014; L051 after P02-T062 |
| After the last merge | L015 and L017, then L016, L018, then L019 and L020 |
| The round | L021, L025, the unit tests of L026, L022, then L023, L024, L026, L027 and L028, then L029, L030, L031, L032 |
| As soon as the tables are fixed | L033 |
| After the round | L034, L035, L036 |
| The evening | L037, L038, L052, L039, L053, L040, one after the other |
| Week after | L041, L042, L043; L044 after four weeks |
| After day 8 | L045 and L046, then L047, L048, L049 |
