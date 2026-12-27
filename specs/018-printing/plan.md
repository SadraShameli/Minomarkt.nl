# Plan P18: Printing and Receipts

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

**Follows**: [admin-api.md](../001-nextjs-shop/contracts/admin-api.md), [workflows.md](../001-nextjs-shop/contracts/workflows.md#printing-and-documents), [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md), [store-api.md](../001-nextjs-shop/contracts/store-api.md), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md), [data-model.md](../001-nextjs-shop/data-model.md) (`documents`, `printing`)

Read for this plan: the current printing code, `docs/print-connector.md`, the connector, and the source of Medusa 2.25.5. Nothing was run (C37). Earlier try-outs are in [research.md](../001-nextjs-shop/research.md), section 4: the unchanged connector printed once through a rewrite to Medusa, also with two connectors.

## What is used first

| Need | Used |
| --- | --- |
| The connector, its protocol and its schemas | The current code, unchanged: `assets/print-connector`, `assets/printing` |
| One job to one connector | PostgreSQL: a row lock with `FOR UPDATE SKIP LOCKED`, and a unique index that allows one job in hand per station |
| Tables, links, workflows | Medusa's module system |
| Numbering and storing receipts | Medusa's Invoice Generator guide as the pattern |
| PDF and image | The render container with `puppeteer-core` |
| HTML of a receipt | `react-dom/server`, which also escapes every text |
| Look of a receipt | Tailwind with the theme of P05, compiled by `postcss` with `@tailwindcss/postcss`, both in research.md. Today's look: `assets/styles/receipts/_a4.scss` and `_thermal.scss` |
| Page, tables, windows | Medusa's `DataTable`, `Container`, `Drawer`, `Prompt`, `Switch`, `Select`, `Tabs`, `Copy`, `StatusBadge`, `InlineTip` |
| Sound | The browser's own Web Audio, as now |

Refused before, with numbers, in research.md: node-thermal-printer, ipp, PrintNode, Star CloudPRNT, QZ Tray, pdfmake, react-pdf, pdfkit. No package is added outside research.md, section 5. The connector keeps those it has today: `@napi-rs/keyring`, `iconv-lite`, `puppeteer-core`, `zod`.

**No red (C27).** `Prompt` with the variant "confirmation", `toast.warning`, badges: orange for failed and uncertain, blue for in progress, green for sent, grey for the rest.

## Files

All under `shop/`, tests next to the code.

```text
packages/print/src/
├── printing/                    protocol.ts, contracts.ts, PaperFormat.ts, ReceiptError.ts, unchanged
├── receipt/                     build-receipt.ts, connector-data.ts, fingerprint.ts, texts.ts
├── layout/                      thermal.tsx, a4.tsx, refund.tsx, invoice.tsx, vat-table.tsx, render.tsx
└── styles/                      receipt-thermal.css, receipt-a4.css (Tailwind), compile.ts
packages/print/dist/             the two compiled stylesheets, made and not kept in git
packages/connector/
├── src/print-connector/         the 13 files, unchanged
├── package.json, tsconfig.json  with the name "~" for both folders, as in the old project
└── README.md                    guide for the computers in the shop
apps/medusa/src/
├── api/rules/printing.ts
├── api/wp-json/mino/v1/print/connector/[action]/route.ts
├── api/print/[file]/route.ts    the two compiled stylesheets
├── api/admin/shop/printing/     board, jobs, jobs/[id]/{release,retry,cancel}, stations,
│                                stations/[id]/revoke, test
├── api/admin/shop/orders/[id]/receipt/route.ts, invoice/route.ts
├── api/store/shop/orders/[id]/receipt/route.ts
├── modules/printing/            job-machine.ts, claim.ts, stations.ts and Medusa's own files
├── modules/documents/           numbering.ts and Medusa's own files
├── workflows/printing/          print-receipt, handle-print-job, save-station, connector/, read/printing.ts
├── workflows/documents/         make-document, receipt-source, render-document
├── jobs/missing-documents.ts
├── subscribers/printing/        order-received, order-changed, order-ended, order-picked-up, refund-done
└── admin/                       routes/bonnen/, widgets/order-prints.tsx, lib/printing/, i18n/printing.ts
apps/web/src/
├── features/receipt/            index.ts, receipt-links.tsx
└── app/(site)/afrekenen/order-received/[number]/bon/route.ts
tests/e2e/printing/
```

`orders/[id]/receipt` and `orders/[id]/invoice` belong to this part; the rest of `orders/[id]` belongs to P16.

**Names.** The ids of the workflows are those of the contract: `print-receipt`, `handle-print-job`, `save-station` and `make-document`. For the connector there are functions in `connector/{claim,begin,result,heartbeat}.ts`, because the printing service does each step in one transaction. The addresses of the connector keep their old names.

## The queue

`job-machine.ts` is the current `PrintJob` in TypeScript: the same states, steps, messages and refusals. It has no database and no clock, so every step can be tested.

| From | To | By |
| --- | --- | --- |
| | `held` or `queued` | A received order, or a new print |
| `held` | `queued`, `cancelled` | Staff; the order ended |
| `queued` | `claimed` | The connector asks for work |
| `queued` | `failed` | The order changed |
| `queued` | `cancelled` | Staff; the order may not print |
| `claimed` | `submitting` | `begin`: the order may print, the content is the same, the time is not over |
| `claimed` | `failed` | Changed, may not print, a fault, or 120 seconds over |
| `submitting` | `submitted`, `failed`, `uncertain` | `result` |
| `submitting` | `uncertain` | 120 seconds over |
| `uncertain` | `submitted`, `failed` | A late `result` of the same attempt and code |
| `failed`, `uncertain` | `queued` | Staff; for uncertain with a confirmation. Same station and paper |
| `failed` | `cancelled` | Staff; the order ended |

- **May print**: the order is received, preparing, ready, picked up or not picked up.
- **Number first.** A job is made after the order's receipt exists, because its number is printed.
- **One first job per order**: `request_id` is `initial:<order id>`, unique in the database.
- **No first job forgotten.** The event makes the job. The page and the connector's call also look for received orders of the last 24 hours, older than two minutes and not moved from the old shop, that have no job. So a lost event shows a receipt later, never none.
- **In hand.** A unique index on the station over rows that are `claimed` or `submitting` makes a second job in hand impossible, whatever the code does.
- **Time over.** Checked at every call of a connector and of the page, as now. No job is needed for it.
- **Locks.** Row locks inside the module, held for milliseconds. They never wait for an order's lock, so printing never slows an order.

## The fingerprint

`fingerprint.ts` makes SHA-256 over everything that is printed. It is saved when a job enters the queue, and compared when the connector takes the job and again at `begin`. Today it is first saved when the connector takes it; FR-043 asks from the moment of queueing. A held job has none yet: it takes the content of the moment it is released.

On `shop.order.changed` the queue compares too, so the page shows the stopped job at once instead of at the next call.

The content has the state of the payment and the pickup time, not the state of the order. So a kitchen step never stops a receipt.

## The connector's four addresses

The contract is the connector's own code. The answers stay exactly as they are.

| Call | Answer |
| --- | --- |
| `claim` | `{ job: null }` or the job by `claimSchema`; also marks the station as seen and clears its message |
| `heartbeat` | `{ ok: true }`; saves the message of at most 191 characters; with a job it moves the end to 120 seconds from now |
| `begin`, `result` | `{ ok: true }` |
| Wrong station or key, or withdrawn | 401 |
| Step not possible, code not valid, input not valid | 409 with the Dutch message |
| Database gone | 503 |

- Every answer has `Cache-Control: no-store, private`. A fault has the shape `{ code, message, data: { status } }`, as the old shop gave.
- The old shop's 403 for a call without HTTPS is the work of the server in front now; the connector itself refuses any other address.
- The key is compared as SHA-256 in constant time. A lease code is 32 random bytes and stored only as a hash.
- `cssUrl` is on the shop's own address, taken from the settings and never from a header of the call: the connector refuses another origin.
- The connector removes script and link tags, puts the stylesheet in the page, blocks every request, and for 80 mm looks for the first `@page` rule. So the compiled stylesheet is one plain file with `@page` at the top, without imports, fonts or images. `compile.ts` makes it so, and a test guards it.
- `data` is made by `connector-data.ts` and passes today's `receiptDataSchema` unchanged. The text printer prints only name, number, date, rows, dishes, `fees`, total and note. So address, VAT number and receipt number become `rows`; discounts, deposit and "Waarvan btw 9%" with its amount become `fees`. The connector cuts only dishes, choices and the note at 48 characters, so `connector-data.ts` cuts every row and fee itself, at a space.
- The page in `html` has one `</head>` and no `<style>` of its own: the connector puts the stylesheet before `</head>` and reads the first `<style>` it finds. JavaScript is off there.

## Receipts, refund receipts and invoices

`receipt-source.ts` reads one order through Query, `order_line_amount` and `amount_row`. `build-receipt.ts` turns that into the shared type `Receipt`. Layouts, connector data and files all use it, so there is one content.

| Kind | Made | Number |
| --- | --- | --- |
| `receipt` | When the order is received, and again when its content differs after a change. Asked earlier: made then | `BON-2027-00001` |
| `refund_receipt` | When a refund is done, by Mollie's word or recorded by hand. One per refund | `TERUG-2027-00001` |
| `invoice` | When staff ask it. One per order and content | `FACTUUR-2027-00001` |

- **What is fixed.** The document holds seller, buyer, lines, discounts, deposit, total and VAT, with its own fingerprint. Pickup time and the state of the payment are read fresh and are not part of the fixed content, so a delay makes no new document. `document.content` holds these fields under the names of the shape `Receipt`, always with `number`, `madeOn`, `seller`, `rates` and `total`: P20 reads them from there when staff send a receipt again.
- **Numbers.** The next number is taken in the same database transaction that writes the document, under a lock per kind. A failed write takes no number. A PostgreSQL sequence is refused, because it leaves gaps.
- **After a change.** The new document names the number it replaces. Both stay.
- **Refund of an order with an invoice.** The refund receipt names the invoice too.
- **Files.** HTML goes to the render container with the stylesheet inside it; PDF or PNG comes back. The HTML for the screen has the same layout. For printing through the browser a small script sets the height of the page for 80 mm, as `receipt.ts` does now.
- **Names on a file.** `minomarkt-bon-<date>-bestelling-<number>-80mm.pdf` or `-a4`, as now.
- **Refund of a difference.** `refund_record` says whether a refund belongs to the order or to the difference of a change. For a difference the refund receipt reads the `change` rows of that change, because the refund itself writes none.
- **A payment that was never booked** has no rows, so no refund receipt is made.
- **For the customer.** The site's address `/afrekenen/order-received/<number>/bon/?key=` asks Medusa with the private key or the signed-in account and passes the PDF on, never kept in a cache. With `&document=<id>` it passes that id on too, and Medusa gives that document; without it the newest receipt. The mails with a receipt use it. A signed-in customer goes through `requireCustomer` of P03. `ReceiptLinks` is the part that P13 and P14 put in their slot. The PDF has the customer's own name and phone only in an invoice.
- **By mail.** This part queues P20's kinds `receipt` at `shop.order.picked_up`, and `receipt_refunded` or `receipt_part_refunded` when a refund receipt is made, through `queueMessage`, with the document in the key.
- **Nothing forgotten.** Medusa tries a failed listener again (L009), but not for ever. The job `missing-documents`, every 15 minutes, looks at the last 7 days for a received order without a print job, a waiting job whose content is old, a refund that is done without a refund receipt, and an order that is picked up without the mail `receipt` while that mail is on ([contract](../001-nextjs-shop/contracts/events-and-messages.md#when-a-listener-fails)). It starts the same steps with the same keys, so nothing goes out twice. Orders and refunds from before the switch are left alone.
- **Erasing.** `forgetPerson` replaces name and contact, for P21: in documents through `modules/documents/service.ts`, in print content through `modules/printing/service.ts`, because a module knows no other module.
- **Old content.** `clearOldContent` in `modules/printing/service.ts` empties print content after 90 days, for P29.

## Styling

The receipt is styled in Tailwind too (C11). The layouts carry Tailwind classes with the colours and fonts of `packages/theme`; sizes in millimetres are ordinary Tailwind values such as `w-[80mm]`. There is one source per paper size, `receipt-thermal.css` and `receipt-a4.css`. Each holds the theme, the folder with the layouts as its only source of classes, and the `@page` rule of its paper.

`compile.ts` turns each into one plain stylesheet in `packages/print/dist/`, with `postcss` and `@tailwindcss/postcss`. It puts the `@page` rule of that paper first, because the connector takes one file and looks for the first `@page` rule in it, and it stops with an error when the result still asks for something from outside. It is the script `make-files` of `packages/print`, so P01's turbo step of that name runs it before every local start and in the image build. Nobody writes in `dist/`, and it is not in git. The address `/print/receipt-<paper>.css`, the files and the screen all use the compiled file.

## The page and the order section

- `readPrinting(scope, order or none, state)` in `workflows/printing/read/printing.ts` gives the stations, the jobs and the jobs of one order, also for Telegram (P17) and the status page (P28).
- An uncertain job asks through P03's `useConfirmedAction`.
- The default paper, station and automatic release are the settings group `printing`. The owner saves them on this page through `POST /admin/shop/settings/printing` (`settings.change`), with versions like every setting. Another paper clears the station and automatic release.
- `routes/bonnen/page.tsx` for staff and owner. The query runs again every 5 seconds; a row that is chosen stays chosen. The buttons come from `job-actions.ts`, which asks `job-machine.ts`.
- The preview is an `iframe` with `sandbox`, on the address of the receipt.
- A new print sends one `requestId` made in the browser and keeps it until the board shows it. So an unanswered request that is sent again gives the same job.
- `widgets/order-prints.tsx` is this part's section on Medusa's order page: jobs with state and buttons, "Bon opnieuw afdrukken", downloads, refund receipts, "Factuur maken…". P16's layout gives its place.

## Own code, and why

| Own code | Why nothing existing does it |
| --- | --- |
| Queue and four addresses | The connector must keep working unchanged; Medusa has no printing |
| Receipt layouts | Dutch, 80 mm and A4, the same as now; Medusa's guide has one PDF layout made with another library |
| Numbering | Medusa has none; its guide shows the pattern |
| Page "Bonnen" | Medusa has no such page |

## Limits and faults

| Limit or fault | Handled by |
| --- | --- |
| Text from the connector | Checked on kind and length before the database: 191 characters, 64 for a code, 36 for an id |
| Render container does not answer | "De bon kon niet worden gemaakt. Probeer het opnieuw of kies het andere formaat." The document exists already, so no number is lost |
| No VAT number | Kitchen print goes on, warning on the page, no invoice |
| Station of the default withdrawn or on other paper | Counts as no station and no automatic release, as now |
| One order that cannot be read | That job shows "Deze bestelling kan niet worden getoond"; the others stay |
| Page cannot reach the server | The list stays with its age and a warning |
| Limits on staff actions | Those of P03 |

Personal data: looking at the board and downloading a receipt go through P03's log of views. A receipt is never cached and never shown to search engines.

**Safety net per event of this part**, for the list of P04:

| Event | When its listener failed for good |
| --- | --- |
| `shop.order.received` | The search for received orders without a first job, at every call of the page or a connector, and `missing-documents` |
| `shop.order.changed`, `shop.order.ended` | The check of order and fingerprint at `claim` and `begin`, and `missing-documents` |
| `shop.order.picked_up`, `shop.refund.changed` | The job `missing-documents` |

## Settled with the lead

All eight points of this part are in the contracts now.

| Point | Answer |
| --- | --- |
| Print and document workflows | In workflows.md, "Printing and documents", all made here |
| Modules `printing` and `documents` | P02 makes the tables, this part the service |
| Refund receipt | Made here at `shop.refund.changed`, when the refund is done, not by `book-refund` |
| Invoice and test receipt | `POST /admin/shop/orders/:id/invoice` and `GET /admin/shop/printing/test` |
| A customer's own receipt | `GET /store/shop/orders/:id/receipt?key=` and `/afrekenen/order-received/<number>/bon/?key=` |
| Tailwind for receipts | Yes, compiled to one stylesheet per paper size with `@page` |
| Waits for P04 and P05 | Per task in roadmap.md |
| The page's own refresh every 5 seconds | Not counted under "Admin personal data" |

## Constraints

| Constraint | Kept by |
| --- | --- |
| C1 | Every line of the spec's table is in a task |
| C2 to C4 | "What is used first" and "Own code" |
| C5, C25 | Only Medusa's extension system and components |
| C11 | "Styling" |
| C6, C7, C37 | Tests are written in the task of their code; nothing runs, nothing prints |
| C13, C34 | Stations, keys and history move with the same ids; start values of the live shop |
| C20 | Documents stay with the order; print content 90 days |
| C26 | The connector already runs on Bun |
| C27 | Dutch, no red; the VAT number is a setting, not in this repository. Tests and the guide use invented names, numbers and amounts, and `NL000000000B00` as an example number |
