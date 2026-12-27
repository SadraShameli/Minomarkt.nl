import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { updateOrderTaxLinesWorkflow } from '@medusajs/medusa/core-flows';
import {
    type MoveAmounts,
    moveAmounts,
    type OrderedLine,
} from '@minomarkt/money';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AmountRowKind, VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

import { readTaxDayOfOrder, readVatOfOrder } from '../hooks/tax-day.ts';
import { readLines } from '../place/save-line-amounts.ts';
import {
    type NewAmountRows,
    readLedger,
    writeAmountRows,
} from '../place/write-amount-rows.ts';

interface TaxDayMove {
    readonly moveId: string;
    readonly orderId: string;
    readonly taxDayBefore: Day | null;
}

interface MovedLine {
    readonly id: string;
    readonly vat_cents: number;
    readonly vat_rate: number;
}

interface NewTaxLines {
    readonly moveId: string;
    readonly orderId: string;
    readonly taxLines: unknown;
}

const TaxLines = z.array(
    z.object({ code: z.enum(VatClass), line_item_id: z.string() }),
);

export function newRates(
    lines: readonly OrderedLine[],
    taxLines: readonly { code: VatClass; line_item_id: string }[],
    rates: Readonly<Record<VatClass, number>>,
): Map<string, number> {
    const keptRates = lines
        .filter(({ netCents, refunded }) => netCents === refunded.netCents)
        .map(({ lineId, vatRate }) => [lineId, vatRate] as const);
    return new Map([
        ...keptRates,
        ...taxLines.map(
            ({ code, line_item_id }) => [line_item_id, rates[code]] as const,
        ),
    ]);
}

const readTaxDay = createStep(
    'read-tax-day',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(await readTaxDayOfOrder(container, orderId)),
);

const planTaxDayMove = createStep(
    'plan-tax-day-move',
    async ({ moveId, orderId, taxLines }: NewTaxLines, { container }) => {
        const [lines, { rates }, rows] = await Promise.all([
            readLines(container, orderId),
            readVatOfOrder(container, orderId),
            readLedger(container, orderId),
        ]);
        return new StepResponse(
            moveAmounts({
                lines,
                newVatRates: newRates(lines, TaxLines.parse(taxLines), rates),
                rows: rows.filter(
                    ({ sourceId }) => !sourceId.startsWith(moveId),
                ),
            }),
        );
    },
);

async function saveVat(
    scope: MedusaContainer,
    lines: readonly MovedLine[],
): Promise<void> {
    await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .updateOrderLineAmounts([...lines]);
}

const saveMovedLines = createStep(
    'save-moved-lines',
    async (
        { lines, orderId }: Pick<MoveAmounts, 'lines'> & { orderId: string },
        { container },
    ) => {
        const rows = await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderLineAmounts({ order_id: orderId });
        const before = rows.map(({ id, vat_cents, vat_rate }) => ({
            id,
            vat_cents,
            vat_rate,
        }));
        const after = rows.map((row) => {
            const line = lines.find(
                ({ lineId, part }) =>
                    lineId === row.line_item_id && part === row.part,
            );
            if (!line) {
                throw new Error(`Line ${row.line_item_id} has no new VAT.`);
            }
            return {
                id: row.id,
                vat_cents: line.vatCents,
                vat_rate: line.vatRate,
            };
        });
        await saveVat(container, after);
        return new StepResponse(undefined, before);
    },
    async (before, { container }) => {
        if (before) {
            await saveVat(container, before);
        }
    },
);

export function followTaxDay(input: WorkflowData<TaxDayMove>): void {
    const { orderId } = input;
    const taxDay = readTaxDay({ orderId }).config({
        name: 'read-tax-day-after-move',
    });
    when(
        'move-changes-tax-day',
        { input, taxDay },
        ({ input: { taxDayBefore }, taxDay: now }) =>
            taxDayBefore !== null && now !== taxDayBefore,
    ).then(() => {
        const taxLines = updateOrderTaxLinesWorkflow.runAsStep({
            input: { order_id: orderId, force_tax_calculation: true },
        });
        const plan = planTaxDayMove({
            moveId: input.moveId,
            orderId,
            taxLines: taxLines.itemTaxLines,
        });
        writeAmountRows(
            transform({ input, plan }, (given): NewAmountRows[] => {
                const move = {
                    bookedOn: null,
                    orderId: given.input.orderId,
                    paidAfterHold: false,
                    sourceId: given.input.moveId,
                };
                return [
                    {
                        ...move,
                        kind: AmountRowKind.Reversed,
                        rows: given.plan.reversedRows,
                    },
                    {
                        ...move,
                        kind: AmountRowKind.Sale,
                        rows: given.plan.saleRows,
                    },
                ];
            }),
        );
        saveMovedLines({ lines: plan.lines, orderId });
    });
}
