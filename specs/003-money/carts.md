# The Example Carts

**Plan**: [plan.md](plan.md), rules A1 to A12 | **Proves**: SC-002, money check 4

112 carts. Each is one entry in `shop/tests/carts/`, with its input and the expected amounts per line, per rate and in total. All dishes and prices are invented.

## How the expected amounts are made

1. Builder B works them out from today's code: `src/ThirdParty/Bundle`, `Loyalty`, `Woo`, `Checkout`, and WooCommerce 11.4.1 (`class-wc-discounts.php`, `class-wc-cart-totals.php`, `class-wc-tax.php`). Never from `calculateAmounts`, which builder A writes.
2. Each entry has `steps`: the sums in between, so another person can follow them.
3. The second reader works them out again without looking at the first answer. Two different answers go back to the code.
4. In the final round `current-shop.php` puts the same carts through the current shop on the lead's own computer and writes its amounts. The runner compares three things: expected, current shop, new shop. It is written now and not started.
5. A difference on purpose has `difference` with the reason. It goes on the owner's list (SC-002). A cart about something the current shop cannot do has `onlyNew: true` and is not sent to it.

Live settings at the start: "sequential" on, prices with VAT, VAT per line, 1 point per euro rounded down, €0.05 per point, from 50 points, no maximum, deposit off, 100 items, 20 of one dish, 50 kg. A cart names only what differs.

## Dishes in the examples

| Name | Price | VAT | Choices |
| --- | --- | --- | --- |
| Grill | €12.45 | 9% | Sauce, one, required: garlic €0, truffle €0.75. Extra, several: cheese €1.00, egg €1.25 |
| Toast | €7.95 | 9% | Bread, one: white €0, brown €0.35 |
| Soup | €5.50 | 9% | |
| Fries | €3.33 | 9% | |
| Mint tea | €2.95 | 9% | |
| Beer | €3.70 | 21% | Deposit €0.15 where named |
| Wine | €18.99 | 21% | |
| Sample | €0.01 | 9% | |
| Gift | €0.00 | 9% | |
| Feast | €24.00 | 9% | Preorder where named |

## Lines, choices and VAT

| # | Cart | Proves |
| --- | --- | --- |
| 1 | 1 Soup | Smallest order, VAT inside the price |
| 2 | 3 Fries | VAT per line, not per piece (A8) |
| 3 | 1 Fries, 1 Fries on another line with a note | VAT per line differs from the VAT of the sum |
| 4 | 1 Grill, garlic | Choice without a price |
| 5 | 1 Grill, truffle, cheese, egg | Extra prices added (A1) |
| 6 | 7 Grill, truffle | Extra price times the amount |
| 7 | 1 Grill garlic, 1 Grill truffle | Two lines of one dish |
| 8 | 1 Beer | 21% |
| 9 | 1 Soup, 1 Beer | Two rates, totals per rate |
| 10 | 20 Mint tea, 20 Fries, 20 Beer | Many pieces, two rates |
| 11 | 1 Sample | One cent, VAT zero |
| 12 | 11 Sample | VAT of eleven cents |
| 13 | 1 Gift, 1 Soup | Dish without a price keeps its place |
| 14 | 1 Wine, 3 Toast brown | Rates with odd cents |
| 15 | 1 Grill where the dish has an own price for cheese, €0.60 | Price per dish wins over the group's |
| 16 | 1 Toast at an offer price of €6.49 | Offer is the basic price |

## Coupons, percentage

| # | Cart | Proves |
| --- | --- | --- |
| 17 | 2 Soup, 10% | Even division |
| 18 | 1 Grill garlic, 10% | €1.245 is rounded half down to €1.24 (A4) |
| 19 | 3 Fries, 10% | Down per line, missing cent back |
| 20 | 1 Fries, 1 Mint tea, 1 Soup, 10% | Missing cents to the dearest dish first |
| 21 | 1 Toast, 1 Toast brown, 1 Fries, 7% | Several missing cents over several lines |
| 22 | 2 Soup on two lines, 15% | Equal prices: cart order decides |
| 23 | 1 Soup, 1 Beer, 10% | Discount in both rates |
| 24 | 1 Grill, 100% | Everything free, nothing to pay |
| 25 | 5 Grill truffle, 1 Wine, 12.5% | Percentage with a decimal |
| 26 | 1 Sample, 10% | Discount of nothing |
| 27 | 2 Soup and 1 Mint tea, 10% from €13.95 | Exactly the minimum counts |
| 28 | Same, 10% from €13.96 | One cent below: refused with `coupon_minimum` |
| 29 | Soup, Beer, minimum €9.00, only reached with VAT | Minimum counts with VAT (M15) |

## Coupons, amounts, and several together

| # | Cart | Proves |
| --- | --- | --- |
| 30 | 2 Soup, €2.00 off | Amount per piece (A5) |
| 31 | 3 Fries, €2.00 off | 66 cents each, last 2 cents one per piece |
| 32 | 1 Wine, 3 Fries, €5.00 off | Per piece, not by price: cents move between 21% and 9% |
| 33 | 1 Mint tea, 1 Wine, €8.00 off | A line that is too cheap gives its rest to the others |
| 34 | 1 Soup, €10.00 off | Never below zero |
| 35 | 1 Gift, 1 Soup, €1.00 off | A dish without a price does not count as a piece |
| 36 | 4 Soup, €0.03 off | Less than one cent per piece |
| 37 | 3 Toast, €1.50 off per product | Amount per product (A3) |
| 38 | 2 Mint tea, €3.50 off per product | Per product, not more than the price |
| 39 | 2 Grill, 10% then 5% | One after the other, not added up |
| 40 | Same, 5% then 10% | Order of adding changes the cents |
| 41 | 2 Grill, €3.00 off, added before 10% | Percentage still goes first (A2) |
| 42 | 2 Grill, €0.50 per product, 10%, €3.00 off | All three kinds in their order |
| 43 | 2 Grill, €3.00 off and €2.00 off, larger one added first | Two fixed amounts: order of adding |
| 44 | 1 Soup, 1 Beer, €6.00 off and €4.00 off | The second amount meets what is left |
| 45 | 10% that stands alone, with 5% | Second refused with `coupon_stands_alone` |
| 46 | 10% with an end date of yesterday | `coupon_expired` |

## Welcome offer

| # | Cart | Proves |
| --- | --- | --- |
| 47 | 2 Soup, 1 Fries, offer 10% from €15 remembered | Not there yet at €14.33 |
| 48 | Same with 1 Mint tea more | Comes by itself at €17.28 |
| 49 | 48 with the Mint tea removed again | Goes away and stays remembered |
| 50 | 3 Soup, another coupon, offer remembered | Offer is not applied |
| 51 | 3 Soup, offer, phone number of an earlier order | Refused, with the new total |
| 52 | 3 Soup, offer, email address of an earlier order in capitals | Refused |

## Points

| # | Cart | Proves |
| --- | --- | --- |
| 53 | 1 Grill garlic | 12 points earned, rounded down |
| 54 | 1 Grill garlic, 1 Toast brown, rounding set to `round` | 21 points at €20.75 |
| 55 | 2 Soup, 1.5 points per euro | Rate with a decimal |
| 56 | 3 Soup, 50 points | Minimum, €2.50 off |
| 57 | 3 Soup, 49 points | `points_minimum` |
| 58 | 1 Wine, 3 Fries, 100 points | Points per piece, like an amount |
| 59 | 1 Mint tea, 100 points | Only €2.95 given: 59 points taken |
| 60 | 1 Soup, 111 points at €0.05 | €5.50 given: 110 points taken |
| 61 | 1 Soup, 200 points at €0.03 | €5.50 given: 183.33 is rounded up to 184 points |
| 62 | 4 Soup, 200 points, maximum 20% | Maximum on the dishes: €4.40 |
| 63 | 4 Soup, 10% coupon, 200 points, maximum 20% | Maximum counts before the coupon |
| 64 | 4 Soup, 200 points, maximum €5 | Fixed maximum |
| 65 | 2 Grill, 10% then 60 points | Points after the percentage |
| 66 | 2 Grill, €3.00 off, 60 points, points added first | Points and amount: order of adding |
| 67 | 1 Soup, 110 points | Free order: received at once, earns nothing |

## Packages

Package P1: 1 Grill, 1 Toast, 2 Mint tea. P2: 2 Soup, 1 Beer. P3: 3 Fries.

| # | Cart | Proves |
| --- | --- | --- |
| 68 | P1, 10% | Saving on the basic price (A6) |
| 69 | P1, 10%, with truffle and cheese | Extra prices are not discounted |
| 70 | P1, €4.00 off | Fixed discount |
| 71 | P1, fixed price €22.50 | Fixed price |
| 72 | P1, rule `sum` | No saving |
| 73 | P1, fixed price above the sum | Never negative |
| 74 | P2, 10% | Saving over two rates, VAT per rate |
| 75 | P2, 12.5% | €1.8375 is rounded to €1.84, rest cents in the VAT |
| 76 | P3, 10% | Last cent over equal lines |
| 77 | 2 x P1 with the same choices | Rounded per copy, then added |
| 78 | 2 x P1 with different choices | Two copies, one saving each |
| 79 | P1 and P2 | Two packages |
| 80 | P1 and 1 Grill apart | The dish outside gets no saving |
| 81 | P1 with one Mint tea missing | Not complete: no saving |
| 82 | P1, 10%, and coupon 10% | Coupon on full line prices, package taken off last |
| 83 | P1, €20.00 off, and coupon €25.00 | Together more than the price: stops at zero |
| 84 | P2, €9.00 off, and coupon €4.50 | Cents move to the line with the other rate. `difference` |
| 85 | P2, 50%, and 120 points | Same with points. `difference` |
| 86 | P1, coupon, 50 points | All three on the same lines |
| 87 | P1 with a dish at an offer price | Saving on the offer price |

## Deposit

| # | Cart | Proves |
| --- | --- | --- |
| 88 | 6 Beer, deposit separate | Own line, 0% VAT (A9) |
| 89 | 6 Beer, 1 Soup, separate, 10% | Discount leaves the deposit alone |
| 90 | 6 Beer, separate, 50 points | Same for points, and points earned without it |
| 91 | 6 Beer, separate, 100% | Only the deposit is left to pay |
| 92 | 6 Beer, deposit included | Part of the price, shown apart |
| 93 | 6 Beer, included, 10% | Discount on the whole price, as today |
| 94 | P2 with separate deposit | Package saving without deposit |
| 95 | 6 Beer, separate, maximum 20% on points | Maximum without deposit |

## Limits and preorders

| # | Cart | Proves |
| --- | --- | --- |
| 96 | 20 Fries | Allowed |
| 97 | 21 Fries | `too_many_of_dish` |
| 98 | 19 Mint tea and P1 | Dishes in packages count: refused |
| 99 | 100 pieces over 6 dishes | Allowed |
| 100 | 101 pieces | `too_many_items` |
| 101 | 6 dishes of 9 kg | `too_heavy` |
| 102 | 1 Feast for Saturday, 1 Soup | One pickup day for the whole order |
| 103 | Feast for Saturday and one for Sunday | `preorder_other_day` |
| 104 | 1 Feast after its order time | `preorder_too_late` |

## Refunds and changes

The current shop refunds an amount without lines (`CancellationRefund.php:42`) and has no VAT per refund. So only the points of 105 to 108 come from today's code. Their amounts and VAT, and all of 109 to 112, are rules of the new shop (FR-047, M8, M13) and have `onlyNew`.

| # | Order | Proves |
| --- | --- | --- |
| 105 | Cart 86, 1 Mint tea refunded | Share of every discount, VAT, points earned and spent |
| 106 | Cart 23, €3.00 refunded | Free amount over two rates |
| 107 | Cart 105, then all that is left | Two refunds equal the order, per rate |
| 108 | Cart 89, everything refunded before pickup | Deposit goes back too; this is a cancel |
| 109 | Cart 82, one dish of the package removed by the owner | Package saving goes, coupon stays |
| 110 | Cart 48 paid, Mint tea removed | Coupon stays below the minimum; difference paid back |
| 111 | Cart 48 paid, 1 Wine added | Discounts calculated again, open difference |
| 112 | Preorder before a change of the rate, collected after it, for both values of `ordering.vatDay` | Rate by date (FR-053) |
