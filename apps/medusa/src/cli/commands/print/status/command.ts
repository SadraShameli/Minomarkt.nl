import type { MedusaContainer } from '@medusajs/framework/types';
import { writePlain } from '@minomarkt/emails/chat/markup';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { OrderNumber } from '~/cli/order-number';
import { FORMAT_ARGS, ui } from '~/cli/ui';
import { Page, PAGE_ARGS, show } from '~/cli/work';
import { printerScreen, readPrinterPage } from '~/telegram/commands/printer';
import { jobText } from '~/telegram/screens/receipt';
import { readPrinting } from '~/workflows/printing/read/printing';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

async function statusLines(
    scope: MedusaContainer,
    order: string | undefined,
    page: number,
): Promise<string[]> {
    if (order === undefined) {
        const { sections } = printerScreen(await readPrinterPage(scope, page));
        return writePlain(sections).split('\n');
    }
    const { order_id: orderId } = await findRecord(scope, order);
    const { jobs } = await readPrinting(scope, orderId);
    return jobs.length === 0
        ? [`Van bestelling #${order} is nog geen bon afgedrukt.`]
        : jobs.map(jobText);
}

export const command = defineCommand({
    args: {
        ...FORMAT_ARGS,
        ...PAGE_ARGS,
        order: {
            description: 'Only the receipts of this order number',
            type: 'string',
        },
    },
    meta: { description: 'Show the printers and the receipts', name: 'status' },
    run: ({ args }) =>
        show(args, {
            input: z.object({ order: OrderNumber.optional(), page: Page }),
            run: async (scope, { order, page }) =>
                ui.lines(await statusLines(scope, order, page), args.format),
        }),
});
