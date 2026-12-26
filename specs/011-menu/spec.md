# Feature Specification: P11 Menu and Dish

**Part**: P11 in [roadmap.md](../001-nextjs-shop/roadmap.md) | **Overall spec**: [spec.md](../001-nextjs-shop/spec.md) | **Date**: 2026-12-26

This file says what the part does and which states it has. It points to the overall spec and changes no rule of it.

## What it does

**For customers:** find a dish or package, see its price, photo, ingredients, allergens and availability, make choices, and order it from a card, a window or its own page. Save dishes and allergens, and write a review.

**For staff:** the four texts and the photo of the packages page, and three page blocks that show dishes or packages. Staff can read the allergens of an ordered dish at pickup.

## Its lines from coverage.md

| Line | What this part finishes |
| --- | --- |
| FR-001 | Every dish with all its facts; filters with an address that can be shared; allergen addresses |
| FR-002 | Saving allergens; warning, refusing and switching off choices |
| FR-003 | Allergens of dish, choice and package before ordering and at pickup; "not checked"; consent |
| FR-004 | Choice groups in the window, with every rule |
| FR-006 | Related dishes, reviews and saved dishes |
| Pages per diet, next to the ones per allergen and ingredient | `/diet/<name>/` with its own title and text |
| SC-005 | Speed of the menu. The home page itself is P23's; this part keeps every dish card and row on it fast |
| Packages page: Titel, Packages page: Tekst, Packages page: Omschrijving voor Google, Packages page: Foto van pakket | Settings of `/pakketten/` |
| Bundle | Block with a title and chosen packages |
| Product overview | Block with the whole order page |
| Product selection | Block with up to 12 chosen dishes |

## Pages and windows

| Screen | Address |
| --- | --- |
| Order page ("Eten bestellen") | `/producten/`, block Product overview |
| Category, "Pittig" | `/product-category/<category>/`, `/product-tag/<tag>/` |
| Allergen, ingredient, diet | `/allergen/<name>/`, `/ingredient/<name>/`, `/diet/<name>/` |
| Menu card | `/menu/`, inside the block Menu book |
| Dish | `/product/<dish>/` |
| Packages, one package | `/pakketten/`, `/pakketten/<package>/` |
| Dish window, package window | Over any page |

## Scenarios

### Story 1: Order a dish with choices (P1)

1. **Given** a dish with choices, **When** the customer presses "Bestellen" on a card, **Then** the window opens with photo, name, text, labels, allergens and choices. The focus is on the name.
2. **Given** a required group with one answer, **When** the window opens, **Then** the answer is chosen that belongs to an ingredient of this dish, or else the default one, or else the first available one.
3. **Given** a choice with an extra price, **When** it is chosen or the amount changes, **Then** the total on the button changes at once and is read out politely.
4. **Given** a group that belongs to a certain answer, **When** that answer is chosen, **Then** the group appears with its own start answer. When the answer goes, the group and its price go too, and so does every group that belongs to an answer of that group.
5. **Given** a group with a maximum, **When** one more is chosen, **Then** that choice stays off and the group says "Je kunt hooguit 3 keuzes maken bij Sauzen."
6. **Given** a missing answer, **When** the customer presses "Bestellen", **Then** the first such group scrolls into view, gets the focus and says "Maak nog een keuze bij Saus." Nothing typed or chosen is lost.
7. **Given** an optional group with one answer, **When** the chosen answer is pressed again, with a finger, mouse or space bar, **Then** it goes off.
8. **Given** more than 8 choices in a group with several answers, **When** it opens, **Then** 8 are shown with "Toon alle 12 opties". A chosen hidden one opens the group by itself.
9. **Given** an open window, **When** the customer presses Escape, the cross, the back button of the browser, or swipes it down on a phone, **Then** it closes on the same page and place, and the focus returns to the button that opened it.
10. **Given** a dish without choices, **When** the customer orders it on its own page, **Then** the chosen amount goes straight into the cart and the price above follows the amount.

### Story 2: Avoid allergens (P1)

1. **Given** a signed-in customer, **When** they choose allergens to avoid, **Then** the shop first asks for clear consent and saves only after a yes, with the time and the text of that consent.
2. **Given** saved allergens, **When** a dish contains one, **Then** its card says "Allergie", its page and window say "Bevat gluten" with "Je wilt dit vermijden", and ordering is refused with "Dit product bevat allergenen die je wilt vermijden: gluten."
3. **Given** saved allergens, **When** a choice contains one, **Then** that choice is off with "Bevat melk" next to it. A required group takes the first other answer.
4. **Given** withdrawn consent, **When** it is saved, **Then** the list is deleted at once and all warnings disappear.
5. **Given** a list that moved from the old shop without consent, **When** the customer looks at dishes, **Then** it warns and refuses as in 2 and 3, until the customer answers the question in the account (P14). "No" deletes it.
6. **Given** a dish whose allergens are not checked, **When** it is shown anywhere, **Then** it says so and never looks as if it has none.
7. **Given** an order at the counter, **When** staff open it, **Then** they can read the allergens of each dish with its choices.

Texts of the consent, all new:

| Part | Text |
| --- | --- |
| Box, not ticked | "Ja, bewaar mijn allergenen. Dit zijn gezondheidsgegevens. We gebruiken ze alleen om je te waarschuwen bij gerechten en bestellingen." |
| Below it | "Je kunt dit altijd intrekken. Dan verwijderen we je lijst meteen." |
| Saving without the box | "Geef eerst toestemming, anders mogen we je allergenen niet bewaren." |
| Withdrawing | Button "Toestemming intrekken"; after it "Je allergenen zijn verwijderd. We waarschuwen je niet meer." |

### Story 3: Find a dish on the order page (P1)

1. **Given** the order page, **When** the visitor picks a category, a filter or types a word, **Then** list, count, title, drawings and address change without a new page. The back button returns to the state before.
2. **Given** several filters, **When** the address is copied, **Then** another visitor sees the same list.
3. **Given** an old address such as `?_product_category=pizza&_paged=2`, **When** it is opened, **Then** it shows the same dishes as today. A page number that is too high goes to the last page.
4. **Given** a dish without choices on a screen up to 1000 pixels wide, **When** the visitor presses plus on its card on the order page, **Then** it goes into the cart and the card shows a counter. At 1 the minus is a bin. On a wider screen, and on every card outside the order page, there is no counter, as today: "Bestellen" opens the window, also for a dish without choices.
5. **Given** no result, **When** the list is empty, **Then** the visitor reads why and can clear the word or the filters.
6. **Given** a search that gives no answer, **When** Algolia and the own search both fail, **Then** the visitor reads "Zoeken lukt nu even niet" and can still choose a category.

### Story 4: Read the menu card (P2)

1. **Given** the menu card, **When** the visitor scrolls, **Then** the category in view is marked in the guide, and the marker glides.
2. **Given** a link such as `/menu/#pizza`, **When** it is opened, **Then** the page lands on that category.
3. **Given** the filters "Vegetarisch" and "Pittig" and a word, **When** they change, **Then** only fitting dishes stay, empty categories and guide links go, and the address remembers it.
4. **Given** a price per size, **When** it is pressed, **Then** the window opens with that size chosen.

### Story 5: Order a package (P2)

1. **Given** a package with required choices, **When** "Stel samen" is pressed, **Then** the window goes dish by dish, shows which are done, and adds everything as one.
2. **Given** a package without required choices, **When** the button is pressed, **Then** it goes straight into the cart.
3. **Given** a package with a dish that is off, **When** it is ordered, **Then** it is refused and that dish is named (FR-013).
4. **Given** step 3 of a package, **When** the customer goes back to step 1, **Then** every choice is still there.
5. **Given** a jump to a later step, **When** an earlier one is not finished, **Then** the window goes to that one and says what is missing.

### Story 6: Reviews and saved dishes (P2)

1. **Given** any visitor, **When** they send 1 to 5 stars with a text, **Then** they read "Bedankt voor je beoordeling! We controleren elke beoordeling voordat deze online komt." and staff get it to approve.
2. **Given** a review from an account, a private order page or a review link that belongs to a picked up order with that dish, **When** it is approved, **Then** it shows "Geverifieerde koper".
3. **Given** a form with a mistake, **When** it is sent, **Then** each field says what is wrong and everything typed stays.
4. **Given** a signed-in customer, **When** they press the heart, **Then** the dish is saved everywhere on the page. Taking it off can be undone from the message and puts it back in its old place.

## States of a dish

| State | Card | Page and window | Can be ordered |
| --- | --- | --- | --- |
| Normal | Price, "Bestellen" | Price, "Bestellen" | Yes |
| Price depends on a required choice | "vanaf" before the price | Same | Yes |
| Offer | Offer price, with the "was" price only when FR-022 allows it | Same, read out as "Oorspronkelijke prijs" | Yes |
| Off or sold out | "Uitverkocht", photo muted | "Niet op voorraad" and "Bekijk alle gerechten"; stock alert when that setting is on | No |
| Preorder, open | "Voorbestelling voor zaterdag 9 januari" | Same, with "Bestel tot ..." | Yes |
| Preorder, full | "Volgeboekt voor ..." | Same | No |
| Preorder, closed | "Voorbestellen is gesloten" | Same | No |
| Contains an allergen to avoid | "Allergie", read out as "Bevat je allergenen" | "Bevat ..., Je wilt dit vermijden" | No |
| Checked, and it contains none of the 14 | Nothing extra | "Allergenen: geen van de 14 wettelijke allergenen." (new) | Yes |
| Allergens not checked | Nothing extra | "De allergenen van dit gerecht zijn nog niet gecontroleerd. Vraag het ons voor je bestelt." | Yes |
| Ordering is off for the whole shop | No button | "Bekijk alle gerechten" | No. Only the owner with an own test order (P13-T029) sees the normal buttons |
| No price | No button | "Bekijk alle gerechten" | No |
| With deposit | Price as the setting says | "+ € 0,15 statiegeld" or "incl. € 0,15 statiegeld" | Yes |
| Hidden from the list | Not in lists or search | Page works | Yes |

## Edge cases

- A choice in the cart no longer exists: the window opens at that group and says "Je keuze bij Saus is niet meer beschikbaar. Kies iets anders." For an optional group: "... Kies iets anders of bestel zonder."
- A choice that is off or out of stock is not shown, as today. In a group with a maximum the maximum stays the same.
- All answers of a required group are off: the dish counts as off.
- A dish goes off, or its preorder closes, while its window is open: the server refuses and the window stays open with the reason.
- The window takes long to load: it opens at once with soft waiting shapes. When loading fails it closes with a message.
- A category was renamed: its old name in an address still finds it.
- Unknown values in a filter address are ignored. An unknown dish, package or term gives the "not found" page with status 404, decided before anything is sent.
- A category with only drinks counts "dranken", not "gerechten".
- A dish without a photo shows the shop's own empty picture. A dish photo is never described as a photo from the kitchen.
- A review with a filled hidden field, or a sixth one within an hour, is treated as in "Limits on attempts".
- The visitor signs in or out in another tab: hearts and warnings follow when the tab comes back.

## Not in this part

The dashboard pages for dishes (P10), what happens in the cart after adding (P12), the search itself (P15), titles for Google and structured data (P25), the fields of the menu book block (P24), and approving reviews (P21).
