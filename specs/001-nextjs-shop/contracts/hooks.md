# Contract: Medusa's Hooks

Medusa allows one handler per hook. Each hook below has one file and one owner. Nobody else adds a handler. Read from Medusa 2.25.5's source on 26 December 2026.

All files are in `shop/apps/medusa/src/workflows/hooks/`. Owner of all: the money group of the foundation.

| Workflow and hook | File | What the handler does |
| --- | --- | --- |
| `completeCartWorkflow` `validate` | `complete-cart.ts` | Does nothing when the cart already has an order. Otherwise takes the pickup place, coupon use and points, each under its own small lock, with the cart as key and an own end time. Has an undo that frees all three when a later step fails |
| `refreshCartItemsWorkflow` `afterPromotionsApplied` | `refresh-cart.ts` | `applyAmounts`: reads the cart again, takes today's prices of dish and choices, runs `calculateAmounts`, removes every adjustment and writes ours |
| `updateCartPromotionsWorkflow` `setPromotionContext` | `promotion-context.ts` | Our own basket amount for the minimum (M15) |
| `updateCartPromotionsWorkflow` `validate` | `promotion-context.ts` | Refuses a start that does not come from Medusa's own refresh |
| `addToCartWorkflow` `validate`, `updateLineItemInCartWorkflow` `validate` | `cart-lines.ts` | Refuses a line without checked choices |
| `updateCartWorkflow` `validate`, `createCartWorkflow` `validate` | `cart-lines.ts` | Refuses `promo_codes`, another region or another currency |
| `refundPaymentWorkflow` `paymentRefunded` | `payment-refunded.ts` | `book-refund` (M8) |
| `upsertTaxLinesWorkflow`, `updateTaxLinesWorkflow` and the order's `updateOrderTaxLinesWorkflow`: `setTaxLineContext` | `tax-day.ts` | Passes the tax day to our VAT provider |
| `createProductsWorkflow` `productsCreated`, `updateProductsWorkflow` `productsUpdated` | `products.ts` | Saves the version. Publishing without a VAT rate is refused earlier, in the route, because a hook comes after the write |
| `updateProductVariantsWorkflow` `productVariantsUpdated`, `createProductVariantsWorkflow` `productVariantsCreated` | `prices.ts` | Writes `price_change`. Price lists have no hook, so offers go only through `set-offer`. A job compares once an hour, for a price that came in another way |

**Not used, on purpose:** `orderCanceled`: it comes after the refunds, so an error there would undo the cancel but not the money. Also `beforePaymentAuthorization` and `orderCreated` in `completeCartWorkflow`. Medusa marks both `@ignore` and lists only `validate` as usable. What must happen after the order exists is in `place-order`.

**Order of things inside Medusa that the handlers rely on:**

- After a change in the cart, Medusa calculates VAT lines, then coupons, then calls `afterPromotionsApplied`, and then reads the cart again to set the amount to pay (`refresh-payment-collection.js`). So our discounts are in the amount to pay.
- If that amount changed, Medusa deletes the payment sessions of the cart. That is harmless: a cart never has a payment at Mollie.
- Only `refreshCartItemsWorkflow` calls `afterPromotionsApplied`. `updateCartPromotionsWorkflow` alone does not, so nobody starts it directly.
- Medusa registers coupon use only for adjustments with a `code`. Points and package discounts have none.
- Every update of Medusa checks this file first. A change in one of these orders stops the update.
