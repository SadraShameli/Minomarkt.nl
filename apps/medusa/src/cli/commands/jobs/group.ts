import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Scheduled jobs',
        name: 'jobs',
    },
    subCommands: {
        list: async () => (await import('./list/command.ts')).command,
        run: async () => (await import('./run/command.ts')).command,
    },
});
