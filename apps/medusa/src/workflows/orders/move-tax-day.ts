import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    generateEntityId,
} from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    when,
} from '@medusajs/framework/workflows-sdk';
import { updateOrderTaxLinesWorkflow } from '@medusajs/medusa/core-flows';
import { centsLeftOn, moveAmounts, type OrderedLine } from '@minomarkt/money';
import type { Day } from '@minomarkt/shared/shapes/basics';
import {
    AmountPart,
    AmountRowKind,
    OrderState,
    VatClass,
} from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { z } from 'zod';

import { readTaxDayOfOrder, readVatOfOrder } from '~/workflows/hooks/tax-day';
import { readOrderRecord } from '~/workflows/place/change-state';
import { readLineRows } from '~/workflows/place/save-line-amounts';
import {
    columnsOfRows,
    lastSaleOf,
    planRows,
    readLedger,
    readRows,
    type StoredRow,
    undoneRows,
    type WrittenRows,
} from '~/workflows/place/write-amount-rows';
import { readCodedLines } from '~/workflows/refunds/coded-lines';
import { readSharesAtBank } from '~/workflows/refunds/refund-shares';

const SOLD: ReadonlySet<OrderState> = new Set([
    ...TO_BE_PICKED_UP,
    OrderState.PickedUp,
]);

type BookedSale = Pick<StoredRow, 'booked_on' | 'tax_day'>;

interface MovedLine {
    readonly id: string;
    readonly vat_cents: number;
    readonly vat_rate: number;
}

interface BookedTaxDay {
    readonly before: readonly MovedLine[];
    readonly written: readonly WrittenRows[];
}

interface NewTaxDay {
    readonly orderId: string;
    readonly sourceId: string;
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
        .filter(
            (line) =>
                line.part === AmountPart.Goods &&
                (line.pieces === 0 || centsLeftOn([line]) === 0),
        )
        .map(({ lineId, vatRate }) => [lineId, vatRate] as const);
    return new Map([
        ...keptRates,
        ...taxLines.map(
            ({ code, line_item_id }) => [line_item_id, rates[code]] as const,
        ),
    ]);
}

export function isBookedOn(
    { booked_on: bookedOn, tax_day: taxDay }: BookedSale,
    day: Day,
): boolean {
    return taxDay === day || (bookedOn > day && taxDay === bookedOn);
}

const readTaxDay = createStep(
    'read-tax-day',
    async ({ orderId }: { orderId: string }, { container }) => {
        const [day, rows, { state }] = await Promise.all([
            readTaxDayOfOrder(container, orderId),
            readRows(container, orderId),
            readOrderRecord(container, orderId),
        ]);
        const sale = lastSaleOf(rows);
        return new StepResponse({
            isBooked:
                !SOLD.has(state) ||
                (sale !== undefined && isBookedOn(sale, day)),
            sourceId: `move:${sale?.id ?? orderId}`,
        });
    },
);

async function saveTogether(
    scope: MedusaContainer,
    rows: readonly WrittenRows[],
    lines: readonly MovedLine[],
): Promise<void> {
    await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .transaction(async (database) => {
            const now = database.raw('clock_timestamp()');
            for (const booking of rows) {
                await database('amount_row').insert(
                    columnsOfRows(booking).map((row) => ({
                        ...row,
                        created_at: now,
                        id: generateEntityId(undefined, 'amrow'),
                    })),
                );
            }
            for (const { id, ...vat } of lines) {
                await database('order_line_amount')
                    .where({ id })
                    .update({ ...vat, updated_at: now });
            }
        });
}

const bookTaxDay = createStep(
    'book-tax-day',
    async ({ orderId, sourceId, taxLines }: NewTaxDay, { container }) => {
        const [lineRows, lines, { rates }, ledger, atBank] = await Promise.all([
            readLineRows(container, orderId),
            readCodedLines(container, orderId),
            readVatOfOrder(container, orderId),
            readLedger(container, orderId),
            readSharesAtBank(container, orderId),
        ]);
        const moved = moveAmounts({
            atBank,
            lines,
            newVatRates: newRates(lines, TaxLines.parse(taxLines), rates),
            rows: ledger,
        });
        const booking = {
            bookedOn: null,
            orderId,
            paidAfterHold: false,
            sourceId,
        };
        const written = await Promise.all([
            planRows(container, {
                ...booking,
                kind: AmountRowKind.Reversed,
                rows: moved.reversedRows,
            }),
            planRows(container, {
                ...booking,
                kind: AmountRowKind.Sale,
                rows: moved.saleRows,
            }),
        ]);
        const after = lineRows.map(({ id, line_item_id, part }): MovedLine => {
            const line = moved.lines.find(
                (one) => one.lineId === line_item_id && one.part === part,
            );
            if (!line) {
                throw new Error(`Line ${id} has no new VAT.`);
            }
            return { id, vat_cents: line.vatCents, vat_rate: line.vatRate };
        });
        const booked: BookedTaxDay = {
            before: lineRows.map(({ id, vat_cents, vat_rate }) => ({
                id,
                vat_cents,
                vat_rate,
            })),
            written: written.filter((rows) => rows !== null),
        };
        await saveTogether(container, booked.written, after);
        return new StepResponse(undefined, booked);
    },
    async (booked, { container }) => {
        if (booked) {
            await saveTogether(
                container,
                undoneRows(booked.written),
                booked.before,
            );
        }
    },
);

export function followTaxDay(orderId: string): void {
    const taxDay = readTaxDay({ orderId });
    when(
        'tax-day-is-not-booked',
        { taxDay },
        (given) => !given.taxDay.isBooked,
    ).then(() => {
        const taxLines = updateOrderTaxLinesWorkflow.runAsStep({
            input: { order_id: orderId, force_tax_calculation: true },
        });
        bookTaxDay({
            orderId,
            sourceId: taxDay.sourceId,
            taxLines: taxLines.itemTaxLines,
        });
    });
}
