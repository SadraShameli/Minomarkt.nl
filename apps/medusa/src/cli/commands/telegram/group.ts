import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Telegram bots and chats',
        name: 'telegram',
    },
    subCommands: {
        commands: async () =>
            (await import('~/cli/commands/telegram/commands/command')).command,
        connect: async () =>
            (await import('~/cli/commands/telegram/connect/command')).command,
        status: async () =>
            (await import('~/cli/commands/telegram/status/command')).command,
    },
});
