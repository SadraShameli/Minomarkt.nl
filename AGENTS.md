# Mino Grill & Pizza

The web shop of one restaurant in Alkmaar: the site (`apps/web`, Next.js with Payload), the shop server and staff dashboard (`apps/medusa`, Medusa) and the shared `packages/`. It runs on the owner's own server with Dokploy, set up as sadra.nl.

Every decision of the owner stands in [owner-constraints.md](specs/001-nextjs-shop/owner-constraints.md) and wins over everything else. How it fits together, the folders and the parts: [plan.md](specs/001-nextjs-shop/plan.md). The commands: [README.md](README.md).

## 1. Hard rules

1. **Nothing is dropped, postponed or half done.** No TODO, no empty function that pretends to work.
2. **Existing solutions first**: Medusa, then Payload, Next.js, PostgreSQL, Dokploy or the browser; an official plugin; a widely used library. Own code last, small, and with its reason in the spec of its part. No tool for a tool, no check of a check.
3. **As in sadra.nl and shiftpilot**: folders, names, tools and how it is built. Before writing, find the file there that does the same job, and name it in the report. A difference needs a reason: Medusa, Payload or the owner asks for it.
4. **Write tests with the code, run nothing.** All tests run in one run and all lint in one run, on the owner's word, never on the server.
5. **Nothing runs by itself** on a commit or a push: no git hooks, no checks at GitHub, no gitleaks.
6. **Same design as today, in Tailwind.** Page texts stand in Payload, never in the code. Dishes stand in Medusa.
7. **Bun only**: never `node`, `npm`, `npx`, `pnpm` or `yarn`.
8. **This repository is public**: no customer data, secrets, server addresses, private names or sales figures. Invented data only, with addresses that end in `example.test` and phone numbers as `06 000000xx` and `020 000 xxxx`.
9. **On the owner's word only**: deploys, real orders, messages to customers, prices, paid services, deleting data.

## 2. Code

- **No comments in any file**, also no dividers, `TODO` or JSDoc. Names explain the code; a reason goes in the commit.
- **No `any`**, no `@ts-ignore`, no `!` or `as` to silence. Data from outside is `unknown` until a zod schema accepts it. Guard every nullable.
- **Fixed values** are `as const` objects with a type of the same name, never loose strings.
- **One source.** A value is calculated in one place and reused. What a contract or `packages/shared` has is never written again.
- **A stored shape only grows.** What stands as JSON in a database, queue, cookie or file is read back through its zod shape after any later change, receipts for 7 years. A new field gets `.default(...)` with what its absence means, and in `CartNotes` a place in `NEW_NOTES`. Never remove, rename or narrow a field or value, and never raise `SHAPE` of a version. The first examples in the `stored-*.test.ts` files must open for ever: add one, never change one.
- **Simple code.** No dead code, no option nobody uses, no second way for the same thing. When two patterns conflict, follow the contract and report the other.
- **Surgical changes**, in the existing style. **Fail loud**: no swallowed error, and report what is missing or unchecked.
- 4 spaces, single quotes, lines of at most 80 characters, a comma after the last item.

| What                                  | Names                                                                            |
| ------------------------------------- | -------------------------------------------------------------------------------- |
| Files, folders                        | kebab-case, English: `place-order.ts`                                            |
| Addresses customers or staff see      | Dutch: `app/(site)/pakketten/`, `admin/routes/afhalen/`                          |
| Exports                               | Named; a default export only where the framework asks for it                     |
| Components, types, `as const` objects | PascalCase. Functions, hooks, values: camelCase. Fixed maps and limits: capitals |
| Functions                             | `read...` only reads, `use...` is a hook                                         |
| Tables, columns                       | snake_case, exactly as in [data-model.md](specs/001-nextjs-shop/data-model.md)   |

**Imports.** A package by name: `@minomarkt/money`; `packages/shared` has no `index.ts`, so open the file: `@minomarkt/shared/values/order`. In an app `~/` is `src/`, also in its tests; a package calls its own files by its name. Never `../` in an app and never `../../` in a package, also not in `vi.mock`. An app writes no `.ts` behind a name, a package does. The names stand in `paths` of the nearest `tsconfig.json`. A version that two packages use stands once, in the `catalog` of the root `package.json`. A file of the site that may never reach the browser starts with `import 'server-only'`.

## 3. Borders

- `packages/*` use no app. Nothing secret is in `packages/shared`, because the browser loads it.
- The site never reads Medusa's database, Medusa never Payload's. The browser talks only to the site.
- `apps/web/src/server/shop.ts` (Medusa) and `apps/web/src/server/content/` (Payload, one file per subject) are the only doors to data. Only `session.ts` touches the cookie of a signed-in customer.
- A feature uses another feature through its `index.ts`. By its own path only when the index would load server code in the browser, or a whole screen on every page. A Medusa module knows no other module: workflows and `links/` join them.
- Every call to an outside service first asks `mayLeave(service, receiver?)` of `packages/shared/src/mode.ts`. Without `SHOP_MODE` the shop is `test`: [what may leave the shop](specs/002-base/spec.md#what-may-leave-the-shop).
- Settings of a place (keys, addresses, mode) are read when a program starts, in `src/environment.ts`. Only `NEXT_PUBLIC_SENTRY_DSN` depends on a place, as in sadra.nl: the build gets it, and without it nothing of Sentry is in the site. Keys the owner can change are read with `readKey` at each use, and never logged.
- A contract changes in the document first, and everywhere in the same merge.

## 4. Medusa: `apps/medusa/src/`

`medusa-config.ts` uses `require` and `module.exports`. Read Medusa's source in `node_modules` first, and never copy its rules into own code.

- **Module** `modules/<name>/`: `models/`, `migrations/`, `service.ts` and `index.ts`, which exports `<NAME>_MODULE` and as default `Module(...)`.
- **Workflow** `workflows/<group>/<name>.ts`: one per file with its steps, or one group of steps of one screen. The id is the name in [workflows.md](specs/001-nextjs-shop/contracts/workflows.md), the export that name in camelCase. Every step that writes has an undo. One handler per hook, in `workflows/hooks/`: [hooks.md](specs/001-nextjs-shop/contracts/hooks.md).
- **Reading** `workflows/<group>/read/<name>.ts`: a function with `scope` first that returns a shape of `packages/shared`. It checks no role: the caller did.
- **Route** `api/store/shop/` (site), `api/admin/shop/` (staff), `api/internal/`: who is it, check the input with a shared schema, start one workflow or reading function, answer. No rule of the shop stands in a route. Every address is closed until its row is in `api/rules/<part>.ts`, with its roles, limits and body size. Never write middleware.
- **Job** `jobs/<name>.ts`: made with `defineJob`, also exports `config`. **Subscriber** `subscribers/<service>/<name>.ts`, or one `subscribers/<service>.ts` for all events of a service: made with `listen(...)`, also exports `config`. The job that finds its lost work stands in [events-and-messages.md](specs/001-nextjs-shop/contracts/events-and-messages.md#when-a-listener-fails). Both are safe to run twice. Helpers stand in `lib/`: Medusa loads every file in `jobs/` and `subscribers/` and stops at one without `config`.
- **Command** `cli/commands/<group>/<name>/command.ts`: made with `show`, `showPersonal`, `change` or `changeWithoutPerson` of `cli/work.ts`. `cli/base/` is the same in all projects of the owner: never change it here alone.
- **Dashboard** `admin/`: only `@medusajs/ui`, no shadcn. Texts in `admin/i18n/<part>.ts`. Role and confirmation through `useStaff`, `OwnerOnly` and `useConfirmedAction`. **Telegram** starts the same workflows and reading functions.

Read [the rules for every workflow](specs/001-nextjs-shop/contracts/workflows.md#rules-for-every-workflow) before you write one. In short:

- The outermost workflow takes the locks, in the fixed order, through `lib/locks.ts`. Every step that writes stands inside the lock, no async step does, and the id is checked first: Medusa silently takes no lock for an undefined id.
- What changes money, points, stock or messages has a key: the same key changes nothing the second time. Every start has an actor. A staff action ends with `logAction`, also when it is refused.
- Events go out after the outermost workflow, with ids and field names only: [events-and-messages.md](specs/001-nextjs-shop/contracts/events-and-messages.md). Mail, SMS and Telegram go only through `queueMessage` and `raiseAlert`.
- No answer from an outside service is "unknown", never "failed".

## 5. Site: `apps/web/src/`

- **Page** `app/(site)/<dutch-address>/page.tsx`: thin, a Server Component unless it needs the browser. **Feature** `features/<name>/`: components, `server/` with its Server Actions, `index.ts` with only what others may use. **Block** `blocks/<name>/`: `config.ts` with Payload's fields and `<name>.tsx`. **View** `views/<name>/`: the own design of a known page. **Content** `content/`: Payload, one file per collection, global or design. After every change of a field: `payload migrate:create <name>` in `apps/web`, and commit its files; nothing makes those tables by itself.
- Code for the browser works in Safari 16.4 (iPhone 8 and X), and nothing adds what is missing there: no `Promise.withResolvers`, `AbortSignal.any`, `groupBy`, `checkVisibility`, popover, `URL.parse` or new `Set` methods.
- `components/ui/` holds only shadcn parts, `components/<name>/` what more than one feature uses. No plain `<button>` outside `components/ui`: `Button`, `Toggle` or `ToggleGroup`, with the variant `plain` and the size `none` for an own look.
- A Server Action checks its input with the shared schema, calls one address, and returns the view or a `ShopProblem`.
- The language comes from the address: `getLocale()` or `useLocale()`, never from a header or a cookie in a page, a layout or a shared part. `Link`, `useRouter`, `usePathname` and `redirect` come from `~/lib/i18n/navigation`, never from Next.js, so an address keeps its language and its words. An address stands in the code as the Dutch one; `localizedPath` makes the other for a plain `<a>` or `window.location`. A new fixed address gets its words in `packages/shared/src/address-words.ts`. A link to a dish, package, category, tag or term takes the item: `routes.dish(dish)`; `address` is its identity, `localAddress` its word in this language ([spec](specs/031-languages/spec.md#the-words-in-an-address)).
- A cached part never holds anything of one visitor, and has the language in its name. Cache names: [content.md](specs/001-nextjs-shop/contracts/content.md#reading). How long: [store-api.md](specs/001-nextjs-shop/contracts/store-api.md#fresh-data). A new cookie or browser storage goes in [its table](specs/001-nextjs-shop/contracts/store-api.md#cookies-and-storage) first.
- Forms: react-hook-form with zod, the fields of `components/form-fields.tsx`. A question before an action: `components/confirm-dialog.tsx`. Filters in the address: nuqs. What the browser knows of the shop: TanStack Query, and no other store ([P32](specs/032-kept-pages/spec.md)). A kept page holds nothing of one visitor. Visitor events only through `features/measuring/index.ts`.

## 6. Look

- Order for a part: shadcn block, shadcn component, components together, established library, own component with a written reason. Classes are joined with `cn`.
- Tailwind with the names of `packages/theme` only. A size carries its pixels on a phone and on a computer, `p-space-20-24`; one number when they are equal. No SCSS, CSS modules, `style` for looks, hex, `rgb()`, named colours or colour values in brackets. See-through with the slash form, `bg-primary-950/40`.
- Logical classes only, because Arabic and Persian go from right to left: `ms-`, `pe-`, `start-`, `text-end`, `rounded-s-`, never left or right. An arrow that means forward or back gets `rtl:-scale-x-100`. Everything that moves or grows sideways, also on hover, is multiplied by `var(--forward)`: 1, and -1 from right to left.
- **Never red**, also not for errors, warnings or removing. Error and warning text is `primary-700`. A bin button stays `primary-950`, without another colour on hover or focus.
- Phone first, WCAG 2.2 AA, calm with reduced motion. [Which colours may stand on each other](specs/006-design-base/spec.md#colours-together).
- Icons from `lucide-react`; brands and the two drawings lucide does not have from `components/icons`. The line thickness stands in `packages/theme/src/base.css`. Photos through `components/photo/photo.tsx`, drawings from `components/drawings`. A dish photo is never called a photo from the kitchen.

## 7. Money, time, people and texts

- Amounts are whole cents: fields end in `Cents`, columns in `_cents`. Medusa keeps euros; only `packages/money` converts, divides and rounds. The server calculates every amount; one from the browser is only compared. A price is shown only through `amountText` of `@minomarkt/shared/amounts`: "€16,00". The rules M1 to M19: [money-rules.md](specs/001-nextjs-shop/money-rules.md).
- Moments are UTC. A day is text, `2027-01-09`, in Europe/Amsterdam, through `packages/shared/src/dates.ts`. A date, number or percentage is shown only through `packages/shared/src/format.ts`.
- Log and send to Sentry no name, address, phone number, key or token, and never the message of a problem: it holds its values. A report says whose it was with the id of the customer or staff member and the internet address, never more: `nameCustomer` on the site, `nameCaller` in Medusa. In the browser a private page says for whom it was made (`nameVisitor`, in `session-watch.tsx` alone), and the server names that customer only while that customer is signed in. What one visit starts and others share (a connection, a timer, a queue, something kept), and every listener and job, stands inside `forNobody` of `@minomarkt/observability/caller`, or later errors carry the first visitor. The message of an error holds ids and fixed words, never a name or text that a person typed, also not one that another service quotes. A caught error that nobody expected goes to `captureError`, a line without a report to `logger.error`, both of `@minomarkt/observability/logger`. The same fault is told once in 10 minutes, so report it each time. The Sentry files in `packages/observability/src/` are the same in all projects of the owner, except `choices.ts`: never change one here alone. A report shows only the parts of an address that stand in `choices.ts`, or for Medusa in its rules; a new folder of the site gets its word there or in `address-words.ts`. An expected answer is no error: decide that where it happens. Inside Medusa its own logger writes the other lines; in the browser and in commands it is `console`.
- What a customer reads has eight languages, with Dutch as the source: Dutch with "je", short and plain, food first. Never a visible text in a component: a key of `apps/web/src/lib/i18n/messages/<locale>/<part>.ts`, or for a mail of `packages/emails/src/texts/<locale>/<part>.ts`, written in all of them at once ([spec](specs/031-languages/spec.md)). Staff screens, Telegram and mails to the shop are Dutch only. Code, names and tests are English.
- The frame of every mail, `packages/emails/src/base/`, is the same in all projects of the owner: never change it here alone. Only `theme.tsx` in it is ours: colours, letters, head and foot.
- A plural or a changing word is ICU in the message, never made by code. No code puts text in capitals or small letters without a language.
- A refusal is a `ShopProblem` with a code of [shared-types.md](specs/001-nextjs-shop/contracts/shared-types.md#shopproblem): `throwProblem(code, values)`, read with `readProblem(error)`, never `instanceof`, never a free text from Medusa. It becomes words at the edge, in the language of the visitor. An unknown error gives the customer one general sentence, and Sentry the error.

## 8. Tests

- **Unit**, Vitest, at most 10 seconds: `tests/` of the app or package, under the path of the code in `src/`; about the whole repository `tests/unit/`. A screen part ends in `.test.tsx` and gets happy-dom.
- **Modules and workflows against a started Medusa**: `tests/integration/<part>/`, `tests/money/`, `tests/telegram/`. **Browser**, Playwright: `tests/e2e/<part>/`. **Load**, k6: `tests/load/`.
- Integration and money tests start from an empty database. Browser tests run on the built shop, which Playwright starts on ports of the checkout, load tests on a running one. Both use the moved data and know nothing of it beforehand: they ask `menu`, `pages` and `settings` of `tests/e2e/fixtures/`, and make and remove the rest themselves. Never an order or account of a real customer.
- No retries, no `only`, no fixed wait: wait for what the page shows, or for what would have caused it ([how](docs/testing.md#how-a-browser-test-waits)). An address or port comes from the settings, never from the test. A `skip` has a condition and a reason.
- Every kind of page and window: `expectAccessible` and `walkWithTab` of `tests/e2e/fixtures/accessibility.ts`, the file all projects share. A finding is repaired in the site.
- Test our own rules, not Medusa, Payload or a library, and never read a document in a test. Report them as "written, not run".
