# Mino Grill & Toast

The web shop of one restaurant in Alkmaar: the site (`apps/web`, Next.js with Payload), the shop server and staff dashboard (`apps/medusa`, Medusa), and the shared `packages/`. It runs on the owner's own server with Dokploy.

Every decision of the owner stands in [owner-constraints.md](specs/001-nextjs-shop/owner-constraints.md) and wins over everything else. The old WordPress shop is only in the history of `release`; there is no way back to it.

## Hard rules

1. **Nothing is dropped, postponed or half done.** No TODO, no empty function that pretends to work.
2. **Existing solutions first**: Medusa, then Payload, Next.js, PostgreSQL, Dokploy or the browser; an official plugin; a widely used library. Own code last, and small. No tool for a tool, no program around a command, no check of a check.
3. **As in the owner's other projects** (sadra.nl, shiftpilot): folders, names, tools and how it is built.
4. **Write tests with the code, run nothing.** The lead runs all tests in one run and all lint in one run, on another computer.
5. **Nothing runs by itself** on a commit or a push: no git hooks, no checks at GitHub. No gitleaks.
6. **Same design as now, in Tailwind.** Site screens come from shadcn. Staff use Medusa's dashboard and Payload's admin as they are, extended only with their own systems. Page texts stand in Payload, never in the code.
7. **Bun only**: `bun`, `bunx`, `bun --bun`. Never `node`, `npm`, `npx`, `pnpm` or `yarn`.
8. **This repository is public**: no customer data, secrets, server addresses, private names or sales figures. Invented data only, with addresses that end in `example.test`.

## Code

- **No comments in any file**, also no dividers, `TODO` or JSDoc. Names explain the code; a reason goes in the report.
- **No `any`**, no `@ts-ignore`, no `!` to silence a nullable. Data from outside is `unknown` until a zod schema accepts it. Guard every nullable.
- **Fixed values** are `as const` objects with a type of the same name, never loose strings.
- **One source.** A value is calculated in one place and reused. What a contract or `packages/shared` has is never written again.
- **A stored shape only grows.** What stands as JSON in a database, queue, cookie or file (receipts for 7 years, refunds, versions, settings, messages, carts, events) is read back through its zod shape after any later change. A new field gets `.default(...)` with what its absence means, and in `CartNotes` a place in `NEW_NOTES`. Never remove, rename or narrow a field or value, and never raise `SHAPE` of a version. The first examples in the `stored-*.test.ts` files must open for ever: add one, never change one.
- **Simple code.** No dead code, no option nobody uses, no second way for the same thing. When two patterns conflict, follow the contract and report the other.
- **Surgical changes.** Only files your task names, in their existing style.
- **Fail loud.** No swallowed error. Report what is missing or unchecked.

### Names

| What                                  | Rule                                                                                     | Example                                          |
| ------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Files and folders                     | kebab-case, English. Paths in a plan or contract win, such as `<name>.tsx` of a block    | `place-order.ts`                                 |
| Addresses customers or staff see      | Dutch                                                                                    | `app/(site)/pakketten/`, `admin/routes/afhalen/` |
| Exports                               | Named. A default export only where the framework asks for it                             |                                                  |
| Components, types, `as const` objects | PascalCase                                                                               | `OrderState`                                     |
| Functions, hooks, values              | camelCase; `read...` only reads, `use...` is a hook unless a contract names it otherwise | `readBoard`                                      |
| Fixed maps and limits                 | Capitals                                                                                 | `ORDER_STEPS`                                    |
| Tables and columns                    | snake_case, exactly as in [data-model.md](specs/001-nextjs-shop/data-model.md)        | `email_key`                                      |
| Tests                                 | In `tests/` of the app or package, under the same path as in `src/`                      | `packages/money/tests/divide.test.ts`            |

### Imports

- A package by name: `@minomarkt/money`. `packages/shared` has no `index.ts`: open the file by its path, `@minomarkt/shared/values/order`.
- Never `../../` in an import, also not in `vi.mock`; the linter refuses it. A `./` or one `../` beside a file is fine.
- In `apps/web` and `apps/medusa`: `~/` is `src/`, as in the owner's other projects, also in their tests and without a file ending: `~/lib/locks`.
- A package calls its own files by its name, as others do: `@minomarkt/emails/lib/dutch`. Never `~/`: Next reads only the paths of the app.
- `tests/`, `infra/` and what stands outside `src/`: by folder, `@minomarkt/tests/e2e/fixtures/shop`, `@minomarkt/infra/local/ports`, `@minomarkt/medusa/src/lib/locks`.
- These names stand in `paths` of the nearest `tsconfig.json`, which replaces the list of the root. No `baseUrl`. The build of Medusa gets `tsconfig.server.json` beside it, so Bun follows `~/` there too.
- Code that is not merged yet: import it by the path and name in [between-parts.md](specs/001-nextjs-shop/contracts/between-parts.md#calls-to-a-part-that-is-not-merged-yet).

- A version that two packages use stands once, in the `catalog` of the root `package.json`; the packages write `catalog:`.
- A file of the site that may never reach the browser starts with `import 'server-only'`.

Style: 4 spaces, single quotes, lines of at most 80 characters, a comma after the last item. `bun fmt` does the rest in the final round.

## Borders

- `packages/*` use no app. Nothing secret is in `packages/shared`, because the browser loads it.
- The site never reads Medusa's database, Medusa never Payload's. The browser talks only to the site.
- `apps/web/src/server/shop.ts` (Medusa) and `content.ts` (Payload) are the only doors to data. Only `session.ts` touches the cookie of a signed-in customer.
- A feature uses another feature only through its `index.ts`, or a path that between-parts.md fixes.
- A Medusa module knows no other module. Workflows and `links/` join them.
- Every call to an outside service first asks `mayLeave(service, receiver?)` of `packages/shared/src/mode.ts`. Without `SHOP_MODE` the shop is `test`.
- Settings of a place (keys, addresses, mode) are read when a program starts, in `src/environment.ts`. No `NEXT_PUBLIC_` value depends on a place.
- Keys the owner can change are read with `readKey` at each use, and never logged.

The folder tree is in [plan.md](specs/001-nextjs-shop/plan.md#folder).

## Medusa: `apps/medusa/src/`

`medusa-config.ts` uses `require` and `module.exports`. Never copy Medusa's rules into own code: read its source in `node_modules` first.

| Piece                                                                                            | Layout                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Module** `modules/<name>/`                                                                     | `models/`, `migrations/`, `service.ts`, `index.ts`. `index.ts` exports `<NAME>_MODULE = "<name>"` and, as default, `Module(<NAME>_MODULE, { service })`. A provider has `index.ts` and `service.ts` and exports `ModuleProvider` as default. P02 makes all tables; the service belongs to the part in [between-parts.md](specs/001-nextjs-shop/contracts/between-parts.md#who-builds-what-in-medusa). A new column goes through the lead |
| **Workflow** `workflows/<group>/<name>.ts`                                                       | One workflow per file with its steps. The id is the name in [workflows.md](specs/001-nextjs-shop/contracts/workflows.md); the export is that name in camelCase: `place-order` is `placeOrder`. Every step that writes has an undo                                                                                                                                                                                                        |
| **Reading** `workflows/<group>/read/<name>.ts`, or the path in the contract                      | A function with `scope` first that returns a shape of `packages/shared`. It checks no role: the caller did                                                                                                                                                                                                                                                                                                                                  |
| **Hook** `workflows/hooks/`                                                                      | One handler per hook, all P02's: [hooks.md](specs/001-nextjs-shop/contracts/hooks.md)                                                                                                                                                                                                                                                                                                                                                    |
| **Route** `api/store/shop/` (site), `api/admin/shop/` (staff), `api/internal/`                   | `route.ts` exports `GET`, `POST` or `DELETE` and does four things: who is it, check the input with a shared schema, start one workflow or reading function, answer. No rule of the shop stands in a route                                                                                                                                                                                                                                   |
| **Rule of a route** `api/rules/<part>.ts`                                                        | Every address is closed until its row is here, in the same merge as the route. Limits, roles and body size stand in that row. Never write middleware                                                                                                                                                                                                                                                                                        |
| **Job** `jobs/<name>.ts`                                                                         | Made with `defineJob`, also exports Medusa's `config`. Only `worker-state` does without. Safe to run twice                                                                                                                                                                                                                                                                                                                                  |
| **Subscriber** `subscribers/<service>/<name>.ts`                                                 | `const listener = listen(event, '<service>/<name>', handler, { foundBy })`, then `export default listener` and `export const config = listener.config`: without `config` Medusa skips the file. `foundBy` names the job that finds lost work. Safe to run twice                                                                                                                                                                             |
| **Helper** `lib/`                                                                                | Never in `jobs/` or `subscribers/`: Medusa loads every file there and stops at one without `config`                                                                                                                                                                                                                                                                                                                                         |
| **Dashboard** `admin/routes/<dutch-name>/page.tsx`, `admin/widgets/`, `admin/components/<part>/` | Only `@medusajs/ui`, no shadcn or own look. Texts in `admin/i18n/<part>.ts`. Role and confirmation through `useStaff`, `OwnerOnly` and `useConfirmedAction`                                                                                                                                                                                                                                                                                 |
| **Telegram** `telegram/`                                                                         | Starts the same workflows and reading functions as the dashboard                                                                                                                                                                                                                                                                                                                                                                            |

Read "Rules for every workflow" in [workflows.md](specs/001-nextjs-shop/contracts/workflows.md#rules-for-every-workflow) before you write one. In short:

- The outermost workflow takes the locks, in the fixed order, through `lib/locks.ts`. A Medusa workflow that runs as a step skips its own lock. Every step that writes stands inside the lock, no async step does, and the id is checked first: Medusa silently takes no lock for an undefined id.
- A route calls `readProblem` before Medusa's error handler. The message of a problem holds its values: never log it.
- What changes money, points, stock or messages has a key: the same key changes nothing the second time.
- Every start has an actor. A staff action ends with `logAction`, also when it is refused.
- Events go out after the outermost workflow, with ids and field names only: [events-and-messages.md](specs/001-nextjs-shop/contracts/events-and-messages.md).
- Mail, SMS and Telegram go only through `queueMessage` and `raiseAlert`, never straight to a provider.
- No answer from an outside service is "unknown", never "failed".

## Site: `apps/web/src/`

| Piece                                                                 | Layout                                                                                                                                    |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Page** `app/(site)/<dutch-address>/page.tsx`                        | Thin: reads through `server/`, places a feature or view. Server Component unless it needs the browser                                     |
| **Feature** `features/<name>/`                                        | Components in the folder, `server/` for its Server Actions and calls to `server/shop.ts`, `index.ts` with only what others may use        |
| **Block** `blocks/<name>/`                                            | `config.ts` with Payload's fields and `<name>.tsx`, which gets `{ block, page, place }`. A block that is a screen only places its feature. `home`, `catering` and `contact` have only `config.ts`: one block gives the page its fields and its view |
| **View** `views/<name>/`                                              | The own design of a known page (P23)                                                                                                      |
| **Content** `content/{collections,globals,plugins,designs}/<name>.ts` | One file each, with its line in `content/lists/` or, for a plugin, `payload.config.ts`. A block also has a line in `views/block-views.ts`, except these three |
| **Components**                                                        | `components/ui/` holds only shadcn parts. `components/<name>/` holds what more than one feature uses                                      |
| **Frame** `app/(site)/slots.tsx`                                      | You export your piece; the lead puts it in its place                                                                                      |

- A Server Action checks its input with the shared schema, calls one address, and returns the view (`CartView`, `OrderView`) or a `ShopProblem`.
- A cached part never holds anything of one visitor. Cache names: [content.md](specs/001-nextjs-shop/contracts/content.md#reading). What may be kept how long: [store-api.md](specs/001-nextjs-shop/contracts/store-api.md#fresh-data).
- A new cookie or browser storage goes in [store-api.md](specs/001-nextjs-shop/contracts/store-api.md#cookies-and-storage) first, through the lead.
- Forms: react-hook-form with zod and shadcn's `field`. Menu filters in the address: nuqs. No state library.
- Visitor events only through `features/measuring/index.ts`.

## Look

- Tailwind with the names of `packages/theme` only. Tailwind's own colours, corners, shadows and text sizes are off. No SCSS, CSS modules, `style` for looks, ID selectors, or values in brackets for a colour.
- **Colours only from the theme**: no hex, `rgb()` or named colour. See-through with the slash form, `bg-primary-950/40`. A missing value: ask the lead.
- **Never red**, also not for errors, warnings or removing. Error and warning text is `primary-700`. A bin button stays `primary-950`, without another colour on hover or focus.
- Order for a part: shadcn block, shadcn component, components together, established library, own component with a written reason. Install with `bunx shadcn@4.24.1 add <name>`; P05 has installed the usual ones. Classes are joined with `cn`.
- Phone first, WCAG 2.2 AA, and calm with reduced motion. Which colours may stand on each other: [plan of P05](specs/006-design-base/plan.md#colours-together).
- Icons from `components/icons`, photos through `components/photo/photo.tsx`, drawings from `components/drawings`. A dish photo is never called a photo from the kitchen.

## Money, time and people

- Amounts are whole cents: fields end in `Cents`, columns in `_cents`. Medusa keeps euros; only `packages/money` converts, divides and rounds.
- The server calculates every amount. An amount from the browser is only compared.
- Moments are UTC. A day is text, `2027-01-09`, in Europe/Amsterdam, through `packages/shared/src/dates.ts`.
- Log and send to Sentry no name, address, phone number, key or token.
- The rules M1 to M19: [money-rules.md](specs/001-nextjs-shop/money-rules.md).

## Texts and errors

- All visible text is Dutch with "je", short and plain. Food first. Code, names and tests are English.
- A refusal is a `ShopProblem` with a code of [shared-types.md](specs/001-nextjs-shop/contracts/shared-types.md#shopproblem): `throwProblem(code, values)`, read with `readProblem(error)`. Never `instanceof`, never a free text from Medusa. A new code goes through the lead.
- The code becomes Dutch at the edge: on the site in `components/problem-text/<part>.ts`, and in one file each for the dashboard and Telegram.
- An unknown error gives the customer one general sentence, and Sentry the error.
- Mail, SMS and Telegram texts live in `packages/emails`.

## Tests

| Kind                                           | Place                                                                                                                                                                                                           |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit, Vitest                                   | `tests/` of the app or package, with the path of the code under `src/`: `apps/medusa/src/lib/locks.ts` is tested in `apps/medusa/tests/lib/locks.test.ts`. A screen part ends in `.test.tsx` and gets happy-dom |
| Modules and workflows against a started Medusa | `tests/integration/<part>/`, or `tests/money/` and `tests/telegram/`, with `startShop()` of `tests/integration/start.ts`. Never in the `tests/` of an app: those run without Medusa                             |
| Browser, Playwright                            | `tests/e2e/<part>/`; shared steps in `pages/` and `fixtures/`                                                                                                                                                   |
| Load, k6                                       | `tests/load/`                                                                                                                                                                                                   |

Test our own rules, not Medusa, Payload or a library. Report them as "written, not run".

## Files with one owner

Do not change these. Put the exact lines you need in your report. The full list is in [roadmap.md](specs/001-nextjs-shop/roadmap.md#files-with-one-owner) and wins over this table.

| File                                                                                                                                  | Owner                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `medusa-config.ts`, `proxy.ts`, `next.config.ts`, `turbo.json`, every `package.json` after P01-T003, `bun.lock`, Payload's migrations | Lead                                                                            |
| `packages/shared`, `packages/money`, `workflows/hooks/`, `modules/index.ts`, all tables                                               | P02, except `mode.ts` (P01) and `limits.ts` (P03)                               |
| `api/middlewares.ts`, `api/rules/index.ts`                                                                                            | P03. Your own `api/rules/<part>.ts` is yours                                    |
| `packages/theme`                                                                                                                      | P05                                                                             |
| `app/(site)/layout.tsx`, `app/(site)/slots.tsx`, `components/frame/page-base.tsx`                                                     | P05, after its merge the lead                                                   |
| `server/shop.ts`, `server/content.ts`, `server/session.ts`, `payload.config.ts`                                                       | P06                                                                             |
| `packages/emails`                                                                                                                     | P04; `src/messages`, `src/layout`, `src/lib`, `src/samples` P20; `src/chat` P17 |
| `apps/render`, `infra/` for the local start and images                                                                                | P01; the rest of `infra/` P29                                                   |

A contract changes only through the lead, in the document first, and everywhere in the same merge.
