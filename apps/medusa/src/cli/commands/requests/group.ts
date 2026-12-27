import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Requests from the forms',
        name: 'requests',
    },
    subCommands: {
        recent: async () => (await import('./recent/command.ts')).command,
        show: async () => (await import('./show/command.ts')).command,
    },
});
