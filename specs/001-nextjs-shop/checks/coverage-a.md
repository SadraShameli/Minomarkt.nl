# Check A: Requirements FR-001 to FR-045 (L017)

Lines 7 to 55 of [coverage.md](../coverage.md). Every promise of the full text in [spec.md](../spec.md) was followed through the code from its start to its end. All of it was judged by reading: no shop was started and no test was run.

Paths start in `shop/`. `web` is `apps/web/src`, `medusa` is `apps/medusa/src`.

| Line | Main file | Result |
| --- | --- | --- |
| FR-001 | `web/features/menu/catalogue/filter-dishes.ts`; addresses, also of allergens: `selection.ts` beside it; dish page: `web/features/dish/page/dish-opening.tsx` | built |
| FR-002 | `medusa/workflows/cart/check-line.ts` (refuses); warning: `web/features/menu/dish-notices.tsx`; choices with their reason: `web/features/dish/choice-group.tsx` | built |
| FR-003 | `web/features/menu/dish-notices.tsx`; packages: `web/features/dish/package-steps.tsx`; consent: `medusa/workflows/menu/save-allergens.ts`, `web/features/account/server/allergen-question.tsx`; at pickup: `medusa/admin/widgets/order-amounts.tsx`; publishing asks: `medusa/workflows/catalogue/may-publish.ts` | built |
| FR-004 | `packages/shared/src/choices/visible-groups.ts`, `web/features/dish/choice-state.ts`, `medusa/workflows/cart/check-line.ts` | built |
| FR-005 | `medusa/workflows/search/search-shop.ts`; pages: `page-documents.ts`; synonyms: `synonyms.ts` | built |
| FR-006 | `medusa/workflows/menu/related-dishes.ts`, `send-review.ts`, `save-dish-for-customer.ts`; `web/features/reviews/dish-reviews.tsx` | built |
| FR-007 | `medusa/workflows/checkout/read-status.ts`, `web/components/page/opening-text.ts` | built |
| FR-008 | `packages/money/src/calculate-amounts.ts`; no dish without a rate: `medusa/workflows/catalogue/may-publish.ts` | built |
| FR-009 | `packages/money/src/calculate-amounts.ts`, `medusa/workflows/place/save-line-amounts.ts` | built |
| FR-010 | `medusa/workflows/cart/join-carts.ts`, `change-line.ts`, `change-package.ts`, `restore-line.ts`; extras: `medusa/workflows/cart-reading/read-extras.ts`; how long: `web/features/cart/server/cart-cookie.ts` | built |
| FR-011 | `medusa/workflows/cart/check-limits.ts`; the explanation: `web/components/problem-text/cart.ts` | built |
| FR-012 | `medusa/workflows/cart/apply-remembered.ts`, `check-coupon.ts`, `packages/money/src/calculate-amounts.ts` | built |
| FR-013 | `medusa/workflows/cart/package-lines.ts`, `change-package.ts` | built |
| FR-014 | `medusa/workflows/cart/check-coupon.ts`; limit per customer: `medusa/modules/coupons/service.ts`; welcome offer: `web/features/cart/welcome/remember-offer.tsx` | built |
| FR-015 | `medusa/workflows/orders/order-points.ts` (pending, not picked up, refunds in proportion, setting for cancelled orders); spending: `packages/money/src/points.ts`; next expiry: `web/features/account/points/points-page.tsx` | built |
| FR-016 | `medusa/workflows/checkout/read-pickup-for-cart.ts`, `medusa/workflows/cart/check-line.ts` | built |
| FR-017 | `web/features/checkout/schema.ts`, `draft.ts`; SMS without an address: `medusa/workflows/messages/queue-message.ts` | built |
| FR-018 | `medusa/workflows/checkout/read-order-view.ts`, `web/features/order/order-state.ts` | built |
| FR-019 | `medusa/modules/pickup/times.ts`; the number of days in the texts: `web/blocks/ordering-facts/facts-from-settings.ts`; no time left: `web/components/problem-text/checkout.ts` | built |
| FR-020 | `medusa/workflows/payments/expire-hold.ts`, `take-again.ts`, `medusa/workflows/orders/not-picked-up.ts` | built |
| FR-021 | `web/features/order/pay/ways-to-pay.ts`; paying in the shop: `medusa/workflows/payments/cash-payment.ts` | built |
| FR-022 | `web/features/order/pay/order-conditions.tsx`, `seller-details.tsx`, `cooling-off-text.ts`; "was" price: `medusa/workflows/menu/dish-price.ts`; price history: `medusa/workflows/hooks/prices.ts`; reviews explained: `web/features/reviews/dish-reviews.tsx` | built. A seller detail without a value is hidden, so the VAT number must be filled in before going live |
| FR-023 | `medusa/workflows/orders/switch-ordering.ts`; staff may still enter an order: `medusa/workflows/place/check-before-order.ts` | built |
| FR-024 | `medusa/workflows/place/save-line-amounts.ts` | built |
| FR-025 | `medusa/workflows/payments/settle-payment.ts`, `decide-payment.ts` | built |
| FR-026 | `medusa/workflows/payments/decide-payment.ts`, `return-payment.ts` | built |
| FR-027 | `medusa/workflows/refunds/book-chargeback.ts`, `medusa/workflows/payments/sync-outside.ts` | built |
| FR-028 | `medusa/workflows/account/ask-sign-in-link.ts`, `sign-in-with-password.ts`, `google.ts`, `email-change.ts`, `email-undo.ts` | built |
| FR-029 | `medusa/workflows/account/read-orders.ts`, `order-again.ts`, `claim-orders.ts` | built |
| FR-030 | `medusa/workflows/customers/export-person.ts`, `start-erasing.ts`, `erase-person.ts`; screen: `medusa/admin/routes/klantgegevens` | built |
| FR-031 | `medusa/modules/points/service.ts`; screen: `medusa/admin/routes/punten`, `medusa/workflows/customers/read/points-list.ts` | built |
| FR-032 | `medusa/modules/staff/access/actions.ts`, `medusa/telegram/commands`, `medusa/admin/routes` | open: the actions in the dashboard and the 33 Telegram commands are there. The maintenance commands are not: `search.ts`, `availability.ts` and `choices.ts` (P28-T032), `orders.ts`, `pickup.ts`, `preorders.ts`, `print.ts` and `reminders.ts` (P28-T033) are missing in `medusa/scripts/shop` |
| FR-033 | `medusa/workflows/orders/not-picked-up.ts`, `hand-over.ts`, `medusa/workflows/staff-orders/step-many.ts` | built |
| FR-034 | `medusa/workflows/orders/delay-order.ts`, `close-day.ts`, `medusa/workflows/staff-orders/confirm-enter.ts` | built |
| FR-035 | `medusa/workflows/catalogue/set-availability.ts`, `return-availability.ts` | built |
| FR-036 | `medusa/workflows/customers/read/find-people.ts`, `correct-customer.ts` | built |
| FR-037 | `medusa/workflows/telegram/sync-card.ts`; old cards: `medusa/telegram/screens/old-button.ts` | built. An old button finds its order only after the data move has written `old_id` (P30) |
| FR-038 | once per event: `medusa/workflows/messages/raise-alert.ts` (key per case, subject and event); texts: `packages/emails/src/chat`; orders: `medusa/workflows/place/order-received.ts`, `medusa/jobs/order-alerts.ts`; money: `medusa/workflows/payments/settle-payment.ts`, `sync-outside.ts`, `medusa/workflows/refunds/send-refund.ts`; stock: `medusa/workflows/stock/report-stock.ts`; points: `medusa/workflows/orders/order-points.ts`; dishes: `medusa/workflows/catalogue/check-dish.ts`; bot: `medusa/workflows/telegram/follow-membership.ts` | built (judged by the reader of check D). All 17 lines of the inventory are raised by the shop itself, each text names the order, dish or person and what to do. A new account goes to the dashboard and the mailbox; in the chat it is off until the owner switches it on (017 tasks.md, P17-T036) |
| FR-039 | `medusa/admin/i18n/index.ts`, `medusa/admin/routes` | built |
| FR-040 | `medusa/modules/staff/access/confirm.ts` | built |
| FR-041 | `medusa/workflows/staff/remove-staff.ts`, `medusa/modules/staff/access/require-staff.ts`; content admin: `web/content/sign-in`; Telegram: `medusa/telegram/access.ts` | built |
| FR-042 | `medusa/api/middlewares.ts` (views), `medusa/modules/staff/access/confirm.ts` (refused, cancelled, expired) | built |
| FR-043 | `medusa/workflows/printing/connector/begin.ts` (a changed receipt is refused at the last moment), `claim.ts`; screen: `medusa/admin/routes/bonnen` | built. Paired stations keep their key only when P30-T019 moves it unchanged |
| FR-044 | `medusa/jobs/morning-report.ts`, `evening-report.ts`, `medusa/workflows/reports/read`, `make-report.ts`; screen: `medusa/admin/routes/cijfers` | built |
| FR-045 | `medusa/workflows/reports/read/view.ts` (refuses a report without a date or explanation), `standard/read.ts`, `tax.ts`, `deposits.ts` | built in `6633bc5b`: the standard, VAT, deposit and Mollie reports and the order download did not say everything that is counted |

## Exported, but nothing calls it

For the clean-up; none of these makes a line above open.

- `web/server/shop.ts`: `changeCustomer`. `web/server/content.ts`: `readQuestionGroups`, `readArticleById`. Removed on 2026-12-27
- `medusa/modules/staff/access/telegram-person.ts`: `requireTelegramPerson`. Removed on 2026-12-27
- `medusa/workflows/reports/read/tax.ts`: `readTaxReport`, only used by tests. Removed on 2026-12-27
- `forgetCompounds`, `menuFileAddress`, and `errorSchema`, `pairedSchema` and `requestedSchema` in `packages/print/src/printing/contracts.ts`.
- Waiting for the data move (P30), so keep: `readTaxLines`, `differsFromOld`, `layBesideOld`, `drawingOfOldIcon`.
