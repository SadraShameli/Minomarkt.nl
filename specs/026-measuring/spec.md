# Spec P26: Cookies and Measuring

**Roadmap**: [../001-nextjs-shop/roadmap.md](../001-nextjs-shop/roadmap.md) | **Overall spec**: [../001-nextjs-shop/spec.md](../001-nextjs-shop/spec.md) | **Plan**: [plan.md](plan.md) | **Tasks**: [tasks.md](tasks.md)

## What this part does

For visitors: the cookie notice in cards, the switches and the list of cookies on the cookie page, and a map that opens with its own button. Their choice decides what runs, at once and everywhere.

For the owner: Google Analytics keeps getting the same events as now, with the same names, moments and details, so figures from before and after the switch can be compared. Orders are counted by the server, once when placed and once when picked up. The shop is ready to measure ads bought at Google, without running anything for them.

## Lines this part must finish

From [coverage.md](../001-nextjs-shop/coverage.md):

- `FR-061`, `SC-011`
- Page blocks: `Consent switches`, `Cookie list`, `Google map`
- Cookies and services: `Functional: Shop, sign-in, page cache, Google sign-in, Mollie`, `Statistics: Google Analytics, order origin`, `Statistics: Microsoft Clarity, Algolia clicks`, `Marketing: Google Maps (or with its own button), Google customer reviews`, `The list of cookies per service, with purpose and period`
- In the browser: `In the browser: add_to_cart`, `In the browser: add_to_wishlist`, `In the browser: coupon_applied`, `In the browser: coupon_rejected`, `In the browser: filter_menu`, `In the browser: login`, `In the browser: remove_from_wishlist`, `In the browser: review_submit`, `In the browser: search`, `In the browser: select_pickup_slot`, `In the browser: sign_up`, `In the browser: add_payment_info`, `In the browser: begin_checkout`, `In the browser: checkout_rejected`, `In the browser: delivery_click`, `In the browser: form_error`, `In the browser: generate_lead`, `In the browser: remove_from_cart`, `In the browser: select_item`, `In the browser: view_cart`, `In the browser: view_item`, `In the browser: view_item_list`, `In the browser: web_vital`
- From the server: `From the server: order_placed`, `From the server: purchase`
- From Tag Manager: `From Tag Manager: contact_click (phone, email, WhatsApp, directions)`, `From Tag Manager: scroll_depth (25, 50, 75, 100)`
- Algolia: `Algolia: dish viewed`, `Algolia: result clicked`, `Algolia: order completed`

It carries the statistics half of FR-060, which P27 finishes. The parts that own a screen call this part's functions at the right moment; this part owns the functions, their details and the check that all of them are called.

## What runs when

| Kind | Service | Before a choice | Refused | Yes |
| --- | --- | --- | --- | --- |
| Functional | Shop, Google sign-in, Mollie | Runs | Runs | Runs. Mollie's card fields load only when the customer chooses the card |
| Statistics | Google Analytics, order origin | Runs | Stops at once, cookies removed | Runs |
| Statistics | Microsoft Clarity, Algolia clicks | Off | Off, cookies removed | Starts at once |
| Marketing | Google Maps | Off, opens with its own button | Same | Opens by itself |
| Marketing | Google customer reviews | Off | Off | Asks after an order |
| Marketing | Measuring of ads bought at Google | Off, no service exists yet | Off | The three signals for ads go on; nothing listens to them until the owner adds a tag |

## Scenarios

### 1. The notice

1. **Given** a visitor without a choice, **When** a page is ready, **Then** the first card says "Wij gebruiken cookies" and has "Weiger" and "Accepteren" next to each other, equal in size, colour and number of clicks, with "Kies per soort" and a link to the cookie page below.
2. **Given** "Kies per soort", **When** the visitor goes on, **Then** the cards Functioneel, Statistieken and Marketing follow, "1 van 3" to "3 van 3". Nothing is chosen beforehand.
3. **Given** a card without a choice, **When** the visitor presses "Verder" or "Keuze bewaren", **Then** it asks to choose "Aan" or "Uit" first, and nothing is saved.
4. **Given** a choice, **When** it is saved, **Then** the notice goes away, a screen reader hears what was saved, and it does not come back for a year.
5. **Given** the notice would cover a main button or a field of the checkout, **When** a page opens, **Then** it waits or steps aside until that place is free.
6. **Given** the cookie button or a link to the choice, **When** it is pressed, **Then** the notice opens with the present choice, can be closed without a change, and the focus returns to the button.
7. **Given** a visitor who made a choice in the old shop, **When** they open the new shop, **Then** that choice counts and no notice shows.
8. **Given** two open tabs, **When** the choice changes in one, **Then** the other follows when it is looked at.

### 2. Refusing and changing

1. **Given** a visitor who refuses, **When** they browse and order, **Then** no request goes to Google Analytics, Clarity or Algolia's click measuring, their cookies are gone, and ordering works fully.
2. **Given** a visitor who measured before and refuses now, **When** the refusal is saved, **Then** the shop also forgets the measuring numbers of their recent orders, so their pickup is not counted.
3. **Given** a refusal, **When** the visitor says yes after all, **Then** measuring starts at once with one page view, and nothing from the time of the refusal is sent.
4. **Given** only marketing is on, **When** a page opens, **Then** Google Analytics and Clarity stay silent.

### 3. The cookie page

1. **Given** no choice yet, **When** the block with switches is shown, **Then** it asks for both kinds with "Aan" and "Uit", nothing chosen, and saves both together.
2. **Given** a saved choice, **When** a switch is changed, **Then** it counts at once and a message says "Opgeslagen".
3. **Given** the cookie list, **When** a service is opened, **Then** it shows what it is used for, with whom data is shared, and each cookie or stored value with purpose and period, in texts that say "je". Only services and cookies that exist in the new shop are there.

### 4. The map

1. **Given** no yes to marketing, **When** a page with a map is shown, **Then** a drawing with the shop's pin stands there, with "Kaart tonen". Google gets nothing.
2. **Given** the button is pressed, **When** the map opens, **Then** only the map is allowed, for a year, and marketing stays off.
3. **Given** a yes to marketing, **When** the map comes near the screen, **Then** it loads by itself, in the shop's colours with the shop's pin.
4. **Given** Google does not answer within 15 seconds, **When** the visitor pressed the button, **Then** the drawing comes back with a message, and the button works again.
5. **Given** the map block, **When** the owner switches title, contact details, opening hours, map, address, phone or email off, **Then** that part stays away.

### 5. Events

1. **Given** any event in the plan's tables, **When** its moment comes, **Then** it is sent once, with exactly the details of today.
2. **Given** a package, **When** it is added, viewed, removed or ordered, **Then** it is one item with the id `bundle_<number>`; a dish has the number Google knows already.
3. **Given** a filter or a word in the address changes, **When** the list changes, **Then** no page view is sent. A real other page gives one page view, also without a full reload.
4. **Given** a page whose address holds a private link, **When** it opens, **Then** no measuring is loaded at all, and the page after it does not tell Google where the visitor came from.
5. **Given** an order that is placed, **When** the choice at that moment allows it, **Then** Google gets `order_placed` once, also when it is still waiting for payment, and `purchase` once when it is picked up.
6. **Given** an order that staff enter by hand, **When** it is placed and picked up, **Then** nothing is sent to Google, and its origin is "Beheer".
7. **Given** a computer of the builders or a test copy, **When** anything happens, **Then** nothing reaches Google, Microsoft or Algolia's measuring.

### 6. Where an order came from

1. **Given** a visitor who came by the Google profile, an ad, a search engine, Instagram, Facebook, TikTok, a QR code, an email, another campaign, another site or by typing the address, **When** they order, **Then** the order shows that origin with today's names.
2. **Given** an order again through a link, **When** it is placed, **Then** its origin is "Opnieuw-bestellen-link".
3. **Given** a visitor who refused statistics, **When** they order, **Then** the origin is "Onbekend" and nothing about it was kept in the browser.

### 7. Google customer reviews

1. **Given** a yes to marketing, an email address and an order that did not fail, **When** the order page opens for the first time after ordering, **Then** Google asks if it may send a review request. A second visit does not ask again.
2. **Given** no yes to marketing or no email address, **When** the order page opens, **Then** nothing of Google loads.

## Edge cases

- A visitor blocks all scripts of others: every function of the shop still works, because no function waits for measuring.
- Cookies cannot be saved: the notice shows on each page, nothing that needs a yes starts, and refusing holds for that page.
- The browser goes back to a page from its memory: the choice is read again, page speed starts from zero, and events are not repeated.
- An order is picked up more than 72 hours after it was placed: `purchase` is sent at the pickup with that moment, so Google accepts it.
- The measuring numbers of an order are older than 90 days: they are gone, and a pickup after that is not counted.
- Google answers with an error: the event waits and is tried again; the order is never held up.
- A script of the measuring fails while loading: the page works, and Sentry gets one report.
- The switch falls within the four weeks of SC-011: both periods have 28 whole days, the day of the switch is in neither.

## Success after the switch: SC-011

The share of visitors who place an order is the number of different orders in `order_placed` divided by the active users of the live address, both from Google Analytics. The 28 days before the day of the switch are compared with the 28 days after it, so each weekday counts four times. It is reached when the second share is at least 0.9 times the first. The figures stay outside this repository.
