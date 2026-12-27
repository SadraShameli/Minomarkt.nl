import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Daily reports',
        name: 'report',
    },
    subCommands: {
        evening: async () => (await import('./evening/command.ts')).command,
        morning: async () => (await import('./morning/command.ts')).command,
    },
});
