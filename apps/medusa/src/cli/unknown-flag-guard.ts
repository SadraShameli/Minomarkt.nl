import { parseArgs } from 'node:util';

import type { ArgsDef, CommandDef } from 'citty';

const HELP_FLAGS: ReadonlySet<string> = new Set(['--help', '-h']);
const VERSION_FLAGS: ReadonlySet<string> = new Set(['--version', '-v']);

function findFaultInFlags(
    rawArgs: readonly string[],
    argsDef: ArgsDef,
): string | null {
    const defined = Object.entries(argsDef);
    try {
        parseArgs({
            allowPositionals: defined.some(
                ([, { type }]) => type === 'positional',
            ),
            args: [...rawArgs],
            options: Object.fromEntries(
                defined
                    .filter(([, { type }]) => type !== 'positional')
                    .map(([name, { type }]) => [
                        name,
                        { type: type === 'boolean' ? 'boolean' : 'string' },
                    ]),
            ),
            strict: true,
        });
        return null;
    } catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}

export async function findUnknownFlag(
    rawArgs: readonly string[],
    { args, subCommands }: CommandDef,
): Promise<string | null> {
    const [name = '', ...rest] = rawArgs;
    const isVersion = rest.length === 0 && VERSION_FLAGS.has(name);
    if (isVersion || rawArgs.some((word) => HELP_FLAGS.has(word))) {
        return null;
    }
    const commands = await (typeof subCommands === 'function'
        ? subCommands()
        : subCommands);
    if (commands === undefined) {
        const argsDef = await (typeof args === 'function' ? args() : args);
        return findFaultInFlags(rawArgs, argsDef ?? {});
    }
    if (name.startsWith('-')) {
        return `Unknown flag ${name}. Flags come after the command.`;
    }
    const found = Object.hasOwn(commands, name) ? commands[name] : undefined;
    const command = await (typeof found === 'function' ? found() : found);
    return command === undefined ? null : findUnknownFlag(rest, command);
}
