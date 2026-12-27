import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { logWork } from '~/cli/log-work';
import { OrderNumber } from '~/cli/order-number';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import {
    findReminders,
    type OnlyOrder,
    sendReminders,
} from '~/workflows/order-messages/send-reminders';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

const SUBJECT = 'pickup-reminders';
const NOBODY = 'Er is geen herinnering te versturen.';
const NOT_POSSIBLE =
    'Deze bestelling krijgt geen herinnering: zij is niet meer open, is minder dan 6 uur van tevoren besteld, heeft geen e-mailadres, of de klant wil geen herinneringen.';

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

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        order: {
            description: 'Only this order number, also earlier or once more',
            type: 'string',
        },
    },
    meta: {
        description: 'Remind customers who pick up within 4 hours',
        name: 'customers',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: z.object({ order: OrderNumber.optional() }),
            preview: async (scope, { order }) => {
                const only = await onlyOf(scope, order);
                const found = await findReminders(scope, new Date(), only);
                if (found.length === 0) {
                    ui.lines([only === null ? NOBODY : NOT_POSSIBLE]);
                    return;
                }
                ui.lines(
                    found.map(
                        ({ number }) =>
                            `#${number} zou een herinnering krijgen.`,
                    ),
                );
            },
            run: async (context, { order }) => {
                const { scope } = context;
                const only = await onlyOf(scope, order);
                const sent = await logWork(
                    context,
                    only?.orderId ?? SUBJECT,
                    () => sendReminders(scope, only),
                );
                if (sent === 0) {
                    ui.lines([only === null ? NOBODY : NOT_POSSIBLE]);
                    return;
                }
                ui.lines([`Herinneringen klaargezet: ${sent}.`]);
            },
        }),
});
