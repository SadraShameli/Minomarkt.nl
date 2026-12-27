import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Coupons',
        name: 'coupons',
    },
    subCommands: {
        list: async () => (await import('./list/command.ts')).command,
        make: async () => (await import('./make/command.ts')).command,
    },
});
