# Spec P27: Google Services

**Roadmap**: [../001-nextjs-shop/roadmap.md](../001-nextjs-shop/roadmap.md) | **Overall spec**: [../001-nextjs-shop/spec.md](../001-nextjs-shop/spec.md) | **Plan**: [plan.md](plan.md) | **Tasks**: [tasks.md](tasks.md)

## What this part does

It keeps Google up to date by itself. The menu on the shop's Google profile follows the menu page, every hour. The dishes in Merchant Center follow each change of a dish. Both use one connection that the owner makes once with a button. The numbers by which Google knows the dishes stay the same, so nothing starts from zero there.

## Lines this part must finish

From [coverage.md](../001-nextjs-shop/coverage.md):

- `FR-060`
- `Google menu` (background work, every hour)
- `Dishes to Merchant Center` (background work, when a dish changes)

Others finish lines that this part helps with: the settings of Google (P28), the figures from Google (P19), the statistics events (P26), signing in with Google for customers (P14), structured data (P25).

## Scenarios

### 1. The connection

1. **Given** the owner has filled in the client's id and secret, **When** they press "Verbind Google" and agree at Google, **Then** they come back to the settings and see per permission that it works.
2. **Given** the owner left out one permission at Google, **When** they come back, **Then** the page names what is missing, and what does have its permission keeps working.
3. **Given** a member of staff who is not the owner, **When** they open the address for connecting, **Then** it is refused and logged.
4. **Given** a connection that Google ended, or a changed client, **When** a job needs it, **Then** the job stops, staff get one alert "Verbind Google opnieuw", and nothing else in the shop is touched.
5. **Given** the answer of Google is opened a second time, in another browser or after 10 minutes, **When** it arrives, **Then** it is refused.

### 2. The menu on Google

1. **Given** the menu page, **When** the hour is over, **Then** Google has the same categories in the same order, with each dish's name, text, price, diets and "pittig".
2. **Given** a dish whose required choice changes the price, such as the size of a pizza, **When** the menu is sent, **Then** Google shows one dish with its choices and their prices, cheapest first, and not one dish per combination.
3. **Given** a preorder dish, a dish that is not published or one that is hidden from the list, **When** the menu is sent, **Then** it is not in it.
4. **Given** the profile holds more than one menu, or a menu that came from another address, **When** the job runs, **Then** nothing is overwritten and staff read what to check by hand.
5. **Given** the menu page is empty or cannot be read, **When** the job runs, **Then** the menu at Google stays as it is and staff get one alert.
6. **Given** the owner wants to see it first, **When** they ask for the preview, **Then** they see what would be sent, and nothing goes to Google.
7. **Given** a dish without a short text, **When** the menu is sent, **Then** Google shows its ingredients, the same text as the card on the site.

### 3. Merchant Center

1. **Given** a changed price, name, text, photo, category, offer or availability, **When** it is saved, **Then** Merchant Center has it within 5 minutes.
2. **Given** a dish that is switched off or sold out, **When** that happens, **Then** it is "out of stock" there; back on, it is "in stock".
3. **Given** a dish that is no longer published or is hidden from the list, **When** that is saved, **Then** it is removed there.
4. **Given** a dish that did not change for weeks, **When** its entry is 25 days old, **Then** it is sent again, because Google drops an entry after 30 days.
5. **Given** the first day after the switch, **When** all dishes are sent, **Then** each has the same id as before the switch and none stands there twice.
6. **Given** Google refuses one dish, **When** the others are sent, **Then** they arrive, and the refused one is shown with Google's reason.
7. **Given** the message about a changed dish got lost, **When** the next hour is over, **Then** Merchant Center has the change all the same.

### 4. Only the live shop

1. **Given** a computer of the builders, a test copy or a rehearsal, **When** any job of this part runs, **Then** nothing goes to Google, whatever the settings say.

## Edge cases

- A category has no dishes that may be shown: it is left out.
- A name or text is longer than Google allows: it is cut, the choice in brackets stays whole.
- A required choice group with a condition, with several answers or with no available answer: the menu cannot say its price. The job stops, the old menu stays, and staff read which dish it is.
- The menu changes while a job is running: one job at a time; the next hour sends the newest.
- Two changes of one dish shortly after each other: the newest wins at Google, also when they arrive in the other order.
- Google is down for a day: the shop works, the entries wait, and one alert goes out, not one per dish.
- A package: it has an id in the statistics and stands on Google's search pages, but it was never in Merchant Center or on the Google menu, and that stays so: today's plugin knows only dishes, and a package has no own number there.
- A new dish made after the switch: it gets an id that no old dish had.

## What counts as done

All lines are built. On the local shop the owner's settings page shows a pretend connection, the preview shows the whole menu of invented dishes, and a pretend Google shows what would arrive. The first real send happens after the switch, on the owner's word.
