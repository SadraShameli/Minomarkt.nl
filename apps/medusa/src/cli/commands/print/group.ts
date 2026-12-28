import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Receipt printer',
        name: 'print',
    },
    subCommands: {
        again: async () =>
            (await import('~/cli/commands/print/again/command')).command,
        status: async () =>
            (await import('~/cli/commands/print/status/command')).command,
    },
});
