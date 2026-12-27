# Plan P05: Design Base

**Spec**: [spec.md](spec.md) | **Overall plan**: [../001-nextjs-shop/plan.md](../001-nextjs-shop/plan.md) | **Contracts**: [content.md](../001-nextjs-shop/contracts/content.md), [shared-types.md](../001-nextjs-shop/contracts/shared-types.md), [store-api.md](../001-nextjs-shop/contracts/store-api.md), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md) (`measure`, places in the frame)

All paths are under `shop/`, unless they start with `assets/`, `views/` or `src/ThirdParty/`: those are the current shop.

## Summary

The current colours, sizes and letters become one Tailwind theme in `packages/theme`. All shadcn parts on Base UI are installed with the shadcn command and get the shop's look in one place each. Around them stand the few parts shadcn does not have: panels, titles that fit, drawings, entrances and the rule that hides the order bar. The frame (header, order bar, messages, footer) has fixed places for what other parts bring.

The private start in the project's `trials/tailwind-page` folder (theme table, theme, 18 restyled shadcn parts, reference pictures) is the first draft of T001 to T009. It is read there and written again here in our folder layout. Nothing of `reference/` goes into git.

## Technical context

| Subject | Choice |
| --- | --- |
| Versions | Tailwind 4.3.5, shadcn 4.24.1 (style `base-nova`), `@base-ui/react` 1.10.0, `embla-carousel-react` 8.6.0, `lucide-react` 1.96.0, `simple-icons` 16.41.0, `motion` 15.0.3, Next.js 16.5.3, React 19.3.1, as in [research.md](../001-nextjs-shop/research.md), section 5 |
| Command | `bunx shadcn@4.24.1 add <name>`, never `npx` (C26) |
| Data | None of its own. The layout reads through `server/content.ts` and `server/shop.ts` (P06) |
| Tests | Vitest next to own logic; browser tests in `tests/e2e/design-base/`. Written, not run |
| Browsers | Chrome, Safari, Firefox, Edge (last two versions), Safari on iOS from 17. Newer CSS is used only where the page also works without it |

## Constitution check

| Rule | Where it is kept |
| --- | --- |
| Existing solutions first (C2 to C5) | "From shadcn" and "Own code, and why" below |
| Same design, no red (C11, C27) | Theme from the current values; "Colours" below |
| Nothing dropped (C1) | Tables of drawings, movements and frame parts below: each current one has a task |
| Customer data | None is read or kept here |
| One source of truth | `packages/theme/src/colors.ts` for colours; one file per part |
| WCAG 2.2 AA | "Reachable for everyone" below |
| Tests at the end (C6) | No task runs a check |

## Files

```text
packages/theme/
├── package.json
├── fonts/                      gabarito-latin.woff2, gabarito-latin-ext.woff2, vazirmatn-halal.woff2
├── scripts/write-colors.ts     writes colors.css from colors.ts
└── src/
    ├── colors.ts               the only list of colours, also used by emails (P20)
    ├── colors.css              written by the script
    ├── tokens.css              screens, corners, shadows, easing, phone sizes, shadcn names
    ├── fonts.css, base.css, utilities.css, typeset.css, motion.css, print.css
    └── index.css               imports the files above
apps/web/
├── components.json
└── src/
    ├── app/globals.css
    ├── app/(site)/layout.tsx   joins the frame to the data
    ├── app/(site)/slots.tsx    the places other parts fill (after this part: the lead)
    ├── components/frame/page-base.tsx   what the site and the checkout share: language, fonts, early script, providers, messages, cookie notice
    ├── app/(site)/onderdelen/page.tsx   all parts on one page, never in the mode `live`
    ├── lib/utils.ts            cn
    ├── lib/measure.ts          the one door for events, connected by P26
    ├── content/globals/footer.ts
    └── components/
        ├── ui/                 shadcn only
        ├── icons/              brand icons, icon list
        ├── drawings/           one file per drawing, motions/, index.ts
        ├── motion/             enter.tsx, effects.ts, details.ts, reveal.tsx, timing.ts
        ├── messages/           messages.ts, message-place.tsx
        ├── page/               parts used by more than one screen
        └── frame/              site-frame, header, menu, order bar, footer
tests/e2e/
├── design-base/
└── fixtures/accessibility.ts
```

## Theme

| Subject | Rule |
| --- | --- |
| Colours | Brown `primary` 50 to 950, `secondary`, `white`, `dark`, as in `assets/styles/abstracts/_colors.scss`. Names that no current screen uses are not taken over. `system-error-100` is a light red and is not taken over (C27) |
| shadcn names | `background` white, `foreground` 950, `primary` 700, `secondary` 200, `muted` and `accent` 100, `muted-foreground` 900, `border` 200, `input` 700, `ring` 700, `card` and `popover` white, `destructive` **950** instead of shadcn's red |
| Tailwind's own colours, corners, shadows and text sizes | Switched off (`--color-*: initial` and so on), so a class outside our list gives nothing |
| Sizes that differ on a phone | One name per size (`p-space-24`, `size-size-52`, `text-19`, `rounded-corner-28`). Below 801 pixels the theme gives the phone value, as `space()`, `size()`, `corner()`, `line()`, `text()` and `below()` do today. The list is the 208 rows of the private theme table |
| Screens | `desktop` from 801, `navigation` from 1081, `sm` 576, `md` 768, `lg` 992, `xl` 1200, `2xl` 1400, and the named ones: `beside`, `short`, `smallest`, `low`, `lowest`, `narrow`, `tablet`, `upright`, `large-text` |
| Letters | Gabarito 500 to 800 with the four measured stand-in faces, so nothing jumps when the font arrives. `@font-face` in `fonts.css` with `swap`, from our own address, so every layout can use it; the layout asks early for the Latin file |
| Vazirmatn | Only the letters of the halal mark, for the menu designs (P24) |
| Rich text | shadcn Typeset with one preset `typeset-site`, for articles, legal texts and answers |
| `cn` | Knows the own names of spacing, sizes, corners and text, so two classes of one kind never both stay |

### Colours together

Measured with the WCAG formula on 26 December 2026.

| Letters on ground | Contrast | Use |
| --- | --- | --- |
| White on 700, 800, 950 | 6.15, 8.17, 16.03 | Any text |
| 950 on 200, 900 on 100, 900 on 200, 800 on 200 | 11.11, 8.59, 7.02, 5.66 | Any text |
| 700 on white, on 50, on 100 | 6.15, 5.73, 5.22 | Any text |
| 200 on 950, 300 on 950, 950 on 400 | 11.11, 8.40, 5.95 | Any text |
| **700 on 200, 200 on 700** | 4.26 | Only large text (24 pixels, or 19 pixels bold), lines and the focus ring |
| **600 on white** | 4.42 | Only large text and pictures |
| **400 on white** | 2.69 | Never for text or for a sign that must be seen |

Where the current site uses 700 on 200 for small text, the new one uses 800. That difference is on the owner's list below.

## From shadcn

Installed by name, not with `--all`, so nothing unknown comes in: `accordion`, `alert`, `alert-dialog`, `badge`, `breadcrumb`, `button`, `button-group`, `calendar`, `card`, `carousel`, `checkbox`, `collapsible`, `combobox`, `dialog`, `drawer`, `empty`, `field`, `input`, `input-group`, `item`, `label`, `native-select`, `navigation-menu`, `pagination`, `popover`, `progress`, `radio-group`, `scroll-area`, `select`, `separator`, `sheet`, `skeleton`, `spinner`, `switch`, `table`, `textarea`, `toast`, `toggle`, `toggle-group`, and the style file Typeset. The fifteen that no page used went out again on 2026-12-27: `aspect-ratio`, `avatar`, `chart`, `command`, `context-menu`, `dropdown-menu`, `hover-card`, `input-otp`, `kbd`, `menubar`, `resizable`, `sidebar`, `slider`, `tabs`, `tooltip`.

Not installed: `questionnaire` (version 0.3, refused in research.md), and the parts for chat and code (`attachment`, `bubble`, `code-block`, `marker`, `message`, `message-scroller`, `trace`), because the shop has no chat. Also left out: `direction`, which only turns a page for languages from right to left; `form`, the older wrapper around react-hook-form, because `field` does the same work here with react-hook-form and with a Server Action; and `sonner`, because shadcn's own `toast` on Base UI gives the stack, the undo and the reading out that "Messages" needs, and two kinds of message on one screen would cover each other. The ready blocks `login`, `signup` and `sidebar` are screens of the account and are installed by P14. Parts that no screen uses are found by Knip in the final round and removed by the lead.

| Screen or part | shadcn first | What we add |
| --- | --- | --- |
| Buttons, arrow link, page actions | Button | Variants `default`, `dark`, `secondary`, `outline`, `ghost`, `step`, `link`; the drawn underline |
| Breadcrumb ("Kruimelpad") | Breadcrumb | Look |
| Main navigation on a computer | Navigation Menu | One wide panel, picture that follows the link |
| Menu on a phone | Sheet with Accordion | Look; one group open |
| Search button and panel | The panel's place; the search itself is P15 | Place |
| Dimmed page behind a panel | Sheet's own overlay; for the wide panel one plain layer | Look |
| Messages | Toast | Tilted stack, place above the bar, count button |
| Footer newsletter | Field, Input, Button (P22) | Place |
| Rows that slide (photos, articles, dishes, packages) | Carousel | Step buttons that hide when all fits |
| List with search and filters | Input Group, Toggle Group | One bar for menu, articles, orders and packages |
| Pages of a list | Pagination | Room for numbers on a phone |
| Nothing found | Empty, Button | Look |
| Opening hours | Table | Today's row marked |
| Contact details | Item | Look |
| Category cards | Item | Photo |
| Step list | Card | Drawing |
| Waiting | Skeleton, Spinner | Soft fade |
| Sign on a notice page | Card | Cord and hook, turning to its other side |

### Own code, and why

| Own part | Why nothing ready fits |
| --- | --- |
| Panel | A plain `section` with a colour and round lower corners that lies over the next one. shadcn has no page section |
| Page title that fits | The letters depend on the longest word. CSS has `text-fit` for this, but only Chrome from version 150 knows it; Safari and Firefox do not (MDN's browser data, 26 December 2026). `text-wrap` breaks lines, not letter size. "Fit text" packages measure in the browser and make the page jump. We count letters on the server and let CSS `min()` do the rest, as today |
| Drawings and their movements | The shop's own pictures (research.md, section 3) |
| Entrance of parts | Motion's `useInView` sees the part and CSS moves it. Own is only the list of movements and the order in which parts of one view follow each other |
| When the order bar hides | Looks at forms, buttons and the footer in view; no library knows our page |
| Tilted message stack, place above the bar | Base UI's stack stays; only its CSS and its lower edge are ours |
| Picture that follows the menu link | Two pictures sliding past each other in the direction of the link; Carousel knows no direction from a pointer |
| `use-back-closes.ts` | The back button closes the open window, panel or sheet and keeps the page and its place. Base UI knows Escape and a click beside it, not the history. The hook adds one step with `window.history.pushState`, which Next.js supports, and takes it away when the window closes in another way, so no empty step stays behind. An address that changes while the window is open is kept (`assets/scripts/utils/address.ts`) |
| `press-guard.ts` | After a button is done, or a window went to its next step, a second press within half a second on the same button or within 24 pixels of the same spot does nothing (`utils/press-guard.ts`). A disabled button does not help: the second press lands on what came in its place |
| `ShortText` | A text of 2 lines ends at a whole word, and after a whole ingredient when at least 60% of the text stays, without a loose "met" or "en" before the dots (`utils/whole-words.ts`). CSS `line-clamp` cuts in the middle of a word. The whole text stays for a screen reader; without scripts `line-clamp` counts |
| `unbroken` | A number stays on one line with its word, and "16:00 tot 21:00" stays together (`utils/unbroken.ts`), and so do dates, streets, the phone number and the names that `src/Core/UnbrokenText.php` lists (T036). CSS cannot tell which space this is |
| `early-presses.tsx` | A press before the scripts are ready is kept and done afterwards, and a form is not sent twice, as `src/Core/early-clicks.js` today (T037) |
| Three brand icons | lucide has no brand icons any more. `simple-icons` has all but linkedin and twitter, and no logo of Google in its colours. See "Icons" |

The tilted stack is one set of values for messages and for the cookie notice (P26): at most 3 cards behind the front one, their turns, their shift and the spring, from `assets/scripts/card-pile/values.ts`.

The current `card-pile`, `moving-row`, `toast`, `header-bar` focus code, `popover`, `scroll-lock`, `fold` and `gliding-dialog` scripts are **not** rebuilt: Base UI and Embla do that work.

## Icons

lucide with a line of 2.2 (arrows 2.8), round ends. One list in `components/icons/index.ts` gives each of the 28 current line icons its lucide name:

`alert` TriangleAlert, `arrow` ArrowRight, `back` ArrowLeft, `calendar` Calendar, `cart` ShoppingCart, `check` Check, `chevron` ChevronDown, `clock` Clock, `close` X, `coin` CircleStar, `download` Download, `filters` Settings2, `heart` Heart, `house` House, `info` Info, `list` List, `minus` Minus, `moon` Moon, `next` ArrowRight, `outward` ArrowUpRight, `pin` MapPin, `plus` Plus, `previous` ArrowLeft, `receipt` ReceiptText, `search` Search, `sun` Sun, `trash` Trash2, `user` User.

The names were chosen from the shapes in `assets/icons/line` and all exist in lucide-react 1.96.0; the builder compares each one with the current picture.

**Brand icons** are the ones the owner can choose for "Socials" today, and google. `simple-icons` 16.41.0 (CC0, since 2017, 14.2 million downloads a month) has 13 of them: facebook, instagram, pinterest, reddit, snapchat, telegram, tiktok, tripadvisor, vimeo, whatsapp, x, youtube and google. Each is imported by its own name, so nothing else of the package reaches the browser. Two stay as own SVG from the current files, because the package has taken them out (looked at in 16.41.0): linkedin and the old twitter bird. The button "Doorgaan met Google" (P14) needs Google's own logo in four colours by Google's rules for that button; `simple-icons` has one colour, so that logo is the third own SVG, `google-colors`.

## Drawings

Each is one file in `components/drawings/` that gives the SVG with colours from the theme, `aria-hidden`, and named parts. Today a movement finds a part by its number in the SVG; the new files give each moving part a name (`data-part`), so changing a drawing cannot break a movement silently.

| Folder today | Drawings |
| --- | --- |
| `drawings` (41) | bag, basket, birthday, burger, butcher, calendar, chat, cloche, clock, coins, cookie-stacks, cookie, dinner, dome, filled-bag, gathering, grill, groceries, lock, loupe, magnifier-shine, magnifier, megaphone, menu-screen, order-bag-back, order-bag-front, order-bag, parcel, phone, pizza, platter, receiver, review-done, review-failed, review, route, streets, takeaway, wheat, whole-cookie, wrap |
| `account` (10) | burger, card, coin, envelope, heart-pizza, heart, house, phone, pizza, plate |
| `dishes` (15) | ayran, baklava, calzone, can, empty-plate, fries, kapsalon, kumpir, nuggets, pizza, platter, salad, turkish-pizza, wings, wrap |
| `missing` (3) | baklava, pizza, turkse-pizza |

Same names in two folders are different pictures. They keep the folder as first part of the name: `account-pizza`, `dish-pizza`, `missing-pizza`.

### Movements of drawings

`assets/scripts/motion/drawings` has 38 names. Each gets one file in `components/drawings/motions/` with `enter` and `hover`, the same parts, turns, times and easing as today, played with Motion's `animate`.

| Group | Names |
| --- | --- |
| Food | burger, stacked-burger, pizza, cut-pizza, heart-pizza, points-pizza, wrap, wheat, plate, platter, round-dish, served-dish, dinner, cloche, grill, butcher |
| Order | bag, takeaway, parcel, groceries, coin, coins, card, clock, calendar, cookie, menu-screen |
| People and contact | envelope, phone, receiver, chat, route, lock, house, heart, birthday, gathering, review |

A drawing plays `hover` once when a mouse enters its area, not on touch. In one place a drawing repeats by itself today (the current step of an order). In the new shop a repeating movement stops within 5 seconds, so it needs no pause button (WCAG 2.2.2).

## Movement on pages

One component, `Enter`, with `effect`. Without scripts, and with reduced motion, a part simply stands there: the waiting state is set by the script and only when the part is still below the screen.

| Effect | Moves | Time | Next part after |
| --- | --- | --- | --- |
| `card` | Up 70 pixels, visible at 40% (no move inside a sliding row) | 850 ms | 110 ms |
| `choice` | Up 26 pixels, the switch nudges 9 pixels | 420 and 520 ms | 50 ms |
| `contents` | From the right 20 pixels, its links one after another | 500 ms | 0 |
| `dish` | Line draws itself, name from the left, prices pop | 420 ms | 35 ms |
| `drawing` | Only the drawing's own movement | own | 0 |
| `fold` | Opens from left to right, its words follow | 480 ms | 40 ms |
| `form` | Up 80 pixels, then its fields one by one, all within 450 ms | 750 ms | 80 ms |
| `heading` | As `title`, starts at the edge of the screen | 900 ms | 40 ms |
| `item` | From the right 22 pixels, its dot pops | 420 ms | 35 ms |
| `lead` | As `rise` | 750 ms | 40 ms |
| `map` | Up 90 pixels, then route button and pin grow | 1000 and 700 ms | 110 ms |
| `pop` | Up 18 pixels and from 60% size, with a spring | 600 ms | 90 ms |
| `rise` | Up 30 pixels | 750 ms | 80 ms |
| `row` | Line draws itself, parts from the left 26 pixels | 750 and 1000 ms | 130 ms |
| `table` | Rows from the left 22 pixels, 75 ms apart, at most 12 steps | 600 ms | 80 ms |
| `text` | Up 22 pixels | 420 ms | 30 ms |
| `title` | Words rise out of their line with a turn of 4 degrees, 45 ms per word, 110 ms per line | 900 ms | 80 ms |
| `topic` | From the left 26 pixels | 420 ms | 30 ms |
| `unroll` | Fades in while its photo opens | 420 ms | 80 ms |

Inside an entrance: photos open from below (950 ms on a computer, 600 on a phone), numbers count up in 1100 ms, digits roll in, bars fill, marks pop. Parts that come into view together wait for each other, at most 1400 ms. Parts of the first screen start from the server's HTML with CSS alone, in steps of 40 ms and at most 24 steps, so they do not wait for a script.

The keyframes of `assets/styles/_entrance-tools.scss` that pages use on their own are in `motion.css`: rise, deal, word, pop, dock, title, lift, iris, unroll, stretch, aperture, climb, twirl, today.

## Page parts

In `components/page/`. A part stands here when more than one part of the roadmap uses it. Photos come from `components/photo/photo.tsx` (P06); a part here that shows a picture gets it as a ready element, so it does not wait for P06.

| Part | From today | Used by |
| --- | --- | --- |
| `Panels`, `Panel` (tones white, light, sand, warm, terra, dark; tall) | `_panels.scss` | All pages |
| `PageTitle`, `Words` | `page-title.twig`, `words.twig` | All pages |
| `PageOpening` (plain, framed, split, collage; places for picture, introduction, actions, after and bottom) | `page-opening.twig` | P11, P12, P23, P24 |
| `Trail` | `trail.twig` | P11 to P15, P23 |
| `ArrowLink`, `PageActions`, `Parts` | `arrow-link.twig`, `page-actions.twig`, `parts.twig` | All |
| `MovingRow`, `StepButtons` | `step-buttons.twig`, `moving-row` | P11, P12, P15, P23 |
| `StepList` | `step-list.twig` | P11, P23 |
| `CategoryCards` | `category-cards.twig` | P15, P23 |
| `ListBar`, `ListStatus`, `ListEmpty`, `Pager` | `list-*.twig`, `pager.twig` | P11, P14, P15, P23 |
| `OpeningHours`, `OpeningStatus` | `opening-hours.twig`, `opening-status.twig` | P13, P23, P26 |
| `ContactDetails` | `contact-details.twig` | P23, P26 |
| `NoticePage`, `NoticeSign` | `views/notice` | P20 (stop link), P22 (newsletter confirmed), P23 (password) |
| `Waiting` | `skeleton.ts`, soft fades | All |

Parts of `views/components` that more than one part of the roadmap shows and that have their owner elsewhere:

| Part of today | Owner | Also used by |
| --- | --- | --- |
| `dish-tile`, `price`, `price-deposit`, `photo-labels`, `product-labels`, `dish-notices`, `preorder-notice`, `rating-stars`, `qty-stepper`, `dish-choices`, `package-card`, `packages-row`, `order-window*`, `product-options/` | P11 | P12 to P15, P23 |
| `amount-lines`, `summary-tax-lines`, `coupon-*`, `loyalty-summary`, `cart-count` | P12 | P13 |
| `order-lines`, `order-facts`, the steps of an order | P13 | P14 |
| `account-auth`, `social-login` | P14 | P13 |
| `search-field`, `search-tips` | P15 | P23 |
| `site-form*`, `form-card`, `form-thanks`, `form-piece` | P22 | P05 (footer), P23 |
| `article-tile`, `article-row`, `photo-strip`, `review-slider`, `drawing-list`, `contents`, `page-rest` | P23 | P11, P12, P24 |
| `map-canvas`, `map-card` | P26 | P13, P23 |

`OpeningStatus` gets the hours, the days with other hours and the server's moment, and decides the text in the browser each minute: "Nu open tot", "Vandaag open van ... tot ...", "Morgen open van ... tot ...", "Nu gesloten", "Vandaag gesloten". Time is always Europe/Amsterdam, with `@date-fns/tz`. The server prints a text that stays true all day, so a page from the cache is never wrong.

### Waiting

| Subject | Rule of today (`skeleton.ts`, `cart-skeleton.ts`, `width-glide.ts`) |
| --- | --- |
| What waits | Only what will change: in a cart the amounts, not the whole page. Pictures and buttons become a soft shape of their own size, words a soft line per sentence, small marks go away |
| Shortest time | Once shown, at least 0.4 seconds, so nothing flashes |
| Together | All shapes breathe in the same beat. They come in 0.18 seconds and go in 0.38 |
| A number that changed | Its place glides to the new width in 0.22 seconds, so the words beside it do not jump |
| The number at the cart | Three soft dots |
| Screen reader | The part is `aria-busy` and is read once, when it is ready |
| Going back to the page | A page that the browser kept in memory (`pageshow`) shows no waiting shapes, no busy button and no open window |
| Too long | After 20 seconds (10 for reading in the background, 30 for a form): "Dit duurt te lang. Controleer je internet en probeer het opnieuw." Any other fault has its own text |

### Lists

What `assets/scripts/listing` does today counts for every list (articles, order page, packages, orders, points, saved dishes, search):

| Subject | Rule |
| --- | --- |
| Typing | Waits 0.3 seconds, Enter sends at once. A cross clears the word and keeps the focus in the field |
| History | The first word or choice makes a new step, more typing changes that step. The back button brings back word, choices and page |
| Choosing | The chosen button and the marker move at once. When the answer fails they go back, with a message; the old list stays |
| A row of choices that is wider than the screen | A chosen button that is cut off scrolls to the middle |
| Another page of the list | The start of the list comes under the header, the marker glides to the number, and the first result gets the focus |
| Waiting | Only the results and their number fade; an answer that comes late never replaces a newer one |

## Frame

| Part | Behaviour that must stay |
| --- | --- |
| Skip link | First on the page, "Naar inhoud" |
| Header | White bar that floats, 56 pixels high on a phone and 76 on a computer. Logo to the home page (`company.logo` of `GET /settings`), navigation from 1081 pixels, search, account (from 1081), cart with number, "Menu" and "Sluiten" below 1081 |
| Panels | Four layouts: `dishes`, `bundles`, `menu`, `shop`. The panel opens by its lower edge in 550 ms. `bundles` and `shop` are dark. It opens on click, not on hover: Base UI's reason `trigger-hover` is refused in `onValueChange` |
| Panel content | Links of the menu; packages when "Pakketten in submenu" is on; menu sections when "Menusecties in submenu" is on; for the ordering page also main categories that no link names, when they have a dish and are not hidden for the header ("Hier niet tonen"), with the photo of their first dish that has one. A link whose picture is that of a package shows the square photo of that package. "Tekst overzichtslink" or "Bekijk alles" below; for `shop` also address and pickup hours |
| Phone menu | Folding groups, one open; small photos for dishes and packages; "Account" or "Inloggen", "Contact" |
| Order bar | "Bestel online" goes to the ordering page, and on the ordering page to its dishes. "Thuisbezorgd" with an arrow outward, new tab, only with a link in the settings. A page can bring its own bar (catering, cart, checkout) or none (menu board), see below |
| It never moves by itself | Without scrolling it does not come or go. Along a page it leaves at most once on the way down and comes back at most once on the way up. It returns after an order by keyboard and still leaves for the footer |
| When it hides | Rules of `order-bar/regions.ts`, `bar-way.ts`, `operated.ts` and `scroll-retreat.ts`: away near a form or a rival button, away from the footer on, away while reading down past 40% of the first screen, back when scrolling up, never for less than 60% of a screen |
| Ordering is off | Account and cart stay in the header, and lead to pages that say that ordering is off. The order bar hides "Bestel online" and keeps "Thuisbezorgd"; without a Thuisbezorgd link the bar stays away. The other links "Bestel online" on pages become "Bekijk ons menu". Whether ordering is on comes with `GET /settings` |
| Messages | See below |
| Footer | Links in two columns, "Bezoek ons" with hours and route, "Contact" with phone, WhatsApp and email, "Volg ons", "Pakketpunt" with partner logos, line that draws itself, newsletter, legal links, year and shop name, large logo |
| Footer on the home page | Same footer as last layer of the stack; the home page (P23) gives its edge |
| Paper | Header, dim layer, bar, messages and footer are left out |

### How a page changes the frame

A page cannot hand values up to its layout in Next.js. So:

| Need | How |
| --- | --- |
| Own bar at the bottom | The page shows `PageBar` with its buttons. The frame's own bar is hidden with CSS, `:has([data-page-bar])`, so it is right in the server's HTML already. `PageBar` follows the same rules for hiding |
| No bar | The page shows the marker `NoOrderBar`, with the same CSS rule |
| Footer as last layer of the home page | `FooterEdge`: a small context in the frame. The home page writes where its last layer ends, bar and footer read it. Without it the footer's own place counts |
| Colour of the last panel under the footer | CSS `:has()` on the last panel, as today |

### One base for two layouts

The site and the checkout (P13) each have an own root layout, because the checkout has no navigation, bar or footer. What both need stands once, in `PageBase`: `lang="nl"`, theme, fonts, the place `early` as the first script of the head, `providers` around everything, the messages, `messagesFromCart` and `consent`. Each layout is only `PageBase` with its own frame inside. So Tag Manager can never start on one of the two without the refused-by-default signals (P26), and coupon, points and amounts of P12 always have their provider. The page for the render service (P24) and Payload's admin use neither.

### Places for other parts

`app/(site)/slots.tsx` has one named place each. An empty place leaves a working page: the header's search, account and cart are plain links to `/?s=`, `/account/` and `/cart/`.

| Place | Filled by |
| --- | --- |
| `early`, first script in the head of both layouts | P26 |
| `providers`, around all pages of both layouts | P11 (visitor), P12 (cart) |
| `search` | P15 |
| `cartCount`, `messagesFromCart` | P12 |
| `account` | P14 |
| `newsletterForm` | P22 |
| `menuSections` | P24 |
| `orderWindow` | P11 |
| `consent` | P26 |

After this part is merged, the lead owns the file and adds a line at each merge.

### The door for events

`lib/measure.ts` has `measure(event: BrowserEvent)`, with the type of `packages/shared`, and `connectMeasure(send)`, with which P26 connects it. Until then it keeps events in memory; after that it passes them on in the same order, and does nothing without consent. It knows no Tag Manager and no cookie. Only P26 calls the two; every other part uses the functions of `features/measuring`.

### Messages

`showMessage({ kind, text, lines, photo, link, undo, stays, source })` puts one in Base UI's toast manager.

| Rule | Value |
| --- | --- |
| Kinds | `success`, `error`, `info`, each with its own mark |
| Time | 6 seconds; 4 on a phone when it only confirms; error and `stays` until closed; waiting while pointed at, focused or hidden |
| Same message | The id is made from kind, text and undo, and Base UI updates a message with a known id |
| At most | 4. The oldest that may leave goes first |
| Replace | All messages of one `source` (page, cart, checkout, form, list, saved dishes) can be replaced at once, as after each checkout answer |
| Place | Above order bar, open window, focused field and keyboard: the frame writes `--toast-floor` |
| Reading out | `priority: 'high'` for errors, `low` for the rest |
| Place while it stands | Chosen before the first frame and then kept: a message never slides in from behind the bar and never touches it. It may stand up to 120 pixels higher, so that it covers no button or field |
| A window opens | Confirmations leave, or go when they would lie over the window; an error comes along into the window and stands above its foot. When the window closes, what is left returns to its place on the page |
| Keyboard | Escape closes the front one. After closing, the focus goes to the next message, or back to where it came from |
| Least time | At least 1.2 seconds in view after waiting for the mouse, the focus or the tab |
| Higher than the screen | The open stack scrolls between header and floor |
| Open the stack | Point, F6, or the round button with the number: "Alle ... meldingen tonen" and "Meldingen inklappen" |
| A part of the page cannot load | `showMissingPart()`: "Dit onderdeel kon niet worden geladen." with the button "Pagina vernieuwen". It stays until closed and comes once per page. Used when a file of the site cannot be loaded, which can also happen when a page stays open during a release: search (P15), map (P26), windows of dishes and packages (P11) |

## Today's look, by file

"Looks as today" is measured against the style files of the current shop. Each file has one task that takes it over; the same table stands in the plan of each part with screens. The files of `base`, `layout`, `components` and `shared` that are not named here belong to the part that is named behind them.

| Files under `assets/styles/` | Task |
| --- | --- |
| `abstracts/_colors.scss`, `_variables.scss`, `_mixins.scss`, `_functions.scss`, `_scale.scss`, `base/_scale.scss` | T001 |
| `base/_fonts.scss`, `_general.scss`, `_helpers.scss`, `_typography.scss`, `layout/_print.scss`, `vendor/_reboot.scss` | T002 |
| `_entrance-tools.scss`, `layout/_underline.scss`, `article/_content.scss` | T003 |
| `layout/_action.scss`, `_choice-chips.scss`, `shared/_step-buttons.scss`, `components/_product-labels.scss` | T005 |
| `layout/_field.scss`, `_field-grid.scss`, `_checkbox.scss`, `_choice-list.scss`, `_calendar.scss`, `base/_placeholders.scss` | T006 |
| `layout/_window.scss` | T007 for the frame, P11-T012 to T014 for what is inside |
| `shared/_trail.scss`, `_pager.scss`, `_questions.scss`, `_moving-row.scss` | T008 |
| `shared/_opening-hours.scss`, `vendor/woocommerce/_notices.scss` | T009 |
| `layout/_toast.scss`, `shared/_card-pile.scss` | T010; the pile also P26-T006 |
| `shared/_drawing.scss`, `_turning-drawing.scss` | T012 |
| `components/_entrance.scss` | T014, T015 |
| `layout/_panels.scss`, `shared/_opening.scss`, `_section.scss`, `_page-title.scss`, `_page-actions.scss`, `abstracts/_page-title.scss`, `components/_words.scss`, `_parts.scss`, `_arrow-link.scss` | T019 |
| `shared/_category-cards.scss`, `home/_steps.scss` for the step list | T020 |
| `shared/_list-bar.scss`, with the status and the empty list in it | T021 |
| `shared/_status.scss`, `_contact-details.scss` | T022 |
| `notice/` | T023 |
| `layout/_skip-link.scss`, `_header-bar.scss` | T024, T025; the search panel in it P15-T015 |
| `layout/_order-bar.scss` | T026 |
| `layout/_footer.scss` | T027 |
| `components/_skeleton.scss` | T030 |
| `layout/_product-options.scss` | P11-T011 |
| `layout/_site-form.scss`, `shared/_form-card.scss` | P22-T004, T005 |

Not taken over: `vendor/_bootstrap.scss`, `_bootstrap-functions.scss`, `vendor/woocommerce/_woocommerce.scss` and `layout/_zoom.scss`. Bootstrap and WooCommerce's own screens go away, and the browser's own zoom does the rest.

### Screens on which every page is looked at

Today's styles have own rules for more than width. Each page is looked at on all of these:

| Name in the theme | Screen | What is different |
| --- | --- | --- |
| Usual | 390 by 844, 1280 by 900, 1600 by 1000 | |
| Edges of a width | 801, 960, 1080, 1081 and 1180 wide | Computer layout with less room (`narrow`, `tablet`) |
| `short`, `smallest` | Phone of at most 740 and at most 600 high | Less air, smaller drawings, buttons of 44 pixels; the first screen still holds title and button |
| `low`, `lowest` | Computer of at most 800 and at most 700 high | Openings and layers get lower |
| `beside` | 600 to 800 wide and higher than 740 | Photo beside the words |
| `upright` | Tablet of 801 to 1180 wide, standing | Photo above, two columns |
| Lying phone | 844 by 390 | The order bar stays away when the page is wider than half its height and at most 480 high |
| `large-text` | At most 310 wide, which is also a phone with letters of 125% and more | One column, buttons that wrap |

### Without scripts

| Part | Without scripts |
| --- | --- |
| Order bar | Stands there. While scripts are on their way it waits, and after 3 seconds it shows by itself, also when they never come |
| Messages of a page | Stand above the bar, without a cross, and can be scrolled |
| Rows that slide | Scroll sideways; the step buttons are left out |
| Folding parts, contents list, "Meer" on the menu card, departments | Open, without their button |
| Reviews | All below each other |
| Button that can only work with a script (map, copy a code, clear a word, close, heart) | Left out |

The part that owns the screen builds it; the browser test of that part opens its pages once without scripts.

## Reachable for everyone

| Subject | Rule |
| --- | --- |
| Focus | Ring of 3 pixels, 3 pixels away, in 700, on dark ground white. After a click or a tap no ring shows on a part that gets the focus by itself, such as the title of a window; a field always shows its ring (`:focus-visible`) |
| Field in view | A field that gets the focus after a mistake stands with its label and its text between header, order bar and keyboard. It moves only when it does not, smoothly with motion, and stops when the visitor scrolls. With the keyboard open below a form in the footer, the page is long enough to bring the field above it |
| Focus not covered (2.4.11) | `scroll-margin` for header and order bar on every control, as today |
| Size (2.5.8) | At least 44 by 44 pixels, also for links in the footer |
| Drag (2.5.7) | Every row that slides has step buttons |
| Movement (2.2.2, 2.3.3) | Reduced motion stops all; nothing moves by itself for more than 5 seconds |
| Colour (1.4.1, 1.4.3, 1.4.11) | "Colours together"; a state also has a mark or a word |
| Zoom (1.4.4, 1.4.10) | 200% text and 320 pixels wide without sideways scrolling |
| Language | `lang="nl"`; Dutch names on every button with only an icon, by the table "Names" below |

### Names

Today's names for what has no text of its own. `<...>` is filled in. A part that adds such a button takes its name from here or writes it in its own spec.

| Where | Name |
| --- | --- |
| Header | "`<winkel>`, naar de homepage", "Hoofdnavigatie", "Zoeken", "Zoeken sluiten", "Account" or "Inloggen", "Winkelmandje" with the number, "Menu", "Sluiten" |
| Rows and photos | "Vorige `<wat>`", "Volgende `<wat>`", "Foto 2" |
| Lists | "Zoekterm wissen", "Verwijder filter `<naam>`", "Vorige pagina", "Volgende pagina", "Pagina 3" |
| Amount | "Aantal `<gerecht>`", "Verhogen", "Verlagen", "Verwijderen uit winkelmandje" at 1, "`<gerecht>` bestellen" for the plus on a card |
| Taking away | "Verwijder `<gerecht>`", "Verwijder pakket `<naam>`", "Verwijder adres: `<naam>`" |
| Other | "Kruimelpad", "Inhoud", "Meldingen", "Bewaar in verlanglijst", "Bewerk adres: `<naam>`", "Maak `<naam>` het standaardadres", "Accountnavigatie" |

SC-013 covers all main flows. This part finishes it in two ways: its parts are right by themselves, and `tests/e2e/fixtures/accessibility.ts` gives every other part one function that checks an open page, with a keyboard walk. The final round runs it on every flow.

## Limits and faults

| Fault | What happens |
| --- | --- |
| Menus, footer or settings cannot be read | The layout shows the frame with fixed links and without the missing part, and reports to Sentry. Without settings the name of the shop stands in place of the logo |
| A slot's part throws | It has its own error boundary; the rest of the frame stays |
| A font does not load | Stand-in faces with the same width |
| `IntersectionObserver` or a movement fails | Content is visible, because waiting is set by the same script |

## Differences for the owner's list

1. Small text in 700 on 200 becomes 800, for enough contrast.
2. Icons come from lucide; the shapes differ by a hair from today's.
3. The current step of an order moves for at most 5 seconds instead of without end.

## Asked from others

| From | What |
| --- | --- |
| Lead | The packages that shadcn's parts bring in (`cn`, `class-variance-authority`, `cmdk`, `input-otp`, `recharts` and so on) pinned exactly; `@axe-core/playwright` for the accessibility check |
| P01 | The first `app/(site)/layout.tsx`, which T029 takes over; `SHOP_MODE`; the browser test setup |
| P06 | Menus, footer and page links through `server/content.ts`; company with logo, hours and Thuisbezorgd link through `server/shop.ts` (`GET /settings`). Its list maker finds `content/globals/footer.ts` by itself |
