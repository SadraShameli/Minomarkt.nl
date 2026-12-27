# Minomarkt Constitution

`CLAUDE.md` holds the full rules for the code in this repository. This constitution names what every spec, plan and task must pass, also when the code lives in another repository. Where the two disagree, `CLAUDE.md` wins for code in this repository and this file is corrected.

Every spec, plan, task list and review also passes each numbered constraint in the feature's `owner-constraints.md`, with the place that shows it.

## Core Principles

### I. Money, Stock and Pickup Times Are Exact (NON-NEGOTIABLE)
The server calculates every price, discount, deposit, VAT amount and point itself and never trusts an amount from the browser. Amounts are whole cents. A payment message that arrives twice, late or out of order changes an order at most once. Two customers can never take the same last pickup place or the same last portion. When a payment or refund state is unknown, the system asks the payment provider or alerts staff; it never guesses.

### II. The Live Shop Keeps Working
A change never costs the shop an order, a customer account, a loyalty point or a web address that people and Google know. Every switch has a tested way back. Deploys happen on the owner's word and outside lunch and dinner time.

### III. Customer Data Stays Private
Store only what an order, an account or the law needs, with a fixed period for how long. This repository is public: no customer data, secret, server address or sales figure in code, specs, tests or screenshots. Tracking follows the visitor's cookie choice.

### IV. One Source of Truth, Typed at the Edge
Each value has one owner and is never calculated in two places. Everything that comes from outside (forms, webhooks, services, settings) is checked by a schema before use. Prefer what the chosen libraries already do over custom code. No dead code and no second way to do the same thing.

### V. Food First, in the Owner's Style
Food and price come first, then the order button. The restaurant and catering lead; the supermarket never does. Copy is Dutch with "je". Colours come from the current palette, and red is never used for errors, warnings or removal. Pages meet WCAG 2.2 AA and are made for a phone first. Dish photos are never captioned as photos from the kitchen.

### VI. Existing Solutions First (NON-NEGOTIABLE)
The owner's hard rule for everything in the new shop: the current custom code, every new part and every library. Build only what is absolutely needed. Look in this order: a feature of Medusa, then of Payload, Next.js, PostgreSQL or the browser; an official plugin or guide; an extension of one of these; an established and widely used library; own code. Current custom code is never rebuilt just because it exists.

Every choice carries its evidence: what was searched, the candidates with stars, monthly downloads, last release and licence, what the source or documentation shows, and why the winner won. "Nothing exists" is only written after searching the package registry, GitHub and the documentation of Medusa and Payload. Young or little-used packages are not used. Own code without this evidence is not built.

**Screens we make for the site come from shadcn.** Ready third-party screens, such as the Medusa and Payload admins, are used as they are and never rebuilt in shadcn; what they lack is added with their own extension system and components. For our own screens, look in this order: a shadcn block, a shadcn component, several shadcn components together, an established library that fits shadcn, own component. An own component needs a written reason. Components are installed with the shadcn command, get the shop's look through colours, type and spacing, and are not copied under another name. The design stays the current one; shadcn supplies the working parts, not a new look.

### VII. Nothing Is Dropped (NON-NEGOTIABLE)
The new shop has every part of the current one, also the smallest. A late part moves the launch. No plan offers a smaller scope, a later phase or a half version.

### VIII. Write First, Test at the Very End (NON-NEGOTIABLE)
Agents write the code and its new unit and browser tests side by side, and run neither. No test, lint, format, type check or test build runs per task, agent, branch, merge or story, and no automatic check on GitHub or in a commit hook starts one. While anything is still unwritten, agents only write code: no shop, database, container, browser or data move is started, also not to prove one repair. They prove by reading, and report what only a run can show. One round starts only when every line of code of the whole project is written, refactored and merged, and before going live. It runs on the owner's PC and Mac, never on the server, with one heavy run at a time on the Mac; after fixes only the failed parts run again, and then the whole round once more. Only the new tests count, not those of the old shop. Going live without a green round is not allowed.

The quick search for secrets before a push is not part of this round. The rehearsals of the data move come after it, on the owner's word. No image is built on GitHub's machines: Dokploy builds the shop from the repository, and what it builds from the commit that passed the round goes live.

### IX. Bun Only (NON-NEGOTIABLE)
Installing packages, running scripts and running the live server use Bun. No Node.js runtime, pnpm, npm or yarn. A vendor that does not document Bun is no reason for another tool.

## Quality Gates

- Own code has unit tests, and every customer and staff flow has a browser test. What Medusa, Payload or a library already tests is not tested again.
- Ordering, paying, prices, points and pickup times are tested in a real browser with the payment provider in test mode.
- A report says what was tested, what was looked at by hand and what was not verified.
- These wait for the owner: deploys, real orders, messages to customers, prices, paid services and deleting data.

## Governance

Amend this file in its own commit, with the reason. Every plan fills its Constitution Check from the principles above. A plan that breaks a principle changes; the principle is not explained away. Versioning is semantic: MAJOR for a removed or redefined principle, MINOR for an added one, PATCH for wording.

**Version**: 2.0.0 | **Ratified**: 2026-12-26 | **Last Amended**: 2026-12-27
