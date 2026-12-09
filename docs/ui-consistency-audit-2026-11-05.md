# Design and UI consistency audit

Date: 2026-11-05. Source revision: `3f352ef14aa3568e3e89aff6ecc91302df9a36ea` on release.
Rendered environment: `https://minomarkt.nl/`, in a dedicated incognito guest session. The rendered stylesheet was `appStyles-Z-EBPNNr.css`; the ignored local build referenced `appStyles-B2yH9YjG.css`. The browser measurements describe the shipped interface. Exact production source-to-artifact identity was not independently certified, so source ownership was checked against matching selectors and values rather than inferred from the local build.

Seven live/DOM-confirmed inconsistencies are listed below, followed by two source-only follow-ups. No application code was changed, committed or deployed by this audit. Screenshots and measurements are retained under [ui-audit-2026-11-05](ui-audit-2026-11-05/).

## Skills and reference system

Used `design-taste-frontend` for visual critique, its static source scanner and browser measurement/judgment functions. Used `codebase-memory` for structural discovery, exact snippets, traces and evidence-path coverage.

The existing General Sans typography, brown/cream palette, rounded surfaces and product imagery are the reference system. The skill's preferences against cream, product grids or certain decorative devices are not automatically product defects. Search fields, regular form fields and transactional controls may have different intentional variants; the findings compare equivalent roles or controls within the same group.

The skill's `probe` functions were executed through T3's shared browser at verified CSS viewports. Its standalone CDP inspector was not launched as a second browser. This is a before-state review, with no redesign direction, implementation loop or zero-FAIL claim. Motion emulation, a complete scroll film and every authenticated/app screen were not exercised.

## Priorities

| ID | Priority | Inconsistency | Evidence level |
| --- | --- | --- | --- |
| UI-001 | P2 | Shared action and muted-text colors miss normal-text contrast targets | Browser colors, sizes and contrast calculation; source |
| UI-002 | P2 | Commerce listings expose two competing search scopes before the products | Browser layout/form destinations; source |
| UI-003 | P3 | Mobile commerce hit areas shrink to 24-36px beside 44px controls | Browser rectangles; source |
| UI-004 | P3 | Equivalent form controls bypass the shared geometry tokens | Browser dimensions/padding; source |
| UI-005 | P3 | Product cards duplicate the same link in the keyboard focus order | Live DOM focusability/destinations; source |
| UI-006 | P3 | Password recovery loses the account flow's page-level heading | Live heading hierarchy; source |
| UI-007 | P3 | The same cart is named differently across navigation and feedback | Rendered accessible name/page copy; source |

P2: fix during normal corrective work because it affects readability or the ordering journey. P3: consistency or usability work with lower immediate impact. This is not a complete accessibility certification.

### UI-001: Contrast tokens do not hold across the shared components

Normal-size white text on `primary-500` (`#c3764e`) measures **3.487:1**, below the 4.5:1 normal-text threshold. This is shared by catalog ordering buttons, account actions, checkout submission and small required/status badges. The primary hover color `#b56141` measures **4.420:1**, so hover does not reliably repair it either. The sampled labels were 12-16px, so the large-text exception does not apply.

Muted cart-empty copy is another instance of the same token problem: 15px `#7a7a7a` on `#fbf6f1` measures **3.997:1**. Muted text should remain secondary through hierarchy, not through insufficient contrast.

Evidence: [account actions](ui-audit-2026-11-05/account-desktop.png), [catalog controls](ui-audit-2026-11-05/catalog-mobile.png), [empty cart](ui-audit-2026-11-05/cart-mobile.png).
Owners: `assets/styles/abstracts/_colors.scss`; `assets/styles/base/_buttons.scss:128`; `assets/styles/blocks/cart/_cart-empty.scss:36`; `assets/styles/components/_coupon-form.scss:71`.

Recommended design: define semantic action foreground/background and muted-ink roles, then use them consistently in shared buttons and native-control adapters. Preserve the brand hue. An existing darker tone is available: white on `primary-700` measures 6.149:1, although final default/hover/focus/disabled combinations still need verification. Do not indiscriminately darken large prices or decorative icons that already meet their applicable threshold.

Acceptance: small action text and meaningful muted copy reach 4.5:1 in default and interactive states; large-text/non-text exceptions are assessed separately; buttons, Gravity Forms controls, option badges and checkout actions use the same semantic policy.

### UI-002: One listing page contains two different search tasks

On `/producten/`, the large hero search is labeled for site search and submits to `https://minomarkt.nl/`. The later FacetWP field filters products. Their similar visual treatment suggests one task, but they produce different navigation behavior.

At 390 x 844 CSS pixels, the hero search started around y=403, the product filter around y=715, and the first product around **y=1,082**. The first screen therefore prioritizes two searches and introductory framing over the dishes. The packages listing repeats the global-search-plus-local-filter pattern.

Evidence: [catalog mobile](ui-audit-2026-11-05/catalog-mobile.png), [packages tablet](ui-audit-2026-11-05/bundles-tablet.png).
Owners: `views/blocks/hero.twig:21`; `views/components/search-form.twig:1`; `views/components/search-field.twig:5`; `views/components/facet-overview.twig:8`; `src/Helpers/HeroSearch.php:13`.

Recommended design: give each commerce listing one prominent search for its own objects, with filters and result count attached to it. Retain global site search in the header. The existing hero `show_search` setting can remove duplication; a structural solution should preserve the FacetWP URL/query state and offer a compact commerce heading rather than another marketing-style search panel.

Acceptance: a visitor can distinguish global search from product filtering; one local search owns the listing query; filtering/deep links still work; the mobile page exposes actual products sooner without losing its title or useful introduction.

### UI-003: Mobile action geometry is inconsistent

The same mobile ordering journey contains these measured hit areas:

| Control | Height | Comparison |
| --- | --- | --- |
| Header search/account/cart | 44px | Established shared target |
| Product-card order action | 36px | `btn--sm`, 12px text |
| Cart quantity +/- | 32px | About 32.4px wide as well |
| Cart remove | 36px | 36px wide |
| Coupon apply | 36px | Next to a 44px input |
| Listing filter toggles | 24px | Full-width row, but shallow vertical target |

These are below the design skill's 44px phone comfort target. This is not a claim that every control fails WCAG's smaller minimum-target criterion; spacing and applicable exceptions matter there.

Evidence: [populated mobile cart](ui-audit-2026-11-05/cart-populated-mobile.png), [mobile checkout](ui-audit-2026-11-05/checkout-mobile.png), [catalog](ui-audit-2026-11-05/catalog-mobile.png).
Owners: `assets/styles/base/_buttons.scss:188`; `assets/styles/components/_qty-stepper.scss:19`; `assets/styles/components/_facet-overview.scss:91`; `views/components/cards/product-card.twig:89`.

Recommended design: preserve compact desktop variants, but establish a shared minimum hit area for touch ordering controls. Give quantity and remove actions explicit dimensions and make filter headings actual padded rows. Changing visual glyph size alone does not enlarge the hit area.

Acceptance: equivalent phone actions have a consistent comfortable hit area, including quantity adjustment, dismissal/removal, coupon application and filters; expanded targets do not overlap neighboring controls or cover content.

### UI-004: Shared field tokens are only partially adopted

Magic-link, contact and review text inputs measured 52px high with 12px 16px padding. Account registration/password inputs measured 56px high with 14px 16px padding. They appear in adjacent account flows and otherwise share the same font, radius and surface.

The source explains the drift: the magic-link field uses `$form-control-padding`, while `.mino-auth-form__input` independently sets `0.875rem 1rem`. Cart/checkout coupon rows show the same coordination problem at another size: a 44px input sits beside a 36px apply button.

Evidence: [account desktop](ui-audit-2026-11-05/account-desktop.png), [account mobile](ui-audit-2026-11-05/account-mobile.png), [coupon row and feedback](ui-audit-2026-11-05/coupon-error-desktop.png).
Owners: `assets/styles/abstracts/_variables.scss:22`; `assets/styles/blocks/account-dashboard/_auth-form.scss:17`; `assets/styles/vendor/woocommerce/account/_magic-link.scss:26`; `assets/styles/components/_coupon-form.scss:58`.

Recommended design: finish adopting the existing field geometry contract. Define explicit standard/compact/search variants where necessary and pair buttons with the chosen compound-control height. Search inputs may remain a distinct variant; changing every field to one universal size is unnecessary.

Acceptance: equivalent account inputs align in height, padding and baseline; coupon input/action pairs align; checkout and native-form adapters use the same documented variant roles.

### UI-005: Product-card navigation is duplicated for keyboard users

Each sampled card has a focusable `.click-url` link and a separate focusable arrow link. Both have the same product name and destination, followed by the distinct ordering button. For example, the Mino Steak Special card exposes two identical named product links before Bestellen.

This adds a redundant focus stop per product, unlike one semantic card-navigation action plus one ordering action. For a 12-card result page, the pattern adds 12 unnecessary stops. This was verified from rendered DOM `tabIndex=0` and destinations, not by claiming a screen-reader session was performed.

Owners: `views/components/cards/product-card.twig:46`; `views/components/cards/product-card.twig:50`; `views/components/button.twig`.

Recommended design: keep one semantic product link and make the visible arrow part of that same link/affordance. Keep ordering and wishlist actions separate without nesting interactive elements. The single navigation target still needs a clear full-card focus treatment.

Acceptance: the keyboard sequence contains one named product-navigation stop and the genuinely distinct actions; pointer users retain the intended card and arrow affordance.

### UI-006: Password recovery drops the page-heading hierarchy

`/account/` presents Mijn account as its main H1. The actual configured recovery route, `/account/wachtwoord-vergeten/`, has **no H1 in main** and presents Wachtwoord vergeten only as a 24px H2. The form is functional-looking, but the standalone mode is rendered as a section without the page heading used elsewhere in the account flow.

Evidence: [password recovery at 768px](ui-audit-2026-11-05/password-recovery-tablet.png).
Owners: `views/woocommerce/myaccount/lost-password.twig:6`; `src/ThirdParty/Account/AccountController.php:323`.

Recommended design: render standalone request/reset/confirmation modes through a consistent account-page heading/shell contract. Preserve the form section hierarchy when the partial is embedded; do not blindly create a second H1 in every caller.

Acceptance: each standalone account mode has one clear page-level heading in main and a consistent hierarchy; validation messages and reset form behavior remain intact. Reset-email delivery was not exercised by this audit.

### UI-007: Cart terminology changes between surfaces

The header's rendered accessible name is Winkelwagen. Its destination is titled Winkelmandje, and feedback links say Winkelmandje bekijken. These are valid Dutch synonyms, but the same object changes name across navigation, destination and action feedback. This is minor copy consistency work, not a broken route.

Owners: `views/components/header-shopping-actions.twig:23`; `views/blocks/cart.twig:2`; `views/components/toast-container.twig:18`.

Recommended design: choose one owned frontend term and reuse its translations for navigation, headings and feedback. Do not change unrelated native/admin terminology without checking its context.

Acceptance: the same cart object has a consistent name in visible and accessible labels, including empty, populated and toast states.

## Source-only follow-ups

These are review candidates, separate from the seven confirmed rendered/DOM findings.

**S-01: Two empty-shopping-state families drift.** `assets/styles/blocks/cart/_cart-empty.scss` and `assets/styles/blocks/checkout/_checkout-empty.scss` duplicate icon/title/body/CTA rules but choose different surface treatments: cream/flat versus white/shadow. The cart state was observed; the checkout-empty variant was not reached in a normal empty checkout route. Consolidate the repeated structure into a shared empty-state pattern with explicit surface variants if both remain supported. Do not describe the unobserved variant as a demonstrated live failure.

**S-02: Toast motion has a different local policy.** `assets/styles/components/_toast.scss:27` defines translated/scaled toast transitions with a spring-like easing, while filter panels explicitly provide reduced-motion behavior in `assets/styles/components/_facet-overview.scss:56`. The toast component has no own reduced-motion override. Confirm the effective compiled cascade under an emulated reduced-motion preference before assigning this a live failure; this audit did not emulate that preference.

## Three changes with the highest return

1. Correct semantic action and muted-text contrast roles across shared controls and adapters.
2. Give commerce listings one local search and a compact first screen that reaches the products sooner.
3. Normalize mobile hit areas and equivalent form/compound-control geometry through the existing shared primitives.

Then remove redundant product-card focus stops, restore the reset page heading and align the small copy differences. A brand redesign or framework migration is unnecessary.

## Critique notes from the design skill

ROUND 1, before-state review.

Seen in one second: warm food photography, a recognizable Mino mark and a clear ordering proposition.

Idea: the physical Mino storefront and food carry the identity; the interface works as an online entrance to the same shop.

Live thing: product configuration updates the price and supports adding an item to the basket.

Layout words: home hero=split; catalog=image hero plus filtered grid; product=split detail; account=paired forms; cart=row plus summary; checkout=form plus summary; phone navigation=sheet.

Assessment: one loaded General Sans family and no horizontal document overflow were measured across the nine core page/viewport combinations. The visual base is coherent. Density and component-role consistency are weaker in the commerce listing and form controls. The home H1 changes from two lines at desktop to three at 390px; that is a copy-fit observation for a later refinement, not a separate runtime defect.

Scores/caps: no numerical award-style score is assigned to this partial route/state audit. Raw house-rule flags are retained as diagnostics rather than converted into an accessibility certificate or a brand-quality grade. Source lint reported 69 FAIL and 33 WARN entries across 331 asset files, including shadows, hairlines and gradients. Many need context: form borders/focus rings and overlays are legitimate, photo scrims are allowed, and the established brown/cream palette is intentional. The standalone full inspector's zero-FAIL gate was not run or claimed.

Top three problems, with screenshots: contrast in [account actions](ui-audit-2026-11-05/account-desktop.png); competing search/hierarchy in [catalog mobile](ui-audit-2026-11-05/catalog-mobile.png); inconsistent control geometry in [cart mobile](ui-audit-2026-11-05/cart-populated-mobile.png).

## Measurements and coverage

[Raw browser measurements](ui-audit-2026-11-05/measurements.json) use CSS pixels. Preview PNGs may be scaled or use a different device-pixel ratio. Each core viewport measurement was accepted only after checking the actual `innerWidth` and `innerHeight`.

| Core surface | 1440 x 900 | 768 x 1024 | 390 x 844 |
| --- | --- | --- | --- |
| Home H1 | 56px, 2 lines | 36px, 1 line | 36px, 3 lines |
| Catalog H1 | 96px, 1 line | 48px, 1 line | 48px, 2 lines |
| Account H1 | 56px, 1 line | 26px, 1 line | 26px, 1 line |
| Horizontal document overflow | None measured | None measured | None measured |

Additional views included product detail and configuration at desktop/mobile, empty and populated cart, populated checkout at desktop/mobile, package and contact pages at tablet width, the configured password-recovery route, mobile navigation open/Escape, and a rejected coupon's inline feedback. The coupon error used the intended brown error treatment. Initial transient image-loading/transition captures and incorrectly guessed English route aliases were not classified as product failures.

An earlier configured-pizza add attempt did not establish a populated basket. A later valid plain-drink configuration succeeded and enabled cart/checkout review. This audit does not assign a backend defect to the earlier attempt. The anonymous one-item basket and invalid coupon exercise were confined to this review session; no order, payment, account, review or email submission was made. The item was removed afterward, a fresh cart-page request confirmed count 0 and the empty state, and the review tab was closed.

Codebase-memory generation: `2026-11-05T09:01:24Z`. Final exact-path checks covered 36 evidence files, with all freshness metadata matching: 14 no-recorded-issue, 19 partial parsing and three unusable parsing. Relevant SCSS/Twig ranges were read directly for source ownership. These are best-effort coverage signals, not an exhaustive absence-of-problems claim. The asset scanner read 331 source files; templates and PHP context owners received separate targeted inspection.

Not live-verified: authenticated account sections, WordPress administration, order-pay/thank-you/failed-payment states, completed form submissions, private preferences/wishlist flows, TV/menu editor/export themes, reduced-motion emulation and an exhaustive full-scroll inspection of every block. Print/TV themes and WordPress platform surfaces have different jobs and were not judged as if they must look identical to the public shop.

No build, dependency install, application formatter or implementation change was performed. The review used the existing shipped site rather than starting or modifying the local Docker stack. Only this report, screenshot evidence and measurements were authored in the repository.
