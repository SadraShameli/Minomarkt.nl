# UI consistency fixes

Date: 2026-11-05. Branch: `fix/ui-consistency`, based on release `3f352ef`.

Implements UI-001 and UI-003 through UI-007 and the two source follow-ups in [the original audit](ui-consistency-audit-2026-11-05.md). UI-002 remains accepted by user request: retain both the hero search and the local listing search. The audit and its production screenshots record the before state. The screenshots in [ui-fixes-2026-11-05](ui-fixes-2026-11-05/) show the local feature branch through Vite.

## Changes and evidence

| Finding | Change | Verification |
| --- | --- | --- |
| UI-001 | Semantic action background, hover, foreground and muted-ink roles. Shared buttons, Gravity Forms, consent acceptance, option badges, cart counts, checkout steps, selected facets and account/order adapters adopt the relevant roles. Brand imagery, decorative accents and large prices retain their existing colors. | Browser default action white on `#964d38`: 6.15:1. Settled hover white on `#793f33`: 8.17:1. Empty-cart copy `#454545` on `#fbf6f1`: 8.93:1. Actual browser colors checked in account, cart, checkout, contact and listing controls. |
| UI-002, retained by request | Restore the original hero search and header proportions on products and packages. Keep their FacetWP listing search and the tighter mobile filter spacing. | Products and packages each show the hero/global search and the local listing search. Product search for Coca returns two matching products; reloading its URL preserves the query and results. Homepage search remains. |
| UI-003 | Shared small and icon buttons, quantity controls, wishlist controls and filter headings get 44px mobile targets. Desktop small variants remain compact. | Mobile ordering and filter buttons: 44px high. Cart quantity and remove controls: 44 by 44px. Remove remains black on hover. |
| UI-004 | Account input padding uses the existing standard form token. Coupon rows use the compact input token and regular 44px action. | Visible account fields: 52px with 12px 16px padding. Cart and checkout coupon input/action pairs: 44px each. |
| UI-005 | The card keeps its overlay product link and a decorative arrow; the duplicate arrow anchor is removed. | One product link per card. Focused card has a visible outline. Tab advances directly from the product link to Bestellen. Browser hit testing confirms the arrow's pointer target is the overlay link. |
| UI-006 | Password context distinguishes standalone account rendering from embedded rendering. | Live request and confirmation routes have one H1. Local WordPress template probes cover request, reset and confirmation: one H1 standalone; one H2 and no H1 embedded. No email/reset submission was made. |
| UI-007 | Header accessible name uses Winkelmandje, matching the page and feedback. | Rendered header and destination checked. Literal search found no remaining Winkelwagen in owned PHP, Twig or TypeScript. |
| S-01 | A single shopping-empty component owns the markup and styling, with a compact-width checkout variant and explicit descriptions. Old duplicate partials and styles are removed. | Live cart transitions back to the shared empty state after removing the test item. Checkout variant compiled through WordPress. Native empty checkout redirects, so that variant was not reached through the ordinary route. |
| S-02 | Reduced-motion toast rules remove translation, scaling and transitions. | Inspected the compiled browser CSS media rule for both show and showing states. System reduced-motion preference was not emulated. |

Contrast values are calculated from the settled browser colors. This is targeted correction and verification, not a complete accessibility certification.

## Responsive listing measurements

All values are CSS pixels. Each viewport was verified through `innerWidth` and `innerHeight`. Product positions are measured from the document top.

| Viewport | First product Y | Header height | Product action height | Product navigation links per card | Horizontal overflow |
| --- | --- | --- | --- | --- | --- |
| 390 by 844 | 997.68 | 344 | 44 | 1 | None |
| 768 by 1024 | 938.09 | 344 | 44 | 1 | None |
| 1440 by 900 | 852.09 | 400 | 36 | 1 | None |

The local mobile before state was 1081.68px, matching the original audit closely. With the hero search restored, the first product starts 84px earlier through the remaining mobile spacing changes. Existing mobile content density remains visible in the screenshots; this change does not remove the useful introduction or filtering controls.

## Validation

`make lint` passed: package sorting, Prettier, ESLint, Stylelint, TypeScript, PHP formatting, Twig lint and PHPStan level 8. Twig reported zero notices, warnings and errors; PHPStan reported no errors. The original hero proportions and search have been restored and checked at all three widths. The commit hook reruns the full gate for updates.

Manual local checks covered home, products, packages, a product detail, account, password recovery, confirmation, populated and empty cart, populated checkout, and contact. Filtering/deep links, quick view, a plain drink added to the basket, rejected coupon feedback, removal, cart count and empty state were exercised. The guest basket was emptied afterward. No order, payment, account, email or review was submitted.

Source discovery used codebase-memory, with exact source reads for partial, missing or changed index coverage. No production data was changed. No build or automated test suite was run; this repository has no automated suite. Vite serves the edited sources locally.

Authenticated account screens, completed order/payment states, actual password reset with an emailed token, reduced-motion emulation and every native/plugin variant were not exercised. Existing adapters for those states share the corrected tokens, but their runtime verification remains outside this check.

## Product-option stock correction

The local Mino King Kebab Special failed option stock loading at `OptionStockField.php:29` before this correction. Its four option bindings contained ACF's valid empty-repeater value, `overrides: false`. ACF's installed repeater formatter explicitly returns false for an empty repeater, while the inventory reader accepted only arrays and threw `OptionInventoryStorageUnavailable` for that value.

Normalize precisely that false value to an empty list before the existing shape validation. Malformed values still fail; configured numeric stock limits retain their values. No product data or stock quantities were edited to work around the error.

The real WordPress stock-field loader reproduced the failure before the change and returned untracked stock afterward. In-memory ACF boundary fixtures verified false and empty-array overrides, zero and finite quantities, and rejection of invalid override shapes and invalid quantities. The fixture pass was rerun after clearing ACF's formatted-value cache between cases; the first cached pass was inconclusive.

Browser verification added Mino King Kebab Special with the 32cm size surcharge: base EUR13 plus EUR4, total EUR17. Quantity increased to two, and checkout rendered without the stock-processing notice. The guest basket was emptied afterward. No order or payment was submitted.

## Local review

The active checkout is the feature branch. Docker and Vite are left running. Generated local Nginx page cache was cleared before final screenshots and route checks.

- https://minomarktnl.test/producten/
- https://minomarktnl.test/producten/?_product_search=Coca
- https://minomarktnl.test/pakketten/
- https://minomarktnl.test/product/mino-king-kebab-special/
- https://minomarktnl.test/account/
- https://minomarktnl.test/account/wachtwoord-vergeten/
- https://minomarktnl.test/cart/
- https://minomarktnl.test/afrekenen/
- https://minomarktnl.test/contact/

Add a product to your basket before reviewing checkout; an empty checkout redirects to the cart. The PR remains open for review and must not be merged as part of this task.
