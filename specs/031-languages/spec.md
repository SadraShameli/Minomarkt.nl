# P31 Languages

This file repeats no rule. Where it is shorter than the overall spec, the overall spec counts.

## What it does

**For customers:** the whole shop in Dutch, English, German, Turkish, Arabic, Persian, Polish and Ukrainian: site, cart, checkout, account, order page, receipts and every mail (C79). Arabic is plain modern standard Arabic, from right to left.

**For staff:** nothing changes. The dashboard, Telegram, the mails to the shop, the kitchen receipt and the content admin stay Dutch. Staff see the language of an order, so they know in which language to call.

**For the owner:** Dutch stays the source. A text without a translation shows Dutch, never a key and never an empty place.

## Which languages

The owner wants the languages that are really used a lot in the Netherlands for such a shop and its place.

| Language  | Why                                                                                     |
| --------- | --------------------------------------------------------------------------------------- |
| Dutch     | The source                                                                              |
| English   | Everybody who reads none of the others                                                  |
| German    | Germans are the largest foreign group of overnight guests, 19% (KHN, hotel study)       |
| Turkish   | 2,582 people of Turkish origin in the municipality of Alkmaar                           |
| Arabic    | 2,223 of Moroccan and 1,111 of Syrian origin. One plain modern standard Arabic for both |
| Persian   | The owner asked for it (27 December 2026)                                               |
| Polish    | 810 of Polish origin                                                                    |
| Ukrainian | 844 of Ukrainian origin                                                                 |

The figures by origin are of 2025, from allecijfers.nl on data of CBS. Russian is left out for now: no figure was found for it. A browser in Russian gets its next language, or Dutch.

**Adding a language** is its code and its line in `packages/shared/src/values/locale.ts`, its words in `address-words.ts`, a migration of `local_address`, its names of days and months in `date-words.ts`, its folder of texts in the site and in the mails, a migration of Payload, its list in `workflows/search/search-lists.ts`, and a new script in `migration-scripts/` that runs `shop-languages.ts` again. The type check names every place that is missing. **Removing one** is the same backwards; its code in a stored order then reads as Dutch.

## Followed

sadra.nl, folder `src/lib/i18n` and `src/app/[locale]`. The same names in our spelling:

| Here, in `apps/web/src/lib/i18n/`                                                                                              | sadra.nl                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `packages/shared/src/values/locale.ts`                                                                                         | `Locale.ts`, `localeName.ts`                                               |
| `request.ts`, `request-locale.ts`, `navigation.ts`, `app-config.d.ts`                                                          | the same names                                                             |
| `packages/shared/src/locale-path.ts`, `switch-language.ts`, `document-locale.ts`, `locale-header.ts` | `localePath.ts`, `languageSwitchUrl.ts` and so on                          |
| `messages/<locale>/<part>.ts`, `packages/shared/src/translated.ts`, `message-parts.ts`                                         | `messages/<locale>/<part>.ts`, `messages/Translated.ts`, `messageScope.ts` |
| `components/frame/language-picker.tsx`                                                                                         | `LanguagePicker.tsx`                                                       |
| `tests/lib/i18n/messages.test.ts`                                                                                              | `messages.test.ts`                                                         |

| Difference                                                                       | Reason                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `proxy.ts` chooses the language itself, in `lib/i18n/choose-locale.ts`           | next-intl's middleware makes its answer from the headers that came in, so our nonce and the removed headers are lost, and it takes the slash from the end of a redirect (read in `middleware.js` and `shared/utils.js`) |
| `request.ts` finds the language of a Server Action and a route handler by itself | At sadra.nl each action passes it on. Here pages and actions share the same readers of Medusa and Payload                                                                                                               |
| No `generateStaticParams` yet                                                    | A build has no Medusa and no database. The addresses are ready for it: see [How a language reaches the code](#how-a-language-reaches-the-code)                                                                          |
| The list of languages stands in `packages/shared`                                | Medusa and the mails need it too                                                                                                                                                                                        |
| Dutch is the default and the source of the types                                 | sadra.nl has English                                                                                                                                                                                                    |
| The language picker is a list of links in the browser's own `popover`            | sadra.nl has the menu of shadcn. Here that was 19 kB on every page, for this one list                                                                                                                                   |

## Decisions

### Addresses

- Dutch addresses have Dutch words and no prefix (C86). Every other language has its code and its own words: `/pl/kategoria/dania/`, `/en/cookie-policy/`, `/de/kontakt/` (C84). The home page is `/en`, without a slash. How that works: [The words in an address](#the-words-in-an-address).
- `/nl/...` goes to the address without `/nl` (307) and remembers Dutch.
- The codes of all languages are taken: no page of Payload gets one as its first part.
- Without a prefix, and never in a language (`hasLanguage` in `packages/shared/src/locale-path.ts`, so `localizedPath` and `Link` leave them alone): `/api`, `/internal`, `/admin`, `/staff`, `/mail`, `/voorbeeld`, `/menu-scherm`, `/menu-bestanden`, `/feed`, `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/monitoring`. With a prefix they do not exist, and below them opens only what has a route: `[locale]` would take `/staff/cart/` for a page in the language "staff".
- `proxy.ts` takes the prefix off first and makes the fixed words Dutch. All its rules look at that address, and an address with another slash or capitals gets the prefix and the words back.
- Every page names its own address as canonical, all languages with `hreflang`, and Dutch as `x-default`. A page of Payload, an article, a topic, a dish, a package, a category or a tag without a translated name is not offered to Google in that language: its canonical is the Dutch address, that language is not among its `hreflang`, and it is not in the sitemap for that language. Translated means that the name is saved in that language, also when it is the same word, as with Kapsalon: `titleLanguages` of Medusa, `server/content/title-languages.ts` for Payload. The page with all packages has every language as long as it shows the standard title.
- The name, address and `@id` of the shop, the restaurant and the site are the same in the structured data of every language, because they are one shop. Its pages have the address of the language.
- A town in a sentence is a text of its own (`findability.town`), because Ukrainian, Turkish, Arabic and Persian change or write it: в Алкмарі, Alkmaar’da, في ألكمار. Another town is shown as it is written in the settings.

### The words in an address

**One language in every address** (C84), also in a private one: `/pl/kasa/zamowienie-przyjete/3342/`, `/fa/checkout/order-received/3342/`. German, English, Turkish and Polish have their own words, in plain letters as people type them: ü is ue in German, ł is l, ş is s. Arabic, Persian and Ukrainian use the English words, because their own letters become a row of % signs when somebody shares the address.

| Word                                                                                | Where it stands                                                                                                                                                 |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Of the fixed folders and pages, also the usual pages of Payload such as `/contact/` | One table in the code: `packages/shared/src/address-words.ts`. Only `splitLocale`, `localizedPath` and `explicitLocalePath` use it, so Medusa and the mails too |
| Of another page, and of an article                                                  | The field "Adres" in Payload, per language. Empty: the Dutch one, or the word of the table                                                                      |
| Of a dish, package, category, tag, allergen, ingredient and diet                    | The table `local_address` of Medusa's module `dish`, with "Webadres in andere talen" in the dashboard. Without a row: the Dutch one                             |

- **The code speaks Dutch addresses.** `address` of a dish, category or term is the Dutch word and stays the identity: in the filters, the cart, saved dishes, measuring, Algolia and Google Merchant. `localAddress` beside it is the word in the language that was asked, and only `routes.dish(dish)` and the others like it use it. They take the item, not a text, so the type check finds a link without its word.
- **The Dutch word is also the word inside** (C86): the values in `routes.ts` and the folders below `app/[locale]/` are Dutch, such as `gerecht`, `categorie` and `winkelmandje`. Names of functions and types stay English. `TermKind` keeps `allergen` and `diet`, because they are stored; `routes` of the site gives them their folder.
- **Inside the site** the fixed words are the Dutch ones and the word of a dish is that of the language: `/pl/danie/frytki/` is `/pl/gerecht/frytki/`. A browser knows only the fixed table, so `usePathname` gives the same on both sides. A page finds its dish only by the word of its language.
- **A wrong word is no address** (C87): behind a prefix a Dutch word or the word of another language gives the normal 404 page in the language of the prefix, for reading and for sending. `/pl/cart/`, `/de/dish/x/` and `/fa/producten/` do not exist. The proxy knows it for the fixed words from the table (`isInOneLanguage`), and for a dish, category or page from the address book it has in memory. Only the spelling of a right address is put right in one step: the slash at the end and capitals.
- **One word belongs to one thing per folder, over all languages together.** "Salata" is a salad in Turkish and lettuce in Polish: with one each, the language menu would open the wrong page. Saving a word of another is refused, in Medusa and in Payload, and Dutch addresses count too. Not checked: the Dutch address of a category and the name of a tag, which staff change on Medusa's own screens; there the Dutch one wins.
- **A word is saved, never made from the name**, so correcting a name changes no address. There is one word per thing and language: a word that is replaced answers 404, as in Dutch (C88).
- The pages with a fixed place (home, cart, account, checkout, the list of articles) can have no word of their own in Payload.
- Filters behind the question mark stay Dutch, such as `onderwerp`: they are names and values, and they survive a change of language.
- The language menu links straight to the page in the other language, without a redirect. A page names its address in every language itself, for Google (`hreflang`); the menu reads it there as soon as a link is reached, and adds the filters and the key of an order. A page without such a list, as the cart, has fixed words only. Before the scripts are ready, a page with a word of its own (a dish, an article) links to the home page of that language.
- Google Analytics gets the Dutch name of a dish and a package in every language (`googleName`), so one dish is one line in the reports, also beside `purchase`, which the server sends with the Dutch name.
- The shop knows no address of the shop before this one, neither in the code nor as data (C88). Only the link to stop messages in an old mail works, because the law asks it.
- Google sends people back to `/account/google/` without a prefix, the address that is known there. Mollie gets the address in the language of the order.
- A link in the text of a category is a Dutch address in every language; `readMenu` gives it the word of the language.
- An address that staff type by hand in Payload gets the word of the page, article, dish or category by itself, and so does the link to a dish that "order again" could not add. A page typed by hand in Medusa (the button of a dish, the text of a category) gets only the words of the table: type there the address of a dish or category, or of a page of the table.

### Which language a visitor gets

1. The prefix in the address.
2. For an address without a prefix: the cookie `mino_language`, then the languages of the browser, then Dutch. When that is not Dutch, the visitor goes once (307) to the same address in that language.

Step 2 is only for a person who opens a page. It never happens to a search robot, a page loaded ahead, a Server Action or another request that is not for a page, and never at a private address, such as an order page or a link in a mail: that address already says its language.

The cookie is written only when the choice differs from what the browser asks for, so most visitors have none. It is functional: the visitor asked for it.

The language menu stands in the header, in the phone menu and in the footer. It names each language in that language, without flags. It opens the same page with the same filters. The links work without scripts. In the header it is a list of links in the browser's own `popover`: Tab goes through it, Escape and a press beside it close it. CSS anchors keep it under its button; a browser without them gets the place measured when it opens.

### How a language reaches the code

The proxy decides once, from the address, and shows the page below `app/[locale]/`: `/winkelmandje/` is `/nl/winkelmandje/` inside, without a visitor seeing it. From there on **the address is the only source**. No page, layout or shared part reads a header or a cookie to learn the language, so a page can be made once and kept.

| Where                                                                             | From                                                                                              | How                                                                                                                                    |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Page, layout, `generateMetadata`, every Server Component and the readers they use | The part `[locale]` of the address                                                                | `getLocale()`, `getTranslations()` or `useTranslations()`. `lib/i18n/request.ts` asks `locale()` of `next/root-params`, as in sadra.nl |
| Client Component                                                                  | The provider in `components/frame/page-base.tsx`                                                  | `useLocale()`, `useTranslations()`                                                                                                     |
| Browser code outside React                                                        | `<html lang>`                                                                                     | `documentLocale()`                                                                                                                     |
| Server Action                                                                     | The header `x-next-intl-locale`, which the proxy writes from the address of the page that sent it | The same `getLocale()`. Next.js has no root parameters in an action, so `request.ts` asks `requestLocale()` there                      |
| Route handler below `[locale]`, such as the link in a mail and the receipt        | The same header                                                                                   | The same                                                                                                                               |
| Route handler without a language, such as `/api/menu/dishes/`                     | The same header, sent by our own script with `documentLocale()`. Without a known language: Dutch  | The same                                                                                                                               |
| The page that is not there (404)                                                  | The proxy shows `/<locale>/~/`, so also the address                                               | `getLocale()`                                                                                                                          |
| `global-error.tsx`                                                                | The page that broke, or Dutch before a page stood                                                 | `pageFaults()`: `HoldFaults` in `page-base.tsx` puts the texts of the page there                                                       |
| `/voorbeeld/<locale>/<collection>/<id>/`, the preview of a page in Payload        | The part `[locale]`, which Payload fills with the language of the form                            | `getLocale()`                                                                                                                          |
| `/menu-scherm/<locale>/<design>`, a screen of a menu design                       | The part `[locale]`, which always stands there                                                    | `getLocale()`, as in a page                                                                                                            |
| `/admin`                                                                          | None: it does not stand below `[locale]`                                                          | Dutch                                                                                                                                  |

The header from outside is thrown away for every address that has a language. `request.test.ts` guards that no other file reads it.

What still makes every page anew is `await connection()` in the layouts and the parts of one visitor, not the language. That belongs to the work on speed.

### Texts

| Kind                                                                       | Where                                                                      | Who corrects it                                |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------- |
| Buttons, labels, notices, refusals, titles                                 | `apps/web/src/lib/i18n/messages/<locale>/<part>.ts`                        | A change in the code                           |
| Mails and SMS                                                              | `packages/emails/src/texts/<locale>/<part>.ts`                             | A change in the code                           |
| Pages, articles, questions, menus, footer, search texts, alternative texts | Payload's own localization, per field, with Dutch as fallback              | The owner: the language menu of Payload's page |
| Dishes, categories, packages, choices, terms, tags                         | Medusa's own Translation Module                                            | The owner: Settings, Translations in Medusa    |
| Legal pages                                                                | Payload. The translated page starts with a line that the Dutch text counts | The owner                                      |

- One file per part per language, so two people never change the same file. Every file exists and is registered; a part that is not done yet is empty in all languages, so nobody has to change an index.
- Keys are typed from the Dutch file, so a missing or extra key does not pass the type check. `messages.test.ts` refuses the same, and also an empty text, another name or tag than in Dutch, and a plural without a form its language has. So a key never reaches a visitor, and nothing is merged at run time. Texts of Payload and Medusa can be missing; those show Dutch.
- The browser gets the texts of the frame and of the part on the page, never all.
- The site reads compiled texts: `compiled-messages.ts` compiles a language at its first use, so the browser needs no reader for ICU. No compiled copy stands in the repository. A text goes through `t()`; only one without a value or a tag may be read from `getMessages()` or `useMessages()` itself.
- Translations are first written by the builders in this repository, without a paid service. Texts of Payload and Medusa are first written by a throwaway script next to the data move, from a list that a person can read, and never over a text that is already there.
- Names stay: Kapsalon, Döner, Dürüm, Mino Grill & Toast. "Mino Punten" is Mino Points, Mino Punkte, Mino Puan, نقاط Mino, امتیاز Mino, punkty Mino and бали Mino. A dish is described the way a restaurant in that language does. The tone is that of a friendly shop: "je" in Dutch, "sen" in Turkish, "du" in German, the plain imperative without "Pan" or "Pani" in Polish, "شما" in Persian, "ви" in small letters in Ukrainian because "ти" is rude to a customer there, and the plain masculine singular in Arabic.
- A mail keeps no text of its own: it stores its values and its language, and is written when it is sent.

### Payload

- `localization` with the languages, `nl` first, `fallback: true`.
- Only fields with words for visitors are `localized`, and the address of a page and an article. Blocks and rows themselves are not, so a page has the same parts in every language and only its words differ. The address of a topic, links, switches and photos are not.
- The migration copies today's words to Dutch before it drops the old columns, also in the versions.
- What writes to Payload's tables by itself, such as a script of the data move, writes the words to the tables that end in `_locales`, with `nl`. Payload's own functions do that by themselves.
- The site always asks with a language. Its cache has the language in its name. The address book and the sitemap ask in Dutch, and get the addresses of all languages with it.

### Medusa: dishes

Medusa 2.25.5 has the Translation Module (`@medusajs/medusa/translation`): a table with the translation per record, language and field, a screen in the dashboard, and `query.graph(..., { locale })` that puts it in and leaves Dutch where there is none. Our own models take part with `.translatable()`.

- Decided at once, because the module saves the list of fields the first time it starts and never adds to it: product `title`, `subtitle`, `description`; category `name`, `description`; tag `value`; `choice_group` `title`, `help_text`; `choice` `label`, `short_text`; `dish_choice` `label` (the own name of a choice at one dish; `dish_choice_group` has no words); `dish_details` `usage_text`, `mail_note`, `related_title`, `related_text`, `related_button`, `search_title`, `search_description`; `package_details` `subtitle`, `search_title`, `search_description`; `dish_term` `name`, `description`. `staff_name` never.
- The site's rows are read in Dutch and get their words afterwards (`workflows/menu/in-language.ts`). What the shop recognises by a Dutch word is decided before that: the address of a tag, `isSize`, `textIsIngredients` and `descriptionIsIngredients`.
- The Google texts of a category and its short name on the home page stand in Medusa's `metadata`, which the module cannot translate. Another language uses the translated name, and the page its own standard text.
- The module cannot hold an address: `handle` is not a field it translates, its settings refuse it, and it leaves unknown fields out when it reads. So addresses have a table of their own.
- `migration-scripts/shop-languages.ts` gives the shop its languages. A saved translation counts as a changed dish, so the site and the search lists follow.
- `Menu` is asked with `?locale=`, which Medusa's own middleware reads into `request.locale`.
- **Medusa's own `locale` of a cart and an order is never set.** With it, Medusa writes the translated name over the name of the line, and the kitchen, Telegram and the reports get Arabic or Ukrainian names (read in `add-to-cart.js` and `create-order.js`).
- The names in a refusal are changed at the edge, in `answerWithCart` and `answerError` (`workflows/menu/problem-in-language.ts`): the workflows stay Dutch.
- The name of a line stays Dutch. `place-order` keeps next to it the name and choices as the customer read them, in that language. They stand in `LineNotes.words`, and `workflows/orders/read/as-customer-read.ts` puts them in for the order page, the receipt and the mails; a line that staff add later is translated when it is read. The kept receipt stays Dutch, and so do staff and the kitchen.
- Search: the dishes and pages get one list per language at Algolia, made from the translations. `GET /store/shop/settings` answers `search.listName` for the language that asks, and the Dutch list as long as another one is not made yet. Medusa's own search on PostgreSQL stays Dutch and is only used when Algolia is silent.

### Language of an order

| Where                   | Field                                                                                                      | Without it |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- | ---------- |
| Cart                    | `CartNotes.language`, written by `place-order`                                                             | `nl`       |
| Order                   | `order_record.language`                                                                                    | `nl`       |
| Customer                | `customer_profile.language`, the last one signed in with                                                   | `nl`       |
| Mail or SMS that waits  | `language` in its saved content                                                                            | `nl`       |
| Stock alert             | `stock_alert.language`, the page where it was asked last                                                   | `nl`       |
| Question about own data | `privacy_request.language`; it outlives the account                                                        | `nl`       |
| Form                    | `form_request.language`. The confirmation of a newsletter signup takes it from there, or from the customer | `nl`       |

- The site tells Medusa the language of the visitor in one header, `x-medusa-locale`. A route reads it with `languageOf(request)`.
- The language at the press on the order button counts, not the one at the first dish: `place-order` writes it in the notes of the cart, and `finish-order` takes it from there, also when it is repaired later.
- `queue-message` chooses once: the language it is given, else that of the order, the customer or the question about own data it belongs to, else Dutch. What a visitor asks on a page (a link to sign in, a new password, a form, a stock alert) is answered in the language of that page. A message to the shop or to staff is always Dutch. A job that sends later uses what was saved.
- Links in a mail open the page in the language of that mail. Photos and letters have no language.
- An order that staff enter by hand gets the language of the customer, and Dutch for a guest.
- Brevo sends the confirmation of a newsletter signup from its own templates, one per language, with the Dutch one as fallback. `newsletter template` makes and updates all of them. The newsletter itself is written in Brevo, in Dutch.
- A PDF receipt is in the language of the order, with the Dutch word for the VAT rows next to it. What the printer in the shop prints is Dutch, and so is every receipt that staff open or download.
- Next to the translation stands the Dutch word for what the law asks: the name of the document, the total, the VAT rows, the deposit, the VAT numbers and KvK. No amount and no number changes. `packages/print/tests/texts.test.ts` guards it.
- The render service has only Liberation, which carries Polish, Turkish and Ukrainian but no Arabic or Persian. Baloo Bhaijaan 2 therefore stands inside the page of a receipt (`dist/letters.css`, made by `make-files`). Another font in its image would change the look of every Dutch PDF.
- Mollie's page and its card fields get the language of the order: Dutch, English, German, Turkish and Polish. Mollie has no Arabic, Persian or Ukrainian: those get its English page, and our own words under a card field (`packages/shared/src/mollie-locale.ts`).

### Dates, numbers and amounts

- `format.ts` and `amounts.ts` take a language and are Dutch without one, so staff screens do not change.
- An amount has the sign in front and no space in every language, as on the paper menu: "€16,00", in English "€16.00".
- Arabic uses the digits 0 to 9, as in Morocco (`ar-MA`), and an amount is kept together from left to right.
- Persian uses the same digits and the Gregorian calendar (`fa-IR-u-ca-gregory-nu-latn`): without that, a browser shows the Iranian year.
- Times are 24 hours in every language. A date is a day in Europe/Amsterdam.
- The names of months and days are own words, in `packages/shared/src/date-words.ts`: date-fns only has whole languages, and those of all eight would be 17 kB on every page. Not the names of the browser (`Intl`): two engines write some differently, so the server and the browser would show another text.
- A word is never put in capitals or cut by code: Turkish has İ and ı, and Arabic has no capitals. A plural is always ICU, never "s" behind a word: Polish and Ukrainian have four forms, Arabic six. Inside it stands `{count}`, never `#`, which some browsers write with other digits in Arabic.

### Right to left

- `<html dir="rtl">` for Arabic and Persian, and Base UI's direction provider.
- A text that a person typed keeps its own direction, also between Dutch words: `<bdi>` around a name, `dir="auto"` on a note and on every text field, and `isolated` where there is only text, such as Telegram, a sentence in a mail and a list of names. A field for an email address or a phone number stays from left to right. Medusa's own lists and forms are not changed.
- The whole site has only logical classes already, because a class with `ps-` never replaces one with `pl-` in a part that is reused: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `rounded-s-`, `border-e`.
- Arrows that mean forward or back mirror (`rtl:-scale-x-100`). Not mirrored: the drawings, photos, logos, a tick, the magnifier, the arrow that opens another site, and the hands of a clock.
- Phone numbers, email addresses, order numbers and postcodes are `dir="ltr"`.
- No letter-spacing in Arabic: it breaks the joined letters.

### Letters

Gabarito has the Latin, Polish and Turkish letters and no Cyrillic or Arabic ones. Rubik carries Ukrainian, and Baloo Bhaijaan 2 Arabic and Persian (the owner's choice between eight fonts, 27 December 2026), both under the same free licence and as round as Gabarito. A page loads ahead the letters of its own language, beside the Latin ones that prices and names need everywhere. The others come only when a page shows one.

### Not translated, and why

| What                      | Advice                                                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feed, `/llms.txt`         | Dutch: one source for machines. `/llms.txt` names the other languages                                                                                      |
| `manifest.ts`             | The name of the shop; it has no other words that a visitor reads                                                                                           |
| Reviews, notes and names  | As the customer wrote them                                                                                                                                 |
| Structured data           | In the language of the page                                                                                                                                |

## Inventory

Counted on 27 December 2026. "Texts" is a count by pattern in the code, so about.

| Where                                                                           | Files | Texts                |
| ------------------------------------------------------------------------------- | ----- | -------------------- |
| Pages: 33 `page.tsx` and 28 `route.ts` in `apps/web/src/app`                    | 34    | 90                   |
| Header, footer, phone menu, order bar (`components/frame`)                      | 8     | 24                   |
| Other shared parts (`components`), with 69 names of drawings that nobody hears  | 25    | 45                   |
| Refusals: 77 codes of `ShopProblem` (`components/problem-text`)                 | 4     | 82                   |
| Cookie notice and cookie list (`features/consent`)                              | 5     | 124                  |
| Account and login (`features/account`)                                          | 51    | 281                  |
| Menu and filters (`features/menu`), dish and package (`features/dish`), reviews | 55    | 182                  |
| Search (`features/search`)                                                      | 13    | 34                   |
| Cart (`features/cart`), order again                                             | 18    | 73                   |
| Checkout (`features/checkout`), pickup status                                   | 15    | 42                   |
| Paying and order page (`features/order`), receipt                               | 18    | 143                  |
| Forms (`features/requests`), link notices                                       | 3     | 34                   |
| Page designs (`views`), with 404, password and error pages                      | 25    | 60                   |
| Metadata and structured data (`features/findability`)                           | 5     | 28                   |
| Words of Payload: 275 fields in 95 tables, versions included                    |       | live data            |
| Words of Medusa: 9 kinds of record                                              |       | live data            |
| Mails to customers: 41 kinds                                                    | 11    | 405 with staff mails |
| SMS: 5 kinds, switched off (C45)                                                | 1     | with the mails       |
| Shared words of the mails (`packages/emails/src/layout`, `lib`)                 | 13    | 278                  |
| Receipt (`packages/print/src/receipt`)                                          | 1     | 55                   |
| Dates, numbers, amounts, first letters                                          | 80    |                      |
| Classes with left or right in the site                                          | 148   | 480                  |

Menu TV and the six designs have the parts `menuBoard`, `menuSheets` and `menuStarts`: [P24](../024-menu-designs/spec.md#languages). The dashboard, Telegram and `components/ui` have no texts for customers, except the accessible names in `components/ui` (6 files, 10 texts).

## Scenarios

1. **Given** a Dutch address, **When** a robot opens it, **Then** it gets the Dutch page at once, whatever language it asks for.
2. **Given** a phone in Polish, **When** its owner opens the shop for the first time, **Then** the same page opens in Polish, and the back button does not trap them.
3. **Given** that visitor chose Dutch, **When** they come back, **Then** they get Dutch.
4. **Given** a cart that was filled in Dutch, **When** the customer changes to Turkish and orders, **Then** the order, its page, its mails and its receipt are Turkish and the kitchen receipt is Dutch.
5. **Given** a Ukrainian order, **When** a job sends the reminder on another day, **Then** the reminder is Ukrainian.
6. **Given** an order from before this part, **When** a mail goes out, **Then** it is Dutch.
7. **Given** a dish without an Arabic description, **When** the Arabic page opens, **Then** the Dutch description stands there and nothing else breaks.
8. **Given** a refusal, **When** the visitor reads Arabic, **Then** the sentence is Arabic, with amounts and times in their right order.
9. **Given** a link to sign in that was asked on an English page, **When** it is opened, **Then** mail and page are English.
10. **Given** a private order page under `/uk/`, **When** it is opened, **Then** its address goes to no measuring service, as in Dutch.
11. **Given** a visitor without scripts, **When** they use the language links in the footer, **Then** the language changes and stays.

## Edge cases

- `/en/api/...`, `/en/internal/...`, `/en/admin`: they do not exist.
- `/EN/cart/`: one step to `/en/cart/`.
- `/en/` goes to `/en`.
- A cookie with an unknown language: as if there is none.
- Two tabs in two languages: each tab keeps its own; the order gets the language of the tab that ordered.
- `/pl/cart/`, `/pl/warenkorb/`, `/nl/koszyk/`: they do not exist. `/cart/` without a prefix does not exist either.
- `/koszyk/` without a prefix: it does not exist, because without a prefix an address is Dutch.
- The address book is not there yet: the fixed words are checked all the same, and a dish opens only at its word in that language.
- A language is ever removed: its code stays readable in stored orders and counts as Dutch in new mails.

## Own code, and why

| Own code                             | Searched                                | Why not ready                                                                                                                           |
| ------------------------------------ | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `choose-locale.ts`                   | next-intl's middleware                  | See the differences above                                                                                                               |
| `message-parts.ts`                   | next-intl's own splitting of texts      | Still marked as experimental; sadra.nl picks parts as well                                                                              |
| `compiled-messages.ts`               | next-intl's own `precompile`            | It compiles only JSON and PO files. Ours stay in TypeScript, so next-intl's own compiler runs on them once per language                 |
| `navigation.ts`, `use-navigation.ts` | next-intl's navigation with `pathnames` | It wants every route with its parameters in the browser, and Medusa and the mails cannot use it. Ours is `localizedPath` around Next.js |
| `address-words.ts`, `local_address`  | next-intl, Medusa's Translation Module  | See [The words in an address](#the-words-in-an-address)                                                                                 |
| `texts/` in the mails                | react-email's guide with use-intl       | That is what it uses: `createTranslator` of use-intl                                                                                    |

## Building: the parts of stage 2

**Nothing of this goes live before part 8.** Google is offered every language from now on, while most words are still Dutch.

Stage 1 made the addresses, the language of a request, the message files, the switcher, the letters, the fields of Payload with their migration, and the language on order, customer and message. Header, footer, cookie notice, and the three mails with a link to sign in with the page behind it are done in all languages: the example to follow. Of that page only the form to sign in, which it shows after a dead link, and the sentence about added orders wait for part 6.

Eight parts that can be built side by side. Nobody touches an `index.ts` of the messages: all files exist. A part that needs a new word for everybody puts it in `common`.

**Finished**, for every part: no visible Dutch in its files outside `messages/nl` and `texts/nl`; all eight languages written, natural and short; dates, numbers and amounts with the language; plurals in ICU; arrows that mirror; `PartMessages` around its client parts, so the browser gets no more than it needs; its tests in the list below written; and the old Dutch constants gone.

| Part                              | Files                                                                                                                                                                                                                                                 | Message files                                                                                                            | Also                                                                                                                                                                                                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Dishes in Medusa               | `apps/medusa/src`: the module in `modules/index.ts`, `.translatable()` in `modules/{choices,dish,packages}/models`, `workflows/menu`, `workflows/cart-reading`, `workflows/place`, `search`, `modules/algolia`                                        | none; a list with the words of every dish, category, choice and term per language, and the script that puts them in once | The name as the customer read it, next to every line of an order (`LineNotes`, with a start value). Rights for the screen Translations. The language of a cart answer from `languageOf(request)`                             |
| 2. Menu and dish on the site      | `features/menu`, `features/dish`, `features/reviews`, `components/page`, `components/drawings`, `components/ui`, `components/photo`                                                                                                                   | `menu`, `dish`, `common`                                                                                                 | First letters: `lib/dutch.ts`, `lib/unbroken.ts`, `title-measure.ts` work for Dutch only                                                                                                                                     |
| 3. Cart and checkout              | `features/cart`, `features/order-again`, `features/checkout`, `features/pickup-status`, `components/problem-text/{cart,checkout}.ts` , `components/messages`, `lib/cart-period.ts`                                                                    | `cart`, `checkout`, `problems` for the cart and the checkout                                                             | All refusals of `ShopProblem` that a customer can get there, with amounts and times                                                                                                                                          |
| 4. Paying, order page and receipt | `features/order`, `features/receipt`, `packages/print/src/receipt`                                                                                                                                                                                    | `order`; texts of the receipt in `packages/print/src/texts/<locale>.ts`                                                  | Names of the states. The language of Mollie's own page. The PDF in the language of the order, from right to left for Arabic; the thermal receipt stays Dutch                                                                 |
| 5. Mails and SMS of an order      | `packages/emails/src/messages/{orders,payments,receipts,review-request,sms}`, `layout/{order,order-mail,receipt-mail,blocks}.tsx`, `lib/{order-texts,order-content,dutch,sms-text}.ts`                                                                | `order`, `orders`, `payments`, `receipts`, `review`, `sms` in `packages/emails/src/texts`                                | `pageOnSite` for every link to a page. Paddings on both sides. The mails load `gabarito-latin` only: ş, ğ, ł and ś fall back to Arial inside a word, so they need the extended file as well                                  |
| 6. Account and signing in         | `features/account`, `components/problem-text/account.ts`, `packages/emails/src/messages/{account,privacy,stock-alert}`                                                                                                                                | `account`, `signIn`, `problems` for the account; `account`, `privacy`, `stock` in the mails                              | `NOT_ASKED` and `validityText` leave the mails to customers. The file with the own data                                                                                                                                      |
| 7. Pages, forms and search        | `views`, `blocks`, `features/requests`, `features/link-notice`, `features/search`, `features/consent/{services,cookie-table}`, the pages under `app/[locale]`, `components/form-fields.tsx`, `packages/emails/src/messages/{form-receipt,newsletter}` | `pages`, `requests`, `search`, `consent`; `requests` in the mails                                                        | The words of Payload per language: a list and the script that puts them in once. The line on a legal page that Dutch counts. Preview in a language. Default texts in `content/utilities/{error-page,packages-page}-texts.ts` |
| 8. Being found, and the whole     | `features/findability`, `app/sitemap.ts`, `app/llms.txt`, `features/measuring/page-types.ts`, `features/addresses`, `tests/e2e/languages`                                                                                                             | `findability`                                                                                                            | A page without a translated title is not offered in that language. After the others: every screen in Arabic and on a phone of 320 pixels with the longest language                                                           |

Parts 3 and 6 both write `problems.ts`: 3 owns the group `shop`, 6 the group `account`.

## Tests

Written with the code, run only in the round (C53). "All" is every value of `LOCALES`, so a new language is tested by itself.

| Test                                                                                                                                                                                              | Languages                          | Where                                                                                                                                                                                                           | State             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| The same keys, names, tags and plural forms; every text can be written                                                                                                                            | All                                | `apps/web/tests/lib/i18n/messages.test.ts`, `packages/emails/tests/texts.test.ts`                                                                                                                               | Written           |
| Dates, numbers, percentages, amounts, lists of names                                                                                                                                              | All                                | `packages/shared/tests/{format,amounts}.test.ts`                                                                                                                                                                | Written           |
| Words of an address: both directions, one meaning each, plain letters; a word of a dish in every language, taken words, old words                                                                 | All                                | `packages/shared/tests/address-words.test.ts`, `apps/web/tests/features/addresses`, `apps/medusa/tests/workflows/catalogue/plan-local-addresses.test.ts`, `tests/integration/catalogue/local-addresses.test.ts` | Written           |
| Address with and without a prefix, slash, capitals, machine addresses, robots, cookie, private pages, actions                                                                                     | Per rule                           | `apps/web/tests/proxy.test.ts`, `packages/shared/tests/locale-path.test.ts`                                                                                                                                     | Written           |
| The language comes from the address in a page and from the header in an action and a handler                                                                                                      | Per rule                           | `apps/web/tests/lib/i18n/request.test.ts`                                                                                                                                                                       | Written           |
| Header, footer links, cookie notice                                                                                                                                                               | All                                | `apps/web/tests/components/frame/languages.test.tsx`                                                                                                                                                            | Written           |
| Mail with a link to sign in, and its page                                                                                                                                                         | All                                | `packages/emails/tests/messages/sign-in.test.ts`, `apps/web/tests/features/account/link`                                                                                                                        | Written           |
| Language of order, customer and waiting message; from before the languages is Dutch                                                                                                               | Per rule                           | `apps/medusa/tests/workflows/messages`, `tests/integration/account/sign-in-link.test.ts`                                                                                                                        | Written           |
| An address without a language opens no page; a file that is not there is a 404                                                                                                                    | Per rule                           | `apps/web/tests/proxy.test.ts`                                                                                                                                                                                  | Written           |
| A private order page keeps its key when the language changes                                                                                                                                      | `ar`                               | `apps/web/tests/features/order/kept-key.test.tsx`                                                                                                                                                               | Written           |
| Migration of Payload: every Dutch word is still there, also in the versions, up and down                                                                                                          | `nl`                               | `tests/integration/content/languages.test.ts`                                                                                                                                                                   | Written           |
| Every mail and SMS: no Dutch word of another language, right `lang` and `dir`, links in the language, no `{`                                                                                      | All                                | `packages/emails/tests/messages/order-languages.test.ts`; the others in `index.test.ts`                                                                                                                         | Part 5 written    |
| A mail that a job sends later: reminder, review request, stock alert, payment link                                                                                                                | `ar`, `pl`                         | `tests/integration/messages-base`                                                                                                                                                                               | Part 5            |
| PDF receipt, and the kitchen receipt that stays Dutch                                                                                                                                             | All                                | `packages/print/tests`, `tests/integration/printing`                                                                                                                                                            | Written           |
| Every state of an order on its page and in the account                                                                                                                                            | All                                | `apps/web/tests/features/order`                                                                                                                                                                                 | Written           |
| All codes of `ShopProblem` become a sentence, never a code                                                                                                                                        | All                                | `apps/web/tests/components/problem-text`                                                                                                                                                                        | Written           |
| Names of dishes: translated, partly translated, not translated; on the page, in the cart, in the order; staff see Dutch                                                                           | `nl`, `tr`, `ar`, `pl`             | `tests/integration/checkout/languages.test.ts`, `apps/medusa/tests/workflows/{menu,orders/read}`                                                                                                                | Written           |
| Sign in by link, by password, with Google, and back in the same language                                                                                                                          | `en`, `ar`                         | `tests/e2e/account/languages.spec.ts`, `apps/web/tests/app/[locale]/(site)/account`                                                                                                                             | Written           |
| Every address of a customer in [machine-addresses.md](../001-nextjs-shop/contracts/machine-addresses.md): status 200, right `lang` and `dir`, canonical, `hreflang`, no key and no Dutch sentence | All                                | `tests/e2e/languages/pages.spec.ts`                                                                                                                                                                             | Written           |
| The whole order from menu to receipt, with a change of language halfway                                                                                                                           | `tr`, `ar`, `uk`                   | `tests/e2e/languages/ordering.spec.ts`                                                                                                                                                                          | Written           |
| From right to left: header, phone menu, windows, carousel, cart, checkout, calendar, table of the receipt; nothing falls off the page                                                             | `ar`                               | `tests/e2e/languages/right-to-left.spec.ts`                                                                                                                                                                     | Written           |
| Longest words at 320 and 390 pixels: buttons, tabs, order bar, footer, cookie notice; no cut word and no scroll sideways                                                                          | `de`, `uk`, `pl`                   | `tests/e2e/languages/long-words.spec.ts`                                                                                                                                                                        | Written           |
| Without scripts: change the language in the footer, read the menu                                                                                                                                 | `en`, `ar`                         | `tests/e2e/languages/no-scripts.spec.ts`                                                                                                                                                                        | Written           |
| A page of one language never comes from the cache of another                                                                                                                                      | `nl`, `en`, `ar`                   | `tests/e2e/languages/cache.spec.ts`                                                                                                                                                                             | Written           |
| By people: somebody who speaks the language reads the main pages and one of each mail                                                                                                             | `en`, `de`, `tr`, `ar`, `pl`, `uk` | by hand                                                                                                                                                                                                         | Before the switch |
