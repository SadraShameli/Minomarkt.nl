import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Search lists, also at Algolia',
        name: 'search',
    },
    subCommands: {
        ranking: async () => (await import('./ranking/command.ts')).command,
        rebuild: async () => (await import('./rebuild/command.ts')).command,
        settings: async () => (await import('./settings/command.ts')).command,
        sync: async () => (await import('./sync/command.ts')).command,
    },
});
