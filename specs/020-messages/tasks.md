# Tasks P20: Mail and SMS Texts

**Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md) | All paths are under `shop/`

Tests are written with the code and not run (C6, C7). "Waits for" follows [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits". `[P]`: can run side by side with other `[P]` tasks whose "waits for" is done. "Every row of table X" means every name in that table of the plan, each with its kind, receiver, moment, conditions, key, blocks and start value. Lines are written as in [coverage.md](../001-nextjs-shop/coverage.md).

## Order

| Group | Tasks |
| --- | --- |
| First | T001 |
| Side by side after T001 | T002, T011, T016 |
| Side by side after T002 | T003, T007, T008, T010 |
| Side by side after T003 | T004, T005, T006, T009, T013 |
| After their mails, side by side | T014 (T010), T015 (T004, T005, T006, T011), T017 (T009), then T012 (T005, T014) |
| Then | T018 |
| Last, in this order | T019 (also after T012, T014, T015, T016), T020 |

## Tasks

- [ ] **P20-T001 All kinds, their values and invented data**
  - Files: `packages/emails/src/messages/index.ts`, one file per kind under `messages/orders/`, `customers/`, `shop/`, `staff/`, `sms/` with kind, schema, group, label, start value and `isStillUseful`; `packages/emails/src/samples/`; `apps/medusa/src/api/rules/messages.ts`
  - Does: the rows of `ADMIN_RULES` for every address of this part, also the stop links, the stock alerts and the mailbox, so that no address of T008, T013 and T014 stays closed; every value of `MessageKind`, and every mail in the table "Alerts to staff" of the contract, with the content of the plan's tables A to H and SMS, so that other parts can queue at once. The lead merges this task before the others
  - Lines: FR-062
  - Waits for: P03-T005; P04-T001
  - Done when: every address of this part has its rule; the registry holds every kind of the plan, each start value equals the plan, and each kind has invented data
  - Tests: `messages/index.test.ts`: the list of kinds, their switches and the invented data are complete and equal

- [ ] **P20-T002 Layout and blocks**
  - Files: `packages/emails/src/layout/tailwind.tsx`, `layout.tsx`, `blocks.tsx`, `packages/emails/src/lib/dutch.ts`
  - Does: react-email's `Tailwind` with `pixelBasedPreset` and the theme of `packages/theme` as the one wrapper; no colour is written in a mail itself; today's look (`views/emails/layout.twig` and `parts/`) with react-email: head, foot, all blocks of the plan except the order, light and dark, Outlook, small screens of at most 480 pixels, plain text, preview line
  - Lines: FR-062
  - Waits for: P04-T001; P05-T001; P20-T001
  - Done when: one example with every block stands next to today's mail and looks the same on a phone and a computer, and its plain text reads well
  - Tests: `layout.test.ts`: no class or CSS variable is left in the finished mail, no red, contrast, an alternative text for each photo, plain text has every link

- [ ] **P20-T003 [P] The order in a mail**
  - Files: `packages/emails/src/lib/order-content.ts`, `packages/emails/src/layout/order.tsx`
  - Does: block O from `OrderForStaff` or `OrderView`: card, facts, dishes with choices, packages with savings, refunded amounts, deposit, discounts, points, totals with "Te betalen bij afhalen", customer's note, the confirmation text of a dish; the extra facts, product numbers and the link to the dashboard for the shop
  - Lines: FR-062
  - Waits for: P04-T001; P20-T002
  - Done when: every field of today's `OrderEmailField` and every total of today's mail is there, and amounts come only from `Amounts`
  - Tests: `order-content.test.ts`: cash, discount, package, deposit, both VAT rates, part refund, guest, a dish that no longer exists

- [ ] **P20-T004 [P] Mails about an order: received to picked up**
  - Files: in `packages/emails/src/messages/orders/`: `order-confirmed.tsx`, `order-received-short.tsx`, `order-reminder.tsx`, `order-ready.tsx`, `order-finished.tsx`, `order-details.tsx`, `order-note.tsx`
  - Lines, all in table A: To customers (34): Afhaalbevestiging; Afhaalbevestiging, contant betalen; Afhaalbevestiging met korting; Bestelling ontvangen; Afhaalherinnering; Klaar om op te halen; Bestelling afgerond; Bestelgegevens, betaald; Notitie bij bestelling
  - Lines under "Messages to customers":
    - By email, with an address: order confirmation
    - By email, with an address: reminder
    - By email, with an address: ready
    - By email, with an address: order details sent again
    - By email, with an address: a note from staff
  - Waits for: P04-T001; P20-T003
  - Done when: each row of table A named here can be seen with `bun run mails`, also the confirmation after a late payment
  - Tests: `orders/received.test.ts`: subject, text and conditions per row

- [ ] **P20-T005 [P] Mails about paying, cancelling and money back**
  - Files: in `packages/emails/src/messages/orders/`: `order-cancelled.tsx`, `order-cancelled-short.tsx`, `order-unpaid.tsx`, `order-on-hold.tsx`, `payment-failed.tsx`, `payment-link.tsx`, `order-refunded.tsx`, `order-part-refunded.tsx`, `payment-returned.tsx`; `apps/medusa/src/subscribers/order-messages/refunds.ts`
  - Does: the mails, and the listener that queues one refund mail per refund action, also when it is divided over payments; the text for a difference after a change; none for a payment that was sent back by itself
  - Lines, all in table A: To customers (34): Geannuleerd; Geannuleerd, niet betaald; Geannuleerd, standaard; In de wacht; Betaling mislukt; Betaallink; Terugbetaald; Gedeeltelijk terugbetaald
  - Lines under "Messages to customers":
    - By email, with an address: cancelled
    - By email, with an address: full or partial refund
    - By email, with an address: payment failed with a link to order again
    - By email, with an address: payment link
    - To confirm on the live shop: order on hold
  - Waits for: P02-T046, T047, T049; P04-T001; P20-T003
  - Done when: each row can be seen, a hold that ends gives one mail and the final cancel none, and a refund over two payments gives one mail
  - Tests: `orders/money.test.ts`, `refunds.test.ts`

- [ ] **P20-T006 [P] Receipts and withdrawal**
  - Files: in `packages/emails/src/messages/orders/`: `receipt.tsx`, `receipt-refunded.tsx`, `receipt-part-refunded.tsx`, `withdrawal-received.tsx`; `packages/emails/src/messages/shop/shop-withdrawal.tsx`
  - Lines in table A: To customers (34): Kassabon; Kassabon, terugbetaald
  - Lines in table G: Kassabon, gedeeltelijk terugbetaald; Annulering aangevraagd; Beheer: annulering aangevraagd; Verzending aangemaakt; Verzending gewijzigd; Verzending verwijderd. The three about shipping end; this task checks that no kind and no text about parcels exists
  - Lines under "Messages to customers":
    - To confirm on the live shop: receipt or invoice mail
    - To confirm on the live shop: order withdrawal to customer and staff
  - Waits for: P04-T001; P18-T007; P20-T003
  - Done when: a receipt mail shows VAT per rate and the shop's details from the `Receipt` shape, and links to the receipt that P18 made
  - Tests: `orders/receipts.test.ts`

- [ ] **P20-T007 [P] Mails about accounts**
  - Files: in `packages/emails/src/messages/customers/`: `password-changed.tsx`, `email-changed.tsx`, `account-created.tsx`, `account-created-set-password.tsx`, `password-reset.tsx`, `email-confirm.tsx`, `sign-in-link.tsx` (with the variants `sign_in_link_checkout`, `sign_in_link_new`, `sign_in_link_staff`), `email-change-confirm.tsx`, `email-change-notice.tsx`
  - Lines, all in table B: To customers (34): Wachtwoord gewijzigd; E-mailadres gewijzigd; Nieuw account, wachtwoord instellen; Nieuw account, eigen wachtwoord; Nieuw wachtwoord; E-mailadres bevestigen; Inloglink; Nieuw e-mailadres bevestigen; E-mailadres wijzigen: melding aan het oude adres; Inloglink na afrekenen (no screen of today starts it; it is built)
  - Lines under "Also sent today, missing in the test list (3)": Maak je account aan; Inloggen op je account
  - Lines under "Messages to customers":
    - Account: new account
    - Account: sign-in link
    - Account: forgotten password
    - Account: new email address to confirm
    - Account: "this was not me" link to the old address
    - Account: "your password was changed"
    - Account: "your email address was changed"
  - Waits for: P04-T001; P20-T002
  - Done when: each row of table B, also `sign_in_link_new`, and `sign_in_link_staff` can be seen, with the validity of FR-028 (15 minutes, 1 hour, 7 days)
  - Tests: `customers/accounts.test.ts`: validity in the text equals the validity of the link in `packages/shared`

- [ ] **P20-T008 [P] Mails for staff who sign in, and the shop's mailbox address**
  - Files: in `packages/emails/src/messages/staff/`: `staff-invite.tsx`, `staff-password-reset.tsx`, `staff-email-confirm.tsx`; in `messages/shop/`: `shop-mailbox-confirm.tsx`, `shop-mailbox-changed.tsx`, `shop-password-changed.tsx`; `apps/medusa/src/subscribers/staff-messages/password.ts`, `verification.ts`; `apps/medusa/src/workflows/shop-mailbox/change-mailbox.ts`, `apps/medusa/src/api/store/shop/mailbox/confirm/route.ts`, `apps/web/src/app/(site)/winkelmail/page.tsx`, `apps/web/src/app/(site)/winkelmail/actions.ts`
  - Does: the mails, the listeners on Medusa's events, which act only for staff; P28 queues the invitation; and the change of the mailbox for shop alerts that counts only after confirming: the link in `shop_mailbox_confirm` opens `/winkelmail/`, with one button that calls `POST /store/shop/mailbox/confirm`. The listener for a staff password link first asks `maySendPasswordLink` of P28
  - Lines in table D: To customers (34): WordPress: inloggegevens; WordPress: nieuw wachtwoord; WordPress: nieuw e-mailadres bevestigen
  - Lines in table E: To the shop's mailbox (16): nieuw beheeradres bevestigen; beheeradres gewijzigd
  - Lines in table G: Beheer: wachtwoord gewijzigd
  - Waits for: P04-T001; P20-T002
  - Done when: a new staff member, a forgotten staff password and a new shop mailbox each work with the right mail, and the old mailbox stays until the new one is confirmed
  - Tests: `staff/staff.test.ts`, `change-mailbox.test.ts`

- [ ] **P20-T009 [P] Mails to the shop**
  - Files: in `packages/emails/src/messages/shop/`: `shop-order.tsx` (new, cancelled, failed), `shop-alert.tsx` (every other alert of table E, `shop_email_by_hand`, and the table "Alerts to staff"), `shop-account-new.tsx`, `shop-stock.tsx`, `shop-review-new.tsx`, `shop-privacy-request.tsx`, `shop-technical.tsx`
  - Lines, all in table E: To the shop's mailbox (16): nieuwe bestelling; bestelling geannuleerd; bestelling mislukt; nieuw account; terugbetaling mislukt; nieuwsbrief-afmelding verwerken; lage voorraad; uitverkocht; nabestelling; betaalmethode ingeschakeld; Mino Punten-boeking mislukt; Mino Punten-saldo onvoldoende; negatief Mino Punten-saldo; Mino Punten-boeking overgeslagen
  - Lines in table G: Beheer: gegevensverzoek bevestigd; Beheer: WordPress nieuw account; Beheer: nieuwe beoordeling; Beheer: beoordeling goedkeuren; Beheer: technisch probleem
  - Lines under "Also sent today, missing in the test list (3)": E-mailadres handmatig terugzetten
  - Lines under "Messages to customers":
    - To confirm on the live shop: notices in the WooCommerce phone app. The app ends with WooCommerce; `shop_order_new` here, Telegram (P17) and the live dashboard (P04, P16) tell the same
  - Waits for: P04-T001; P20-T003
  - Done when: each has the reply address, button and start value of the plan, and names what happened and what to do (FR-038)
  - Tests: `shop/shop.test.ts`: every value of `AlertKind` has the mail kind and the start value of the contract

- [ ] **P20-T010 [P] Mails for forms, newsletter, privacy and stock**
  - Files: in `packages/emails/src/messages/customers/`: `form-receipt.tsx`, `newsletter-confirm.tsx`, `privacy-confirm.tsx` (copy and erase), `privacy-copy-ready.tsx`, `privacy-erased.tsx`, `stock-alert.tsx` (confirm, confirmed, back); in `messages/shop/`: `shop-form.tsx` (new, doubtful, newsletter); `packages/emails/src/messages/customers/newsletter-template.ts`
  - Does: the mails, and the file with the newsletter template for Brevo that P22 sends there
  - Lines in table C: To customers (34): Nieuwsbrief: aanmelding bevestigen (live verstuurt Brevo deze)
  - Lines in table F: Per form (catering, contact, newsletter): confirmation to the sender; a message to the shop; and a message to the shop when the request is doubtful
  - Lines in table G: WordPress: gegevens opvragen bevestigen; WordPress: gegevens wissen bevestigen; WordPress: gegevens klaar; WordPress: gegevens gewist; Voorraadmelding bevestigen; Voorraadmelding bevestigd; Weer op voorraad
  - Lines under "Messages to customers":
    - Privacy: confirming a request to see or erase data
    - Privacy: and its result
    - Other: receipt of the contact form
    - Other: confirmation of a newsletter signup
  - Waits for: P04-T001; P20-T002
  - Done when: each row of tables C and F and the rows named here can be seen, and the newsletter mail has Brevo's own link in the button
  - Tests: `customers/requests.test.ts`

- [ ] **P20-T011 [P] SMS**
  - Files: in `packages/emails/src/messages/sms/`: `order-ready.ts`, `order-delayed.ts`, `order-confirmed.ts`, `order-cancelled.ts`, `order-note.ts`
  - Does: the texts of the SMS table, also the ones for not paid and for a late payment. Together with P04's provider this makes SMS work, which it does not today
  - Lines:
    - SMS (inventory, "Not working today, and must work in the new shop")
    - By SMS: order ready
    - By SMS: order delayed
    - By SMS: for a guest without email also the confirmation with a link
    - By SMS: and a cancellation
  - Waits for: P04-T001; P20-T001
  - Done when: each text fits one part with an ordinary name, except the ones with a link or a note, which are at most three
  - Tests: `sms/sms.test.ts`: number of parts, letters outside the simple set, a name of 40 letters

- [ ] **P20-T012 [P] Reminder**
  - Files: `apps/medusa/src/workflows/order-messages/send-reminders.ts`, `apps/medusa/src/jobs/reminders.ts`
  - Does: the workflow `send-reminders` and its job, which also finds refund mails and stock alerts whose event was lost, over the last 7 days
  - Lines:
    - Pickup reminder to the customer, 4 hours before, for orders placed at least 6 hours ahead
  - Waits for: P02-T038, T052; P04-T001, T007; P20-T001, T005, T014
  - Done when: scenario 2 of the spec holds, also on the days that the clock changes
  - Tests: `send-reminders.test.ts`: exactly 4 and 6 hours, moved, delayed, cancelled in between, refusal, already sent by the old shop, a lost refund event, a lost dish event, two turns

- [ ] **P20-T013 [P] Review requests and the stop link**
  - Files: `packages/emails/src/messages/customers/review-request.tsx`; `apps/medusa/src/workflows/review-requests/plan-review-request.ts`, `send-review-requests.ts`, `refuse-messages.ts`; `apps/medusa/src/subscribers/review-requests/picked-up.ts`; `apps/medusa/src/jobs/review-requests.ts`; `apps/medusa/src/api/store/shop/refusals/route.ts`; `apps/web/src/app/(site)/afmelden/page.tsx`, `apps/web/src/app/api/afmelden/route.ts`
  - Does: planning, also for a picked up order whose event was lost, all checks in the plan's order, with the field "handed over together with others" of `order_record`, the mail with its headers and the `broadcast` route, stopping with one click and through the page, and old stop links. `POST /refusals` starts `refuse-messages`, or `refuse-measuring` of P26 for a refusal of measuring, by its path. The rewrite of the old link in `proxy.ts` is the lead's (L010)
  - Lines:
    - FR-063
    - Review requests
    - By email, with an address: review request
    - To customers (34): Beoordeling vragen (table A)
    - From WordPress, WooCommerce or plugins: Beoordeling vragen, van WooCommerce (table G)
  - Waits for: P01-T018; P02-T051; P04-T001, T007; P20-T003
  - Done when: scenario 3 of the spec holds, and opening a link by itself changes nothing
  - Tests: `send-review-requests.test.ts` with one case per result, `refuse-messages.test.ts`, browser test `tests/browser/messages/stop-link.spec.ts`

- [ ] **P20-T014 [P] Stock alerts**
  - Files: `apps/medusa/src/workflows/stock-alerts/confirm-stock-alert.ts`, `stop-stock-alert.ts`, `send-stock-alerts.ts`; `apps/medusa/src/subscribers/stock-alerts/dish-changed.ts`; `apps/medusa/src/api/store/shop/stock-alerts/confirm/route.ts`, `apps/medusa/src/api/store/shop/stock-alerts/stop/route.ts`; `apps/web/src/app/(site)/voorraadmelding/page.tsx`
  - Does: confirming the address, one mail when the dish is back, stopping. The form and saving the wish are P11's
  - Lines:
    - Other: stock alert and its confirmation
  - Waits for: P01-T018; P02-T036; P04-T001; P10-T008; P20-T010
  - Done when: a person who asked confirms, hears once that the dish is back, and can stop; while the function is off nothing of it is visible or reachable
  - Tests: `send-stock-alerts.test.ts` (twice back, not confirmed, stopped), browser test `tests/browser/messages/stock-alert.spec.ts`

- [ ] **P20-T015 [P] Sending again and notes by staff**
  - Files: `apps/medusa/src/workflows/order-messages/send-order-message.ts`, `apps/medusa/src/api/admin/shop/orders/[id]/messages/route.ts`, `apps/medusa/src/admin/components/order-messages.tsx`, `apps/medusa/src/admin/i18n/messages.ts`
  - Does: the address of the contract, the table "Can be sent" per state, one send per press, the SMS when there is no address, the log, and the section "Berichten" that P16 places on the order page
  - Lines:
    - Send an order mail again, or a note to the customer
  - Waits for: P01-T018; P03-T013; P04-T001; P16-T002; P20-T004 to T006, T011
  - Done when: scenario 4 of the spec holds, for staff and owner, and the section shows what was sent, when and with which result
  - Tests: `send-order-message.test.ts` (every state, double click, no address, switched off), browser test `tests/browser/messages/send-again.spec.ts`

- [ ] **P20-T016 [P] Senders, reply address and the mailbox**
  - Files: `packages/emails/src/lib/sender.ts`, `packages/emails/src/lib/MAIL-RECORDS.md`
  - Does: one function that gives sender, reply address and route per kind. The document lists which sender records Lettermint, Brevo and the mailbox need, that the mailbox's own records stay, and what is checked on which day, without real addresses. Setting them waits for the owner's word
  - Lines:
    - FR-066
  - Waits for: P04-T001, T003; P20-T001
  - Done when: no kind can be sent without a reply address, and the list matches step 2 of switch-plan.md
  - Tests: `sender.test.ts`: every kind has a sender and the right reply address

- [ ] **P20-T017 [P] What ends with WordPress, and messages that keep failing**
  - Files: `packages/emails/src/messages/shop/shop-message-failed.tsx`, `packages/emails/src/messages/ended.ts`
  - Does: the alert for a message that keeps failing, on top of P04's sending. `ended.ts` is the list of names that end, with their replacement, and `mails list` prints it below the list, so the owner sees that nothing disappeared silently
  - Lines:
    - FR-064
    - To confirm on the live shop: weekly mail overview
  - Lines in table G: Beheer: WordPress-update mislukt; Beheer: genoemd in een notitie; Beheer: WooCommerce-rapport klaar; Beheer: WooCommerce-app aangemeld; Beheer: afbeeldingen verkleind; Beheer: weekoverzicht van de e-mail; Beheer: plugins bijgewerkt; Beheer: plugin-update mislukt; Beheer: WordPress bijgewerkt
  - Waits for: P04-T001; P20-T009
  - Done when: each name of table G is either a kind or in `ended.ts`, and never both
  - Tests: `ended.test.ts`: the names of the inventory's chapter "Every email" are all accounted for

- [ ] **P20-T018 Seeing and sending all messages as a test**
  - Files: `apps/medusa/src/scripts/shop/mails.ts`, `mails.test.ts`, `packages/emails/src/samples/`
  - Does: the commands `mails list`, `mails send` and `mails export` as in the plan, with today's names, and invented data for each variant, so that P01's page `bun run mails` shows them all
  - Lines: FR-062
  - Waits for: P01-T015; P04-T001; P20-T004 to T011, T013, T017
  - Done when: every kind is in both, light, dark and as text, and sending a test changes no order, customer, link or switch; from the local shop the pictures go along in the mail
  - Tests: `mails.test.ts`: only staff addresses, "Test" in the subject, nothing written to `message`

- [ ] **P20-T019 Browser tests of the messages**
  - Files: `tests/browser/messages/order-messages.spec.ts`, `account-messages.spec.ts`
  - Does: follows an order from received to picked up, not paid, cancelled and partly refunded, with and without an address, and the account links, and reads the messages in the pretend mail and SMS service
  - Lines: FR-062, FR-064
  - Waits for: P01-T018; P04-T001; P20-T012 to T018
  - Done when: each scenario of the spec has a test

- [ ] **P20-T020 Comparing with today, name by name**
  - Files: all files of this part
  - Does: lays every mail next to today's Twig file and test list, checks subject, title, text, moment, condition and start value against the plan, and fixes what differs. Gives the lead the list of things to see on a real phone
  - Lines: FR-062
  - Waits for: P04-T001; P20-T019
  - Done when: every name of tables A to H is ticked with the date, and no text of a customer's mail differs without a reason in the plan
