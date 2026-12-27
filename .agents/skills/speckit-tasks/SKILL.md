---
name: 'speckit-tasks'
description: 'Generate an actionable, dependency-ordered tasks.md for the feature based on available design artifacts.'
argument-hint: 'Optional task generation constraints'
compatibility: 'Requires spec-kit project structure with .specify/ directory'
metadata:
    author: 'github-spec-kit'
    source: 'templates/commands/tasks.md'
user-invocable: true
disable-model-invocation: false
---

## User Input

```text
$ARGUMENTS
```

Consider the user input before proceeding, since it can change what the command does (if not empty).

## Pre-Execution Checks

**Extension hooks (before)**: Run the pre-execution extension hooks for `hooks.before_tasks` as `.agents/skills/spec-pipeline/reference/extension-hooks.md` says, before the Outline.

## Outline

1. **Setup**: Run `python3 .specify/scripts/python/setup_tasks.py --json` from repo root and parse FEATURE_DIR, TASKS_TEMPLATE_CONTENT, TASKS_TEMPLATE, and AVAILABLE_DOCS list. `FEATURE_DIR` and `TASKS_TEMPLATE` must be absolute paths when provided. `AVAILABLE_DOCS` is a list of document names/relative paths available under `FEATURE_DIR` (for example `research.md` or `contracts/`). For single quotes in args like "I'm Groot", use escape syntax: e.g 'I'\''m Groot' (or double-quote if possible: "I'm Groot").

2. **Load design documents**: Read from FEATURE_DIR:
    - **Required**: plan.md (tech stack, libraries, structure), spec.md (user stories with priorities)
    - **Optional**: data-model.md (entities), contracts/ (interface contracts), research.md (decisions), quickstart.md (test scenarios)
    - **IF EXISTS**: Load `.specify/memory/constitution.md` for project principles and governance constraints
    - Note: Not all projects have all documents. Generate tasks based on what's available.

3. **Execute task generation workflow**:
    - Load plan.md and extract tech stack, libraries, project structure
    - Load spec.md and extract user stories with their priorities (P1, P2, P3, etc.)
    - If data-model.md exists: Extract entities and map to user stories
    - If contracts/ exists: Map interface contracts to user stories
    - If research.md exists: Extract decisions for setup tasks
    - Generate tasks organized by user story (see Task Generation Rules below)
    - Generate dependency graph showing user story completion order
    - Create parallel execution examples per user story
    - Validate task completeness (each user story has all needed tasks, independently testable)

4. **Generate tasks.md**: Use TASKS_TEMPLATE_CONTENT from the setup JSON as the structure. Fill with:
    - Correct feature name from plan.md
    - Phase 1: Setup tasks (project initialization)
    - Phase 2: Foundational tasks (blocking prerequisites for all user stories)
    - Phase 3+: One phase per user story (in priority order from spec.md)
    - Each phase includes: story goal, independent test criteria, required tests, implementation tasks
    - Final Phase: Polish & cross-cutting concerns
    - All tasks must follow the strict checklist format (see Task Generation Rules below)
    - Clear file paths for each task
    - Dependencies section showing story completion order
    - Parallel execution examples per story
    - Implementation strategy section: everything is built before one switch. Order the work by what waits for what. No smaller first version, no later phase

## Mandatory Post-Execution Hooks

Complete this section before reporting completion to the user.

Run the post-execution extension hooks for `hooks.after_tasks` as `.agents/skills/spec-pipeline/reference/extension-hooks.md` says. With no hook registered, go on to the Completion Report.

## Completion Report

Output path to generated tasks.md and summary:

- Total task count
- Task count per user story
- Parallel opportunities identified
- Independent test criteria for each story
- Coverage: every requirement and inventory line of this part, with its task
- Format validation: Confirm every task follows the checklist format (checkbox, ID, labels, file paths)

Context for task generation: $ARGUMENTS

The tasks.md should be immediately executable - each task must be specific enough that an LLM can complete it without additional context.

## Task Generation Rules

Organize tasks by user story, so each story can be implemented and tested independently.

**Tests** follow the plan and constitution VIII. Every story has tasks that write its unit and browser tests. No task before the final phase runs a test, lint, format or type check.

### Checklist Format

Every task follows this format exactly:

```text
- [ ] [TaskID] [P?] [Story?] Description with file path
```

**Format Components**:

1. **Checkbox**: start with `- [ ]` (markdown checkbox)
2. **Task ID**: Sequential number (T001, T002, T003...) in execution order
3. **[P] marker**: Include it only if the task is parallelizable (different files, no dependencies on incomplete tasks)
4. **[Story] label**: required for user story phase tasks only
    - Format: [US1], [US2], [US3], etc. (maps to user stories from spec.md)
    - Setup phase: no story label
    - Foundational phase: no story label
    - User Story phases: story label required
    - Polish phase: no story label
5. **Description**: Clear action with exact file path

**Examples**:

- ✅ CORRECT: `- [ ] T001 Create project structure per implementation plan`
- ✅ CORRECT: `- [ ] T005 [P] Implement authentication middleware in src/middleware/auth.py`
- ✅ CORRECT: `- [ ] T012 [P] [US1] Create User model in src/models/user.py`
- ✅ CORRECT: `- [ ] T014 [US1] Implement UserService in src/services/user_service.py`
- ❌ WRONG: `- [ ] Create User model` (missing ID and Story label)
- ❌ WRONG: `T001 [US1] Create model` (missing checkbox)
- ❌ WRONG: `- [ ] [US1] Create User model` (missing Task ID)
- ❌ WRONG: `- [ ] T001 [US1] Create model` (missing file path)

### Task Organization

1. **From User Stories (spec.md)** - PRIMARY ORGANIZATION:
    - Each user story (P1, P2, P3...) gets its own phase
    - Map all related components to their story:
        - Models needed for that story
        - Services needed for that story
        - Interfaces/UI needed for that story
        - Required tests for that story
    - Mark story dependencies (most stories should be independent)

2. **From Contracts**:
    - Map each interface contract → to the user story it serves
    - Where the plan requires contract tests, write them in the story's phase.

3. **From Data Model**:
    - Map each entity to the user story(ies) that need it
    - If entity serves multiple stories: Put in earliest story or Setup phase
    - Relationships → service layer tasks in appropriate story phase
    - For each field with constraints in data-model.md (max length, nullable/required, enum values, validation rules), quote the constraint verbatim in the task description so it is not left to implementation-time discretion

4. **From Setup/Infrastructure**:
    - Shared infrastructure → Setup phase (Phase 1)
    - Foundational/blocking tasks → Foundational phase (Phase 2)
    - Story-specific setup → within that story's phase

### Phase Structure

- **Phase 1**: Setup (project initialization)
- **Phase 2**: Foundational (blocking prerequisites, complete before user stories)
- **Phase 3+**: User Stories in priority order (P1, P2, P3...)
    - Within each story: Models → Services → Endpoints → Integration, with the tests written alongside
    - Each phase should be a complete, independently testable increment
- **Final Phase**: Polish & Cross-Cutting Concerns

## Done When

- [ ] tasks.md generated with all phases, task IDs, and file paths
- [ ] Extension hooks dispatched or skipped according to the rules in Mandatory Post-Execution Hooks above
- [ ] Completion reported to user with task count, story breakdown, and coverage of every requirement and inventory line
