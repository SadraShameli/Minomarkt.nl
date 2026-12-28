import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Close and reopen days, move an order',
        name: 'pickup',
    },
    subCommands: {
        close: async () =>
            (await import('~/cli/commands/pickup/close/command')).command,
        move: async () =>
            (await import('~/cli/commands/pickup/move/command')).command,
        reopen: async () =>
            (await import('~/cli/commands/pickup/reopen/command')).command,
    },
});
