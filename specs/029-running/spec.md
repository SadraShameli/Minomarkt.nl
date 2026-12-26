# Spec: P29 Running

**Part of**: [the overall spec](../001-nextjs-shop/spec.md) | **Roadmap**: [P29](../001-nextjs-shop/roadmap.md) | **Date**: 2026-12-26

This part keeps the shop running and its data safe: saving and putting back, watching, error reports, releases with a way back, the search for secrets, and removing old personal data. Customers notice it only when it fails. Staff get an alert before a customer calls.

## Lines of this part

| Line in [coverage.md](../001-nextjs-shop/coverage.md) | In short |
| --- | --- |
| FR-071 | Every kind of personal data has a period, and goes by itself |
| FR-072 | The privacy and cookie texts name every service |
| FR-073 | Secrets, customer data, addresses and sales figures never reach the public repository |
| FR-082 | Work on the new shop never deploys the current one |
| FR-083 | Data outside the server, at most 5 minutes lost, open again within 2 hours, proven every three months |
| FR-084 | An alert within 5 minutes |
| FR-085 | A release saves first, checks afterwards and can go back |
| FR-086 | Test systems reach nobody real |
| Clean-up of old measurements, and of the search log after 90 days | Part of the daily clean-up |
| Measuring slow pages: start | For a chosen time and share, and it stops by itself |
| Measuring slow pages: stop | Before the end time |
| Measuring slow pages: report and export | Slowest addresses and functions, and a file for a flame graph |
| Measuring slow pages: figures per address | Number, middle value, slowest 5%, database time |
| Measuring slow pages: waiting prints and failed jobs | In the same report and in the check of the shop |

## Scenarios

**Saving and putting back**

1. **Given** a paid order, **When** the server is lost within a minute, **Then** at most 5 minutes of orders are missing after putting back, and the list of payments at Mollie shows which ones.
2. **Given** a new empty server, **When** the lead follows the guide, **Then** the shop is open again within 2 hours, with photos.
3. **Given** the first day of a quarter, **When** the restore test runs, **Then** the newest copy is put back next to the live database, compared and removed again, and a failure gives an alert.
4. **Given** the second server is not reachable, **When** 5 minutes have passed, **Then** staff get an alert, orders go on, and everything is sent when it is back.

**Watching**

5. **Given** the checkout does not open, **When** the check runs, **Then** staff have an alert within 5 minutes, also when the whole server is down.
6. **Given** a received order for which no message to staff has left, **When** 2 minutes have passed, **Then** staff have an alert within 5 minutes after the order, and it does not go through the shop's own Telegram connection.
7. **Given** the check walks through the shop, **When** it is finished, **Then** no order, no statistic and no new cart is left behind.
8. **Given** an error on a page where a customer typed a phone number, **When** it reaches Sentry, **Then** the number, name, address, cookies and private links are not in it.

**Releasing**

9. **Given** the data cannot be saved, **When** a release starts, **Then** it stops and nothing has changed.
10. **Given** a new version that does not start, or fails the check of home page, menu, cart or checkout, **When** the release sees it, **Then** all programs go back to the previous version together, and orders placed meanwhile stay.
11. **Given** two merges shortly after each other, **When** the first release has not changed anything yet, **Then** it stops and the newest one goes on.
17. **Given** the first release on the new server, while the shop's address still points to the old one, **When** it checks itself, **Then** it looks at the new server, and a fault stops the new programs without touching the old shop.
18. **Given** a visitor with an open page, **When** a new version goes live, **Then** the page keeps working or loads itself again, and what was typed in the checkout is still there.
19. **Given** a job that is new in a version, **When** that version goes live, **Then** the job runs at its first turn.
20. **Given** the staff address, **When** anybody asks for `/static`, `/store` or `/internal` there, **Then** the answer is 404 from the server in front.

**Keeping things private**

12. **Given** a commit with a key, a private server address, a phone number of a customer or an export file, **When** someone pushes, **Then** the push is refused with file and line, without showing the value.
13. **Given** an order that was finished 7 years ago, counted from the end of that year, **When** the clean-up runs, **Then** the order and everything that belongs to it is gone, and the points balance of the customer is the same.
14. **Given** a request that nobody touched for a year, **When** the clean-up runs, **Then** it is closed, and it is deleted one year after that.
15. **Given** a test system with a copy of the live data, **When** any job, order or message runs, **Then** nothing reaches a customer, Mollie's live side, Google, Brevo or a search engine.

**Slow pages**

16. **Given** the owner or lead starts measuring for 15 minutes at 2%, if they want only for requests slower than a chosen time, **When** the time is over, **Then** it is off, also after a restart, and the report shows the slowest addresses.

## Edge cases

| Case | What happens |
| --- | --- |
| The clean-up stops halfway | Each kind is done in small groups; the next turn goes on |
| Something must be deleted while an order is still open, or a refund, chargeback or privacy request waits | It stays until that is finished |
| The previous version is needed after a change of tables | Changes only add, so it works. Removing is done in the release after it |
| The release gets no answer from Dokploy | It asks again and never sends the start twice |
| The second server itself is down, so nobody watches and no copy arrives | The shop sees within 5 minutes that its changes are not sent, and gives the alert itself |
| The certificate is about to expire | Alert 14 days before |
| Disk or memory almost full | Alert at 80% of the disk, and at the memory limit of a program |
| The clock changes | Jobs follow the Dutch clock, the copies follow UTC |
| Old photos are replaced during a copy | The copy is a full picture of one moment, made again within the hour |

## Not in this part

The page that shows jobs and connections to the owner (P28), the function `queueMessage` and the record of jobs (P04), the notice of cookies and the cookie list (P26), the page that shows the legal texts (P23), and the evening of the switch (P30).
