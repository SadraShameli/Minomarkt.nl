# P29 Running

This part keeps the shop running and its data safe: copies and putting back, error reports, releases, and removing old personal data. Customers notice it only when it fails. Staff get an alert before a customer calls.

## Scenarios

**Saving and putting back**

1. **Given** a paid order, **When** the server is lost, **Then** at most one hour of orders is missing after putting back, and the list of payments at Mollie shows which ones.
2. **Given** a new empty server, **When** the lead follows the guide, **Then** the shop is open again within 2 hours, with photos.

**Watching**

3. **Given** a program that stops, **When** Docker sees it, **Then** it is started again.
4. **Given** an order that is not accepted in time, **When** its moment has passed, **Then** staff have an alert.
5. **Given** an error on a page where a customer typed a phone number, **When** it reaches Sentry, **Then** the number, name, address, cookies and private links are not in it. The id of the account and the internet address are (C94).

**Releasing**

6. **Given** a new version that does not build, **When** a release starts, **Then** it stops and the old version runs on. When its tables do not change, the deploy is red and the lead goes back one version.
7. **Given** a new version that does not start, **When** it is released, **Then** the deploy is red, Dokploy tells it, and the lead goes back one version. Orders stay.
8. **Given** two merges shortly after each other, **When** the first release still runs, **Then** the second one waits for it and goes on after it.
9. **Given** the first release on the new server, while the shop's address still points to the old one, **When** it looks at itself, **Then** it does so inside its own network, and a fault touches neither the old shop nor a visitor.
10. **Given** a visitor with an open page, **When** a new version went live, **Then** the page keeps working or loads itself again, and what was typed in the checkout is still there.
11. **Given** a job that is new in a version, **When** that version goes live, **Then** the job runs at its first turn.
12. **Given** the staff address, **When** anybody asks for `/static`, `/store` or `/internal` there, **Then** the answer is 404 from the server in front.

**Keeping things private**

13. **Given** an order that was finished 7 years ago, counted from the end of that year, **When** the clean-up runs, **Then** the order and everything that belongs to it is gone, and the points balance of the customer is the same. An order that staff never finished goes in the same way, counted from its pickup day, or without one from the day it was placed. Points that were still on their way with it are void. Its card in Telegram is emptied first; when that fails, the order stays and the next night tries again.
14. **Given** a request that nobody touched for a year, **When** the clean-up runs, **Then** it is closed, and it is deleted one year after that.
15. **Given** a test system with a copy of the live data, **When** any job, order or message runs, **Then** nothing reaches a customer, Mollie's live side, Google, Brevo or a search engine.

## Edge cases

| Case                                                                          | What happens                                                                                                                                          |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| The clean-up stops halfway                                                    | Each kind is done in small groups; the next turn goes on                                                                                              |
| Something must be deleted while a refund, chargeback or privacy request waits | It stays until that is finished. An open order holds back nothing any more after its 7 years: also a request to erase that waited for it goes on then |
| The previous version is needed after a change of tables                       | Changes only add, so it works. Removing is done in the release after it                                                                               |
| A deploy was cut off                                                          | "Deploy" once more: each step can be done twice                                                                                                       |
| Memory almost full                                                            | Dokploy's notification, when the owner switched it on. A full disk gives none: the guide says when to look                                            |
| The clock changes                                                             | Jobs follow the Dutch clock, the copies follow UTC                                                                                                    |
| Photos are replaced during a copy                                             | The next copy, a night later, has them                                                                                                                |
