import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Requests from the forms',
        name: 'requests',
    },
    subCommands: {
        recent: async () =>
            (await import('~/cli/commands/requests/recent/command')).command,
        show: async () =>
            (await import('~/cli/commands/requests/show/command')).command,
    },
});
