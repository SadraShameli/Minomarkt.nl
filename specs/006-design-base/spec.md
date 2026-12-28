# P05 Design Base

## What this part does

For customers: every page has the same colours, letters, spacing, header, order bar, messages, footer, drawings and movement as today, on a phone first. For the other parts: one theme, all shadcn parts in the shop's look, and the page parts that more than one screen uses, so nobody makes a button, a title or a movement a second time.

This part shows data and never fetches it. Its parts get typed values from the page. The one place that joins them to real data is the layout of the site.

## Scenarios

### 1. The same look

1. **Given** a page of the current shop and the same page in the new shop, **When** they are put side by side at 390, 801, 960, 1280 and 1600 pixels wide, and on a low phone, a lying phone, a low computer screen and a standing tablet, **Then** colours, letters, sizes, corners, shadows and spacing look the same to the eye. The owner judges them.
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
4. **Given** a page opens, scrolls or changes, **When** the bar comes or goes, **Then** it fades in or out, never at once.

### 4. Messages

1. **Given** a dish is put in the cart, **When** the message comes, **Then** it shows the photo, the text and "Winkelmandje bekijken" above the order bar, is read out by a screen reader, and leaves after 6 seconds on a computer and 4 on a phone.
2. **Given** a message with "Ongedaan maken", **When** the visitor clicks it, **Then** the action is undone and the message closes.
3. **Given** an error, **When** it is shown, **Then** it stays until the visitor closes it.
4. **Given** the same message is sent twice, **When** the second one comes, **Then** one message is shown, in front.
5. **Given** more than one message, **When** the visitor points at the stack or presses Alt and T, **Then** the newest four open and can be read, swiped away or closed one by one. While the mouse is on them, none of them leaves.
6. **Given** a message and an open window, **When** the visitor closes the message, **Then** the window stays open.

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

| Case                                            | What happens                                                                                                                                       |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text at 200%, or a screen of 320 pixels or less | Bars and buttons grow in height and wrap; nothing is cut or covered                                                                                |
| A very long word in a title                     | The letters shrink until the longest word fits; words are never broken                                                                             |
| A photo that is missing                         | The part shows without photo, with the same spacing; no broken picture                                                                             |
| A low screen with the keyboard open             | The order bar stays away; messages keep their one place and are not lifted above the keyboard                                                      |
| A menu item without lower items                 | It is a plain link and opens no panel                                                                                                              |
| Settings or menus cannot be read                | The frame still shows the shop's name in place of the logo, cart, account and the main links to `/menu/` and `/contact/`; the error goes to Sentry |
| Ordering is off                                 | Account and cart stay in the header; the order bar has only "Thuisbezorgd", or stays away without that link                                        |
| A file of the site cannot be loaded             | "Dit onderdeel kon niet worden geladen." with "Pagina vernieuwen", once per page                                                                   |
| No opening hours are known                      | The opening status is left out                                                                                                                     |
| Printing a page                                 | Header, dim layer, order bar, messages and footer are not on paper                                                                                 |
| Four messages and a fifth comes                 | The oldest one that may leave goes; an error is never pushed out by a normal message                                                               |

## Theme

| Subject                                                 | Rule                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colours                                                 | Brown `primary` 50 to 950, `secondary`, `white`, `dark`, as in `assets/styles/abstracts/_colors.scss`. Names that no current screen uses are not taken over. `system-error-100` is a light red and is not taken over (C27)                                                                                                              |
| shadcn names                                            | `background` white, `foreground` 950, `primary` 700, `secondary` 200, `muted` and `accent` 100, `muted-foreground` 900, `border` 200, `input` 700, `ring` 700, `card` and `popover` white, `destructive` **950** instead of shadcn's red                                                                                                |
| Tailwind's own colours, corners, shadows and text sizes | Switched off (`--color-*: initial` and so on), so a class outside our list gives nothing                                                                                                                                                                                                                                                |
| Sizes that differ on a phone                            | One name per size (`p-space-24`, `size-size-52`, `text-19`, `rounded-corner-28`). Below 801 pixels the theme gives the phone value, as `space()`, `size()`, `corner()`, `line()`, `text()` and `below()` do today. The list is the 208 rows of the private theme table                                                                  |
| Screens                                                 | `desktop` from 801, `navigation` from 1081, `sm` 576, `md` 768, `lg` 992, `xl` 1200, `2xl` 1400, and the named ones: `beside`, `short`, `smallest`, `low`, `lowest`, `narrow`, `tablet`, `upright`, `large-text`                                                                                                                        |
| Letters                                                 | Gabarito 500 to 800 through `next/font/local`, in `apps/web/src/fonts/fonts.ts`, with the stand-in letters that Next.js measures itself. Every layout with its own `<html>` puts `LETTERS` on it. The mails load the same files from `/mail/gabarito-latin.woff2` and, for Polish and Turkish letters, `/mail/gabarito-latin-ext.woff2` |
| Rubik and Baloo Bhaijaan 2                              | The Cyrillic and the Arabic letters ([P31](../031-languages/spec.md#letters)), with the Polish and Turkish ones of Gabarito in `fonts/other-letters.tsx`: a page loads ahead what its language needs. `next/font` can only do that per page, not per language. The halal mark (P24) has its own small file of Vazirmatn                 |
| Reduced motion                                          | One rule in `packages/theme/src/base.css`: every movement ends at once and still tells its end, for code that waits for it. Only a spinner turns on. A part writes `motion-safe:` itself for what is no movement (a place, a shift on hover) and for one that starts after a wait                                                       |
| Rich text                                               | shadcn Typeset with one preset `typeset-site`, for articles, legal texts and answers                                                                                                                                                                                                                                                    |
| `cn`                                                    | `clsx` with `tailwind-merge`. Knows the own names of spacing, sizes, corners and text, so two classes of one kind never both stay                                                                                                                                                                                                       |

## Colours together

Measured with the WCAG formula on 26 December 2026.

| Letters on ground                              | Contrast                | Use                                                                      |
| ---------------------------------------------- | ----------------------- | ------------------------------------------------------------------------ |
| White on 700, 800, 950                         | 6.15, 8.17, 16.03       | Any text                                                                 |
| 950 on 200, 900 on 100, 900 on 200, 800 on 200 | 11.11, 8.59, 7.02, 5.66 | Any text                                                                 |
| 700 on white, on 50, on 100                    | 6.15, 5.73, 5.22        | Any text                                                                 |
| 200 on 950, 300 on 950, 950 on 400             | 11.11, 8.40, 5.95       | Any text                                                                 |
| **700 on 200, 200 on 700**                     | 4.26                    | Only large text (24 pixels, or 19 pixels bold), lines and the focus ring |
| **600 on white**                               | 4.42                    | Only large text and pictures                                             |
| **400 on white**                               | 2.69                    | Never for text or for a sign that must be seen                           |

Where the current site uses 700 on 200 for small text, the new one uses 800. That difference is on the owner's list below.

## Own code, and why

| Own part                           | Why nothing ready fits                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Panel                              | A plain `section` with a colour and round lower corners that lies over the next one. shadcn has no page section                                                                                                                                                                                                                                                                                                            |
| Page title that fits               | The letters depend on the longest word. CSS has `text-fit` for this, but only Chrome from version 150 knows it; Safari and Firefox do not (MDN's browser data, 26 December 2026). `text-wrap` breaks lines, not letter size. "Fit text" packages measure in the browser and make the page jump. We count letters on the server and let CSS `min()` do the rest, as today                                                   |
| Drawings and their movements       | The shop's own pictures. `DRAWINGS` holds each one as a finished picture, not as a component: React then sends it once per page, however often the page shows it. A drawing that repeats always comes from there                                                                                                                                                                                                           |
| Entrance of parts                  | One component, `components/motion/enter.tsx`: Motion's `useInView` sees the part and CSS moves it. Own is only the list of thirteen movements in `effects.ts` and the order in which parts of one view follow each other. Only a script hides a part, and only below the screen, so nothing is invisible without scripts                                                                                                   |
| Small movements by themselves      | `clock.ts`, `spring.ts` and `presence.ts` of `components/motion`, and `lib/use-pan.ts`. Motion can do all four, but one import of its `motion`, `animate` or `useSpring` loads 54 to 63 kB on every page, for a counter, a swipe or a folding line. Its `AnimatePresence` and `useInView` are small and stay; the browser's own animations do the rest                                                                     |
| When the order bar hides           | Looks at forms, buttons and the footer in view; no library knows our page                                                                                                                                                                                                                                                                                                                                                  |
| Picture that follows the menu link | Two pictures sliding past each other in the direction of the link; Carousel knows no direction from a pointer                                                                                                                                                                                                                                                                                                              |
| Button of the phone menu           | `phone-menu.tsx` holds the button, `phone-menu-window.tsx` the window, which loads later and on a narrow screen only. Base UI ties a window to its own button, and that button brings 23 kB to every page. Own is what the two need to know of each other: a press on the button and the focus going to or past it                                                                                                         |
| `late-confirm-dialog.tsx`          | The question of `confirm-dialog.tsx`, loaded after the page that can ask it: Base UI's window is 13 kB. A question asked before that waits for it                                                                                                                                                                                                                                                                          |
| `phone-check.ts`                   | The check of a phone number is 29 kB. A form loads it at the first focus, and its check waits for it. Does it not load, then the shop checks                                                                                                                                                                                                                                                                               |
| `use-opens-on-hover.ts` | The list of languages opens when a mouse points at its button, as the panels of the header do. The panels have this from Base UI; the list is the `popover` of the browser, so that it opens without scripts, and only Chromium can open that one on hover by itself (`interestfor`) |
| `use-back-closes.ts`               | The back button closes the open window, panel or sheet and keeps the page and its place. Base UI knows Escape and a click beside it, not the history. The hook adds one step with `window.history.pushState`, which Next.js supports, and takes it away when the window closes in another way, so no empty step stays behind. It must hear the back button before the router of Next.js, or the router drops the page that a link just asked for. Chromium calls the listeners of `window` in the order in which they came, `capture` or not, so `instrumentation-client.ts` starts it. An address that changes while the window is open is kept (`assets/scripts/utils/address.ts`) |
| `press-guard.ts`                   | After a button is done, or a window went to its next step, a second press within half a second on the same button or within 24 pixels of the same spot does nothing (`utils/press-guard.ts`). A disabled button does not help: the second press lands on what came in its place                                                                                                                                            |
| Fade of the page that is left      | `Link` marks the page from the press until the next page is there, with `useLinkStatus` of Next.js, and the content fades to half. The header and footer stay. A `loading` file is not possible on public pages: the server then sends a waiting page first, which stays for ever without scripts, and an unknown address or an old one answers 200 instead of 404 or 308                                                  |
| `ShortText`                        | A text of 2 lines ends at a whole word, and after a whole ingredient when at least 60% of the text stays, without a loose "met" or "en" before the dots (`utils/whole-words.ts`). CSS `line-clamp` cuts in the middle of a word. The whole text stays for a screen reader; without scripts `line-clamp` counts                                                                                                             |
| `unbroken`                         | A number stays on one line with its word, and "16:00 tot 21:00" stays together (`utils/unbroken.ts`), and so do dates, streets, the phone number and the names that `src/Core/UnbrokenText.php` lists (T036). CSS cannot tell which space this is                                                                                                                                                                          |
| `photo-fades.tsx` | A photo that comes after the first paint fades in; one that comes with the page or from memory shows at once. `next/image` has only a blurred preview, which makes every page heavier. A script in the head, because photos come before React does. Nothing is hidden beforehand, so without scripts every photo shows |
| `early-presses.tsx`                | A press before the scripts are ready is kept and done afterwards, and a form is not sent twice, as `src/Core/early-clicks.js` today (T037)                                                                                                                                                                                                                                                                                 |
| Three brand icons                  | lucide has no brand icons any more. `simple-icons` has all but linkedin and twitter, and no logo of Google in its colours.                                                                                                                                                                                                                                                                                                 |

Messages are `sonner`, as in sadra.nl, in `components/ui/sonner.tsx`. The stack, the timers, the swipe and the reading out are sonner's; the look is ours. `components/messages` holds what the shop adds: the same message is never shown twice, and a part of the page replaces its own messages.

A message has one fixed place: `above-bar` in `packages/theme`, just above the order bar, and from 1400 pixels wide, where the bar cannot reach it, 24 pixels from the lower right corner. Beside the receipt of the menu designs (P24), which stands on the right from 1001 pixels wide, it is the lower left corner. The cookie notice uses the same `above-bar` while a page has a bar, and stays away while a message stands in its corner.

The tilted cards behind the cookie notice (P26) are at most 3, with their turns and their shift from `assets/scripts/card-pile/values.ts`.

The current `card-pile`, `moving-row`, `toast`, `header-bar` focus code, `popover`, `scroll-lock`, `fold` and `gliding-dialog` scripts are **not** rebuilt: Base UI, Embla and sonner do that work.

**A page that is left keeps its colours.** Only the content of its panels fades to half after 100 ms (`fades-inside`), never the panel itself: white would shine through (owner, 27 December 2026). `MovingProvider` of `lib/moving.tsx`, as in TradingBot, marks `<html>` with `data-page-leaving` whatever link led on (and `lib/i18n/open-address.ts` when a whole new page is loaded), and after 700 ms a screen reader hears "Laden…". A part of the page that changes by itself has its own mark, `data-leaving`, so it never disappears with the page. A link loads its page ahead once the pointer or the keyboard rests on it for 80 ms, as in shiftpilot.

**A button that waits keeps its size and its colour.** `Button` turns a small spinner over its hidden words as long as it is `aria-disabled` or `aria-busy`; its name stays for a screen reader, which hears "Even geduld" after 700 ms from the same place as for a link. The waiting parts of the cart (`components/page/waiting.tsx`) speak there too, so it is said once, however many parts wait. Buttons that share one state give `aria-busy={false}` to the one that was not pressed: it only gets paler. In the dashboard `widgets/waiting-voice.tsx` says it, once for the whole page as long as something is read for the first time; a part that waits is only `aria-busy`.

**A grey shape waits 100 ms** (`shows-late-shape`, for `Skeleton`), so an answer that comes at once shows no flash of grey. No page has a `loading` file, the account neither (C96): the server has an account page in about 0.1 seconds, and a waiting page first made the header jump to twice its height. The first press on "Bestellen" before the window's own code is there fades the page as a link does.

**A window gives the focus back only when nobody took it elsewhere** (`lib/focus-elsewhere.ts`): Base UI asks a `finalFocus` function after the closing movement, and then always moves the focus.

**A form with typed text is not left without a question.** `LeaveQuestion`, in a request form, a review, and the forms of the account for details, an address, preferences and allergens, asks "Weet je zeker dat je weg wilt?" for a link, another language and Back; closing or reloading gets the browser's own question. It has one place, `lib/leaving.ts`: as in sadra.nl it holds Back with the browser's Navigation API, so a browser without it goes back without a question. Signing out and connecting Google ask first too (`askBeforeAction`). Not for the search, the cart, the checkout, which keeps its draft, one email address, a code or a password, or a place on the same page; the form of an address is a page of its own by its `?nieuw` or `?bewerk`. In the dashboard a form tells with `useLeaveQuestion` that it was changed. The router holds only one blocker at a time, so `widgets/leave-watch.tsx` asks for all of them at once, as long as one is changed; `AskingWindow` asks before a drawer or window with a changed form closes. A form calls `letGo` after a good save, before it leads on. In a window no question for a single word, number, file, choice or search.

**The scrollbar of the page always stays** (owner, 27 December 2026). No window, menu or search switches scrolling off, so nothing jumps: every window opens with `trap-focus` through `lib/use-window-root.ts`, never with the `modal` of Base UI, and the dark layer behind it holds the scrolling (`holds-scroll`). A test browser hides scrollbars: start Playwright without `--hide-scrollbars` to see a jump.
