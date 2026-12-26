# Tasks: Joining, Test Round and Switch

**Plan**: [plan.md](plan.md) | **Parts and waits**: [roadmap.md](roadmap.md) | **Checks**: [quickstart.md](quickstart.md) | **Evening**: [switch-plan.md](switch-plan.md)

Only the lead's own work. The parts have their own `tasks.md`; the data move is P30, which the lead does too. Nothing here is optional, and nothing runs a test, lint, format, type check or build before "The one test round" (C6). Steps on the server, with DNS, with real data, real money or real customers wait for the owner's word (C27).

## Before the building

- [ ] **L001** Make the branch and the rules for the agents
  - Does: Branch `nextjs-shop` from `release`, with these documents. Branches of agents are called `nextjs-shop-<part>`. The hook that blocks checks counts for all of them. Every agent gets the owner's hard rules, owner-constraints.md, its own folder and the contracts
  - Waits for: The owner's go
  - Done when: A push to the branch starts no deploy, and the hook refuses a test on it
- [ ] **L002** Read the 22 redirects of today
  - Does: One read-only look at the live shop. The list goes to P25-T018, without anything private in it
  - Waits for: L001
  - Done when: All 22 are in the list with old and new address
- [ ] **L003** Get the list of known addresses from Search Console
  - Does: Export of addresses, without keys and without figures, for P25-T018
  - Waits for: L001
  - Done when: Every address that Google knows is in the list once
- [ ] **L004** Read the fields filled in inside Google for WooCommerce
  - Does: One read-only look at the live shop: fields per dish and local stock that was sent by hand. The result goes to P27-T008 and to P30-T006
  - Waits for: L001
  - Done when: Each field has a place in the new shop, or a written reason why nothing uses it. New lines are in inventory.md and coverage.md
- [ ] **L005** Ask the owner for the five things of plan.md
  - Does: The bookkeeper's three answers, the VAT number, the keys of Bird and Postcode.eu, the word for the steps on the server, and Google connected once more. Asked once, together, with the moment each is needed
  - Waits for: L001
  - Done when: Each has an answer or a date. Until the bookkeeper answers, today's rules count
- [ ] **L006** Prepare the accounts for testing
  - Does: Mollie in test mode, an own list at Algolia with another name, a test chat in Telegram, a test sender at Lettermint, a test place at Sentry. Keys stand outside the repository
  - Waits for: L005
  - Done when: Nothing of the live shop is used by a test

## While the parts are built

These tasks come back at every merge.

- [ ] **L007** Read and merge every branch
  - Does: In the order of roadmap.md, "Merging first" and "Exact waits". Per merge: the files are the ones of its tasks, its lines are built, no shared file was changed, the contracts are followed, C1 to C37 hold, and nothing private is in it
  - Waits for: L001
  - Done when: Every part is merged and read by someone who did not write it
- [ ] **L008** Own every `package.json` and `bun.lock`
  - Does: Exact versions from research.md, section 5, and nothing else. TypeScript 6.0.3, recharts 3.11.3 for site and dashboard, the list from P05-T004, `@axe-core/playwright` for P05-T032, `jsdom` and `@testing-library/react` for P01-T017, `altcha` and `altcha-lib` for P22, `redis` for P03, `svgo`, `sharp`, `feed` and `json-2-csv` for P06, P10 and P25. The scripts that P18, P28 and P20 ask for
  - Waits for: P01-T001, P01-T003
  - Done when: No package is installed that research.md does not name
- [ ] **L009** Own `medusa-config.ts`
  - Does: The lines asked by P03 (session, second step), P04 (notifications, events and workflows on Redis), P26 (analytics), P15 (Search Module with both providers and Dutch, name in front per environment) and P02 (list of modules, payment and tax providers)
  - Waits for: P01-T005, P02-T011
  - Done when: Each line has the part that asked for it in the pull request, and the program starts
- [ ] **L010** Own `proxy.ts` and `next.config.ts`
  - Does: In `proxy.ts`: `answerFor` of P25, the addresses of Mollie, Telegram, Brevo, Lettermint and the printer, `/print/` stylesheets, `/api/mail-events`, `/api/afmelden`, `/?s=` to `/zoeken/`, `/?mino_nieuwsbrief=`, `/?mino_auth=`, `/?mino_email_link=` and `/?mino_email_undo=` to `/account/link/open`, old stop links as `GET` and `POST`, and `Referrer-Policy` for private addresses. In `next.config.ts`: the photo settings of P06, and the list maker of P06 before every start and image
  - Waits for: P01-T006, P25-T003
  - Done when: Every row of machine-addresses.md has its line, and no machine address is redirected
- [ ] **L011** Own the layout after P05
  - Does: `EarlyScript` as first script, and one line per place in `slots.tsx`: search (P15), cart number and messages (P12), account (P14), newsletter (P22), menu sections (P24), order window (P11), cookies (P26), and the providers around all pages (P11, P12)
  - Waits for: P05-T029
  - Done when: Every place is filled
- [ ] **L012** Change contracts when a part finds a gap
  - Does: The document first, then the announcement, then every user of it in the same merge
  - Waits for: L001
  - Done when: No part works from an old text
- [ ] **L013** Take over emergency changes of the current shop
  - Does: With the list of P30-T003
  - Waits for: P30-T003
  - Done when: Every line of that list is in the new shop
- [ ] **L014** Show finished pages to the owner
  - Does: With the lists of P23-T037 and P24-T026: phone and computer, next to today's page. Each remark goes to its part
  - Waits for: P23-T037, P24-T026
  - Done when: Every page type and design has "goed" (SC-007)

## Joining, after the last part is merged

- [ ] **L015** Make Payload's migrations once
  - Does: One set, for all fields together. Medusa's migrations of all modules are put in order next to it, and `shop-base.ts` runs after them
  - Waits for: L007, P06-T017, P02-T012
  - Done when: Both databases can be made from empty, and starting twice changes nothing
- [ ] **L016** Start the whole shop once and walk through it
  - Does: `bun run local`, every page and every screen of staff opened. Looking only, no test (C6)
  - Waits for: L015, L009, L010, L011, L008
  - Done when: Every address of the contracts answers, and every screen shows real parts instead of empty places
- [ ] **L017** Lay the code next to coverage.md
  - Does: Every line with the file that does it. Split over the agents, nobody checks an own part
  - Waits for: L007
  - Done when: No line is open. An open line is built first, whatever the date (C1)
- [ ] **L018** Independent review of all parts together
  - Does: New agents, with owner-constraints.md and without the lead's opinion: C1 to C37, money-rules.md against the code, contradictions between parts, own code where something ready exists
  - Waits for: L017, L016
  - Done when: No finding is open
- [ ] **L019** Take out what nobody uses
  - Does: shadcn parts, texts and files that no screen uses, found by reading; Knip checks it again in the round
  - Waits for: L018
  - Done when: Every line of the project is final. From here only faults are changed
- [ ] **L020** Check legal texts and differences
  - Does: The list of services against what the code really calls, the periods, "je" everywhere, and differences.md against what was built. The owner reads both
  - Waits for: L018, P29-T021, P26-T004
  - Done when: The owner approved both

## The one test round

Starts on the owner's word, after every line is written, refactored and merged (C6). At most 20 agents side by side, as in [quickstart.md](quickstart.md). `bun run final-round` keeps the result per part. The number in brackets is the row in quickstart.md.

- [ ] **L021** Open the round
  - Does: Makes the file `.claude/final-round`, which opens the hook and the command
  - Waits for: L019, L020, L006, L014
  - Done when: The checks may run, and only on this branch
- [ ] **L022** Build the release image once (1)
  - Does: Through P01-T023. This image goes live. The image is made again only when a fault is fixed
  - Waits for: L021
  - Done when: It starts and is healthy
- [ ] **L023** Money checks 1 to 8 (2)
  - Does: Four agents, two checks each, in Mollie's test mode. First of all, because a fault here takes longest
  - Waits for: L022
  - Done when: All as in technical-direction.md
- [ ] **L024** The example carts (3)
  - Does: All 112, next to the current shop
  - Waits for: L022
  - Done when: Equal to the cent, except the differences the owner approved in writing (carts 84 and 85)
- [ ] **L025** Types, ESLint, Stylelint, Prettier, Knip (4)
  - Does: Three agents
  - Waits for: L021
  - Done when: No finding
- [ ] **L026** Unit, module and workflow tests (5)
  - Does: Four agents, each with an own empty database
  - Waits for: L021
  - Done when: All green
- [ ] **L027** Browser tests with the check for WCAG (6, 9)
  - Does: Six agents, by part; Chromium and WebKit, phone and computer; the 14 flows; keyboard and screen reader
  - Waits for: L022
  - Done when: All green and no finding
- [ ] **L028** Old addresses, structured data, closed addresses, print connector (10, 11, 12, 14)
  - Does: Two agents
  - Waits for: L022
  - Done when: As in quickstart.md
- [ ] **L029** Load, speed and the server (7, 8, 13)
  - Does: One after the other, with nothing else running: 50 people at once, SC-004 and SC-005, a bad version, a restore, a day under load. The steps on the server on the owner's word
  - Waits for: L023, L024, L025, L026, L027, L028
  - Done when: As in quickstart.md, with the final memory limits written down
- [ ] **L030** Fix every finding, also the smallest
  - Does: By the agent of that part. After each set the failed parts run again
  - Waits for: L023, L024, L025, L026, L027, L028, L029
  - Done when: Nothing is red
- [ ] **L031** The whole round once more
  - Does: On the new image, from the beginning
  - Waits for: L030
  - Done when: Fully green in one go. The number of the image is written down
- [ ] **L032** Looked at by people
  - Does: Every mail and SMS on a real phone, light and dark; a day of test orders by staff (SC-009); signing in once with a real Google account; Tag Manager in preview; a real receipt from the shop's printer
  - Waits for: L031
  - Done when: Each is approved by the one named in quickstart.md

## Rehearsals

The work is in P30; these tasks are what the lead decides and joins around it. Everything on the owner's word.

- [ ] **L033** Early run of the move on real data
  - Does: P30-T026. It does not wait for the final round
  - Waits for: P30-T020, P30-T021, P30-T022, L005
  - Done when: The comparison is green and every decision about an old record is written down
- [ ] **L034** First full rehearsal
  - Does: P30-T027, with the way back
  - Waits for: L031, L033, P30-T025, L005
  - Done when: Both runs are equal and green
- [ ] **L035** Second full rehearsal, with a new copy
  - Does: P30-T028, from the final text of the evening
  - Waits for: L034
  - Done when: Green without a change. With a change another rehearsal follows
- [ ] **L036** Everything ready for the date
  - Does: P30-T029, T030 and T031: certificates, mail, the inventory line by line, staff. The tax report next to three past quarters (SC-012). Uptime Kuma watches the new shop. The owner gives the date
  - Waits for: L035, L032, P29-T026
  - Done when: No line of coverage.md is open (FR-087, SC-014)

## The evening of the switch

[switch-plan.md](switch-plan.md) and P30-T032 hold the exact steps. Two people read along.

- [ ] **L037** Close the old shop
  - Does: After 21:00 and after the evening report: the old deploy loses its start by a push, ordering closes, jobs through WP-CLI stop, Mollie gets 503
  - Waits for: L036
  - Done when: No visit, job or message changes a row in the old shop
- [ ] **L038** Last copy, move and comparison
  - Does: Every unpaid order is checked at Mollie first. Then the copy, the move and the comparison
  - Waits for: L037
  - Done when: Everything is equal to the cent. If not, the old shop opens again
- [ ] **L039** Point the addresses to the new shop
  - Does: The owner decides. The old plugin's connection with Merchant Center is ended. Menu, cart, checkout, printer and Telegram are looked at, and one real payment is made and refunded
  - Waits for: L038
  - Done when: The payment is back, and one receipt was printed
- [ ] **L040** Open ordering before 12:00
  - Does: Open payments of both shops are compared with Mollie, missed jobs run in the order of switch-plan.md, then ordering opens. The branch is merged into `release`, and `SHOP_LIVE` goes on
  - Waits for: L039
  - Done when: The first real order reached staff in the dashboard, in Telegram and on paper

## The week after

- [ ] **L041** Watch every day for 7 days
  - Does: Payments, messages that fail, unknown addresses, jobs, copies, memory, errors, Search Console. A fault is fixed the same day through a release with its own copy first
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
  - Does: Writing the cookie `mino_consent` and its line in the cookie list; the scripts of P30 (P30-T035); the links to the old shop at Telegram, Brevo and Google
  - Waits for: L041, L042, L043
  - Done when: Nothing in the new shop knows a way back any more. Old links in mails and old numbers keep working
- [ ] **L047** Take the old shop's code out of the repository
  - Does: One pull request: `src/`, `views/`, `assets/`, `deployment/`, `tests/e2e`, and the theme's files in the root. The old deploy file is already gone (P30-T035). Before that a search that nothing under `shop/` or in a start command uses them
  - Waits for: L045, L046, P30-T035
  - Done when: The new shop builds and releases from what is left, and the images under `shop/` are the same
- [ ] **L048** Write the rules for what is left
  - Does: Root `CLAUDE.md` and `README.md` without WordPress; the rules of `shop/` count for the whole repository
  - Waits for: L047
  - Done when: No rule names a file that is gone
- [ ] **L049** Close the old hosting
  - Does: The owner decides about the Hostinger plan (C24). The mailbox and its records stay
  - Waits for: L043, L047
  - Done when: Mail to the shop still arrives, and no address points to the old server

## Order

| When | Tasks |
| --- | --- |
| At once after the go | L001, then L002 to L006 side by side |
| At every merge | L007 to L014 |
| After the last merge | L015 and L017, then L016, L018, then L019 and L020 |
| The round | L021, L022, then L023 to L028 side by side, then L029, L030, L031, L032 |
| As soon as the tables are fixed | L033 |
| After the round | L034, L035, L036 |
| The evening | L037 to L040, one after the other |
| Week after | L041, L042, L043; L044 after four weeks |
| After day 8 | L045 and L046, then L047, L048, L049 |
