import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Every mail and SMS as a test',
        name: 'mails',
    },
    subCommands: {
        export: async () =>
            (await import('~/cli/commands/mails/export/command')).command,
        list: async () =>
            (await import('~/cli/commands/mails/list/command')).command,
        send: async () =>
            (await import('~/cli/commands/mails/send/command')).command,
        sms: async () =>
            (await import('~/cli/commands/mails/sms/command')).command,
    },
});
