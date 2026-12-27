import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Daily reports',
        name: 'report',
    },
    subCommands: {
        evening: async () =>
            (await import('~/cli/commands/report/evening/command')).command,
        morning: async () =>
            (await import('~/cli/commands/report/morning/command')).command,
    },
});
