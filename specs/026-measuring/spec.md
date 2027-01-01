# P26 Cookies and Measuring

## What this part does

For visitors: the cookie notice in cards, the switches and the list of cookies on the cookie page, and a map that opens with its own button. Their choice decides what runs, at once and everywhere.

For the owner: Google Analytics keeps getting the same events as now, with the same names, moments and details, so figures from before and after the switch can be compared. Orders are counted by the server, once when placed and once when picked up. The shop is ready to measure ads bought at Google, without running anything for them.

## What runs when

| Kind       | Service                           | Before a choice                | Refused                        | Yes                                                                                 |
| ---------- | --------------------------------- | ------------------------------ | ------------------------------ | ----------------------------------------------------------------------------------- |
| Functional | Shop, Google sign-in, Mollie      | Runs                           | Runs                           | Runs. Mollie's card fields load only when the customer chooses the card             |
| Statistics | Google Analytics, order origin    | Runs                           | Stops at once, cookies removed | Runs                                                                                |
| Statistics | Microsoft Clarity, Algolia clicks | Off                            | Off, cookies removed           | Starts at once                                                                      |
| Marketing  | Google Maps                       | Off, opens with its own button | Same                           | Opens by itself                                                                     |
| Marketing  | Google customer reviews           | Off                            | Off                            | Asks after an order                                                                 |
| Marketing  | Measuring of ads bought at Google | Off, no service exists yet     | Off                            | The three signals for ads go on; nothing listens to them until the owner adds a tag |

## Scenarios

### 1. The notice

1. **Given** a visitor without a choice, **When** a page is ready, **Then** the first card says "Wij gebruiken cookies" and has "Weiger" and "Accepteren" next to each other, equal in size, colour and number of clicks, with "Kies per soort" and a link to the cookie page below.
2. **Given** "Kies per soort", **When** the visitor goes on, **Then** the cards Functioneel, Statistieken and Marketing follow, "1 van 3" to "3 van 3". "Aan" is chosen beforehand, and nothing is kept or started before the last card is saved ([C78](../001-nextjs-shop/owner-constraints.md)).
3. **Given** a card that the visitor does not touch, **When** they press "Verder" or "Keuze bewaren", **Then** its "Aan" counts.
4. **Given** a choice, **When** it is saved, **Then** the notice goes away, a screen reader hears what was saved, and it does not come back for a year.
5. **Given** the notice would cover a main button or a field of the checkout, **When** a page opens, **Then** it waits or steps aside until that place is free.
6. **Given** the cookie button or a link to the choice, **When** it is pressed, **Then** the notice opens with the present choice, can be closed without a change, and the focus returns to the button.
7. **Given** a visitor without a choice in this shop, **When** they open it, **Then** the notice asks, and until the answer only what a new visitor allows runs.
8. **Given** two open tabs, **When** the choice changes in one, **Then** the other follows when it is looked at.

### 2. Refusing and changing

1. **Given** a visitor who refuses, **When** they browse and order, **Then** no request goes to Google Analytics, Clarity or Algolia's click measuring, their cookies are gone, and ordering works fully.
2. **Given** a visitor who measured before and refuses now, **When** the refusal is saved, **Then** the shop also forgets the measuring numbers of their recent orders, so their pickup is not counted.
3. **Given** a refusal, **When** the visitor says yes after all, **Then** measuring starts at once with one page view, and nothing from the time of the refusal is sent.
4. **Given** only marketing is on, **When** a page opens, **Then** Google Analytics and Clarity stay silent.

### 3. The cookie page

1. **Given** no choice yet, **When** the block with switches is shown, **Then** it asks for both kinds with "Aan" and "Uit", "Aan" is chosen beforehand ([C78](../001-nextjs-shop/owner-constraints.md)), and it saves both together. Nothing extra starts before that.
2. **Given** a saved choice, **When** a switch is changed, **Then** it counts at once and a message says "Opgeslagen".
3. **Given** the cookie list, **When** a service is opened, **Then** it shows what it is used for, with whom data is shared, and each cookie or stored value with purpose and period, in texts that say "je". Only services and cookies that exist in the new shop are there.

### 4. The map

1. **Given** no yes to marketing, **When** a page with a map is shown, **Then** a drawing with the shop's pin stands there, with "Kaart tonen". Google gets nothing.
2. **Given** the button is pressed, **When** the map opens, **Then** only the map is allowed, for a year, and marketing stays off.
3. **Given** a yes to marketing, **When** the map comes near the screen, **Then** it loads by itself, in the shop's colours with the shop's pin.
4. **Given** Google does not answer within 15 seconds, **When** the visitor pressed the button, **Then** the drawing comes back with a message, and the button works again.
5. **Given** the map block, **When** the owner switches title, contact details, opening hours, map, address, phone or email off, **Then** that part stays away.

### 5. Events

1. **Given** any event of `BrowserEvent`, **When** its moment comes, **Then** it is sent once, with exactly the details of today.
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

## Order of loading

1. `early-script.tsx`, inline in the head of every public page and the same for every visitor, so the page can be cached: makes `dataLayer` and `gtag`, reads the choice in the browser, sets the default for seven signals, sets Google's own switch when refused, and decides if the address is private.
2. The site reads the choice itself and listens for one in another tab. The cookie library saves a choice, so it loads with the notice and with the switches. A refusal stops the measuring at once, also when the library is not there yet.
3. `tag-manager.tsx` adds Tag Manager at the first touch, key or scroll, or after 4 seconds, and at once for an address with a campaign (C112). Events wait in `dataLayer` until then. It does so only when all of these hold: this is the live shop (`mayLeave`, P01), the address is not private, and statistics or marketing may run.
4. With a saved yes to statistics: `dataLayer.push({ event: "statistics_allowed" })`, once per load. The trigger of Clarity in the container gets this name at the switch: [measuring.md](../../docs/measuring.md#clarity).

| Signal                                                                        | Value                                 |
| ----------------------------------------------------------------------------- | ------------------------------------- |
| `analytics_storage`                                                           | Granted until refused                 |
| `ad_storage`, `ad_user_data`, `ad_personalization`, `personalization_storage` | Granted only after a yes to marketing |
| `functionality_storage`, `security_storage`                                   | Granted                               |

An ad tag can be added in Tag Manager and follows the three signals for ads (C28). Google Analytics gets no link with Google Ads; `docs/measuring.md` says so.

## From Tag Manager

The live container makes these itself from links and scrolling. The site keeps what it looks at: real links with `tel:`, `mailto:`, WhatsApp and Google Maps addresses, and pages that scroll as a whole.

| Event           | Moment                                                     | Details            | Consent                  |
| --------------- | ---------------------------------------------------------- | ------------------ | ------------------------ |
| `contact_click` | A link to phone, email, WhatsApp or directions is followed | `contact_method`   | Google Analytics may run |
| `scroll_depth`  | 25, 50, 75 and 100 percent of a page                       | `percent_scrolled` | Same                     |

The container is not changed by this part. `docs/measuring.md` lists what it must hold, the wanted settings of Google Analytics, and what waits for the owner's word. If a test shows that scrolling is not counted again on a page that opened without a full load, that is one setting in the container.

## Own code, and why

| Own code                                  | Reason                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `early.ts`, the script before Tag Manager | Must run before React and before Tag Manager. No package reads our cookie at that moment           |
| `events.ts` with one function per event   | The names and details are this shop's                                                              |
| `private-address.ts`                      | Which addresses are private is this shop's                                                         |
| `page-views.ts`                           | Filters change the address without being a page. Google's tag counts each change of address        |
| `order-origin.ts`                         | `sourcebuster` had its last release in 2016. What remains is one cookie and one table              |
| Provider `google-analytics`               | Medusa has none                                                                                    |
| Place of the notice (`use-place.ts`)      | The library's own notice is not used, and shadcn has no part that avoids our buttons and order bar |
| Pin and colours of the map                | The shop's own design                                                                              |
