# Implementation Plan: P12 Cart

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md) | **Date**: 2026-12-26

Nothing here was run. Facts about today's shop come from its code, facts about Medusa from the source of 2.25.5 (C37).

## Contracts it follows

[workflows.md](../001-nextjs-shop/contracts/workflows.md), "Cart"; [hooks.md](../001-nextjs-shop/contracts/hooks.md); [store-api.md](../001-nextjs-shop/contracts/store-api.md), everything under `/cart` except `/details` and `/place`, which are P13's; [shared-types.md](../001-nextjs-shop/contracts/shared-types.md), `CartView`, `Amounts`, `ShopProblem`; [money-rules.md](../001-nextjs-shop/money-rules.md), M9, M10, M15, M17; [between-parts.md](../001-nextjs-shop/contracts/between-parts.md), `readCartView`, `OrderActions`, the places in the frame.

## What is used first

| Need | Existing solution | Left for us |
| --- | --- | --- |
| Cart, lines, equal lines as one | Medusa's cart. It joins a line with the same variant, the same `metadata` and no own price (read in `find-matching-line-item.js`), so `metadata.choices` must always be written in the same order | Nothing: P02's workflows do this |
| Amounts | `packages/money` through P02's hooks | Showing them |
| Coupons | Medusa's promotions with P02's `coupon_rule` and `coupon_use` | Dutch reasons, the field |
| Showing a change at once | Server Actions, with a store of our own that React reads (`cart-store.ts`) | React's `useOptimistic` is not enough, see "Queue of changes" |
| Messages with undo | `showMessage` of the design base, on shadcn Toast | Texts |
| Folding | Motion from the design base | None |

## Screens and shadcn

| Screen or piece | First choice from shadcn | Own component, with reason |
| --- | --- | --- |
| Line with a dish, a package with its dishes | Item, Item Group, Card | None |
| Amount | Button Group with Button and Input, from P11 | None |
| Overview | Card with Item rows, Separator | None |
| Coupon | Field with Input Group and Button, Badge with a cross, Field Error | None |
| Points | Progress, Button | None |
| Notices | Alert | None |
| Empty cart | Empty | None |
| Extras, favourites, packages | Rows of P11 (Carousel) | None |
| Number in the header | Badge | The three soft dots while it waits: the owner asked for this instead of a bar |
| Welcome ticket | Card, Button, Item list | The torn edge of the ticket is styling only |
| Bar on a phone | Bar of the design base | None here |

## Files

Web files are under `shop/apps/web/src/`, Medusa files under `shop/apps/medusa/src/`.

| Folder | Holds |
| --- | --- |
| Medusa `api/store/shop/cart/`, `api/rules/cart.ts` | The routes with their rules and limits |
| Medusa `workflows/cart-reading/` | `CartView`, extras, what changed |
| `features/cart/server/` | Cookie, the only calls to `server/shop.ts`, the actions |
| `features/cart/` | Provider, queue, count, messages, lines, overview, coupon, points |
| `features/cart/welcome/` | Remembering, ticket, benefits, screen |
| `blocks/cart/`, `blocks/welcome-offer/` | The two blocks |
| `components/problem-text/cart.ts` | Dutch texts for the codes of dishes, limits, coupons and points |

Other parts use only `features/cart/index.ts`.

## How a change goes

1. The provider shows the new amount at once and puts the change in the queue. Equal changes within 0.18 seconds become one, with the last amount.
2. One action at a time goes to the server: it reads the cart id from the cookie, checks the input, calls one address, and returns the whole `CartView` or a `ShopProblem` with the current `CartView`.
3. The provider shows the answer. A newer answer is never replaced by an older one.
4. After an answer without a clear result, the cart is read again before the next change.
5. When the browser shows a page it kept in memory (back and forward), the number, the cart and the buttons are right again: the provider compares the mark in the cookie on `pageshow`, `focus` and `visibilitychange`, and nothing is still busy.
6. A link to the checkout or the cart waits for the queue, at most 20 seconds, then says "Dit duurt te lang. Controleer je internet en probeer het opnieuw."

The whole cart in one answer means one round trip per change. That is how SC-004 is reached: today one change starts WordPress with all its plugins.

## Rules worth writing down

| Subject | Rule |
| --- | --- |
| Cookies | Cart id in `__Host-mino_cart`, `HttpOnly`, for `ordering.cartDays` (2 days), with an account `ordering.cartDaysAccount` (7). A second cookie, `mino_cart_count`, readable by scripts and with the same period, holds only the number of items and a changing mark, so the header and other tabs know that something changed |
| Making a cart | Only at the first dish, package or remembered offer. Looking at the empty cart makes none |
| Count | Single dishes by amount, each package as one, as today |
| Who may read a cart | The cookie, and for a cart of an account also the sign-in. Anything else counts as unknown |
| Undo | The answer of a removal holds the key of the line. The server keeps the removed lines on the cart, with their place and their coupons, until the order is placed |
| Extras | First the linked dishes of what is in the cart, then drinks and desserts in turn per kind; not what is already in it; only visible dishes that can be ordered and have a photo; at most 6 |
| Coupon order | In the order of adding; the welcome offer comes only when no other coupon and no points are there; points next to every coupon that does not stand alone |
| Points in the overview | "Nog 12 punten tot €2,50 korting" with a progress bar, "Je hebt 80 Mino Punten. Wissel ze in voor €4,00 korting.", "Met deze bestelling spaar je 18 Mino Punten (€0,90)." |
| Cooling-off period | `CartView` holds the answer of `coolingOff` in `packages/shared`: `none`, `part` with the names of the dishes, or `all`. The cart shows no text about it; the checkout does (P13) |
| An ordered cart | The order is received or later: `GET /cart/:id` gives `cart_already_ordered` with the private address, and the site empties both cookies. Not paid yet: a normal `CartView` with `openOrder`. The first change goes to `POST /orders/:id/change` (P13), which gives a new cart and the new line per old line, and then to its own address |
| Conditions on the welcome ticket | "Geldt voor je eerste online bestelling bij Mino.", "Vanaf €15,00 aan producten.", "Geldig tot en met ...", "Alleen bij online bestellen en afhalen, niet in combinatie met andere kortingscodes." The second and third only when the coupon has a minimum or an end |
| Choices on a line | An answer stands alone, such as "Knoflooksaus". Only "Geen", "Ja" and "Nee" get the name of their group in front, because alone they say nothing. An extra price stands behind it as "+€0,50". One rule in `features/menu` (P11), also for orders, receipts and mails |
| Loading ahead | Cart, checkout and the welcome page are never loaded ahead by a link and never kept by the browser, so an old cart is never shown and a preloaded page remembers no offer |
| Closed checkout | While the cart has a problem that ordering would refuse. The reason is shown as text next to the button, not only by a grey button |
| Focus | After removing: the bin of the next line, or the title. After undo: the bin of the line that is back. When a button goes off at 1 or 99: the other button. After a refused amount it stays where it was. After a coupon is applied it goes to the button that takes it off, after a refused one it stays in the field |
| Movement | Lines fold away and come back, a changed amount glides to its new width, a coupon comes in softly. With reduced motion all of it is there at once |

### Coupon conditions

| Condition | Code | Text |
| --- | --- | --- |
| Does not exist or is off | `coupon_unknown` | Kortingscode "X" bestaat niet. |
| Before its start, after its end | `coupon_expired` | Kortingscode "X" is verlopen. Before the start: Kortingscode "X" is niet geldig. |
| Minimum | `coupon_minimum` | Kortingscode "X" geldt vanaf €15,00. |
| Maximum | `coupon_maximum` | Kortingscode "X" geldt tot en met €50,00. |
| Used by this person, over account, email and phone; used up in total | `coupon_used` | Kortingscode "X" is al zo vaak gebruikt als mag. |
| Stands alone | `coupon_stands_alone` | Kortingscode "X" is al toegepast en werkt niet samen met een andere kortingscode. X is the coupon that stands alone and was there first. |
| Only for certain dishes or categories, and none of them is in the cart | `coupon_not_for_these` | Kortingscode "X" geldt niet voor de producten in je winkelmandje. |
| A fixed amount on the whole cart, not for certain dishes or categories, and one of them is in the cart | `coupon_not_for_all` | Kortingscode "X" geldt niet voor alle producten in je winkelmandje. |
| Not with offers: a fixed amount with one offer in the cart, a percentage with only offers in it | `coupon_not_on_offer` | Kortingscode "X" geldt niet voor producten in de aanbieding. |
| Only for certain email addresses, and the address is not known yet or is another one | `coupon_email` | Vul bij het afrekenen een geldig e-mailadres in om kortingscode "X" te gebruiken. |
| At most a number of items | No refusal | The discount counts for that number of items; the line of the discount says "voor 2 producten" (new) |
| Already in the cart | `coupon_already_added` | Kortingscode "X" is al toegepast. |
| Empty field | checked on the page | Voer een kortingscode in. |
| The welcome offer, and this person has a paid order already, by account, email or phone | `coupon_used` | De welkomstkorting geldt alleen voor je eerste online bestelling. We hebben de code verwijderd; controleer het nieuwe totaal en bestel opnieuw. |
| The same, when paying again for an order that has the offer | `coupon_used` | De welkomstkorting geldt alleen voor je eerste online bestelling. Plaats deze bestelling opnieuw zonder de korting. |
| Points cannot be used now | `points_too_few` and the other codes of points | Je Mino Punten kunnen op dit moment niet worden ingewisseld. |

Every condition that WooCommerce offers today is here, also the ones the live coupon does not use (C1). The rules for a percentage and for a fixed amount are those of WooCommerce: a percentage simply skips a dish that it does not count for, a fixed amount on the cart refuses. Free shipping has no meaning for pickup and is the only one that is left out. An email address may hold `*`, such as `*@example.com`, as today.

| Moment | Text |
| --- | --- |
| Applied | Kortingscode "X" is toegepast. Welcome offer: Je welkomstkorting van 10% is toegepast. Points: Je Mino Punten-korting is toegepast. |
| Taken off by the customer | Kortingscode "X" is verwijderd. Je welkomstkorting is verwijderd. Je Mino Punten-korting is verwijderd. |
| Used up by somebody else while paying | Kortingscode "X" is al zo vaak gebruikt als mag. Probeer het later opnieuw of neem contact met ons op. |
| Fell away because of a change | Kortingscode "X" is uit je winkelmandje gehaald: and the reason. |
| Replaced by code Y, which stands alone | Kortingscode "X" is uit je winkelmandje gehaald: kortingscode "Y" werkt niet samen met een andere kortingscode. Points: Je Mino Punten-korting is verwijderd: kortingscode "Y" werkt niet samen met Mino Punten. Welcome offer: Je welkomstkorting is verwijderd: kortingscode "Y" werkt niet samen met een andere kortingscode. |
| Points next to a code that stands alone | Je Mino Punten kunnen op dit moment niet worden ingewisseld. |

A code is shown as the customer typed it, otherwise in capitals. A person is only fully known in the checkout. The cart checks what it knows (the account); P02's `validate` hook checks everything again when the order is placed.

## Today's look, by file

"Looks as today" is measured against these files of `assets/styles/`, on the screens of P05's plan ("Screens on which every page is looked at") and once without scripts ("Without scripts"). What they share is P05's.

| Files | Task |
| --- | --- |
| `cart/_page.scss`, `_dishes.scss`, `_packages.scss`, `_change.scss`, `_notices.scss`, `_bar.scss` | P12-T023 |
| `cart/_dish.scss`, `_controls.scss` | P12-T016. Without scripts the amount is text and there is no bin |
| `cart/_package.scss` | P12-T017 |
| `cart/_empty.scss` | P12-T022 |
| `shared/_order-overview.scss` | P12-T019 to T021 |
| `welcome/` | P12-T027, T028 |

## Limits and faults

| What | Handling |
| --- | --- |
| Ajax nonce 120 for making a cart, Ajax cart 300, Ajax bundle 60, Ajax coupon 30, each in 10 minutes | On the routes through `api/rules/cart.ts` |
| Medusa gives no answer | Message, the cart on the screen stays, reading again before the next change |
| Two tabs or two devices | P02's lock per cart; the last answer wins on the screen |
| The cart changes while a page is read | The provider compares the mark in the cookie and reads again |
| Restart in the middle of a change | The workflow of Medusa takes it back or finishes it; the page reads the cart again |

## Own code, and why

| Own code | Reason |
| --- | --- |
| Queue of changes | `cart-store.ts` and `change-queue.ts`. `useOptimistic` shows a change, but it forgets it as soon as its own action ends. It does not join quick presses, keep the actions of one cart in order, follow another tab, keep an older answer from replacing a newer one, or let a link wait until all is saved. The cart needs all five |
| Extras | Medusa has no linked dishes with a fallback on drinks and desserts |
| Refusal texts | Medusa's messages are English and not made for customers |

## Where the contracts settle it

| Subject | Contract |
| --- | --- |
| The places `providers`, `cartCount` and `messagesFromCart` | between-parts.md, "Places in the site's frame" |
| The texts per code: this part has `components/problem-text/cart.ts`, for the dishes, limits, coupons and points; P11 uses it too | shared-types.md, "Rules" |
| `CartView` with preorder, first pickup time, points, changes and the cooling-off period | shared-types.md, "`CartView`" |
| The codes `line_gone`, `package_gone` and `coupon_already_added` | shared-types.md, "`ShopProblem`" |
| A screen block shows the other blocks of its page itself; every block has "Anchor" | content.md, "Page blocks" |

## Constitution check

- [x] I: no amount is calculated in the browser; every change goes through P02's workflows.
- [x] VI, C5: tables above. No new library.
- [x] C27: warnings in brown with an icon, bins stay neutral.
- [x] III: the readable cookie holds a number and a mark, nothing of a person.
- [x] VIII: tests are written in the tasks and not run.
