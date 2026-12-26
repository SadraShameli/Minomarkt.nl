# What Will Be Different

**For**: the owner | **Date**: 2026-12-26 | Collected from all parts

Everything else is meant to stay as it is today. If you notice something that is not on this list, it is a fault and gets fixed. Each line says what changes and why. Lines with **Your choice** are the few where you may want something else; without an answer the shop is built as written here.

## Customers: looking and choosing

| What | Why |
| --- | --- |
| A dish page has a line "Ingrediënten" when the text does not list them already | People with an allergy or a diet need it |
| A dish of which nobody has checked the allergens says so | Saying nothing would look as if there are none |
| A checked dish without allergens says "geen van de 14 wettelijke allergenen" | Saying nothing looks as if nobody checked |
| The allergens of every choice and of every dish in a package are always shown | Today they only show when they are on your own list. The law asks that everybody can read them before ordering |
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
| When ordering is off, the cart, the checkout and the account stay open and say so, with the hour at which ordering opens again when that is known. The buttons for account and cart stay on top of the page | Today they send people to the home page and the buttons disappear, so nobody can look at an order they already placed |

## Customers: ordering and paying

| What | Why |
| --- | --- |
| The last button says that ordering means paying, for example with "betalen" in it | The law asks for it |
| Around the button stand the total, the pickup time, the way to pay, the details of the shop, and per kind of dish whether an order can be undone later | The law asks for it. Fresh food cannot be returned; for sealed drinks and packaged goods other words apply |
| Without an email address a customer gets a text message with a link to the order | You asked for it; today texts are switched on but never go out, because the key is missing |
| The checkout says that a request for a review follows, with a box "Liever niet" | You asked for a way to refuse |
| A changed price or sold out dish opens a window with old and new, and the customer must agree | Nobody pays an amount they did not see |
| The page of an order says more: being prepared, moved, not picked up, money on its way | Today some of these moments have no text |
| Names have at most 100 signs and a note 1,000 | Today there is no limit |
| A customer can cancel an order that is not paid yet, on the page of the order | Less phoning. An order to pay in the shop is still cancelled by phone. **Your choice** |
| An order to pay in the shop can still be paid online | Handy, and staff are told not to ask for money again |
| Links to pay or see an order no longer ask to sign in or to type an email address | The link itself is the proof |
| Someone who pays twice, or pays for a cancelled order, gets the money back by itself, with a message | You asked for it |
| In rare orders the VAT changes by one or two cents per rate: a package with dishes of both VAT rates and a discount that is larger than one of the dishes. See "The two orders with other VAT" below | The old shop puts a part of the VAT at the wrong rate there, and even writes a VAT amount below zero. In these two orders the total stays the same. When discounts take nearly everything, the total itself can differ in rare cases, mostly by 1 cent. **Needs your written yes** (example orders 84 and 85, and these rare cases) |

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

### The two orders with other VAT

| Example order | VAT today, 9% and 21% | VAT in the new shop, 9% and 21% | Difference |
| --- | --- | --- | --- |
| 84 | €0.10 and -€0.01 | €0.10 and €0.00 | 1 cent at 21% |
| 85 | €0.13 and -€0.02 | €0.11 and €0.00 | 2 cents at each rate |

All 112 example orders were made to find such cases. In the other 110 every amount must stay equal to the cent; the test round at the end checks each of them.

**The rare cases in which the total differs.** When a package discount, coupons and points together take nearly the whole price, the old shop can end some cents off. In about 3,800 carts made at random this happened 23 times. In 22 of them today's shop asks too much: 20 times 1 cent, once 2 cents and once 41 cents. Once it asks 4 cents too little. The new shop takes off exactly the discount, and never goes below zero. None of the 112 example orders has it.

## Staff

| What | Why |
| --- | --- |
| Only the owner still changes dishes, prices, settings, coupons and form requests. Each change of a form request asks to confirm | Today everybody who can sign in to WordPress can do this. The bot in Telegram already works this way |
| A wrong step of an order can be put back by the owner only, one step at a time, with a reason. The customer hears nothing | Today everybody can choose any state in WordPress, without a trace of why |
| A placed order can no longer be deleted, and the text of a review can no longer be changed | An order is part of the books. A review is what the customer wrote; you can answer or refuse it |
| After its first use, the code and the discount of a coupon are fixed. End date, conditions and "off" can still change | Otherwise old orders would show a discount that no longer fits |
| The WooCommerce app on the phone stops | It only works with WordPress. The dashboard opens on a phone, and Telegram tells about each order |
| Work is done in the new dashboard on its own address, not in WordPress | WordPress stops |
| Everyone gets an invitation, chooses a new password and sets up a second step on the phone | An account of staff opens customer data |
| Each person is "owner" or "staff" everywhere | Today WordPress knows only one kind of staff |
| Buttons under an order in Telegram keep working for longer | Today they stop after one to two days, too soon for a preorder |
| Buttons under orders from before the switch do nothing and point to the order | They belong to the old shop |
| An order that is already on an account cannot be moved to another account. You can put a guest's order on an account | Otherwise points and private details could go to the wrong person |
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
| Old data goes by itself: orders after 7 years, form requests 1 year after they are closed. A request that nobody touched for a year closes by itself | You asked for these periods, and the law does not allow keeping it longer without a reason. Today orders and requests stay until somebody removes them |
| What visitors search for, and what they do not find, stands on the page "Cijfers", for you only | Today it is a page of a plugin in WordPress |
| Measuring slow pages stands on the page "Status", as the block "Snelheidsmeting" | Today it is a page of its own in WordPress. It can do the same |
| The export of orders is on the page "Cijfers", for you only. The file can be downloaded for 24 hours | A file with names and addresses must not stay around |
| Every message can be switched on or off apart | You asked for it. At the start they stand as today |
| Google is connected once more | The new shop has another address to return to, and needs one more permission for the products, which a plugin sends today |
| Google also reads closed days and days with other hours | Today it only sees the normal week |
| One mail about a new review instead of two | Every review waits for approval, so there is one moment |
| The Google figures go to owners only | Today every chat gets them, also when staff read along. **Your choice** |
| An order that was to be paid in the shop and was never picked up no longer counts as "still to receive". The same goes for an amount that was still open after you changed a paid order | That money will not come, so there is no VAT to pay over it |
| A refund that failed later is no longer counted as paid back, and money taken back by a bank has its own line | Otherwise the figures do not match your bank |
| The tax report counts from saved amounts and can be compared with Mollie | So a report never changes afterwards. The bookkeeper still has to answer three questions |
| Menu files for print hold real letters instead of a picture, and are made on the server | Sharper on paper, and they come out right on an old phone |
| Emptying the caches empties only the site's own cache | The others do not exist any more |
| Some mails stop: about updates of WordPress and plugins, the weekly overview of mail, and the ones about shipping | WordPress stops, and the shop sends no parcels. "Status" in the dashboard shows what failed |
| WPMU DEV no longer counts visitors | You chose Google Analytics as the only one |

## Needs your answer

These are the same points as in [plan.md](plan.md#what-only-the-owner-can-give), "What only the owner can give". You get them once, together.

**At the go, in writing:**

1. The VAT cents of example orders 84 and 85, and the rare carts in which the total differs by some cents: yes or no.
2. Anything above with **Your choice** that you want differently. No answer means: as written.
3. One yes for the list of young or little used packages in [research.md](research.md#every-young-or-little-used-package-c3).
4. May the program that watches the shop, Uptime Kuma, run on Node.js in its own container on your second server?

**Later, each before its moment:** the bookkeeper's three answers, the VAT number, the keys of Bird and Postcode.eu, Google connected once more, and your word for the server, the live data, the date, the one real order on the evening and every deploy.
