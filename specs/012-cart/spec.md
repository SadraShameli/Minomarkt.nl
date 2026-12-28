# P12 Cart

This file says what the part does and which states it has. It points to the overall spec and changes no rule of it. How amounts are calculated is in [money-rules.md](../001-nextjs-shop/money-rules.md) and built by P02; this part shows them.

## What it does

**For customers:** keep dishes and packages in a cart, change amounts and choices, undo a removal, use a coupon, points and the welcome offer, see up to 12 extras, and go to the checkout with a total that is right.

**For staff:** the texts of the cart page and of the welcome page, and the switch for the extras.

## Scenarios

### Story 1: Fill and change the cart (P1)

1. **Given** any page, **When** a dish is added, **Then** a message says "Kapsalon toegevoegd aan winkelmandje" with its photo and "Winkelmandje bekijken", and the number in the header follows. For more than one: "2× Kapsalon ...".
2. **Given** the same dish with the same choices is in the cart, **When** it is added again, **Then** its amount goes up. With other choices it becomes its own line.
3. **Given** the cart page, **When** the customer presses plus four times quickly, **Then** the amount shows at once, one request with the last amount goes out, and all amounts of money follow.
4. **Given** a refused amount, **When** the answer comes, **Then** the amount goes back to what the shop accepted and the reason is shown.
5. **Given** a dish with choices, **When** "Wijzigen" is pressed, **Then** the window opens with its choices and amount. "Opslaan" closes the window at once and the line shows the new choices; when the shop refuses, the line goes back and the window opens again with what was chosen. The line stays in its place. When it becomes equal to another line, the two become one.
6. **Given** a line, **When** it is removed, **Then** it folds away and a message offers "Ongedaan maken". Undo puts it back in its place with its choices, amount and the coupons that fell away with it.
7. **Given** a package, **When** its amount changes or it is removed, **Then** all its dishes change together. A single dish inside it cannot be changed or removed.
8. **Given** the cart is open in two tabs, **When** one changes, **Then** the other follows as soon as it is looked at.
9. **Given** a change that is still under way, **When** "Naar afrekenen" is pressed, **Then** the change is sent at once and the checkout opens after the answer. When the change is refused, the cart stays with the reason.

### Story 2: Keep and join the cart (P1)

1. **Given** a guest with a cart, **When** they come back within the period of the setting, **Then** the cart is there with today's prices.
2. **Given** a guest cart and a cart in the account, **When** the guest signs in, **Then** both are together: equal lines are added up, nothing is lost. When the total goes over a limit, everything stays, the cart names the limit and the checkout stays closed until it fits.
3. **Given** a coupon in both carts, **When** they are joined, **Then** the coupon of the guest cart counts first and the other one is tried after it, with the normal rules.
4. **Given** a dish, choice or package that no longer exists, **When** the cart opens, **Then** it says what was removed or what must be chosen again.

### Story 3: Limits (P1)

1. **Given** the limits 100 items, 20 of one dish and 50 kg, **When** one is reached by adding, changing, undoing or ordering again, **Then** nothing more is added and the text names the limit: "Maximaal 100 producten per bestelling. Elk gerecht in een pakket telt mee.", "Maximaal 20× Kapsalon per bestelling." or "Maximaal 50 kg per bestelling."
2. **Given** dishes inside packages, **When** the limits are counted, **Then** they count too, and the text says so.

### Story 4: Coupon and points (P2)

1. **Given** a valid code in any mix of capitals, **When** "Toepassen" is pressed, **Then** the code shows with its discount and all amounts follow.
2. **Given** a code that does not apply, **When** it is used, **Then** the customer reads why, next to the field, and the typed code stays.
3. **Given** a coupon with a minimum, **When** the cart goes below it, **Then** the coupon goes away with "Kortingscode "..." geldt vanaf €15,00 en is uit je bestelling gehaald."
4. **Given** a coupon that stands alone, **When** another code or points are added, **Then** they are refused and the first stays. **Given** other coupons or points, **When** a code that stands alone is added and counts, **Then** it takes their place, and the customer reads for each what went out. As today. When that code is only for certain addresses and the guest gave none yet, it is refused with "Vul bij het afrekenen een geldig e-mailadres in om kortingscode "..." te gebruiken.", and everything stays.
5. **Given** enough points, **When** "Punten inwisselen" is pressed, **Then** the discount shows as "Mino Punten", can be removed, and nothing is held until the order is placed.
6. **Given** a guest, **When** the cart is shown, **Then** it says how many points this order would give with an account, with a link to sign in.

### Story 5: Welcome offer (P2)

1. **Given** the welcome page, **When** a visitor opens it, **Then** the offer is remembered without a click. A robot, a preloaded page or a search engine remembers nothing.
2. **Given** a remembered offer, **When** the cart reaches the minimum and holds no other coupon and no points, **Then** the offer is applied by itself.
3. **Given** the applied offer, **When** the cart goes below the minimum, **Then** it is removed with "Je welkomstkorting geldt vanaf €15,00. Kom je daar weer boven, dan krijg je de korting vanzelf terug." Above it, it comes back.
4. **Given** an own coupon in the cart, **When** the offer could come, **Then** the own coupon stays. Once the offer is on the cart it is a coupon like any other: it keeps out a second code when it stands alone, and a code that stands alone replaces it for good.
5. **Given** a removed offer, **When** the customer removed it by hand, **Then** it does not come back by itself.
6. **Given** a signed-in customer who ordered before, **When** they open the welcome page, **Then** it says that the offer is only for the first online order. For guests the check on email and phone is in the checkout.

## States of the cart page

| State                                                                       | What is shown                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty                                                                       | "Je winkelmandje is leeg", "Kies iets lekkers uit onze gerechten.", "Eten bestellen", a drawing, and the favourites                                                                                                                                                                                                                                                                                                                    |
| Filled                                                                      | Title with "3 producten", lines, overview, extras under "Lekker erbij", packages                                                                                                                                                                                                                                                                                                                                                       |
| Preorder in it                                                              | Notice with the pickup day and "Bestel tot ..."; the overview says "Afhalen op ..."                                                                                                                                                                                                                                                                                                                                                    |
| Line contains an allergen to avoid, because the list was saved after adding | "Bevat je allergenen" at the line, as a warning, as today. Adding more of it is refused                                                                                                                                                                                                                                                                                                                                                |
| Line is off or short of stock                                               | "Niet op voorraad" at the line; the checkout is closed until it is changed or removed                                                                                                                                                                                                                                                                                                                                                  |
| Lost choice                                                                 | Names the group, with "Wijzigen"                                                                                                                                                                                                                                                                                                                                                                                                       |
| No pickup time left                                                         | "Geen tijden beschikbaar. Neem contact op."                                                                                                                                                                                                                                                                                                                                                                                            |
| Ordered, not paid                                                           | Everything as filled, with the notice and "Verder met betalen" (edge cases)                                                                                                                                                                                                                                                                                                                                                            |
| Ordering is off                                                             | The page stays open and the lines stay; "Naar afrekenen" is replaced by "Online bestellen staat op dit moment uit.", and when the settings hold the moment (`reopensAt`): "Je kunt weer bestellen vanaf `<dag en tijd>`." (new)                                                                                                                                                                                                        |
| Changing | The number, the line, its choices and its price show at once, also of a new dish or package and also when there was no cart yet. Subtotal and deposit follow at once; the total too, when the cart has no coupon, points, package or remembered offer; the VAT too, when every dish was in the cart before. A coupon or points that are taken off go at once. Only what the site cannot know, such as what a new code gives or a price that the page did not ask now, fades softly until the answer is there. The answer of the server always takes its place |

## Overview

Subtotal, in which the package discounts are already taken off, as today: what a package saves stands at the package itself, times its number, and not as a line of its own. Then "waarvan statiegeld" or the deposit as its own line; "Korting" with one line per coupon and "Mino Punten"; "Totaal"; the VAT in it per rate; the points of a member; coupon; "Eerstvolgende afhaaltijd: ..."; "Geen servicekosten bij afhalen" when that setting is on; "Naar afrekenen"; what a guest would earn with an account. So what changes the total stands above the button, and what a guest may skip below it. On a phone a bar at the bottom shows the total and "Naar afrekenen", and goes away where the button of the overview is in view, at the footer, and while the cart is empty.

## Edge cases

- The last line is removed: the empty cart appears, and undo brings everything back.
- Undo after the dish went off: refused with the reason, the cart stays as it is.
- Undo when the same dish was added again: the amounts are added up.
- Preorders for different days: refused with "Je winkelmandje bevat voorbestellingen voor verschillende afhaaldagen. Plaats per afhaaldag een aparte bestelling."
- The deadline of a preorder passes with the dish in the cart: "Voorbestellen van ... is gesloten."
- A package loses its price rule or a dish: the cart names it, and its discount falls away.
- The cart was ordered in another tab and the order is received: this tab shows an empty cart and the link to the order.
- The cart was ordered and the payment is not done: the cart stays full, as today, with the notice "Je hebt deze bestelling nog niet betaald." (new) and the button "Verder met betalen" to the order. The first change, or "Naar afrekenen", closes the unpaid order and goes on with the same dishes. When the payment came in meanwhile, the page goes to the order and nothing changes.
- The cart id in the cookie is unknown or belongs to someone else: a new empty cart, without an error.
- A message for a removed line is still open when a second line is removed: both can be undone.
- Too many requests: "Te veel aanvragen. Probeer het later opnieuw.", and the cart stays.
- No connection: "Er ging iets mis. Probeer het opnieuw.", and the page reads the cart again before the next change.
- A visitor without scripts can read the cart and reach the checkout.

## Rules worth writing down

| Subject                          | Rule                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cookies                          | Cart id in `__Host-mino_cart`, `HttpOnly`, for `ordering.cartDays` (2 days), with an account `ordering.cartDaysAccount` (7). A second cookie, `mino_cart_size`, readable by scripts and with the same period, holds only the number of items and a changing mark, so the header and other tabs know that something changed                |
| Reading during a change          | Medusa saves a new dish first and its VAT a moment later. A cart that is read in between has a dish without VAT: it then waits for the lock of the cart and is read again (`read-whole-cart.ts`). A whole cart takes no lock |
| Making a cart                    | Only at the first dish, package or remembered offer. Looking at the empty cart makes none                                                                                                                                                                                                                                                 |
| Count                            | Single dishes by amount, each package as one, as today                                                                                                                                                                                                                                                                                    |
| Who may read a cart              | The cookie, and for a cart of an account also the sign-in. Anything else counts as unknown                                                                                                                                                                                                                                                |
| Undo                             | The answer of a removal holds the key of the line. The server keeps the removed lines on the cart, with their place and their coupons, until the order is placed                                                                                                                                                                          |
| Extras                           | First the linked dishes of what is in the cart, then drinks and desserts in turn per kind; not what is already in it; only visible dishes that can be ordered and have a photo; at most 12                                                                                                                                                 |
| Coupon order                     | In the order of adding; the welcome offer comes only when no other coupon and no points are there; points next to every coupon that does not stand alone                                                                                                                                                                                  |
| Points in the overview           | "Nog 12 punten tot €2,50 korting" with a progress bar, "Je hebt 80 Mino Punten. Wissel ze in voor €4,00 korting.", "Met deze bestelling spaar je 18 Mino Punten (€0,90)."                                                                                                                                                                 |
| An ordered cart                  | The order is received or later: `GET /cart/:id` gives `cart_already_ordered` with the private address, and the site empties both cookies. Not paid yet: a normal `CartView` with `openOrder`. The first change goes to `POST /orders/:id/change` (P13), which gives a new cart and the new line per old line, and then to its own address |
| Conditions on the welcome ticket | "Geldt voor je eerste online bestelling bij Mino.", "Vanaf €15,00 aan producten.", "Geldig tot en met ...", "Alleen bij online bestellen en afhalen, niet in combinatie met andere kortingscodes." The second and third only when the coupon has a minimum or an end                                                                      |
| Choices on a line                | An answer stands alone, such as "Knoflooksaus". Only "Geen", "Ja" and "Nee" get the name of their group in front, because alone they say nothing. An extra price stands behind it as "+€0,50". One rule in `features/menu` (P11), also for orders, receipts and mails                                                                     |
| Loading ahead                    | Cart, checkout and the welcome page are never loaded ahead by a link with what is in them, nor kept by the browser (`mayLoadAhead`; a welcome page at another address sets `prefetch={false}` on its link), so an old cart is never shown and a preloaded page remembers no offer                                                         |
| Closed checkout                  | While the cart has a problem that ordering would refuse. The reason is shown as text next to the button, not only by a grey button                                                                                                                                                                                                        |
| Focus                            | After removing: the bin of the next line, or the title. After undo: the bin of the line that is back. When a button goes off at 1 or 99: the other button. After a refused amount it stays where it was. After a coupon is applied it goes to the button that takes it off, after a refused one it stays in the field                     |
| Movement                         | Lines fold away and come back, a changed amount glides to its new width, a coupon comes in softly. With reduced motion all of it is there at once                                                                                                                                                                                         |

## Own code, and why

| Own code         | Reason                                                                                                                                                                                                                                                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provisional cart | `provisional-cart.ts` and `new-lines.ts`. No library knows what our cart will hold after a press. It never sends an amount; prices, total and VAT come from `packages/money`, equal lines are found by the rule of the server (`packages/shared/src/choices/same-dish.ts`), and `CartSnapshot.cart` stays the cart of the server, which the checkout uses |
| Queue of changes | `cart-client.ts` and `change-queue.ts`, on top of the query and the mutations of TanStack Query ([P32](../032-kept-pages/spec.md#the-cart)). The library does not join quick presses, keep the actions of one cart in order while they are joined, follow another tab, or let a link wait until all is saved |
| Extras           | Medusa has no linked dishes with a fallback on drinks and desserts                                                                                                                                                                                                                                                                  |
| Refusal texts    | Medusa's messages are English and not made for customers                                                                                                                                                                                                                                                                            |
