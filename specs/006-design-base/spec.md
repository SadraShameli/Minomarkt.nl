# Spec P05: Design Base

**Roadmap**: [../001-nextjs-shop/roadmap.md](../001-nextjs-shop/roadmap.md) | **Overall spec**: [../001-nextjs-shop/spec.md](../001-nextjs-shop/spec.md) | **Plan**: [plan.md](plan.md) | **Tasks**: [tasks.md](tasks.md)

## What this part does

For customers: every page has the same colours, letters, spacing, header, order bar, messages, footer, drawings and movement as today, on a phone first. For the other parts: one theme, all shadcn parts in the shop's look, and the page parts that more than one screen uses, so nobody makes a button, a title or a movement a second time.

This part shows data and never fetches it. Its parts get typed values from the page. The one place that joins them to real data is the layout of the site.

## Lines this part must finish

From [coverage.md](../001-nextjs-shop/coverage.md):

- `SC-013`
- `Footer: Footer`, `Footer: Logos`, `Footer: Nieuwsbrief`, `Footer: Nieuwsbrief titel`, `Footer: Nieuwsbrief beschrijving`, `Footer: Nieuwsbriefformulier tonen`, `Footer: Settings`, `Footer: Show Logo`, `Footer: Show Logos`, `Footer: Show Socials`

It helps with FR-057 (same design, P23), SC-005 (speed of a page) and the line "WhatsApp as a way to contact, in the footer and on Contact" (P23): the link in the footer is made here.

## Scenarios

### 1. The same look

1. **Given** a page of the current shop and the same page in the new shop, **When** they are put side by side at 390, 801, 960, 1280 and 1600 pixels wide, and on a low phone, a lying phone, a low computer screen and a standing tablet, **Then** colours, letters, sizes, corners, shadows and spacing look the same to the eye. P23-T036 makes the pictures per page type, and the owner judges them on the list of P23-T037.
2. **Given** any part from shadcn, **When** it is used on a page, **Then** it has the shop's look without extra classes on the page.
3. **Given** an error, a warning or a button that removes something, **When** it is shown, **Then** no red is used and the state is also clear without colour.

### 2. Finding the way

1. **Given** a computer from 1081 pixels wide, **When** the visitor clicks "Menu" or another main item, **Then** the panel opens under the bar with its links and pictures, the page behind it is dimmed, and the picture follows the link under the mouse or the keyboard.
2. **Given** a phone, **When** the visitor taps "Menu", **Then** the same links stand in folding groups, one open at a time, with "Account" or "Inloggen" and "Contact" below.
3. **Given** an open panel, **When** the visitor presses Escape, clicks beside it, presses the browser's back button on a phone or moves the focus past it, **Then** it closes and the focus returns to the button that opened it, except when the focus was moved on purpose.
4. **Given** a browser without scripts, **When** a main item is clicked, **Then** the page of that item opens.
5. **Given** a keyboard, **When** the first Tab is pressed on a page, **Then** the link "Naar inhoud" shows and leads to the content.

### 3. Ordering is always near

1. **Given** a page without its own order button in view, **When** the visitor scrolls up or stands at the start, **Then** the bar with "Bestel online" and "Thuisbezorgd" shows.
2. **Given** a form, a field, a button that the bar would cover, or the footer in view, **When** the bar would be in the way, **Then** it goes away and cannot be reached with the keyboard.
3. **Given** the owner has no Thuisbezorgd link, **When** the bar shows, **Then** it has one button.

### 4. Messages

1. **Given** a dish is put in the cart, **When** the message comes, **Then** it shows the photo, the text and "Winkelmandje bekijken" above the order bar, is read out by a screen reader, and leaves after 6 seconds on a computer and 4 on a phone.
2. **Given** a message with "Ongedaan maken", **When** the visitor clicks it, **Then** the action is undone and the message closes.
3. **Given** an error, **When** it is shown, **Then** it stays until the visitor closes it.
4. **Given** the same message is sent twice, **When** the second one comes, **Then** one message is shown, in front.
5. **Given** more than one message, **When** the visitor points at the stack, taps the number or presses F6, **Then** all messages open and can be read, swiped away or closed one by one.

### 5. Footer

1. **Given** the footer fields in the content admin, **When** the owner changes a title, a logo or a switch and saves, **Then** the footer shows it within one minute.
2. **Given** "Nieuwsbriefformulier tonen" is off, **When** the footer is shown, **Then** the title, the text and the form of the newsletter are all gone.
3. **Given** a partner logo without a link, **When** the footer is shown, **Then** the logo is a picture and not a link.

### 6. Movement

1. **Given** a visitor who has "reduced motion" on, **When** any page is used, **Then** everything stands at its end place at once and nothing slides, turns, counts or follows the scroll.
2. **Given** a browser without scripts, or a script that fails, **When** a page is opened, **Then** all content is visible.
3. **Given** a drawing with a mouse on its area, **When** the mouse comes in, **Then** the drawing plays its own short movement once.
4. **Given** a keyboard, **When** the focus enters a part that still waits for its entrance, **Then** that part is shown at once.

## Edge cases

| Case | What happens |
| --- | --- |
| Text at 200%, or a screen of 320 pixels or less | Bars and buttons grow in height and wrap; nothing is cut or covered |
| A very long word in a title | The letters shrink until the longest word fits; words are never broken |
| A photo that is missing | The part shows without photo, with the same spacing; no broken picture |
| A low screen with the keyboard open | The order bar stays away; messages stand above the keyboard |
| A menu item without lower items | It is a plain link and opens no panel |
| Settings or menus cannot be read | The frame still shows the shop's name in place of the logo, cart, account and the main links to `/menu/` and `/contact/`; the error goes to Sentry |
| Ordering is off | Account and cart stay in the header; the order bar has only "Thuisbezorgd", or stays away without that link |
| A file of the site cannot be loaded | "Dit onderdeel kon niet worden geladen." with "Pagina vernieuwen", once per page |
| No opening hours are known | The opening status is left out |
| Printing a page | Header, dim layer, order bar, messages and footer are not on paper |
| Four messages and a fifth comes | The oldest one that may leave goes; an error is never pushed out by a normal message |

## Out of this part

Texts and settings of single pages (P23), dish card, price and order window (P11), search panel (P15), cart number (P12), sign-in state (P14), newsletter form (P22), cookie notice and map (P26). The frame has a named place for each.
