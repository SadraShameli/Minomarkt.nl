# Brand search (Search Console, 31 jul to 28 okt 2026)

Source: Site Kit dashboard, last 90 days. Search Console via the API (see `docs/google-access.md`)
gives the same queries with positions: every brand query ranks at position 1.0 to 1.3, mobile CTR
13 to 16%, so the clicks go to the Business Profile panel (call, route, hours) rather than to a
competitor. Site Kit's impression totals above are larger than the per-query API figures. Organic search brings 71% of visitors; 75% are on mobile.

| Query               | Clicks | Impressions |  CTR |
| ------------------- | -----: | ----------: | ---: |
| mino markt          |    116 |       4,239 | 2.7% |
| mino markt de mare  |    108 |       4,447 | 2.4% |
| mino markt alkmaar  |     70 |       2,827 | 2.5% |
| minomarkt           |     18 |         812 | 2.2% |
| mino market de mare |     15 |         338 | 4.4% |
| mino grill en toast |     14 |         167 | 8.4% |
| mino market         |     13 |         288 | 4.5% |
| toko de mare        |     11 |         368 | 3.0% |
| mino                |      9 |       1,326 | 0.7% |
| minu markt alkmaar  |      9 |         134 | 6.7% |

Every top query is a brand or brand plus place search, yet the click rate is 2 to 3%. For your own
name that means something else on the results page takes the click: the Google Business Profile
panel (call, route), Thuisbezorgd or other listings. The site cannot fix that alone; the profile has
to carry the same name and link here.

Shop searches (same period, Search Console API):

| Query                     | Impressions | Position |
| ------------------------- | ----------: | -------: |
| turkse supermarkt alkmaar |         285 |      6.3 |
| turkse bakker alkmaar     |         177 |      5.0 |
| turkse supermarkt de mare |         167 |      3.1 |
| turkse slager alkmaar     |         154 |      8.2 |
| turkse winkel de mare     |          98 |      3.2 |
| toko de mare              |         373 |      8.1 |

## Decisions

- Since 29 December 2026 the grill and the shop each have a Google profile. **Mino Markt** and the names like it are no longer other names of the Restaurant; they stay on Organization and WebSite. The pages of the shop, the butcher, the bread and the parcel point carry the GroceryStore. The Google place of Mino Markt is a setting of its own, under "Sleutels van diensten".
- Since 29 December 2026 the public name is **Mino Grill & Pizza**, as on the Google profile and Instagram (owner). **Mino Grill & Toast**, the name from 29 October on, stays as schema `alternateName`: people still search for it. Thuisbezorgd still had the old name that day; the owner has it changed there. The points below are from before.
- Since 29 okt 2026 the public name is **Mino Grill & Toast** (site name, titles, schema `name`,
  emails, footer), the name the grill already had on Thuisbezorgd. **Mino Markt & Grill** and the other
  searched names stay as schema `alternateName`. The shop itself is still called **Mino Markt**.
- The new name is used everywhere, including the privacy and cookie
  statements, the Google Maps place name option (links still resolve through the place ID), the
  logo link and the product category meta descriptions. The old name only remains as schema
  `alternateName`.
- "Toko" stays out of visible copy (few clicks, and the owner does not like the word). It
  only appears where Google reads it and visitors do not see it on the page: the `/winkel/` meta
  description and the schema description (`ShopFacts::summary()`). Never hide it in page markup
  (hidden text or a Googlebot-only version): that is cloaking under Google's spam policies.
- The shop is presented as a **Turkse en Perzische supermarkt** with Turkish bread and a halal butcher
  (confirmed by the owner), because people search for "turkse supermarkt", "turkse bakker" and
  "turkse slager" far more than for "toko".

## What is in place

### Code (`release` once pushed)

| Change                                                                                                                                                                             | Where                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Alternate names (Mino Markt & Grill, Mino Markt, Minomarkt, Mino Market, Mino Markt De Mare) on Restaurant, Organization and WebSite schema, merged with the "Andere namen" option | `src/Shop/BrandName.php`, `ShopFacts::alternateNames()`                      |
| `sameAs` = socials without messaging links (WhatsApp) plus the Thuisbezorgd menu and the Google Maps place                                                                         | `ShopFacts::profileUrls()`                                                   |
| Business description on Restaurant and Organization schema                                                                                                                         | `ShopFacts::summary()`                                                       |
| Organization name decoded (was `Mino Markt &amp; Grill`)                                                                                                                           | `src/ThirdParty/Seo/OrganizationIdentity.php`                                |
| Front page og and twitter titles reuse the document title (were `Home \| ...`)                                                                                                     | `Metadata::socialTitle()`                                                    |
| Restaurant schema image is a photo of the shop, logo as fallback                                                                                                                   | option Algemeen, Restaurant, "Foto van de zaak"; `RestaurantSchema::photo()` |

After deploy, set "Foto van de zaak" to attachment 1928 (`winkel-mino-markt-sfeervol.webp`).

### Content (live on production, 29 okt 2026)

- Homepage hero: "Bestel online en haal je eten op bij Mino Markt in De Mare. Op Thuisbezorgd vind je
  ons als Mino Grill & Toast. In onze winkel vind je ook Turkse en Perzische boodschappen en vers
  halal vlees."
- Homepage map block: "Je vindt Mino Markt in winkelcentrum De Mare in Alkmaar."
- Homepage shop block: "je Turkse en Perzische supermarkt in De Mare: boodschappen, Turks brood en
  vers halal vlees van de slager", linking to `/winkel/`.
- New page `/winkel/` (ID 1987): "Turkse en Perzische supermarkt in De Mare", with SEO title "Turkse
  supermarkt en slager in De Mare, Alkmaar | Mino Markt". It is about the shop only (assortment, fresh halal meat, parcel
  point, photos, route) so it does not compete with `/over-ons/`. Linked from the homepage and the
  footer menu "Snelkoppelingen".

## Meta audit (29 okt 2026, all 197 sitemap and utility URLs)

All pages are `lang="nl-NL"` and Dutch translations are installed. The only English title was the
404 page ("Page not found"): SmartCrawl (`wpmu-dev-seo`) has no Dutch translation and supplies that
string itself. Older "Cart | ..." titles in Analytics are history; the page is now "Winkelmandje".

| Finding                                                       | Fix                                                                                                   |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 404 title "Page not found"                                    | `Metadata::generatedTitle()`: "Pagina niet gevonden"                                                  |
| Search title was only the query ("kip \| ...")                | "Zoekresultaten voor “kip”" (page stays noindex)                                                      |
| Area titles 61 to 79 characters, area descriptions 187 to 201 | Brand suffix dropped when a title would pass 60 characters; area description shortened to at most 160 |
| Knowledge base titles over 60 characters                      | Same rule: the " \| Mino Markt & Grill" suffix is dropped when too long                               |
| Privacy and cookie pages had no H1                            | `views/legal/page.twig` shows the page title as H1 above the text                                     |
| Privacy and cookie pages had no meta description              | Set in SmartCrawl on production                                                                       |
| Cart, checkout, account and search                            | Already `noindex`; no change                                                                          |

Product meta descriptions used to be the short description alone, often under 70 characters (for
example "Tomatensaus en mozzarella."). Since PR #34 products get a generated title and description
with the place and a pickup call to action; see `docs/seo/google-presence.md`.

## Outside the site

The Business Profile has the most influence on these queries. Its state, the rejected rename to
"Mino Grill & Toast" and the open items are in `docs/seo/google-presence.md`.

## Measure

Compare in Search Console (Prestaties, filter on the queries above) four to six weeks after the
deploy: CTR on the brand queries, and position and clicks for the "turkse supermarkt / bakker /
slager" and "toko de mare" queries on `/winkel/`.
