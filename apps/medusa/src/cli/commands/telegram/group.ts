import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Telegram bots and chats',
        name: 'telegram',
    },
    subCommands: {
        commands: async () => (await import('./commands/command.ts')).command,
        connect: async () => (await import('./connect/command.ts')).command,
        status: async () => (await import('./status/command.ts')).command,
    },
});
