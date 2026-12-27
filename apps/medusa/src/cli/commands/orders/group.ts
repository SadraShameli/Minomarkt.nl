import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Orders for pickup',
        name: 'orders',
    },
    subCommands: {
        open: async () =>
            (await import('~/cli/commands/orders/open/command')).command,
        today: async () =>
            (await import('~/cli/commands/orders/today/command')).command,
    },
});
