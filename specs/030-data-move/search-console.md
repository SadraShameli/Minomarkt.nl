# Google After Going Live

For the hour after ordering is open again (step 22 of [evening.md](evening.md)). Nothing here is needed for ordering, so it can also wait a day.

**What to expect.** Nothing leads from an address of the old shop to the new one (C88). Google does not carry the places of old addresses over without redirects. The new addresses start anew, and that takes weeks. Until Google drops an old result by itself, who presses it reads "niet gevonden".

| Address                                                                                                                                                            | What happens                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Home, `/menu/`, `/producten/`, `/pakketten/`, `/kennisbank/`, `/catering/`, `/contact/`, `/over-ons/`, `/winkel/`, `/welkom/`, and each package and article        | The same address, so its place can stay |
| Dishes `/gerecht/`, categories `/categorie/`, tags `/kenmerk/`                                                                                                     | New, starts anew                        |
| Allergens, diets, ingredients, cart, checkout, account                                                                                                             | Stay out of Google, as before           |
| Another former address, such as an old name of a dish                                                                                                              | Gone                                    |

`$SITE` is the address of the shop, as in `evening.md`. Account names and ids stand in the private notes, never here.

## 1. Search Console

Use the **domain property** of the shop: it covers `www`, `https` and every language. If there is also a property for one address, do the sitemap there too.

1. **Sitemap.** Hand in `https://$SITE/sitemap.xml` and remove every other sitemap in the list. Good when it says "Success" with about as many addresses as the shop has pages, times the languages.
2. **Ask for indexing**, one address at a time, through "URL inspection". Google allows only some a day; asking twice does not help. In this order:
   1. `/`, `/menu/`, `/producten/`, `/catering/`
   2. The categories that sell most, such as kapsalon and pizza
   3. `/pakketten/`, then the ten dishes that sell most
   4. The rest comes through the sitemap
3. **Ask for removal**, under "Removals", "New request", "Remove all URLs with this prefix". Do this after 1 and 2. It only hides an old result for about six months; the address itself must be gone, and it is. Without it Google drops them too, only later. Type the slash at the end: `/product` without it also hides `/producten/`.
   - `https://$SITE/product/`
   - `https://$SITE/product-category/`
   - `https://$SITE/product-tag/`
   - `https://$SITE/allergen/` and `https://$SITE/diet/`
   - `https://$SITE/afhalen/`, the pages per town that were taken away

   Never a prefix that the new shop uses: open it first, and it must say "niet gevonden".

4. **Look again** after one, two and four weeks, under "Pages": the new addresses rise, and "Not found (404)" holds only old ones. An old one there is no fault. A new one is.

## 2. Merchant Center

Step 17 of the evening ended the old source. Look that one source is left, that each dish stands there once with the id it had, and that its link starts with `https://$SITE/gerecht/`. Look again after a day for refused dishes with "page not found".

## 3. Business Profile

- **Website, menu link, order link and appointment link**: open each. Known on 27 December 2026 are the home page, `/menu/` and `/catering/`, which all stay. One that opens a dish or category gets its new address.
- **Posts and their buttons**: one that opens a dish of the old shop gets the new address or goes away.
- The menu itself follows by a job ([P27](../027-google/spec.md)).

## 4. Tag Manager and Analytics

What the container must hold stands in [measuring.md](../../docs/measuring.md). **Publishing it needs the owner's word.** First the trigger of Clarity and the word of a search, as written there: until then Clarity records nothing. Then look through every trigger, variable, audience and report for these words:

| Old word                    | New                                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/cart/`                    | `/winkelmandje/`                                                                                                 |
| `/product/`                 | `/gerecht/`                                                                                                      |
| `/product-category/`        | `/categorie/`                                                                                                    |
| `/checkout/`                | `/afrekenen/`                                                                                                    |
| `/?s=`                      | `/zoeken/?zoek=`                                                                                                 |
| `order-received`            | Take the rule away: Tag Manager does not load on the page of an order, and the server counts `purchase`          |

A rule on `/winkelmandje/` or `/afrekenen/` sees only the Dutch pages. The other languages have their own words ([P31](../031-languages/spec.md#addresses)), so an event such as `view_cart` or `begin_checkout` is better than a path.

## 5. Bing

- **Bing Webmaster Tools**: hand in the same sitemap. Without an account there, sign in and let it take the site over from Search Console.
- **Bing Places** follows the Google profile by itself, so change nothing there.
