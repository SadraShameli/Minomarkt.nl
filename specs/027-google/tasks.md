# Tasks: P27 Google Services

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/`. Everything waits for P03 and P04. A task that needs more from another part names it. `[P]` can run side by side with every other `[P]` task whose waits are done. Tests are written next to the code and not run. Nothing is sent to Google. No number of an account, location or project stands in any file.

## Group A: The connection

- [ ] **P27-T001 The client**
  - Files: `apps/medusa/src/lib/google/client.ts`, `permissions.ts`, `connection.ts`, `errors.ts` in the same folder
  - Does: `googleClient(permission)` on `google-auth-library`, the four permissions, reading and saving the encrypted connection, the fingerprint, 30 seconds at most, errors without texts of Google, refusal outside live, a pretend Google for the local shop. Merged first, because P19 uses it
  - Lines: `FR-060`
  - Waits for: nothing
  - Done when: a copied database, a changed client and a missing permission are each refused with their own answer, and no token is in a log
  - Tests: `client.test.ts`, `connection.test.ts`: each refusal, an ended token, no answer, 401, 403, 429, 500
- [ ] **P27-T002 Connecting**
  - Files: `apps/medusa/src/workflows/google/connect.ts`, `apps/medusa/src/workflows/google/finish-connect.ts`, `apps/medusa/src/api/admin/shop/google/connect/route.ts`, `apps/medusa/src/api/admin/shop/google/callback/route.ts`, `apps/medusa/src/api/rules/google.ts`
  - Does: the five steps with state, PKCE, session and person, for the owner only, with the action log
  - Lines: `FR-060`
  - Waits for: P27-T001
  - Done when: an answer works once, for 10 minutes, in the same session, and a permission that was left out is saved as missing
  - Tests: `connect.test.ts`: second use, other browser, other person, 11 minutes, changed client, no lasting token
- [ ] **P27-T003 [P] The part of the settings page**
  - Files: `apps/medusa/src/admin/components/google/connection.tsx`, `apps/medusa/src/admin/i18n/google.ts`
  - Does: state per permission, the button, the return address to copy, and what to do when something is missing, in Dutch with Medusa's own components
  - Lines: `FR-060`
  - Waits for: P27-T002
  - Done when: connected, partly connected, ended and never connected can each be seen
  - Tests: `connection.test.tsx`

## Group B: The menu

- [ ] **P27-T004 [P] The menu page for Medusa**
  - Files: `apps/web/src/app/internal/menu-book/route.ts`
  - Does: title, address, categories and chosen dishes of the one block "Menu book" on the page of the setting "Menupagina", behind the internal key
  - Lines: `Google menu`
  - Waits for: P06, P24-T002 (the block Menu book)
  - Done when: a page that is not published, no block and two blocks each give their own answer
  - Tests: `route.test.ts` in the same folder
- [ ] **P27-T005 [P] Prices and names for the menu**
  - Files: `apps/medusa/src/workflows/google/menu-price.ts`, `apps/medusa/src/workflows/google/menu-labels.ts`
  - Does: the group that drives the price, options cheapest first, cheapest answer of the others, amounts in units and nanos, cutting names and texts
  - Lines: `Google menu`
  - Waits for: P02 (dishes and choices)
  - Done when: a pizza with three sizes and three crusts gives one dish with two options
  - Tests: `menu-price.test.ts`, `menu-labels.test.ts`: no groups, equal prices, a switched off answer, condition, several answers, no answer left, a very long choice
- [ ] **P27-T006 Build and send the menu**
  - Files: `apps/medusa/src/workflows/google/build-menu.ts`, `apps/medusa/src/workflows/google/sync-menu.ts`, `apps/medusa/src/jobs/google-menu.ts`
  - Does: the table "From the menu page to Google", the six steps with their checks, preview without sending, one alert per fault
  - Lines: `Google menu`; `FR-060`
  - Waits for: P27-T001, P27-T004, P27-T005
  - Done when: nothing is replaced unless every check fits, and a failed run leaves the menu at Google as it was
  - Tests: `build-menu.test.ts`, `sync-menu.test.ts`: order and names of sections, hidden, preorder, diets, spicy, two menus, other address, wrong location, switched off, not live
- [ ] **P27-T007 [P] The preview**
  - Files: `apps/medusa/src/api/admin/shop/google/menu/route.ts`, `apps/medusa/src/admin/components/google/menu-preview.tsx`
  - Does: shows sections, dishes, choices and prices as they would be sent, the number of each, and the reason when it cannot be built
  - Lines: `Google menu`
  - Waits for: P27-T003, P27-T006
  - Done when: opening the preview makes no call to Google
  - Tests: `menu-preview.test.tsx`

## Group C: Merchant Center

- [ ] **P27-T008 [P] A dish for Merchant Center**
  - Files: `apps/medusa/src/workflows/google/build-product.ts`
  - Does: the table of fields, with the id `gla_<google_id>`
  - Lines: `Dishes to Merchant Center`; `FR-060`
  - Waits for: P02 (dishes and choices)
  - Done when: the same dish gives the same entry each time, and a dish without `google_id` gives an error with its name
  - Tests: `build-product.test.ts`: offer now and planned, no long text, 12 photos, categories with parents, switched off, sold out, required choice without an answer
- [ ] **P27-T009 Sending and removing**
  - Files: `apps/medusa/src/workflows/google/send-product.ts`, `apps/medusa/src/workflows/google/removed-products.ts`, `apps/medusa/src/subscribers/merchant/dish-changed.ts`
  - Does: insert with a version, delete, the data source, fingerprint and time in `outside_copy`, sending again after 25 days, comparing the whole list every hour, also when the menu is switched off, reading Google's verdict in the first hourly run of each day
  - Lines: `Dishes to Merchant Center`; `FR-060`
  - Waits for: P27-T001, P27-T006, P27-T008
  - Done when: an unchanged dish makes no call, 409 counts as done, one refused dish stops no other, and 115 changes at once keep to 10 calls at a time
  - Tests: `send-product.test.ts`, `removed-products.test.ts`: twice the same, two changes in the wrong order, 24, 25 and 31 days, no data source, 404 at a delete, 429

## Group D: The flows

- [ ] **P27-T010 Browser tests**
  - Files: `tests/browser/google/connection.spec.ts`, `tests/browser/google/menu.spec.ts`, `tests/browser/google/merchant.spec.ts`
  - Does: every scenario of the spec with a pretend Google: connect as owner and as staff, change a dish and see it arrive, switch it off, hide it, the preview, and the ids before and after
  - Lines: `FR-060`; `Google menu`; `Dishes to Merchant Center`
  - Waits for: P27-T003, P27-T007, P27-T009
  - Done when: each scenario has a test with its number in the name, and one test fails when an id of the example dishes changes

## Side by side

| Agent | Tasks |
| --- | --- |
| Starts at once | T001, T005, T008; T004 as soon as P24-T002 is there |
| After T001 | T002, then T003 |
| After T001, T004, T005 | T006 |
| After T006 | T007 (also after T003) and T009 (also after T008) |
| Last | T010 |
