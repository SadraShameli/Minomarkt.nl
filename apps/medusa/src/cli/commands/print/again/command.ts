import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { PRINT_TEXTS } from '@minomarkt/emails/lib/order-texts';
import { JobState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { OrderNumber } from '~/cli/order-number';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import { isActive, mayPrint } from '~/modules/printing/job-machine';
import { PrintRefusal } from '~/modules/printing/refusals';
import { actorOf } from '~/modules/staff/access/log';
import { REFUSAL_TEXTS, textIfRefused } from '~/telegram/screens/receipt';
import { printAgain } from '~/workflows/printing/print-receipt';
import { readPrinting } from '~/workflows/printing/read/printing';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

const CAN_BE_RELEASED: ReadonlySet<JobState> = new Set([
    JobState.Failed,
    JobState.Held,
]);

async function refusalOf(
    scope: MedusaContainer,
    order: string,
): Promise<keyof typeof REFUSAL_TEXTS | null> {
    const { order_id: orderId, state } = await findRecord(scope, order);
    const { jobs, settings } = await readPrinting(scope, orderId);
    if (!mayPrint(state)) {
        return PrintRefusal.OrderNotPrintable;
    }
    if (settings.stationId === null) {
        return PrintRefusal.NoStation;
    }
    if (jobs.some((job) => job.state === JobState.Uncertain)) {
        return PrintRefusal.JobUncertain;
    }
    const isWaiting = jobs.some(
        (job) =>
            isActive(job) &&
            !(settings.automaticRelease && CAN_BE_RELEASED.has(job.state)),
    );
    return isWaiting ? PrintRefusal.JobActive : null;
}

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        order: {
            description: 'Order number',
            required: true,
            type: 'string',
        },
    },
    meta: { description: 'Print the receipt of an order again', name: 'again' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.PrintAgain,
            input: z.object({ order: OrderNumber }),
            preview: async (scope, { order }) => {
                const refusal = await refusalOf(scope, order);
                ui.lines([
                    refusal === null
                        ? `Bon #${order} zou opnieuw naar de printer gaan.`
                        : `Dit zou niet lukken. ${REFUSAL_TEXTS[refusal]}`,
                ]);
            },
            run: async ({ person, scope }, { order }) => {
                const { order_id: orderId } = await findRecord(scope, order);
                let made: { readonly id: string };
                try {
                    made = await printAgain(scope, {
                        actor: actorOf(person),
                        channel: Channel.System,
                        key: randomUUID(),
                        orderId,
                        requestId: randomUUID(),
                    });
                } catch (error) {
                    throw new Error(textIfRefused(error), { cause: error });
                }
                const { jobs } = await readPrinting(scope, orderId);
                const job = jobs.find(({ id }) => id === made.id);
                ui.lines([
                    `Bon #${order}: ${PRINT_TEXTS[job?.state ?? JobState.Queued]}.`,
                ]);
            },
        }),
});
