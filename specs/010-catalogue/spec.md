# P10 Catalogue

This file repeats no rule. Where it is shorter than the overall spec, the overall spec counts.

## What it does

**For the owner:** everything about dishes, choices, packages and categories in Medusa's dashboard, in Dutch: texts, price, VAT, photos from Payload, allergens, ingredients, diets, deposit, preorder, order in the list, offers with dates, stock, earlier versions, preview, import and export.

**For staff:** one page that shows what is off, and switches a dish or choice off, off until tomorrow, or on.

**For customers:** nothing of its own. A change is on the site within one minute (P06), and the cart always reads the current price and stock (P02).

## Scenarios

### On and off

1. **Given** a dish that is on, **When** staff switch it off until tomorrow, **Then** it cannot be ordered from that moment, and it is on again after midnight in Dutch time.
2. **Given** a dish that is off until tomorrow, **When** someone switches it off for good or on before midnight, **Then** midnight changes nothing.
3. **Given** a choice in a shared group, **When** staff switch it off, **Then** it is off for every dish with that group.
4. **Given** a choice, **When** the owner hides it for one dish, **Then** other dishes keep it.
5. **Given** two people who press the same button, **When** both arrive, **Then** it changes once and the second one reads that it was already done.
6. **Given** something was switched off, **When** the page shows it, **Then** it says who did it, since when and until when, and reminds to do the same at Thuisbezorgd, with the link.
7. **Given** a dish with a stock number, **When** staff switch it off and on again, **Then** its number has not changed.

### Dishes

8. **Given** a new dish, **When** the owner fills in name, price, VAT and category, **Then** it exists as a draft that no visitor sees.
9. **Given** a dish without a VAT rate, **When** the owner publishes it, in our screen, in Medusa's own screen or through an import, **Then** it is refused with the reason.
10. **Given** a dish without known allergens, **When** the owner publishes it, **Then** nothing is asked about them (C72).
11. **Given** a changed price, **When** it is saved, **Then** the old and the new price stand in the history with their dates, and existing orders keep theirs.
12. **Given** a preorder day without a last time to order, **When** it is saved, **Then** it is refused. Without a stock number it is saved with a warning.
13. **Given** a planned dish, **When** its time comes, **Then** it is published within 15 minutes, by the same rules as by hand.
14. **Given** an earlier version, **When** the owner restores it, **Then** texts, price, photos, terms, choices and settings are as they were. Stock numbers and what is off stay as they are now.
15. **Given** a draft dish, **When** the owner opens the preview, **Then** they see the page, and the link stops after one hour.
16. **Given** a dish, **When** the owner copies it, **Then** the copy is a draft with its own address, without product number, stock and reviews.

### Choices

17. **Given** a group that shows only after an answer in another group, **When** the owner makes a circle of such groups, **Then** it is refused.
18. **Given** a group with one answer that is linked to an ingredient, **When** a dish has that ingredient, **Then** the editor shows that this answer starts as chosen, as today.
19. **Given** a dish, **When** the owner gives one answer another price, name or its own stock, **Then** only that dish changes, and an empty field means "as in the group".
20. **Given** a group that dishes still use, **When** the owner deletes it, **Then** it is refused with their names.
21. **Given** a choice with stock 0 for a dish, **When** a visitor opens that dish, **Then** it cannot be chosen.

### Packages and offers

22. **Given** a package, **When** the owner changes the rule or a dish, **Then** the screen shows at once the sum, the discount and the price, by the same calculation as the cart.
23. **Given** a package with a dish that is a draft or gone, **When** the owner publishes it, **Then** it is refused with that dish's name.
24. **Given** an offer with a start and end, **When** the start comes, **Then** the new price counts, and after the end the normal price is back, both without anyone doing something.
25. **Given** an offer, **When** the owner makes it, **Then** they read which "was" price customers will see, or why there is none yet (FR-022).
26. **Given** two offers for one dish on the same day, **When** the second is saved, **Then** it is refused, also from Medusa's own screen, with the name of the dish and of the other offer.

### Import, export and checks

27. **Given** a file with 100 changed dishes, **When** the owner uploads it, **Then** they first see what will be new, what changes and which rows are wrong. Nothing changes before they agree.
28. **Given** one row that fails during the import, **When** it stops, **Then** no dish of that file has changed.
29. **Given** an exported file, **When** it is imported again unchanged, **Then** nothing changes.
30. **Given** an order whose held choice stock does not fit the order any more, **When** the check runs, **Then** it is put right once, or staff get an alert.

### Fresh or packaged

31. **Given** a dish, **When** the owner sets "Verzegeld of verpakt" to yes, no or "Volgens de categorie", **Then** Google reads whether it can be brought back ([Cooling-off period](../001-nextjs-shop/contracts/store-api.md#cooling-off-period)); no page of the shop says anything about it (C74). A drink counts as sealed when nothing is chosen, every other dish as fresh.

### Limits of a dish, and offers in Medusa's own screen

32. **Given** a dish with the limit "Hoogstens één per bestelling", **When** a customer asks for two, **Then** the cart keeps one and says so.
33. **Given** a dish that may be ordered below zero, **When** its number is zero and someone orders it, **Then** the order is accepted, the number is minus one, and staff hear it.
34. **Given** one price list with five dishes, **When** the owner saves it, **Then** each dish has its offer and its line in the price history, or none of them when one is wrong.
35. **Given** a price list with a customer group, a quantity or the type "Overschrijving", **When** the owner saves it, **Then** it is refused with the reason, and what was typed stays.

## Edge cases

- A dish that is in a package is deleted: refused with the names of the packages. It can always be made a draft.
- A category with dishes is deleted: Medusa allows it; the dishes stay and the owner sees how many have no category left.
- The clock goes back or forward at night: "until tomorrow" means the next Dutch midnight.
- Staff open a page that is for the owner: refused and written down.
- Two owners edit the same dish: the second save is refused with "Iemand anders heeft dit gerecht net gewijzigd", and what was typed stays.
- A restored version names a category, term or group that is gone: it is left out and named.
- An offer is higher than or equal to the normal price: refused. When the normal price drops to or below a running offer: saving asks first, and the offer stops.
- A preorder day or last time that cannot be read, or only one of the two: the dish cannot be ordered until it is put right, as today.
- An event about a changed dish gets lost: within 15 minutes the job looks again at dishes without a VAT rate and preorders without a number, so the alert still comes.
- A stock number below what is held for open orders: allowed, because the kitchen may have less than it thought; the screen shows the shortage.
- A photo was deleted in Payload: P06 refuses that while a dish uses it.
- Names of dishes with a sign that a spreadsheet reads as a formula: the export makes them harmless.

## Offers

Medusa's own price list screens stay in use, renamed "Aanbiedingen" in our language file. Read in `@medusajs/dashboard` 2.25.5, `src/routes/price-lists`:

| Screen                                                                | Works for an offer?                                                                                                                                       | What we do                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| List                                                                  | Yes: name, state (running, planned, ended, draft), number of prices, search on date                                                                       | Kept                                                                                                                                                                                                                                                                     |
| New, in three steps: details, dishes, prices                          | Yes: name, state, text, start and end to the minute, choosing dishes with search, one price per dish in a grid. It starts on type `sale` and state active | Kept. It also has the type "override", customer groups, prices per region and per amount, and shows variants for choices. The form cannot be changed: it has no place for a widget, and `getFormFields` is only in the product forms. So our route refuses those by name |
| One price list: details, dishes with prices, dates                    | Yes. Zones `price_list.details` and `price_list.details.side`                                                                                             | Kept, with the widgets "Van-prijs en controle" and "Prijsgeschiedenis"                                                                                                                                                                                                   |
| Changing details, dates, prices; adding and removing dishes; deleting | Yes                                                                                                                                                       | Kept. All go through our routes                                                                                                                                                                                                                                          |

Medusa's workflows for price lists have no hook (searched `core-flows/dist/price-list`), so `price_change` cannot be written from there. That is why the writing addresses are ours: `POST /admin/price-lists`, `POST` and `DELETE /admin/price-lists/:id`, `POST /admin/price-lists/:id/prices/batch` and `POST /admin/price-lists/:id/products`. They take the same body and give the same answer as Medusa's, and run `set-offer` or `end-offer`. A mistake comes back as a sentence, which Medusa's form shows while everything typed stays. The widget "Aanbieding" at a dish uses `/admin/shop/offers` with the same workflow, and makes a list with one dish.

`set-offer` takes one or more dishes. Per dish it checks: a dish with a price, not a package, not the hidden product "Keuzes" and not a variant for a choice; one price in euro for everybody; lower than the normal price; end after start; no other active list with this dish in the same days. It writes the price list with Medusa's steps and `price_change` per dish, all undone together. A draft list checks the same, but writes no `price_change` until it is active. Changing is the owner's normal work on prices, so it asks no confirmation; deleting asks through Medusa's own question, and writes to the action log like the rest. Medusa applies the dates itself at each reading of a price. The job `offers` looks every 15 minutes for lists that started or ended and sends `shop.dish.changed`, so site, search and Google follow. Its first step is the safety net for lost events: it looks at all published dishes without a VAT rate and all preorders without a stock number, and raises `dish_no_vat` and `preorder_no_limit` through the same function as the subscriber, once per dish until it is put right. The cart asks Medusa and is right to the second.

When `save-dish` sets a normal price at or below a running offer, it asks first and then runs `end-offer` for that dish. That step is added to `save-dish` by the task of the offers, because the offers are built after it. `price_change` gets a row when an offer is made, with its dates. An offer that is stopped earlier gets a new row with the normal price; rows are never changed.

## Own code, and why

| Own code                                             | Searched                                                                     | Why not ready                                                                                                                   |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Choice group editor                                  | Medusa's Product Builder guide; npm "medusa product options", "configurator" | The guide has required text fields only                                                                                         |
| Package editor                                       | Bundled Products guide; medusa-bundled-products (2 stars)                    | One rule instead of four                                                                                                        |
| Terms                                                | Medusa's tags, types and collections                                         | No address, text or place, and one list for everything                                                                          |
| Versions, copy                                       | Medusa's docs and core flows                                                 | None                                                                                                                            |
| Import with preview                                  | Medusa's import                                                              | It does not know our fields, a mistake halfway leaves half a file, and it needs Medusa's upload address, which is closed        |
| Off until tomorrow                                   | Restock guide, stock settings                                                | No end time                                                                                                                     |
| Routes on Medusa's price list addresses, two widgets | Hooks in Medusa's price list workflows                                       | There are none. The screens themselves are Medusa's; without our routes overlap, "was" price and price history would be missing |
