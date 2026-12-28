import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Review requests',
        name: 'reviews',
    },
    subCommands: {
        request: async () =>
            (await import('~/cli/commands/reviews/request/command')).command,
    },
});
