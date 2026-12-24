# CLAUDE.md

Mandatory conventions for Claude Code and contributors. Match them exactly: they override default behavior.
Bias to caution and correctness over speed.

## Code style (hard rules)

- **No prose, rationale, or section comments, ever, in *any* file type** (PHP, TypeScript/TSX, JS, SCSS/CSS, Twig). No `//`, `/* … */`, or section-divider comments anywhere: CSS/SCSS is **not** exempt. Code must read self-explanatory. The *only* exception is **type-only docblocks**: `@param`/`@return`/`@var` carrying `array<K,V>` generics and other types PHPStan level 8 needs. Never write a comment that explains *why* or *what* in words.
- **No inline rationale in comments**: if the why is non-obvious, surface it in the PR, not in code.
- **Namespace mirrors the folder path.** `src/Helpers/AllergenConflict.php` → `App\Helpers\AllergenConflict`. `src/ThirdParty/Woo/CartAjax.php` → `App\ThirdParty\Woo\CartAjax`. PSR-4 root: `App\` → `src/`.
- **Match the file's existing style exactly**: indentation, brace placement, array syntax, trailing commas. Never reformat adjacent code.

## Type safety (PHP)

- **Enums over string literals** for every fixed value set. `enum MyStatus: string { case Active = 'active'; }` not `const ACTIVE = 'active'`.
- **`readonly` properties everywhere possible.** Prefer `readonly` classes and constructor promotion.
- **`declare(strict_types=1)` in every PHP file.**
- **`final` on classes** unless inheritance is required. Never leave a class open by default.
- **No untyped arrays for payloads.** Model data with typed readonly classes or enums.
- **Max OOP.** Model behaviour with classes, interfaces, enums and abstract bases, no loose procedural helpers; introduce an interface whenever there will be more than one implementation. No untyped associative payload arrays passed around: use `final readonly` DTOs/value objects.
- `array<KeyType, ValueType>` PHPStan generics on all array return/param types.
- Maximum PHPStan level 8 is the floor: don't suppress errors, fix them.

## Type safety (TypeScript)

- **Enums or `as const` over plain string literals** for fixed value sets.
- **No `any`.** Type external data at the boundary; use `unknown` + type guards inward.
- Strict null handling: never assume a nullable is set without a guard.

## Styles (SCSS & CSS)

- **Every stylesheet is a nested-BEM `.scss` in the lint pipeline**: one root block with `&__element` / `&--modifier`, alphabetical properties, `order/order` respected. **Never ship flat or plain `.css`.** Styles co-located with React/TS are no exception: write a `.scss` partial and `import` it.
- **Only `var(--color-*)` or `var(--bs-*)` for all colors**: no hex, no rgb literals, no named colors, and **no hex fallbacks inside `var()`** (never `var(--color-x, #fff)`). The tokens always exist on the front end; if one is missing, add the token; don't hardcode.
- **Never red for errors, warnings, or destructive actions**: no `var(--bs-danger)` or any red. Error/warning *text* uses `var(--color-primary-700)`; destructive icon buttons (trash/remove) stay neutral (`var(--color-primary-950)`) with **no hover/focus colour change**.
- Alpha transparency via `color-mix(in srgb, var(--color-*) <pct>%, transparent)` (the established pattern), never raw channel literals.
- **No ID selectors.**
- **No cross-importing from `abstracts/`** in component partials: only the main entry point imports abstracts.
- BEM naming matching the existing component namespace (e.g. `mino-product-card__element--modifier`).

## Twig

- Use `cs()` for multi-class composition, `__()` for all user-visible strings.
- No logic beyond simple conditionals and loops: move PHP logic to the context builder.

## Working discipline

- **Surgical changes.** Touch only what the task needs. Don't refactor, reformat, or improve adjacent code.
- **Single source of truth.** Never re-derive what's already centralized. If a value is computed once, reuse it.
- When two patterns conflict, pick the more recent/tested one, explain why, and flag the other for cleanup; don't blend them.
- **Fail loud.** Never report "done" if anything was skipped or uncertain. Surface the gap instead.

## Architecture patterns

- **Static context builders** (`CartContext`, `DashboardContext`, etc.) are the pattern for assembling Twig context: `final` class, `static build(): array`. Don't introduce instance state.
- **`Bootable` services** register WordPress hooks in `boot()`. They are instantiated by `ServiceList`: add new services there, not inside other services' `boot()`.
- **Helpers** (`src/Helpers/`) are stateless or use a static request-scoped cache (`private static ?T $cache = null`). No constructor injection.

## Verification

Run these **once** after all edits are complete, never repeatedly or while edits are still in progress:

```bash
composer run lint       # php-cs-fixer + twig-cs-fixer + phpstan
bun run typecheck       # tsc, covers .ts and .tsx
bunx eslint assets      # TypeScript lint
bunx stylelint "assets/**/*.scss"
```

- **Never run `bun run build` / `vite build`**: the user builds. Verify only with the lint/typecheck/stylelint commands above (plus `bun install` when adding a dependency).
- `bun run test:e2e` orders, pays and scrolls through the local site like a customer (`tests/e2e`, see README.md). Run it once after a change to ordering, prices, paying, bars, messages, the homepage opening or Google tags. It has no tests for forms, account and search: verify those manually via the browser.
