# Extension hooks

Every `speckit-*` skill runs the hooks registered under its own key of the `.specify/` file `extensions.yml` before its first step (`hooks.before_<skill>`) and before it reports (`hooks.after_<skill>`). The procedure is the same for all of them.

1. If the `.specify/` file `extensions.yml` does not exist, or registers no hook under the key, skip silently (a post-execution step goes on to the skill's Completion Report where it has one, else to its report).
2. If the YAML cannot be parsed, do not skip silently: tell the user that the `.specify/` file `extensions.yml` could not be read (include the parser error) and that no hooks were checked, including any mandatory (`optional: false`) hooks registered there, then continue.
3. Drop hooks whose `enabled` is `false`; a hook without the field is enabled.
4. Never evaluate a `condition`: a hook with none (or an empty one) is executable; a hook with a non-empty one is skipped and left to the HookExecutor.
5. Turn a hook's command name into its invocation by replacing dots with hyphens (`speckit.git.commit` becomes `/speckit-git-commit`).
6. Emit, per executable hook, by its `optional` flag, with `Pre-Hook` in the label for a before hook (`**Optional Pre-Hook**`, `**Automatic Pre-Hook**`) and plain `Hook` for an after hook:

    Optional (`optional: true`):

       ## Extension Hooks

       **Optional Hook**: {extension}
       Command: `/{command}`
       Description: {description}

       Prompt: {prompt}
       To execute: `/{command}`

    Mandatory (`optional: false`):

       ## Extension Hooks

       **Automatic Hook**: {extension}
       Executing: `/{command}`
       EXECUTE_COMMAND: {command}

    A mandatory before hook adds `Wait for the result of the hook command before proceeding to the <first section>.`, naming the section the skill's stub gives: the Goal for analyze and converge, the Execution Steps for checklist, the Outline for the others.

7. After emitting a mandatory block, actually invoke the hook the way this session runs a command (a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`) and wait for it to finish before continuing; emitting the block alone does not run it. At a post-execution step this completes before the Completion Report.
