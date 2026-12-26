import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import {
    checkChoiceStock,
    findWrongChoices,
} from '../../workflows/catalogue/check-choice-stock.ts';
import { findRecord } from '../../workflows/staff-orders/read/find-record.ts';
import {
    defineCommand,
    defineWork,
} from '../shop-runner/define-command.ts';
import { logWork } from '../shop-runner/log-work.ts';
import { numbersOf, OrderNumber } from '../shop-runner/order-number.ts';

const SUBJECT = 'choice-stock';

const StockInput = z.strictObject({ order: OrderNumber.optional() });

async function idOf(
    scope: MedusaContainer,
    order: string | undefined,
): Promise<string | null> {
    return order === undefined
        ? null
        : (await findRecord(scope, order)).order_id;
}

export default defineCommand({
    summary: 'Keuzes',
    works: {
        stock: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: StockInput,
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
                return { lines: [text] };
            },
            summary:
                'Kijkt of de voorraad van keuzes klopt met de bestellingen en herstelt die: [order=]',
            test: async ({ scope }, { order }) => {
                const { checked, forNobody, wrongOrders } =
                    await findWrongChoices(scope, await idOf(scope, order));
                const numbers = await numbersOf(scope, wrongOrders);
                return {
                    lines: [
                        `Nagekeken: ${checked} bestellingen.`,
                        numbers.length === 0
                            ? 'Bij geen bestelling is iets te herstellen.'
                            : `Te herstellen: ${numbers.join(', ')}.`,
                        ...(forNobody === 0
                            ? []
                            : [
                                  `Vastgehouden zonder bestelling: ${forNobody}.`,
                              ]),
                    ],
                };
            },
        }),
    },
});
