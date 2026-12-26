# Contract: Content and Shop Together

## Who owns what

| Medusa | Payload |
| --- | --- |
| Everything of a dish, category, choice and package: name, text, price, stock, terms, search title | Pages, articles, questions, quotes, logos, menus, menu designs, footer, page settings, redirects |
| Which photo a dish has: the photo's number and address | The photo file itself, its folder and its alternative text |
| Opening hours, company data and every shop setting | Only page settings |

- Payload refers to a dish, category or package by Medusa's id. The page reads name, price and photo at that moment. An id that no longer exists shows nothing and gives staff a note.
- A widget at the dish in Medusa opens Payload's photos and stores the choice as the product's image, with the photo's number. `replace-photo` puts a new file under the same number, so it changes everywhere.
- The dashboard never edits a page, and Payload never edits a dish.

## Reading

`shop/apps/web/src/server/` holds the only two doors: `shop.ts` (Medusa, with the site key) and `content.ts` (Payload's own functions in the same process). Pages and actions use only these. Both use the cache names below.

| Cache name | Cleared by |
| --- | --- |
| `menu`, `dish:<id>`, `package:<id>`, `category:<id>` | `shop.dish.changed` |
| `settings`, `hours` | `shop.settings.changed` |
| `page:<id>`, `menus`, `site`, `redirects` | Payload, after saving |

A cached part never holds anything of one visitor. Cart, account and order parts are loaded apart, so a page can come from the cache and still show the visitor's cart.

## Staff sign-in for Payload

Payload has no passwords of its own. Its admin accepts a staff member of Medusa through Payload's custom sign-in:

1. Someone without a session is sent to the staff address, signs in there with the second step, and comes back with a code that works once and for 60 seconds.
2. The site's server exchanges the code at Medusa for the person and the role, and sets its own cookie (`__Host-`, `HttpOnly`, `Secure`), tied to that person's Medusa session. Another person who signs in in the same browser never gets the first one's Payload session.
3. At every request Payload asks Medusa whether the person is still on and which role they have (`requireStaff`).

Owners edit everything. Staff have no rights in Payload, because the inventory gives them no action there. This way worked on 26 December: the code worked once, also when sent ten times at once, not in another browser, and not without the second step; a removed person was refused at the next click. A cookie shared by both addresses is refused, because that cookie alone opened Medusa's staff addresses.

## Preview, planning and versions

| | Dishes and packages | Pages |
| --- | --- | --- |
| Draft and publish | Medusa's product status | Payload |
| Planned | `publish_at` with the job `publish-planned` | Payload's planned publishing |
| Earlier versions | `catalogue_version` | Payload's versions |
| Preview | The site's preview mode, with a link that works for one hour | Payload's live preview |

## Page blocks

One folder per block in `shop/apps/web/src/blocks/<name>/`, with the fields (`config.ts`) and the part that shows it (`<Name>.tsx`). The 26 names and their fields are the list in inventory.md, "Page blocks". Blocks that are a screen (cart, checkout, account, menu) only place the feature; the feature lives in `src/features/`.
