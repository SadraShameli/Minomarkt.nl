import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Stock of choices',
        name: 'choices',
    },
    subCommands: {
        stock: async () =>
            (await import('~/cli/commands/choices/stock/command')).command,
    },
});
