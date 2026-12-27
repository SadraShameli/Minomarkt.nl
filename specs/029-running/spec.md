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
| FR-083 | Data outside the server, open again within 2 hours. **Changed by the owner (C47)**: at most one hour lost instead of 5 minutes, and no test every three months |
| FR-084 | Alerts of the shop itself. **Changed by the owner (C47)**: nobody watches from outside |
| FR-085 | A release saves first, checks afterwards and can go back |
| FR-086 | Test systems reach nobody real |
| Clean-up of old measurements, and of the search log after 90 days | Part of the daily clean-up |
| Measuring slow pages: start | For a chosen time and share, and it stops by itself |
| Measuring slow pages: stop | Before the end time |
| Measuring slow pages: report and export | Slowest addresses and functions, and a file for a flame graph |
| Measuring slow pages: figures per address | Number, middle value, slowest 5%, database time |
| Measuring slow pages: waiting prints and failed jobs | In the same report |

## Scenarios

**Saving and putting back**

1. **Given** a paid order, **When** the server is lost, **Then** at most one hour of orders is missing after putting back, and the list of payments at Mollie shows which ones.
2. **Given** a new empty server, **When** the lead follows the guide, **Then** the shop is open again within 2 hours, with photos.
3. **Given** a release, **When** the databases cannot be written to the disk for it, **Then** the release stops before the tables change.

**Watching**

5. **Given** a program that stops, **When** Docker sees it, **Then** it is started again. One that hangs without stopping is shown as unhealthy in Dokploy and started again by hand.
6. **Given** an order that is not accepted in time, **When** its moment has passed, **Then** staff have an alert.
8. **Given** an error on a page where a customer typed a phone number, **When** it reaches Sentry, **Then** the number, name, address, cookies and private links are not in it.

**Releasing**

9. **Given** a new version that does not build, or whose tables do not change, **When** a release starts, **Then** it stops and the old version runs on.
10. **Given** a new version that does not start, or fails the check of home page, menu, cart or checkout, **When** the release sees it, **Then** the deploy is red, Dokploy tells it, and "Revert" at GitHub brings the previous version back, while orders placed meanwhile stay.
11. **Given** two merges shortly after each other, **When** the first release still runs, **Then** the second one waits for it and goes on after it.
17. **Given** the first release on the new server, while the shop's address still points to the old one, **When** it looks at itself, **Then** it does so inside its own network, and a fault touches neither the old shop nor a visitor.
18. **Given** a visitor with an open page, **When** a new version went live, **Then** the page keeps working or loads itself again, and what was typed in the checkout is still there.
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
| A deploy was cut off | "Deploy" once more: each step can be done twice |
| Memory almost full | Dokploy's notification, when the owner switched it on. A full disk gives none: the guide says when to look |
| The clock changes | Jobs follow the Dutch clock, the copies follow UTC |
| Photos are replaced during a copy | The next copy, a night later, has them |

## Not in this part

The page that shows jobs and connections to the owner (P28), the function `queueMessage` and the record of jobs (P04), the notice of cookies and the cookie list (P26), the page that shows the legal texts (P23), and the evening of the switch (P30).
