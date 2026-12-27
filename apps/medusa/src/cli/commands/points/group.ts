import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Mino Punten',
        name: 'points',
    },
    subCommands: {
        correct: async () => (await import('./correct/command.ts')).command,
        expire: async () => (await import('./expire/command.ts')).command,
        figures: async () => (await import('./figures/command.ts')).command,
    },
});
