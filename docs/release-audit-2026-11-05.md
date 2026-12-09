# Release additions audit: 2026-11-05

Audited release: `d1a11376a0ba3d8b4088e13d54db9d83d9d51d50`.
Comparison baseline: `9ff329b958ea5a48972736183c0fbc82d1fa8b69`, the completed earlier repair branch. Its merge into release is present in `57c88692`.

Implementation update: all three findings have source repairs on `fix/release-audit-20261105`. The original audit narrative below describes the pre-repair snapshot. See the resolution ledger at the end for commits, observed repaired behavior and remaining limits.

Three actionable P2 findings were independently traced and reproduced. No P0 or P1 finding was established within the reviewed scope. Two findings concern the new Google integrations; the third is an existing account-creation path left outside the new initial-password handling. No application repair, commit, push, production request or provider operation was performed. This report is the only repository change.

The review was performed inline, using codebase-memory MCP for discovery, snippets and bidirectional traces, with direct source and installed dependency contracts for material behavior. It does not repeat the previous 18 findings or claim that the entire repository is free of other bugs.

## Findings

| ID | Priority | Finding | Primary evidence |
| --- | --- | --- | --- |
| REL-001 | P2 | Existing Nextend plaintext secrets become unusable without being encrypted | `src/ThirdParty/Nextend/EncryptedCredentials.php:16-21` |
| REL-002 | P2 | Google menu export ignores mandatory option prices | `src/ThirdParty/Google/BusinessProfile/MenuBookMenuSource.php:105-121` |
| REL-003 | P2 | First-password setup misses passwordless guest-checkout accounts | `src/Helpers/AccountPasswordContext.php:14-20` |

### REL-001: Existing Nextend plaintext secrets become unusable without being encrypted

Trigger: Nextend already has a valid plaintext `client_secret` when the theme adapter boots, for example after importing its native configuration or enabling the adapter on an already configured installation. Nextend natively persists plaintext settings.

`EncryptedCredentials::boot()` registers encryption on `nsl_update_settings_validate_nsl_google`, then feeds the existing stored secret directly to `settings->set()`. The installed `NextendSocialLoginSettings::set()` calls `storeSettings()` directly, bypassing that validation/encryption filter. It therefore saves the same plaintext and invokes the new finalize/decrypt filter. `SecretCipher::decrypt()` rejects non-versioned plaintext, so the adapter substitutes an empty effective secret.

The provider cannot obtain its configured secret on the normal subsequent client-construction path, while the database still contains the plaintext. The startup call intended to refresh settings does not perform a migration. Saving a newly entered secret through the ordinary settings-validation path does encrypt it, so a fresh configuration after adapter activation follows a different path.

Evidence:

- `src/ThirdParty/Nextend/EncryptedCredentials.php:16-21`, `29-34`, `43-53`.
- `.wordpress/plugins/nextend-facebook-connect/class-settings.php:45-47`, `59-62`, `88-91`.
- `.wordpress/plugins/nextend-facebook-connect/providers/google/google.php:175-183`.
- `src/Helpers/SecretCipher.php:29-39`.

Observed probe: actual adapter, Nextend settings class and cipher; in-memory WordPress settings/filter boundaries; synthetic fixture credential only. No real credential was read or printed.

```json
{"existing_plaintext_preserved_in_database":true,"effective_secret_blank":true,"explicit_encrypt_decrypt_control":true}
```

Recommended design: distinguish recognized ciphertext from legacy plaintext at the persistence boundary. Migrate legacy plaintext once through the existing cipher before calling the documented settings setter, verify persistence, then refresh the effective settings. Keep unreadable versioned ciphertext distinguishable from plaintext; do not encrypt it again after salt rotation. Retain the documented operator recovery for genuinely unreadable credentials.

Acceptance: preconfigured plaintext becomes encrypted at rest and remains usable; valid ciphertext is neither changed nor double-encrypted on repeated boot; settings edits still work; wrong-key ciphertext fails clearly without being rewritten as another secret. No migration should log either plaintext or ciphertext.

Confidence: high for the reproduced settings lifecycle. Current production credential format and a real OAuth exchange were not inspected.

### REL-002: Google menu export ignores mandatory option prices

Trigger: a simple WooCommerce product uses the application's required size options, with no available zero-surcharge choice. For example, a EUR 10 base has only an available required Large size priced at +EUR 4.

The website's menu formatter obtains the bound size group and formats the complete base-plus-option price. `MenuBookMenuSource` consumes that same menu catalog to discover products but discards its option/size pricing. For a simple product, `items()` creates one item directly from the WooCommerce product, and `item()` calls `wc_get_price_to_display($product)` without an option-inclusive amount. Google receives EUR 10 even though the configured purchasable size is EUR 14. Multiple priced sizes are also collapsed to the plain base item.

Reachable source chain: CLI/scheduled menu synchronization, `MenuSynchronizer::preview()` or `synchronize()`, `MenuBookMenuSource::build()`, `items()`, `item()`, then the Google payload. No external publication was invoked during this audit.

Evidence:

- `src/ThirdParty/Google/BusinessProfile/MenuBookMenuSource.php:75-85`, `105-121`.
- `src/ThirdParty/ACF/Blocks/MenuBook/MenuBookProductFormatter.php:131-149`.
- `src/Core/Composition/GoogleComposition.php:38-48`.
- `src/Cli/GoogleMenuSyncCommand.php:26-40`.

Observed probe: actual product wrapper, resolved option/group classes, registry, Google source, menu formatter and money payload. Reflection supplied an in-memory resolved registry and invoked the two real projection methods. A tax-neutral WooCommerce boundary isolated the option-price defect from tax conversion.

```json
{"required_size_delta":4,"website_size_prices":{"Large":"14.00"},"google_price":"10.00"}
```

Recommended design: project required purchasable choices through one typed catalog-price owner shared by website/menu/schema/export consumers. Publish available sizes as supported priced options or explicitly labeled items. Add raw deltas before a single WooCommerce display conversion. Do not parse formatted HTML, or publish a base amount that cannot be purchased. Reject unsupported required-option configurations explicitly rather than silently advertising an invalid price.

Acceptance: the example exports EUR 14; multiple sizes retain distinct labels/prices; unavailable zero-delta choices do not lower the advertised price; optional extras do not become mandatory; tax-inclusive/exclusive settings and variable products remain consistent with the catalog. Validate the final payload through the dry-run command before a separately authorized live publication.

Confidence: high. Production option assignments, tax settings and the published Google menu were not inspected. This Google integration was already present in the previous repair branch but explicitly outside the earlier audit's coverage, so it is included in this audit rather than described as a post-baseline regression.

### REL-003: First-password setup misses passwordless guest-checkout accounts

Trigger: a guest opts into account creation at checkout, the paid-order transition creates the customer, and the customer follows the magic link to Account details before choosing a password.

The new `AccountPasswordContext` recognizes an initial password only through `default_password_nag`. Native WooCommerce generated-password registration and Nextend set that state. The application's guest-checkout producer instead calls `wp_insert_user()` with a random password, then issues a magic link without recording that state. Consequently, both account renderers select the ordinary password-change form and omit the setup-email action. WooCommerce correctly requires the unknown current password when that form attempts a change.

This is an integration gap in the new first-password presentation, involving an unchanged producer. It is not evidence that Google-created customers still fail the repaired path, and it does not lock the customer out of magic-link login. The separate lost-password route remains a workaround.

Evidence:

- `src/Helpers/AccountPasswordContext.php:14-20`.
- `src/ThirdParty/Checkout/GuestCheckout.php:92-115`.
- `src/ThirdParty/Account/Sections/AccountEditSection.php:60-68`.
- `views/woocommerce/myaccount/edit-account.twig:44-67`.
- `.wordpress/plugins/woocommerce/includes/class-wc-form-handler.php:440-459`.

Observed probe: actual guest-checkout account-creation method, order wrapper and password context. WordPress user insertion, customer persistence and notification dispatch were inert boundaries. No account or email was created externally.

```json
{"customer_created":true,"magic_link_requested":true,"initial_password_form":false,"setup_url_available":false}
```

Recommended design: have every passwordless account-creation path record generated-password state through a common owner, including guest checkout. Continue using WooCommerce's nonce-protected setup-email/reset flow and retain current-password checks for customers who chose a password. Do not reuse the Google verified-identity scope for an unverified checkout email merely to bypass password registration checks. Existing affected accounts need a provenance-based recovery policy; do not mark every historical checkout customer as passwordless.

Acceptance: Google signup, native generated-password signup and paid guest opt-in all offer secure initial setup; after a successful reset, ordinary password changes require the current password; an existing chosen-password customer's state is preserved when an order is attached. Include repeated payment callbacks and failed account creation in the lifecycle checks.

Confidence: high for the reproduced state/presentation mismatch and the inspected native validation contract. A complete browser/email/reset-key round trip was not executed.

## Coverage

The post-repair comparison contains 142 first-party paths: 61 PHP, nine TypeScript, 37 SCSS and 18 Twig paths, plus configuration, documentation, icon and lockfile changes. Deleted paths and configuration/lockfiles are included in that count. The earlier Google integration added 36 further scope paths, some overlapping the comparison. The review covered the changed behavior and relevant surrounding contracts; file counts are an inventory, not a claim of equally deep analysis of every declaration.

| Area | Review performed |
| --- | --- |
| Customer identity and authentication | All Nextend adapters, shared registration scope and role constraint, registration settings/rate limits, provider email verification and auto-link/login lifecycle, link/unlink URL/nonce contracts, notices, privacy sources and dependency construction |
| Account and checkout presentation | Shared login context, magic-link return handling, password template routing, signed-in initial-password setup, both account renderers, native WooCommerce reset/save handlers, checkout login removal and order-summary replacement entry point |
| Google Business Profile | OAuth state, PKCE, encrypted connections, scope/config binding, transport encoding, resource naming, menu construction and money/label/diet payloads, publication guards, existing-menu checks, CLI/scheduler wiring |
| Assets and UI | Changed lazy-import call sites for counters/sliders/gallery/capture, shared Swiper loader, toast templates/consumer, Vite entry/hot-file handling, WordPress styles, accordion/button/message partial contracts, changed SCSS selectors/tokens and partial references |
| Local development | Port allocation/persistence, Compose wrapper and network/mount changes, readable HTTPS and localhost relay, certificate validation/renewal code, object-cache token reader, URL migration guards, MU-plugin authentication key setup and Make targets |
| Dependencies | Package/Composer version changes and checks against installed code; Nextend lifecycle contracts; Mollie express eligibility/order factory versus pickup hooks; PayPal/Mollie update surfaces and native gateway integration boundaries |

The dependency delta also includes 2,027 paths across 13 plugins: enable-media-replace, google-site-kit, hostinger, litespeed-cache, mollie-payments-for-woocommerce, nextend-facebook-connect, post-duplicator, relevanssi-premium, svg-support, taxonomy-terms-order, tiktok-for-business, woocommerce-paypal-payments and wpmudev-updates. These are vendor updates, including generated assets and bundled libraries. They received integration-focused review, not an exhaustive independent security audit of every vendor implementation or minified asset. Real payment/webhook compatibility remains unverified.

### Graph coverage and source fallback

Graph generation observed: `2026-11-05T07:21:06Z`, with the repository on the audited release commit. Relevant symbol inventories were exhausted for the Nextend and Google class searches. Material findings used snippets plus the exact installed framework implementation, not generic-name call edges.

Exact coverage checks completed for 186 existing scope/evidence paths, split into two requests because the tool accepts at most 128 paths per request. Both path pages were exhausted: 148 reported no recorded issue, 31 partial parsing, five unusable parsing, one exclusion and one unavailable binary lockfile. All three findings' primary PHP paths reported metadata matches. Directory coverage was unavailable for Nextend and Development; the Google directory scope reported an ignored `.DS_Store`. These signals do not prove completeness.

Changed template/style contracts and Nginx configuration were read directly where parsing was partial or unusable. The Google SVG was read as source, dependency manifests/version deltas were inspected as configuration, and the binary Bun lock was not treated as graph evidence. Installed Nextend registration/notice ranges were checked directly because portions of that file family are only partly indexed. Some graph edges resolve unrelated PHP methods with the same short name; such edges were not accepted as evidence of actual hook behavior.

## Executed verification

Five isolated PHP probe programs exercised actual application owners with explicit inert boundaries:

1. Required-size price projection: confirmed website EUR 14 versus Google EUR 10.
2. Guest-checkout account creation: confirmed no initial-password state or setup URL.
3. Nextend settings lifecycle: confirmed unchanged plaintext persistence and empty effective secret, with a successful explicit encryption/decryption control.
4. Owner OAuth state/PKCE/local relay controls: valid round trip, replay/alteration/session/config rejection, the standard S256 reference vector and production/foreign-host rejection passed. An initial fixture-global name collision was corrected before the probe passed; it was not an application defect.
5. Development port allocator: distinct loopback allocation, stable saved values and rejection of malformed saved configuration passed. Only scratch-directory settings were written; the repository's local port file was not changed.

The first three programs deliberately assert that the observed defects reproduce. Their successful execution does not mean those defects are repaired. None bootstrapped WordPress, touched a real database, sent a message or called Google.

Read-only static checks all exited successfully:

- `bun run typecheck`
- `bun run eslint`
- `bun run stylelint`
- `composer run phpstan`
- `vendor/bin/twig-cs-fixer lint .`: 178 files, zero notices, warnings or errors

No format/fix command or frontend build was run. Dependencies were not installed or changed. Temporary probes and logs were removed after their results were recorded here.

## Rechecked and discarded candidates

- Removing the duplicate checkout login panel does not remove the intended checkout-return route: the loyalty/order-summary sign-in entry still uses `MagicLinkReturn::Checkout->accountUrl()`.
- The Google local relay's fixed destination, production environment guard and exact localhost-host check were retained. A live consent flow was not performed.
- Google signup's verified-email check and customer-role constraint are present. No elevated-role registration bypass was demonstrated.
- Nextend's native unlink nonce and provider identity checks were verified from its installed source. No authorization bypass was established.
- Mollie's new express UI is restricted to block checkout. Its direct order factory does not run classic checkout-process validation, which is a boundary to check before adopting block/express checkout with this application's pickup fields. That was not presented as a demonstrated regression in the current classic flow.
- Dynamic imports retain the installed Swiper exports and global stylesheet path, and capture failures still propagate through the existing export error handling. No reproducible lazy-loading failure was established.

## Limits and repository state

No live browser, complete WordPress boot, real email/reset link, production catalog/credential inspection, database-backed concurrency, gateway payment/refund/webhook, provider consent or Google publication was exercised. The project has no retained automated application suite, and this audit adds no test scaffolding. Visual appearance was reviewed through source contracts only, without screenshots.

Release was initially clean. Its HEAD remained `d1a11376a0ba3d8b4088e13d54db9d83d9d51d50` during the review. The previous `BUGS.md` deletion was preserved. Only this new report was authored; no fixes, commits, pushes, merges or deployments were made by this audit.

## Resolution ledger: 2026-11-05

| Finding | Repair | Commit |
| --- | --- | --- |
| REL-001 | Encrypt legacy plaintext before invoking Nextend's setter, verify persistence, and preserve recognized ciphertext across repeat boot and salt rotation. Missing/empty settings retain their semantics. | `6b935f6e` |
| REL-002 | A shared typed catalog-price owner supplies complete prices to website size/option formatting, structured offers and Google export. Required independent single-choice groups expand into distinct priced items; variation tax classes remain attached to their own prices. | `6b698874` |
| REL-003 | Guest account creation records native generated-password state through a common owner. Account details retains current-password validation and provides a nonce-protected email recovery action to existing accounts without inferring their password history. | `0ea97e1f` |

The three reported failures were observed against unchanged source before their respective repairs. Four scratch probe programs then passed against the repaired code:

- Actual Nextend settings/cipher lifecycle: plaintext migration, stable ciphertext, reloaded settings, salt rotation without double wrapping, failed persistence, and missing/empty setting updates.
- Actual guest-account/password-state owners: initial setup state, repeated callbacks, preserved existing accounts, failed insertion and rejected metadata-write failure. No historical customer state was rewritten.
- Actual configured-price, Google, menu formatter and schema owners: matching EUR 15.26 prices for a EUR 10 base plus EUR 4 option at 9% tax; exclusive/inclusive/tax-neutral modes; unavailable and optional choices; multiple required groups; variation-specific 21% tax; negative and positive mandatory adjustments; plain products; and distinct options on 140-character product names.
- Actual Twig account markup: initial accounts receive setup controls; ordinary accounts retain current-password fields and secure email recovery.

Google publication rejects unavailable mandatory choices, required conditional/multiselect configurations, and more than 128 independent required-choice combinations instead of advertising an unpurchasable base price. Unsupported structured offers are omitted with an explicit diagnostic. Other product schema data remains available. Long product labels are shortened to preserve distinct option labels; option names too long to fit are rejected explicitly. A separate red-first label-collision probe demonstrated why preserving the suffix is necessary.

Every fix commit passed the complete pre-commit `make lint` gate, including formatting, TypeScript, ESLint, Stylelint, Twig and PHPStan level 8. No checker weakening, suppression, dependency installation or frontend build was introduced. Isolated worktree dependencies were copied from the existing checkout and are ignored by Git.

The repaired-source probes used inert WordPress/user/HTTP boundaries and did not create real accounts, email recipients or Google publications. Native browser/OAuth/reset-email end-to-end acceptance and a live Google menu dry run remain unverified. The requested merge into release invokes the repository's existing Hostinger deployment workflow; no separate production mutation was used to validate these fixes.
