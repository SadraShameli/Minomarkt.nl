# Contract: Shared Types

One package for everything two parts exchange: `shop/packages/shared`. TypeScript and zod 4, no other dependency than `libphonenumber-js` and the date library. Site, Medusa, dashboard pages, Telegram, emails and tests import from it. Nobody writes the same list or shape a second time.

Owner: P02, the money group of the foundation. Two files belong to others: `src/mode.ts` to P01 and `src/limits.ts` to P03. A change is announced, and applied to every user of it in the same merge.

## Rules

- Fixed values are `as const` objects with a type of the same name, as in the print connector today.
- Every shape that crosses a border (browser, Medusa, Telegram, Mollie, Payload, a job's content) is a zod schema, and its type comes from the schema.
- No `any`. Outside data is `unknown` until a schema accepts it.
- Amounts in these shapes are whole cents, in fields that end in `Cents`.
- Texts for customers are not here. A `ShopProblem` has a code and values. The site turns codes into Dutch in one folder, `components/problem-text/`, with one file per part: `cart.ts` (P12), `checkout.ts` (P13), `account.ts` (P14). Telegram and the dashboard each have one file.
- The package has no `index.ts`. Its `package.json` opens each file by its own path, so two parts never change one list.
- Nothing secret is here, because the browser loads this package.

## Fixed values

| Name | Values |
| --- | --- |
| `ShopMode` (P01) | `local`, `test`, `live`. Without a value it is `test`. Every call to the outside first asks `mayLeave` |
| `OrderState` | `waiting_for_payment`, `payment_expired`, `received`, `preparing`, `ready`, `picked_up`, `not_picked_up`, `cancel_requested`, `cancelled` |
| `PayState` | `to_pay`, `paid`, `part_refunded`, `refunded`, `charged_back`. Calculated, never stored |
| `WayToPay` | `online`, `cash` |
| `PayMethod` | `ideal`, `creditcard`, `bancontact`, `applepay`, `paypal`. Only with `online`. At the start `ideal` and `creditcard` are on |
| `Role` | `owner`, `staff` |
| `Channel` | `site`, `dashboard`, `telegram`, `system` |
| `PriceRule` | `sum`, `percent`, `fixed_discount`, `fixed_price` |
| `DepositMode` | `off`, `separate`, `included` |
| `VatDay` | `order_day`, `pickup_day` |
| `ChoiceKind`, `TermKind`, `DishUnit` | `single` `multiple`; `allergen` `ingredient` `diet`; `piece` `kilo` |
| `PointsKind` | `earned`, `redeemed`, `reversed`, `restored`, `expired`, `manual` |
| `PointsExpiry`, `PointsMaximum`, `PointsRounding` | `never` `rolling` `inactivity`; `none` `percent` `fixed`; `floor` `round` |
| `ConsentKind`, `MeasuringChoice` | `functional`, `statistics`, `marketing`; `yes`, `not_chosen`, `refused` |
| `FormKind`, `RequestBox` | `catering` `contact` `newsletter`; `active` `doubtful` `spam` `trash` |
| `RequestAction` | `read`, `unread`, `spam`, `trash`, `restore`, `delete`, `assign`, `unassign`, `close`, `reopen` |
| `SignupState` | `pending`, `processing`, `confirming`, `accepted`, `failed`, `cancelled` |
| `JobState`, `PaperLayout` | Unchanged from the print connector |
| `OrderSource` | The 14 values of today: `google_business`, `google_ads`, `search`, `instagram`, `facebook`, `tiktok`, `qr`, `email`, `reorder_link`, `campaign`, `referral`, `direct`, `admin`, `unknown` |
| `ChatTopic` | `orders`, `alerts`, `reports`, `forms`, `log` |
| `MessageChannel`, `MessageState` | `email` `sms` `telegram` `dashboard`; `open` `sending` `sent` `failed` `not_needed` |
| `StaffAction` | Every value in the table "Staff actions" of [admin-api.md](admin-api.md#staff-actions) |
| `MessageKind` | Every value in the table "Every message" of [events-and-messages.md](events-and-messages.md#every-message) |
| `AlertKind`, `ReportKind` | The tables "Alerts to staff" and "Reports" of the same file |
| `CoolingOff` | `none`, `part`, `all` |
| `RefundPurpose` | `order`, `difference`. A `difference` is the money that goes back after an order change made it cheaper: it writes no rows in the ledger and never starts a cancel (M8, M13) |
| `BrowserEvent` | The 23 browser events of inventory.md with their details, from the plan of P26 |

`ORDER_STEPS` is the map of allowed steps between order states, and `CORRECT_STEPS` the map of the steps that the owner may put back, both from [money-rules.md](../money-rules.md). Each other column with fixed values in [data-model.md](../data-model.md) has a list with the values that stand there.

## Main shapes

| Shape | Holds | Made by | Used by |
| --- | --- | --- | --- |
| `Dish`, `DishCard` | What a page shows of a dish: price, offer, "from", photo, terms, allergens checked, state of availability. `relatedButton` of a `Dish` is its text, address and whether it opens a new tab, or nothing without both text and address. `Dish`, `Package` and `Category` have `updatedAt`: the last moment that what a page shows was changed, also through a price, photo, term or choice. A dish counts for its packages and categories too. Stock, reviews and the sales rank do not count | P11 | Site, search, Google, menu designs |
| `DishReview` | An approved review: name and stars, both empty when unknown (old reviews may have no stars and never count in the average), text, real buyer or not, answer, moment | P11 | Site |
| `CustomerReview`, `GuestReview` | What a visitor sends as a review: dish, 1 to 5 stars, text of at most 2000 signs, `orderKey`; a guest also a name of at most 245 signs and an email address. In `shapes/people.ts` | P11 | Site, Medusa |
| `Menu` | All dishes with choices, terms, packages, and categories with parent, kind, short name, place, hidden places and the ids of the 4 best sold dishes that are on sale | P11 | Site, menu designs |
| `ChoiceGroup`, `LineChoices` | Groups with rules; the answers on a line with name and price of that moment | P02 | Cart, checkout, receipts, order again |
| `Package`, `PackageLine` | Package with items and rule; which lines form one package. `PackageLine` also holds the price rule and `items`, the full contents of that copy (dish and pieces), as they were when the package was added. So an old cart and an order keep their own contents. The rule is different: an open cart takes the rule of now at every reading and saves it on its lines, and an order keeps the one it was sold with. Empty in `OrderedPackage` for an order of the old shop | P02 | Same |
| `CartView` | See below | P12 | Site |
| `CouponConditions` | Minimum and maximum amount in cents, not with offers, only or not for these dishes and categories, only for these email addresses, at most this number of items, stands alone, times per person, times in total | P02 | P02, P12, P21 |
| `CartNotes` | What is kept in the cart's `metadata.shop`; see the plan of P02 | P02 | P02, P12, P13 |
| `Amounts` | What `calculateAmounts` returns: per line and per VAT rate gross, package, coupon, points, net, base and VAT, and the totals | P02 | Cart, orders, refunds, receipts, reports |
| `ShopStatus` | Pickup and shop hours, days with other hours, days ahead, minutes of a time and of preparing, ordering on or off (on too for a visitor with the owner's pass), when it opens again as long as that moment has not passed, the server's moment | P13 | Site |
| `PickupDay`, `PickupTime` | Day with times: free, full, not offered | P13, P16 | Site, dashboard, Telegram |
| `OrderView` | See below | P13 | Order page, account, emails |
| `OrderForStaff` | Order page of the dashboard: lines with choices and **their allergens**, amounts, VAT, payments, refunds, chargebacks, contact, origin, notes, history, points of attention. Also: the allergens this customer avoids and which lines hold one (nothing for a guest), "Bezwaar marketing" when the customer objected at the checkout, and the loyalty points spent, expected, earned and given back | P16 | Dashboard, Telegram |
| `OrderAgain` | Added, skipped with the reason, packages that became separate dishes | P14 | P13, P14 |
| `TotalChange` | List inside `total_changed`: line or discount, what changed (price, choice, discount, gone), old and new cents | P02 | P13 |
| `RefundPreview`, `ChangePreview` | Lines, amounts per VAT rate, points, stock choice, difference, key | P02 | Dashboard |
| `Receipt` | The content of a receipt or invoice; contains today's `receiptDataSchema` unchanged | P18 | Printing, emails, files |
| `ReportView` | Title, name of the date, what is in it, made on, and blocks: `figures`, `table`, `bars`, `text`. A value has a kind: `cents`, `count`, `percent`, `text`, `day` | P19 | Dashboard, Telegram, files |
| `SpeedMeasurement` | Name, start, end, share, kind, slower than how many milliseconds, number of files, size | P29 | P28 |
| `StaffPerson` | User, role, Telegram accounts, second step done | P03 | Every staff route |
| `PersonForStaff` | Contact, counts, balance, next expiry, blocked address, sign-in ways | P21 | Dashboard, Telegram |
| `RequestForms`, `RequestInput`, `RequestForStaff` | Fields per form with label and check; what a visitor sends; what staff see | P22 | Site, dashboard, Telegram, emails |
| `OrderOrigin`, `OrderMeasuring` | Source and detail; statistics (`MeasuringChoice`), marketing, Google's visitor and session number, Algolia's token and clicks | P26 | `place-order`, P26 |
| `SiteSettings` | The fields of the settings that the site may know, see [store-api.md](store-api.md#settings-for-the-site) | P03 | Site |
| `Settings.*` | One schema per group of settings, with the start values. The fields are the tables "Every setting" in the plan of P28 and "Settings" in [data-model.md](../data-model.md#settings) | P02 | Medusa, site |
| `ShopEvent` | Name and content per event | P02 | Workflows, subscribers |
| `ContentCodeInput`, `ContentHandle`, `ContentPerson` | `shapes/content-staff.ts`: the hand-over of staff to the content admin | P06 | P03, P06 |
| `Refusal`, `isProblem`, `Received`, `CodeInput`, `ActionInput` | `shapes/answers.ts`: a refusal with the cart that came with it, how to tell it from an answer, "received", the code of a mail, the key of an action | P06 | Site, browser, every route of store-api.md |
| `PickupForCart`, `ReopenCartInput`, `ChangedOrder`, `OrderAgainInput`, `OrderedAgain`, `OrderPassState`, `ReviewQuestion` | `shapes/checkout.ts`: days and times for a cart, opening an order again, ordering again, the owner's pass | P06 | P13, P14, P28 |
| `SearchQuestion`, `SearchFound`, `SearchWordInput` | `shapes/search.ts`: word and kind (`dish`, `package`), ids of dishes and packages, a counted word | P06 | P15 |
| `Session`, `SignedIn`, `LinkView`, `GoogleFinished`, `EmailChanged`, `EmailUndone` and the inputs of `/account` | `shapes/sign-in.ts`: every way to sign in, passwords and change of address. `AccountPlace` is the fixed list of places to return to | P06 | P14 |
| `Account`, `OwnOrders`, `OwnPoints`, `MessageChoices`, `SavedMessages`, `PreferredTime`, `ClaimedOrders` with their questions | `shapes/account.ts`: the pages of an account. `NewsletterChange` is `on`, `invited`, `busy`, `failed` | P06 | P14, P22 |
| `SavedDishes`, `SaveDishInput`, `OwnAllergens`, `SaveAllergensInput`, `StockAlertInput` | `shapes/own-dishes.ts`: saved dishes, allergens to avoid with the state of the consent (`none`, `given`, `to_ask`), asking a stock alert | P06 | P11, P14 |
| `PostcodeQuestion`, `FoundAddress`, `MedusaCustomer`, `MedusaAddress`, `CustomerInput`, `AddressInput` | `shapes/addresses.ts`: address by postcode; Medusa's own customer and addresses, without `metadata` | P06 | P14 |
| `PrivacyInput`, `PrivacyAsked`; `NewsletterAnswer`; `SpamChallenge`; `RefusalInput` | `shapes/privacy.ts`, `newsletter.ts`, `spam-check.ts`, `refusals.ts` | P06 | P14, P20, P21, P22, P26 |

### `CartView`

`keptUntil`: until when Medusa keeps the cart, and so until when its cookie lives.

Lines and packages, each with its place in the cart (`position`, a number to compare, also with that of a removed line), photo, choices, whether the dish has options at all (`hasChoices`: then "Wijzigen" shows, also when nothing was chosen; at a package it is true only when one of its dishes has a required choice, because its window asks nothing else), the pickup day of a dish that is ordered ahead (`preorder`), amount, prices, **its own problems** and, for a removed line, the key for the undo; amounts; coupons with their saving; remembered welcome offer; extras; way of paying and `PayMethod`; chosen time and first pickup time; preorder day with its deadline; points: balance, what can be spent and its worth, how many are spent (their worth stands in the amounts), what this order earns, what is still needed; the [cooling-off period](store-api.md#cooling-off-period); what changed since the last visit; `openOrder` for a cart whose order is not paid yet (private address, held until); whether the page may announce a review request (`mayAskReview`: false when a refusal of this person stands, made at the checkout, in the account or through a stop link; the account can take it back); problems of the whole cart.

### `OrderView`

Number, state, pay state, lines, amounts, VAT per rate; pickup day and time; contact details; name and phone of another collector, only on old orders; last payment attempt with method and state; `hold until`; late (`over` or `full`) for a payment that came after its time; open difference; refunds with their state; what was paid too much and went back (`returnedCents`), and what still has to go back (`returningCents`); chargeback; points; receipts that exist; the cooling-off period; what is possible now (pay, other way, change the order, cancel, order again, withdraw), each with the reason when it is not. It holds no internal note, no staff member and no key.

## `ShopProblem`

A problem is `{ code, values }`. In a workflow it is thrown as a `MedusaError` with `code: "shop:<code>"`, because Medusa turns an error into plain data between workflows. `readProblem(error)` recognises it; nobody uses `instanceof`.

| Group | Codes |
| --- | --- |
| Ordering | `ordering_off`, `total_changed`, `cart_empty`, `cart_already_ordered`, `details_missing`, `invalid_phone`, `invalid_email`, `pickup_not_confirmed` |
| Pickup | `time_missing`, `time_invalid`, `time_full`, `time_not_offered`, `day_closed`, `preorder_other_day`, `preorder_too_late`, `no_time_left` |
| Dishes | `dish_off`, `choice_off`, `choice_required`, `choice_too_few`, `choice_too_many`, `not_enough_stock`, `has_your_allergen`, `package_incomplete`, `dish_gone`, `line_gone`, `package_gone` |
| Limits | `too_many_items`, `too_many_of_dish`, `too_heavy`, `too_many_attempts` |
| Coupons and points | `coupon_unknown`, `coupon_expired`, `coupon_minimum`, `coupon_maximum`, `coupon_used`, `coupon_stands_alone`, `coupon_not_for_these`, `coupon_not_for_all`, `coupon_not_on_offer`, `coupon_email`, `coupon_already_added`, `points_too_few`, `points_minimum`, `points_maximum` |
| Payment | `payment_not_possible`, `payment_unanswered`, `refund_too_much`, `refund_waiting`, `refund_refused` |
| Staff | `not_allowed`, `needs_confirmation`, `confirmation_used`, `confirmation_expired`, `already_done`, `not_possible_now`, `changed_meanwhile`, `stock_changed`, `still_used`, `condition_circle` |
| Account | `link_used`, `link_expired`, `link_unknown`, `sign_in_failed`, `wrong_password`, `password_too_short`, `address_in_use`, `google_in_use`, `google_unconfirmed`, `second_step_needed`, `mail_limit`, `message_off` |
| Address | `postcode_invalid`, `postcode_unknown`, `postcode_unavailable` |
| General | `not_found`, `busy` |

| Code | Values, besides what its name says |
| --- | --- |
| `cart_already_ordered` | Private address of the order |
| `details_missing` | Per field: `required`, `too_long` with the maximum, `invalid` |
| `total_changed` | Old and new total, list of `TotalChange` |
| `too_many_attempts` | Seconds to wait, name of the limit |
| `needs_confirmation` | Code, end time, lines to show; for several orders also their number and the total that goes back |
| `confirmation_expired` | Nothing more. The question is older than 5 minutes, or a newer one replaced it |
| `ordering_off` | When ordering opens again, when that is known |
| `already_done`, `not_possible_now`, `changed_meanwhile` | The state of now, person and time of the change. `changed_meanwhile` also has `start`: the new pickup time when an order was moved meanwhile, otherwise empty |
| `stock_changed` | Name of the dish or choice, and its number of now; empty when it is not counted any more. Nothing was saved |
| `still_used` | Id and name of everything that still uses it, such as the packages with a dish, or the dishes with a choice group |
| `condition_circle` | Id and name of the choice groups that wait for each other |
| `coupon_expired` | `before` the start or `after` the end |
| `coupon_stands_alone` | The code that stands alone |
| `coupon_minimum`, `coupon_maximum` | The amount in cents |
| `coupon_not_for_these`, `coupon_not_for_all` | Nothing more. The first: no dish in the cart counts. The second: a fixed amount, and one dish in the cart does not count. The number of items is no refusal: the discount then counts for that number |
| `coupon_email` | Whether an address was filled in: `missing` or `other`. Never which address it belongs to |
| `mail_limit` | `day` or `hour` |
| `message_off` | The kind that the owner switched off, so the page never says that a mail was sent |
| `not_found` | Nothing. A wrong key, an unknown order and an order of somebody else all give this |
| `busy` | Nothing. The lock was not free within 30 seconds, or the site got no good answer from Medusa: ask again with the same key ([store-api.md](store-api.md#what-is-sent-and-answered)) |

An unknown error never reaches a customer as text. They read one general sentence, and staff see the error in Sentry.
