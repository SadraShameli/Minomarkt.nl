import { defineCommand, runMain } from 'citty';

import { ui } from '~/cli/ui';
import { findUnknownFlag } from '~/cli/unknown-flag-guard';

const END_OF_MEDUSA_FLAGS = '--';

export const main = defineCommand({
    meta: {
        description: 'Commands of the shop',
        name: 'cli',
        version: '1.0.0',
    },
    subCommands: {
        'after-restore': async () =>
            (await import('./commands/after-restore/command.ts')).command,
        availability: async () =>
            (await import('./commands/availability/group.ts')).group,
        choices: async () =>
            (await import('./commands/choices/group.ts')).group,
        coupons: async () =>
            (await import('./commands/coupons/group.ts')).group,
        customers: async () =>
            (await import('./commands/customers/command.ts')).command,
        deposits: async () =>
            (await import('./commands/deposits/command.ts')).command,
        'google-menu': async () =>
            (await import('./commands/google-menu/command.ts')).command,
        jobs: async () => (await import('./commands/jobs/group.ts')).group,
        log: async () => (await import('./commands/log/command.ts')).command,
        mails: async () => (await import('./commands/mails/group.ts')).group,
        newsletter: async () =>
            (await import('./commands/newsletter/group.ts')).group,
        orders: async () => (await import('./commands/orders/group.ts')).group,
        pickup: async () => (await import('./commands/pickup/group.ts')).group,
        points: async () => (await import('./commands/points/group.ts')).group,
        preorders: async () =>
            (await import('./commands/preorders/command.ts')).command,
        print: async () => (await import('./commands/print/group.ts')).group,
        refresh: async () =>
            (await import('./commands/refresh/command.ts')).command,
        reminders: async () =>
            (await import('./commands/reminders/group.ts')).group,
        report: async () => (await import('./commands/report/group.ts')).group,
        requests: async () =>
            (await import('./commands/requests/group.ts')).group,
        reviews: async () =>
            (await import('./commands/reviews/group.ts')).group,
        screen: async () =>
            (await import('./commands/screen/command.ts')).command,
        search: async () => (await import('./commands/search/group.ts')).group,
        staff: async () => (await import('./commands/staff/group.ts')).group,
        telegram: async () =>
            (await import('./commands/telegram/group.ts')).group,
    },
});

export async function runCli(rawArgs: string[]): Promise<void> {
    const unknownFlag = await findUnknownFlag(rawArgs, main);
    if (unknownFlag === null) {
        await runMain(main, { rawArgs });
    } else {
        ui.fail(unknownFlag);
        process.exitCode = 1;
    }
}

export default function cli(): Promise<void> {
    const start = process.argv.indexOf(END_OF_MEDUSA_FLAGS) + 1;
    return runCli(process.argv.slice(start));
}
