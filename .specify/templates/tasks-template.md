---
description: 'Task list template for feature implementation'
---

# Tasks: [FEATURE NAME]

**Input**: Design documents from `specs/[###-feature-name]/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md and applicable contracts/

**Rules**: Read `AGENTS.md` and `.specify/memory/constitution.md`. This template never overrides them.

**Tests**: Tasks write new unit tests for own code and browser tests for each flow, next to the code. Nothing is run before the final phase: no test, lint, format or type check (constitution VIII). Do not test what a library already tests.

**Organization**: Group tasks by independently testable user story. Replace every example and placeholder with the feature's actual paths and acceptance criteria.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Independent work on disjoint files, with no unfinished dependency. Code-writing agents use separate worktrees.
- **[Story]**: The user story, such as US1, US2 or US3.
- Include exact file paths and the evidence needed to mark each task complete.

## Path Conventions

- Use the source and test layout `plan.md` fixes, and name the repository when a task is not in this one.
- Extend the existing owner of a behaviour. Do not add a second owner or an alias.

## Phase 1: Setup and Contract Review

- [ ] T001 Read the feature artifacts and applicable rules; identify the existing owners
- [ ] T002 Verify every referenced dependency API against its installed source or authoritative documentation
- [ ] T003 [P] Define the feature's typed contracts in [exact owning paths]

## Phase 2: Foundational Work

**Purpose**: Dependencies shared by the user stories. A story starts only after the dependencies it needs are complete.

- [ ] T004 Define the stored data and its migration in [exact paths]
- [ ] T005 Wire the shared dependencies in [exact paths]
- [ ] T006 [P] Add deterministic fixtures for the shared contracts in [exact test paths]

**Checkpoint**: The shared contracts and required wiring are ready.

## Phase 3: User Story 1: [Title] (Priority: P1)

**Goal**: [Observable behavior]

**Independent Test**: [Concrete scenario and expected evidence]

### Tests for User Story 1

- [ ] T007 [P] [US1] Write the unit tests in [exact paths]; do not run them
- [ ] T008 [P] [US1] Write the browser test of the flow in [exact paths]; do not run it

### Implementation for User Story 1

- [ ] T009 [US1] Implement [behavior] on its existing owner in [exact paths]
- [ ] T010 [US1] Wire the registered variant or typed caller in [exact paths]

**Checkpoint**: The story meets its independent acceptance scenario.

## Phase 4: User Story 2: [Title] (Priority: P2)

**Goal**: [Observable behavior]

**Independent Test**: [Concrete scenario and expected evidence]

### Tests for User Story 2

- [ ] T012 [P] [US2] Write the story's unit and browser tests in [exact paths]; do not run them

### Implementation for User Story 2

- [ ] T013 [US2] Implement [behavior] on its owning type in [exact paths]

**Checkpoint**: The story meets its independent acceptance scenario.

[Add or remove story phases to match spec.md. Keep identifiers sequential.]

## Final Phase: Integration and Verification

A part's task list has no test round. The one round is a task in the overall task list, after every part is written and merged.

- [ ] TXXX Rewire every caller and remove obsolete names, aliases, fallback dispatch and old-format readers
- [ ] TXXX [P] Update the affected current docs, rules and skill references in [exact paths]; preserve dated evidence as dated evidence
- [ ] TXXX Review the complete diff against the constitution and `AGENTS.md`
- [ ] TXXX Validate quickstart commands within the task's authorization and record what was tested, looked at by hand and not verified

**Release boundary**: Agents never deploy, place real orders, message customers or delete data without the owner's word. Name every check that did not run.

## Dependencies and Execution Order

- Setup precedes foundational changes.
- Each story depends only on the foundations and preceding stories it actually uses; name those dependencies explicitly.
- Independent work marked [P] can run together on disjoint files. Nothing is run until the final round.
- A story is complete when its acceptance evidence exists, not when its source files exist.
- Commit logical changes with explicit paths and Conventional Commits; push only a feature branch when shipping is authorized.

## Notes

- No skipped tests, xfails, checker bypasses or exemptions to mandatory rules.
- Never delete the owner's data without authorization.
- Record a blocked acceptance step honestly instead of checking it off.
- Remove all sample tasks from the generated tasks.md.
