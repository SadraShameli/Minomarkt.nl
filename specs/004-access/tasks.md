# Tasks: P03 Access

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths without a folder in front are under `shop/apps/medusa/src/`. `[P]` can run side by side with the other tasks whose waits are done. Everything waits for P01-T005. The other waits stand at each task, as in [roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits). Tests are written and not run.

## Group A: Foundation of access

- [x] **P03-T001** [P] **Actions and roles.** `modules/staff/access/actions.ts` with `actions.test.ts` next to it. `STAFF_ACTIONS` has every row of "Staff actions" in admin-api.md with role, confirm, personal data and whether Telegram has it.
  - Lines: FR-040 (which actions ask)
  - Waits for: P02-T001
  - Done when: a missing `StaffAction` is a type error, and the test compares roles and confirmations with the table of the contract, row by row
- [x] **P03-T002** [P] **Lock on the log.** One new migration, `modules/staff/migrations/Migration<timestamp>.ts`, with a later timestamp than P02's, because all modules share one migrations table and run by name: a trigger that refuses changing and deleting a row of `action_log` younger than 7 years, and refuses emptying the table. With its way back.
  - Lines: base for FR-042 (P28)
  - Waits for: P02-T010
  - Done when: also Medusa's own soft delete of such a row is refused
- [x] **P03-T003** **Writing the log.** `modules/staff/access/log.ts`, `workflows/access/log-action.ts` with the step `logAction`, `log.test.ts`. Schema of details per action, key per action so a repeat writes one row, `failed` when the workflow fails, a view once per person, subject and 10 minutes. The step also queues the line in the topic "Log" (`staff_log`, one per chat) for the actions that the plan names, through `queueMessage` of P04, called by its path.
  - Lines: base for FR-042 (P28)
  - Waits for: P03-T001, P03-T002, P02-T010
  - Done when: a detail outside the schema, such as an email address, is refused in the test, the five results can all be written, and each action that the plan names queues one line per chat, also when the workflow is repeated
- [x] **P03-T004** **One check for a person.** `modules/staff/access/require-staff.ts` with `requireStaff` and `requireRole`, `require-staff.test.ts`, `api/admin/shop/me/route.ts`. The seven steps of the plan, in that order, read from the database every time.
  - Lines: base for FR-041 (P28)
  - Waits for: P03-T001, P03-T003, P02-T010
  - Done when: the tests cover API key, customer, removed user, no `staff_member` row, switched off, old session, no second step, second step not done, wrong role, and the good case
- [x] **P03-T027** [P] **One check for a customer.** `modules/people/access/require-customer.ts`, `require-customer.test.ts`. `requireCustomer(scope, auth)` gives `{ customerId }`: Medusa's `authenticate`, then the moment of the token against `sessions_valid_after` of `customer_profile`, read from the database every time.
  - Lines: base for FR-067 and FR-069
  - Waits for: P02-T009
  - Done when: the tests cover nobody, a staff member, an old token, a token of the same second, a customer without a `customer_profile` row, and the good case, and P11 to P14 and P18 need no check of their own

## Group B: Addresses

- [x] **P03-T005** **Rules and their files.** `api/rules/types.ts`, `api/rules/index.ts`, `api/rules/access.ts`, and one empty file per part: `money.ts`, `catalogue.ts`, `menu.ts`, `cart.ts`, `checkout.ts`, `account.ts`, `search.ts`, `staff-orders.ts`, `telegram.ts`, `printing.ts`, `reports.ts`, `messages.ts`, `customers.ts`, `requests.ts`, `pages.ts`, `menu-designs.ts`, `findability.ts`, `measuring.ts`, `google.ts`, `settings.ts`, `running.ts`, `content.ts`, `live.ts`, `mail-events.ts`. After the merge each file belongs to its part. The type of a rule has `body?: { sizeLimit?, preserveRawBody? }`.
  - Lines: base for FR-067 and FR-069
  - Waits for: P03-T001
  - Done when: a part opens an address by changing only its own file, and two rules for one address stop the start with a clear error
- [x] **P03-T006** **Medusa's own addresses.** `api/rules/medusa-admin.ts`, `medusa-store.ts`, `medusa-auth.ts`, `rules.test.ts`. The two tables of the plan and the list "Open, Medusa's own" of store-api.md. Everything else under `/store`, all of `/auth/customer/*`, and Medusa's own exports and imports are in the written closed list.
  - Lines: base for FR-067 and FR-069
  - Waits for: P03-T005
  - Done when: the test walks through every route file of the installed Medusa and fails when an address is in neither the open list nor the written closed list, so an update shows its new addresses
- [x] **P03-T007** **The middleware.** `api/middlewares.ts`, `middlewares.test.ts`. Cleans the address, checks `x-site-key` in constant time for `/store` and `/internal`, keeps `/auth/customer/*` closed also with that key, calls `requireStaff`, applies rule and limit, runs `requireCustomer` before every address under `/store/customers/me`, turns `body` of a rule into Medusa's `bodyParser` for that address, refuses switching off the second step, answers an address without a rule with 403 and a line in the log under `/admin` and with 404 everywhere else, and keeps Medusa's own error handler.
  - Lines: base for FR-067 and FR-069
  - Waits for: P03-T003, P03-T004, P03-T006, P03-T010, P03-T027
  - Done when: the tests cover double slashes, capitals, encoded letters, `HEAD`, a question part, an unknown address, a plugin's address outside `/admin`, `/auth/customer/*` with the right site key, an old token of a customer on `/store/customers/me` and on its addresses, a body of 1 MB on an address with and without its own limit, and a raw body that stays the same to the letter

## Group C: Limits

- [x] **P03-T008** [P] **The table of limits.** `shop/packages/shared/src/limits.ts`, `limits.test.ts`. `LIMITS` with number, period, "without counter", subject, place and text key.
  - Lines: all 40 in the table "The 40 limits" of [plan.md](plan.md): Ajax nonce, Ajax bundle, Ajax coupon, Ajax cart, Checkout submit, Product review, Site form, Form start, Form mail total, Doubtful form mail, Doubtful newsletter entry, Form receipt, Login ip, Login user, Lost password ip, Lost password identifier, Register ip, Google sign in ip, Reorder, Reorder click, Magic link ip, Magic link email, Email change, Magic link ip day, Account mail total, Staff password mail, Chat webhook volume, Chat webhook auth fail, Product options, Postcode, Newsletter webhook, Newsletter invite, Newsletter invite total, Pickup slots, Admin interaction, Admin personal data, Measuring refusal, Own search, Menu files, Page password
  - Waits for: nothing
  - Done when: the test compares every number and "without counter" with the inventory
- [x] **P03-T009** **Visitor and counter.** `api/limits/visitor.ts`, `visitor.test.ts`, `api/limits/count.ts`, `count.test.ts`. `countAttempt`, `isReached`, hashed subjects, IPv6 by its first 64 bits, Redis away as the column says, one report per limit and minute. Without a trusted visitor address the count of that caller stands apart, never in one shared count.
  - Lines: FR-067
  - Waits for: P03-T008
  - Done when: the tests cover the last allowed try, the first refused one, the end of the period, Redis away for one limit of each kind, an IPv4 address written as IPv6, and ten wrong Telegram secrets from one address that leave another address free
- [x] **P03-T010** **Counting by address.** `api/limits/apply.ts`, `apply.test.ts`. Counts every limit that says "By address". `Login ip`, `Login user` and `Chat webhook auth fail` count only wrong tries. `Reorder click` answers with the first answer. Refused is 429 with `too_many_attempts` and the time to wait. A refresh that a dashboard page makes by itself is not counted under `Admin personal data`.
  - Lines: FR-067, and the 30 limits with "By address" in the plan's table
  - Waits for: P03-T005, P03-T009
  - Done when: every address in that column is matched in a test, and a made-up `x-visitor-ip` without the site key changes nothing
- [x] **P03-T011** [P] **Counting in the work.** `api/limits/README.md` with one line per limit that says "In the work": which part calls it, with which subject, before which step.
  - Lines: Form mail total, Doubtful form mail, Doubtful newsletter entry, Form receipt, Account mail total, Staff password mail, Newsletter invite, Newsletter invite total, Menu files, Page password; and the second place of Register ip, Admin interaction and Admin personal data
  - Waits for: P03-T009
  - Done when: P06, P14, P17, P22, P24 and P28 need no other text to place the call

## Group D: Confirmations

- [x] **P03-T012** **Ask, use, cancel.** `askConfirmation`, `useConfirmation` and `cancelConfirmation` in `modules/staff/access/confirm.ts`, `confirm.test.ts`, `api/admin/shop/confirmations/cancel/route.ts`.
  - Lines: FR-040
  - Waits for: P03-T003, P03-T004, P02-T010
  - Done when: the tests cover twice at the same moment, another person, expired, cancelled, a newer question for the same subject, and content that was changed in between. Each writes its log row
- [x] **P03-T013** **In the dashboard.** `useConfirmedAction`, `useStaff` and `OwnerOnly` in `admin/components/access/use-confirmed-action.tsx`, `use-staff.ts`, `owner-only.tsx`, and their texts in `admin/i18n/access.ts`. Medusa's `usePrompt` shows the lines from the server; the confirm button is never red.
  - Lines: FR-040
  - Waits for: P03-T012, P03-T016
  - Done when: a page of another part needs one call for "ask, show, confirm, run"

## Group E: Signing in

- [x] **P03-T014** **Second step is compulsory.** `admin/widgets/second-step.tsx`, texts in `admin/i18n/access.ts`, `workflows/access/reset-second-step.ts`, `reset-second-step.test.ts`.
  - Lines: base for FR-041 (P28)
  - Waits for: P03-T004, P03-T016
  - Done when: a person without a second step lands on their profile page with one sentence why, and a reset switches off all factors and ends all sessions of that person
- [x] **P03-T015** **One layout per role.** `modules/staff/access/layouts.ts`, `layouts.test.ts`, `api/admin/layouts/[zone]/configuration/route.ts`. The ten sections of the order page come from P16's rules file and are hidden for both roles.
  - Lines: base for FR-039 (P28)
  - Waits for: P03-T004, P03-T005
  - Done when: the parts under "What staff see" are hidden per role, no button for an export or import of Medusa is left, and a personal layout cannot be saved
- [x] **P03-T016** [P] **Text files of the dashboard.** `admin/i18n/index.ts`, `admin/i18n/access.ts`, and one empty file per part with dashboard pages: `content.ts`, `catalogue.ts`, `orders.ts`, `telegram.ts`, `printing.ts`, `reports.ts`, `messages.ts`, `customers.ts`, `requests.ts`, `google.ts`, `settings.ts`. Dutch is the default. Holds the missing Dutch line of Medusa's second-step screen.
  - Lines: base for FR-039 (P28)
  - Waits for: nothing
  - Done when: a part adds a text by changing only its own file
- [x] **P03-T017** **To the content admin.** `modules/staff/access/content-code.ts`, `content-code.test.ts`, `api/admin/shop/content-link/route.ts`, `api/internal/staff/exchange/route.ts`, `api/internal/staff/check/route.ts`, `admin/routes/inhoud/[state]/page.tsx`.
  - Lines: base for FR-041 (P28)
  - Waits for: P03-T004, P03-T007
  - Done when: a code works once, for 60 seconds, with its own state only; the handle is tied to that person and that session; another person who signs in in the same browser makes the old handle useless
- [x] **P03-T018** **The first owner.** `scripts/make-owner.ts`: makes an owner with an invitation when there is none, and resets the second step of the only owner. Prints a link, never a password.
  - Lines: base for FR-041 (P28)
  - Waits for: P03-T003, P03-T014
  - Done when: with another owner that is on, the script refuses and points to the dashboard

## Group F: Chats and printers

- [x] **P03-T019** [P] **Telegram person.** `readTelegramPerson(scope, chatId, userId, bot)` in `modules/staff/access/telegram-person.ts`, `telegram-person.test.ts`. Needs a `telegram_chat` that is on **and** a `staff_account` whose person is on. Says why it refuses, so P17 can answer a stranger in a private chat with their own number.
  - Lines: FR-069
  - Waits for: P03-T004, P02-T010
  - Done when: the tests cover all four combinations, a person switched off a moment ago, and Telegram's secret header compared in constant time
- [x] **P03-T020** [P] **Printer station.** `requireStation` and `requireOwnJob` in `modules/staff/access/print-station.ts`, `print-station.test.ts`. SHA-256 of the key as now, compared in constant time; `requireOwnJob` compares the job's station.
  - Lines: FR-069
  - Waits for: P03-T003, P02-T009
  - Done when: unknown, withdrawn and wrong key give the same 401, and a job of another station is refused

## Group G: Store of settings

- [x] **P03-T021** [P] **Keys.** `modules/system/settings/cipher.ts`, `cipher.test.ts`. AES-256-GCM with a new random start per value, and the mark of the main key.
  - Lines: base for FR-055 (P23) and the settings of P28
  - Waits for: nothing
  - Done when: the tests cover a changed letter, another main key, and an empty value
- [x] **P03-T022** **Reading.** `modules/system/settings/read.ts`, `read-at-start.ts`, `read.test.ts`, `api/store/shop/settings/route.ts`. `readSettings(group, { fresh? })` and `readKey(group, name)` work without a container, so a provider can call them. The site gets `SiteSettings`: the table "Settings for the site" of store-api.md, with the list in use from P15's `readSearchList`, and the code of the welcome offer only while that offer is on, valid and has a coupon.
  - Lines: same
  - Waits for: P03-T021, P02-T004, P02-T010
  - Done when: an unknown or missing field gives the start value, and the test proves that no field outside that table and no closed key leaves through the site's address; a key that cannot be read raises `keys_unreadable` once a day per service
- [x] **P03-T023** **Saving and versions.** `workflows/settings/save-settings.ts`, `restore-settings.ts`, `save-settings.test.ts`, `api/admin/shop/settings/[group]/route.ts`, `api/admin/shop/settings/[group]/versions/route.ts`, `api/admin/shop/settings/[group]/versions/[id]/restore/route.ts`.
  - Lines: same
  - Waits for: P03-T003, P03-T005, P03-T022
  - Done when: two owners at once give one save and one `changed_meanwhile`; an empty key field keeps the key; `shop.settings.changed` names the group and the changed fields; after the save P28's `after-settings` starts; a restore keeps the keys and is a new version

## Group H: Browser tests

- [x] **P03-T024** [P] **Signing in and roles.** `shop/tests/e2e/access/sign-in.spec.ts`: first sign-in with set-up, sign-in with code and with a recovery code, removal and change of role at the next click, refused page for staff, hidden menu items, content admin in the same and in another browser.
  - Lines: base for FR-041 (P28)
  - Waits for: P03-T013 to P03-T018
  - Done when: story 1 of the spec is followed step by step
- [x] **P03-T025** [P] **Confirm and limits.** `shop/tests/e2e/access/confirm.spec.ts`, `limits.spec.ts`: confirm, press twice, cancel, expire; six wrong passwords; the sentence a customer reads.
  - Lines: FR-040, FR-067
  - Waits for: P03-T010, P03-T013
  - Done when: stories 2 and 3 are followed step by step
- [x] **P03-T026** [P] **Closed addresses.** `shop/tests/e2e/access/closed.spec.ts`: calls every address of the closed lists as nobody, customer, staff and owner; Telegram and printer proofs; `/static`, `/store`, `/internal`, `/hooks` and `/health` on the staff address; a request from outside that brings its own `x-site-key` and `x-visitor-ip` on a machine address; Medusa's own exports and imports.
  - Lines: FR-069
  - Waits for: P03-T007, P03-T019, P03-T020
  - Done when: story 4 and part 12 of the final round are covered

## Order

| Round | Side by side |
| --- | --- |
| 1 | T001, T002, T008, T016, T021, T027 |
| 2 | T003, T005, T009, T022 |
| 3 | T004, T006, T010, T011, T020, T023 |
| 4 | T007, T012, T014, T015, T019 |
| 5 | T013, T017, T018 |
| 6 | T024, T025, T026 |
