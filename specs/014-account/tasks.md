# Tasks: P14 Account

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/`. Medusa files are under `apps/medusa/src/`, web files under `apps/web/src/`. `[P]` means: can run side by side with the other `[P]` tasks whose waits are met. Nobody runs a test, lint, format, type check or build. G1 to G9 are the contract points in [plan.md](plan.md): a task that names one starts when the contract has it.

All tasks wait for the merged parts P02, P03, P04, P05 and P06. "Waits for" names only what comes on top of that.

## Medusa: signing in

- [ ] **P14-T001** [P] Make the provider for passwords of the old shop, with its unit tests.
  - Files: `apps/medusa/src/modules/old-password/index.ts`, `service.ts`, `wordpress-hash.ts`, `wordpress-hash.test.ts`
  - Holds: `authenticate` for the kind `$wp`, with `bcryptjs`; spaces at both ends taken off first; equal time for an unknown address; `register` and `validateCallback` refuse
  - Lines: Passwords
  - Waits for: nothing
  - Done when: the tests hold invented hashes with a right, a wrong, a long password and one with accents, and any other kind of hash is refused
- [ ] **P14-T002** [P] Make the provider that finds or makes the identity of an address.
  - Files: `apps/medusa/src/modules/sign-in-link/index.ts`, `service.ts`, `service.test.ts`
  - Holds: `register` finds or makes; `authenticate` and `validateCallback` always refuse
  - Lines: FR-028
  - Waits for: nothing
  - Done when: nobody can sign in with this provider through one of Medusa's own addresses
- [ ] **P14-T003** Make the one end of every way to sign in, with its tests.
  - Files: `apps/medusa/src/workflows/account/finish-sign-in.ts`, `customer-token.ts`, `email-address.ts`, `finish-sign-in.test.ts`, `customer-token.test.ts`
  - Holds: the six steps of the plan; the lock on the address; new account with `createCustomerAccountWorkflow` and the limit "Register ip"; `customer_profile`; the token for 2 or 14 days, and nothing else that gives one; addresses in small letters, at most 100 characters; `endSessions(customer)` for this part and P21; events `login` and `sign_up` for the site
  - Lines: FR-028
  - Waits for: P14-T002, G1, G3, G5
  - Done when: each step has a test, also two first sign-ins of one address at the same moment, which give one account
- [ ] **P14-T004** [P] Make the links that work once, with their tests.
  - Files: `apps/medusa/src/workflows/account/one-time-links.ts`, `one-time-links.test.ts`
  - Holds: making, looking and using a row in `one_time_link`; time per kind (sign in 15 minutes, new address 1 hour, undo 7 days, password 24 hours); hash with the old name of the parameter in front, so moved undo links keep working; using is one update that one request wins; answers `link_used`, `link_expired`, unknown
  - Lines: FR-028
  - Waits for: G7, G8
  - Done when: ten uses at once give one success, and looking never uses a link
- [ ] **P14-T005** Make the sign-in link: asking, looking and using.
  - Files: `apps/medusa/src/workflows/account/ask-sign-in-link.ts`, `use-sign-in-link.ts`, `sign-in-link.test.ts`, `apps/medusa/src/api/store/shop/account/link/route.ts`, `link/look/route.ts`, `link/use/route.ts`
  - Holds: the same answer for every address; the limits by address, by visitor per hour and per day, and the total of mails; the mail through `queueMessage`, sent after the answer, with the kinds `sign_in_link`, `sign_in_link_new` and `sign_in_link_staff` of P20; the place to return to from the fixed list
  - Lines: FR-028
  - Waits for: P14-T003, P14-T004
  - Done when: scenarios 1.1 to 1.3 have tests, and an unknown address gives no other answer or time
- [ ] **P14-T006** Make signing in with a password.
  - Files: `apps/medusa/src/workflows/account/sign-in-with-password.ts`, `sign-in-with-password.test.ts`, `apps/medusa/src/api/store/shop/account/sign-in/route.ts`
  - Holds: first `emailpass`, then `old-password`; after a good old password the new hash is saved and the old identity removed, in one workflow with undo; the two limits count only wrong tries, once per try; spaces at both ends of a password are taken off here and when a password is chosen, as WordPress does, so an old habit keeps working
  - Lines: Passwords, FR-028
  - Waits for: P14-T001, P14-T003
  - Done when: scenarios 1.4 and 1.5 have tests, and a crash after saving the new hash leaves an account that opens with the same password
- [ ] **P14-T007** Make signing in with Google, connecting and disconnecting.
  - Files: `apps/medusa/src/workflows/account/google.ts`, `google.test.ts`, `apps/medusa/src/api/store/shop/account/google/start/route.ts`, `google/finish/route.ts`, `google/disconnect/route.ts`
  - Holds: Medusa's provider and `validateAuthCallbackWorkflow`; the purpose (sign in or connect) stays with the state; our own fixed return address; the rules for a confirmed and an unconfirmed address; a Google account of somebody else is refused; the limit; every fault as one of our codes
  - Lines: FR-028
  - Waits for: P14-T003, G7
  - Done when: scenarios 1.6 to 1.9 and each refusal have tests
- [ ] **P14-T008** Make choosing, forgetting and changing a password.
  - Files: `apps/medusa/src/workflows/account/passwords.ts`, `passwords.test.ts`, `apps/medusa/src/api/store/shop/account/password/route.ts`, `password/set/route.ts`, `password/change/route.ts`
  - Holds: one link for "forgotten" and "first password"; making the `emailpass` identity when there is none, and removing the old one; at least 8 characters; the current password for a change; `sessions_valid_after` set to now, and a new token for this device; the mail "Wachtwoord gewijzigd"
  - Lines: FR-028, Passwords
  - Waits for: P14-T001, P14-T003, P14-T004
  - Done when: the scenarios of story 2 have tests for a customer with a new password, an old one and none
- [ ] **P14-T009** Make changing the email address, with undo.
  - Files: `apps/medusa/src/workflows/account/email-change.ts`, `email-undo.ts`, `email-change.test.ts`, `email-undo.test.ts`, `apps/medusa/src/api/store/shop/account/email/route.ts`, `email/confirm/route.ts`, `email/undo/route.ts`
  - Holds: current password when there is one; first the mail to the old address, then the one to the new; customer, `emailpass`, `sign-in-link` identity and confirmed address change together; only the newest request counts; undo ends open links made since, signs out everywhere, removes the password and Google, and gives a link for a new password; the alert when it cannot be put back
  - Lines: FR-028
  - Waits for: P14-T003, P14-T004, P14-T008, G5
  - Done when: the six scenarios of story 3 have tests
- [ ] **P14-T010** Write the rules for the addresses of this part.
  - Files: `apps/medusa/src/api/rules/account.ts` (made empty by P03), `account.test.ts`
  - Holds: per address: method, whether it needs `requireCustomer`, and its limit by name from `packages/shared`
  - Lines: FR-028, FR-029
  - Waits for: G1, G3
  - Done when: every route file of this part has a rule, and a route without one stays closed

## Medusa: the account

- [ ] **P14-T011** [P] Give the data for the overview, details, orders and points.
  - Files: `apps/medusa/src/workflows/account/read-account.ts`, `read-orders.ts`, `read-points.ts`, `read-orders.test.ts`, `read-points.test.ts`, `save-details.ts`, `apps/medusa/src/api/store/shop/me/route.ts`, `me/orders/route.ts`, `me/points/route.ts`
  - Holds: next pickup with 4 hours of patience; last 3 orders; search on number or dish; four kinds with the states of `ORDER_STEPS`; open orders first; pages of 10; balance, pending, history, next expiry, goal from the settings; saving names and display name; only rows of the signed-in customer
  - Lines: FR-029
  - Waits for: G3
  - Done when: the tests show that another customer's order never comes back, for a list, a search and a number
- [ ] **P14-T012** [P] Save the choice of messages and the preferred time.
  - Files: `apps/medusa/src/workflows/account/save-messages.ts`, `save-pickup-time.ts`, `save-messages.test.ts`, `save-pickup-time.test.ts`, `apps/medusa/src/api/store/shop/me/messages/route.ts`, `me/pickup-time/route.ts`
  - Holds: reminder and review requests in `message_refusal`; the newsletter through `set-newsletter` of P22 with its answers `on`, `invited`, `busy` and `failed`; times from the first opening to the last closing of the week in steps of the setting; a time that is no longer offered becomes "Geen voorkeur"; the value for `PickupDay` of the checkout
  - Lines: Preferred pickup time in the account, chosen beforehand at the checkout; FR-029
  - Waits for: G3, G6
  - Done when: scenario 6.5 has a test up to the value the checkout gets, and a refusal by a stop link shows as off here
- [ ] **P14-T013** [P] Add earlier guest orders.
  - Files: `apps/medusa/src/workflows/account/claim-orders.ts`, `claim-orders.test.ts`, `apps/medusa/src/api/store/shop/me/claim/route.ts`
  - Holds: only with a confirmed address, otherwise the mail `email_confirm`; orders without an account and with that address; lock per order, then the points of the customer; points of picked up orders final and of open ones pending, through module `points`, each once by its key; the three numbers of the answer
  - Lines: FR-029
  - Waits for: G3, G5
  - Done when: the scenarios of story 5 have tests, also twice at the same moment
- [ ] **P14-T014** [P] Order again.
  - Files: `apps/medusa/src/workflows/account/order-again.ts`, `order-again.test.ts`, `apps/medusa/src/api/store/shop/orders/[id]/again/route.ts`
  - Holds: key of the order or its signed-in owner; `add-dish` and `add-package` as steps under one lock on the cart; today's prices; amounts as before; a package that is not possible as separate dishes; every reason as a `ShopProblem`; the mark that gives the order its origin `reorder_link` for 2 hours; both limits
  - Lines: FR-029
  - Waits for: G2
  - Done when: each row of the table "Ordering again" has a test
- [ ] **P14-T015** [P] Find an address by postcode.
  - Files: `apps/medusa/src/lib/postcode/client.ts`, `schemas.ts`, `client.test.ts`, `apps/medusa/src/api/store/shop/postcode/route.ts`
  - Holds: postcode, number and addition; stops after 5 seconds; kept 30 days in Redis; key and secret from the settings, never in a log; answers for a wrong postcode, no number, not found and not working
  - Lines: Address by postcode
  - Waits for: G7
  - Done when: each answer has a test with an invented reply, and without a key the form still works
- [ ] **P14-T016** [P] Take a request for a copy or for removing.
  - Files: `apps/medusa/src/workflows/account/privacy-request.ts`, `privacy-request.test.ts`, `apps/medusa/src/api/store/shop/privacy/route.ts`, `privacy/confirm/route.ts`
  - Holds: row in `privacy_request`; confirming by a link; then P21's workflow takes over; waiting for open orders is shown
  - Lines: FR-029
  - Waits for: P14-T004, G6
  - Done when: nothing starts before the link is confirmed, and a second request for the same thing gives the first one

## Site: signing in

- [ ] **P14-T017** [P] Build the frame of the account.
  - Files: `apps/web/src/features/account/frame/account-frame.tsx`, `account-navigation.tsx`, `account-navigation-marker.tsx`, `order-title.tsx`, `header-account.tsx`, `apps/web/src/app/(site)/account/layout.tsx`, `apps/web/src/app/(site)/account/[...missing]/page.tsx`
  - Holds: row of five links and three tabs with `aria-current`; tone and drawing per page; "Uitloggen"; the account in the header for the place `account` of P05, which shows "Account" or "Inloggen" after the page is there; text for an unknown page
  - Lines: FR-029
  - Waits for: nothing
  - Done when: the frame looks like today's on a phone and a computer, and works with the keyboard and at 320 pixels
- [ ] **P14-T018** Build the sign-in card and page.
  - Files: `apps/web/src/features/account/sign-in/sign-in-card.tsx`, `password-part.tsx`, `mail-sent.tsx`, `benefits.tsx`, `actions.ts`, `schema.ts`, `sign-in.test.tsx`, `apps/web/src/components/problem-text/account.ts`, `account.test.ts`, `apps/web/src/app/(site)/account/page.tsx`
  - Holds: blocks `login-05` and `login-01` as in the plan; opening the password part by itself for a password manager; focus to the right field; every text of the spec; `SignInCard` with a place to return to, for the checkout; signing out, which clears the cookie; the Dutch text of every code for accounts, with a test that goes through all codes
  - Lines: FR-028
  - Waits for: P14-T005, P14-T006, P14-T017, G7
  - Done when: every state of the table "Sign in" can be seen, and nothing typed is lost after a refusal
- [ ] **P14-T019** Build the page after a link.
  - Files: `apps/web/src/features/account/link/link-page.tsx`, `link-cookie.ts`, `actions.ts`, `link-cookie.test.ts`, `apps/web/src/app/(site)/account/link/page.tsx`, `apps/web/src/app/(site)/account/link/open/route.ts`
  - Holds: the code from the address into a cookie and on to a clean address; `no-referrer`, no cache; one page for the kinds sign in, new account, new address, undo and privacy; block `signup-01` for a new account
  - Lines: FR-028
  - Waits for: P14-T005, P14-T009, P14-T016, P14-T017, G4
  - Done when: every row of the table "After a link" can be seen, and opening the link twice without pressing changes nothing
- [ ] **P14-T020** Build the pages for a password.
  - Files: `apps/web/src/features/account/password/ask-password.tsx`, `new-password.tsx`, `actions.ts`, `schema.ts`, `apps/web/src/app/(site)/account/lost-password/page.tsx`
  - Lines: FR-028
  - Waits for: P14-T008, P14-T017, G4
  - Done when: an old link from WordPress shows the form with the reason, and a password manager offers to save the new password with the right address
- [ ] **P14-T021** Build going to Google and coming back.
  - Files: `apps/web/src/features/account/google/google-button.tsx`, `actions.ts`, `state-cookie.ts`, `state-cookie.test.ts`, `apps/web/src/app/(site)/account/google/route.ts`
  - Holds: Google's own rules for the look of the button in our style; the state in an `HttpOnly` cookie for 20 minutes, compared at return; no measuring on this address; back to the right page with the text
  - Lines: FR-028
  - Waits for: P14-T007, P14-T018, G4
  - Done when: a return without the cookie signs nobody in, and stopping at Google gives the text
- [ ] **P14-T022** Write the browser tests for signing in.
  - Files: `tests/browser/account/sign-in.spec.ts`, `password.spec.ts`, `email-change.spec.ts`, `account-page.ts`
  - Holds: stories 1, 2 and 3 except the parts at Google itself; keyboard only once; two browsers for "signed out everywhere"
  - Lines: FR-028, Passwords
  - Waits for: P14-T018, P14-T019, P14-T020, P14-T027
  - Done when: each scenario of the three stories is a named test or a unit test named in the file

## Site: the account

- [ ] **P14-T023** [P] Build the overview.
  - Files: `apps/web/src/features/account/overview/overview.tsx`, `next-pickup.tsx`, `tiles.tsx`, `recent-orders.tsx`, `claim-orders.tsx`, `points-pizza.tsx`, `actions.ts`
  - Lines: FR-029
  - Waits for: P14-T011, P14-T013, P14-T017
  - Done when: the five first cards, the block for guest orders and the state "not confirmed" can be seen
- [ ] **P14-T024** [P] Build the list of orders and one order.
  - Files: `apps/web/src/features/account/orders/order-list.tsx`, `order-card.tsx`, `order-page.tsx`, `apps/web/src/app/(site)/account/bestellingen/page.tsx`, `apps/web/src/app/(site)/account/bestelgegevens/[number]/page.tsx`
  - Holds: state, text, buttons, lines and amounts from `features/order` (P13); slots for the receipt (P18) and a review (P11)
  - Lines: FR-029
  - Waits for: P14-T011, P14-T017, P14-T030, P13-T013
  - Done when: an order in each state shows the same text and buttons as the private page, and another person's number gives "Bestelling niet gevonden"
- [ ] **P14-T025** [P] Build the points page.
  - Files: `apps/web/src/features/account/points/points-page.tsx`, `points-table.tsx`, `rules.ts`, `rules.test.ts`, `apps/web/src/app/(site)/account/loyaliteit/page.tsx`
  - Holds: the sentences made from the settings, for each kind of maximum and expiry; table that becomes cards on a phone and keeps its headings for a screen reader
  - Lines: FR-029
  - Waits for: P14-T011, P14-T023
  - Done when: `rules.test.ts` has every combination of the settings, and the states none, negative and off can be seen
- [ ] **P14-T026** [P] Build the page of saved dishes.
  - Files: `apps/web/src/features/account/saved/saved-page.tsx`, `apps/web/src/app/(site)/account/verlanglijst/page.tsx`
  - Holds: tiles and heart from `features/menu` (P11); removing with undo in the same place; the last one removed shows the empty state
  - Lines: FR-029
  - Waits for: P14-T017
  - Done when: search, kind and page work together and stay after a reload
- [ ] **P14-T027** Build the details page.
  - Files: `apps/web/src/features/account/details/details-form.tsx`, `password-form.tsx`, `google-connection.tsx`, `actions.ts`, `schema.ts`, `apps/web/src/app/(site)/account/bewerken/page.tsx`
  - Holds: the parts of the table "Details"; the sign of the owner of the form; keeping what was typed
  - Lines: FR-028, FR-029
  - Waits for: P14-T007, P14-T008, P14-T009, P14-T011, P14-T017, P14-T028
  - Done when: each error stands under its own field, is read by a screen reader, and nothing typed is lost
- [ ] **P14-T028** [P] Build the addresses.
  - Files: `apps/web/src/features/account/addresses/address-form.tsx`, `address-fields.tsx`, `address-card.tsx`, `street-number.ts`, `street-number.test.ts`, `actions.ts`, `schema.ts`, `apps/web/src/app/(site)/account/adres/page.tsx`
  - Holds: ID, label, first and last name, company, postcode, street, house number, place, phone and default, kept in Medusa's own address fields; searching by postcode; splitting a street that the browser filled in; removing with the question in the card
  - Lines: Address of a customer; Address by postcode; FR-029
  - Waits for: P14-T015, P14-T017
  - Done when: scenarios 6.1 to 6.4 are tests or can be seen, and the form works when the search is down
- [ ] **P14-T029** Build the preferences.
  - Files: `apps/web/src/features/account/preferences/preferences-page.tsx`, `messages.tsx`, `pickup-time.tsx`, `actions.ts`, `apps/web/src/app/(site)/account/voorkeuren/page.tsx`
  - Holds: allergens from `features/dish` (P11) with their consent; the three switches; the preferred time
  - Lines: Preferred pickup time in the account, chosen beforehand at the checkout; FR-029
  - Waits for: P14-T012, P14-T017
  - Done when: every answer of the newsletter can be seen, and the choices are right after a reload
- [ ] **P14-T030** [P] Build ordering again on the site.
  - Files: `apps/web/src/features/order-again/order-again-button.tsx`, `index.ts`, `actions.ts`, `result-messages.ts`, `result-messages.test.ts`, `apps/web/src/app/(site)/account/opnieuw/route.ts`
  - Holds: the button for the account and the private page; the address for mails, new and old; the messages stay until they are closed; then the cart
  - Lines: FR-029
  - Waits for: P14-T014, G4
  - Done when: each row of the table "Ordering again" has its text in the test, with links to dish and package
- [ ] **P14-T031** [P] Build asking a copy and removing the account.
  - Files: `apps/web/src/features/account/privacy/own-data.tsx`, `actions.ts`
  - Holds: Alert Dialog before asking to remove, with what stays and why; "Er loopt nog een bestelling. We verwijderen je account zodra die klaar is."
  - Lines: FR-029
  - Waits for: P14-T016, P14-T017
  - Done when: both requests show that a mail is on its way, and the details page has a place for this part
- [ ] **P14-T032** Make the page block and the door of this feature.
  - Files: `apps/web/src/blocks/account-dashboard/config.ts`, `AccountDashboard.tsx`, `apps/web/src/features/account/index.ts`
  - Holds: the page `account` of Payload gives the block; fields Heading and Intro tekst; the block only places the feature; `index.ts` gives `AccountFrame`, `SignInCard`, `HeaderAccount` and `accountAddress`
  - Lines: Account dashboard
  - Waits for: P14-T018, P14-T023, P14-T030
  - Done when: the block shows both fields when filled in and today's title when empty, and no other part imports a file behind `index.ts`
- [ ] **P14-T033** Write the browser tests for the account.
  - Files: `tests/browser/account/orders.spec.ts`, `claim.spec.ts`, `details.spec.ts`, `addresses.spec.ts`, `preferences.spec.ts`, `points-and-saved.spec.ts`, `own-data.spec.ts`
  - Holds: stories 4 to 8, on phone and computer; a list with the keyboard only; text twice as large
  - Lines: FR-029; Address of a customer; Address by postcode; Account dashboard; Preferred pickup time in the account, chosen beforehand at the checkout
  - Waits for: P14-T022, P14-T024, P14-T025, P14-T026, P14-T027, P14-T028, P14-T029, P14-T031, P14-T032
  - Done when: each scenario of stories 4 to 8 is a named test or a unit test named in the file

## Side by side

| Group | Tasks |
| --- | --- |
| Start at once | T001, T002, T017 |
| When the contract has their points | T004, T010, T011, T012, T013, T014, T015 |
| After T004 | T016 |
| After T003 and T004 | T005, T006, T007 and T008 next to each other, then T009 |
| Site, after the frame | T023, T026, T028, T029, T030, T031 next to each other, each when its Medusa task is there; T024 after T030 and P13-T013, T025 after T023 |
| Site, signing in | T018 after T005 and T006; T019 and T020 next to it; T021 after T018 |
| Last | T027 and T032, then T022 and T033 |

Two people fit well: one for "Medusa", one for "Site".
