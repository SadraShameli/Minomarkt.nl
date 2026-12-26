# Tasks: P25 Being Found

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Paths start in `shop/`. In this file `W` stands for `apps/web/src`. Nobody runs a test, lint, format, type check or build. `[P]` means: can run side by side with the other `[P]` tasks whose waits are met. Every task waits for P06-T010. "Waits for" names what comes on top of that, as in [roadmap.md](../001-nextjs-shop/roadmap.md), "Exact waits".

## Addresses

- [ ] **P25-T001** Write the rules that turn an address into an answer, with their unit tests.
  - Files: `W/features/addresses/{index,resolve,fixed-addresses,types}.ts`, `W/features/addresses/resolve.test.ts`
  - Holds: the four answers; the order of the plan; cleaning and slash in the same step; the fixed table, also `/kennisbank-onderwerp/<topic>/` to `/kennisbank/?_kb_category=<topic>`; the old addresses that other parts answer stay untouched; at most 5 steps; what stands after `?` is kept
  - Lines: FR-058, FR-059, SC-008
  - Waits for: P06-T015
  - Done when: every row of the fixed table, every machine address of machine-addresses.md and scenarios 1 to 3, 5, 6 and 8 have a test. The function reads nothing by itself
- [ ] **P25-T002** Make the address book, with its unit tests.
  - Files: `W/features/addresses/address-book.ts`, `W/features/addresses/address-book.test.ts`, `W/app/internal/addresses/route.ts`
  - Holds: all kinds of pages through `shop.ts` and `content.ts`; again every 10 seconds, at once for an unknown address, at most once a second; the old list when it fails
  - Lines: FR-058, SC-008
  - Waits for: P25-T001, P06-T017
  - Done when: the tests cover a new page, a page that went away, no answer, and a start without a list
- [ ] **P25-T003** Give the proxy its one function, with unit tests.
  - Files: `W/features/addresses/answer-for.ts`, `W/features/addresses/answer-for.test.ts`
  - Holds: `answerFor(request)`; 308 and 404 before the page starts; files, Payload, internal and machine addresses untouched; any fault lets the request through
  - Lines: FR-058, SC-008
  - Waits for: P25-T002
  - Done when: the lead can call it in `proxy.ts` with one line, and the tests show that a `POST` to a machine address is never redirected
- [ ] **P25-T004** [P] Make redirects after a rename in Payload, with unit tests.
  - Files: `W/content/plugins/moved-addresses.ts`, `W/content/plugins/moved-addresses.test.ts`
  - Holds: hooks on pages, articles and topics; making, switching off, no double ones; refusing a circle or a redirect from a live page
  - Lines: FR-058, FR-059
  - Waits for: P06-T011, P06-T015
  - Done when: scenarios 3 to 7 have a test, also when a draft is saved (nothing happens) and when a planned page goes live
- [ ] **P25-T005** [P] Report renamed dishes, packages, categories, tags and terms, with tests against a started Medusa.
  - Files: `apps/medusa/src/subscribers/addresses/moved.ts`, `apps/medusa/src/subscribers/addresses/moved.test.ts`, `apps/medusa/src/jobs/moved-addresses.ts`, `apps/medusa/src/jobs/moved-addresses.test.ts`, `W/app/internal/moved/route.ts`, `W/app/internal/moved/moved.test.ts`
  - Holds: Medusa's events for products, categories and tags, compared with `metadata.reported_address`; `shop.address.changed` for terms; `x-site-key`; the same message twice gives one redirect; the job `moved-addresses`, every hour with `defineJob`, which sends every address again that differs from the reported one
  - Lines: FR-058, FR-059
  - Waits for: P04-T007, P10-T004
  - Done when: a category that is renamed in Medusa's own screen, and a term that is renamed or joined, redirect within one minute, also after a second rename; a rename while the site was silent, and one whose event got lost, redirect after the next turn of the job
- [ ] **P25-T006** [P] Keep old photo addresses working, with unit tests.
  - Files: `W/features/addresses/old-photo.ts`, `W/features/addresses/old-photo.test.ts`, `W/app/wp-content/uploads/[...file]/route.ts`
  - Lines: FR-058
  - Waits for: P06-T006
  - Done when: the tests find a photo by its full name, a small copy, an AVIF copy, and give 404 for a name that is not there
- [ ] **P25-T007** [P] Remember unknown addresses, with unit tests.
  - Files: `W/features/addresses/unknown.ts`, `W/features/addresses/unknown.test.ts`
  - Holds: the limits of the plan; never what stands after `?`; after the answer has gone out
  - Lines: FR-058
  - Waits for: P25-T003
  - Done when: the tests cover an address with an email address in it, 1,000 invented ones in a minute, and the same one twice

## Titles and sharing

- [ ] **P25-T008** [P] Write titles and descriptions, with their unit tests.
  - Files: `W/features/findability/{index,titles,descriptions}.ts`, `W/features/findability/titles.test.ts`
  - Holds: the table "Titles and descriptions" of the plan, word for word as today
  - Lines: FR-059
  - Waits for: P06-T017
  - Done when: each row has a test, also 60 and 160 signs exactly, a dish without text, and signs such as `&`
- [ ] **P25-T009** Write the metadata per type of page, with unit tests.
  - Files: `W/features/findability/metadata.ts`, `W/features/findability/metadata.test.ts`, `W/features/findability/social-photo.ts`
  - Holds: canonical, robots, social media, icons, the link to the feed; one function per type that the pages of P11, P13, P14, P15 and P23 call
  - Lines: FR-059
  - Waits for: P25-T008
  - Done when: every row of "Addresses for visitors" in machine-addresses.md has a type, and scenarios 12 to 15 have a test
- [ ] **P25-T010** [P] Write the breadcrumb, with unit tests.
  - Files: `W/features/findability/breadcrumb.ts`, `W/features/findability/breadcrumb.test.ts`
  - Holds: today's path per type of page, by the plan, also for a group of categories, for the page and for the structured data
  - Lines: FR-059
  - Waits for: P11-T002
  - Done when: P11 and P23 can show it with shadcn's Breadcrumb without own rules

## Structured data

- [ ] **P25-T011** Write the fixed nodes, with unit tests.
  - Files: `W/features/findability/StructuredData.tsx`, `W/features/findability/structured-data/{organization,website,restaurant,store,catering,opening-hours,ids}.ts`, `W/features/findability/structured-data/places.test.ts`
  - Holds: every field of today's classes in `src/Schema` and `OrganizationIdentity.php`; closed days and other hours; empty fields left out
  - Lines: FR-059
  - Waits for: P25-T010
  - Done when: the `@id` of each node equals today's, and a text with `</script>` cannot end the script
- [ ] **P25-T012** [P] Write dish and package, with unit tests.
  - Files: `W/features/findability/structured-data/{dish,package,offer,reviews}.ts`, `W/features/findability/structured-data/dish.test.ts`
  - Holds: lowest price with required choices through `packages/money`; state; brand; weight; at most 5 reviews; score only with reviews; pickup only; no returns for fresh food and 14 days for sealed drinks and packaged goods, by `coolingOff`
  - Lines: FR-059
  - Waits for: P25-T011, P11-T003, P11-T034
  - Done when: scenario 17 has a test for each state, and the price equals what the page shows
- [ ] **P25-T013** [P] Write menu, lists, article and questions, with unit tests.
  - Files: `W/features/findability/structured-data/{menu,list,article,questions}.ts`, `W/features/findability/structured-data/lists.test.ts`
  - Holds: sections with their own sections; diets of today; the ingredients only when the page shows them; only what is on the page
  - Lines: FR-059
  - Waits for: P25-T011, P11-T026
  - Done when: each row of the table "Structured data" has its function, and a page with two kinds of nodes gives one graph

## Files for programs

- [ ] **P25-T014** [P] Make sitemap and robots file, with unit tests.
  - Files: `W/app/sitemap.ts`, `W/app/robots.ts`, `W/app/sitemap.test.ts`
  - Lines: FR-059, SC-008
  - Waits for: P25-T009
  - Done when: scenario 16 has a test per kind, and outside the mode `live` everything is closed
- [ ] **P25-T015** [P] Make the news feed, with unit tests.
  - Files: `W/app/feed/route.ts`, `W/app/feed/feed.test.ts`
  - Holds: RSS 2.0 through the package `feed`, with the fields of scenario 19, the shop as author, its own address inside, `application/rss+xml`, the last 50 articles
  - Lines: News feed (RSS) of the articles, FR-059
  - Waits for: P25-T008
  - Done when: the tests cover an article without a photo, signs that XML does not allow, and no articles at all
- [ ] **P25-T016** [P] Make the text for AI services, with unit tests.
  - Files: `W/app/llms.txt/route.ts`, `W/app/llms.txt/llms.test.ts`
  - Holds: name, summary, practical facts, menu, categories, at most 50 articles, in the order of today; `noindex`
  - Lines: FR-059
  - Waits for: P25-T008
  - Done when: it has every heading of today's `LlmsText.php`
- [ ] **P25-T017** [P] Make the change-password address, with a unit test.
  - Files: `W/app/.well-known/change-password/route.ts`, `W/app/.well-known/change-password/change-password.test.ts`
  - Holds: a temporary redirect to the account page with the password, with and without a slash
  - Lines: FR-059, FR-058
  - Waits for: nothing more
  - Done when: scenario 11 has a test

## Checks

- [ ] **P25-T018** Make the list of old addresses.
  - Files: `tests/browser/findability/addresses.json`, `tests/browser/findability/join-addresses.ts`, `tests/browser/findability/join-addresses.test.ts`
  - Holds: the sources of the plan, with the table "The 22 redirects of today"; per address the page or the one new address; nothing that could be a key or a person
  - Lines: SC-008, FR-058
  - Waits for: P25-T001, L002, L003
  - Done when: every address of the public sitemap and all 22 redirects are in it, and the lead has read it before it enters git
- [ ] **P25-T019** Write the browser tests.
  - Files: `tests/browser/findability/{old-addresses,renames,unknown,titles,structured-data,sitemap,feed}.spec.ts`
  - Holds: each address of the list with at most one redirect; the 21 scenarios; per type of page the structured data against `schema-dts` and the required fields of Google's documentation; filter and `utm_` addresses unchanged
  - Lines: FR-058, FR-059, SC-008, News feed (RSS) of the articles
  - Waits for: P25-T004, P25-T005, P25-T006, P25-T007, P25-T012, P25-T013, P25-T014, P25-T015, P25-T016, P25-T017, P25-T018
  - Done when: parts 10 and 11 of the final round can start from these files

## Order

| Together | Tasks |
| --- | --- |
| First | T001, T004, T005, T006, T008, T010, T017 |
| Then | T002, T009, T011, T015, T016, T018 |
| Then | T003, T012, T013, T014 |
| Then | T007 |
| Last | T019 |
