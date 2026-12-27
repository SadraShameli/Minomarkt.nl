import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Switch dishes and choices on and off',
        name: 'availability',
    },
    subCommands: {
        list: async () =>
            (await import('~/cli/commands/availability/list/command')).command,
        off: async () =>
            (await import('~/cli/commands/availability/off/command')).command,
        on: async () =>
            (await import('~/cli/commands/availability/on/command')).command,
    },
});
