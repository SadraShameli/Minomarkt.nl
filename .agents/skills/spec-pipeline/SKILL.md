---
name: spec-pipeline
description: Runs the whole Spec Kit flow inside Claude Code, in two halves. First the spec is written down completely (specify, clarify with the owner's gate, plan with spikes of the riskiest assumptions, checklists, tasks, then analyze and converge until clean), with no implementation. Then, on the owner's go, implement followed by converge-and-implement rounds until nothing is left. Use when the owner types /spec-pipeline with a feature description or asks to run the full spec flow, the spec pipeline or the whole Spec Kit cycle.
---

# Spec pipeline

One command for the owner's full spec-driven flow, run in this session through the Spec Kit skills (`speckit-*`, managed by Spec Kit; this skill only orders them). Every step shares this session's context, and the owner answers questions with the question tool.

The flow has two halves:

- **Write it down:** the spec, plan, checklists and tasks are complete and consistent before any code exists, because the owner reads and approves the written design first.
- **Build it:** implementation runs only on the owner's explicit go, and is then converged until nothing is left.

## Input

The arguments are the feature description. Flags inside them:

- `--constitution`: run `speckit-constitution` first.
- `--skip-clarify`: no clarify step and no gate.
- `--skip-checklist`: no checklist step.

With no description, ask for one with AskUserQuestion before anything runs.

## Half one: write it down (no implementation)

**Too large for one task list?** Follow Spec Kit's "spec of specs": steps 1 to 5 once for the whole, then a `roadmap.md` that gives every requirement to exactly one part, then steps 6 to 9 per part in its own folder, then steps 8 and 9 once more over all parts together. For the new shop the order is in `specs/001-nextjs-shop/technical-direction.md`. Agents that work side by side put `SPECIFY_FEATURE_DIRECTORY=specs/<part>` and `SPECIFY_FEATURE_NO_PERSIST=1` in front of every Spec Kit script, so each finds its own part.

Each step runs through the Skill tool, in order. A shell read of a `SKILL.md` never replaces loading it; only a harness without a Skill tool reads the `SKILL.md` and its references instead.

1. **Constitution** (only with `--constitution`): `speckit-constitution` with the description.
2. **Specify:** `speckit-specify` with the description. Note the feature folder it creates under `specs/`. Ask every `[NEEDS CLARIFICATION]` question with AskUserQuestion: one or two plain sentences, recommended option first.
3. **Clarify** (unless `--skip-clarify`): `speckit-clarify`, asking the owner every clarification question the same way.
    - Then the gate: ask the owner to approve the clarified spec or reject it.
    - A rejection stops the pipeline and reports where the spec stands.
4. **Plan:** `speckit-plan`. Ground it in the code: read the owners, callers and installed library sources the design rests on, and record what was found in `research.md`.
5. **Spike the riskiest assumptions:** before the plan is trusted, test each assumption the design cannot survive being wrong about in a scratch folder (the session scratchpad), never the repository.
    - Examples: a library driven in a way its docs only hint at; transactional or ordering behaviour; a wire or format round trip.
    - Record each result in `research.md` as evidence, fix the plan where a spike contradicts it, and delete the scratch folder.
6. **Checklist** (unless `--skip-checklist`): `speckit-checklist`. Generate one checklist per domain the feature touches (for example data integrity, security, reliability, the money path) from the spec and plan, without asking. Fix every gap a checklist exposes in the spec or plan before the tasks. An independent reviewer ticks each item; none is open before the owner's go.
7. **Tasks:** `speckit-tasks`.
8. **Analyze and converge, round one:**
    - `speckit-analyze`, then resolve every finding in spec, plan and tasks.
    - Then `speckit-converge`. Before implementation every requirement reads as missing, so converge appends only gaps that no existing task covers. It leaves `tasks.md` unchanged when every gap is already tasked.
    - A finding that needs the owner's decision is asked with AskUserQuestion.
9. **Analyze and converge, round two:** the same pair on the remediated artifacts. Repeat until both come back clean.
    - **Independent review:** after round two, new agents who wrote nothing of it review the spec, plan, research and tasks against the feature's `owner-constraints.md`, one verdict per constraint, as that file describes. Fix every finding and let a new reviewer check the fixes, until none is left. The same review also runs once after the research, before the plan.
10. **Save it:** commit the feature folder on a docs branch and open its pull request. Do not merge it: a merge into `release` deploys the live shop. When the owner asks for the merge, put `[skip ci]` in its title, because these files change nothing in the shop.
11. **Stop for the owner's go.**
    - Report the feature folder, the clarify answers, the spikes' evidence, the checklists and the task count.
    - Report any open owner decisions, asked with AskUserQuestion.
    - Implementation waits for the owner's explicit go.

Work already started elsewhere (a builder on a branch) is recorded in the tasks as built or in flight, never duplicated. A builder whose brief predates the spec is pointed at the spec, which overrides its brief.

## Half two: build it (on the owner's go)

12. **Implement:** `speckit-implement`.
    - First create the branch `nextjs-shop` from the approved docs branch, not from `release`, and check that `.claude/hooks`, `.agents`, `.specify` and `specs` are in it. Commit the empty file `.claude/building` on it. That switches on the lock against tests, lints and builds in every worktree made from it. The new `package.json` files use only script names the lock knows: `test`, `lint`, `format`, `typecheck`, `build`, `e2e`, with a suffix if needed.
    - Work happens in the repository `plan.md` names. Builders work in their own worktrees and branches.
    - The lead reviews every branch. A merge that deploys waits for the owner.
13. **Converge and implement, round one:** `speckit-converge` on the built code, then `speckit-implement` for every task it appends.
14. **Converge and implement, again:** the same pair, until converge finds nothing. The test round does not start while a task is open.
15. **The one test round:** only after every line of code is written, refactored and merged. Ask the owner, then replace `.claude/building` with `.claude/final-round`, which opens the lock. Remove both files before the merge into `release`. Run the lint, format, type, unit and browser checks of the whole project in parallel, divide the failures over the builders, run only the failed parts again after their fixes, and end with one full green round.
16. **Report the result:** converged and green.

## Rules that still apply

- **The repository's rules hold in every step:** `AGENTS.md` for code in this repository, and `.specify/memory/constitution.md` for every spec, plan and task.
- **This repository is public:** no customer data, secrets, server addresses or sales figures in a spec.
- **Tests:** write the new unit and browser tests with the code, and run nothing until every line of the whole project is written and merged: no test, lint, format or type check per task, agent, branch or round (constitution VIII). The one round is the last step before going live.
- **Owner-reserved decisions are asked, never assumed:** deploys, real orders, messages to customers, prices, paid services, deleting data and any relaxation of a standing rule. The spec records the answer.
- **Commit, push and merge** only as the owner's standing rules say.

## Report

After each half, report:

- the feature folder;
- what each step produced or changed;
- the spikes' evidence;
- the analyze and converge results;
- what was tested and what was not verified;
- after half two, that it is converged and green.
