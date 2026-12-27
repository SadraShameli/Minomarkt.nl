# P31 Languages

This file repeats no rule. Where it is shorter than the overall spec, the overall spec counts.

## What it does

**For customers:** the whole shop in Dutch, English, Turkish, Polish, Arabic and Russian: site, cart, checkout, account, order page, receipts and every mail (C78). Arabic is plain modern standard Arabic, from right to left.

**For staff:** nothing changes. The dashboard, Telegram, the mails to the shop, the kitchen receipt and the content admin stay Dutch. Staff see the language of an order, so they know in which language to call.

**For the owner:** Dutch stays the source. A text without a translation shows Dutch, never a key and never an empty place.

## Followed

sadra.nl, folder `src/lib/i18n` and `src/app/[locale]`. The same names in our spelling:

| Here, in `apps/web/src/lib/i18n/`                                                                                        | sadra.nl                                                                               |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `packages/shared/src/values/locale.ts`                                                                                   | `Locale.ts`, `localeName.ts`                                                           |
| `routing.ts`, `request.ts`, `navigation.ts`, `app-config.d.ts`                                                           | the same names                                                                         |
| `locale-path.ts`, `language-switch-url.ts`, `switch-language.ts`, `document-locale.ts`, `locale-header.ts`, `text-in.ts` | `localePath.ts`, `languageSwitchUrl.ts` and so on                                      |
| `messages/<locale>/<part>.ts`, `messages/translated.ts`, `message-parts.ts`                                              | `messages/<locale>/<part>.ts`, `messages/Translated.ts`, `messageScope.ts`             |
| `components/frame/language-picker.tsx`                                                                                   | `LanguagePicker.tsx`                                                                   |
| `tests/lib/i18n/messages.test.ts`                                                                                        | `messages.test.ts`                                                                     |

| Difference                                                                    | Reason                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `proxy.ts` chooses the language itself, in `lib/i18n/choose-locale.ts`         | next-intl's middleware makes its answer from the headers that came in, so our nonce and the removed headers are lost, and it takes the slash from the end of a redirect (read in `middleware.js` and `shared/utils.js`). Its routing settings are used |
| The language of a request comes from next-intl's header, not `next/root-params` | The shop works with Server Actions and route handlers, which have no root parameters. Every page is made per request anyway                                                                                                                                 |
| No `generateStaticParams`                                                     | A build has no Medusa and no database                                                                                                                                                                                                                     |
| The list of languages stands in `packages/shared`                             | Medusa and the mails need it too                                                                                                                                                                                                                          |
| Dutch is the default and the source of the types                              | sadra.nl has English                                                                                                                                                                                                                                      |

## Decisions

### Addresses

- Dutch addresses stay exactly as they are, without a prefix. Every other language has the same address behind its code: `/en/pakketten/`, `/ar/product/kapsalon/`. The words in an address stay Dutch, so there is one address book, one list of redirects and one name per dish. The home page is `/en`, without a slash.
- `/nl/...` goes to the address without `/nl` (307) and remembers Dutch. It is the link of the language menu.
- `en`, `tr`, `pl`, `ar`, `ru` and `nl` are taken: no page of Payload gets one as its first part.
- Without a prefix, and never in a language: `/api`, `/internal`, `/admin`, `/staff`, `/mail`, `/voorbeeld`, `/menu-scherm`, `/menu-bestanden`, `/feed`, `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/monitoring`. With a prefix they do not exist.
- `proxy.ts` takes the prefix off first. All its rules look at the Dutch address, and every redirect gets the prefix back.
- Every page names its own address as canonical, all six languages with `hreflang`, and Dutch as `x-default`. A page of Payload, a dish or an article without a translated title is not offered to Google in that language: its canonical is the Dutch address, and it is not in the sitemap for that language.

### Which language a visitor gets

1. The prefix in the address.
2. For an address without a prefix: the cookie `mino_language`, then the languages of the browser, then Dutch. When that is not Dutch, the visitor goes once (307) to the same address in that language.

Step 2 is only for a person who opens a page. It never happens to a search robot, a page loaded ahead, a Server Action or another request that is not for a page, and never at a private address, such as an order page or a link in a mail: that address already says its language.

The cookie is written only when the choice differs from what the browser asks for, so most visitors have none. It is functional: the visitor asked for it.

The language menu stands in the header on a computer, in the phone menu and in the footer. It names each language in that language, without flags. It opens the same page with the same filters. The links work without scripts.

### Texts

| Kind                                                                             | Where                                                                                 | Who corrects it                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Buttons, labels, notices, refusals, titles                                       | `apps/web/src/lib/i18n/messages/<locale>/<part>.ts`                                    | A change in the code                           |
| Mails and SMS                                                                    | `packages/emails/src/texts/<locale>/<part>.ts`                                         | A change in the code                           |
| Pages, articles, questions, menus, footer, search texts, alternative texts       | Payload's own localization, per field, with Dutch as fallback                         | The owner: the language menu of Payload's page |
| Dishes, categories, packages, choices, terms, tags                               | Medusa's own Translation Module                                                       | The owner: Settings, Translations in Medusa    |
| Legal pages                                                                      | Payload. The translated page starts with a line that the Dutch text counts            | The owner                                      |

- One file per part per language, so two people never change the same file. Every file exists and is registered. A part that is not translated yet has the Dutch texts in Dutch only; the other languages fall back.
- Keys are typed from the Dutch file. `messages.test.ts` reads the files themselves, not the merged texts, and refuses a missing or extra key, another placeholder or tag, and a plural without a form its language has.
- The browser gets the texts of the frame and of the part on the page, never all.
- Translations are first written by the builders in this repository, without a paid service. Texts of Payload and Medusa are first written by a throwaway script next to the data move, from a list that a person can read, and never over a text that is already there.
- Names stay: Kapsalon, Döner, Dürüm, Mino Grill & Toast. A dish is described the way a restaurant in that language does. The tone is that of a friendly shop: "je" in Dutch, "sen" in Turkish, the plain imperative without "Pan" or "Pani" in Polish, "вы" in small letters in Russian because "ты" is rude to a customer there, and the plain masculine singular in Arabic.
- A mail keeps no text of its own: it stores its values and its language, and is written when it is sent.

### Payload

- `localization` with the six languages, `nl` first, `fallback: true`.
- Only fields with words for visitors are `localized`. Blocks and rows themselves are not, so a page has the same parts in every language and only its words differ. Addresses, links, switches and photos are not.
- The migration copies today's words to Dutch before it drops the old columns, also in the versions.
- The site always asks with a language. Its cache has the language in its name. The address book, the sitemap and the list of redirects ask in Dutch.

### Medusa: dishes

Medusa 2.25.5 has the Translation Module (`@medusajs/medusa/translation`): a table with the translation per record, language and field, a screen in the dashboard, and `query.graph(..., { locale })` that puts it in and leaves Dutch where there is none. Our own models take part with `.translatable()`.

- Decided at once, because the module saves the list of fields the first time it starts and never adds to it: product `title`, `subtitle`, `description`; category `name`, `description`; tag `value`; `choice_group` `title`, `help_text`; `choice` `label`, `short_text`; `dish_choice_group` `label`; `dish_details` `usage_text`, `mail_note`, `related_title`, `related_text`, `related_button`, `search_title`, `search_description`; `package_details` `subtitle`, `search_title`, `search_description`; `dish_term` `name`, `description`. `staff_name` never.
- `Menu`, `DishPage` and `PackagePage` are asked with `?locale=`, which Medusa's own middleware reads into `request.locale`.
- **Medusa's own `locale` of a cart and an order is never set.** With it, Medusa writes the translated name over the name of the line, and the kitchen, Telegram and the reports get Arabic or Russian names (read in `add-to-cart.js` and `create-order.js`).
- The name of a line stays Dutch. `place-order` keeps next to it the name and choices as the customer read them, in that language. The order page, the receipt and the mails show those; staff see Dutch.
- Search: the dishes get one list per language at Algolia, made from the translations. Medusa's own search on PostgreSQL stays Dutch and is only used when Algolia is silent.

### Language of an order

| Where                       | Field                                                 | Without it |
| --------------------------- | ----------------------------------------------------- | ---------- |
| Cart                        | `CartNotes.language`                                  | `nl`       |
| Order                       | `order_record.language`                               | `nl`       |
| Customer                    | `customer_profile.language`, the last one signed in with | `nl`    |
| Mail or SMS that waits      | `language` in its saved content                       | `nl`       |

- The site tells Medusa the language of the visitor in one header, `x-medusa-locale`. A route reads it with `languageOf(request)`.
- The language at the press on the order button counts, not the one at the first dish.
- `queue-message` chooses once: the language it is given, else that of the order, else that of the customer, else Dutch. A message to the shop or to staff is always Dutch. A job that sends later uses what was saved.
- Links in a mail open the page in the language of that mail. Photos and letters have no language.
- An order that staff enter by hand gets the language of the customer, and Dutch for a guest.
- A PDF receipt is in the language of the order, with the Dutch word for the VAT rows next to it. What the printer in the shop prints is Dutch.

### Dates, numbers and amounts

- `format.ts` and `amounts.ts` take a language and are Dutch without one, so staff screens do not change.
- An amount has the sign in front and no space in every language, as on the paper menu: "€16,00", in English "€16.00".
- Arabic uses the digits 0 to 9, as in Morocco (`ar-MA`), and an amount is kept together from left to right.
- Times are 24 hours in every language. A date is a day in Europe/Amsterdam.
- A word is never put in capitals or cut by code: Turkish has İ and ı, and Arabic has no capitals. A plural is always ICU, never "s" behind a word: Polish and Russian have four forms, Arabic six.

### Right to left

- `<html dir="rtl">` for Arabic, and Base UI's direction provider.
- Only logical classes: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `rounded-s-`, `border-e`.
- Arrows that mean forward or back mirror (`rtl:-scale-x-100`). Not mirrored: the drawings, photos, logos, a tick, the magnifier, the arrow that opens another site, and the hands of a clock.
- Phone numbers, email addresses, order numbers and postcodes are `dir="ltr"`.
- No letter-spacing in Arabic: it breaks the joined letters.

### Letters

Gabarito has the Latin, Polish and Turkish letters and no Cyrillic or Arabic ones. Rubik carries Russian and Vazirmatn Arabic, both under the same free licence and already close in shape. A browser loads them only on a page with those letters.

### Not translated, and why

| What                                               | Advice                                                                                                                                                      |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Printed menus and Menu TV                          | Stay Dutch. The six designs are measured to the paper; longer words break them (C43). The menu page has a language menu, and a QR code on paper opens that |
| Feed, `/llms.txt`                                  | Dutch: one source for machines, with the addresses of the other languages                                                                                   |
| `manifest.ts`                                      | The name of the shop; it has no other words that a visitor reads                                                                                            |
| Reviews, notes and names                           | As the customer wrote them                                                                                                                                  |
| Structured data                                    | In the language of the page                                                                                                                                 |

## Inventory

Counted on 27 December 2026. "Texts" is a count by pattern in the code, so about.

| Where                                                                                    | Files | Texts      |
| ---------------------------------------------------------------------------------------- | ----- | ---------- |
| Pages: 33 `page.tsx` and 28 `route.ts` in `apps/web/src/app`                             | 34    | 90         |
| Header, footer, phone menu, order bar (`components/frame`)                               | 8     | 24         |
| Other shared parts (`components`), with 69 names of drawings that nobody hears            | 25    | 45         |
| Refusals: 77 codes of `ShopProblem` (`components/problem-text`)                          | 4     | 82         |
| Cookie notice and cookie list (`features/consent`)                                       | 5     | 124        |
| Account and login (`features/account`)                                                   | 51    | 281        |
| Menu and filters (`features/menu`), dish and package (`features/dish`), reviews          | 55    | 182        |
| Search (`features/search`)                                                               | 13    | 34         |
| Cart (`features/cart`), order again                                                      | 18    | 73         |
| Checkout (`features/checkout`), pickup status                                            | 15    | 42         |
| Paying and order page (`features/order`), receipt                                        | 18    | 143        |
| Forms (`features/requests`), link notices                                                | 3     | 34         |
| Page designs (`views`), with 404, password and error pages                               | 25    | 60         |
| Metadata and structured data (`features/findability`)                                    | 5     | 28         |
| Words of Payload: 5 collections, 4 globals, 28 blocks                                    |       | live data  |
| Words of Medusa: 9 kinds of record                                                       |       | live data  |
| Mails to customers: 41 kinds                                                             | 11    | 405 with staff mails |
| SMS: 5 kinds, switched off (C45)                                                         | 1     | with the mails |
| Shared words of the mails (`packages/emails/src/layout`, `lib`)                          | 13    | 278        |
| Receipt (`packages/print/src/receipt`)                                                   | 1     | 55         |
| Dates, numbers, amounts, first letters                                                   | 80    |            |
| Classes with left or right in the site                                                   | 148   | 480        |

The dashboard, Telegram, `menu-designs` and `components/ui` have no texts for customers, except the accessible names in `components/ui` (6 files, 10 texts).

## Scenarios

1. **Given** an address that Google knows, **When** a robot opens it, **Then** it gets the Dutch page at once, whatever language it asks for.
2. **Given** a phone in Polish, **When** its owner opens the shop for the first time, **Then** the same page opens in Polish, and the back button does not trap them.
3. **Given** that visitor chose Dutch, **When** they come back, **Then** they get Dutch.
4. **Given** a cart that was filled in Dutch, **When** the customer changes to Turkish and orders, **Then** the order, its page, its mails and its receipt are Turkish and the kitchen receipt is Dutch.
5. **Given** a Russian order, **When** a job sends the reminder on another day, **Then** the reminder is Russian.
6. **Given** an order from before this part, **When** a mail goes out, **Then** it is Dutch.
7. **Given** a dish without an Arabic description, **When** the Arabic page opens, **Then** the Dutch description stands there and nothing else breaks.
8. **Given** a refusal, **When** the visitor reads Arabic, **Then** the sentence is Arabic, with amounts and times in their right order.
9. **Given** a link to sign in that was asked on an English page, **When** it is opened, **Then** mail and page are English.
10. **Given** a private order page under `/ru/`, **When** it is opened, **Then** its address goes to no measuring service, as in Dutch.
11. **Given** a visitor without scripts, **When** they use the language links in the footer, **Then** the language changes and stays.

## Edge cases

- `/en/api/...`, `/en/internal/...`, `/en/admin`: they do not exist.
- `/EN/cart/`: one step to `/en/cart/`.
- `/en/` goes to `/en`.
- A cookie with an unknown language: as if there is none.
- Two tabs in two languages: each tab keeps its own; the order gets the language of the tab that ordered.
- An old redirect opened with a prefix: one step, with the prefix.
- A language is ever removed: its code stays readable in stored orders and counts as Dutch in new mails.

## Own code, and why

| Own code                | Searched                          | Why not ready                                              |
| ----------------------- | --------------------------------- | ---------------------------------------------------------- |
| `choose-locale.ts`      | next-intl's middleware            | See the differences above                                  |
| `message-parts.ts`      | next-intl's own splitting of texts | Still marked as experimental; sadra.nl picks parts as well |
| `texts/` in the mails   | react-email's guide with use-intl | That is what it uses: `createTranslator` of use-intl       |
