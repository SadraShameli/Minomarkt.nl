import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Switch dishes and choices on and off',
        name: 'availability',
    },
    subCommands: {
        list: async () => (await import('./list/command.ts')).command,
        off: async () => (await import('./off/command.ts')).command,
        on: async () => (await import('./on/command.ts')).command,
    },
});
