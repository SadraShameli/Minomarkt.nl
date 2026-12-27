# Plan: P10 Catalogue

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

"Read" below means: read in the source of Medusa 2.25.5 on 26 December 2026. Nothing was run (C37). Today's rules come from `src/Product`, `src/ThirdParty/Woo/ProductOptions`, `src/ThirdParty/Bundle` and `src/ThirdParty/ACF/Fields`.

## Contracts it follows

[admin-api.md](../001-nextjs-shop/contracts/admin-api.md) (addresses, pages, widgets, `requireStaff`), [workflows.md](../001-nextjs-shop/contracts/workflows.md) ("Dishes and customers", "Stock of choices", "Rules for every workflow"), [hooks.md](../001-nextjs-shop/contracts/hooks.md) (`products.ts`, `prices.ts`), [data-model.md](../001-nextjs-shop/data-model.md) (modules `dish`, `choices`, `packages`), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) (`shop.dish.changed`, `shop.address.changed`, jobs, alerts), [between-parts.md](../001-nextjs-shop/contracts/between-parts.md) (`readAvailability`, steps of P02), [content.md](../001-nextjs-shop/contracts/content.md) (photos, versions, preview).

## What is used first

| Need | Medusa's own | What we add |
| --- | --- | --- |
| Name, texts, address, weight, status, categories, tags | Product pages of the dashboard and their addresses | Nothing |
| Price, product number | Fields of the one variant | A field in our widget, because Medusa's part for variants is hidden; `price_change` through the hook of P02 |
| Offer with dates | Price list of the type `sale` with `starts_at` and `ends_at`, which Medusa applies by itself, and Medusa's own screens for it: list, new, change, dates, dishes and prices | The "was" price, the check on overlap and the price history: our routes on Medusa's addresses, and two widgets. See "Offers" |
| Stock | Inventory item and level at the one location; `manage_inventory` off means unlimited | One field "Voorraad", empty is unlimited |
| VAT rate per dish | Tax rate rules: `createTaxRateRulesWorkflow`, `deleteTaxRateRulesWorkflow` | The choice "9%" or "21%" and the refusal without one |
| Categories with order | Product categories with `rank` and dragging in the dashboard | Extra fields in `metadata` |
| Tags such as "Pittig" | Product tags | Nothing |
| Draft and publish | Product status | Planned time |
| Copy | None for products in 2.25.5 (searched the dashboard and core flows) | `copy-dish` |
| Import and export | CSV of Medusa's own fields | Our fields, a preview and all or nothing; see "Import" |
| Pages and widgets | `defineRouteConfig`, `defineWidgetConfig`, the plain zones `product.list`, `product.details`, `product.details.side` and `product_category.details.side` (admin-api.md, "Widgets") | |
| Screen parts | `@medusajs/ui`: DataTable, FocusModal, Drawer, Prompt, Switch, Select, DatePicker, CurrencyInput, StatusBadge, CommandBar, Toast | |

Everything in this part stands in Medusa's dashboard and is made with Medusa's components, in Dutch (C5, C25). No shadcn, no extra package for dragging: order changes with the buttons "Omhoog" and "Omlaag" and a field for the place, which also works with a keyboard and on a phone.

## Files

```text
shop/apps/medusa/src/
├── workflows/catalogue/     one file per workflow, read/ for what other parts read
├── api/admin/price-lists/   route.ts, [id]/route.ts, [id]/prices/batch/route.ts, [id]/products/route.ts: Medusa's addresses, ours
├── api/admin/shop/          availability/, dishes/, terms/, choice-groups/, packages/, offers/,
│                            versions/, catalogue-order/, each with its schema next to the route
├── api/rules/catalogue.ts
├── jobs/                    return-availability, publish-planned, offers, check-choice-stock
├── subscribers/catalogue/   changed, dish-alerts, category-upkeep
├── admin/
│   ├── routes/              beschikbaarheid/, keuzes/, pakketten/, kenmerken/
│   ├── widgets/             dish-*, category-details, dish-list-actions, offer-*
│   ├── components/catalogue/ photo choice, order list, version list, choice rules
│   └── i18n/catalogue.ts
└── start-data/              110-terms, 120-choices, 130-packages, 140-dish-details, 145-coupons
shop/tests/e2e/catalogue/
```

## Where each field lives

### Dish

| Field of today | New place | Screen |
| --- | --- | --- |
| Name; short text; long text | Product `title`, `subtitle`, `description` | Medusa's own |
| Address, weight | `handle`; `weight` | Medusa's own |
| Product number | Variant `sku` | Widget "Prijs en btw" |
| Price | Variant price in euro, including VAT | Widget "Prijs en btw" |
| Offer price with start and end | Price list | Widget "Aanbieding" at the dish, as WooCommerce has it there today, and Medusa's page "Aanbiedingen" for several dishes at once |
| Stock | Inventory level, or unlimited | Widget "Voorraad en beschikbaarheid" |
| Own limit for "low", empty is the setting of the shop | `dish_details`, own low limit for the stock (empty: `ordering.lowStockAt`) | Same widget, "Melding bij" |
| Sold individually | `dish_details`, at most one per order | Same widget, "Hoogstens één per bestelling" |
| Ordering when the number is zero | Medusa's own `allow_backorder` on the variant, no field of ours | Same widget, "Ook bestellen als de voorraad op is". Off for a preorder |
| Aankoopnotitie | `dish_details`, note under the dish in the mails of a paid order | Widget "Teksten", "Tekst in de bevestiging": stands below the dish in the mails of an order that is paid (P20) |
| Photos | Product images, each with Payload's number in the image's `metadata.photo_id`; the first is the thumbnail | Widget "Foto's" |
| Categories, tags | Medusa's | Medusa's own |
| Allergens, ingredients, diets | Links to `dish_term` | Widget "Kenmerken" |
| Gebruiksaanwijzing | `dish_details` | Widget "Teksten" |
| Related Products Title, Text, Button with its link and "new tab" | `dish_details` | Widget "Teksten" |
| Linked extras | `dish_details`, list of dishes | Widget "Extra's bij dit gerecht" |
| Statiegeld | `deposit_cents`; choices of today: none, 0.15 or 0.25 | Widget "Prijs en btw" |
| VAT rate | Tax rate rule | Widget "Prijs en btw" |
| Price per piece or per kilo | `dish_details`; today read from "per kilo" in the name, now a field | Widget "Prijs en btw" |
| Voorbestelling: Afhaaldatum voorbestelling, Bestellen kan tot | `dish_details` | Widget "Voorbestelling" |
| Sealed or packaged (new, for the cooling-off period of FR-022) | `dish_details.packaged`: yes, no, or empty: "Volgens de categorie", then a drink counts as sealed and the rest as fresh | Widget "Kenmerken" |
| Hidden from the list, order in the list | `dish_details` | Widget "Tonen", and the order window above the list |
| Search title and description | `dish_details` | Widget "Google" |
| Google's product id | `metadata.google_id`: the old number, for a new dish the Medusa id | Shown, never changed |

### Choices of a dish

| Field of today | New place |
| --- | --- |
| Product-opties, Toegewezen optie-groepen, Optie-groep | `dish_choice_group` with its position |
| Overrides per optie, Optie slug | `dish_choice`, pointing to the choice itself, so nobody types a name |
| Beschikbaarheid (as in the group, on, off) | `dish_choice.available` |
| Toeslag override | `dish_choice.price_cents`, empty is as in the group |
| Voorraad | Own variant of the dish for that choice |
| Label override | `dish_choice.label` |

### Choice group

| Field of today | New place |
| --- | --- |
| Name in the list of the admin, such as "Extra's bij pizza", apart from the title that customers read | `choice_group`, name for staff. Two groups may have the same title |
| Titel, Hulptekst, Selectietype, Verplicht, Min. and Max. selecties | `choice_group` |
| Alleen tonen als groep, bij optie(s) | `choice_group`, chosen from a list and not typed |
| Label, Korte beschrijving, Standaard geselecteerd, Beschikbaar | `choice` |
| Toeslag (€) | Price of the choice's variant |
| Allergenen, Gekoppeld ingrediënt | Links from `choice` to `dish_term` |

### Package

| Field of today | New place |
| --- | --- |
| Name, address, photo, status | Product of the type "pakket" |
| Subtitel, Vierkante foto, Prijsmodus, Waarde | `package_details`. Without a square photo the normal one is cut square, as today |
| Omschrijving | Product `description`. Help text of today: the first sentence names the contents, the rest stands on the package's page |
| Producten in dit pakket, Product, Aantal | `package_item` |
| Order of the packages | `package_details` |

### Category

| Field of today | New place |
| --- | --- |
| Name, text, address, order | Medusa's category and its `rank` |
| Photo | `metadata.photo_id` and address |
| Soort gerecht (11 kinds) | `metadata.kind` |
| Hier niet tonen (home page, menu bar, menu card) | `metadata.hidden_places` |
| Korte naam op de homepage, Plek op de homepage | `metadata.home_name`, `metadata.home_position` |
| Search title and description | `metadata` |

Kept from today: a new category goes to the end of the list, and a changed name empties the short name, so the home page shows the new one. `metadata.home_name_of` holds the name for which the short name was typed; `category-upkeep` empties the short name when the category has another name. Medusa replaces the `metadata` of a category as a whole, so every program changes it through `category-metadata.ts`.

## Decisions

### On and off

"Off" is an own switch, apart from the stock number. Today a dish with a stock number cannot be switched off in Telegram; FR-035 has no such exception, so now it can, and the number stays.

| Button | Dish | Choice for all | Choice at one dish |
| --- | --- | --- | --- |
| Off | `available` off, no end | Same in `choice` | Same in `dish_choice` |
| Off until tomorrow | Off, `off_until` is the next Dutch midnight | Same | Same |
| On | On, `off_until` empty | Same | Same |

`set-availability` takes the state that the person saw. If it changed meanwhile, the answer is `already_done` or `changed_meanwhile` with the state of now. `return-availability` switches on only rows whose `off_until` has passed, in one statement that checks again, so a change of a person at that moment wins.

The page Beschikbaarheid shows what is off first, then a search over all dishes and choices, which finds from the start of a name first, without looking at accents, as today. Telegram reads the same through `readAvailability` (P17). It refreshes with the live connection and every 10 seconds. After every "off" a line reminds of Thuisbezorgd with the link from the settings.

### A typed stock number

The number counts everything that is there, also what is ordered and not ready yet: an order holds pieces, and only "ready" takes them off. Staff type "there are 12", so the shop cannot know whether that was counted before or after a sale. As WooCommerce does today, the number that the page showed goes along (`seen_number`, and `seen_stock` at a choice). The shop compares it under the lock of the stock, the same lock that a sale takes. When it differs, nothing is saved and `stock_changed` names the number of now; what was typed stays, the page reads the new number, and saving again counts. Undoing a save takes off only what that save added, so a sale in between stays.

An exported file has the column "Voorraad in dit bestand bij het maken". A number equal to it was not typed, so it changes nothing, also when dishes were sold since. A typed number gets a note in the look when the stock moved on. Telegram only switches on and off and types no number.

### One way to save a dish

P02 gives `readVatClasses`, `writePriceChange` and `writeVersion`; nothing here does that a second time.

Our widgets save through `save-dish` with only the fields of that widget and the moment at which the dish was read. It writes Medusa's records with Medusa's workflows as steps, then our tables, then the version. Medusa's own screens stay in use, and the hook `products.ts` keeps their versions.

Publishing has one check, `mayPublish`, used by `save-dish`, by the route rule on Medusa's own product addresses, by `publish-planned`, by `restore-version` and by the import. It refuses without a VAT rate, price, category or address. Unchecked allergens do not refuse: they ask, because FR-003 says what the shop shows then.

### Versions

`catalogue_version` holds the whole dish or package as one checked JSON document with a number for its shape, so an old version can still be read after a change of fields. In it: every field of the tables above except stock numbers, what is off, and offers. The last 50 stay. A save that changes nothing makes no version. Restoring is a normal save, with its own version and its own line in the price history. The list shows person, time and which fields differ.

**Photos in an old version.** A replaced photo has a new file, and the file of the old address is gone. So `restore-version` never puts an old address back. It looks up every `photo_id` of the version with `readPhotoOfNow(id)` of `workflows/content/ask-photos.ts` (P06): the address of now, and in the image's `metadata` also `alternativeText`, `width`, `height` and `focus`. The square photo of a package goes the same way, with number and address only. A photo that Payload no longer has is left out and named, like everything else that is gone. A photo without a number keeps its address. No answer from the site: nothing is restored, and the owner reads that it can be tried again. `restore-settings` does the same for `company.logo` and `restaurant.photo`.

### Preview

"Bekijk voorbeeld" asks Medusa for a code that is signed over the dish and an end time of one hour, and opens the site with it (P06 shows it). Nothing is stored.

### Offers

Medusa's own price list screens stay in use, renamed "Aanbiedingen" in our language file. Read in `@medusajs/dashboard` 2.25.5, `src/routes/price-lists`:

| Screen | Works for an offer? | What we do |
| --- | --- | --- |
| List | Yes: name, state (running, planned, ended, draft), number of prices, search on date | Kept |
| New, in three steps: details, dishes, prices | Yes: name, state, text, start and end to the minute, choosing dishes with search, one price per dish in a grid. It starts on type `sale` and state active | Kept. It also has the type "override", customer groups, prices per region and per amount, and shows variants for choices. The form cannot be changed: it has no place for a widget, and `getFormFields` is only in the product forms. So our route refuses those by name |
| One price list: details, dishes with prices, dates | Yes. Zones `price_list.details` and `price_list.details.side` | Kept, with the widgets "Van-prijs en controle" and "Prijsgeschiedenis" |
| Changing details, dates, prices; adding and removing dishes; deleting | Yes | Kept. All go through our routes |

Medusa's workflows for price lists have no hook (searched `core-flows/dist/price-list`), so `price_change` cannot be written from there. That is why the writing addresses are ours: `POST /admin/price-lists`, `POST` and `DELETE /admin/price-lists/:id`, `POST /admin/price-lists/:id/prices/batch` and `POST /admin/price-lists/:id/products`. They take the same body and give the same answer as Medusa's, and run `set-offer` or `end-offer`. A mistake comes back as a sentence, which Medusa's form shows while everything typed stays. The widget "Aanbieding" at a dish uses `/admin/shop/offers` with the same workflow, and makes a list with one dish.

`set-offer` takes one or more dishes. Per dish it checks: a dish with a price, not a package, not the hidden product "Keuzes" and not a variant for a choice; one price in euro for everybody; lower than the normal price; end after start; no other active list with this dish in the same days. It writes the price list with Medusa's steps and `price_change` per dish, all undone together. A draft list checks the same, but writes no `price_change` until it is active. Changing is the owner's normal work on prices, so it asks no confirmation; deleting asks through Medusa's own question, and writes to the action log like the rest. Medusa applies the dates itself at each reading of a price. The job `offers` looks every 15 minutes for lists that started or ended and sends `shop.dish.changed`, so site, search and Google follow. Its first step is the safety net for lost events: it looks at all published dishes without a VAT rate and all preorders without a stock number, and raises `dish_no_vat` and `preorder_no_limit` through the same function as the subscriber, once per dish until it is put right. The cart asks Medusa and is right to the second.

When `save-dish` sets a normal price at or below a running offer, it asks first and then runs `end-offer` for that dish. That step is added to `save-dish` by the task of the offers, because the offers are built after it. `price_change` gets a row when an offer is made, with its dates. An offer that is stopped earlier gets a new row with the normal price; rows are never changed.

### Import

Medusa's own import is not used, for three reasons read in `core-flows/product`: it does not know our fields, it saves in blocks so a mistake halfway leaves half a file, and it needs Medusa's upload address, which is closed because photos live in Payload. Medusa's own way to read and write CSV (`json-2-csv`) is used.

| Step | Does |
| --- | --- |
| Export | One row per dish: all fields of the dish except photos (their numbers only), choices as names of groups, stock and price. Semicolon and a mark for Excel; cells that could be a formula are made harmless |
| Upload | CSV, at most 2 MB and 1,000 rows, read on the server, never stored. The rule of these two addresses has `body: { sizeLimit: "3mb" }` (P03), because Medusa refuses a body above 100 KB by itself and text in JSON grows a little |
| Look | Matches on Medusa's id, then product number, then address. Shows new, changed (field by field), unchanged and wrong rows with their number |
| Do | With the key of that look. All rows in one workflow; a mistake undoes every row. New dishes are drafts. A row that is missing in the file changes nothing: an import never deletes |

### Check of the stock of choices

Every 5 minutes, for at most 50 orders per turn, those that changed last first. Per order, under the order's lock, it compares what should be held or used (state of the order and `ORDER_STEPS`) with the reservations that have that order line and choice as `external_id`. A difference is repaired with the three steps of P02 and nothing else. If a repair fails, or a reservation belongs to no order, staff get one alert per order.

### Price history

Medusa's own price screen, `save-dish`, offers, restoring and the import all end in `price_change`: through the hooks of P02 or its `writePriceChange`. A price that came in another way is found by P02's hourly job `check-prices`.

### Telling the rest of the shop

`subscribers/catalogue/changed.ts` turns Medusa's events for products, variants, categories, tags, stock and price lists, and those of our own workflows, into one `shop.dish.changed` with the ids. A changed term, group or shared choice names every dish that uses it; a dish also names its packages.

`save-term` also sends `shop.address.changed` with kind, id, old and new address when the address of a term changes, so P25 can redirect. Renamed products, categories and tags P25 hears from Medusa's own events.

## Dashboard

| Page | For | Holds |
| --- | --- | --- |
| Beschikbaarheid | Staff | What is off with person and time, search, the three buttons, reminder |
| Keuzes | Owner | Groups with number of dishes; editor with answers, order, condition, allergens, ingredient; which dishes use it |
| Pakketten | Owner | List in its order; editor with dishes, amounts, rule and the price at once |
| Kenmerken | Owner | Allergens, ingredients and diets: name, address, text, place, number of dishes; joining two that mean the same |

| Widget | Zone |
| --- | --- |
| Actions above the list: new dish, order, import, export | `product.list` |
| Tonen, Voorbestelling | `product.details.side` |
| Van-prijs en controle | `price_list.details` |
| Prijsgeschiedenis | `price_list.details.side` |
| Foto's, Prijs en btw, Aanbieding, Voorraad en beschikbaarheid, Keuzes, Kenmerken, Extra's, Teksten, Google, Versies, in this order. On a phone Medusa puts the right column below the whole left one, so what changes often stands here | `product.details` |
| Category details | `product_category.details.side` |

The place of a widget in its zone comes from the layout per role of P03 (P03-T015).

Every form keeps what was typed when saving fails, shows the mistake at its field, and never uses red: mistakes use the tone "orange" of Medusa's components. Medusa's own sections that our dishes do not use (media with upload, options, variants, sales channels, shipping profile) are named in a list for the layouts of P03, which hides them. A package shows Medusa's product page too, with a link to its own editor.

## Limits and faults

| What | Handling |
| --- | --- |
| Payload gives no answer in the photo window | "Foto's zijn nu niet bereikbaar"; the rest of the dish can be saved |
| Search in a long list | At most 10 results at Beschikbaarheid as today, pages of 20 elsewhere |
| A job turn runs twice | `job_run` refuses the second; every job gives the same result twice |
| A choice group is changed while people order | The cart checks again at every step and at ordering (P02) |
| An alert for a dish without a VAT rate (`dish_no_vat`), a preorder without a stock number (`preorder_no_limit`), or a reservation of a choice that could not be repaired (`choice_stock_wrong`) | Raised by this part with `raiseAlert` of P04, once per dish or order until it is put right. P17 has the text for the chat, P20 the mail. Low, empty and below stock are raised by P02 |

## Own code, and why

| Own code | Searched | Why not ready |
| --- | --- | --- |
| Choice group editor | Medusa's Product Builder guide; npm "medusa product options", "configurator" (research.md) | The guide has required text fields only |
| Package editor | Bundled Products guide; medusa-bundled-products (2 stars) | One rule instead of four |
| Terms | Medusa's tags, types and collections | No address, text or place, and one list for everything |
| Versions, copy | Medusa's docs and core flows | None |
| Import with preview | Medusa's import | See "Import" |
| Off until tomorrow | Restock guide, stock settings | No end time |
| Routes on Medusa's price list addresses, two widgets | Hooks in Medusa's price list workflows | There are none. The screens themselves are Medusa's; without our routes overlap, "was" price and price history would be missing |

## Constraints this part must show

| Constraint | Where |
| --- | --- |
| C1, C34 | "Where each field lives": every field of the inventory has a place. Packages with all four rules, groups with conditions, offers, preorder and deposit are built although they are not used today |
| C2 to C5, C25 | "What is used first", "Dashboard" |
| C6, C7, C37 | Tests stand in the tasks and are not run |
| C14 | One workflow for dashboard and Telegram |
| C27 | Dutch, no red |

## Where the contracts settle it

| Subject | Contract |
| --- | --- |
| Every field of the tables above: `available`, position, linked extras, `packaged`, search texts, person and time at a choice, the `metadata` of a category, short text in `subtitle` | data-model.md, "What Medusa keeps", `dish`, `choices`, `packages` |
| Actions `availability.set`, `dish.stock`, `dish.choice` and `catalogue.edit`, and every address of this part | admin-api.md, "Staff actions" and "Catalogue" |
| The page Kenmerken | admin-api.md, "Pages in Medusa's dashboard" |
| Unchecked allergens ask first, a missing VAT rate refuses | workflows.md, `save-dish`; FR-003 |
| `replace-photo` is made by P06 | workflows.md, "Catalogue" |
| `readVatClasses`, `writePriceChange`, `writeVersion` | between-parts.md, "From P02" |
| Medusa's price list screens, and our routes on its addresses | admin-api.md, "Medusa's own addresses" |
| `json-2-csv` | research.md, section 5; the lead installs it (L008) |
