# The Dashboard, Walked from Beginning to End

**Walked on**: 27 December 2026, in a started shop with invented data, with the programs in development mode, in Chromium at 1440 and at 390 wide. 84 pages, each opened four times: as the owner and as a staff member, on both screens. The table shows the last round, after the repairs and with the build of that night merged (`948bfbbf`). Nine pages of details, for the staff member at 390, come from the round just before that merge: `/keuzes/:id`, `/pakketten/:id`, `/price-lists/:id`, `/promotions/:id` and five of Medusa's settings.

Per page was looked at: does it open, errors in the browser and in Medusa's log, answers of 400 and higher, English words, the formal "u", anything red, and whether it is wider than the screen.

**Outcome.** Every page opens for whom it is meant. No page shows anything red or the formal "u". Every page of the owner refuses the staff member, also when its address is typed by hand, and the server refuses its data too. Medusa's log held two kinds of answers 500, both under "Not repaired".

## Signing in and out

| Step | Outcome |
| --- | --- |
| Owner signs in for the first time | Lands on the profile page with the sentence why, sets up the second step, sees ten recovery codes, signs in with a code |
| Owner invites a staff member | The mail stood in the pretend mailbox within 2 to 4 seconds |
| Staff member accepts and signs in at once | Was refused the first time, see below; works after the repair |
| Signing out | To the sign-in page. The old session gets 401, and a page by hand goes to the sign-in page |
| Wrong password | Five times "klopt niet". The sixth time, and also with the right password after that: "Te veel inlogpogingen. Probeer het over een paar minuten opnieuw." |
| Lost phone, with a recovery code | Gets in. The same code a second time is refused |
| Staff member removed while signed in | The next question to the server gets 401, the next click ends at the sign-in page |

## Repaired

| Fault | Repair |
| --- | --- |
| An invited person who signed in directly after accepting was refused, because the user was joined to the staff member a moment later | Our own handler at `/admin/invites/accept` joins them before it answers |
| Staff saw Btw, Kenmerken, Keuzes and Pakketten in the menu | Hidden. The pages themselves already refused them |
| The menu had another order at every start | One fixed order, with Afhalen first |
| The bell asked staff for notifications they may not read | Hidden for staff |
| "Invalid email or password" and other refusals of the sign-in were in English | In Dutch, in `api/middlewares.ts` |
| "Welkom bij Medusa", and "u" and "uw" in 166 texts of Medusa | `admin/i18n/medusa.ts`. A test finds new ones after an update of Medusa |
| Red buttons, borders and labels of Medusa | `admin/calm-colours.css` |
| Buttons to make something that the server always refuses, and the button to switch off the compulsory second step | Hidden |
| Five tables stuck out on a phone | They scroll sideways inside their own block |
| Fields for keys: a block inside a paragraph, and "Show password" | Repaired |
| The results of jobs on "Status" were in English | In Dutch |

## Not repaired

- **A receipt made by older code.** `GET /admin/shop/orders/:id/receipt` gave 500 for an order from before `0349885b`: the kept receipt lacks `paidCents` and `openCents`, which are compulsory since then. Here only my test data is that old. After going live every new compulsory field on a receipt breaks the ones that are kept, so it needs a start value or a step that fills it (P18).
- **Too few connections to the database.** With eight pages loading at once two answers of the order page were 500 after 6 to 9 seconds: "Timeout acquiring a connection". `medusa-config.ts` sets no size, so it is the default of 10 per program. Loading one page asks more than ten things at once. A size for the pool belongs with the day under load of P29.
- Medusa draws the frame of a page before the server refuses it. On three visits the last round looked in that moment (`/settings/store` and `/settings/users` for staff, `/draft-orders` for the owner): a heading and a button, no data that is closed. In the round before, the same visits ended at "Toegang geweigerd".
- A page asks for things that staff may not read, such as sales channels, search indexes and once the notifications. The server answers 403 and nothing is missing on the screen. Medusa's own pages do this.
- Technical words of Medusa stay English on the owner's pages "Zoeken" and "Workflows".
- Four of Medusa's own settings pages are 22 to 106 pixels too wide on a phone. None of them is for daily work.

## Pages in the menu, and their details

| Page | Owner | Staff member | Remark |
| --- | --- | --- | --- |
| `/aanvragen` | opens, in the menu | opens, in the menu |  |
| `/aanvragen/:id` | opens | opens |  |
| `/afhalen` | opens, in the menu | opens, in the menu |  |
| `/beoordelingen` | opens, in the menu | opens, in the menu |  |
| `/beschikbaarheid` | opens, in the menu | opens, in the menu |  |
| `/bestaat-niet` | does not exist | does not exist | An invented address, to see the page "404" |
| `/bestelling-invoeren` | opens | refused | Opens from "Afhalen" |
| `/bonnen` | opens, in the menu | opens, in the menu |  |
| `/btw` | opens, in the menu | refused | Was in the menu of staff; repaired |
| `/campaigns` | opens | refused | Not in the menu |
| `/categories` | opens | opens | The buttons to change something are hidden for staff |
| `/categories/:id` | opens | opens |  |
| `/cijfers` | opens, in the menu | opens, in the menu |  |
| `/collections` | refused | refused | Not in the menu, closed for both |
| `/customer-groups` | opens | opens | Not in the menu. "Aanmaken" was always refused; hidden now |
| `/customers` | opens, in the menu | opens, in the menu | **P21 (check-i, check-k)**: "Aanmaken" was always refused; the button is hidden now |
| `/customers/:id` | opens | opens | **P21**: the page also asks for regions and sales channels, which are closed for staff (403) |
| `/draft-orders` | refused | refused | Not in the menu, closed for both |
| `/inhoud` | opens, in the menu | refused | Hands over to Payload by itself. The first time after a start takes some seconds |
| `/inventory` | opens, in the menu | opens, in the menu | Staff: the page also asks for the location, which is closed (403) |
| `/inventory/:id` | opens | opens |  |
| `/kenmerken` | opens, in the menu | refused | Was in the menu of staff; repaired |
| `/keuzes` | opens, in the menu | refused | Was in the menu of staff; repaired |
| `/keuzes/:id` | opens | refused |  |
| `/klantgegevens` | opens, in the menu | opens, in the menu |  |
| `/orders` | opens, in the menu | opens, in the menu | The page also asks for regions and sales channels, which are closed for staff (403). Nothing is missing on the screen |
| `/orders/:id` | opens | opens | **P16 (p16-read)**: once, with eight pages loading at the same time, messages and prints of the order gave an error 500, see "Not repaired" |
| `/pakketten` | opens, in the menu | refused | Was in the menu of staff; repaired |
| `/pakketten/:id` | opens | refused |  |
| `/price-lists` | opens, in the menu | refused |  |
| `/price-lists/:id` | opens | refused |  |
| `/product-options` | opens | opens | Taken out of the menu: always empty here, "Keuzes" replaces it. By hand the button "Aanmaken" is still there, and the server refuses it |
| `/products` | opens, in the menu | opens, in the menu | Staff: the page also asks for sales channels, which are closed (403) |
| `/products/:id` | opens | opens |  |
| `/promotions` | opens, in the menu | refused |  |
| `/promotions/:id` | opens | refused |  |
| `/punten` | opens, in the menu | opens, in the menu |  |
| `/reservations` | opens | opens |  |
| `/verify` | opens | opens | Only from a mail. Without a link it says that the link is wrong |

## Medusa's settings and ours

| Page | Owner | Staff member | Remark |
| --- | --- | --- | --- |
| `/settings/audit-logs` | does not exist | does not exist | Medusa's paid part, not installed, not in the menu |
| `/settings/events` | refused | refused | Not in the menu, closed for both |
| `/settings/locations` | opens, in the menu | refused |  |
| `/settings/locations/:id` | opens | refused | Medusa's own page is 22 pixels too wide on a phone |
| `/settings/logboek` | opens, in the menu | refused | The table stuck out on a phone; repaired |
| `/settings/medewerkers` | opens, in the menu | refused | The table stuck out on a phone; repaired |
| `/settings/product-tags` | opens, in the menu | opens | Staff can open it by hand, it holds nothing private; its buttons are hidden for them |
| `/settings/product-types` | opens, in the menu | opens | "Aanmaken" was always refused; hidden now. Staff can open it by hand, it holds nothing private |
| `/settings/profile` | opens, in the menu | opens, in the menu | The button that switches off the second step is gone, because it is compulsory |
| `/settings/property-labels` | refused | refused | Not in the menu, closed for both |
| `/settings/publishable-api-keys` | opens, in the menu | refused |  |
| `/settings/refund-reasons` | opens | refused | Taken out of the menu: three English reasons of Medusa that our refund does not use. 26 pixels too wide on a phone |
| `/settings/regions` | opens, in the menu | refused |  |
| `/settings/regions/:id` | opens | refused |  |
| `/settings/return-reasons` | refused | refused | Not in the menu, closed for both |
| `/settings/roles` | opens | refused | Medusa's paid part, not in the menu. The address jumps to another settings page |
| `/settings/sales-channels` | opens, in the menu | refused | Was called "Default Sales Channel"; now "Minomarkt" |
| `/settings/sales-channels/:id` | opens | refused |  |
| `/settings/search` | opens, in the menu | refused | "Index verwijderen" and "Herindexeren" are refused by the server. The names of the fields are English, and it is 32 pixels too wide on a phone |
| `/settings/secret-api-keys` | opens, in the menu | refused |  |
| `/settings/status` | opens, in the menu | opens, in the menu | The table stuck out on a phone and the results of jobs were in English; repaired. Staff see only the messages, as planned |
| `/settings/store` | opens, in the menu | refused |  |
| `/settings/tax-regions` | opens, in the menu | refused |  |
| `/settings/tax-regions/:id` | opens | refused |  |
| `/settings/translations` | refused | refused | Not in the menu, closed for both |
| `/settings/users` | opens | refused | Not in the menu: "Medewerkers" replaces it |
| `/settings/users/:id` | opens | refused |  |
| `/settings/workflows` | opens, in the menu | refused | Technical names of Medusa, in English |

## Every group under "Instellingen van de winkel"

| Page | Owner | Staff member | Remark |
| --- | --- | --- | --- |
| `/settings/winkel` | opens, in the menu | refused |  |
| `/settings/winkel/company` | opens | refused |  |
| `/settings/winkel/errors` | opens | refused |  |
| `/settings/winkel/google` | opens | refused | React reported a block inside a paragraph, and "Show password" was English; repaired |
| `/settings/winkel/hours` | opens | refused |  |
| `/settings/winkel/keys` | opens | refused | React reported a block inside a paragraph, and "Show password" was English; repaired |
| `/settings/winkel/messages` | opens | refused |  |
| `/settings/winkel/newsletter` | opens | refused | React reported a block inside a paragraph, and "Show password" was English; repaired |
| `/settings/winkel/ordering` | opens | refused |  |
| `/settings/winkel/pickup` | opens | refused |  |
| `/settings/winkel/points` | opens | refused |  |
| `/settings/winkel/restaurant` | opens | refused |  |
| `/settings/winkel/reviews` | opens | refused |  |
| `/settings/winkel/running` | opens | refused |  |
| `/settings/winkel/search` | opens | refused | React reported a block inside a paragraph, and "Show password" was English; repaired |
| `/settings/winkel/telegram` | opens | refused | React reported a block inside a paragraph, and "Show password" was English; repaired |
| `/settings/winkel/welcome` | opens | refused |  |
