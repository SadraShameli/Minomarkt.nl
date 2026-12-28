import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Newsletter signups and the confirmation mail',
        name: 'newsletter',
    },
    subCommands: {
        signups: async () =>
            (await import('~/cli/commands/newsletter/signups/command')).command,
        template: async () =>
            (await import('~/cli/commands/newsletter/template/command'))
                .command,
        'template-export': async () =>
            (await import('~/cli/commands/newsletter/template-export/command'))
                .command,
    },
});
