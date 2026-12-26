# Feature Specification: P12 Cart

**Part**: P12 in [roadmap.md](../001-nextjs-shop/roadmap.md) | **Overall spec**: [spec.md](../001-nextjs-shop/spec.md) | **Date**: 2026-12-26

This file says what the part does and which states it has. It points to the overall spec and changes no rule of it. How amounts are calculated is in [money-rules.md](../001-nextjs-shop/money-rules.md) and built by P02; this part shows them.

## What it does

**For customers:** keep dishes and packages in a cart, change amounts and choices, undo a removal, use a coupon, points and the welcome offer, see up to 6 extras, and go to the checkout with a total that is right.

**For staff:** the texts of the cart page and of the welcome page, and the switch for the extras.

## Its lines from coverage.md

| Line | What this part finishes |
| --- | --- |
| FR-010 | Keeping the cart, joining at sign-in, changing choices, undo, extras |
| FR-011 | Limits on items, items per dish and weight, each with its explanation |
| FR-014 | Every condition of a coupon with its refusal; remembering, applying and removing the welcome offer |
| SC-004 | A cart that answers at least twice as fast |
| Cart | Block with Heading, Intro tekst and Toon cross-sells |
| Welcome offer | Block with Titel, Tekst, Voordelen van direct bestellen, Voordeel |

## Scenarios

### Story 1: Fill and change the cart (P1)

1. **Given** any page, **When** a dish is added, **Then** a message says "Kapsalon toegevoegd aan winkelmandje" with its photo and "Winkelmandje bekijken", and the number in the header follows. For more than one: "2× Kapsalon ...".
2. **Given** the same dish with the same choices is in the cart, **When** it is added again, **Then** its amount goes up. With other choices it becomes its own line.
3. **Given** the cart page, **When** the customer presses plus four times quickly, **Then** the amount shows at once, one request with the last amount goes out, and all amounts of money follow.
4. **Given** a refused amount, **When** the answer comes, **Then** the amount goes back to what the shop accepted and the reason is shown.
5. **Given** a dish with choices, **When** "Wijzigen" is pressed, **Then** the window opens with its choices and amount. After "Opslaan" the line stays in its place. When it becomes equal to another line, the two become one.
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
3. **Given** a coupon with a minimum, **When** the cart goes below it, **Then** the coupon goes away with "Kortingscode "..." geldt vanaf € 15,00 en is uit je bestelling gehaald."
4. **Given** a coupon that stands alone, **When** another code or points are added, **Then** they are refused and the first stays. **Given** other coupons or points, **When** a code that stands alone is added and counts, **Then** it takes their place, and the customer reads for each what went out. As today. When that code is only for certain addresses and the guest gave none yet, it is refused with "Vul bij het afrekenen een geldig e-mailadres in om kortingscode "..." te gebruiken.", and everything stays.
5. **Given** enough points, **When** "Punten inwisselen" is pressed, **Then** the discount shows as "Mino Punten", can be removed, and nothing is held until the order is placed.
6. **Given** a guest, **When** the cart is shown, **Then** it says how many points this order would give with an account, with a link to sign in.

### Story 5: Welcome offer (P2)

1. **Given** the welcome page, **When** a visitor opens it, **Then** the offer is remembered without a click. A robot, a preloaded page or a search engine remembers nothing.
2. **Given** a remembered offer, **When** the cart reaches the minimum and holds no other coupon and no points, **Then** the offer is applied by itself.
3. **Given** the applied offer, **When** the cart goes below the minimum, **Then** it is removed with "Je welkomstkorting geldt vanaf € 15,00. Kom je daar weer boven, dan krijg je de korting vanzelf terug." Above it, it comes back.
4. **Given** an own coupon in the cart, **When** the offer could come, **Then** the own coupon stays. Once the offer is on the cart it is a coupon like any other: it keeps out a second code when it stands alone, and a code that stands alone replaces it for good.
5. **Given** a removed offer, **When** the customer removed it by hand, **Then** it does not come back by itself.
6. **Given** a signed-in customer who ordered before, **When** they open the welcome page, **Then** it says that the offer is only for the first online order. For guests the check on email and phone is in the checkout.

## States of the cart page

| State | What is shown |
| --- | --- |
| Empty | "Je winkelmandje is leeg", "Kies iets lekkers uit onze gerechten.", "Eten bestellen", a drawing, and the favourites |
| Filled | Title with "3 producten", lines, overview, extras under "Lekker erbij", packages |
| Preorder in it | Notice with the pickup day and "Bestel tot ..."; the overview says "Afhalen op ..." |
| Line contains an allergen to avoid, because the list was saved after adding | "Bevat je allergenen" at the line, as a warning, as today. Adding more of it is refused |
| Line is off or short of stock | "Niet op voorraad" at the line; the checkout is closed until it is changed or removed |
| Lost choice | Names the group, with "Wijzigen" |
| No pickup time left | "Geen tijden beschikbaar. Neem contact op." |
| Ordered, not paid | Everything as filled, with the notice and "Verder met betalen" (edge cases) |
| Ordering is off | The page stays open and the lines stay; "Naar afrekenen" is replaced by "Online bestellen staat op dit moment uit.", and when the settings hold the moment (`reopensAt`): "Je kunt weer bestellen vanaf `<dag en tijd>`." (new) |
| Changing | The number shows at once; the amounts of money fade softly until the answer is there |

## Overview

Subtotal, in which the package discounts are already taken off, as today: what a package saves stands at the package itself, times its number, and not as a line of its own. Then "waarvan statiegeld" or the deposit as its own line; "Korting" with one line per coupon and "Mino Punten"; "Totaal"; the VAT in it per rate; "Eerstvolgende afhaaltijd: ..."; "Geen servicekosten bij afhalen" when that setting is on; points; coupon. On a phone a bar at the bottom shows the total and "Naar afrekenen", and goes away where the button of the overview is in view, at the footer, and while the cart is empty.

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

## Not in this part

Calculating (P02), the choice window (P11), details, pickup time and paying (P13), points and coupons for staff (P21), the settings of the welcome offer and the limits (P28).
