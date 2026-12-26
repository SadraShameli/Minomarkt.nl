# Check K: the line "Coupon"

Line 717 of [coverage.md](../coverage.md), read again because its first reader had made a part of it. Checked by reading: WooCommerce's coupon screen, `class-wc-discounts.php` and `class-wc-coupon.php`, what `src/` adds, and the new code from the form to the cart, the order and the refund. Nothing was run.

`M/` is `shop/apps/medusa/src/`.

| Line | Main file | Result | Seen |
| --- | --- | --- | --- |
| Coupon | `M/admin/components/coupons/form.tsx`, `M/workflows/cart/check-coupon.ts`, `packages/money/src/discounts.ts`, `M/modules/coupons/service.ts` | open | Every field of the line is on the screen and counts in the cart and at ordering. One fault repaired (2b59878c). Two rules work differently from today and stand in no list of differences: see "Open" |

## Fields

| Today | New field | Result |
| --- | --- | --- |
| Code | Code | built. 3 to 32 characters, as in today's bot. Capitals make no difference |
| Kind and amount: percentage, whole cart, per product | Soort korting, Korting | built. Fixed after the first use: in differences.md |
| Free shipping | None | different on purpose: inventory.md, "Coupon" |
| End date | Geldig tot en met | built. See "Dates" |
| Planned publishing | Geldig vanaf | built |
| Minimum and maximum amount | Minimaal, Maximaal bestelbedrag | built. Dishes with VAT, before every discount; both amounts themselves count, as today |
| Individual use | Niet samen met andere codes | open, see below. Points may be next to it, as today |
| No sale items | Niet met aanbiedingen | built. A percentage skips the offer, an amount for the whole cart is refused |
| Only or not these products | Alleen voor, Niet voor deze gerechten | built |
| Only or not these categories | Alleen voor, Niet voor deze categorieën | built, with the category above it. **Repaired:** with dishes and categories both filled in, today needs one of each in the cart; the new shop took one of the two |
| Only or not these brands | None | WooCommerce shows these two fields as well. The inventory does not name them and a dish has no brand in the new shop. Look whether a live dish has a brand; if not, a line in differences.md is enough |
| Allowed email addresses, with `*` | Alleen voor deze e-mailadressen | built. A guest without an address may add the code already and gets the discount once the address fits; today the code is refused until then |
| Limit to a number of items | Voor hoogstens zoveel stuks | built, dearest first, not with an amount for the whole cart, as today |
| Times in total, times per person | Keer in totaal, Keer per persoon | built |
| Description | Notitie | built |
| On or off | Uitschakelen, Weer aanzetten | built. Not while it is the welcome offer, as today |

Staff see per coupon the discount, all conditions, used and limit, day made, last day, state and every use with its order, amount and state. That is more than today's list in Telegram and wp-admin.

## Use after a cancel or a refund

| What happens | Today, per person | Today, in total | New, both |
| --- | --- | --- | --- |
| Waiting for payment | Counts | Counts | Counts ("In wacht") |
| Payment failed or expired | Free | Free | Free once the hold ends |
| Cancelled | Free | Free | Free |
| Partly refunded | Counts | Counts | Counts |
| Fully refunded before pickup | Free | Counts | Free: this is a cancel (money-rules.md) |
| Fully refunded after pickup | **Free** | Counts | **Counts** |
| Not picked up | Counts | Counts | Counts |

One person is found by account, email or phone, in both shops.

## Open

1. **A code that stands alone, typed while another code is in the cart.** Today WooCommerce takes the other codes out and applies the new one (`WC_Cart::apply_coupon`); points go out too. The new shop refuses it and keeps the first, as `specs/012-cart/spec.md` 4.4 and `coupon-conditions.test.ts` ask. Its text is then wrong: it says that the typed code "is al toegepast". Choose: a line in differences.md and another text for this direction, or replace as today, in `M/workflows/cart/add-coupon.ts`: when the problem is `coupon_stands_alone` with the typed code itself, check that code without the others and send only that one on.
2. **Everything refunded after pickup.** Today the person may use a "once per person" code again, because `OrderQuery::paidStatuses()` has no "refunded". The new shop keeps the use (M15). The welcome offer has the same: `paidBefore` counts a refunded payment. Choose: a line in differences.md, or give the use back at a full refund.

## Dates

| Example: last day 31 January 2027 | Today | New |
| --- | --- | --- |
| Made in Telegram or with the command | Until 23:59:59 that day | The same moment: ends 1 February 00:00, Dutch time |
| Filled in in wp-admin | Ends 31 January 00:00, so **not** on the 31st | Counts on the 31st |

The new screen has one meaning, that of the bot. A line in differences.md is missing. P30-T012 must move the moment and not the day: a coupon from wp-admin with 31 January then rightly shows 30 January.

## Five sums by hand

Invented dishes: Grill 12.45, Toast 7.95, Soup 5.50, Fries 3.33 and Wrap 9.50 at 9% VAT, Beer 3.70 at 21%. Amounts in cents. First worked out from today's code, then followed through `giveDiscounts`, `savePackages` and `vatPerLine`. VAT is rounded per line, half down.

| # | Cart and coupon | Today | New | Differs |
| --- | --- | --- | --- | --- |
| 1 | 3 Toast, 1 Beer; 15% | 2385 + 370 = 2755. Down per line 357 and 55, whole 413.25 is 413, the missing cent to Toast: 358 + 55. **Pay 2342**, VAT 167 and 55 | The same | 0 |
| 2 | Grill, 2 Fries, Beer; € 15 on the cart | 1245 + 666 + 370 = 2281. 375 per piece: Grill 375, Beer 370, Fries 666; the 89 left to Grill: 464. **Pay 781**, VAT 64 and 0 | The same | 0 |
| 3 | Wrap, Soup; 10% from € 15.00 | 950 + 550 = 1500 is just enough. 95 + 55 = 150. **Pay 1350**, VAT 71 + 41 = 112. With the Soup at 5.49: refused, pay 1499 | The same | 0 |
| 4 | Grill, Fries; 10%, once per person | 1245 + 333 = 1578. Down 124 and 33, whole 157.8 is 158, the missing cent to Grill: 125 + 33. **Pay 1420**, VAT 92 + 25 = 117. Again with the same phone and another email: refused, **pay 1578**, VAT 103 + 27 = 130 | The same | 0 |
| 5 | Package of Toast and Beer with € 3.00 off, and a Soup; 10% | 795 + 550 + 370 = 1715. Coupon 79 + 55 + 37 = 171, whole 171.5 is 171. Package 300 over 795 and 370: 205 + 95. 1715 - 171 - 300, **pay 1244**. VAT 59 + 41 - 17 = 83 and 58 - 17 = 41 | The same | 0 |
