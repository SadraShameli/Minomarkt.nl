# The Owner's Constraints

**Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

Everything the owner decided or demanded, for every reviewer and builder. "Hard" means no exception without the owner's word. A new constraint is added here on the same day. This is the only list: other files link to it. When two rows differ, the newer one wins; the older one says so.

| # | Constraint | Hard |
| --- | --- | --- |
| C1 | Nothing is dropped, postponed or half done, not even the most basic part. A late part moves the launch | Yes |
| C2 | Existing solutions first, for all current custom code and every library. Use as many of Medusa's features as possible. Make things ourselves only if absolutely needed | Yes |
| C3 | Libraries are the most used, most popular and most starred ones. No young or little-used package | Yes |
| C4 | Never stop at the first search. Every choice shows what was searched, the numbers and the source | Yes |
| C5 | What we make ourselves for the site uses shadcn as much as possible, also its ready blocks such as login. An own component only if there is absolutely no other way. This is a general rule for our own screens: ready third-party screens, such as the Medusa and Payload admins, are used as they are and never rebuilt in shadcn | Yes |
| C6 | No test, lint, format, type check or build runs before every line of the whole project is written and refactored. One round at the very end, before going live. Outside this: starting the app to build or show a page, images for rehearsals built by GitHub Actions, rehearsals of the data move, and the search for leaked secrets. **In part replaced: no image is built at GitHub (C51), nobody searches for secrets with a program (C56), and no agent starts anything by itself (C49, C53)** | Yes |
| C7 | New unit and browser tests are written, as in the owner's other projects. Only the new tests run | Yes |
| C8 | Agents must not work slowly. About 20 Opus 5.6 agents at medium effort, with the work divided and planned ahead. **Replaced by C41 and C49** | Yes |
| C9 | Target: finished on 9 January 2027 | No, C1 wins |
| C10 | Next.js, Medusa, Payload and Mollie, hosted on Dokploy | Yes |
| C11 | Same design as now, everything in Tailwind and shadcn from day one | Yes |
| C12 | Everything is ready before one switch. Ordering closes one evening after 21:00 and opens before 12:00. **In part replaced by C60: after the switch there is only forward** | Yes |
| C13 | All old data moves | Yes |
| C14 | Staff work in the dashboard and in Telegram | Yes |
| C15 | The code lives in this repository, on its own branch until the switch. **In part replaced by C59: the new shop is the repository** | Yes |
| C16 | The current shop does not change during the build, except for emergencies | Yes |
| C17 | People's mail arrives in a normal mailbox; Lettermint sends the shop's mail | Yes |
| C18 | Guests get a confirmation by email, or by SMS without an address. **In part replaced by C45: no text messages for now** | Yes |
| C19 | Only the owner refunds a part, or enters and changes orders by hand | Yes |
| C20 | Orders are kept 7 years, form requests 1 year after closing, technical data 90 days | Yes |
| C21 | Review requests go out, with a way to refuse | Yes |
| C22 | Every review finding is fixed, also the smallest | Yes |
| C23 | Questions go to the owner only when really needed | Yes |
| C24 | The owner arranges the Hostinger plan | Yes |
| C25 | Staff use Medusa's own dashboard, on a separate address. No own staff dashboard. Screens Medusa lacks are added inside it with Medusa's own extension system and components | Yes |
| C26 | Bun only, for everything: installing packages, running scripts and running the live server. No Node.js runtime, pnpm, npm or yarn | Yes |
| C27 | From the project rules: Dutch with "je", current colours, no red, food first, no public secrets or customer data, deploys and real orders only on the owner's word | Yes |
| C28 | Later the owner wants to buy ads at Google (no ads on the site itself). The shop must be ready to measure them | Yes |
| C29 | No money trials before building. Paying, refunds, rounding and VAT are checked in the one test round at the end | Yes |
| C30 | Everyone may write a review; reviews from real buyers are marked | Yes |
| C31 | Google Analytics is the only visitor counter; the WPMU DEV counter stops with WordPress. Microsoft Clarity stays next to it: it stands in the inventory that the owner approved on 26 December 2026, as a tool that records visits, only after a yes to statistics. Its numbers are not used as a count of visitors | Yes |
| C32 | The git history stays as it is | Yes |
| C33 | A double payment, or a payment for a cancelled order, is paid back by itself, with a message to staff and customer | Yes |
| C34 | The live values in inventory.md are right; the new shop starts with them. **Except "Snelheidsmeting" (C62)** | Yes |
| C35 | SMS goes through Bird. The owner makes the account and gives the key before the final test round. **Replaced by C45** | Yes |
| C36 | The old orders, and with them all other old data, move once, by the AI lead with throwaway scripts. No import program, import screen or tests for it in the new shop. Every run starts from an empty database and is compared to the cent | Yes |
| C37 | No trials before building. Everything that is not proven yet is checked in the one test round at the end, or in the rehearsals of the switch | Yes |
| C38 | The plan is deep enough: no more review rounds before building. What is found while building is fixed there | Yes |
| C39 | The go to build, given on 26 December 2026, with a yes to the four points that were asked with it: the VAT cents of example orders 84 and 85 and the rare carts in which the total differs by some cents; differences.md as written; the whole list of young or little used packages; Uptime Kuma on Node.js on the second server. **In part replaced by C47: no second server and no Uptime Kuma** | Yes |
| C40 | The code is set up like the owner's other projects (sadra.nl, shiftpilot, TradingBot): folders, tools and libraries. Something else only with a written reason, such as Medusa asking for it. **Stricter since C61** | Yes |
| C41 | More agents than the 20 of C8 when it makes the building faster (26 December 2026). The lead uses as many as this computer and the open tasks can carry, about 30 | Yes |
| C42 | Yes, once more and after the building (27 December 2026): a package with a percentage may come out 1 cent cheaper, and the split between VAT rates may differ a little with the same total | Yes |
| C43 | The six menu designs are good on the screen (27 December 2026). On paper the owner still prints one of each before the switch | Yes |
| C44 | No long paths such as `../../../../` in the code. Short names as `~/`, as in sadra.nl and shiftpilot, in every part (27 December 2026) | Yes |
| C45 | No accounts at Bird (text messages) and Postcode.eu (27 December 2026). Both parts stay in the shop, switched off without a key, and nothing depends on them. This replaces the key of C35, and the text message of C18 until there is one | Yes |
| C46 | The new shop runs on the owner's own Debian server (27 December 2026) | Yes |
| C47 | No second server. Copies are made by Dokploy's own backup, to the place the owner's other projects use already. Nothing watches the shop from outside (27 December 2026). This replaces the point about Uptime Kuma in C39 | Yes |
| C48 | The code goes on GitHub on its own branch, as one clean version without the history of the building, so that the real images can be built (27 December 2026). Nothing is merged into `release`. **In part replaced by C51: no images at GitHub** | Yes |
| C49 | As many agents at the same time as there is code to write. They only write code: no shop, test, lint, type check or build while anything is still unwritten, also not to prove one repair (27 December 2026). This replaces the looks of single agents during the building | Yes |
| C50 | The one test round at the end runs on the owner's PC and Mac, one heavy run at a time on the Mac. Tests and lint never run on the server (27 December 2026). **In part replaced by C54: the round runs on the Windows VPS** | Yes |
| C51 | No image is built on GitHub's machines. Dokploy builds the shop from the repository, as at sadra.nl (27 December 2026). This replaces the images of C48; the branch on GitHub stays | Yes |
| C52 | Every single merge is checked at once, and all of them again at the end: no work is lost, reverted or changed without need. Whoever did the work checks a solved conflict too. When two pieces of work really contradict each other, the owner chooses (a rule for all projects, repeated on 27 December 2026) | Yes |
| C53 | The round goes in turns: one run of all tests and, apart from it, one run of all lint, each with one Bun at a time; then all faults are fixed at once; then the same run again. No agent tests a folder by itself (27 December 2026) | Yes |
| C54 | The round runs on the owner's Windows VPS for now (27 December 2026). This goes before the PC and the Mac of C50. Still never on the Debian server. k6 and Bun 1.5.0 may be installed on the machine of the round | Yes |
| C55 | No git hooks, of any kind, and nothing at GitHub that starts by itself on a commit or a push. Checks are commands that somebody runs by hand (a rule for all projects, repeated on 27 December 2026) | Yes |
| C56 | gitleaks is never used, not as a hook, not at GitHub and not by hand (27 December 2026) | Yes |
| C57 | No page texts as HTML files in the code. The privacy and cookie texts stand in Payload, where the owner edits them. They move once, with the other data (27 December 2026) | Yes |
| C58 | The lead watches the quality by themself: whether something makes sense, is not too much and follows the owner's words, before the owner sees it. Nothing is merged without that look, and new readers with the owner's eyes go through the whole shop (27 December 2026) | Yes |
| C59 | The new shop is the repository: `apps`, `packages` and the rest at the top, set up as shiftpilot and sadra.nl. No WordPress, no uploads and no `shop/` folder on this branch (27 December 2026) | Yes |
| C60 | There is no way back to the old shop. We switch once. No program, copy or plan for going back, no seven days of keeping it ready (27 December 2026). This replaces every way back in the plans | Yes |
| C61 | PostgreSQL 19, health checks, compose files, Dockerfile and scripts exactly as in sadra.nl. A difference only when Medusa or Payload asks for it, with the reason written down (27 December 2026). This makes C40 stricter | Yes |
| C62 | "Snelheidsmeting" goes: the page, the recorder and its command. Sentry shows what is slow (27 December 2026). This replaces the wish in the inventory | Yes |
| C63 | "Vorige foto terugzetten" goes. Payload's media library is the only place for photos, with no second hidden one beside it (27 December 2026) | Yes |
| C64 | All commands stay, all 24 groups, built as in sadra.nl: `src/cli` with citty, `bun run cli <group> <command>` (27 December 2026) | Yes |
| C65 | Nothing deprecated, and no lint exception that hides it: Mollie through `mollie-api-typescript` (27 December 2026) | Yes |
| C66 | The drawn dishes stay as they are, in code (27 December 2026) | Yes |
| C67 | No trace of the old shop in the code: no WordPress names, no old addresses, cookies, buttons or numbers. What must survive is data in ordinary tables. Also the old passwords: customers with an account choose a new one once, or use Google (27 December 2026). In part replaces C13 | Yes |
| C68 | No seed and no invented shop in the repository. The live database moves over once, by hand (C36); a local shop and the browser tests use that data (27 December 2026) | Yes |
| C69 | A stock number per sauce or topping stays, and so do both ways to make an offer: at the dish and on the page "Aanbiedingen" (27 December 2026) | Yes |
| C70 | A password keeps its shortest length of 8 characters, and `docs/business` stays in the repository (27 December 2026) | Yes |
| C71 | Who refused statistics in the old shop is not recognised: no rule for it in the code, and the cookie question comes once more (27 December 2026) | Yes |
