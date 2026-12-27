# How an Agent Builds

**One heavy run at a time on the owner's Mac (the owner's word, 27 December 2026).** Many shops of 5 GB each next to each other crashed it. A shop, a data move, a test round or a build of ours runs alone, only inside a turn (`turn.sh take <branch>`), and never two in one turn. Docker itself is fine. A guard ends a second run, a run above 7 GB, and any run when less than a quarter of the memory is free. Never work around it, and start nothing without a turn. Ask the lead before you take one.

Every agent that writes code for the new shop reads this file first, then the files it names. The owner gave the go on 26 December 2026 (C39).

## Before the first line

1. `git switch -c <your branch> nextjs-shop-build`. Your brief gives the name; it starts with `nextjs-shop-`. You work in your own worktree and nowhere else.
2. Read [owner-constraints.md](owner-constraints.md), [shop/CLAUDE.md](../../shop/CLAUDE.md) when it exists, `spec.md`, `plan.md` and your tasks in the folder of your part, and only those contracts in `contracts/` and sections of research.md that your tasks and plan point to.
3. Look at the code that is already there. Use what exists; never write a second version of it.

## The owner's hard rules

1. Nothing is dropped, postponed or half done. No "later", no empty function that pretends to work, no TODO. What a task says in "Holds" is all built.
2. Existing solutions first: Medusa, then Payload, Next.js, PostgreSQL or the browser, then an official plugin or guide, an extension of one, a widely used library, and own code last. The plan of your part already chose; follow it.
3. **Run no test, lint, format, type check or build.** Write the tests with the code and report them as "written, not run". A hook blocks these commands. Never work around it.
4. Same design as now, in Tailwind, with the parts of shadcn from `components/ui`. Staff screens use Medusa's own dashboard with its own components, and Payload's own admin.
5. Bun only: `bun`, `bunx`, `bun --bun`. Never `node`, `npm`, `npx`, `pnpm` or `yarn`.
6. The repository is public: no customer data, secrets, server addresses, private names or sales figures. Invented data only. Invented phone numbers are `06 000000xx` and `020 000 xxxx`; a push with another number is refused. Search everything that is committed with `bash shop/infra/secrets/pre-push --all-files`.
   After every change of a Payload field run `payload migrate:create <name>` in `shop/apps/web` and commit its files: nothing makes those tables by itself any more. A local shop made before this stops at the start and prints the command to begin again once.
7. No comments in any file. Names explain the code. No `any`, fixed values as `as const` or enums, colours only from the theme, never red, Dutch texts with "je".
   Imports are short: `~/...` is `src/` in `apps/web` and `apps/medusa`, other parts by name (`@minomarkt/medusa/src/...`, `@minomarkt/tests/...`). A branch from before 27 December turns them with `bun ~/.claude/projects/-Users-sadrashameli-Personal-minomarkt/tool/short-paths.ts "$PWD"` in its own `shop/`, commits, and only then merges `nextjs-shop-build`. Without a reason to merge, leave it: the lead does it.
8. Simple code: no dead code, no options that nobody uses, no second way for the same thing.
   Prices come only from `amountText` in `@minomarkt/shared/amounts` and look as today: "€16,00".

## Names that changed after the tasks were written

The tasks sometimes say that a test stands "next to" its code, or name it there. **No test stands in `src/`.** `apps/medusa/src/lib/locks.test.ts` becomes `apps/medusa/tests/lib/locks.test.ts`, and `packages/money/src/divide.test.ts` becomes `packages/money/tests/divide.test.ts`. A test that needs a started Medusa stands in `tests/integration/<part>/`. Every file name is kebab-case, also of a component: `photo.tsx` exports `Photo`. This is how the owner's other projects do it (C40).

## While you work

- Change only the files that your tasks name. `package.json` (except where your task names it), `bun.lock`, `medusa-config.ts`, `proxy.ts`, `next.config.ts`, `turbo.json` and the other files under "Files with one owner" in [roadmap.md](roadmap.md) are changed by their owner. Put the exact lines you need in your report.
- When a contract or plan is wrong or misses something: choose the smallest answer that fits the owner's rules when it touches only your own files, and report it. When it touches another part, build the rest, and report the gap with a proposal.
- Read the source of a library in `node_modules` before you rely on how it behaves.
- Code of a part that is not merged yet: import it by the path and name that its plan or the contract fixes.
- One commit per task, Conventional Commits, scope `shop`, no trailer, for example `feat(shop): write the three modes (P01-T004)`. Stage paths by name. Never push, never stash. Merging `nextjs-shop-build` into your own branch is allowed; the lead merges the other way, also while you still work. So **never rewrite a commit** (no amend, no rebase): a correction is a new commit.
- Do not tick tasks in `tasks.md`. The lead does that at the merge.
- **Look only when it is worth it, and one at a time.** This computer is shared by about 30 agents and its memory is full. Write everything first. Start the shop, a browser or databases once, at the end of your task, only for what cannot be seen by reading. Before starting, run `bash ~/.claude/projects/-Users-sadrashameli-Personal-minomarkt/tool/turn.sh take <your branch>`: it waits until one of six turns is free. Stop everything by your own process numbers and your own container names, and give the turn back with `turn.sh give <your branch>`. A turn lasts at most 15 minutes. What you could not look at goes in your report; the final round looks at it.
- Start no other agents. Do not start the shop, databases or containers unless your brief says so: they are shared by everyone on this computer.
- **Never print the environment or a file with settings**, also not through a script, `env`, `printenv`, `process.env`, `docker inspect` or a dump of an error: this computer holds real keys. Start programs with only the settings they need.
- Temporary files only in your own folder from `mktemp -d`; remove only that folder.
- Work fast. Do not write long reflections. Do not read what you do not need.

## Your report

At most 40 lines: the branch and last commit; per task "written" or what is missing and why; lines for shared files, exact; gaps in contracts; what you could not check. Nothing private in it.
