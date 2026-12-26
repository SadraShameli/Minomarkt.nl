# Pages for the Owner

**For**: the owner | **Part**: [P23](../plan.md) | **Date**: 2026-12-26

Each page type has one line. Look at both pictures, open the page if you like, and write **goed** or a remark in the last column. A remark becomes a change, and the line is asked again. The shop goes live only when every line says "goed".

## Where the pictures stand

The pictures are not in git, because the repository is public and they show real dishes and texts.

| Picture | Folder on the computer of the lead | Name of the file |
| --- | --- | --- |
| Current shop | `shop/.local/pages-for-the-owner/today/` | `<name>-390.png` for a phone, `<name>-1280.png` for a computer |
| New shop | `shop/.local/pages-for-the-owner/new/` | The same names, so both pictures lie next to each other |

`tests/e2e/pages-of-the-site/look.spec.ts` takes the pictures of the new shop. They land in `shop/test-results/`; the lead puts them in the folder above. Pictures for the owner are taken after a rehearsal of the move, so both show the same dishes and texts. The lines marked with * are not in that test: the lead takes these pictures by hand. A state means: not made yet, ready to look at, asked.

## Pages

| Page | Address | Name | Look at | State | Goed, or your remark |
| --- | --- | --- | --- | --- | --- |
| Home | `/` | `home` | The first dish, the categories, scrolling from dish to dish, the parts that slide over each other, the stars, the last part with the footer | Pictures not made yet | |
| Order page | `/producten/` | `eten-bestellen` | Categories, filters, dish cards with price and button, packages between them | Pictures not made yet | |
| Category * | `/product-category/<category>/` | `category` | Title, text and dishes of one category | Pictures not made yet | |
| Diet, ingredient, allergen and tag * | `/diet/<name>/`, `/ingredient/<name>/`, `/allergen/<name>/`, `/product-tag/<name>/` | `term` | One picture of each kind: the title says what you look at | Pictures not made yet | |
| Dish * | `/product/<dish>/` | `dish` | Photo, choices, allergens, price, reviews | Pictures not made yet | |
| Packages | `/pakketten/` | `pakketten` | Title, photo, cards, price and saving | Pictures not made yet | |
| Package * | `/pakketten/<package>/` | `package` | Dishes in it, choices, price | Pictures not made yet | |
| Menu | `/menu/` | `menu` | Three dish photos on top, the menu card, how to order, the three facts | Pictures not made yet | |
| Shop | `/winkel/` | `winkel` | The shutter over the photo, departments that open one at a time, the partner logos, map and hours | Pictures not made yet | |
| Catering | `/catering/` | `catering` | The small form on top, amounts under a dome, the request form, the bar with "Bel ons" | Pictures not made yet | |
| About us | `/over-ons/` | `over-ons` | The offer with drawings, three photos as a collage, reviews, questions | Pictures not made yet | |
| Contact | `/contact/` | `contact` | Phone, WhatsApp, email and route as four large links, hours, map, form | Pictures not made yet | |
| Articles | `/kennisbank/` | `kennisbank` | The loupe, topics, search field, pages of five | Pictures not made yet | |
| Article | `/kennisbank/<article>/` | `artikel` | Contents that follow the reading, dish names as links, dishes or catering below | Pictures not made yet | |
| Search | `/?s=pizza` | `zoeken` | Dishes, packages, categories and articles for one word | Pictures not made yet | |
| Privacy | `/privacybeleid/` | `privacybeleid` | Contents, the text itself, and once on paper | Pictures not made yet | |
| Cookies | `/cookiebeleid/` | `cookiebeleid` | The switches and the list of cookies | Pictures not made yet | |
| Cookie notice * | On the first visit to any page | `cookie-notice` | The pile of cards and the two equal buttons | Pictures not made yet | |
| Plain page | Any other page, such as `/vragen/` | `vragen` | A page made of blocks only, with contents beside it | Pictures not made yet | |
| Page behind a password | A page with a password | `besloten-pagina` | The sign with the lock and the field | Pictures not made yet | |
| Page not found | Any unknown address | `onbekend-adres` | The pizza between two fours: click a slice | Pictures not made yet | |
| Page with a fault * | Cannot be opened on purpose by a visitor | `fault` | The sign with "Opnieuw proberen" and the phone number | Pictures not made yet | |
| Checkout | `/afrekenen/` | `afrekenen` | Pickup time, details, ways to pay, what stands around the last button | Pictures not made yet | |
| Order placed * | `/afrekenen/order-received/<number>/` | `order` | The steps of the order, the amounts, the pickup time | Pictures not made yet | |
| Pay again * | `/afrekenen/order-pay/<number>/` | `pay-again` | Amount and ways to pay | Pictures not made yet | |
| Account, signed out | `/account/` | `account` | Sign in, new account | Pictures not made yet | |
| Account, signed in * | `/account/` and the pages below it | `account-<page>` | Overview, orders, one order, points, saved dishes, details, preferences | Pictures not made yet | |
| Pages behind a link in a mail * | `/nieuwsbrief/bevestigd/`, `/voorraadmelding/`, `/afmelden/`, `/mijn-gegevens/`, `/winkelmail/` | `mail-link-<page>` | One sign with one sentence and one button each | Pictures not made yet | |

## Not made yet

These pages are being built. The lead completes their line when their part is merged.

| Page | Address | Part | Look at | State | Goed, or your remark |
| --- | --- | --- | --- | --- | --- |
| Cart | `/cart/` | P12 | | Open | |
| Menu board | `/menu-tv/` | P24 | | Open | |
| Welcome page | `/welkom/` | P12 | | Open | |

## Different on purpose

Everything else must look as it does today. What you see and is not in this list is a fault: write it down.

| Page | What is different |
| --- | --- |
| Page not found | The wave over the pizza plays once, instead of again and again |
| Articles | The loupe comes to rest within 5 seconds |
| Search | The words that type themselves stop after 5 seconds |
| Page with a fault | A Dutch page in the look of the shop, where WordPress showed its own |
| Dish and package | A line with ingredients, allergens always shown, a mark at reviews of real buyers |
| Checkout and orders | More words around the last button, and more states of an order |
| Privacy and cookies | They say "je", and name every service |
| Cookie notice | "Weiger" and "Accepteren" are equally large, and nothing is switched on beforehand |
| Everywhere | Icons look slightly different, and small text on some coloured areas is darker |

The whole list with the reasons is in [differences.md](../../001-nextjs-shop/differences.md).

## Texts to check yourself

| Text | Why |
| --- | --- |
| Title and text of the page not found | The new shop starts with "Deze pagina is op". When the move brings your own text of today, that one shows. You change it in the content admin, under "Foutpagina" |
