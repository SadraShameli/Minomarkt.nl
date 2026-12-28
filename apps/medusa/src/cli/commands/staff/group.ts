import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Staff and the owner',
        name: 'staff',
    },
    subCommands: {
        list: async () =>
            (await import('~/cli/commands/staff/list/command')).command,
        owner: async () =>
            (await import('~/cli/commands/staff/owner/command')).command,
    },
});
