import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { config, findOrderAlerts } from '~/jobs/order-alerts';
import {
    findReminders,
    type OnlyOrder,
    sendReminders,
} from '~/workflows/order-messages/send-reminders';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

import {
    defineCommand,
    defineWork,
    NoInput,
} from '../shop-runner/define-command.ts';
import { logWork } from '../shop-runner/log-work.ts';
import { numbersOf, OrderNumber } from '../shop-runner/order-number.ts';
import { startJob } from '../shop-runner/start-job.ts';

const SUBJECT = 'pickup-reminders';
const NOBODY = 'Er is geen herinnering te versturen.';
const NOT_POSSIBLE =
    'Deze bestelling krijgt geen herinnering: zij is niet meer open, is minder dan 6 uur van tevoren besteld, heeft geen e-mailadres, of de klant wil geen herinneringen.';

const CustomersInput = z.strictObject({ order: OrderNumber.optional() });

async function onlyOf(
    scope: MedusaContainer,
    order: string | undefined,
): Promise<OnlyOrder | null> {
    return order === undefined
        ? null
        : {
              again: randomUUID(),
              orderId: (await findRecord(scope, order)).order_id,
          };
}

export default defineCommand({
    summary: 'Herinneringen',
    works: {
        customers: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: CustomersInput,
            run: async (context, { order }) => {
                const { scope } = context;
                const only = await onlyOf(scope, order);
                const sent = await logWork(
                    context,
                    only?.orderId ?? SUBJECT,
                    () => sendReminders(scope, only),
                );
                if (sent === 0) {
                    return { lines: [only === null ? NOBODY : NOT_POSSIBLE] };
                }
                return { lines: [`Herinneringen klaargezet: ${sent}.`] };
            },
            summary:
                'Herinnert klanten die binnen 4 uur afhalen: [order=<nummer>, ook eerder of nog een keer]',
            test: async ({ scope }, { order }) => {
                const only = await onlyOf(scope, order);
                const found = await findReminders(scope, new Date(), only);
                if (found.length === 0) {
                    return { lines: [only === null ? NOBODY : NOT_POSSIBLE] };
                }
                return {
                    lines: found.map(
                        ({ number }) =>
                            `#${number} zou een herinnering krijgen.`,
                    ),
                };
            },
        }),
        staff: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: NoInput,
            run: (context) => startJob(context, config.name),
            summary:
                'Meldt aan het team welke bestellingen bijna of al over hun tijd zijn',
            test: async ({ scope }) => {
                const alerts = await findOrderAlerts(scope);
                const linesOf = async (kind: AlertKind, text: string) => {
                    const numbers = await numbersOf(
                        scope,
                        alerts
                            .filter((alert) => alert.kind === kind)
                            .map(({ subject }) => subject.id),
                    );
                    return `${text}: ${numbers.join(', ') || 'geen'}.`;
                };
                return {
                    lines: [
                        await linesOf(AlertKind.OrderDue, 'Bijna tijd'),
                        await linesOf(AlertKind.OrderOverdue, 'Over de tijd'),
                    ],
                };
            },
        }),
    },
});
