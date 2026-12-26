# Tasks P18: Printing and Receipts

**Plan**: [plan.md](plan.md) | **Spec**: [spec.md](spec.md) | All paths are under `shop/`

Tests are written with the code and not run (C6, C7). Nothing is printed. `[P]`: can run side by side with other `[P]` tasks whose "waits for" is done. Every task waits for P02-T001 to T011 and for P03-T005. The other waits stand at each task, as in [roadmap.md](../001-nextjs-shop/roadmap.md#exact-waits).

## Order

| Group | Tasks |
| --- | --- |
| First | T001 |
| Side by side after T001 | T002, T003, T004, T005 |
| Then, side by side | T006, T007, T008 |
| Then, side by side | T009, T010 |
| Then, side by side | T011, T012, T013, then T020 |
| Screens | T014, then T015, T016 and T017 side by side |
| For the customer | T018, side by side with the screens |
| Last | T019 |

## Tasks

### Moved code and content

- [ ] **P18-T001 Protocol and connector, moved unchanged**
  - Files: `packages/print/src/printing/protocol.ts`, `contracts.ts`, `PaperFormat.ts`, `ReceiptError.ts` in the same folder, `packages/print/package.json`, `packages/print/tsconfig.json`, `packages/connector/src/print-connector/` (the 13 files of `assets/print-connector`), `packages/connector/package.json`, `packages/connector/tsconfig.json`
  - Does: copies the files without changing a letter; both `tsconfig.json` files point `~/printing/*` and `~/print-connector/*` to their new place. This part fills the `package.json` of both packages once; the one of `packages/print` gets the script `make-files`, which starts `src/styles/compile.ts` and which P01's turbo step runs before every local start and in the image build. The scripts `print:connector` and `print:pair` in `shop/package.json` are asked from the lead
  - Lines: FR-043, The connector's code and the pairing of the computers in the shop
  - Waits for: nothing
  - Done when: every moved file equals the old one, and the name of the key store, the address in the key's name and the place of the journal are the same, so a paired computer stays paired
  - Tests: `packages/connector/src/unchanged.test.ts` compares each file with a saved SHA-256

- [ ] **P18-T002 [P] Content of a receipt and its fingerprint**
  - Files: `packages/print/src/receipt/build-receipt.ts`, `connector-data.ts`, `fingerprint.ts`, `texts.ts` in the same folder
  - Does: `Receipt` from order, amounts and settings; the connector's data within `receiptDataSchema`, with shop data as rows and discounts, deposit and VAT as fees, each cut at 48 characters; the phone of another collector on old orders; the fingerprint over all that is printed
  - Lines: FR-054, VAT number of the shop
  - Waits for: P18-T001, P02-T014, P02-T021
  - Done when: every row of the spec's table "What is on a receipt" is in the content, on the text printer too, and amounts are only formatted, never calculated
  - Tests: `build-receipt.test.ts` (two rates, package, coupon, points, deposit, zero euros, no VAT number, old order), `connector-data.test.ts` against `claimSchema` and with a line of 49 characters, `fingerprint.test.ts` (each printed field changes it, the order's state does not)

- [ ] **P18-T003 [P] The steps of a print job**
  - Files: `apps/medusa/src/modules/printing/job-machine.ts`
  - Does: all steps of the plan's table with their messages, without database or clock
  - Lines: FR-043, Hold and release, retry, cancel, and a check before an uncertain job is tried again
  - Waits for: P18-T001
  - Done when: it gives the same result as `PrintJob.php` for every state and step, apart from the fingerprint that is saved earlier
  - Tests: `job-machine.test.ts` with every state against every step, and the second 120

- [ ] **P18-T004 [P] Layouts and stylesheets**
  - Files: `packages/print/src/layout/thermal.tsx`, `a4.tsx`, `refund.tsx`, `invoice.tsx`, `vat-table.tsx`, `render.tsx` in the same folder, `packages/print/src/styles/receipt-thermal.css`, `packages/print/src/styles/receipt-a4.css`, `packages/print/src/styles/compile.ts`
  - Does: in Tailwind with the theme of P05, compiled by `compile.ts` to one plain stylesheet per paper size in `packages/print/dist/`, with the `@page` rule first; the current two layouts with the new lines for seller, number and VAT; refund receipt and invoice; the test receipt; HTML for screen, connector and file
  - Lines: FR-054, preview, test receipt
  - Waits for: P18-T001, P05-T001
  - Done when: 80 mm and A4 look as now with the new lines added, no size or colour stands outside Tailwind and the theme, each compiled stylesheet has `@page` as its first rule and asks for nothing from outside, and every text is escaped
  - Tests: `render.test.tsx` (code in a name and a note), `styles.test.ts`, which compiles to a folder of its own and never counts on `dist/` (first rule, no import, no address, every class of the layouts is there)

- [ ] **P18-T005 [P] Rules, texts and client for the dashboard**
  - Files: `apps/medusa/src/api/rules/printing.ts`, `apps/medusa/src/admin/lib/printing/api.ts`, `apps/medusa/src/admin/lib/printing/job-actions.ts`, `apps/medusa/src/admin/i18n/printing.ts`
  - Does: every address of this part with its role; the spec's table "Buttons per state"; the Dutch texts of `PrintConsoleLabels.php`; calls with their refusals; one `requestId` per new print until the board shows it
  - Lines: Release, retry or cancel a print job, Print a receipt again
  - Waits for: P18-T001
  - Done when: the buttons are exactly the table's, and each text of the current page that still has a use is there
  - Tests: `job-actions.test.ts` with every state and both roles, `api.test.ts` with an unanswered request

### Server

- [ ] **P18-T006 [P] Module for the queue and stations**
  - Files: `apps/medusa/src/modules/printing/service.ts`, `claim.ts`, `stations.ts` in the same folder
  - Does: saving jobs and steps with row locks, one job in hand per station, taking the oldest, ending what is over time, the board with all active and the last 100, stations with hashed keys, last seen and message, `clearOldContent`, and `forgetPerson` for print content
  - Lines: FR-043, station online or not, pair and revoke a station
  - Waits for: P18-T003
  - Done when: twenty calls at the same moment give one job to one caller, and a station that is withdrawn is refused at its next call
  - Tests: `claim.test.ts` (twenty at once, two stations, two in the same second), `stations.test.ts` (wrong key, other station's key, withdrawn)

- [ ] **P18-T007 [P] Documents and their numbers**
  - Files: `apps/medusa/src/modules/documents/service.ts`, `numbering.ts` in the same folder, `apps/medusa/src/workflows/documents/receipt-source.ts`, `apps/medusa/src/workflows/documents/make-document.ts`
  - Does: receipt, refund receipt and invoice from the saved amounts; the next number in the same transaction; the same content gives the same document; a changed order gets a new one that names the old; a refund of a difference reads the `change` rows; none for a payment that was never booked; `forgetPerson` for documents
  - Lines: FR-054
  - Waits for: P18-T002
  - Done when: scenarios 18 to 20 and 22 hold, and a write that fails uses no number
  - Tests: `numbering.test.ts` (ten at once, a failed write, a new year), `make-document.test.ts` (again, changed order, moved over a new VAT rate, two refunds, refund of a difference, a payment that was sent back by itself, invoice then refund, erased person)

- [ ] **P18-T008 [P] The stylesheet's address**
  - Files: `apps/medusa/src/api/print/[file]/route.ts`
  - Does: the compiled files at `/print/receipt-thermal.css` and `/print/receipt-a4.css` as `text/css`; any other name is 404. The rewrite in `proxy.ts` is asked from the lead
  - Lines: FR-043
  - Waits for: P18-T004
  - Done when: the connector's own check on origin and kind accepts the answer
  - Tests: `route.test.ts`

- [ ] **P18-T009 [P] Files: PDF and image**
  - Files: `apps/medusa/src/workflows/documents/render-document.ts`, `apps/medusa/src/api/admin/shop/orders/[id]/receipt/route.ts`, `apps/medusa/src/api/admin/shop/printing/test/route.ts`
  - Does: HTML, PDF or PNG on A4 or 80 mm, through the render container; preview without and print with the browser's print window; the test receipt; the file names of now; name and phone only while the order is open
  - Lines: Download a receipt, preview, test receipt
  - Waits for: P18-T004, P18-T007, P01-T007
  - Done when: scenarios 16 and 17 hold, and a render container that is down gives the plan's text and loses no number
  - Tests: `receipt-route.test.ts` (each paper and kind, unknown order, closed order, no container)

- [ ] **P18-T010 [P] Printing from staff**
  - Files: `apps/medusa/src/workflows/printing/print-receipt.ts`, `handle-print-job.ts`, `save-station.ts`, `read/printing.ts` in the same folder
  - Does: first and new prints with `request_id`; release, retry and cancel; pairing and withdrawing; the default station and automatic release from the settings `printing`; the board with order data through `readPrinting`; the search for orders without a first job
  - Lines: Print a receipt again, Release, retry or cancel a print job, Pair or withdraw a printer station, Hold and release, automatic release, default printer and paper size, reprint, Printing
  - Waits for: P18-T002, P18-T006, P18-T007, P02-T038, P03-T020
  - Done when: scenarios 1 to 3, 6 to 9 and 13 to 15 hold, and P17 and P28 can start the same workflows
  - Tests: `print-receipt.test.ts` (twice, active job, uncertain job, no station, cash, paid), `handle-print-job.test.ts` (two people, old confirmation), `printing.test.ts` (lost event, moved order without a job, broken order)

- [ ] **P18-T011 [P] The connector's four addresses**
  - Files: `apps/medusa/src/api/wp-json/mino/v1/print/connector/[action]/route.ts`, `apps/medusa/src/workflows/printing/connector/claim.ts`, `begin.ts`, `heartbeat.ts`, `result.ts` in the same folder
  - Does: the workflows `claim-print-job`, `begin-print-job`, `station-heartbeat` and `finish-print-job`; who is calling through P03's `requireStation` and `requireOwnJob`, checks of the input, the answers of the plan's table, the check of order and fingerprint at `claim` and `begin`, the address of the stylesheet from the settings
  - Lines: FR-043, The connector's code and the pairing of the computers in the shop
  - Waits for: P18-T004, P18-T008, P18-T010, P03-T020
  - Done when: every answer passes the connector's own schemas, and scenarios 4, 5, 7, 10, 11 and 12 hold
  - Tests: `connector.test.ts`: once, changed before and after taking, cancelled, late `begin`, late `result`, result without `begin`, wrong key, other station, too long a message, database gone

- [ ] **P18-T012 [P] Listening to orders and refunds**
  - Files: `apps/medusa/src/subscribers/printing/order-received.ts`, `order-changed.ts`, `order-ended.ts`, `order-picked-up.ts`, `refund-done.ts` in the same folder
  - Does: the first job and the receipt at `shop.order.received`; stopping a waiting job and making a new receipt at `shop.order.changed`; cancelling waiting jobs at `shop.order.ended`; the refund receipt at `shop.refund.changed` when it is done; the mails `receipt` at `shop.order.picked_up`, and `receipt_refunded` or `receipt_part_refunded` with a refund receipt, through `queueMessage`
  - Lines: FR-043, FR-054, automatic release
  - Waits for: P18-T007, P18-T010, P04-T007, P04-T009
  - Done when: each event may come twice and in any order without a second job, document or mail
  - Tests: `printing-events.test.ts` with every event twice, and changed before received

- [ ] **P18-T013 [P] Addresses for the dashboard**
  - Files: `apps/medusa/src/api/admin/shop/printing/board/route.ts`, `apps/medusa/src/api/admin/shop/printing/jobs/route.ts`, `apps/medusa/src/api/admin/shop/printing/jobs/[id]/release/route.ts`, `retry/route.ts` and `cancel/route.ts` beside it, `apps/medusa/src/api/admin/shop/printing/stations/route.ts`, `apps/medusa/src/api/admin/shop/printing/stations/[id]/revoke/route.ts`, `apps/medusa/src/api/admin/shop/orders/[id]/invoice/route.ts`
  - Does: one thin route per action, with role, confirmation where the contract asks it, and the key of a new station shown once and never logged
  - Lines: Pair or withdraw a printer station, Release, retry or cancel a print job, Print a receipt again, FR-054, VAT number of the shop
  - Waits for: P18-T005, P18-T007, P18-T010
  - Done when: staff are refused at the owner's addresses, an uncertain job needs its confirmation, and an invoice without the shop's VAT number is refused
  - Tests: `printing-routes.test.ts` with both roles per address

- [ ] **P18-T020 [P] Documents that were missed**
  - Files: `apps/medusa/src/jobs/missing-documents.ts`
  - Does: every 15 minutes, with `defineJob`: finds received orders without a print job, waiting jobs with an old fingerprint, refunds that are done without a refund receipt and picked up orders without their receipt mail while it is on, over the last 7 days and never from before the switch, and starts the steps of T012 with the same keys
  - Lines: FR-054
  - Waits for: P18-T012
  - Done when: a lost event is repaired once, a second turn does nothing, and moved orders get nothing
  - Tests: `missing-documents.test.ts` (lost event of a received, a changed and a picked up order, lost refund event, mail switched off, moved order, two turns)

### Screens

- [ ] **P18-T014 Page "Bonnen": queue and preview**
  - Files: `apps/medusa/src/admin/routes/bonnen/page.tsx`, `job-list.tsx`, `receipt-preview.tsx` in the same folder
  - Does: search, filters, sorting, every field of a job, buttons, preview on both papers, steps of a job, the notices of now, news every 5 seconds
  - Lines: Release, retry or cancel a print job, Hold and release, preview, retry, cancel, reprint, and a check before an uncertain job is tried again
  - Waits for: P18-T005, P18-T009, P18-T013, P03-T013
  - Done when: everything on the current page has its place, on a computer and a tablet, and a refresh keeps choice and focus
  - Tests: `job-list.test.tsx`, with the question for an uncertain job

- [ ] **P18-T015 [P] Stations and settings**
  - Files: `apps/medusa/src/admin/routes/bonnen/stations.tsx`, `pair-drawer.tsx`, `print-settings.tsx` in the same folder
  - Does: online or offline after 45 seconds, fault of the connector, pairing with number and key to copy once, withdrawing, default paper and station, automatic release, saved as the settings group `printing`, the warning about a missing VAT number
  - Lines: Pair or withdraw a printer station, pair and revoke a station, default printer and paper size, station online or not, automatic release, Printing, VAT number of the shop
  - Waits for: P18-T014
  - Done when: scenarios 13 to 15 can be followed, staff see stations but no owner button, and the key is gone after closing
  - Tests: `pair-drawer.test.tsx` (copy fails), `stations.test.tsx` at 45 and 46 seconds

- [ ] **P18-T016 [P] Sound**
  - Files: `apps/medusa/src/admin/routes/bonnen/announcements.ts`, `apps/medusa/src/admin/routes/bonnen/sound-switch.tsx`
  - Does: the current tone (880 Hz, 0.18 seconds) through Web Audio, also once as a sample when it is switched on, once per group of new jobs, off until switched on, with its warning
  - Lines: sound
  - Waits for: P18-T014
  - Done when: a job that was seen makes no sound again, and leaving the page closes the sound
  - Tests: `announcements.test.ts`

- [ ] **P18-T017 [P] Section on the order page**
  - Files: `apps/medusa/src/admin/widgets/order-prints.tsx`, `apps/medusa/src/admin/lib/printing/invoice-drawer.tsx`
  - Does: jobs with state and buttons, "Bon opnieuw afdrukken", downloads in both papers and kinds, refund receipts, the form for an invoice with company, address, VAT number and reference
  - Lines: Print a receipt again, Download a receipt, reprint, FR-054
  - Waits for: P18-T005, P18-T009, P18-T013, P18-T014
  - Done when: scenarios 8, 9 and 17 to 21 can be followed from an order
  - Tests: `order-prints.test.tsx`, `invoice-drawer.test.tsx`

### For the customer and joining

- [ ] **P18-T018 [P] The customer's own receipt**
  - Files: `apps/medusa/src/api/store/shop/orders/[id]/receipt/route.ts`, `apps/web/src/app/(site)/afrekenen/order-received/[number]/bon/route.ts`, `apps/web/src/features/receipt/index.ts`, `apps/web/src/features/receipt/receipt-links.tsx`
  - Does: the PDF of a receipt, refund receipt or invoice for who has the private key or, through P03's `requireCustomer`, the right account; the links that P13 and P14 put in their slot, from shadcn's Button
  - Lines: FR-054
  - Waits for: P18-T005, P18-T009, P05-T005, P13-T004
  - Done when: scenario 23 holds, and the answer is never cached, indexed or measured
  - Tests: `customer-receipt.test.ts` (right key, wrong key, unknown order, another account, order that waits for payment)

- [ ] **P18-T019 Guide and browser tests**
  - Files: `packages/connector/README.md`, `tests/browser/printing/queue.spec.ts`, `connector.spec.ts`, `stations.spec.ts`, `receipts.spec.ts` in the same folder
  - Does: the guide with the new start command, pairing, starting after signing in on Windows and macOS, the oldest Chrome or Edge that draws the stylesheet of Tailwind, moving a paired computer to the new folder, and what to do when a job is uncertain; browser tests of the page; the unchanged connector with the pretend printer of `bun run printer`. Written, not run
  - Lines: FR-043, FR-054, The connector's code and the pairing of the computers in the shop
  - Waits for: P18-T011, P18-T012, P18-T020, P18-T015, P18-T016, P18-T017, P18-T018, P01-T014, P01-T018
  - Done when: each scenario of the spec has a test that names its number, the five cases of quickstart.md line 14 are among them, and the guide has no real address, key or station
