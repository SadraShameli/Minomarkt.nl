# What Will Be Different

**For**: the owner | **Date**: 2026-12-26 | Collected from all parts

Everything else is meant to stay as it is today. If you notice something that is not on this list, it is a fault and gets fixed. Each line says what changes and why. Lines with **Your choice** are the few where you may want something else; without an answer the shop is built as written here.

## Customers: looking and choosing

| What | Why |
| --- | --- |
| A dish page has a line "Ingrediënten" when the text does not list them already | People with an allergy or a diet need it |
| A dish of which nobody has checked the allergens says so | Saying nothing would look as if there are none |
| Someone who saved allergens to avoid is asked once for permission at the next visit to the account. "No" deletes the list | This is health data, and the old shop never asked. **Your choice** |
| Next to the reviews stands where they come from and how they are checked, and a review from a real buyer has a mark | The law asks for it |
| A "was" price is the lowest price of the past 30 days. Until 30 days are known there is none | The law asks for it |
| The words that type themselves on the search page stop after 5 seconds | Moving text without end disturbs people who read slowly |
| The wave on the page "not found" plays once, and the current step of an order moves for at most 5 seconds | The same reason |
| When the search service is down, searching still works, but understands fewer words | Better than an empty page |
| Small text on some coloured areas is a little darker | It was too hard to read |
| Icons look slightly different | They come from one ready set |
| The hint "order before ... for today" also shows on days with other hours | Today it is missing then, which is a fault |
| When something breaks, a Dutch page in the shop's look appears | Today that is a plain page of WordPress |

## Customers: ordering and paying

| What | Why |
| --- | --- |
| The last button says that ordering means paying, for example with "betalen" in it | The law asks for it |
| Around the button stand the total, the pickup time, the way to pay, the details of the shop, and per kind of dish whether an order can be undone later | The law asks for it. Fresh food cannot be returned; for sealed drinks and packaged goods other words apply |
| Without an email address a customer gets a text message with a link to the order | You asked for it; today texts are switched on but never go out, because the key is missing |
| The checkout says that a request for a review follows, with a box "Liever niet" | You asked for a way to refuse |
| A changed price or sold out dish opens a window with old and new, and the customer must agree | Nobody pays an amount they did not see |
| The page of an order says more: being prepared, moved, not picked up, money on its way | Today some of these moments have no text |
| A customer can cancel an order that is not paid yet, on the page of the order | Less phoning. An order to pay in the shop is still cancelled by phone. **Your choice** |
| An order to pay in the shop can still be paid online | Handy, and staff are told not to ask for money again |
| Links to pay or see an order no longer ask to sign in or to type an email address | The link itself is the proof |
| Someone who pays twice, or pays for a cancelled order, gets the money back by itself, with a message | You asked for it |
| In rare orders the VAT changes by a cent: a package with both VAT rates and a discount larger than one dish | The old shop puts the VAT at the wrong rate there. The total to pay stays the same. **Needs your written yes** (example orders 84 and 85) |

## Customers: account, cookies and mail

| What | Why |
| --- | --- |
| Everyone may have to sign in once more after the switch. Passwords stay the same | The new shop cannot take over open sessions |
| A cart that is open on the evening of the switch may be lost | Accounts, orders and saved dishes do move; open carts cannot |
| Signing in and a new password go by email address only, no longer by user name | New accounts have no user name |
| A customer can ask for a copy of all data, or remove the account, in the account itself | The law gives that right; today staff have to start it |
| The cookie cards start empty, and "refuse" and "accept" are equally large on the first card | Today everything is on beforehand, which is not allowed. Fewer people may say yes, so Clarity and Algolia will show fewer visits |
| Changing only "marketing" no longer counts as a yes for statistics | They are two different questions |
| The privacy page, the cookie page and the cookie list say "je" instead of "u" | The rest of the shop says "je". **Your choice** |
| Both pages name every service of the new shop, with what it gets, why and how long | The law asks for it |
| Every mail also has a version in plain text | Some mail programs show nothing else |
| After 10 wrong passwords for a closed page, or 120 menu files in 10 minutes, a visitor has to wait | Today nothing stops guessing or overloading the server |

## Staff

| What | Why |
| --- | --- |
| The WooCommerce app on the phone stops | It only works with WordPress. The dashboard opens on a phone, and Telegram tells about each order |
| Work is done in the new dashboard on its own address, not in WordPress | WordPress stops |
| Everyone gets an invitation, chooses a new password and sets up a second step on the phone | An account of staff opens customer data |
| Each person is "owner" or "staff" everywhere | Today WordPress knows only one kind of staff |
| Buttons under an order in Telegram keep working for longer | Today they stop after one to two days, too soon for a preorder |
| Buttons under orders from before the switch do nothing and point to the order | They belong to the old shop |
| Telegram also tells about a review to approve, a failed order and low stock | Today that is only a mail |
| A new number of a Telegram group is taken over by itself, with a message | Today someone must change it, and orders do not arrive until then |
| A dish with a stock number can also be switched off by hand | Today that is refused in Telegram |
| Several people can press at once: the second reads that it was done already | Nothing happens twice |
| A printed receipt shows VAT per rate and the shop's VAT number | The law asks for it. We need the number from you |
| A receipt that was waiting while the order changed is not printed. Staff make a new one | The kitchen would cook the wrong thing |
| A receipt that may have come out already asks staff to look first. That stays, and now also counts for receipts waiting from the old shop | No double receipts |
| Report files also come as a table | Handy for the bookkeeper |

## You, the owner

| What | Why |
| --- | --- |
| You can refund one dish or an amount, enter an order for a customer, and change an order | You asked for it. Entering an order also works while online ordering is stopped |
| Publishing a dish with unchecked allergens asks you first. Without a VAT rate it is refused | The first may be on purpose, the second gives a wrong tax return |
| One page for coupons, one for reviews with room for an answer, one for allergens, ingredients and diets | Today they are spread over WordPress and Telegram |
| Erasing a customer also removes the account | Today you must do that by hand afterwards |
| Every message can be switched on or off apart | You asked for it. At the start they stand as today |
| Google is connected once more | The new shop has another address to return to, and needs one more permission for the products, which a plugin sends today |
| Google also reads closed days and days with other hours | Today it only sees the normal week |
| One mail about a new review instead of two | Every review waits for approval, so there is one moment |
| The Google figures go to owners only | Today every chat gets them, also when staff read along. **Your choice** |
| An order that was to be paid in the shop and was never picked up no longer counts as "still to receive" | That money will not come |
| A refund that failed later is no longer counted as paid back, and money taken back by a bank has its own line | Otherwise the figures do not match your bank |
| The tax report counts from saved amounts and can be compared with Mollie | So a report never changes afterwards. The bookkeeper still has to answer three questions |
| Menu files for print hold real letters instead of a picture, and are made on the server | Sharper on paper, and they come out right on an old phone |
| Emptying the caches empties only the site's own cache | The others do not exist any more |
| Some mails stop: about updates of WordPress and plugins, the weekly overview of mail, and the ones about shipping | WordPress stops, and the shop sends no parcels. "Status" in the dashboard shows what failed |
| WPMU DEV no longer counts visitors | You chose Google Analytics as the only one |

## Needs your answer

1. The VAT cents of example orders 84 and 85: yes or no, in writing.
2. The five things in [plan.md](plan.md), "What only the owner can give".
3. Anything above with **Your choice** that you want differently.
