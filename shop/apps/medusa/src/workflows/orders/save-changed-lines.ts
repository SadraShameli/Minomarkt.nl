import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { OrderedChoices } from '@minomarkt/shared/shapes/choices';

import { type OrderRow, readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import type { LineRow } from '../place/save-line-amounts.ts';

export interface ChangedLines {
    readonly amounts: readonly LineAmounts[];
    readonly lines: readonly {
        readonly choices: OrderedChoices;
        readonly depositInPriceCents: number;
        readonly id: string;
        readonly name: string;
    }[];
    readonly orderId: string;
    readonly preorderDay: Day | null;
}

type AmountColumnsOfRow = Pick<
    LineRow,
    | 'amount'
    | 'coupon_cents'
    | 'gross_cents'
    | 'net_cents'
    | 'package_cents'
    | 'points_cents'
    | 'vat_cents'
>;

interface LinesBefore {
    readonly addedIds: string[];
    readonly record: Pick<OrderRow, 'id' | 'preorder_day'>;
    readonly rows: readonly (AmountColumnsOfRow & Pick<LineRow, 'id'>)[];
}

const NOTHING_LEFT: AmountColumnsOfRow = {
    amount: 0,
    coupon_cents: 0,
    gross_cents: 0,
    net_cents: 0,
    package_cents: 0,
    points_cents: 0,
    vat_cents: 0,
};

function columnsOf(amounts: LineAmounts): AmountColumnsOfRow {
    return {
        amount: amounts.pieces,
        coupon_cents: amounts.couponCents,
        gross_cents: amounts.grossCents,
        net_cents: amounts.netCents,
        package_cents: amounts.packageCents,
        points_cents: amounts.pointsCents,
        vat_cents: amounts.vatCents,
    };
}

function savedColumns(row: LineRow): LinesBefore['rows'][number] {
    return {
        id: row.id,
        amount: row.amount,
        coupon_cents: row.coupon_cents,
        gross_cents: row.gross_cents,
        net_cents: row.net_cents,
        package_cents: row.package_cents,
        points_cents: row.points_cents,
        vat_cents: row.vat_cents,
    };
}

export function dividedRows(
    rows: readonly LineRow[],
    { amounts, lines, orderId }: ChangedLines,
) {
    const rowOf = ({ lineId, part }: LineAmounts) =>
        rows.find((row) => row.line_item_id === lineId && row.part === part);
    return {
        added: amounts
            .filter((line) => rowOf(line) === undefined)
            .map((line) => {
                const planned = lines.find(({ id }) => id === line.lineId);
                if (planned === undefined) {
                    throw new Error(`Line ${line.lineId} was not planned.`);
                }
                return {
                    ...columnsOf(line),
                    choices: planned.choices,
                    deposit_in_price_cents: planned.depositInPriceCents,
                    line_item_id: line.lineId,
                    name: planned.name,
                    order_id: orderId,
                    part: line.part,
                    vat_rate: line.vatRate,
                };
            }),
        updated: rows.map((row) => {
            const line = amounts.find(
                ({ lineId, part }) =>
                    lineId === row.line_item_id && part === row.part,
            );
            return {
                id: row.id,
                ...(line === undefined ? NOTHING_LEFT : columnsOf(line)),
            };
        }),
    };
}

async function putLinesBack(
    scope: MedusaContainer,
    { addedIds, record, rows }: LinesBefore,
): Promise<void> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    await orders.deleteOrderLineAmounts(addedIds);
    await orders.updateOrderLineAmounts([...rows]);
    await orders.updateOrderRecords(record);
}

export const saveChangedLines = createStep(
    'save-changed-lines',
    async (input: ChangedLines, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const [rows, record] = await Promise.all([
            orders.listOrderLineAmounts({ order_id: input.orderId }),
            readRecord(orders, input.orderId),
        ]);
        const { added, updated } = dividedRows(rows, input);
        const made = await orders.createOrderLineAmounts(added);
        const before: LinesBefore = {
            addedIds: made.map(({ id }) => id),
            record: { id: record.id, preorder_day: record.preorder_day },
            rows: rows.map(savedColumns),
        };
        try {
            await orders.updateOrderLineAmounts(updated);
            await orders.updateOrderRecords({
                id: record.id,
                preorder_day: input.preorderDay,
            });
        } catch (error) {
            await putLinesBack(container, before);
            throw error;
        }
        return new StepResponse(before.addedIds, before);
    },
    async (before, { container }) => {
        if (before) {
            await putLinesBack(container, before);
        }
    },
);
