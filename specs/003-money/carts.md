# The Example Carts

**Plan**: [plan.md](plan.md), rules A1 to A12 and R1 to R4 | **Expected amounts**: [cart-amounts.md](cart-amounts.md) | **Proves**: SC-002, money check 4

112 carts. Each is one entry in `shop/tests/carts/`, with its input and the expected amounts per line, per rate and in total. All dishes and prices are invented. Every cart names every rule it needs, so two people reach the same cents. **Builder A does not open cart-amounts.md before T016 and T017 are written.**

## How the expected amounts are made

1. They stand in [cart-amounts.md](cart-amounts.md). They were made on 26 December 2026 with today's own code: WooCommerce 11.4.1 and the theme's package and points classes, started by a script outside the repository, on these dishes. A second script worked out rules A1 to A12 in whole cents by itself. The two agree on every cart, except 84 and 85, and on some 3,800 random carts, except where A7 or A8 differs on purpose. Builder B copies the amounts and writes the `steps`. The code of today that decides: `src/ThirdParty/Bundle`, `Loyalty`, `Woo`, `Checkout`, and WooCommerce 11.4.1 (`class-wc-discounts.php`, `class-wc-cart-totals.php`, `class-wc-tax.php`). Never from `calculateAmounts`, which builder A writes. A cart that does not fit is a question for the lead, not a change of the amount.
2. Each entry has `steps`: the sums in between, so another person can follow them.
3. The second reader works 30 of them out again without looking at cart-amounts.md, and then compares. Two different answers go back to the code.
4. In the final round `current-shop.php` puts the same carts through the current shop on the lead's own computer and writes its amounts. The runner compares three things: expected, current shop, new shop. It is written now and not started.
5. A difference on purpose has `difference` with the reason. It goes on the owner's list (SC-002). A cart about something the current shop cannot do has `onlyNew: true` and is not sent to it.

Live settings at the start: "sequential" on, prices with VAT, VAT per line, 1 point per euro rounded down, €0.05 per point, from 50 points, no maximum, deposit off, 100 items, 20 of one dish, 50 kg. A cart names only what differs. Without a word Grill has garlic, Toast has white bread, and dishes and coupons stand in the order in which they were added. A refused coupon, dish or number of points leaves the cart without it; the amounts are of that cart.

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
| Feast | €24.00 | 9% | Preorder where named, for Saturday |
| Sunday feast | €24.00 | 9% | Preorder for Sunday. Only in cart 103: the pickup day belongs to the dish, so a second day takes a second dish |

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
| 21 | 1 Toast, 1 Toast brown, 1 Fries, 1 Soup, 7% | Two missing cents: one to each of the two dearest lines |
| 22 | 2 Soup on two lines, 15% | Equal prices: cart order decides |
| 23 | 1 Soup, 1 Beer, 10% | Discount in both rates |
| 24 | 1 Grill, 100% | Everything free, nothing to pay |
| 25 | 5 Grill truffle, 1 Wine, 12.5% | Percentage with a decimal |
| 26 | 1 Sample, 10% | Discount of nothing |
| 27 | 2 Soup and 1 Mint tea, 10% from €13.95 | Exactly the minimum counts |
| 28 | 2 Soup and 1 Mint tea, 10% from €13.96 | One cent below: refused with `coupon_minimum` |
| 29 | 1 Soup, 1 Beer, 10% from €9.00, only reached with VAT | Minimum counts with VAT (M15) |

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
| 39 | 1 Grill, 1 Toast brown, 10% then 5% | One after the other, not added up |
| 40 | 1 Grill, 1 Toast brown, 5% then 10% | Order of adding changes the total: one cent less than 39 |
| 41 | 2 Grill, €3.00 off, added before 10% | Percentage still goes first (A2) |
| 42 | 2 Grill, €0.50 per product, 10%, €3.00 off | All three kinds in their order |
| 43 | 1 Wine, 1 Beer, 1 Toast, €10.00 off and €5.00 off, larger one added first | Two fixed amounts: the other order gives 21% VAT of €2.32 instead of €2.31. It takes three lines, one of them too cheap; with two lines the order never changes a line |
| 44 | 1 Soup, 1 Beer, €6.00 off and €4.00 off | The second amount meets what is left |
| 45 | 2 Soup, 10% that stands alone, then 5% | Second refused with `coupon_stands_alone` |
| 46 | 2 Soup, 10% with an end date of yesterday | `coupon_expired` |

## Welcome offer

| # | Cart | Proves |
| --- | --- | --- |
| 47 | 2 Soup, 1 Fries, offer 10% from €15 remembered | Not there yet at €14.33 |
| 48 | 2 Soup, 1 Fries, 1 Mint tea, the same offer | Comes by itself at €17.28 |
| 49 | 48 with the Mint tea removed again | Goes away and stays remembered |
| 50 | 3 Soup, another coupon of 5%, offer 10% from €15 remembered | Offer is not applied |
| 51 | 3 Soup, offer 10% from €15, phone number of an earlier order | Refused, with the new total |
| 52 | 3 Soup, offer 10% from €15, email address of an earlier order in capitals | Refused |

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
| 66 | 1 Wine, 1 Beer, 1 Toast brown, 100 points and €10.00 off, points added first | Points and amount: the other order gives 21% VAT of €2.31 instead of €2.32 |
| 67 | 1 Soup, 110 points | Free order: received at once, earns nothing |

## Packages

Package P1: 1 Grill, 1 Toast, 2 Mint tea. P2: 2 Soup, 1 Beer. P3: 1 Grill, 1 Grill, 1 Fries, as three rows.

| # | Cart | Proves |
| --- | --- | --- |
| 68 | P1, 10% | Saving on the basic price (A6) |
| 69 | P1, 10%, Grill with truffle and cheese | Extra prices are not discounted |
| 70 | P1, €4.00 off | Fixed discount |
| 71 | P1, fixed price €22.50 | Fixed price |
| 72 | P1, rule `sum` | No saving |
| 73 | P1, fixed price €30.00, above the sum | Never negative |
| 74 | P2, 10% | Saving over two rates, VAT per rate |
| 75 | P2, 12.5% | €1.8375 is rounded to €1.84, rest cents in the VAT |
| 76 | P3, 10%, first Grill garlic, second Grill truffle | Three lines, two with the same basic price and the same rest: the last cent goes to the first of the two |
| 77 | 2 x P1, 5%, the same choices | Rounded per copy, then added: €1.32 twice, not €2.63 |
| 78 | 2 x P1, 5%, second copy with truffle and brown bread | Two copies, one saving each, on the basic prices |
| 79 | P1, 10%, and P2, 12.5% | Two packages |
| 80 | P1, 10%, and 1 Grill apart | The dish outside gets no saving |
| 81 | P1, 10%, with one Mint tea missing | Not complete: no saving |
| 82 | P1, 10%, and coupon 10% | Coupon on full line prices, package taken off last |
| 83 | P1, €20.00 off, and coupon €25.00 | Together more than the price: stops at zero |
| 84 | P2, €9.00 off, and coupon €4.50 | Cents move to the line with the other rate. `difference` |
| 85 | P2, 50%, and 120 points | Same with points. `difference` |
| 86 | P1, 10%, coupon 10%, 50 points | All three on the same lines |
| 87 | P1, 10%, Toast at an offer price of €6.49 | Saving on the offer price |

## Deposit

| # | Cart | Proves |
| --- | --- | --- |
| 88 | 6 Beer, deposit separate | Own line, 0% VAT (A9) |
| 89 | 6 Beer, 1 Soup, separate, 10% | Discount leaves the deposit alone |
| 90 | 6 Beer, separate, 50 points | Same for points, and points earned without it |
| 91 | 6 Beer, separate, 100% | Only the deposit is left to pay |
| 92 | 6 Beer, deposit included | Part of the price, shown apart |
| 93 | 6 Beer, included, 10% | Discount on the whole price, as today |
| 94 | P2, 10%, separate deposit | Package saving without deposit |
| 95 | 6 Beer, separate, 100 points, maximum 20% | Maximum without deposit |

## Limits and preorders

| # | Cart | Proves |
| --- | --- | --- |
| 96 | 20 Fries | Allowed |
| 97 | 21 Fries | `too_many_of_dish` |
| 98 | 19 Mint tea, then P1 | Dishes in packages count: refused with `too_many_of_dish` |
| 99 | 20 Fries, 20 Soup, 20 Toast, 20 Mint tea, 10 Grill, 10 Beer | 100 pieces: allowed |
| 100 | Cart 99, then 1 Beer more | 101 pieces: `too_many_items` |
| 101 | 5 Grill that weigh 9 kg each, then 1 more | 54 kg: `too_heavy` |
| 102 | 1 Feast for Saturday, 1 Soup | One pickup day for the whole order |
| 103 | 1 Feast for Saturday, then 1 Sunday feast | `preorder_other_day` |
| 104 | 1 Feast after its order time | `preorder_too_late` |

## Refunds and changes

The current shop refunds an amount without lines (`CancellationRefund.php:42`) and has no VAT per refund. So only the points of 105 to 108 come from today's code. Their amounts and VAT, and all of 109 to 112, are rules of the new shop (R1 to R4 of the plan, FR-047, M8, M13) and have `onlyNew`.

| # | Order | Proves |
| --- | --- | --- |
| 105 | Cart 86, picked up, 1 Mint tea refunded | Share of every discount, VAT, points earned and spent |
| 106 | Cart 23, picked up, €3.00 refunded | Free amount over two rates |
| 107 | Cart 105, then all that is left | Two refunds equal the order, per rate |
| 108 | Cart 89, everything refunded before pickup | Deposit goes back too; this is a cancel |
| 109 | Cart 82 paid, the Toast removed by the owner | Package saving goes, coupon stays |
| 110 | Cart 48 paid, Mint tea removed | Coupon stays below the minimum; difference paid back |
| 111 | Cart 48 paid, 1 Wine added | Discounts calculated again, open difference |
| 112 | 1 Feast, ordered on 30 December, collected on 2 January, low rate 9% until and with 31 December and 10% from 1 January, for both values of `ordering.vatDay` | Rate by date (FR-053) |

Three more examples came after the second reading. They are not part of the 112 and have `onlyNew`.

| # | Order | Proves |
| --- | --- | --- |
| 113 | Cart 68 paid, 1 Mint tea refunded: €2.65 back | Share of a package saving on one piece |
| 114 | Order 113, then the Toast removed: €5.62 back | What was refunded is frozen (R3): the other Mint tea costs €2.95, its full price |
| 115 | Order 113, then 1 Wine added: €18.99 to pay | The booked saving stays: the change takes no dish out of the package (R3) |

## Conditions of a coupon

Not part of the 112, because no coupon of today uses them. They are examples for the tests of P02-T015 and P02-T023, with amounts made in the same way.

| # | Cart | Proves |
| --- | --- | --- |
| K1 | 1 Grill, 1 Toast at an offer price of €6.49, 10% not with offers | The offer gets nothing, the rest does |
| K2 | The same dishes, €3.00 off not with offers | A fixed amount is refused whole: `coupon_not_on_offer` |
| K3 | 1 Grill, 2 Beer, 10% only for Beer | Only that dish |
| K4 | 1 Grill, 2 Beer, 10% not for Beer | All but that dish |
| K5 | 1 Grill, 2 Beer, €3.00 off only for Beer | One Beer is enough; the amount counts on the whole cart |
| K6 | 1 Grill, 2 Beer, €3.00 off not for Beer | Refused whole: `coupon_not_for_all` |
| K7 | 1 Grill, 3 Toast, 10% for at most 2 items | Dearest pieces first: the Grill and one Toast |
| K8 | 1 Grill, 3 Fries, €1.50 per product for at most 2 items | Same for an amount per product |
| K9 | 2 Soup, 10% up to and with €11.00 | Exactly the maximum counts |
| K10 | 2 Soup, 10% up to and with €10.99 | `coupon_maximum` |
| K11 | 1 Grill, 3 Toast, 10% for at most 2 items, then 5% | The one without a maximum goes first, whatever was added first (A2) |
