# Contract: Moving the Old Data

**Rules**: C13, C20, C36 | FR-074 to FR-081 | **Evening**: [switch-plan.md](../switch-plan.md)

The lead does this once, with small scripts. They are kept outside git, next to the private copies, and thrown away after day 8. Nothing of it is part of the shop.

## How

1. A copy of the old database and photos on the lead's own machine or the new server. Never in git, never in a message.
2. Empty databases for Medusa and Payload, with only their tables and the settings.
3. The scripts read the copy and write through Medusa's and Payload's own functions in the order below, with every event, message, print job and call to another service switched off.
4. The comparison: counts, and per order total, VAT per rate, discount and refunds to the cent. One difference stops everything.
5. A mistake means: fix the script, empty, start again. Nothing is repaired by hand in the new database.

Two rehearsals and the real evening use the same scripts. Working on a copy of the live data waits for the owner's word; until then invented data is used (trials 9 and 10).

## What goes where

| Order | Old | New |
| --- | --- | --- |
| 1 | Settings, opening hours, closed days | `setting`, `pickup_day` |
| 2 | Photos with folders, logos, drawings | Payload `media` |
| 3 | Terms, categories, tags, dishes, prices, stock, deposits, preorders | Medusa products, `dish` module, `price_change` with the dates the backups show |
| 4 | Choice groups and their use per dish | `choices` module, products "Keuzes" |
| 5 | Packages | Products of the type "pakket", `packages` module |
| 6 | Pages, articles, questions, quotes, menus, designs, redirects, old addresses, search titles | Payload |
| 7 | Customers, addresses, sign-in methods, message choices, allergens, saved dishes, preferred times | Medusa customers, `people` module. Passwords: the old hash with a small sign-in provider that checks it once and saves a new one |
| 8 | Coupons with use per person | Promotions, `coupon_rule`, `coupon_use` |
| 9 | Orders with notes, history, origin, other collector | Medusa orders with the old number and dates, `orders` module, line amounts from the old order, not calculated again |
| 10 | Payments, refunds, their numbers at Mollie | Medusa payments, `mollie_payment`, `refund_record`, `amount_row` |
| 11 | Points, also pending ones | `points_entry`; the balance per customer must be equal |
| 12 | Reviews, review requests, refusals, newsletter consent, open signups, stock alerts, refused measuring | `reviews`, `people` |
| 13 | Form requests | `requests` |
| 14 | Staff, Telegram accounts and chats, action log | Medusa users, `staff`, `telegram` |
| 15 | Print stations and history | `printing`, with station id and key hash unchanged |
| 16 | "Already sent" marks of messages, prints and statistics | `message` and `outside_copy`, with the same keys the new shop would use |
| 17 | Receipts | `document` for orders of which a receipt can still be asked |
| 18 | Counter of order numbers | Past the highest old number |

Every row reports: read, written, skipped with the reason. Two customers with the same address in another spelling stop the move and are reported.

## Open orders on the evening

Orders that are not finished also get their pickup booking, stock, coupon use, state and, if they are not paid, their payment at Mollie with a Medusa session, so they can be paid, refunded and handed over in the new shop.

## Going back

For 7 days a second small script can write new orders, payments, refunds, points, coupon use, refusals, requests and customers to the old shop, with the same numbers and with its mails off. It is rehearsed with the move.

## After the switch

The readable copy of the old order and tax data, with the comparison, goes to the owner's own storage for the legal period (FR-080). Then the working copies are deleted, on the owner's word.
