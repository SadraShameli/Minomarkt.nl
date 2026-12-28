import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { logWork } from '~/cli/log-work';
import { numbersOf, OrderNumber } from '~/cli/order-number';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import {
    checkChoiceStock,
    findWrongChoices,
} from '~/workflows/catalogue/check-choice-stock';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

const SUBJECT = 'choice-stock';

async function idOf(
    scope: MedusaContainer,
    order: string | undefined,
): Promise<string | null> {
    return order === undefined
        ? null
        : (await findRecord(scope, order)).order_id;
}

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        order: { description: 'Only this order number', type: 'string' },
    },
    meta: {
        description: 'Check the stock of choices with the orders and repair it',
        name: 'stock',
    },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: z.object({ order: OrderNumber.optional() }),
            preview: async (scope, { order }) => {
                const { checked, forNobody, wrongOrders } =
                    await findWrongChoices(scope, await idOf(scope, order));
                const numbers = await numbersOf(scope, wrongOrders);
                ui.lines([
                    `Nagekeken: ${checked} bestellingen.`,
                    numbers.length === 0
                        ? 'Bij geen bestelling is iets te herstellen.'
                        : `Te herstellen: ${numbers.join(', ')}.`,
                    ...(forNobody === 0
                        ? []
                        : [`Vastgehouden zonder bestelling: ${forNobody}.`]),
                ]);
            },
            run: async (context, { order }) => {
                const { scope } = context;
                const orderId = await idOf(scope, order);
                const { checked, repaired, wrong } = await logWork(
                    context,
                    orderId ?? SUBJECT,
                    () => checkChoiceStock(scope, orderId),
                    (check) =>
                        check.wrong === 0
                            ? ActionResult.Done
                            : ActionResult.Failed,
                );
                const text = `Nagekeken: ${checked} bestellingen. Hersteld: ${repaired}. Nog fout: ${wrong}.`;
                if (wrong > 0) {
                    throw new Error(
                        `${text} Er is een melding gemaakt voor elke fout.`,
                    );
                }
                ui.lines([text]);
            },
        }),
});
