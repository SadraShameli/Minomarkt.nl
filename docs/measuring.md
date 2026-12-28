# The Guide to the Figures

For whoever checks Google Tag Manager and Google Analytics, or compares the figures from before and after the switch. You do not need to know the container beforehand: go through it line by line.

This file is public. Never write an id of an account, container, property or tag here, no key, and no figure. Those stand in the dashboard under Instellingen, or with the owner.

## How it works

| Step | What                                                                                                                       |
| ---- | -------------------------------------------------------------------------------------------------------------------------- |
| 1    | A small script in the head tells Google what the visitor chose, before anything else loads                                 |
| 2    | Tag Manager loads, only on the live shop, not on a private address, and not when both statistics and marketing are refused |
| 3    | The site puts its events in `dataLayer`; the container sends them on to Google Analytics                                   |
| 4    | Medusa sends `order_placed` and `purchase` straight to Google Analytics. They never pass the container                     |

On a computer of the builders and on the test copy nothing leaves. So the container can only be seen at work on the live shop, in the preview of Tag Manager.

## What the container must hold

### Variables

| Variable                                                        | Kind                           | Reads                         |
| --------------------------------------------------------------- | ------------------------------ | ----------------------------- |
| Measurement id                                                  | Constant                       | The id of the web stream      |
| One per detail below, such as `reason` or `facet_name`          | Data layer variable, version 2 | The detail with the same name |
| Click URL, Click Element, Scroll Depth Threshold, Page Hostname | Built in                       |                               |

### Tags for the site's own events

One Google tag starts on every page. Next to it one Google Analytics event tag per event, or one tag for several events that passes on the name. Each fires on a custom event with exactly the name in this table. In a shop event the option to send e-commerce data from the data layer is on; the site empties `ecommerce` before each one.

| Event                  | Shop event | Details that must be passed on                                                                                             |
| ---------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| `view_item_list`       | Yes        | `item_list_name`, and items with `index` and `item_list_name`                                                              |
| `select_item`          | Yes        | Same, with one item                                                                                                        |
| `view_item`            | Yes        | `currency`, `value`, items                                                                                                 |
| `add_to_cart`          | Yes        | Same                                                                                                                       |
| `remove_from_cart`     | Yes        | Same                                                                                                                       |
| `view_cart`            | Yes        | Same                                                                                                                       |
| `begin_checkout`       | Yes        | Same                                                                                                                       |
| `add_payment_info`     | Yes        | Same, with `payment_type`                                                                                                  |
| `add_to_wishlist`      | Yes        | Same, with one item                                                                                                        |
| `remove_from_wishlist` | Yes        | Same. See the note below                                                                                                   |
| `checkout_rejected`    | No         | `reason`                                                                                                                   |
| `select_pickup_slot`   | No         | None                                                                                                                       |
| `coupon_applied`       | No         | None                                                                                                                       |
| `coupon_rejected`      | No         | None                                                                                                                       |
| `filter_menu`          | No         | `facet_name`, `facet_value`                                                                                                |
| `search`               | No         | `search_term`                                                                                                              |
| `login`                | No         | None                                                                                                                       |
| `sign_up`              | No         | None                                                                                                                       |
| `review_submit`        | No         | None                                                                                                                       |
| `generate_lead`        | No         | `form_id`, `form_name`                                                                                                     |
| `form_error`           | No         | `form_id`, `form_name`                                                                                                     |
| `delivery_click`       | No         | `placement`                                                                                                                |
| `web_vital`            | No         | `metric_name`, `metric_id`, `metric_delta`, `metric_value`, `metric_rating`, `navigation_type`, `page_type`, `device_type` |

An item holds `item_id`, `item_name`, `price` and `quantity`. A package is one item with an id that starts with `bundle_`. In the events of a whole cart or order the prices are what is paid after every discount, with the deposit in the price of its dish, so all prices together are exactly `value`. When a discount does not divide evenly, a dish stands there twice, a cent apart: three pieces for €26.87 are two of €8.96 and one of €8.95.

Google leaves the items out of `remove_from_wishlist`, because that name is not on its own list of shopping events. The event itself is counted.

### Tags that the container makes itself

| Event           | Trigger                                               | Detail                                                                                                                                                                                                  |
| --------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contact_click` | Click on a link                                       | `contact_method`: `phone` for `tel:`, `email` for `mailto:`, `whatsapp` for a WhatsApp address, `directions` for a route at Google Maps. Compare the four words with the tag before you change anything |
| `scroll_depth`  | Scroll depth, vertical, at 25, 50, 75 and 100 percent | `percent_scrolled`                                                                                                                                                                                      |

### Clarity

The tag of Clarity fires on the custom event `statistics_allowed`, and on nothing else. The site sends that event once per load, only after a yes to statistics. The account and the checkout are marked with `data-clarity-mask`, in every language: a recording shows no name, address or order there, only grey blocks.

**To change at the switch, on the owner's word.** The live container still listens to the name of the old shop, `cmplz_event_statistics`. Until this is published, Clarity records nothing in the new shop. In one version of the container:

1. The trigger of Clarity gets the event name `statistics_allowed`.
2. Its rule on paths keeps the pages of an account out, in every language: `/account/` and its words such as `/tr/hesap/`. The cart and the checkout are recorded, the checkout masked. The old rule on `order-received` goes away, because Tag Manager does not load on the page of an order.

Publish it right after the address records point to the new shop, not before: the old shop needs the old name until then.

### Consent

| Kind of tag                            | In the consent settings of the tag                    |
| -------------------------------------- | ----------------------------------------------------- |
| Google tag and Google Analytics events | Google's built-in check on `analytics_storage`        |
| Clarity                                | The trigger above is the check                        |
| An ad tag, later                       | `ad_storage`, `ad_user_data` and `ad_personalization` |

The site sets every signal itself. No tag or template in the container may set the default or change it.

### What may not be there

- A tag for `order_placed` or `purchase`: the server sends both, so each order would count twice.
- A second Google tag for the same web stream: each page would count twice.
- A tag that sends the whole page address, a name, an email address or a phone number as a detail.
- A tag for every page that starts something without a check on consent.

## Page views

Google's own tag counts the first page, and each later page when the address changes. For that, "Page changes based on browser history events" must be on under Enhanced measurement of the web stream. The site lets the tag see only real pages: a filter gives no page view. So the container needs no trigger of its own on "History change" for page views.

## Settings of Google Analytics

| Setting                                | Wanted                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Time zone and currency of the property | Netherlands, euro                                                                                 |
| Keeping event data                     | 14 months                                                                                         |
| Google signals                         | Off                                                                                               |
| Sharing data with Google, all kinds    | Off                                                                                               |
| User id                                | Not used                                                                                          |
| Detailed location and device data      | Off                                                                                               |
| Personalising ads                      | Off in every region                                                                               |
| Link with Google Ads                   | **None**                                                                                          |
| Data processing terms                  | Accepted                                                                                          |
| Secret for the Measurement Protocol    | One, for the server. It stands only in the dashboard, under Instellingen                          |
| Key events                             | `purchase`, `generate_lead`, `contact_click`                                                      |
| Own dimensions                         | One per detail that a report uses. Google shows a detail only from the day its dimension was made |

**Site search.** Google knows the word of a search page by the name `s`, which the old shop had. The new shop has `zoek` on `/zoeken/`. At the switch, fill in `zoek` under Enhanced measurement, "Site search", advanced settings, on the owner's word. The event `search` of the site itself does not depend on it.

Under Enhanced measurement, write down what is on before the switch and leave it so until the comparison below is finished. A change there changes the figures of one period and not of the other.

## Adding a tag for ads

The shop runs no ads and shows none. When the owner wants to buy ads at Google, the shop is ready for it:

1. Get the owner's word for the ads, for the tag, and for the link in step 5.
2. Add the conversion linker and the ad tag in a new workspace of the container.
3. Set the consent check of both to the three signals for ads. They are granted only after a yes to marketing.
4. Look in the preview: nothing of the ad tag may leave before a yes, and nothing after a refusal.
5. An order that is picked up counts on the server, so no browser tag can see it. Using `purchase` for ads needs the link between Google Analytics and Google Ads. That link is off on purpose, because the statistics run until someone refuses and the texts say that without a yes to marketing they are not used for ads. Keep the orders without that yes out of the link, or change those texts first.
6. The card, the cookie list, the cookie page and the privacy text already name advertising. Add the cookies that the tag stores to "Google-advertenties" in `apps/web/src/features/consent/services.ts`, and raise `CHOICE_REVISION`, so the notice asks everybody again.
7. Publish, and check the live shop once more with a refusal and with a yes.

An order placed through an ad also shows its origin "Google Ads" in the dashboard, unless statistics were refused.

## SC-011: do as many visitors order as before

The goal: the share of visitors who place an order is at most 10% lower than before the switch.

**The two periods.** Before: the 28 whole days that end on the day before the switch. After: the 28 whole days that start on the day after it. The day of the switch is in neither. So each weekday counts four times on both sides. Wait two days after the last day, because Google still works on the newest figures and the server may send an event up to 72 hours late.

Do these seven steps for the first period, and then exactly the same for the second:

1. Open Google Analytics, then Explore, and make an empty free-form table. Set the first period. Use no comparison and no segment.
2. Add the dimensions "Hostname", "Event name" and "Transaction ID", and the metrics "Active users" and "Event count".
3. **Visitors:** put "Active users" in the table and filter "Hostname" on exactly the live address. Write down the total. Without this filter, visits to a copy of the site count too.
4. **Orders:** make a second table with "Transaction ID" as rows and "Event count" as value, and filter "Event name" on exactly `order_placed`. Do **not** filter on the hostname here: the server sends this event, and it has none.
5. Leave out the row "(not set)" and count the rows. Each row is one order, also when its event count is higher than 1. Write down the number.
6. Look at the mark for data quality above both tables. When Google used a sample or left out small groups, make the period shorter, do it in parts of 7 days, and add up the orders. Do not add up the visitors of the parts, because one person can be in more than one: compare such parts week by week.
7. Divide the orders by the visitors. This is the share of the period.

**The answer:** divide the share after by the share before. 0.9 or more: reached.

Keep the four numbers and both shares outside this repository, with the owner.

**What to look at when it is lower**

| Look at                                                                    | Because                                                                                                                                                      |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Days with ordering switched off, holidays, an offer in one of the periods  | The periods are then not equal                                                                                                                               |
| Orders in the dashboard for the same days                                  | The dashboard counts every order, Google only those of visitors who did not refuse. When the dashboard shows no fall, the measuring changed and not the shop |
| The number of refusals: orders with the origin "Onbekend"                  | The new notice asks for a choice without one filled in, so more people may refuse                                                                            |
| `begin_checkout`, `add_payment_info` and `checkout_rejected` with `reason` | They show the step where visitors stop                                                                                                                       |

## What waits for the owner's word

- Publishing any change of the container, however small. The first one is the trigger of Clarity at the switch.
- Changing a setting of Google Analytics, a key event or an own dimension.
- A tag for ads, or a link with Google Ads.
- Showing the dish at `remove_from_wishlist`, with own details on that tag.
- The setting of the scroll trigger, when the final round shows that scrolling is not counted again on a page that opened without a full load.

## Checking it after a change

1. Open the live shop in the preview of Tag Manager, in a window without cookies. The preview and your own visit count as a real visitor, so do not place an order.
2. Before a choice: the Google tag runs, Clarity does not.
3. Put a dish in the cart, open the cart and the checkout. Each event of the table comes once, with its details.
4. Refuse in the cookie notice. From then on no request goes to Google Analytics or Clarity, and their cookies are gone.
5. Say yes to statistics. There is one page view, and Clarity starts.
6. Change a filter on the ordering page. There is a `filter_menu` and no page view.
