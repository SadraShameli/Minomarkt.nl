# Check I: cookies, measured events, limits on attempts, tools for maintenance

Lines 738 to 868 of [coverage.md](../coverage.md), read by an agent of P21 on 26 December 2026. Paths are below `shop/`. Everything was judged by reading: nothing was started, and no test was run.

## Open

Ten lines, all of them commands. The work behind each one is there and is used by the dashboard, Telegram or a job; only the file in `apps/medusa/src/scripts/shop/` is missing. They are the unticked tasks P28-T032 and P28-T033.

| Line | Missing command | Today | What it can start |
| --- | --- | --- | --- |
| Commands for: search settings | `search.ts`: `search settings` | `wp mino algolia configure` puts settings and synonyms in place, without touching the dishes | `upsertIndex` in `modules/algolia/service.ts`, which puts settings and synonyms in place without the dishes. The plan of P28 names `readSearchList`, which only reads, so the plan falls short of today |
| Commands for: ranking | `search.ts`: `search ranking` | `wp mino algolia ranking`, sales of 90 days | `countSalesRank` in `workflows/search/count-sales-rank.ts` |
| Commands for: rebuild and sync | `search.ts`: `search rebuild`, `search sync [dish=]`. Also `search forget-compounds`, for the way back | `wp mino algolia reindex`, `sync [--post=]` | `refreshSearch` in `workflows/search/refresh-search.ts`; `forgetCompounds` in `compounds.ts` |
| Commands for: availability | `availability.ts`: `list [words]`, `off`, `on` | `wp mino availability` | `setAvailability` in `workflows/catalogue/set-availability.ts` |
| Commands for: stock of choices | `choices.ts`: `choices stock [order=]` | `wp mino options reconcile [--order=]` | `checkChoiceStock` in `workflows/catalogue/check-choice-stock.ts` |
| Commands for: orders | `orders.ts`: `orders today [state=]`, `orders open` | `wp mino orders today`, `pending` | `readBoard`, `findOrders` in `workflows/staff-orders/read/` |
| Commands for: closing and moving pickup | `pickup.ts`: `close day= [reason=]`, `reopen day=`, `move order= to= [full]` | `wp mino pickup close`, `reschedule`, both with a dry run | `closeDay`, `reopenDay`, `moveOrder` in `workflows/orders/` |
| Commands for: preorders | `preorders.ts` | `wp mino preorders` | `readPreorders` in `workflows/reports/read/preorders.ts` |
| Commands for: print | `print.ts`: `print status [order=]`, `print again order=` | `wp mino print status`, `requeue` | `readPrinting`, `printReceipt` in `workflows/printing/` |
| Commands for: reminders | `reminders.ts`: `customers [order=]`, `staff` | `wp mino pickup reminder` with a dry run, and the alerts for staff | `sendReminders` in `workflows/order-messages/send-reminders.ts`; the job `order-alerts` |

Each needs its `test` word. `pickup close test` must show the orders of that day, and `reminders customers test` must name the orders and send nothing.

## Repaired

| Line | What was wrong | Commit |
| --- | --- | --- |
| The list of cookies per service | Algolia's own library keeps `AlgoliaObjectQueryCache` in the browser after a click on a result. It was not in the list, and a refusal of statistics left it there. Now it is listed and removed | `a74077aa` |
| The list of cookies per service | Four values that Medusa's dashboard keeps in the browser of staff were not in the list | `272d07e9` |
| Ajax bundle, Ajax cart | Changing and removing a package counted as "Ajax bundle" (60). Today only adding does; the other two count as "Ajax cart" (300) | `d6ce49b9` |
| Page password | A try given back just after its time ran out left a counter without an end, which could shut a visitor out for good | `88561363` |

## Cookies and services

| Line | Main file | Result |
| --- | --- | --- |
| Functional: Shop, sign-in, page cache, Google sign-in, Mollie | `apps/web/src/features/consent/services.ts` | built. Always on. The cookie of the page cache (LiteSpeed) no longer exists; Mollie stores nothing on our address |
| Statistics: Google Analytics, order origin | `apps/web/src/features/measuring/follow-consent.ts`, `order-origin.ts` | built. Both run until refused |
| Statistics: Microsoft Clarity, Algolia clicks | `apps/web/src/features/measuring/clarity.ts`, `algolia-insights.ts` | built. Both only after a yes, and both stop at a refusal |
| Marketing: Google Maps, Google customer reviews | `apps/web/src/components/map/map-canvas.tsx`, `apps/web/src/features/measuring/customer-reviews.tsx` | built. After a yes; the map also with its own button |
| The list of cookies per service, with purpose and period | `apps/web/src/features/consent/cookie-table.tsx` | built, `a74077aa`, `272d07e9` |

### Names really written

Compared with every place that writes a cookie or browser storage, and with the libraries.

| Name | Written in | Period in the code | In the list |
| --- | --- | --- | --- |
| `__Host-mino_cart`, `mino_cart_count` | `apps/web/src/features/cart/server/cart-cookie.ts` | `cartDays` 2, `cartDaysAccount` 7 | Same. The text is fixed: it does not follow when the owner changes these two settings |
| `__Host-mino_customer`, `mino_signed_in` | `apps/web/src/server/session.ts` | 14 days, or until the browser closes with a token of 2 days | Same |
| `__Host-mino_account_link` | `apps/web/src/features/account/link/link-cookie.ts` | 1 hour | Same |
| `__Host-mino_google_state` | `apps/web/src/features/account/google/state-cookie.ts` | 20 minutes | Same |
| `__Host-mino_order_pass` | `apps/web/src/features/pickup-status/pass-cookie.ts` | 60 minutes | Same |
| `mino_page_*` | `apps/web/src/server/page-password.ts` | 10 days | Same |
| `mino_cookies`, `mino_consent`, `mino_map` | `apps/web/src/features/consent/consent.ts` | 365 days | Same |
| `mino_analytics_flash` | `apps/web/src/features/measuring/flash.ts` | 120 seconds | Same |
| `mino_origin` | `apps/web/src/features/measuring/order-origin.ts` | Until the browser closes | Same |
| `_ALGOLIA`, `mino_algolia_attribution` | `apps/web/src/features/measuring/algolia-insights.ts` | 180 days, 14 days | Same |
| `AlgoliaObjectQueryCache` | the library `search-insights` 2.17.3 | Until removed | Added |
| `_ga`, `_ga_*`, `_clck`, `_clsk` | Google and Microsoft | Not readable here | 2 years; 1 year and 1 day, as today |
| `mino-checkout-draft`, `mino-order-again`, `mino-form-draft` | `draft.ts`, `kept-messages.ts`, `form-draft.ts` | The tab; the last one 1 hour | Same |
| `mino-tv-*` | `apps/web/src/features/menu-designs/board/board-state.ts` | Until cleared | Same |
| `__Host-staff`, `__Host-staff_state`, `__Host-medusa`, `__Host-mino_preview` | `apps/web/src/content/sign-in/cookies.ts` | 10 hours, 10 minutes, 10 hours, 1 hour | Same |
| `lng`, `medusa_admin_theme`, `notificationsLastReadAt`, `medusa_preload_error_reloaded_at` | Medusa's dashboard 2.25.5 | Until cleared; the last one the tab | Added |

## Measured events

| Line | Sent by | Values | Result |
| --- | --- | --- | --- |
| In the browser: add_to_cart | `apps/web/src/features/cart/measure-cart.ts`; ordering again through `flash.ts` | value, items | built |
| In the browser: add_to_wishlist | `apps/web/src/features/menu/save-dish.tsx` | value, one item | built |
| In the browser: coupon_applied | `apps/web/src/features/cart/measure-cart.ts`, coupon and points as today | none | built |
| In the browser: coupon_rejected | Same | none | built |
| In the browser: filter_menu | `apps/web/src/features/menu/measure-lists.tsx` in the catalogue, menu, packages and search | `facet_name`, `facet_value`; the eight names of today | built |
| In the browser: login | `apps/web/src/features/account/server/start-session.ts`, then `flash.ts` on the next page | none; not for staff | built |
| In the browser: remove_from_wishlist | `apps/web/src/features/menu/save-dish.tsx` | value, one item | built |
| In the browser: review_submit | `apps/web/src/features/reviews/review-form.tsx` | none; not for staff | built |
| In the browser: search | `apps/web/src/features/measuring/search-words.ts` | `search_term`, from 2 letters after 1.2 seconds; never an email address or phone number | built |
| In the browser: select_pickup_slot | `apps/web/src/features/checkout/checkout-form.tsx` | none | built |
| In the browser: sign_up | As login | none; not for staff | built |
| In the browser: add_payment_info | `apps/web/src/features/checkout/measure-checkout.ts` | value, items, `payment_type` with the names of today | built |
| In the browser: begin_checkout | `apps/web/src/features/checkout/checkout-form.tsx` | value, items; once per page | built |
| In the browser: checkout_rejected | `apps/web/src/features/checkout/measure-checkout.ts` | `reason`, the words of today | built |
| In the browser: delivery_click | `apps/web/src/features/measuring/link-clicks.tsx` | `placement` | built |
| In the browser: form_error | `apps/web/src/features/requests/use-request-form.ts` | `form_id`, `form_name` | built |
| In the browser: generate_lead | Same | Same | built |
| In the browser: remove_from_cart | `apps/web/src/features/cart/measure-cart.ts` | value, items | built |
| In the browser: select_item | `apps/web/src/features/measuring/list-views.ts` | `item_list_name`, item with place | built |
| In the browser: view_cart | `apps/web/src/features/cart/page/cart-screen.tsx` | value, items | built |
| In the browser: view_item | `apps/web/src/features/menu/measure-lists.tsx`, on the page and in the window of a dish | value, one item | built |
| In the browser: view_item_list | `apps/web/src/features/measuring/list-views.ts` | Half a card in view; the five list names of today | built |
| In the browser: web_vital | `apps/web/src/features/measuring/page-speed.tsx` | TTFB, LCP, CLS and INP with page type and device | built |
| From the server: order_placed | `apps/medusa/src/subscribers/google-analytics/placed.ts` | number, value, `payment_type`, items; again after a fault, at most 72 hours | built |
| From the server: purchase | `apps/medusa/src/subscribers/google-analytics/picked-up.ts` | Same, only when picked up | built |
| From Tag Manager: contact_click | The container; `docs/measuring.md` | `contact_method` | built as far as this repository goes: the container is loaded by `tag-manager.tsx`. The trigger itself stands at Google and was not looked at |
| From Tag Manager: scroll_depth | Same | `percent_scrolled` | Same. The guide names one open question: scrolling on a page that opened without a full load |
| Algolia: dish viewed | `apps/web/src/features/search/search-clicks.ts` | "Result Viewed", as today | built |
| Algolia: result clicked | Same | "Result Clicked", with place and query | built |
| Algolia: order completed | `apps/medusa/src/workflows/measuring/send-algolia-order.ts` | "Order Completed", amounts without VAT | built |

**The choice of the visitor.** Every browser event goes through `send()` in `events.ts`: not after a refusal, and not on a private address. The two events of the server need a visitor number, which is not kept after a refusal; a later refusal removes it from the orders. The three of Algolia need a yes.

## Limits on attempts

| Line | Today and new | Counted in | Result |
| --- | --- | --- | --- |
| Ajax nonce | 120 in 10 minutes | `apps/medusa/src/api/rules/cart.ts`, making a cart | built |
| Ajax bundle | 60 in 10 minutes | `apps/medusa/src/api/rules/cart.ts`, adding a package | built, `d6ce49b9` |
| Ajax coupon | 30 in 10 minutes | `apps/medusa/src/api/rules/cart.ts` | built |
| Ajax cart | 300 in 10 minutes | `apps/medusa/src/api/rules/cart.ts`, `checkout.ts`, `menu.ts` | built, `d6ce49b9` |
| Checkout submit | 5 in 30 minutes | `apps/medusa/src/api/rules/checkout.ts`; a refused order is given back | built |
| Product review | 5 in 1 hour | `apps/medusa/src/api/rules/menu.ts` | built |
| Site form | 5 in 15 minutes, per form | `apps/medusa/src/api/rules/requests.ts` and the other forms | built |
| Form start | 120 in 10 minutes | `apps/medusa/src/api/rules/requests.ts` | built |
| Form mail total | 30 in 1 day | `apps/medusa/src/workflows/requests/mails.ts` | built |
| Doubtful form mail | 10 in 1 day | Same | built |
| Doubtful newsletter entry | 20 in 1 day | `apps/medusa/src/workflows/requests/take-request.ts` | built |
| Form receipt | 1 in 1 day, per address | `apps/medusa/src/workflows/requests/mails.ts` | built |
| Login ip | 20 in 15 minutes | `apps/medusa/src/api/rules/account.ts`, `medusa-auth.ts`; only wrong ones | built |
| Login user | 5 in 15 minutes | Same; also at changing a password or email address | built |
| Lost password ip | 5 in 1 hour | `apps/medusa/src/api/rules/account.ts`, `medusa-auth.ts` | built |
| Lost password identifier | 5 in 1 hour | Same | built |
| Register ip | 10 in 1 hour | `apps/medusa/src/workflows/account/finish-sign-in.ts`; staff in `medusa-auth.ts` | built |
| Google sign in ip | 20 in 15 minutes | `apps/medusa/src/api/rules/account.ts` | built |
| Reorder | 30 in 1 hour | `apps/medusa/src/api/rules/account.ts`; in `checkout.ts` also paying again and changing an unpaid order | built |
| Reorder click | 1 in 10 seconds | `apps/medusa/src/api/limits/apply.ts`; the second click gets the first answer | built |
| Magic link ip | 10 in 1 hour | `apps/medusa/src/api/rules/account.ts` | built |
| Magic link email | 5 in 1 hour | `apps/medusa/src/api/rules/account.ts` | built |
| Email change | 5 in 1 day | `apps/medusa/src/api/rules/account.ts` | built |
| Magic link ip day | 10 in 1 day | `apps/medusa/src/api/rules/account.ts` | built |
| Account mail total | 30 in 1 day | `apps/medusa/src/workflows/account/allow-mail.ts` | built |
| Staff password mail | 5 in 1 day | `apps/medusa/src/workflows/staff/may-send-password-link.ts`, `customers/send-password-link.ts` | built |
| Chat webhook volume | 120 in 1 minute | `apps/medusa/src/api/rules/telegram.ts` | built |
| Chat webhook auth fail | 10 in 5 minutes | `apps/medusa/src/api/rules/telegram.ts`; only a wrong secret | built |
| Product options | 300 in 1 hour | `apps/medusa/src/api/rules/menu.ts` | built |
| Postcode | 30 in 1 hour | `apps/medusa/src/api/rules/account.ts` | built |
| Newsletter webhook | 60 in 1 minute | `apps/medusa/src/api/rules/requests.ts` | built |
| Newsletter invite | 3 in 1 day, per address | `apps/medusa/src/workflows/newsletter/send-signup.ts` | built |
| Newsletter invite total | 100 in 1 day | Same | built |
| Pickup slots | 120 in 1 hour | `apps/medusa/src/api/rules/checkout.ts` | built |
| Admin interaction | 10 in 1 minute, per person and action | `apps/medusa/src/api/limits/apply.ts`, `telegram/access.ts` | built |
| Admin personal data | 20 in 1 minute, per person and screen | Same; a page that refreshes itself is not counted | built |
| Measuring refusal | 30 in 1 hour | `apps/medusa/src/api/rules/messages.ts` | built |
| Own search | 300 in 1 hour | `apps/medusa/src/api/rules/search.ts` | built |
| Menu files | New: 120 in 10 minutes | `apps/web/src/app/(site)/menu-bestanden/[file]/route.ts` | built |
| Page password | New: 10 in 15 minutes | `apps/web/src/server/page-password.ts` | built, `88561363` |

The numbers stand in `packages/shared/src/limits.ts`. What happens without a counter is for every line the same as in the inventory.

## Tools for maintenance

| Line | Command | Without sending or changing | Result |
| --- | --- | --- | --- |
| Commands for: action log | `log`, `log.ts` | Only reads | built |
| Commands for: roles | `staff list`, `staff owner`, `staff.ts` | `staff owner test` | built |
| Commands for: search settings | None |  | open, see above |
| Commands for: ranking | None |  | open, see above |
| Commands for: rebuild and sync | None |  | open, see above |
| Commands for: availability | None |  | open, see above |
| Commands for: caches | `refresh`, `refresh.ts` | `test` | built |
| Commands for: Telegram commands and webhook | `telegram status`, `commands`, `connect`, `telegram.ts` | `test` | built |
| Commands for: content upgrade | `content:upgrade`, `apps/web/src/content/tools/command.ts` | `test` | built |
| Commands for: coupons | `coupons list`, `make`, `coupons.ts` | `test` | built |
| Commands for: customer lookup | `customers`, `customers.ts` | Only reads | built |
| Commands for: deposits | `deposits`, `deposits.ts` | Only reads | built |
| Commands for: both reports | `report morning`, `evening`, `report.ts` | `test` shows the report and which chats would get it | built |
| Commands for: forms | `requests recent`, `show`, `requests.ts` | Only reads | built |
| Commands for: Google menu | `google-menu`, `google-menu.ts` | `test` prints the menu without calling Google | built |
| Commands for: legal texts | `content:legal`, `command.ts` | `test` | built |
| Commands for: points correction | `points correct`, `points.ts` | `test` | built |
| Commands for: expiry and figures | `points expire`, `points figures`, `points.ts` | `test`; figures only reads | built |
| Commands for: all mails as a test | `mails list`, `send`, `export`, `mails.ts` | `test`, or `export` to files | built |
| Commands for: newsletter signups and template | `newsletter signups`, `template`, `template export`, `newsletter.ts` | `test` | built |
| Commands for: stock of choices | None |  | open, see above |
| Commands for: orders | None |  | open, see above |
| Commands for: photos | `content:photos count`, `make`, `command.ts` | `count`. Sends nothing | built |
| Commands for: closing and moving pickup | None |  | open, see above |
| Commands for: preorders | None |  | open, see above |
| Commands for: print | None |  | open, see above |
| Commands for: reminders | None |  | open, see above |
| Commands for: review requests | `reviews request`, `reviews.ts` | `test` | built |
| Commands for: screens as text | `screen`, `screen.ts` | Only reads | built |
| Commands for: jobs | `jobs list`, `run`, `jobs.ts` | `test` | built |
| Measuring slow pages: start | `apps/medusa/src/scripts/measure.ts` `start`; followed by the site, Medusa and the worker through `packages/observing/src/measuring.ts` | Sends nothing | built |
| Measuring slow pages: stop | `apps/medusa/src/scripts/measure.ts` `stop`; also stops by itself at its end time | Sends nothing | built |
| Measuring slow pages: report and export | `apps/medusa/src/scripts/measure.ts` `report`, `export` | Only reads | built |
| Measuring slow pages: figures per address | `apps/medusa/src/workflows/running/read-speed.ts` | Only reads | built. The number of all requests and the database time come from Sentry and need its read key on the live shop |
| Measuring slow pages: waiting prints and failed jobs | Same file, `readWaitingWork` | Only reads | built |
| Page to start, stop and remove measurements of slow pages | `apps/medusa/src/admin/components/status/speed.tsx` |  | different on purpose: a block on the page "Status", [differences.md](../differences.md) |
| Commands that send can also run without sending | `apps/medusa/src/scripts/shop-runner/runner.ts` | The runner starts nothing when a command that changes something has no `test` | built, for the commands that exist |
