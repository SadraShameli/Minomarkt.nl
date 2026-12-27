import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Receipt printer',
        name: 'print',
    },
    subCommands: {
        again: async () => (await import('./again/command.ts')).command,
        status: async () => (await import('./status/command.ts')).command,
    },
});
