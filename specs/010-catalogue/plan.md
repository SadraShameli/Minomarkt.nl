# Plan: P10 Catalogue

**Spec**: [spec.md](spec.md) | **Tasks**: [tasks.md](tasks.md) | **Overall plan**: [plan.md](../001-nextjs-shop/plan.md)

"Read" below means: read in the source of Medusa 2.25.5 on 26 December 2026. Nothing was run (C37). Today's rules come from `src/Product`, `src/ThirdParty/Woo/ProductOptions`, `src/ThirdParty/Bundle` and `src/ThirdParty/ACF/Fields`.

## Contracts it follows

[admin-api.md](../001-nextjs-shop/contracts/admin-api.md) (addresses, pages, widgets, `requireStaff`), [workflows.md](../001-nextjs-shop/contracts/workflows.md) ("Dishes and customers", "Stock of choices", "Rules for every workflow"), [hooks.md](../001-nextjs-shop/contracts/hooks.md) (`products.ts`, `prices.ts`), [data-model.md](../001-nextjs-shop/data-model.md) (modules `dish`, `choices`, `packages`), [events-and-messages.md](../001-nextjs-shop/contracts/events-and-messages.md) (`shop.dish.changed`, jobs), [content.md](../001-nextjs-shop/contracts/content.md) (photos, versions, preview).

## What is used first

| Need | Medusa's own | What we add |
| --- | --- | --- |
| Name, texts, address, weight, status, categories, tags | Product pages of the dashboard and their addresses | Nothing |
| Price, product number | Fields of the one variant | A field in our widget, because Medusa's part for variants is hidden; `price_change` through the hook of P02 |
| Offer with dates | Price list of the type `sale` with `starts_at` and `ends_at`, which Medusa applies by itself | One screen, the "was" price, the check on overlap |
| Stock | Inventory item and level at the one location; `manage_inventory` off means unlimited | One field "Voorraad", empty is unlimited |
| VAT rate per dish | Tax rate rules: `createTaxRateRulesWorkflow`, `deleteTaxRateRulesWorkflow` | The choice "9%" or "21%" and the refusal without one |
| Categories with order | Product categories with `rank` and dragging in the dashboard | Extra fields in `metadata` |
| Tags such as "Pittig" | Product tags | Nothing |
| Draft and publish | Product status | Planned time |
| Copy | None for products in 2.25.5 (searched the dashboard and core flows) | `copy-dish` |
| Import and export | CSV of Medusa's own fields | Our fields, a preview and all or nothing; see "Import" |
| Pages and widgets | `defineRouteConfig`, `defineWidgetConfig`, zones `product.*` and `product_category.*` (read: `admin-shared`) | |
| Screen parts | `@medusajs/ui`: DataTable, FocusModal, Drawer, Prompt, Switch, Select, DatePicker, CurrencyInput, StatusBadge, CommandBar, Toast | |

Everything in this part stands in Medusa's dashboard and is made with Medusa's components, in Dutch (C5, C25). No shadcn, no extra package for dragging: order changes with the buttons "Omhoog" and "Omlaag" and a field for the place, which also works with a keyboard and on a phone.

## Files

```text
shop/apps/medusa/src/
├── workflows/catalogue/     one file per workflow, read/ for what other parts read
├── api/admin/shop/          availability/, dishes/, terms/, choice-groups/, packages/, offers/,
│                            versions/, catalogue-order/, each with its schema next to the route
├── api/rules/catalogue.ts
├── jobs/                    return-availability, publish-planned, offers, check-choice-stock
├── subscribers/catalogue/   changed, dish-alerts, category-upkeep
├── admin/
│   ├── routes/              beschikbaarheid/, keuzes/, pakketten/, aanbiedingen/, kenmerken/
│   ├── widgets/             dish-*, category-details, dish-list-actions
│   ├── components/catalogue/ photo choice, order list, version list, choice rules
│   └── i18n/catalogue.ts
└── start-data/              110-terms, 120-choices, 130-packages, 140-dish-details
shop/tests/browser/catalogue/
```

## Where each field lives

### Dish

| Field of today | New place | Screen |
| --- | --- | --- |
| Name; short text; long text | Product `title`, `subtitle`, `description` | Medusa's own |
| Address, weight | `handle`; `weight` | Medusa's own |
| Product number | Variant `sku` | Widget "Prijs en btw" |
| Price | Variant price in euro, including VAT | Widget "Prijs en btw" |
| Offer price with start and end | Price list | Page Aanbiedingen, and a line at the dish |
| Stock | Inventory level, or unlimited | Widget "Voorraad en beschikbaarheid" |
| Photos | Product images, each with Payload's number in the image's `metadata.photo_id`; the first is the thumbnail | Widget "Foto's" |
| Categories, tags | Medusa's | Medusa's own |
| Allergens, ingredients, diets | Links to `dish_term` | Widget "Kenmerken" |
| Gebruiksaanwijzing | `dish_details` | Widget "Teksten" |
| Related Products Title, Text, Button | `dish_details` | Widget "Teksten" |
| Linked extras | `dish_details`, list of dishes | Widget "Extra's bij dit gerecht" |
| Statiegeld | `deposit_cents`; choices of today: none, 0.15 or 0.25 | Widget "Prijs en btw" |
| VAT rate | Tax rate rule | Widget "Prijs en btw" |
| Price per piece or per kilo | `dish_details`; today read from "per kilo" in the name, now a field | Widget "Prijs en btw" |
| Voorbestelling: Afhaaldatum voorbestelling, Bestellen kan tot | `dish_details` | Widget "Voorbestelling" |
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
| Titel, Hulptekst, Selectietype, Verplicht, Min. and Max. selecties | `choice_group` |
| Alleen tonen als groep, bij optie(s) | `choice_group`, chosen from a list and not typed |
| Label, Korte beschrijving, Standaard geselecteerd, Beschikbaar | `choice` |
| Toeslag (€) | Price of the choice's variant |
| Allergenen, Gekoppeld ingrediënt | Links from `choice` to `dish_term` |

### Package

| Field of today | New place |
| --- | --- |
| Name, address, photo, status | Product of the type "pakket" |
| Subtitel, Vierkante foto, Prijsmodus, Waarde | `package_details` |
| Omschrijving | Product `description` |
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

Kept from today: a new category goes to the end of the list, and a changed name empties the short name, so the home page shows the new one.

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

### One way to save a dish

P02 gives `requireVatRate`, `writePriceChange` and `writeVersion`; nothing here does that a second time.

Our widgets save through `save-dish` with only the fields of that widget and the moment at which the dish was read. It writes Medusa's records with Medusa's workflows as steps, then our tables, then the version. Medusa's own screens stay in use, and the hook `products.ts` keeps their versions.

Publishing has one check, `mayPublish`, used by `save-dish`, by the route rule on Medusa's own product addresses, by `publish-planned`, by `restore-version` and by the import. It refuses without a VAT rate, price, category or address. Unchecked allergens do not refuse: they ask, because FR-003 says what the shop shows then.

### Versions

`catalogue_version` holds the whole dish or package as one checked JSON document with a number for its shape, so an old version can still be read after a change of fields. In it: every field of the tables above except stock numbers, what is off, and offers. The last 50 stay. A save that changes nothing makes no version. Restoring is a normal save, with its own version and its own line in the price history. The list shows person, time and which fields differ.

### Preview

"Bekijk voorbeeld" asks Medusa for a code that is signed over the dish and an end time of one hour, and opens the site with it (P06 shows it). Nothing is stored.

### Offers

One price list per offer, so each has its own dates. `set-offer` checks the overlap, the amount and the dates, writes the price list and `price_change`, both undone together. Medusa applies the dates itself at each reading of a price. The job `offers` looks every 15 minutes for lists that started or ended and sends `shop.dish.changed`, so site, search and Google follow. The cart asks Medusa and is right to the second.

`price_change` gets a row when an offer is made, with its dates. An offer that is stopped earlier gets a new row with the normal price; rows are never changed.

### Import

Medusa's own import is not used, for three reasons read in `core-flows/product`: it does not know our fields, it saves in blocks so a mistake halfway leaves half a file, and it needs Medusa's upload address, which is closed because photos live in Payload. Medusa's own way to read and write CSV (`json-2-csv`) is used.

| Step | Does |
| --- | --- |
| Export | One row per dish: all fields of the dish except photos (their numbers only), choices as names of groups, stock and price. Semicolon and a mark for Excel; cells that could be a formula are made harmless |
| Upload | CSV, at most 2 MB and 1,000 rows, read on the server, never stored |
| Look | Matches on Medusa's id, then product number, then address. Shows new, changed (field by field), unchanged and wrong rows with their number |
| Do | With the key of that look. All rows in one workflow; a mistake undoes every row. New dishes are drafts. A row that is missing in the file changes nothing: an import never deletes |

### Check of the stock of choices

Every 5 minutes, for at most 50 orders per turn, those that changed last first. Per order, under the order's lock, it compares what should be held or used (state of the order and `ORDER_STEPS`) with the reservations that have that order line and choice as `external_id`. A difference is repaired with the three steps of P02 and nothing else. If a repair fails, or a reservation belongs to no order, staff get one alert per order.

### Price history

Medusa's own price screen, `save-dish`, offers, restoring and the import all end in `price_change`: through the hooks of P02 or its `writePriceChange`. A price that came in another way is found by P02's hourly job `check-prices`.

### Telling the rest of the shop

`subscribers/catalogue/changed.ts` turns Medusa's events for products, variants, categories, tags, stock and price lists, and those of our own workflows, into one `shop.dish.changed` with the ids. A changed term, group or shared choice names every dish that uses it; a dish also names its packages.

## Dashboard

| Page | For | Holds |
| --- | --- | --- |
| Beschikbaarheid | Staff | What is off with person and time, search, the three buttons, reminder |
| Keuzes | Owner | Groups with number of dishes; editor with answers, order, condition, allergens, ingredient; which dishes use it |
| Pakketten | Owner | List in its order; editor with dishes, amounts, rule and the price at once |
| Aanbiedingen | Owner | Running, planned and past offers; new, change, stop; the "was" price |
| Kenmerken | Owner | Allergens, ingredients and diets: name, address, text, drawing, place, number of dishes; joining two that mean the same |

| Widget | Zone |
| --- | --- |
| Actions above the list: new dish, order, import, export | `product.list.before` |
| Prijs en btw, Voorraad en beschikbaarheid, Tonen, Voorbestelling | `product.details.side.before` |
| Foto's, Keuzes, Kenmerken, Extra's, Teksten, Google, Versies | `product.details.after` |
| Category details | `product_category.details.side.before` |

Every form keeps what was typed when saving fails, shows the mistake at its field, and never uses red: mistakes use the tone "orange" of Medusa's components. Medusa's own sections that our dishes do not use (media with upload, options, variants, sales channels, shipping profile) are named in a list for the layouts of P03, which hides them. A package shows Medusa's product page too, with a link to its own editor.

## Limits and faults

| What | Handling |
| --- | --- |
| Payload gives no answer in the photo window | "Foto's zijn nu niet bereikbaar"; the rest of the dish can be saved |
| Search in a long list | At most 10 results at Beschikbaarheid as today, pages of 20 elsewhere |
| A job turn runs twice | `job_run` refuses the second; every job gives the same result twice |
| A choice group is changed while people order | The cart checks again at every step and at ordering (P02) |
| An alert for a dish without a VAT rate, a preorder without stock, or sold below stock | Raised by this part with `raiseAlert` of P04, once per dish until it is put right. P17 has the text for Telegram |

## Own code, and why

| Own code | Searched | Why not ready |
| --- | --- | --- |
| Choice group editor | Medusa's Product Builder guide; npm "medusa product options", "configurator" (research.md) | The guide has required text fields only |
| Package editor | Bundled Products guide; medusa-bundled-products (2 stars) | One rule instead of four |
| Terms | Medusa's tags, types and collections | No address, text, drawing or place, and one list for everything |
| Versions, copy | Medusa's docs and core flows | None |
| Import with preview | Medusa's import | See "Import" |
| Off until tomorrow | Restock guide, stock settings | No end time |
| Offers page | Medusa's price list screens | They work, but know no "was" price, overlap or price history, and admin-api.md closes writing there |

## Constraints this part must show

| Constraint | Where |
| --- | --- |
| C1, C34 | "Where each field lives": every field of the inventory has a place. Packages with all four rules, groups with conditions, offers, preorder and deposit are built although they are not used today |
| C2 to C5, C25 | "What is used first", "Dashboard" |
| C6, C7, C37 | Tests stand in the tasks and are not run |
| C14 | One workflow for dashboard and Telegram |
| C27 | Dutch, no red |

## Contract points this part relies on

Reported to the lead. A task that needs one starts when the contract has it.

1. Fields that data-model.md lacks: on `dish_details` a switch `available`, position, linked extras, search title and description; on `package_details` position, search title and description; who and when for `choice` and `dish_choice`; on categories the kind, photo, search title and description; short text in `subtitle`.
2. Actions for changing the catalogue in `StaffAction`, and the addresses `/dishes`, `/terms`, `/catalogue-order` and `/versions/:id/restore`.
3. The page Kenmerken in admin-api.md.
4. Whether unchecked allergens refuse publishing (workflows.md) or ask (FR-003).
5. `replace-photo` is made in P06, because the change starts in Payload; the plan of P02 names P10.
6. `json-2-csv` in research.md, section 5.
