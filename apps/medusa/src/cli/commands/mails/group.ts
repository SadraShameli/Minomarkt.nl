import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Every mail and SMS as a test',
        name: 'mails',
    },
    subCommands: {
        export: async () => (await import('./export/command.ts')).command,
        list: async () => (await import('./list/command.ts')).command,
        send: async () => (await import('./send/command.ts')).command,
        sms: async () => (await import('./sms/command.ts')).command,
    },
});
