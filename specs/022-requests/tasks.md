# Tasks: P22 Requests and Newsletter

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/`. "Waits for" follows [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". `[P]` can run side by side with every other `[P]` task whose waits are done. Tests are written next to the code and not run. An `index.ts` is made by the first task that names it; a following task of this part adds only its own line to it.

## Group A: Taking a request

- [x] **P22-T001 [P] The judge**
  - Files: `apps/medusa/src/workflows/requests/judge.ts`, `apps/medusa/src/api/store/shop/requests/challenge/route.ts`, `apps/medusa/src/api/store/shop/requests/start/route.ts`, `apps/web/src/app/api/requests/challenge/route.ts`, `apps/web/src/app/api/requests/start/route.ts`
  - Does: the table "Judge", making and checking a challenge with `altcha-lib`, a proof that counts once, the noted start for browsers without scripts
  - Lines: `FR-056`; `doubtful`
  - Waits for: P02-T001 to T011; P03-T005, T010
  - Done when: each row of the table gives its box, and the answers of both site routes are never cached
  - Tests: `judge.test.ts`: trap, good proof, 2 seconds old, older than 24 hours, used twice, wrong signature, no proof with and without a start, each kind of link, Redis silent
- [x] **P22-T002 [P] Repeated requests**
  - Files: `apps/medusa/src/workflows/requests/repeat.ts`
  - Does: the key of a sender and the table "Repeated"
  - Lines: `a repeated request is kept once`
  - Waits for: P02-T001 to T011; P03-T005, T010
  - Done when: every row of the table holds
  - Tests: `repeat.test.ts`: same answers after 23 and 25 hours, other answers, phone in three ways of writing, email in capitals, spam, trash, doubtful, newsletter after a year
- [x] **P22-T003 Take a request**
  - Files: `apps/medusa/src/workflows/requests/take-request.ts`, `apps/medusa/src/workflows/requests/mails.ts`, `apps/medusa/src/api/store/shop/requests/route.ts`, `apps/medusa/src/api/store/shop/newsletter/route.ts`, `apps/medusa/src/api/rules/requests.ts`
  - Does: the eight steps of the plan with lock and undo, the four mails with their limits, the alert `request_new`, the event `shop.request.received`, the rules for every address of this part
  - Lines: `FR-056`; `inbox`; `a repeated request is kept once`
  - Waits for: P02-T001 to T011; P03-T005, T010; P04-T002; P20-T001; P22-T001, T002
  - Done when: spam and repeats send nothing and raise no alert, one request gives one mail to the shop and never a second one through the alert, a reached limit leaves a line and keeps the request, and two equal requests at once give one row
  - Tests: `take-request.test.ts`, `mails.test.ts`: every field check, every box, every limit, limit without counter, ten equal requests at once

## Group B: Forms on the site

- [x] **P22-T004 [P] The form**
  - Files: `apps/web/src/features/requests/request-form.tsx`, `request-field.tsx`, `request-thanks.tsx`, `spam-check.tsx`, `send-request.ts`, `texts.ts`, `index.ts` in the same folder
  - Does: the three forms from the shared list, with shadcn Field, Input, Textarea, Calendar and Button; mistakes per field and focus on the first; thanks with drawing; works without scripts; the wait of 3.6 seconds; a second press on the same spot does nothing (`press-guard.ts` of P05-T004); the calls for `generate_lead` and `form_error` with `form_id` and `form_name`
  - Lines: `FR-056`
  - Waits for: P02-T001 to T011; P03-T005, T010; P05-T006; P06-T016; P22-T003; P26-T001
  - Done when: all texts of the plan are there, nothing typed is lost after a mistake or a fault, and the form can be used with the keyboard and a screen reader
  - Tests: `request-form.test.tsx`, `send-request.test.ts`: each text, a silent Medusa, a double click, sent one second after the first focus, a proof that never comes, no answer within 30 seconds; `request-field.test.tsx`: typed date, today, 31 April, choosing by keyboard, focus after a mistake opens nothing
- [x] **P22-T005 [P] Newsletter form and start box**
  - Files: `apps/web/src/features/requests/newsletter-form.tsx`, `apps/web/src/features/requests/request-start.tsx`
  - Does: the form in one line for P05's place `newsletterForm`, with its own states; date and number of people that move to the catering form and give the focus to the first field on a computer
  - Lines: `FR-056`
  - Waits for: P02-T001 to T011; P03-T005, T010; P22-T004
  - Done when: the footer shows the form through the place, and the start box fills both fields and scrolls to the form, without movement for who asked for less
  - Tests: `newsletter-form.test.tsx`, `request-start.test.tsx`
- [x] **P22-T006 [P] Page block "Formulier"**
  - Files: `apps/web/src/blocks/form/config.ts`, `apps/web/src/blocks/form/form.tsx`, `apps/web/src/blocks/form/portions.tsx`
  - Does: gets `{ block, page, place }`; the fields Anker, Titel, Tekst, Formulier, and under "Hoeveel eten": Titel, at most three "Gerechten met advies" with Naam, Advies and Foto van gerecht, and Artikel uit de kennisbank. The fields go through `forPages` of P23-T038
  - Lines: `Form`
  - Waits for: P02-T001 to T011; P03-T005, T010; P06-T011; P22-T004
  - Done when: a dish that is gone leaves its place out, no dishes leave the part out, and the link has the title of the article
  - Tests: `form-block.test.tsx`

## Group C: Handling by staff

- [x] **P22-T007 [P] Reading**
  - Files: `apps/medusa/src/workflows/requests/read-requests.ts`, `apps/medusa/src/api/admin/shop/requests/route.ts`
  - Does: the six views with their numbers, unread count, filters on form and period, words, pages of 20, one request with its history
  - Lines: `Read and unread with a count`; `inbox`; `doubtful`; `spam and trash`; `search`; `filter by form and period`
  - Waits for: P02-T001 to T011; P03-T005, T010; P22-T003
  - Done when: one function serves dashboard, Telegram and command, and a phone number is found in every way of writing
  - Tests: `read-requests.test.ts`: each view, each number, each filter together with words, a word with `%` and `_`, old answers with their old names
- [x] **P22-T008 Handling**
  - Files: `apps/medusa/src/workflows/requests/handle-request.ts`, `apps/medusa/src/api/admin/shop/requests/[id]/route.ts`, `apps/medusa/src/api/admin/shop/requests/[id]/read/route.ts`, `apps/medusa/src/api/admin/shop/requests/many/route.ts`
  - Does: the ten actions with lock, revision, confirmation, history and action log; marking as read on opening; many at once, each on its own, with the ones that were skipped
  - Lines: `Change a form request`; `restore and delete for good`; `assign`; `unassign`; `close and reopen`; `bulk changes`; `Read and unread with a count`
  - Waits for: P02-T001 to T011; P03-T005, T010; P22-T007, T011
  - Done when: the table "Handling" holds for each box, staff are refused and logged, and an approved newsletter request starts its signup
  - Tests: `handle-request.test.ts`: every action in every box, old revision, two people at once, removed member of staff, confirmation used twice
- [x] **P22-T009 The page "Aanvragen"**
  - Files: `apps/medusa/src/admin/routes/aanvragen/page.tsx`, `apps/medusa/src/admin/routes/aanvragen/[id]/page.tsx`, `apps/medusa/src/admin/routes/aanvragen/parts/table.tsx`, `apps/medusa/src/admin/routes/aanvragen/parts/actions.tsx`, `apps/medusa/src/admin/i18n/requests.ts`
  - Does: tabs, table, filters in the address, command bar, one request with answers and history, buttons to mail and call, live updates, all in Dutch with Medusa's own components
  - Lines: `Read and unread with a count`; `inbox`; `doubtful`; `spam and trash`; `restore and delete for good`; `assign`; `unassign`; `close and reopen`; `search`; `filter by form and period`; `bulk changes`
  - Waits for: P02-T001 to T011; P03-T005, T010, T013; P22-T008
  - Done when: every row of "The page Aanvragen" can be seen with invented requests, and staff see no owner's button
  - Tests: `table.test.tsx`, `actions.test.tsx`: which button in which view, for both roles

## Group D: Newsletter

- [x] **P22-T010 [P] Brevo client**
  - Files: `apps/medusa/src/lib/brevo/client.ts`, `apps/medusa/src/lib/brevo/answers.ts`
  - Does: one thin layer over `@getbrevo/brevo` with key and list from the settings, 5 seconds at most per call, each answer as accepted, invited, try again or refused, and nothing wherever `mayLeave` says no; the local shop asks the pretend Brevo of `infra/local/outside`
  - Lines: `Newsletter signups that still have to be sent on`
  - Waits for: P02-T001 to T011; P03-T005, T010
  - Done when: no other file imports Brevo's package, and nothing leaves the computer outside live
  - Tests: `answers.test.ts`: no answer, 201, 400, 404, 408, 429 with a waiting time, 500
- [x] **P22-T011 Signing up**
  - Files: `apps/medusa/src/workflows/newsletter/states.ts`, `apps/medusa/src/workflows/newsletter/signup.ts`, `apps/medusa/src/workflows/newsletter/send-signup.ts`, `apps/medusa/src/jobs/newsletter-signups.ts`
  - Does: the table of states, the five steps, the waiting times, the job of 50 at a time, and finding a request that never got its signup
  - Lines: `Newsletter signups that still have to be sent on`; `FR-056`
  - Waits for: P02-T001 to T011; P03-T005, T010; P04-T007; P22-T003, T010
  - Done when: a full day uses no attempt, a changed list ends as failed, and a repeated start sends one mail
  - Tests: `states.test.ts`, `send-signup.test.ts`: every row of both tables, a crash in `processing`, 101 signups on one day
- [x] **P22-T012 The link and its page**
  - Files: `apps/medusa/src/workflows/newsletter/confirm-signup.ts`, `apps/medusa/src/api/store/shop/newsletter/confirm/route.ts`, `apps/web/src/app/(site)/nieuwsbrief/bevestigd/page.tsx`, `apps/web/src/features/requests/newsletter-result.tsx`
  - Does: checks the code, puts the address on the list, switches the account on, and shows one of the three results with P05's notice page
  - Lines: `FR-056`; `Newsletter signups that still have to be sent on`
  - Waits for: P02-T001 to T011; P03-T005, T010; P22-T004, T011
  - Done when: a second click gives the same result, a code from an old mail works, and the page is not cached, not indexed and not measured
  - Tests: `confirm-signup.test.ts`, `newsletter-result.test.tsx`
- [x] **P22-T013 Account and unsubscribing**
  - Files: `apps/medusa/src/workflows/newsletter/set-newsletter.ts`, `apps/medusa/src/workflows/newsletter/opt-out.ts`, `apps/medusa/src/api/wp-json/mino/v1/newsletter/brevo/route.ts`
  - Does: on and off from the account with the four answers, a row in `outside_copy` when Brevo does not take an opt-out, and Brevo's messages with secret, size and number of events
  - Lines: `FR-056`
  - Waits for: P02-T001 to T011; P03-T005, T010; P14-T011; P22-T012
  - Done when: off counts in the shop at once, also when Brevo is silent, and an event sent twice changes nothing the second time
  - Tests: `set-newsletter.test.ts`, `opt-out.test.ts`: confirmed and unconfirmed address, unsubscribed at Brevo before, wrong secret, 501 events, storage fault
- [x] **P22-T014 [P] After a pickup**
  - Files: `apps/medusa/src/workflows/newsletter/update-contact.ts`, `apps/medusa/src/subscribers/brevo/picked-up.ts`, `apps/medusa/src/outside-copies/brevo.ts`
  - Does: sends the three values, only with consent, once per state; the sender for the job `outside-copies` with its waiting times and 7 days, for a contact and for an opt-out, finding pickups without a row through `findMissing` of `defineOutsideCopy`, and the alert `opt_out_failed` at the end
  - Lines: `Brevo contact updated after a pickup, with consent`; `FR-056`
  - Waits for: P02-T001 to T011, T051; P03-T005, T010; P04-T009; P22-T010
  - Done when: a guest, a customer without consent and an unknown address send nothing or end well, and several orders handed over at once give one call per customer
  - Tests: `update-contact.test.ts`, `brevo.test.ts` next to the sender: each waiting time, 7 days, an opt-out before an update
- [x] **P22-T015 [P] The template at Brevo**
  - Files: `apps/medusa/src/workflows/newsletter/prepare-template.ts`
  - Does: finds, makes or changes the double sign-up template from P20's file, checks it and stores its number in `newsletter.brevoTemplateId`
  - Lines: `Newsletter signups that still have to be sent on`
  - Waits for: P02-T001 to T011; P03-T005, T010; P20-T010; P22-T010
  - Done when: a second start changes the same template, and a template Brevo does not accept gives a clear error
  - Tests: `prepare-template.test.ts`

## Group E: A person's data, and the flows

- [x] **P22-T016 [P] A person's requests**
  - Files: `apps/medusa/src/workflows/requests/person-requests.ts`, `apps/medusa/src/workflows/newsletter/forget-contact.ts`
  - Does: finds, gives and erases requests by email address or phone number, cancels signups and removes the contact at Brevo, as steps for P21's workflows
  - Lines: `FR-056`
  - Waits for: P02-T001 to T011; P03-T005, T010; P22-T010
  - Done when: a catering request without an email address is found by phone, and a Brevo that refuses is reported to the caller instead of hidden
  - Tests: `person-requests.test.ts`, `forget-contact.test.ts`
- [x] **P22-T017 Browser tests**
  - Files: `tests/e2e/requests/forms.spec.ts`, `tests/e2e/requests/newsletter.spec.ts`, `tests/e2e/requests/staff.spec.ts`
  - Does: every scenario of the spec that a person can see, on phone and computer, with and without scripts, with the pretend Brevo
  - Lines: `FR-056`; `Change a form request`; `Form`
  - Waits for: P01-T018; P02-T001 to T011; P03-T005, T010; P22-T005, T006, T009, T013
  - Done when: each scenario under 1 to 6 has a test with its number in the name

## Side by side

| Agent | Tasks |
| --- | --- |
| First, side by side | T001, T002, T010 |
| After T003 | T004, T007 and T011 side by side |
| After T010 | T014, T015, T016 side by side |
| After T004 | T005, T006 side by side; T012 also needs T011 |
| Last | T008, T009, T013, T017 |
