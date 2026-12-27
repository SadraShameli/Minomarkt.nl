import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Orders for pickup',
        name: 'orders',
    },
    subCommands: {
        open: async () => (await import('./open/command.ts')).command,
        today: async () => (await import('./today/command.ts')).command,
    },
});
