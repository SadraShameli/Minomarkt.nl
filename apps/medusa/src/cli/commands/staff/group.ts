import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Staff and the owner',
        name: 'staff',
    },
    subCommands: {
        list: async () => (await import('./list/command.ts')).command,
        owner: async () => (await import('./owner/command.ts')).command,
    },
});
