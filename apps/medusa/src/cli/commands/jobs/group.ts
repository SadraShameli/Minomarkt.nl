import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Scheduled jobs',
        name: 'jobs',
    },
    subCommands: {
        list: async () =>
            (await import('~/cli/commands/jobs/list/command')).command,
        run: async () =>
            (await import('~/cli/commands/jobs/run/command')).command,
    },
});
