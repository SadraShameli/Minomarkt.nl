# Google Ads pickup campaign draft

Status on 11 December 2026: drafted, not created. Account `9769009049` has no billing, and the
budget is the owner's decision. Start only after the purchase event passes the acceptance checks in
[direct-sales-plan.md](direct-sales-plan.md), so cost per order can be judged.

## Conversion goal

Import the GA4 `purchase` event (fired once per picked-up order with the order number as
`transaction_id`) as the primary conversion. Mark `begin_checkout` secondary and exclude it from
bidding. Confirm in Ads that `purchase` is imported once: Site Kit's WooCommerce provider and the
Measurement Protocol both send it, and GA4 deduplicates on `transaction_id`.

## Structure

One Search campaign, Dutch, Netherlands, location option "Presence: people in or regularly in your
targeted locations". Target a radius of about 12 km around Europaplein 48, Alkmaar, which matches
the pickup area. Search network only, no display expansion. Ad schedule follows the opening hours in
the Business Profile.

| Ad group | Keywords (phrase and exact)                                                | Landing page                        |
| -------- | -------------------------------------------------------------------------- | ----------------------------------- |
| Brand    | `mino grill & toast`, `minomarkt alkmaar`                                  | `/menu/`                            |
| Kapsalon | `kapsalon alkmaar`, `kapsalon bestellen alkmaar`, `kapsalon afhalen`       | `/product-category/kapsalon/`       |
| Pizza    | `pizza alkmaar afhalen`, `turkse pizza alkmaar`, `pizza bestellen alkmaar` | `/product-category/` pizza category |
| Döner    | `döner alkmaar`, `shoarma alkmaar afhalen`                                 | `/menu/`                            |

Negative keywords: `recept`, `zelf maken`, `vacature`, `bezorgen`, `thuisbezorgd`, `uber eats`,
`bezorging`, `gratis`.

## Ad copy (responsive search ads, Dutch)

Headlines (30 characters or fewer each): `Bestel online, haal af`, `Vers bereid, snel klaar`,
`Kapsalon, pizza en döner`, `10% korting eerste bestelling`, `Kies je eigen afhaaltijd`, `Mino Grill & Toast`.

Descriptions (90 characters or fewer each): `Bestel direct bij ons en haal je maaltijd op aan het Europaplein 48. Zonder wachten.`,
`Halal bereid. Eerste bestelling 10% korting, kies zelf je afhaalmoment.`

Check the welcome offer terms (minimum basket, first order only) against the live `/welkom/` page
before the ads go live, and do not name a percentage in the ad that the offer does not give.

## Budget and review

The owner sets the daily budget. A cautious start is a small fixed daily amount for four weeks with
manual cost per click and no automated bidding until there are enough conversions. Review search
terms weekly, add negatives, and compare cost per picked-up order with the contribution of an
average basket after ad spend. Stop when the cost per order exceeds that contribution.
