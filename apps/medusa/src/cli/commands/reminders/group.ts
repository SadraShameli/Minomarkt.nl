import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Reminders for customers and staff',
        name: 'reminders',
    },
    subCommands: {
        customers: async () => (await import('./customers/command.ts')).command,
        staff: async () => (await import('./staff/command.ts')).command,
    },
});
