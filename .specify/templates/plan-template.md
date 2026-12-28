# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]

**Input**: Feature specification from `specs/[###-feature-name]/spec.md`

**Note**: Filled by `/speckit-plan`. Read `AGENTS.md` and `.specify/memory/constitution.md` first.

## Summary

[Primary requirement, observable result and technical approach supported by research]

## Technical Context

**Language/Version**: [Exact versions, from the manifest and lockfile]

**Primary Dependencies**: [Exact pins, with the installed APIs this design uses]

**Storage**: [Owning store, schema and migrations; which part of the system may write it]

**Testing**: [New unit and browser tests, with the commands of the one final round]

**Target Platform**: [Runtime, hosting and supported browsers]

**Project Type**: [Affected app, service, worker or script, and the repository it lives in]

**Performance Goals**: [Measurable goals and how they are measured]

**Constraints**: [Money, stock, privacy, accessibility, SEO and hosting constraints]

**Scale/Scope**: [Affected pages, owners, callers and outside services]

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

- [ ] Owner constraints: every number in `owner-constraints.md` is kept, with the place that shows it.
- [ ] Existing solutions first: for every part, library and piece of own code, name the candidates checked with their numbers, and why the choice won (constitution VI).
- [ ] Ready third-party screens are used, not rebuilt. Own site screens come from shadcn: name the block or components for each screen, and the reason for every own component.
- [ ] Nothing dropped: every inventory line this feature touches is covered.
- [ ] Money, stock and pickup times: name who owns each amount, reservation and payment state, and what happens on a repeat, a race or an unknown result.
- [ ] The live shop keeps working: name what customers, orders, points and web addresses go through.
- [ ] Customer data: name what is stored, who can read it and how long it stays; no personal data or secret in the public repository.
- [ ] One source of truth, typed at every boundary: name the owner of each value and the schema that checks outside data.
- [ ] The owner's look and words: Dutch copy with "je", current colours, no red, WCAG 2.2 AA.
- [ ] Verification and authority: name the checks, run once at the end; deploys, real orders, messages and data deletion wait for the owner.

[Record the exact evidence and applicable rule paths for each item. A mandatory rule cannot be waived through Complexity Tracking.]

## Project Structure

### Documentation

```text
specs/[###-feature]/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
└── tasks.md
```

`/speckit-plan` produces the design artifacts. `/speckit-tasks` produces tasks.md after the plan is ready.

### Source Code

```text
[repository]/[owning folder]/
[repository]/tests/[matching path]/
```

Replace this tree with only the feature's actual files and packages.

**Structure Decision**: [Owners, allowed dependencies between them and the callers that change]

## Verification and Acceptance

[Name each check with its command. All run in the one round at the very end (constitution VIII). Separate what a test proves, what was looked at by hand and what was not verified.]

[Name the steps only the owner may start, such as a deploy, a real order or a data import on live.]

## Complexity Tracking

Record permitted design tradeoffs only. Resolve every conflict with a mandatory rule in the plan.

| Decision        | Why Needed                         | Simpler Alternative Rejected Because |
| --------------- | ---------------------------------- | ------------------------------------ |
| [Design choice] | [Current requirement and evidence] | [Concrete limitation]                |
