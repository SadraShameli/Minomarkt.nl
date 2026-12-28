import { defineCommand } from 'citty';

import { runCli } from '~/cli/base/run-cli';

const END_OF_MEDUSA_FLAGS = '--';

export const main = defineCommand({
    meta: {
        description: 'Commands of the shop',
        name: 'cli',
        version: '1.0.0',
    },
    subCommands: {
        'after-restore': async () =>
            (await import('~/cli/commands/after-restore/command')).command,
        availability: async () =>
            (await import('~/cli/commands/availability/group')).group,
        choices: async () =>
            (await import('~/cli/commands/choices/group')).group,
        coupons: async () =>
            (await import('~/cli/commands/coupons/group')).group,
        customers: async () =>
            (await import('~/cli/commands/customers/command')).command,
        deposits: async () =>
            (await import('~/cli/commands/deposits/command')).command,
        'google-menu': async () =>
            (await import('~/cli/commands/google-menu/command')).command,
        jobs: async () => (await import('~/cli/commands/jobs/group')).group,
        log: async () => (await import('~/cli/commands/log/command')).command,
        mails: async () => (await import('~/cli/commands/mails/group')).group,
        newsletter: async () =>
            (await import('~/cli/commands/newsletter/group')).group,
        orders: async () => (await import('~/cli/commands/orders/group')).group,
        pickup: async () => (await import('~/cli/commands/pickup/group')).group,
        points: async () => (await import('~/cli/commands/points/group')).group,
        preorders: async () =>
            (await import('~/cli/commands/preorders/command')).command,
        print: async () => (await import('~/cli/commands/print/group')).group,
        refresh: async () =>
            (await import('~/cli/commands/refresh/command')).command,
        reminders: async () =>
            (await import('~/cli/commands/reminders/group')).group,
        report: async () => (await import('~/cli/commands/report/group')).group,
        requests: async () =>
            (await import('~/cli/commands/requests/group')).group,
        reviews: async () =>
            (await import('~/cli/commands/reviews/group')).group,
        screen: async () =>
            (await import('~/cli/commands/screen/command')).command,
        search: async () => (await import('~/cli/commands/search/group')).group,
        staff: async () => (await import('~/cli/commands/staff/group')).group,
        telegram: async () =>
            (await import('~/cli/commands/telegram/group')).group,
    },
});

export default function cli(): Promise<void> {
    const start = process.argv.indexOf(END_OF_MEDUSA_FLAGS) + 1;
    return runCli(main, 'cli', process.argv.slice(start));
}
