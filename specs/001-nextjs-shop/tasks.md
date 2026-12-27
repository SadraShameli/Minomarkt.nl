# Open Tasks

Only what is still to do. What is done stands in the git history. Nothing here is optional (C1). Steps on the server, with DNS, with real data, real money or real customers wait for the owner's word (C27).

## From the owner

- [ ] The shop's VAT number. Every receipt shows it.
- [ ] The bookkeeper's three answers: which day counts for the VAT, the VAT on deposits, receipt or invoice. Until then today's rules count.
- [ ] Approve the privacy page, the cookie page, and the lines that came into [differences.md](differences.md) after 26 December 2026.
- [ ] Look at every page on a phone and a computer, next to today's page, after a rehearsal so both show the same dishes (SC-007): home, order page, category, diet, ingredient, allergen and tag, dish, packages, package, menu, shop, catering, about us, contact, articles, article, search, privacy, cookies, cookie notice, a plain page, a page behind a password, not found, a page with a fault, cart, checkout, order placed, pay again, account signed out and signed in, the pages behind a link in a mail, menu board, welcome page. Everything that differs and is not in [differences.md](differences.md) is a fault.
- [ ] Look at the six menu designs on paper: one print of each held in the hand and measured with a ruler, the tri-fold also folded; one TV file of Klassiek and of Crème on the TV in the shop (C43).
- [ ] The plan at Lettermint: a paid one, with a spend limit that fits [how many mails](../../docs/mail-records.md#how-many-mails).
- [ ] The date of the switch.

## Before the test round

- [ ] Per language one person who speaks it from home reads the main pages and one of each mail: [what is left of the languages](../031-languages/spec.md#what-is-left).
- [ ] Lay the privacy page next to what the code really calls: every service, period and country, "je" everywhere.

## The test round

On the owner's word, on the Windows VPS, never on the server (C50, C54). In turns: one run of all tests and one of all lint, then every fault is repaired at once, then the same run again (C53).

- [ ] Read all parts together once more, by people who did not write them: the owner's decisions, the money rules against the code, contradictions between parts.
- [ ] Prepare test accounts: Mollie in test mode, an own account at Algolia, a test chat in Telegram, a test sender at Lettermint, a test place at Sentry.
- [ ] Types, lint, format, unused code, unit tests.
- [ ] Modules and workflows against a started Medusa, and the money tests with the pretend Mollie and with Mollie's test mode.
- [ ] The 112 example carts, equal to the old shop to the cent, except the differences that the owner approved.
- [ ] Browser tests on phone and computer with the check for WCAG. When WebKit does not start on Bun, the main flows by hand in Safari on an iPhone and a Mac.
- [ ] Load: 50 people at once, and the times of SC-004 and SC-005.
- [ ] Everything green in one go, from the beginning. The commit is written down, and Dokploy builds that commit.

### Looked at by people

- [ ] Every mail on a real phone, light and dark; a day of test orders by staff (SC-009); one sign-in with a real Google account; Tag Manager in preview; a real receipt from the shop's printer.
- [ ] The lines marked "look" in [inventory-check.md](../030-data-move/inventory-check.md).
- [ ] The files of the menu designs, made by the render service from the menu of the shop itself. Every file opens under its own name on Windows, a Mac and an iPhone, and downloading everything on a phone does not close the page.
- [ ] The menu board `/menu-tv/`: swiping with a finger on an iPhone and an Android phone goes one screen at a time, and every text of all six designs can be read in dark.
- [ ] On the server, with invented data: a first release from `test` to `live`, a version that does not start, a restore, a photo of 19 MB, the closed paths of the staff address.
- [ ] With a screen reader:
    - Names, roles and states are read out in Dutch and in a sensible order.
    - A message is read out once when it comes, and does not take the focus.
    - An opened panel, menu or window says its name, and the reader does not leave it for the page behind.
    - A mistake in a form is read out together with its field.
    - Every state that has a colour also has a mark or a word: chosen, off, sold out, mistake.
    - Photos have a text that says what matters, and drawings are passed over.
    - On a phone with the keyboard open, a field with a mistake stands between header, order bar and keyboard.
    - Every row can be moved without dragging, also with the screen reader on.

## The data and the rehearsals

What must come out stands in [spec.md of P30](../030-data-move/spec.md).

- [ ] Every day until the evening: keep the prices of today, for the "was" prices of 30 days. Take over every merge into `release` in the new shop the same day (C16).
- [ ] The whole move once on the invented old shop: `final.sh` of the private folder.
- [ ] Early run on a copy of the live data, on the owner's word. Green, with a decision about each old record that asks for one. Its result is the first prepared shop.
- [ ] Fill in the keys, the VAT number and the connection with Google in the prepared shop.
- [ ] First rehearsal, on the owner's word: the whole evening in the mode `test`, twice from empty, with one fault put in on purpose, a second load and one repair of the program. Every step gets its measured time in [evening.md](../030-data-move/evening.md).
- [ ] Second rehearsal, with a new copy, with someone who reads along. Green without a change; with a change another one follows.
- [ ] Prove the certificate (the owner said yes to making it with lego) and the mail of the new sender, days before the evening.
- [ ] Practise `live` on the place `test` of the new server, from step 12 to 23 without the address records, with invented data and test accounts.
- [ ] Look that the old server has what closing needs, days before: [Each step was seen before](../030-data-move/evening.md#each-step-was-seen-before).
- [ ] Staff in the prepared shop: invitation, password, second step, Telegram. The print connector on each computer gets its new start command. One more run from empty, after which the same password still works.
- [ ] The tax report next to three past quarters (SC-012), and the lines marked "rehearsal" in [inventory-check.md](../030-data-move/inventory-check.md).

## The switch

- [ ] The evening: the 24 steps of [switch-plan.md](switch-plan.md) with the commands of [evening.md](../030-data-move/evening.md). From the closing on there is only forward (C60). Before the addresses point to the new shop the owner says yes.
- [ ] Watch every day for a week: payments, also the refund of the owner's test order, messages that fail, jobs, copies, memory, errors, Search Console.
- [ ] Look on each computer in the shop that a receipt is printed after a restart.
- [ ] Clean up what is left of the old shop: [Cleaning up](../030-data-move/evening.md#cleaning-up). Then the papers of the move go too: `specs/030-data-move`, `contracts/data-move.md`, `switch-plan.md`.
- [ ] The owner decides about the old hosting (C24). The mailbox and its records stay, and the second domain first points to the new server.
- [ ] After four weeks: the share of visitors who order, against the four weeks before (SC-011).
