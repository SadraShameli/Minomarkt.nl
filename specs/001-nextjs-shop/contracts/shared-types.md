# Contract: Shared Types

One package for everything two parts exchange: `shop/packages/shared`. TypeScript and zod 4, no other dependency than `libphonenumber-js` and the date library. Site, Medusa, dashboard pages, Telegram, emails and tests import from it. Nobody writes the same list or shape a second time.

Owner: the money group of the foundation. A change is announced, and applied to every user of it in the same merge.

## Rules

- Fixed values are `as const` objects with a type of the same name, as in the print connector today.
- Every shape that crosses a border (browser, Medusa, Telegram, Mollie, Payload, a job's content) is a zod schema, and its type comes from the schema.
- No `any`. Outside data is `unknown` until a schema accepts it.
- Amounts in these shapes are whole cents, in fields that end in `Cents`.
- Texts for customers are not here. A `ShopProblem` has a code and values; the site, Telegram and the dashboard each have one file that turns codes into Dutch.

## Fixed values

| Name | Values |
| --- | --- |
| `OrderState` | `waiting_for_payment`, `payment_expired`, `received`, `preparing`, `ready`, `picked_up`, `not_picked_up`, `cancel_requested`, `cancelled` |
| `PayState` | `to_pay`, `paid`, `part_refunded`, `refunded`, `charged_back`. Calculated, never stored |
| `WayToPay` | `online`, `cash` |
| `Role` | `owner`, `staff` |
| `Channel` | `site`, `dashboard`, `telegram`, `system` |
| `PriceRule` | `sum`, `percent`, `fixed_discount`, `fixed_price` |
| `ChoiceKind` | `single`, `multiple` |
| `PointsKind` | `earned`, `redeemed`, `reversed`, `restored`, `expired`, `manual` |
| `PointsExpiry`, `PointsMaximum`, `PointsRounding` | `never` `rolling` `inactivity`; `none` `percent` `fixed`; `floor` `round` |
| `ConsentKind` | `functional`, `statistics`, `marketing` |
| `FormKind`, `RequestBox` | `catering` `contact` `newsletter`; `active` `doubtful` `spam` `trash` |
| `JobState`, `PaperLayout` | Unchanged from the print connector |
| `OrderSource` | The 14 values of today: `google_business`, `google_ads`, `search`, `instagram`, `facebook`, `tiktok`, `qr`, `email`, `reorder_link`, `campaign`, `referral`, `direct`, `admin`, `unknown` |
| `ChatTopic` | `orders`, `alerts`, `reports`, `forms`, `log` |
| `StaffAction` | One value per row of the inventory's "Staff actions"; see [admin-api.md](admin-api.md) |
| `MessageKind` | One value per message; see [events-and-messages.md](events-and-messages.md) |

`ORDER_STEPS` is the map of allowed steps between order states, from [money-rules.md](../money-rules.md).

## Main shapes

| Shape | Holds | Used by |
| --- | --- | --- |
| `Dish`, `DishCard` | What a page shows of a dish: price, offer, "from", photo, terms, state of availability | Site, search, Google, menu designs |
| `ChoiceGroup`, `LineChoices` | Groups with rules; the answers on a line with name and price of that moment | Cart, checkout, receipts, order again |
| `Package`, `PackageLine` | Package with items and rule; which lines form one package | Same |
| `CartView` | Lines, amounts, problems, coupon, points, extras, way of paying | Site |
| `Amounts` | What `calculateAmounts` returns: per line and per VAT rate gross, package, coupon, points, net, base and VAT, and the totals | Cart, orders, refunds, receipts, reports |
| `PickupDay`, `PickupTime` | Day with times: free, full, not offered | Site, dashboard, Telegram |
| `OrderView`, `OrderForStaff` | What a customer sees; what staff see | Order page, dashboard, Telegram, emails |
| `RefundPreview` | Lines, amounts per VAT rate, points, stock choice, key | Dashboard |
| `Receipt` | The content of a receipt or invoice; contains today's `receiptDataSchema` unchanged | Printing, emails, files |
| `StaffPerson` | User, role, Telegram accounts | Every staff route |
| `Settings.*` | One schema per group of settings, with the start values | Medusa, site |
| `ShopEvent` | Name and content per event | Workflows, subscribers |

## `ShopProblem`

| Group | Codes |
| --- | --- |
| Ordering | `ordering_off`, `total_changed`, `cart_empty`, `cart_already_ordered`, `details_missing`, `invalid_phone`, `pickup_not_confirmed` |
| Pickup | `time_missing`, `time_full`, `time_not_offered`, `day_closed`, `preorder_other_day`, `preorder_too_late`, `no_time_left` |
| Dishes | `dish_off`, `choice_off`, `choice_required`, `choice_too_many`, `not_enough_stock`, `has_your_allergen`, `package_incomplete`, `dish_gone` |
| Limits | `too_many_items`, `too_many_of_dish`, `too_heavy`, `too_many_attempts` |
| Coupons and points | `coupon_unknown`, `coupon_expired`, `coupon_minimum`, `coupon_used`, `coupon_stands_alone`, `coupon_not_for_these`, `points_too_few`, `points_minimum`, `points_maximum` |
| Payment | `payment_not_possible`, `payment_unanswered`, `refund_too_much`, `refund_waiting`, `refund_refused` |
| Staff | `not_allowed`, `needs_confirmation`, `confirmation_used`, `already_done`, `not_possible_now`, `changed_meanwhile` |
| Account | `link_used`, `link_expired`, `sign_in_failed`, `address_in_use`, `second_step_needed` |

An unknown error never reaches a customer as text. They read one general sentence, and staff see the error in Sentry.
