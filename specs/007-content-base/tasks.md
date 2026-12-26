# Tasks: P06 Content Base

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/`. Nobody runs a test, lint, format, type check or build. `[P]` means: can run side by side with the other `[P]` tasks whose waits are met. Every task waits for P01-T006 and P01-T009. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits".

## Frame

- [x] **P06-T001** Make Payload start inside the site, in Dutch.
  - Files: `apps/web/src/payload.config.ts`, `apps/web/src/app/(payload)/layout.tsx`, `apps/web/src/app/(payload)/admin/[[...segments]]/page.tsx`, `apps/web/src/app/(payload)/admin/[[...segments]]/not-found.tsx`, `apps/web/src/app/(payload)/admin/importMap.js`, `apps/web/src/app/(payload)/api/[...slug]/route.ts`
  - Holds: own database; `push` off, tables only by migrations; Dutch; GraphQL and telemetry off; `csrf` with the shop's own address; upload limit of the plan; jobs every minute; folders with browsing
  - Lines: FR-055
  - Waits for: nothing more
  - Done when: `/admin` opens with an empty shop and every text of Payload itself is Dutch
- [x] **P06-T002** Write the maker of the lists, with its unit tests.
  - Files: `apps/web/src/content/lists/make-lists.ts`, `apps/web/src/content/lists/make-lists.test.ts`, `apps/web/src/content/lists/.gitignore`
  - Holds: the four folders of the plan; order of the alphabet; the blocks twice, once with their fields for Payload and once with the part that shows them for the site, so Payload's own commands load no page; an empty folder gives an empty list; two files with the same slug stop it with both names
  - Lines: FR-055
  - Waits for: P06-T001
  - Done when: a new block, global, plugin or design appears after the start without a change in a shared file

## Sign-in and rights

- [x] **P06-T003** [P] Ask Medusa who the person is, with unit tests.
  - Files: `apps/web/src/content/sign-in/{medusa-staff,cookies,own-origin}.ts`, `apps/web/src/content/sign-in/medusa-staff.test.ts`
  - Holds: `exchange` and `check` of P03 (P03-T017) with `x-site-key`; the two cookies of the plan; own origin for every change; 3 seconds, and no answer counts as not signed in
  - Lines: FR-055
  - Waits for: P06-T001
  - Done when: the tests cover a good answer, a refusal, no answer, an answer in another shape, and a request from another website, from the staff address and without an origin
- [x] **P06-T004** Make the site's side of the staff sign-in and the file for a customer's session, with unit tests.
  - Files: `apps/web/src/content/sign-in/strategy.ts`, `apps/web/src/content/sign-in/strategy.test.ts`, `apps/web/src/content/collections/users.ts`, `apps/web/src/content/admin/{to-staff-address,leave,owners-only}.tsx`, `apps/web/src/app/staff/start/route.ts`, `apps/web/src/app/staff/callback/route.ts`, `apps/web/src/app/staff/leave/route.ts`, `apps/web/src/server/session.ts`, `apps/web/src/server/session.test.ts`
  - Holds: steps 1, 3, 5 and 6 of the plan; one sentence for staff who are no owner; `readSession`, `writeSession` and `clearSession` for the cookie `__Host-mino_customer`, by the section "The session of a customer"
  - Lines: FR-055
  - Waits for: P06-T003
  - Done when: scenarios 1 to 6 of the spec can be followed on the local shop, and no other file of the site names the cookie of a customer
- [x] **P06-T005** Write the access rules, with their unit tests.
  - Files: `apps/web/src/content/access/{owner,planned-job,published-file,nobody}.ts`, `apps/web/src/content/access/access.test.ts`
  - Holds: the table "Who may do what" of the plan
  - Lines: FR-055, FR-070
  - Waits for: P06-T004
  - Done when: every cell of that table has a test, also a list of files asked by a visitor and a planned job that tries to change a title

## Photos

- [x] **P06-T006** Make the photo collection, with its unit tests.
  - Files: `apps/web/src/content/collections/media.ts`, `apps/web/src/content/hooks/clean-svg.ts`, `apps/web/src/content/hooks/clean-svg.test.ts`, `apps/web/src/content/collections/media.test.ts`
  - Holds: the table "Photos" of the plan; Dutch refusals; response headers for SVG; hidden `oldAddress` and `oldId`
  - Lines: FR-070, Photos, All content
  - Waits for: P06-T005
  - Done when: the tests upload a photo with a place in it, a turned photo, a see-through PNG, a moving GIF, a text file called `.jpg`, a file above the limit, and SVG files with a script, an event, foreign content and `javascript:`
- [x] **P06-T007** [P] Guard the folders, with unit tests.
  - Files: `apps/web/src/content/folders/{not-below-itself,only-empty}.ts`, `apps/web/src/content/folders/folders.test.ts`, `apps/web/src/content/folders/settings.ts`
  - Holds: the two refusals with a Dutch reason; the rights of T005 on Payload's folder collection
  - Lines: FR-055, Photos
  - Waits for: P06-T005
  - Done when: the tests cover a folder in itself, in its child and in its grandchild, and deleting an empty and a full folder
- [x] **P06-T008** [P] Show photos in the right size.
  - Files: `apps/web/src/server/photo.ts`, `apps/web/src/server/photo.test.ts`, `apps/web/src/components/photo/photo.tsx`, `apps/web/src/content/photo-settings.ts`
  - Holds: widths, AVIF and WebP of the plan; `sizes` per place; focus point; alternative text; the first photo of a page loads at once, all others when they come near; the settings that the lead puts into `next.config.ts`
  - Lines: Smaller copies of new photos, Photos
  - Waits for: P06-T006
  - Done when: a page shows a photo from Payload and one from a dish through the same component, and no job for copies exists
- [x] **P06-T009** Replace a photo everywhere, with tests against a started Medusa.
  - Files: `apps/medusa/src/workflows/content/{replace-photo,photo-use}.ts`, `apps/medusa/src/workflows/content/replace-photo.test.ts`, `apps/medusa/src/api/internal/photos/route.ts`, `apps/medusa/src/api/admin/shop/photos/route.ts`, `apps/medusa/src/api/rules/content.ts`, `apps/web/src/app/internal/photos/route.ts`, `apps/web/src/content/hooks/photo-changed.ts`, `apps/web/src/content/hooks/photo-in-use.ts`
  - Holds: number and address of the photo at product images, thumbnails, categories, packages and terms, and at the settings `company.logo` and `restaurant.photo`, which are saved with a version like every setting; undo of each write; the answer where a photo is used; searching photos by name and folder for the dashboard, only for the owner; the mark "nog doorgeven"
  - Lines: FR-055, Photos
  - Waits for: P06-T006, P03-T005, P03-T023
  - Done when: the tests replace a photo that is used in all seven places, repeat it, and refuse to delete a used one

## Content

- [x] **P06-T010** Write the shared fields, with their unit tests.
  - Files: `apps/web/src/content/fields/{address,link,button,photo,rich-text,shop-items,old-record}.ts`, `apps/web/src/content/fields/address.test.ts`, `apps/web/src/content/admin/{shop-items,missing-shop-items}.tsx`, `apps/web/src/content/hooks/missing-shop-items.ts`
  - Holds: cleaning and refusing an address; fixed addresses of the shop that no page may take; choosing dishes, categories and packages by name; the panel with pages that point to something that is gone
  - Lines: FR-055, All content
  - Waits for: P06-T005, P06-T016
  - Done when: scenario 19 of the spec can be followed, and `cart`, `account`, `product` and the other fixed addresses are refused
- [x] **P06-T011** [P] Make pages, articles and topics.
  - Files: `apps/web/src/content/collections/{pages,articles,topics}.ts`, `apps/web/src/content/plugins/seo.ts`
  - Holds: fields of the plan; blocks from the made list; drafts, planning, 50 versions, copying, own order; password; search title and description with the help text of today
  - Lines: FR-055, All content, "Quote, partner logo, question, article"
  - Waits for: P06-T002, P06-T006, P06-T010
  - Done when: the owner can make, copy, order, plan, publish and restore a page and an article
- [x] **P06-T012** [P] Make questions, their groups, quotes and partner logos.
  - Files: `apps/web/src/content/collections/{questions,question-groups,quotes,logos}.ts`
  - Lines: "Quote, partner logo, question, article", FR-055, All content
  - Waits for: P06-T006, P06-T010
  - Done when: every field of that line in the inventory is there, with drafts, versions and own order
- [x] **P06-T013** [P] Make the three menus, with unit tests.
  - Files: `apps/web/src/content/collections/menus.ts`, `apps/web/src/content/collections/menus.test.ts`
  - Holds: main, footer and legal, one of each; the fields `Tekst overzichtslink`, `Link onderaan submenu`, `Pakketten in submenu`, `Menusecties in submenu` and the picture, with today's help texts; items one level deep
  - Lines: Menu item, FR-055, All content
  - Waits for: P06-T006, P06-T010
  - Done when: a second main menu is refused and each field stands under the condition that it has today
- [x] **P06-T014** [P] Make the frame of the menu designs.
  - Files: `apps/web/src/content/collections/menu-designs.ts`
  - Holds: the six designs `classic`, `creme`, `trifold`, `table`, `grillmenu`, `menucard`; the settings of the chosen one from the made list; own order; drafts and versions
  - Lines: FR-055, All content
  - Waits for: P06-T002, P06-T010
  - Done when: a file of P24 in `content/designs/` shows its settings only at its own design
- [x] **P06-T015** [P] Make redirects and unknown addresses.
  - Files: `apps/web/src/content/plugins/redirects.ts`, `apps/web/src/content/collections/unknown-addresses.ts`, `apps/web/src/content/admin/make-redirect.tsx`
  - Holds: Payload's redirects plugin with only 308; target in the content, in the shop (kind and Medusa id) or an own address; made by the owner, by itself or by the move; on and off; the button that turns an unknown address into a redirect
  - Lines: FR-055
  - Waits for: P06-T010
  - Done when: the owner can add, change, switch off and find a redirect, and sort unknown addresses by times and last seen

## Reading

- [x] **P06-T016** Write the door to Medusa, with its unit tests.
  - Files: `apps/web/src/server/shop.ts`, `apps/web/src/server/shop.test.ts`, `apps/web/src/server/cache-names.ts`
  - Holds: one typed function per address of store-api.md; both keys; the visitor's address; the shared schema on every answer; cache names for menu, dish, package, category, settings and hours; `no-store` for everything of a visitor; 10 seconds
  - Lines: FR-055
  - Waits for: P06-T001, P02-T002, P02-T004
  - Done when: no other file of the site knows Medusa's address, and the tests cover no answer, an answer in another shape and a `ShopProblem`
- [x] **P06-T017** Write the door to Payload, with its unit tests.
  - Files: `apps/web/src/server/content.ts`, `apps/web/src/server/content.test.ts`
  - Holds: a function per collection and global, also the icon and the social picture of `site`, by address, by id and as a list, for P05, P15, P23, P24 and P25; the usual address when a link of `page-links` is empty; cache names; the start of the clock for planned pages; no draft, password or hidden field in an answer
  - Lines: FR-055, All content
  - Waits for: P06-T011, P06-T012, P06-T013, P06-T014, P06-T015, P06-T018
  - Done when: the tests ask a draft, a planned page, a page with a password and a page that is gone, and get nothing that a visitor may not see
- [x] **P06-T018** [P] Make the globals `site` and `page-links`.
  - Files: `apps/web/src/content/globals/{site,page-links}.ts`
  - Holds: `site` with the icon and the standard picture for social media, with a help text that says that logo and photo of the business are in the dashboard under Instellingen; `page-links` with the ten links of the plan, also the welcome page
  - Lines: FR-055, All content
  - Waits for: P06-T002, P06-T006, P06-T010
  - Done when: both have versions, and a link can only point to a page that is live
- [x] **P06-T019** Refresh the site, with unit tests.
  - Files: `apps/web/src/app/internal/refresh/route.ts`, `apps/web/src/app/internal/refresh/refresh.test.ts`, `apps/web/src/content/hooks/refresh.ts`, `apps/medusa/src/subscribers/site/refresh.ts`, `apps/medusa/src/subscribers/site/refresh.test.ts`
  - Holds: names only from `cache-names.ts`, also all at once for `refresh-site` of P28; `x-site-key`; a hook for all collections and globals, also after deleting, restoring and the planned job; the two events of Medusa; no error for the person who saves when the refresh fails
  - Lines: FR-055
  - Waits for: P06-T016, P06-T017
  - Done when: a changed page, dish and setting are on the site at the next visit, and within 60 seconds when the message is lost
- [x] **P06-T020** Make the previews, with unit tests.
  - Files: `apps/web/src/app/(site)/voorbeeld/route.ts`, `apps/web/src/app/(site)/voorbeeld/[collection]/[id]/page.tsx`, `apps/web/src/content/admin/live-preview.tsx`, `apps/web/src/server/preview.ts`, `apps/web/src/server/preview.test.ts`
  - Holds: the two ways of the plan; `noindex` and `no-store`; one hour; only the dish that the code names
  - Lines: FR-055, All content
  - Waits for: P06-T016, P06-T017
  - Done when: the tests refuse a code that is too old, changed, or for another dish, and a page preview without the owner's session
- [x] **P06-T021** [P] Close a page with a password, with unit tests.
  - Files: `apps/web/src/server/page-password.ts`, `apps/web/src/server/page-password.test.ts`
  - Holds: `openPage`, the signed cookie `mino_page_<page id>`, the limit "Page password"; the function and texts that P23 puts in its screen
  - Lines: All content
  - Waits for: P06-T017
  - Done when: scenario 18 holds in the tests, also after the password was changed
- [x] **P06-T022** [P] Clean up old content data, with unit tests.
  - Files: `apps/web/src/app/internal/clean-up/route.ts`, `apps/web/src/app/internal/clean-up/clean-up.test.ts`
  - Holds: unknown addresses after 90 days, finished jobs of Payload after 7 days, photos with the mark "nog doorgeven" sent again
  - Lines: FR-055
  - Waits for: P06-T009, P06-T015
  - Done when: the answer has the numbers that `job_run` stores

## Data and tests

- [x] **P06-T023** [P] Load invented content.
  - Files: `apps/web/src/content/start-data/{010-photos,020-content,160-pages,170-menus}.ts`
  - Holds: P01's lists of invented pages and photos; folders in folders; a draft, a planned page, a page with a password, a redirect, an unknown address and a block with a dish that is gone
  - Lines: FR-055
  - Waits for: P06-T017
  - Done when: `bun run local` shows a filled Payload, and loading twice gives the same
- [x] **P06-T024** [P] Write the browser tests for sign-in and rights.
  - Files: `tests/e2e/content/{sign-in,rights}.spec.ts`
  - Holds: scenarios 1 to 6; every address of Payload asked without a session, as staff and as owner; a request from another origin
  - Lines: FR-055, FR-070
  - Waits for: P06-T023, P01-T018, P03-T017
  - Done when: each scenario has a test and is in P01's list of flows
- [x] **P06-T025** [P] Write the browser tests for photos and pages.
  - Files: `tests/e2e/content/{photos,folders,pages,preview,refresh}.spec.ts`
  - Holds: scenarios 7 to 23; a photo of 12 MB and one of 19 MB, sent through the shop's own address with the proxy running, come back whole, and one of 21 MB is refused
  - Lines: FR-055, FR-070, Photos, Smaller copies of new photos, Menu item, "Quote, partner logo, question, article", All content
  - Waits for: P06-T019, P06-T020, P06-T021, P06-T023
  - Done when: each scenario has a test, also on a phone for the pages that visitors see
- [x] **P06-T026** Compare this part with its lines.
  - Files: `specs/007-content-base/checklists/content.md`
  - Holds: every field in the inventory's "Fields per kind of content" that belongs here, next to the field in Payload; every word of FR-055 next to the screen and the part that has it
  - Lines: FR-055, FR-070, Photos, Smaller copies of new photos, Menu item, "Quote, partner logo, question, article", All content
  - Waits for: P06-T022, P06-T024, P06-T025
  - Done when: nothing is open, and a missing screen of another part is reported to the lead

## Order

| Together | Tasks |
| --- | --- |
| First | T001 |
| Then | T002, T003, T016 |
| Then | T004, then T005 |
| Then | T006, T007, T010 |
| Then | T008, T009, T011, T012, T013, T014, T015, T018 |
| Then | T017 |
| Then | T019, T020, T021, T022, T023 |
| Then | T024, T025 |
| Last | T026 |
