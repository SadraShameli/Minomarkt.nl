import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Newsletter signups and the confirmation mail',
        name: 'newsletter',
    },
    subCommands: {
        signups: async () => (await import('./signups/command.ts')).command,
        template: async () => (await import('./template/command.ts')).command,
        'template-export': async () =>
            (await import('./template-export/command.ts')).command,
    },
});
