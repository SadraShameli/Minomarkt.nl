# Audit resolution

Date: 2026-11-04. All 18 findings in [the audit](../BUGS.md) have source repairs on `fix/audit-findings`.

Worktree: `/Users/sadrashameli/Personal/minomarkt-worktrees/fix-audit-findings`.
Initial base: release commit `f1950321de9ed6aa7a2d64d1d88d4447aecef97d`.
Release update `011c41ff` was merged into this branch in `b83619aa`, preserving its Google integration and module composition. No merge into release or deployment was performed. The original checkout was not edited by this implementation task.

## Resolution ledger

Every row below is implemented and passed the relevant focused probes and the full static gates. These are source and isolated-runtime results. Native WordPress, browser, gateway and provider acceptance remain unverified.

| Finding | Repair and observed evidence | Commits |
| --- | --- | --- |
| BUG-001 | Shared cart mutation queue preserves `2,3,2` intent and serializes cart writes. After an uncertain failure, synchronization must succeed before another write. Deferred request and recovery probes passed. | `b96b3d18` |
| BUG-002 | Automatic menus include a direct-parent remainder alongside child sections. Direct membership excludes descendants and products already represented in the branch. Actual fetcher probe queried child `20` and parent `10` with descendant inclusion disabled for the remainder. | `0e5f95a1` |
| BUG-003 | Complete raw size prices undergo one WooCommerce display conversion through the shared display-price owner. The EUR 10 base plus EUR 4 delta at 9% produces EUR 10.90 and EUR 15.26. | `0e5f95a1` |
| BUG-004 | An already display-adjusted variable minimum is formatted directly. The probe produced EUR 10.90 without a second tax conversion. | `0e5f95a1` |
| BUG-005 | Cart-page responses use shared header counts, totals, events and toast handling. A zero-count response cleared and hid both header badges; malformed partial responses failed boundary validation. | `b96b3d18` |
| BUG-006 | Menu items receive the image-visibility setting explicitly. Actual Twig rendering with images disabled performed no image lookup and emitted no product image. | `0e5f95a1` |
| BUG-007 | Every unsettled loyalty redemption rejects checkout; the pay-order adapter reports an error notice. Injected persistence failure blocked both paths. | `973f3255` |
| BUG-008 | Aggregate option demand is checked across configurations, bundles and quantity changes, then reserved under product/group/order locks before payment. Stock 1 rejected quantity 2; a second MySQL connection could not reserve the final unit. | `a033ea2e` |
| BUG-009 | Current choices are revalidated at cart, checkout and payment boundaries. Unknown stored identities remain reviewable. Unavailable, removed and missing required choices were rejected; Store API variation-parent capture and nested/forged payload checks passed. | `a033ea2e` |
| BUG-010 | Durable allocation records track reservations, commitments, physical consumption and returns. Cancellation restores the recorded outstanding amount once. Consume/cancel/reopen/pending callbacks, partial/full refunds, duplicate refund IDs, edited quantities, failed writes and reconciliation probes passed. | `a033ea2e` |
| BUG-011 | Expiry replays point lots and consumption chronologically. Manual credits remain separate; refunds retain the original lot expiry. Twelve ledger scenarios and two explicitly rejected ambiguous histories passed. | `973f3255` |
| BUG-012 | Every totals pass starts from each configured line's raw base before upstream pricing and applies option deltas afterward. Two EUR 10 products with EUR 4 options both became EUR 14. Repeated calculations, upstream percentage pricing, native view filters, option removal and shared product objects passed. | `f8e29801` |
| BUG-013 | Only a freshly verified session/customer/cart-hash resumption excludes its own live pickup hold. Expired invoice holds renew under the slot lock before payment, after a fresh capacity check. Own/foreign/expired holds, lead/opening rules, renewed old orders and DST duration checks passed. A separate deterministic payment-transition race reproduced on the prior source and passed with one capacity snapshot. | `11421084`, `a033ea2e`, `85690cf3` |
| BUG-014 | Signed legacy availability callbacks translate into the normal permission-checked, audited admin action. Invalid signatures were rejected and the staff permission requirement was retained. The unsafe mutation handler was removed. | `df75c702` |
| BUG-015 | Result-returning mail submission distinguishes accepted, failed, disabled and missing-recipient outcomes; the native trigger adapter remains void. Sent markers follow acceptance only. Outcome/locale and two-connection recipient-lock probes passed. | `ebea2a0d` |
| BUG-016 | Catering validation uses form 1, fields 4 and 5. Supported string/array time values are normalized; optional empty values remain valid and 24:00 is rejected. Registration and timing probes passed. | `1b61e163`, `4de2163e` |
| BUG-017 | A scheduler rechecks fresh SQL state under its lock, persists a claim and records completion per command. The deterministic two-connection interleaving executed one due occurrence once. Independent records, legacy migration, failed claims and failure exit codes passed. | `4ba45cea` |
| BUG-018 | A SQL outbox durably references the Gravity Forms entry before confirmation. Failed submissions remain retryable, with bounded backoff, Retry-After, destination/contact deduplication and withdrawal/erasure handling. Confirmation reflects accepted, pending or failed work and retains native AJAX wrapper IDs. Failure/retry/deduplication/privacy/persistence/confirmation probes passed. | `5b543260`, `a033ea2e` |

## Inventory design and recovery

ACF product option bindings remain the canonical physical counter. The allocation table records reservations and movements; it does not introduce a second editable stock count. Order locks, sorted product locks and sorted group locks serialize inventory work. Administrative ACF saves and availability changes participate in the same locks, and reads refresh their projections inside those locks.

A reservation can expire. A paid commitment cannot expire merely because its physical counter write failed. Promotion to a durable commitment precedes atomic counter materialization. Physical counter writes and the corresponding allocation transition share a transaction, requiring InnoDB for the allocation and product-metadata tables. A database-trigger probe demonstrated that journal failure rolled back the physical counter; a separate counter failure preserved a commitment that subsequently recovered.

Refund identities survive reopen cycles. Already restocked units stay excluded when an order reopens. Restoration uses the recorded amount, including partial refunds, rather than the order item's current editable quantity. Missing tracked counters fail into review instead of inventing a successful return. Unknown historical stock movements are never guessed.

`mino options reconcile` runs every five minutes through the existing scheduler. It scans bounded batches of reserved/committed allocations and review-marked orders. `mino options reconcile --order=<id>` retries a specific order after its cause is corrected. Failures retain the review flag and report failure. Historical orders lacking movement records require a separate verified data repair; this work did not reconstruct or mutate production history.

An order requiring option-stock review cannot progress through the application admin status action. Native WordPress administration and third-party status-changing integrations were not exercised.

## Newsletter and mail recovery

`mino newsletter signups` runs every five minutes. `--entry=<id>` processes a specific entry; `--entry=<id> --retry` resets a failed job after its cause is corrected. Jobs retain entry references rather than duplicating contact details. Unsubscribe and erasure cancel associated work.

Email acceptance means the configured mail callback accepted submission. It does not prove inbox delivery. A crash after provider acceptance and before local persistence can remain ambiguous; no exactly-once delivery guarantee is claimed. The newsletter provider's contact operation and destination/contact deduplication make retry behavior deliberate.

## Verification performed

The final regression pass executed 17 scratch probe programs using actual application owners with boundary substitutes. Database scenarios used a disposable MySQL 8.4 container, a PDO-backed wpdb boundary and two independent connections. No production database was involved. Fixtures deliberately injected unavailable choices, transport failures, database write failures and conflicting requests. Their expected error logs are evidence of the failure paths being exercised.

The programs covered catalog/tax/forms, parent-category queries, actual Twig rendering, Telegram translation/permissions, loyalty replay/rejection, repeated option pricing, pickup/inventory lifecycle, inventory CLI recovery, scheduler interleaving, email outcomes/locking, newsletter persistence/retries and three cart ordering/recovery/header scenarios. They did not bootstrap WordPress or replace a native end-to-end session. Scratch programs were removed after recording these results, consistent with repository guidance against adding test scaffolding to this project.

Every implementation commit passed the repository pre-commit `make lint` gate. This runs package sorting, ESLint/Stylelint with formatting, TypeScript checking, PHP formatting, Twig lint and PHPStan level 8. The final application gate after release integration reported zero PHPStan errors and zero Twig notices, warnings or errors. Correct vendor type declarations were added for ACF settings and conditional WooCommerce order-query results; no suppressions, baseline entries or checker relaxations were added. No frontend build was run, as required by project instructions.

Structural discovery used codebase-memory MCP. Changed/new worktree files outgrew the recorded graph snapshot, so their source and relevant installed WooCommerce/Gravity Forms/ACF contracts were read directly. Graph edges alone were not used as proof of vendor hook behavior.

## Remaining verification limits

No live browser/manual checkout, complete WordPress boot, real concurrent gateway callback, SMTP delivery, Telegram mutation, Brevo request, production catalog/tax inspection or deployment validation was performed. The repository has no automated suite. The deterministic probes and static gates support the repairs; they do not establish production acceptance.

Cart ordering is scoped to this application's coordinator in one browser execution context. It does not provide server-side ordering across independent tabs or unrelated clients. Inventory database transactions were exercised with the inspected native hook flow; arbitrary third-party wrappers around those hooks remain unverified.

The disposable test database and scratch files were removed after verification. Dependencies copied into this isolated worktree are ignored and were not committed. Release, production data and the original checkout's unrelated working changes were not modified by this task.
