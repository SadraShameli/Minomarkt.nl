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
    moveAmounts,
    type MoveAmounts,
    type OrderedLine,
} from '@minomarkt/money';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { AmountRowKind, VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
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
    readonly taxDayBefore: Day;
}

interface MovedLine {
    readonly id: string;
    readonly vat_cents: number;
    readonly vat_rate: number;
}

interface NewTaxLines {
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

export const readTaxDay = createStep(
    'read-tax-day',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(await readTaxDayOfOrder(container, orderId)),
);

const planTaxDayMove = createStep(
    'plan-tax-day-move',
    async ({ orderId, taxLines }: NewTaxLines, { container }) => {
        const lines = await readLines(container, orderId);
        const { rates } = await readVatOfOrder(container, orderId);
        return new StepResponse(
            moveAmounts({
                lines,
                newVatRates: newRates(lines, TaxLines.parse(taxLines), rates),
                rows: await readLedger(container, orderId),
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
        (given) => given.taxDay !== given.input.taxDayBefore,
    ).then(() => {
        const taxLines = updateOrderTaxLinesWorkflow.runAsStep({
            input: { order_id: orderId, force_tax_calculation: true },
        });
        const plan = planTaxDayMove({
            orderId,
            taxLines: taxLines.itemTaxLines,
        });
        saveMovedLines({ lines: plan.lines, orderId });
        writeAmountRows(
            transform(
                { input, plan },
                (given): NewAmountRows => ({
                    bookedOn: null,
                    kind: AmountRowKind.Reversed,
                    orderId: given.input.orderId,
                    paidAfterHold: false,
                    rows: given.plan.reversedRows,
                    sourceId: given.input.moveId,
                }),
            ),
        ).config({ name: 'take-back-old-tax-day' });
        writeAmountRows(
            transform(
                { input, plan },
                (given): NewAmountRows => ({
                    bookedOn: null,
                    kind: AmountRowKind.Sale,
                    orderId: given.input.orderId,
                    paidAfterHold: false,
                    rows: given.plan.saleRows,
                    sourceId: given.input.moveId,
                }),
            ),
        ).config({ name: 'sell-on-new-tax-day' });
    });
}
