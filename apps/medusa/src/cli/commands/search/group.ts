import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Search lists, also at Algolia',
        name: 'search',
    },
    subCommands: {
        ranking: async () =>
            (await import('~/cli/commands/search/ranking/command')).command,
        rebuild: async () =>
            (await import('~/cli/commands/search/rebuild/command')).command,
        settings: async () =>
            (await import('~/cli/commands/search/settings/command')).command,
        sync: async () =>
            (await import('~/cli/commands/search/sync/command')).command,
    },
});
