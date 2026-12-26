import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { writePlain } from '@minomarkt/emails/chat/markup';
import { PRINT_TEXTS } from '@minomarkt/emails/lib/order-texts';
import { JobState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { isActive, mayPrint } from '../../modules/printing/job-machine.ts';
import { PrintRefusal } from '../../modules/printing/refusals.ts';
import { printerScreen } from '../../telegram/commands/printer.ts';
import {
    jobText,
    REFUSAL_TEXTS,
    textIfRefused,
} from '../../telegram/screens/receipt.ts';
import { printAgain } from '../../workflows/printing/print-receipt.ts';
import { readPrinting } from '../../workflows/printing/read/printing.ts';
import { findRecord } from '../../workflows/staff-orders/read/find-record.ts';
import {
    actorFrom,
    defineCommand,
    defineWork,
} from '../shop-runner/define-command.ts';
import { OrderNumber } from '../shop-runner/order-number.ts';

const CAN_BE_RELEASED: readonly JobState[] = [
    JobState.Failed,
    JobState.Held,
];

const StatusInput = z.strictObject({ order: OrderNumber.optional() });
const AgainInput = z.strictObject({ order: OrderNumber });

async function statusLines(
    scope: MedusaContainer,
    order: string | undefined,
    page: number,
): Promise<string[]> {
    if (order === undefined) {
        const { sections } = printerScreen(await readPrinting(scope), page);
        return writePlain(sections).split('\n');
    }
    const { order_id: orderId } = await findRecord(scope, order);
    const { jobs } = await readPrinting(scope, orderId);
    return jobs.length === 0
        ? [`Van bestelling #${order} is nog geen bon afgedrukt.`]
        : jobs.map(jobText);
}

async function refusalOf(
    scope: MedusaContainer,
    order: string,
): Promise<PrintRefusal | null> {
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
            !(
                settings.automaticRelease &&
                CAN_BE_RELEASED.includes(job.state)
            ),
    );
    return isWaiting ? PrintRefusal.JobActive : null;
}

export default defineCommand({
    summary: 'Bonprinter',
    works: {
        again: defineWork({
            action: StaffAction.PrintAgain,
            changes: true,
            input: AgainInput,
            run: async (context, { order }) => {
                const { scope } = context;
                const { order_id: orderId } = await findRecord(scope, order);
                let made: { readonly id: string };
                try {
                    made = await printAgain(scope, {
                        actor: actorFrom(context),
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
                return {
                    lines: [
                        `Bon #${order}: ${PRINT_TEXTS[job?.state ?? JobState.Queued]}.`,
                    ],
                };
            },
            summary: 'Stuurt een bon opnieuw naar de printer: order=',
            test: async ({ scope }, { order }) => {
                const refusal = await refusalOf(scope, order);
                return {
                    lines: [
                        refusal === null
                            ? `Bon #${order} zou opnieuw naar de printer gaan.`
                            : `Dit zou niet lukken. ${REFUSAL_TEXTS[refusal]}`,
                    ],
                };
            },
        }),
        status: defineWork({
            changes: false,
            input: StatusInput,
            run: async ({ page, scope }, { order }) => ({
                lines: await statusLines(scope, order, page),
            }),
            summary:
                'Toont de printers en de bonnen, of de bonnen van één bestelling: [order=]',
        }),
    },
});
