import { defineCommand } from 'citty';

export const group = defineCommand({
    meta: {
        description: 'Reminders for customers and staff',
        name: 'reminders',
    },
    subCommands: {
        customers: async () =>
            (await import('~/cli/commands/reminders/customers/command'))
                .command,
        staff: async () =>
            (await import('~/cli/commands/reminders/staff/command')).command,
    },
});
