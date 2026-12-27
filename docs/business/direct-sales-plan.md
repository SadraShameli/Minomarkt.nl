# Minomarkt direct sales plan

The 11 December 2026 investigation covered minomarkt.nl pickup orders, from discovery through
collection. Thuisbezorgd and in-store sales need their own reports.

## What the investigation found

- The December 7–10 gap in WooCommerce pickups coincided with zero new Mollie attempts. Google
  Search clicks held up against the prior Monday–Thursday window. Few tracked visitors reached
  checkout, and incomplete analytics leave the exact cause of the gap open. A live mobile guest
  cart reached payment selection with available pickup slots. The test stopped before submission.
- Most of the October-to-November increase in search impressions came from knowledge-base
  articles. The sampled local food searches sent little ordering traffic. The Google Business
  Profile primary category changed from Supermarkt to Catering after the October snapshot.
- Production loads a Site Kit Google tag and a Tag Manager container that reference the same GA4
  destination. The theme emits `add_to_cart`, the published GTM container had only a base Google
  tag, and the audited GA4 property mixed production and dev traffic while reporting no ecommerce
  events. A Site Kit order metadata flag records script preparation without confirming receipt
  by GA4.
- On the sampled mobile viewport, the first product order button appeared about 1,326 px down
  the category page and the first checkout field about 978 px down. The mobile checkout puts the
  full order summary before the form visually.
- For most comparable 32 cm New York pizzas sampled, the site's direct pickup food price was
  higher than Thuisbezorgd's listed item price before fees. For example, Margherita displayed
  €14 direct and €11.99 on Thuisbezorgd. The platform showed the same food prices for delivery and
  collection. Marketplace fees, historical prices and channel order volume were unavailable.
  The existing welcome offer had no recorded redemption in the review window. Guest checkout
  omits email, which limits review follow-up through the existing email flow.
- Merchant Center disapproved the standard feed's 115 products for missing shipping. Direct
  orders are pickup-only. The October snapshot documents the same feed issue and the local
  inventory feed gap. See [Google presence history](google-presence.md#merchant-center-5891586415-and-google-for-woocommerce).

## Status on 11 December 2026

| Item                                                        | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Funnel events and server-side `order_placed` and `purchase` | Built in pull request 2. Needs the `MINO_GA4_API_SECRET` constant on production and the Tag Manager draft published. GA4 had no ecommerce events in the 30 days before                                                                                                                                                                                                                                                                                                                                                  |
| GA4 Measurement Protocol secret                             | Created on the web stream after the owner approved the User Data Collection Acknowledgement. A purchase payload of the theme's shape passed Google's debug endpoint                                                                                                                                                                                                                                                                                                                                                     |
| Tag Manager workspace                                       | Draft GA4 event tags and custom event triggers for the six browser events, limited to the `minomarkt.nl` hostname. Not published, because publishing needs the code to be live first                                                                                                                                                                                                                                                                                                                                    |
| Mobile checkout order                                       | Built in pull request 3. Checked in a local browser at 390 px together with pull requests 2 and 4: customer fields, then pickup time, then summary, then payment, a cash order completed, and `begin_checkout`, `add_payment_info` and `checkout_rejected` fired. Mollie and card gateways, coupons and the signed-in path are not verified                                                                                                                                                                             |
| Menu order actions                                          | Built in pull request 4: "Bestel online" and "Thuisbezorgd" buttons inside the hero on the product catalogue and category pages. The home and menu pages keep the buttons configured in the editor. The welcome offer strip was dropped by the owner's decision. `delivery_click` reports the `catalogue` placement for these buttons and `other` for any other link to the Thuisbezorgd host, such as the ones on the home and menu pages                                                                              |
| Business Profile primary category                           | Changed from Catering to Afhaalrestaurant on 11 December 2026 with the owner's approval. Catering is now a secondary category. Compare Maps and Search interactions from this date                                                                                                                                                                                                                                                                                                                                      |
| Business Profile order links                                | Already correct when checked through the API: the tagged minomarkt.nl menu is the preferred pickup link and Thuisbezorgd the preferred delivery link                                                                                                                                                                                                                                                                                                                                                                    |
| Business Profile store code                                 | Was empty. Set to `minomarkt-alkmaar`, which the local inventory feed must use                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Merchant Center                                             | Cloud project registered. The 115 products wait on Google's initial policy review (pending since 29 October) and the missing account shipping. No shipping is added, because orders are pickup only. The Netherlands free local listings add-on is enabled. On 15 December 2026 the Merchant API accepted local inventory for both pilot products at `minomarkt-alkmaar`. Approval and impressions remain unverified. The business phone is shown as `+31725822100` and no verification prompt appears in the interface |
| Pilot products                                              | Re-ranked on 11 December: Kapsalon kipdöner (product 1417, €8.50) and Kapsalon kalfsdöner (product 1448, €9.50), by units sold; the figures are kept outside the repository. Both are simple products. The "large" kalfsdöner variant is a separate product, so the pilot lists the product its page shows                                                                                                                                                                                                              |
| Prices                                                      | Unchanged, by the owner's decision. The welcome offer carries the direct-ordering message instead                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Search campaign                                             | Drafted in [google-ads-pickup-campaign.md](google-ads-pickup-campaign.md). Not launched: billing and budget are the owner's decision                                                                                                                                                                                                                                                                                                                                                                                    |

## 1. Measure the ordering funnel

Use the existing GTM container as the owner of browser GA4 events. Confirm which tag sends each
event in Tag Assistant and GA4 DebugView, then remove overlapping sends to the same destination.
Keep the visitor consent (`src/Consent`) in the path. Restrict production events to the canonical production
hostname and send dev and sandbox activity to a test property.

| Event                                        | When to record it                                                                                                                                                                                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `view_item_list`                             | Product cards on the catalogue, search results, related dishes and the home selection are at least half visible. One event per list and batch, with the list name and card position.                                                                |
| `select_item`                                | A shopper opens a dish or its quick-order panel from a product card, with the list name and card position.                                                                                                                                          |
| `view_item`                                  | A shopper opens a dish page or its quick-order panel.                                                                                                                                                                                               |
| `view_cart`                                  | A shopper opens the cart page with a nonempty cart.                                                                                                                                                                                                 |
| `remove_from_cart`                           | A line is removed or its quantity lowered on the cart page, a bundle is removed there (reported as the `bundle_` item that was added), or a dish is removed in the quick-order panel. The server response confirms the removed quantity first.      |
| `add_to_wishlist` and `remove_from_wishlist` | A shopper toggles the heart on a card or dish page.                                                                                                                                                                                                 |
| `coupon_applied` and `coupon_rejected`       | A coupon code is accepted or refused. The code itself is not sent.                                                                                                                                                                                  |
| `select_pickup_slot`                         | A shopper changes the pickup day or time.                                                                                                                                                                                                           |
| `filter_menu`                                | A shopper changes a menu filter, with `facet_name` and `facet_value`.                                                                                                                                                                               |
| `search`                                     | A shopper types in the search suggestions or the catalogue search and pauses, with the lowercase `search_term`.                                                                                                                                     |
| `review_submit`                              | The server accepts a top level product review from a shopper and it is not spam. Reported on the next page through the short-lived cookie.                                                                                                          |
| `login` and `sign_up`                        | A shopper, not shop staff, signs in or creates an account. A short-lived cookie set on the server after statistics consent carries the event to the next page.                                                                                      |
| `add_to_cart`                                | The site confirms a successful cart mutation, including a quantity increase on the cart page and a bundle added from the menu. Reuse the existing event producer. A bundle is reported as one item with the id `bundle_` followed by the bundle id. |
| `begin_checkout`                             | A shopper opens an actionable checkout with a nonempty cart. Repeated fragment refreshes count as the same checkout.                                                                                                                                |
| `add_payment_info`                           | A shopper submits checkout with a selected payment method.                                                                                                                                                                                          |
| `checkout_rejected`                          | Checkout rejects a submitted attempt. Emit one event per attempt with a stable reason such as `invalid_phone`, `pickup_slot_full` or `pickup_slot_not_offered`.                                                                                     |
| `order_placed`                               | WooCommerce creates an order from checkout. Count each order once, including orders awaiting payment.                                                                                                                                               |
| `purchase`                                   | Staff marks a WooCommerce order picked up. Send once per order with a stable `transaction_id`.                                                                                                                                                      |
| `generate_lead`                              | A form on the site is confirmed, with `form_id` and `form_name` (the block title, or `newsletter` in the footer). Marked as a key event.                                                                                                            |
| `form_error`                                 | A form on the site comes back with validation errors, with `form_id` and `form_name`.                                                                                                                                                               |
| `contact_click`                              | A shopper taps a phone, email, directions or WhatsApp link, with `contact_method`. Sent by Tag Manager link click triggers. Marked as a key event.                                                                                                  |
| `scroll_depth`                               | A page is scrolled to 25, 50, 75 and 100 percent, with `percent_scrolled`. Sent by the Tag Manager scroll depth trigger.                                                                                                                            |
| `delivery_click`                             | A shopper follows the Thuisbezorgd link. Include the link placement so the homepage, menu and product catalogue can be compared.                                                                                                                    |

Use the existing checkout event bridge
and slot validation to connect displayed errors to
stable reason codes. Record aggregate rejection counts against submits that reach validation.
Restrict analytics payloads to approved event fields such as item identifiers, quantity,
currency, value, payment method and error category. Keep contact details, order keys, notes and
raw errors within WooCommerce or the operational system that needs them.

Use the picked-up order transition for one consistent fulfilled
purchase across online and cash-at-pickup orders. Use one consent-aware purchase producer with a
durable order-based deduplication key. Authorizations, customer return pages and WooCommerce's
paid timestamp are insufficient on their own for reporting collected revenue. Reconcile
Mollie capture, cash collection and refunds in their respective records. WooCommerce remains the
source for total direct order counts and order value.

### Acceptance checks

- In staging, verify a mobile guest add-to-cart and checkout with approved and declined consent.
  Verify that development sessions stay out of production GA4.
- Verify one event after a successful cart addition, one after starting checkout, and a reason
  code for a real validation rejection. Verify an iDEAL/Wero sandbox attempt with a retry and a
  cash-at-pickup order through the picked-up transition.
- Confirm each consented fulfilled test order produces one GA4 purchase with the expected items
  and value across retries, confirmation page reloads and repeated status handling. Compare the
  production event totals with eligible WooCommerce orders and account for consent coverage.

[GA4 ecommerce events](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce)
· [Transaction ID deduplication](https://support.google.com/analytics/answer/12313109)
· [GA4 DebugView](https://support.google.com/analytics/answer/7201382)

## 2. Shorten mobile ordering and clarify the pickup offer

1. On the homepage, menu and product catalogue, show **Bestel voor afhalen** for minomarkt.nl
   and **Laat bezorgen via Thuisbezorgd** beside it. Show the earliest available pickup time
   where it helps the customer decide.
2. On catalogue and category pages, reduce the mobile hero
   and spacing. Keep the title, a short intro and compact filters above the dishes. Move the
   longer category description below the product list.
3. Use the same order for mobile display and keyboard navigation in checkout.
   Put contact and pickup first, followed by the order summary and payment. Keep the total and coupon controls
   visible, and make long line-item details expandable. Use one summary instance. Preserve the
   gateway-owned submit button and checkout fragment updates.
4. Put the existing [welcome offer](https://minomarkt.nl/welkom/) near the menu choices, with
   its first-order and minimum-basket terms. Review direct food-price differences on best-selling
   pizzas against the same marketplace variants and compare margin after marketplace costs before
   setting prices. Test the welcome offer's redemption path in staging.
5. After checkout and pricing are clearer, test a post-pickup invitation to return or leave a
   review. Keep guest ordering quick and use the existing opt-in rules for follow-up.

On a 390 px-wide phone viewport, verify that the first dish and its order action are visible
without scrolling and that checkout starts with a visible contact field. Verify the total,
coupon, pickup-time updates, guest and signed-in paths, and keyboard focus order on mobile and
desktop.

## 3. Improve discovery on Google

### Business Profile

Review the current primary category with the owner against what customers find at Europaplein 48.
Use the category that best describes the main business and keep relevant secondary food and
retail categories. Record the change date and compare actual Maps and Search interactions.

In Business Profile's Food ordering settings, set the tagged minomarkt.nl menu link as preferred
for pickup and Thuisbezorgd as preferred for delivery. Verify both links on the public profile.
Keep menu data and pickup hours consistent with the website. Use the existing
`gbp_bestellen` campaign tag so pickup visits can be measured. [Google food ordering settings](https://support.google.com/business/answer/10842217)

### Merchant Center pilot

Use **free local listings**, which Google makes available in the Netherlands with store-level
inventory and no shipping requirement. The Business Profile was linked on 14 December 2026.
The first upload returned `INVALID_STORE_CODE`. On 15 December 2026 the Merchant API returned
HTTP 200 and `IN_STOCK` for both products at `minomarkt-alkmaar`. The optional **Pickup today**
badge for free local listings is unavailable in the Netherlands.

| Pilot product              | Merchant product ID | Submitted price | Landing page                                                       |
| -------------------------- | ------------------- | --------------- | ------------------------------------------------------------------ |
| Kapsalon kipdöner, small   | `nl~NL~gla_1417`    | €8.50           | [Product](https://minomarkt.nl/product/kapsalon-doner-klein/)      |
| Kapsalon kalfsdöner, small | `nl~NL~gla_1448`    | €9.50           | [Product](https://minomarkt.nl/product/kapsalon-kalfsdoner-klein/) |

The pilot uses the two best-selling product families from picked-up WooCommerce orders placed
1 October through 10 December, Europe/Amsterdam time. The large kalfsdöner at €11.50 is a
separate product. The pilot uses the small size shown on the linked page.

This was a one-time upload. Keep prices and stock aligned with WooCommerce, check local listing
approval or rejection reasons and verify impressions before expanding.

[Free local listings](https://support.google.com/merchants/answer/3271956)
· [Product eligibility](https://support.google.com/merchants/answer/7371577)
· [Local inventory attributes](https://support.google.com/merchants/answer/14819809)
· [Pickup today availability](https://support.google.com/merchants/answer/14634281)

### Access and paid Search

Use the existing operator login and explicit account and project selection described in
Google access. On 11 December the operator's token refreshed and the
project's enabled services could be read. Business Profile Performance and Place Actions were
disabled. The Business Profile UI can verify and edit preferred order links. For API
reporting, the existing owner can enable Performance. Enable Place Actions if managing links
through the API. Both use the authorized profile account's `business.manage` scope. Merchant API
was already enabled and the service account lacked access to the Merchant Center account.
Use Merchant Center account permissions and verify Google Cloud project registration if building
an automated upload.

After purchase measurement passes acceptance, review billing and an owner-approved budget for
a small Search campaign. Use geographic presence in the Alkmaar pickup area, separate brand
and dish terms, and write pickup-specific ads that lead to the relevant category or menu.
Evaluate fulfilled direct orders, ad cost per order and contribution after ad spend. Confirm that
the Ads conversion goal imports the intended purchase event once.

[Google Cloud Service Usage](https://cloud.google.com/service-usage/docs/enable-disable)
· [Merchant API project registration](https://developers.google.com/merchant/api/reference/rest/accounts_v1/accounts.developerRegistration/registerGcp)
· [Google Ads location targeting](https://support.google.com/google-ads/answer/1722038)

## Weekly review

- Compare the same weekdays and opening hours in Europe/Amsterdam. Review rolling four-week
  counts alongside the weekly figures because direct order volume is small. Record release,
  Google profile, pricing, opening-hour and campaign change dates.
- Review local food-search clicks, tagged profile visits, product views, cart adds, checkout
  starts, submits, rejection reasons, orders placed and pickups. Include mobile versus desktop
  and consent coverage. If a week's denominator is very small, report counts alongside rates.
- Compare WooCommerce with Mollie, the marketplace and the till for the same dates. Use
  fulfilled orders and refunds for direct sales, verified tender for collected revenue, and
  completed Thuisbezorgd orders for marketplace sales. Track outbound clicks as referrals.
