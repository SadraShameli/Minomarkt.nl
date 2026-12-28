import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Mino Punten',
        name: 'points',
    },
    subCommands: {
        correct: async () =>
            (await import('~/cli/commands/points/correct/command')).command,
        expire: async () =>
            (await import('~/cli/commands/points/expire/command')).command,
        figures: async () =>
            (await import('~/cli/commands/points/figures/command')).command,
    },
});
