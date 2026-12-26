# Contract: Medusa's Hooks

Medusa allows one handler per hook. Each hook below has one file and one owner. Nobody else adds a handler. Read from Medusa 2.25.5's source on 26 December 2026.

All files are in `shop/apps/medusa/src/workflows/hooks/`. Owner of all: P02, the money group of the foundation.

| Workflow and hook | File | What the handler does |
| --- | --- | --- |
| `completeCartWorkflow` `validate` | `complete-cart.ts` | Does nothing when the cart already has an order. Otherwise takes the pickup place, coupon use and points, each under its own small lock, with the cart as key and an own end time. Has an undo that frees all three when a later step fails |
| `refreshCartItemsWorkflow` `afterPromotionsApplied` | `refresh-cart.ts` | `applyAmounts`: reads the cart again, takes today's prices of dish and choices, runs `calculateAmounts`, removes every adjustment and writes ours |
| `updateCartPromotionsWorkflow` `setPromotionContext` | `promotion-context.ts` | Our own basket amount for the minimum (M15) |
| `updateCartPromotionsWorkflow` `validate` | `promotion-context.ts` | Refuses a code that is not on the cart yet, unless `add-coupon`, `restore-line` or the remembered offer put their marker in `additional_data`. Medusa starts this workflow itself for every new cart, so refusing every other start would break `make-cart` |
| `addToCartWorkflow` `validate`, `updateLineItemInCartWorkflow` `validate` | `cart-lines.ts` | Refuses a line without checked choices |
| `updateCartWorkflow` `validate`, `createCartWorkflow` `validate` | `cart-lines.ts` | Both refuse another region or currency; `createCartWorkflow` also refuses `promo_codes`. `updateCartWorkflow` takes the codes out before this hook, so codes sent with a change of a cart are refused in `promotion-context.ts` |
| `refundPaymentWorkflow` `paymentRefunded` | `payment-refunded.ts` | `book-refund` (M8). The hook gets no key: the row is found by the keys of the refunds in the payment |
| `upsertTaxLinesWorkflow`, `updateTaxLinesWorkflow` and the order's `updateOrderTaxLinesWorkflow`: `setTaxLineContext` | `tax-day.ts` | Reads `vat_rate` and passes the tax day and the percentage of each class to our VAT provider, which cannot read our tables itself. When `ordering.vatDay` is the pickup day and that day changes, `set-details` refreshes with `force_refresh`, because Medusa makes new VAT lines only for the lines passed to it |
| `createProductsWorkflow` `productsCreated`, `updateProductsWorkflow` `productsUpdated` | `products.ts` | Saves the version, and writes `price_change`: a change of a product writes prices without the hook of the variant. Publishing without a VAT rate is refused earlier, in the route, because a hook comes after the write |
| `updateProductVariantsWorkflow` `productVariantsUpdated`, `createProductVariantsWorkflow` `productVariantsCreated` | `prices.ts` | Writes `price_change`, once per real change also when both hooks run. Price lists have no hook, so offers go only through `set-offer`. A job compares once an hour, for a price that came in another way |

**Not used, on purpose:** `orderCanceled`: it comes after the refunds, so an error there would undo the cancel but not the money. Also `beforePaymentAuthorization` and `orderCreated` in `completeCartWorkflow`. Medusa marks both `@ignore` and lists only `validate` as usable. What must happen after the order exists is in `place-order`.

**Order of things inside Medusa that the handlers rely on:**

- After a change in the cart, Medusa calculates VAT lines, then coupons, then calls `afterPromotionsApplied`, and then reads the cart again to set the amount to pay (`refresh-payment-collection.js`). So our discounts are in the amount to pay.
- If that amount changed, Medusa deletes the payment sessions of the cart. That is harmless: a cart never has a payment at Mollie.
- Only `refreshCartItemsWorkflow` calls `afterPromotionsApplied`. `updateCartPromotionsWorkflow` alone does not, so nobody of us starts it directly.
- Medusa registers coupon use only for adjustments with a `code`. Points and package discounts have none.
- Every update of Medusa checks this file first. A change in one of these orders stops the update.
