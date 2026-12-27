# Lines for the Final Round

What only a run can prove, one row per line from the reports of the agents. The lead adds them. The round shows each row as a step for a person, and `bun run final-round --done line-<number> "what you saw"` ticks it. A number is used once and never again. Write no `|` in a text: the round then refuses to start.

| Number | From | Do | Must come out |
| --- | --- | --- | --- |
| 1 | P28 | Start the round with `FINAL_ROUND_MACHINES=mac` and look at the memory during the first shop | One run at a time, the process tree below 7 GB, and at least a quarter of the memory free |
| 2 | P28 | Start the round with `FINAL_ROUND_MACHINES=pc,mac` | The code stands on the PC, its results and logs come back in `.local/final-round`, and nothing went to the server |
| 3 | P28 | Stop the round with Ctrl+C while a shop runs, on both machines | No program and no container of the round is left |
| 4 | P28 | Look at the step `images` on the Mac | Both images are built within the memory of the builder, for the processor of the Mac |
| 5 | P28 | During `speed`, look with `docker inspect` whether a container was ended for its memory (`OOMKilled`) | None. The limits here are lower than on the server, so an ended container says that a limit in `image.yaml` or `compose.yaml` is too low, not that the live shop is too small |
| 6 | P28 | On the PC, pay with the pretend Mollie in the shop of the round | The containers reach the pretend Mollie and Telegram through the bridge, and the order is paid |
| 7 | Telegram | In the shop of the round, run the job `order-alerts` with 300 open and 5000 old orders, three turns after each other without a change | From the second turn `cards.orders` is 0 and a turn asks a few dozen questions at most. No new card for an old order, and at most one edit per card of an open order |
| 8 | People | Open "Mijn gegevens" of an account, download the data and open the file | "Berichten aan jou" names each message in Dutch |
| 9 | People | Erase a customer who has two email addresses, and one who is named in an alert to the shop | No sign-in and no link of either address is left. The alert is emptied, and messages of others stay |
| 10 | People | Delete a request and change another one, then open the log | One line for each |
| 11 | People | Without keys of Bird and Postcode.eu: order as a guest without email, copy and print the link, and look at that order as staff, at "Status", at the messages and at the privacy page | The link opens the order, and no page says a word about text messages |
| 12 | Catalogue | Remove a choice that is in an open order | The variant is unlinked and deleted, and the order keeps its line, price and text |
| 13 | Cart | Pause Medusa for more than 10 seconds with `docker pause`, press "Bestellen" for a package, let it go on and press again | The package is in the cart once |
| 14 | Cart | Open the link "Bestel dit opnieuw" from a mail and reload `/account/opnieuw/` before the answer comes | The dishes are added once |
| 15 | Cart | Put a dish without an offer, with a running offer, a planned one and one that just ended in the cart, also a dish with a stock number | Price, old price and stock are those of the menu |
| 16 | Dashboard | Pause Medusa and close a day in `/afhalen` | The window stays open and says that no answer came. After it goes on, the day is closed once |
| 17 | Dashboard | Change the name of a member of staff who has two Telegram numbers | It saves, and both numbers stay |
| 18 | Dashboard | Move an order to a day with other hours, and open a day in the past in `/afhalen` | The times of that day can be chosen, and the past day opens without an error |
| 19 | Reports | Open the reports of orders and customers over a whole year, and add up one month by hand from the file | "Nieuw", "Terugkerend" and the totals are the same on the screen, in the file and by hand |
| 20 | Checkout | Open the checkout as a guest, and look at the field for the email address | The hint stands below it and nothing jumps |
| 21 | Checkout | Order a dish, a package and another dish, in that order, and go to the page for paying | The same order as in the cart |
| 22 | Checkout | Start paying, open a dish window in a second tab and change the cart there | The question stands on top of the window and has the focus |
| 23 | Checkout | Press "Bestelling wijzigen", and then Back | The page loads again and its buttons work |
| 24 | Checkout | On an iPhone in Safari and on a computer without Apple Pay, open `/afrekenen/` and the page for paying of an order that chose Apple Pay | Apple Pay shows only where it works. Elsewhere the first way that shows is marked, and that one is sent |
| 25 | Account | On a phone, sign in with a link and with Google at an address with an unproven password, and look at the page for a new password | Readable without zooming, and the new password works |
| 26 | Account | Change the address of a member of staff, confirm it, and sign in at the staff address with it | It works, and the old address does not |
| 27 | Account | Open a dish and a package that are a draft with the code of a preview | The draft shows, and the answer says `no-store` |
| 28 | Google | Connect a test client of Google to the shop of the round and sign in: a new customer twice, connect and disconnect, an address with an unconfirmed account, the window closed halfway, and the same return address twice | One account; the unconfirmed address and the second return are refused with a clear text; closing changes nothing |
| 29 | Speed | While `ordering` runs, look at the waiting connections in `pg_stat_activity` and at the log of Medusa | Nobody waits for a connection |
| 30 | Speed | Order an earlier order of 10 dishes and a package again, with the network panel open | One answer within a second, and one change of the cart |
| 31 | Speed | Open `/catering/` and `/contact/` with the network panel open, and scroll to the form and the map | The phone library, the calendar and the map load only when they come near |
| 32 | Database | On the filled database of the round run `db:migrate` and `content:upgrade` once more, then `db:generate` of Medusa and `migrate:create` of Payload in a copy of the folder | Nothing changes, and no new file is made |
| 33 | Database | Restart the container of Redis while somebody is signed in and a job waits | The session stays, and the job runs once |
| 34 | Database | Put 900,000 rows in `job_run` and open "Status" | The question about jobs takes at most 50 ms |
| 35 | Site | Read the list of pages at the end of the build of the site | Only `/_not-found`, `/_global-error` and `/mail/gabarito-latin.woff2` are static |
| 36 | Site | Change a price, wait 61 seconds and open the dish. Then stop Medusa, wait 61 seconds and open the dish and a package twice | The first visit shows the new price. Without Medusa both pages still open |
| 37 | Site | Restart the site, and let the very first requests be an old address, a removed one and an unknown one | 308, 410 and 404 |
| 38 | Site | Look in the source of `/producten/` for `salesRank`, `searchTitle`, `vatClass` and `choiceGroups` | None of them is there |
| 39 | Site | Look at a page with the map as an ordinary block, next to the current shop | The same |
| 40 | Errors | Read the log of the step `images` | "No source maps" stands there once, and the build goes on without a token |
| 41 | Reports | Run `make-report-style.ts` in a copy of the folder | `file-style.ts` is written and equal to the one in git |
| 42 | Inventory | Walk through the 124 lines marked "look" in `specs/030-data-move/inventory-check.md` | Each one works as the line says |
| 43 | Data move | At a rehearsal, never beside this round: the 27 lines about moved data in `specs/030-data-move/inventory-check.md`, and every check that `specs/030-data-move/plan.md` asks | All green, with the report of the rehearsal |

## Proved by a test

From the same reports. Nobody has to look at these: the round is red when one is wrong.

| From | What | Test or step |
| --- | --- | --- |
| Printing | A receipt of a changed order prints once with its new content; an uncertain receipt or a withdrawn station says why; a held receipt leaves the board; the count above 100; a receipt of a cancelled order stops | `tests/integration/printing/{print-receipt,handle-print-job,printing-events,printing,missing-documents}.test.ts` |
| Printing | Render makes PDF files and images that open | `tests/e2e/printing/{receipts,connector}.spec.ts`, `tests/e2e/menu-designs/files.spec.ts` |
| Printing | No receipt in the answer of the board | `tests/integration/printing/printing.test.ts` |
| Telegram | A customer without email while SMS is off gets a mark on the card, once | `apps/medusa/tests/telegram/card.test.ts`, `apps/medusa/tests/workflows/telegram/read/cards-to-repair.test.ts` |
| Telegram | Repairing cards, alerts and a closed day | `apps/medusa/tests/workflows/telegram/repair-cards.test.ts`, `apps/medusa/tests/jobs/order-alerts.test.ts`, `apps/medusa/tests/telegram/screens/closed-day.test.ts` |
| Running | Listening, the first owner, old carts and opening a cart again | `apps/medusa/tests/lib/listen.test.ts`, `tests/integration/access/make-owner.test.ts`, `tests/integration/running/clean-up-kinds.test.ts`, `tests/integration/checkout/reopen-cart.test.ts` |
| Messages | Messages about orders, requests for a review and SMS | `apps/medusa/tests/workflows/order-messages/send-order-message.test.ts`, `apps/medusa/tests/workflows/review-requests/send-review-requests.test.ts`, `packages/emails/tests/messages/sms/sms.test.ts`, `tests/e2e/messages/sms.spec.ts` |
| Catalogue | A package gets its own type | `tests/integration/catalogue/save-package.test.ts` |
| Cart | A guest cart joins the cart of the account | `tests/integration/cart/cart-lines.test.ts`, `tests/e2e/cart/cart-lines.spec.ts` |
| Cart | A dish, a review and an address are kept once after a lost answer | `tests/e2e/cart/cart-lines.spec.ts`, `apps/medusa/tests/workflows/menu/send-review.test.ts`, `apps/web/tests/features/account/addresses/actions.test.ts` |
| Cart | Back after the link "Bestel dit opnieuw", and pressing it twice | `tests/e2e/account/orders.spec.ts` |
| Cart | Ordering a dish without scripts | `tests/e2e/menu/dish-window.spec.ts` |
| Checkout | The form stays shut while the order is placed, and both answers to the question of a second tab | `tests/e2e/checkout/paying.spec.ts` |
| Checkout | Paying by card while the script of Mollie does not come | `apps/web/tests/features/order/pay/{mollie-script,card-fields}.test.tsx` |
| Account | What Google, a link and a new address do with an old password, and who may register as staff | `tests/integration/account/{google,sign-in-link,email-change,loose-password}.test.ts` |
| Account | A page of the owner is refused for staff, with a line in the log | `tests/e2e/staff-orders/roles.spec.ts`, `tests/e2e/access/sign-in.spec.ts` |
| Money | Programs that stop before any write, and one transaction at Medusa for cash given back | The steps `money-kills-*` |
| Speed | Finding people, their indexes, own data and erasing | `tests/integration/customers/{find-people,search-indexes,export-person,erase-person-data}.test.ts` |
| Speed | New and returning customers | `tests/integration/reports/people-of-orders.test.ts` |
| Speed | Reading and changing the cart, and placing an order | The steps `cart-speed`, `checkout-speed` and `ordering`; the bytes per page in `pages-beside-today` |
| Site | An earlier photo comes back | `tests/e2e/content/photos.spec.ts` |
| Site | A build without `PHOTOS_FOLDER` | The step `images`: the Dockerfile gives none |
| Site | A dish without a price has no `Product` | `apps/web/tests/features/findability/structured-data/dish.test.ts` |
| Google | The invented data a second time adds nothing | `tests/integration/catalogue/start-data.test.ts` |
| Content | The packages of `bun.lock`, and nothing unused | The steps `install` and `knip` |
| Database | All migrations on an empty database | Every shop that the round starts |
| Dashboard | Types | The step `typecheck` |

## Server

These need Dokploy, so they are not in the round. They stand in the server stage: "Part 13 of the final round" in [running.md](../running.md#part-13-of-the-final-round).

| Server | Where |
| --- | --- |
| Releases without a visitor who notices, a bad `web` or checkout, a program that hangs, "Deploy" without a change, and how long `worker` is away | Rows 5 to 9 |
| Two images built once for six services, and the time and memory of a build | Rows 1 and 16 |
| `www.` and the second domain, four certificates, and `/static` at the staff address | Rows 1, 13 and 17 |
| Restoring the first pair of files in `/saved` | Row 18 |
| Error reports with a token of Sentry | Row 19 |
| A refusal of statistics after Tag Manager loaded: a shop that is not `live` loads no tags | Row 20 |
