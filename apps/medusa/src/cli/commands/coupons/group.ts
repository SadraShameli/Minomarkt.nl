import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Coupons',
        name: 'coupons',
    },
    subCommands: {
        list: async () =>
            (await import('~/cli/commands/coupons/list/command')).command,
        make: async () =>
            (await import('~/cli/commands/coupons/make/command')).command,
    },
});
