# Stable initial slider layout

Date: 2026-11-05. Branch: `fix/ui-consistency`.

## Reproduced failure

The product selection on `/afhalen/huiswaard/` relied on Swiper to assign slide widths after the shared dynamic import resolved. Its stylesheet was already loaded, but the vendor's default slide width was 100%. At a 1280px viewport, the slider's 1108px content area therefore produced a 1108px square product image before initialization. After initialization, that same image was 202.40px wide. The card height changed from 1218px to 330.79px.

The before-state was measured by destroying the real initialized Swiper instance with its documented cleanup, returning the rendered slider to its uninitialized markup and styles. This was a deterministic reproduction of the missing initial geometry, not a throttled network recording.

## Change

Responsive column counts and spacing now live in the shared Swiper stylesheet. Slide width is derived from those CSS properties before JavaScript runs. The block initializer uses `slidesPerView: auto` and reads the same CSS spacing before initialization and resize. The previous JavaScript breakpoint geometry is removed, so CSS and JavaScript cannot independently define different responsive layouts.

This covers compact and regular product selections, package sliders, logos, quotes, testimonials, and the existing featured/media slider profiles. Gallery slides retain their component-owned sizing. Duplicate logo spacing and the quote slider's conflicting 140% width rule are removed.

Before initialization, the content remains visible in a native horizontal scroll area with scroll snapping. Navigation controls remain hidden while their space is reserved. Swiper adds navigation and interaction when available. If a visitor has already scrolled the native row, initialization preserves the nearest product instead of resetting to the beginning.

The shared dynamic import remains lazy. No new dependency, loading overlay, arbitrary timeout, visibility gate for the product content or fixed-height workaround is introduced.

## Executed checks

- A script-free iframe loaded the real server-rendered page and styles. With zero scripts and no Swiper instance, the product image and slide remained 202.40px wide; native horizontal scrolling was available and inactive controls were hidden.
- A delayed-module iframe loaded the real slider entry point only after native scrolling. Its card remained 330.79px high and its slide remained 202.40px wide through initialization. The active product position was preserved and native scroll offset was cleared when Swiper took ownership.
- Resize checks covered 390, 768, 992, 1200 and 1440px, including returning to phone width. CSS slide width plus spacing matched Swiper's settled navigation grid; spacing changed correctly between 16px and 24px.
- The next-product button advanced the actual slider to index 1 with the expected translation.
- Actual home, product listing, pickup-area and product-detail routes were inspected. Compact products, package sliders, quotes and the product gallery initialized with the expected sizing. No horizontal document overflow was observed in the measured pickup viewports.

Eight isolated profile fixtures used the real slider entry point: regular/compact products, packages, logos, featured, quotes, testimonials and media. Every profile retained the same slide width before and after initialization. Final visual review and repository-gate results are recorded in the accompanying PR validation. No checkout, order or payment was submitted. No production build or deployment was run. A real browser with scripts globally disabled, actual network throttling and Safari/Firefox were not exercised; the script-free and delayed-module iframe probes isolate the loading states in the shared Chromium browser.
