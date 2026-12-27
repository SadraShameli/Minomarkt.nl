import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Close and reopen days, move an order',
        name: 'pickup',
    },
    subCommands: {
        close: async () => (await import('./close/command.ts')).command,
        move: async () => (await import('./move/command.ts')).command,
        reopen: async () => (await import('./reopen/command.ts')).command,
    },
});
