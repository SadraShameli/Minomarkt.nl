# Tasks: P17 Telegram

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Lines**: [coverage.md](../001-nextjs-shop/coverage.md)

Rules: `[P]` can run side by side with other `[P]` tasks of the same group once its own "waits for" is done. "Waits for" follows [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". Tests are written in the task and run by nobody before the final round (C6). Functions of other parts are called by the paths and names of [between-parts.md](../001-nextjs-shop/contracts/between-parts.md).

## Base

- [ ] **P17-T001** Shape of a screen: title, sections, buttons, pages, private, protected, cut at 4,096 characters without breaking a tag, parts that fold out, previews of links off; the same screen as plain text for the command line of P28
  - Files: `shop/apps/medusa/src/telegram/screen.ts`, `shop/apps/medusa/src/telegram/screen-text.ts`, `shop/apps/medusa/src/telegram/screen.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019
  - Done when: A screen with every kind of button becomes a valid Telegram message; a text of 5,000 characters ends with "…ingekort" and has no open tag

- [ ] **P17-T002** [P] Button content with its list of codes, recognising buttons of the old shop
  - Files: `shop/packages/emails/src/chat/buttons.ts`, `shop/packages/emails/src/chat/codes.ts`, `shop/packages/emails/src/chat/buttons.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019
  - Done when: Every code exists once; no button is longer than 64 bytes; a button that nobody knows is refused; both old forms give only a number

- [ ] **P17-T003** [P] Storage for conversations and long arguments
  - Files: `shop/apps/medusa/src/telegram/session-store.ts`, `shop/apps/medusa/src/telegram/session-store.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019
  - Done when: Key per chat and person, version, end time; an expired row counts as not there

- [ ] **P17-T004** One bot per connection with grammY and auto-retry; person, chat and role through `requireTelegramPerson`; limits; the screen with the own Telegram number
  - Files: `shop/apps/medusa/src/telegram/bot.ts`, `shop/apps/medusa/src/telegram/access.ts`, `shop/apps/medusa/src/telegram/access.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P04-T006; P17-T001 to T003
  - Done when: Every row of "Who gets an answer" in the spec has its answer and its line in the log

- [ ] **P17-T005** [P] Route for Telegram's messages, saving them in `telegram_update` with `save-telegram-update`, sending `shop.telegram.update`, and handling them in the worker at that event, one by one per person
  - Files: `shop/apps/medusa/src/api/wp-json/mino/v1/telegram/webhook/[channel]/route.ts`, `shop/apps/medusa/src/workflows/telegram/save-telegram-update.ts`, `shop/apps/medusa/src/subscribers/telegram/updates.ts`, `shop/apps/medusa/src/api/wp-json/mino/v1/telegram/webhook/[channel]/route.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T004
  - Done when: Wrong secret 401, unknown channel 200, the same number once, a message older than 10 minutes changes nothing

- [ ] **P17-T006** [P] Private messages in a group, falling back to the own chat, files to the own chat, closing a message
  - Files: `shop/apps/medusa/src/telegram/deliver.ts`, `shop/apps/medusa/src/telegram/deliver.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T001, T004
  - Done when: Each of the three ways is used in the right order; a file never goes to a group

- [ ] **P17-T007** [P] Confirmation screen, confirming, cancelling, expired and another person
  - Files: `shop/apps/medusa/src/telegram/confirm.ts`, `shop/apps/medusa/src/telegram/confirm.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T001, T004
  - Done when: Scenarios 5, 6 and 7 of the spec; each outcome is in the action log

- [ ] **P17-T008** [P] Forms in several steps: reading text, whole number, amount, discount, date and time as today; skip words, "stop", 15 minutes; every row of the spec's "Forms with questions": step counter, example in the answer field, own chat when it starts in a group
  - Files: `shop/apps/medusa/src/telegram/forms/base.ts`, `shop/apps/medusa/src/telegram/forms/values.ts`, `shop/apps/medusa/src/telegram/forms/values.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T003, T004
  - Done when: All ways of typing of the spec's edge cases are accepted; a wrong answer repeats the question with an example

- [ ] **P17-T009** [P] Texts: codes of `ShopProblem`, notices, signs per state, dates and amounts in Dutch
  - Files: `shop/packages/emails/src/chat/texts.ts`, `shop/packages/emails/src/chat/problems.ts`, `shop/packages/emails/src/chat/texts.test.ts`
  - Lines: FR-038
  - Waits for: P02-T001 to T011; P03-T010, T012, T019
  - Done when: Every code of `ShopProblem` has a text; no text names wp-admin; `bun run mails` shows them

- [ ] **P17-T010** Finding a command by its folder: name, old names with their hint, role, usage, nearest command for an unknown one, `/hulp` and `/menu`
  - Files: `shop/apps/medusa/src/telegram/commands/index.ts`, `shop/apps/medusa/src/telegram/commands/menu.ts`, `shop/apps/medusa/src/telegram/commands/hulp.ts`, `shop/apps/medusa/src/telegram/commands/index.test.ts`
  - Lines: /menu; /hulp
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T004, T006
  - Done when: The list has 33 names with the texts and roles of the inventory; all 12 old names work; staff never see an owner command

- [ ] **P17-T011** [P] Connection, command list per role and chat, menu button, topics; two staff actions with their addresses
  - Files: `shop/apps/medusa/src/telegram/setup.ts`, `shop/apps/medusa/src/workflows/telegram/telegram-setup.ts`, `shop/apps/medusa/src/api/admin/shop/telegram/commands/route.ts`, `shop/apps/medusa/src/api/admin/shop/telegram/connect/route.ts`, `shop/apps/medusa/src/api/rules/telegram.ts`, `shop/apps/medusa/src/telegram/commands/webhook.ts`, `shop/apps/medusa/src/telegram/setup.test.ts`
  - Lines: Refresh the Telegram command list; Refresh the Telegram connection; /webhook
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T004
  - Done when: Owners get 33 commands and staff their own list, also per person in a group; five topics exist after it; a failed bot is named in the answer; the same workflow works from the dashboard

## Card

- [ ] **P17-T012** The order card: building, with "Recente activiteit" only on the screen that a person opens, and the allergens the customer avoids on an open order; fingerprint, posting and editing per chat, repairing
  - Files: `shop/apps/medusa/src/telegram/card.ts`, `shop/apps/medusa/src/workflows/telegram/sync-card.ts`, `shop/apps/medusa/src/workflows/telegram/repair-cards.ts`, `shop/apps/medusa/src/subscribers/telegram/order-card.ts`, `shop/apps/medusa/src/telegram/card.test.ts`
  - Lines: FR-037; New order, and order cancelled or failed
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P04-T009; P16-T002; P17-T001, T002, T006, T009
  - Done when: Scenarios 1, 3, 4 and 10; the posted card never shows "Recente activiteit"; an old event never puts back an old state; a finished order shows no personal data

- [ ] **P17-T013** [P] Buttons on the card: next step, delay, not picked up, picked up after all; the answer to a button of the old shop
  - Files: `shop/apps/medusa/src/telegram/screens/order-actions.ts`, `shop/apps/medusa/src/telegram/screens/old-button.ts`, `shop/apps/medusa/src/telegram/screens/order-actions.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011, T050 to T052; P03-T010, T012, T019; P17-T012
  - Done when: Scenarios 2 and 11; a refused step shows the current state and refreshes the card

- [ ] **P17-T014** [P] More options: phone, dashboard, cancel with refund, move, receipt, notes, customer
  - Files: `shop/apps/medusa/src/telegram/screens/order-more.ts`, `shop/apps/medusa/src/telegram/screens/order-cancel.ts`, `shop/apps/medusa/src/telegram/screens/order-more.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011, T049; P03-T010, T012, T019; P17-T007, T012; P18-T010
  - Done when: The question names what is paid back and how; the owner's buttons are absent for staff and refused when forged

- [ ] **P17-T015** [P] Making old cards anonymous, and changing a chat's number
  - Files: `shop/apps/medusa/src/workflows/telegram/forget-card.ts`, `shop/apps/medusa/src/workflows/telegram/move-chat.ts`, `shop/apps/medusa/src/workflows/telegram/forget-card.test.ts`
  - Lines: FR-037
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T012
  - Done when: Scenario 13; the clean-up of P29 and erasing of P21 can call `forget-card`; after a new number the cards of that chat are posted again at their next event

## Commands

- [ ] **P17-T016** [P] `/vandaag` and `/open` with their tabs and groups
  - Files: `shop/apps/medusa/src/telegram/commands/vandaag.ts`, `shop/apps/medusa/src/telegram/commands/open.ts`, `shop/apps/medusa/src/telegram/commands/open.test.ts`
  - Lines: /vandaag; /open
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P16-T006; P17-T010
  - Done when: The six groups and the tab "Nu" follow the spec around midnight and at the clock change

- [ ] **P17-T017** [P] `/bestelling` and `/zoek`
  - Files: `shop/apps/medusa/src/telegram/commands/bestelling.ts`, `shop/apps/medusa/src/telegram/commands/zoek.ts`, `shop/apps/medusa/src/telegram/commands/zoek.test.ts`
  - Lines: /bestelling; /zoek
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P16-T004; P17-T010, T012
  - Done when: A number that does not exist is named; the customers part appears only for the owner; a search word is never in a button

- [ ] **P17-T018** [P] `/notitie` and `/notities` with the form
  - Files: `shop/apps/medusa/src/telegram/commands/notitie.ts`, `shop/apps/medusa/src/telegram/commands/notities.ts`, `shop/apps/medusa/src/telegram/forms/note.ts`, `shop/apps/medusa/src/telegram/forms/note.test.ts`
  - Lines: /notitie; /notities
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P16-T003; P17-T008, T010
  - Done when: A note of 1,001 characters is refused with the limit; `/notities` also shows the lines of the shop itself, as "systeem"; the person and channel are saved with it

- [ ] **P17-T019** [P] `/opgehaald`: tick, check, confirm
  - Files: `shop/apps/medusa/src/telegram/commands/opgehaald.ts`, `shop/apps/medusa/src/telegram/screens/hand-over-many.ts`, `shop/apps/medusa/src/telegram/screens/hand-over-many.test.ts`
  - Lines: /opgehaald
  - Waits for: P02-T001 to T011, T051; P03-T010, T012, T019; P17-T007, T010
  - Done when: An order that changed meanwhile is skipped and named with the reason

- [ ] **P17-T020** [P] `/voorraad`, `/uit` and `/aan` with the screen of one item
  - Files: `shop/apps/medusa/src/telegram/commands/voorraad.ts`, `shop/apps/medusa/src/telegram/commands/uit.ts`, `shop/apps/medusa/src/telegram/commands/aan.ts`, `shop/apps/medusa/src/telegram/screens/availability-item.ts`, `shop/apps/medusa/src/telegram/screens/availability-item.test.ts`
  - Lines: /voorraad; /uit; /aan
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P10-T009; P17-T010
  - Done when: An old button of a changed item changes nothing; the reminder for Thuisbezorgd is on every item

- [ ] **P17-T021** [P] `/preorders` and `/statiegeld`
  - Files: `shop/apps/medusa/src/telegram/commands/preorders.ts`, `shop/apps/medusa/src/telegram/commands/statiegeld.ts`, `shop/apps/medusa/src/telegram/commands/statiegeld.test.ts`
  - Lines: /preorders; /statiegeld
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T010; P19-T014, T015
  - Done when: Both show the figures of P19 without calculating

- [ ] **P17-T022** [P] Any `ReportView` of P19 as a message, for a command and for every `ReportKind` that a job sends, and `/ochtend`, `/avond`, `/reviews`
  - Files: `shop/apps/medusa/src/telegram/screens/report.ts`, `shop/packages/emails/src/chat/report.ts`, `shop/apps/medusa/src/telegram/commands/ochtend.ts`, `shop/apps/medusa/src/telegram/commands/avond.ts`, `shop/apps/medusa/src/telegram/commands/reviews.ts`, `shop/apps/medusa/src/telegram/screens/report.test.ts`
  - Lines: /ochtend; /avond; /reviews
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T010; P19-T007, T016
  - Done when: The message of 09:00 and 21:00 and the command use the same function; the line that names the date is always there

- [ ] **P17-T023** [P] `/cijfers` with periods, own period and files; `/analyse`
  - Files: `shop/apps/medusa/src/telegram/commands/cijfers.ts`, `shop/apps/medusa/src/telegram/commands/analyse.ts`, `shop/apps/medusa/src/telegram/forms/period.ts`, `shop/apps/medusa/src/telegram/commands/cijfers.test.ts`
  - Lines: /cijfers; /analyse
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T008, T022; P19-T006, T011, T024
  - Done when: Staff get only today, also with a typed period; the files arrive in the own chat

- [ ] **P17-T024** [P] `/puntenstats` with what expires soon
  - Files: `shop/apps/medusa/src/telegram/commands/puntenstats.ts`, `shop/apps/medusa/src/telegram/commands/puntenstats.test.ts`
  - Lines: /puntenstats
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T010; P19-T013
  - Done when: 1 to 365 days; when points never expire the screen says so

- [ ] **P17-T025** [P] `/afhalen`, orders of a closed day, `/sluiten` and reopening
  - Files: `shop/apps/medusa/src/telegram/commands/afhalen.ts`, `shop/apps/medusa/src/telegram/commands/sluiten.ts`, `shop/apps/medusa/src/telegram/screens/closed-day.ts`, `shop/apps/medusa/src/telegram/screens/closed-day.test.ts`
  - Lines: /afhalen; /sluiten
  - Waits for: P02-T001 to T011, T052; P03-T010, T012, T019; P16-T005; P17-T007, T010
  - Done when: The orders are in a private message; closing a closed day says so; the reason and person are shown

- [ ] **P17-T026** [P] `/verzet` with choosing a time, a full time and typed values
  - Files: `shop/apps/medusa/src/telegram/commands/verzet.ts`, `shop/apps/medusa/src/telegram/screens/free-times.ts`, `shop/apps/medusa/src/telegram/forms/move.ts`, `shop/apps/medusa/src/telegram/screens/free-times.test.ts`
  - Lines: /verzet
  - Waits for: P02-T001 to T011, T052; P03-T010, T012, T019; P16-T005; P17-T007, T008, T010
  - Done when: A full time needs the second confirmation, also when it filled up between the two

- [ ] **P17-T027** [P] `/klant` and `/punten`
  - Files: `shop/apps/medusa/src/telegram/commands/klant.ts`, `shop/apps/medusa/src/telegram/commands/punten.ts`, `shop/apps/medusa/src/telegram/screens/customer.ts`, `shop/apps/medusa/src/telegram/forms/points.ts`, `shop/apps/medusa/src/telegram/screens/customer.test.ts`
  - Lines: /klant; /punten
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T007, T008, T010; P21-T001, T002, T008
  - Done when: A guest without an email address is found by phone; the same confirmation books once; below zero is refused

- [ ] **P17-T028** [P] `/coupon` with list, making and switching off
  - Files: `shop/apps/medusa/src/telegram/commands/coupon.ts`, `shop/apps/medusa/src/telegram/screens/coupon.ts`, `shop/apps/medusa/src/telegram/forms/coupon.ts`, `shop/apps/medusa/src/telegram/forms/coupon.test.ts`
  - Lines: /coupon
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T007, T008, T010; P21-T012, T013
  - Done when: A code in use, a wrong discount and a day in the past are refused at the right question; the welcome code has no "Schakel uit"; the screen of one coupon shows every condition it has

- [ ] **P17-T029** [P] `/printer` with the receipt of one order
  - Files: `shop/apps/medusa/src/telegram/commands/printer.ts`, `shop/apps/medusa/src/telegram/screens/receipt.ts`, `shop/apps/medusa/src/telegram/screens/receipt.test.ts`
  - Lines: /printer
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T006, T010; P18-T009, T010
  - Done when: An uncertain job has no button to print again

- [ ] **P17-T030** [P] `/formulieren` with folders, periods, assigning and all changes
  - Files: `shop/apps/medusa/src/telegram/commands/formulieren.ts`, `shop/apps/medusa/src/telegram/screens/request.ts`, `shop/apps/medusa/src/telegram/screens/request.test.ts`
  - Lines: /formulieren
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T007, T010; P22-T007, T008
  - Done when: Staff see no change button; a form that is not chosen is not found, also by number

- [ ] **P17-T031** [P] `/beheer`, `/cache`, `/wie`, `/log` and "Systeemstatus"
  - Files: `shop/apps/medusa/src/telegram/commands/beheer.ts`, `shop/apps/medusa/src/telegram/commands/cache.ts`, `shop/apps/medusa/src/telegram/commands/wie.ts`, `shop/apps/medusa/src/telegram/commands/log.ts`, `shop/apps/medusa/src/telegram/screens/status.ts`, `shop/apps/medusa/src/telegram/commands/log.test.ts`
  - Lines: /beheer; /cache; /wie; /log
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T007, T010; P28-T021, T025, T026, T028
  - Done when: The log filters by outcome, order and person; opening `/wie` and `/log` is logged

## Alerts

- [ ] **P17-T032** Alerts: the list of kinds that P04 reads, one shape for topic, sound, text, buttons and "still useful"; one general text for every kind without an own file; the text of the line in the topic "Log", which `log-action` of P03 queues
  - Files: `shop/packages/emails/src/chat/index.ts`, `shop/packages/emails/src/chat/general.ts`, `shop/packages/emails/src/chat/staff-log.ts`, `shop/packages/emails/src/chat/index.test.ts`
  - Lines: FR-038
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T001, T006, T009; P20-T001
  - Done when: One row per chat and event; a deleted topic falls back to the group; "Log" never goes to an own chat, has a text for each of its seven actions and no personal data; every value of `AlertKind` has an own or the general text, and `figures_differ` and `erase_failed` reach only owners' chats

- [ ] **P17-T033** [P] Job for orders due in 60 minutes or overdue
  - Files: `shop/apps/medusa/src/jobs/order-alerts.ts`, `shop/packages/emails/src/chat/order-due.ts`, `shop/packages/emails/src/chat/order-overdue.ts`, `shop/apps/medusa/src/jobs/order-alerts.test.ts`
  - Lines: Alert 60 minutes before pickup, and when an order is overdue; Order due in 60 minutes, or overdue
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T005, T012, T032
  - Done when: It also runs `repair-cards` and takes messages from Telegram that were left open; once per order and booking; the difference between a delay and a move follows the spec; correct at the clock change

- [ ] **P17-T034** [P] Alerts about money: refund, chargeback, late payment, payment on a cash, paid or cancelled order, unpaid order that ended
  - Files: `shop/packages/emails/src/chat/refund-failed.ts`, `shop/packages/emails/src/chat/chargeback.ts`, `shop/packages/emails/src/chat/outside-refund.ts`, `shop/packages/emails/src/chat/late-payment.ts`, `shop/packages/emails/src/chat/payment.ts`, `shop/packages/emails/src/chat/order-failed.ts`, `shop/packages/emails/src/chat/money.test.ts`
  - Lines: New order, and order cancelled or failed; Automatic refund failed; Chargeback, or a refund made outside the shop; Payment arrived late for a pickup time that is full or impossible; Online payment on a cash, paid or cancelled order, or with another amount
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T032
  - Done when: Each outcome of M3 has exactly one text; each says what to do; `order_failed` never says that the time is free, because the hold still runs

- [ ] **P17-T035** [P] Alerts about dishes: sold out, low, below stock, no VAT rate, preorder without a limit
  - Files: `shop/packages/emails/src/chat/stock.ts`, `shop/packages/emails/src/chat/dish-check.ts`, `shop/packages/emails/src/chat/stock.test.ts`
  - Lines: Dish sold out or low in stock; Dish sold below its stock; Dish without a VAT rate, preorder dish without a stock limit, keys that cannot be read
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T032
  - Done when: A dish gives "sold out" once until it had stock again; a dish without stock numbers never does

- [ ] **P17-T036** [P] Alerts about customers: SMS, points, new account, opt-out, email address; the note about a second welcome offer on the card. P02 writes that note as `order_note`
  - Files: `shop/packages/emails/src/chat/sms-failed.ts`, `shop/packages/emails/src/chat/points.ts`, `shop/packages/emails/src/chat/account.ts`, `shop/packages/emails/src/chat/opt-out-failed.ts`, `shop/packages/emails/src/chat/email-by-hand.ts`, `shop/packages/emails/src/chat/customers.test.ts`
  - Lines: SMS failed: call the customer; Points booking failed, skipped or short, or a negative balance; New customer account; Newsletter opt-out that did not reach Brevo; Email address that must be put back by hand; Welcome offer used a second time (as a note on the order)
  - Waits for: P02-T001 to T011, T055; P03-T010, T012, T019; P17-T032
  - Done when: The four points alerts differ in text; a note about the welcome offer shows on the card and gives no message of its own; "new account" goes to the chat only after the owner switches it on

- [ ] **P17-T037** [P] Alerts for a new request and a review
  - Files: `shop/packages/emails/src/chat/request.ts`, `shop/packages/emails/src/chat/review.ts`, `shop/packages/emails/src/chat/request.test.ts`
  - Lines: New form request, and new review to approve
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T030, T032; P21-T015
  - Done when: Only chosen forms; a doubtful request starts with why; long answers are cut with a link to the dashboard

- [ ] **P17-T038** [P] Alerts about the bot itself, unreadable keys and messages that keep failing
  - Files: `shop/apps/medusa/src/subscribers/telegram/membership.ts`, `shop/packages/emails/src/chat/bot.ts`, `shop/packages/emails/src/chat/keys.ts`, `shop/packages/emails/src/chat/message-failed.ts`, `shop/apps/medusa/src/subscribers/telegram/membership.test.ts`
  - Lines: Telegram bot removed or blocked, or made administrator; Telegram group with a new number; Dish without a VAT rate, preorder dish without a stock limit, keys that cannot be read
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T011, T015, T032
  - Done when: `membership.ts` listens to `shop.telegram.update` and raises `bot_removed`, `bot_promoted` and `chat_renumbered`; `bot_blocked` is raised by P04; scenario 12; after "administrator" the topics exist; a key itself is never in the text

## Whole flows

- [ ] **P17-T039** [P] Pretend Telegram for the local start: shows each chat, takes taps and typed text, can be down, slow or ask to wait
  - Files: `shop/tests/telegram/pretend/server.ts`, `shop/tests/telegram/pretend/page.html`
  - Lines: FR-037; FR-038
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T004
  - Done when: `bun run local` shows cards, alerts and all commands without a real bot; nothing goes to Telegram

- [ ] **P17-T040** [P] Tests of whole flows with the pretend Telegram: scenarios 1 to 13, every command for both roles, faults of the plan
  - Files: `shop/tests/telegram/cards.test.ts`, `shop/tests/telegram/commands.test.ts`, `shop/tests/telegram/alerts.test.ts`, `shop/tests/telegram/faults.test.ts`
  - Lines: FR-037; FR-038
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T012 to T039
  - Done when: Written, not run. Every scenario of the spec is one named test

- [ ] **P17-T041** Reading the whole part against the spec, the inventory and today's screens in `src/Admin`; fixing what is missing
  - Files: The files above
  - Lines: FR-037; FR-038
  - Waits for: P02-T001 to T011; P03-T010, T012, T019; P17-T001 to T040
  - Done when: Every command, button, alert, old name and text of the spec is found in the code; all rows of the plan's table "Limits and faults" are handled

## Order

1. P17-T001 to T011: one person, or T001 to T003 and T009 side by side first.
2. Then side by side: the card (T012 to T015), the commands (T016 to T031) and the alerts (T032 to T038).
3. T039 can start after T004. T040 and T041 are last.
