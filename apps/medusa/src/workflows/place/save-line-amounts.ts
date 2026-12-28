import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { NOTHING_CHARGED_BACK, type OrderedLine } from '@minomarkt/money';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import type { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import { AmountPart } from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrderLineAmount } from '~/modules/orders/models/order-line-amount';
import type { OrdersService } from '~/modules/orders/service';

export type LineRow = InferTypeOf<typeof OrderLineAmount>;

export interface NewLineAmounts {
    readonly orderId: string;
    readonly lines: readonly {
        readonly name: string;
        readonly choices: OrderedChoices;
        readonly amounts: LineAmounts;
        readonly depositInPriceCents: number;
    }[];
}

function keyOf(lineId: string, part: string): string {
    return `${lineId}:${part}`;
}

export function orderedLineOf(row: LineRow): OrderedLine {
    return {
        lineId: row.line_item_id,
        part: row.part,
        vatRate: row.vat_rate,
        pieces: row.amount,
        grossCents: row.gross_cents,
        packageCents: row.package_cents,
        couponCents: row.coupon_cents,
        pointsCents: row.points_cents,
        netCents: row.net_cents,
        baseCents: row.net_cents - row.vat_cents,
        vatCents: row.vat_cents,
        coupons: [],
        refundedPieces: row.refunded_amount,
        refunded: {
            grossCents: row.refunded_gross_cents,
            packageCents: row.refunded_package_cents,
            couponCents: row.refunded_coupon_cents,
            pointsCents: row.refunded_points_cents,
            netCents: row.refunded_net_cents,
            baseCents: row.refunded_net_cents - row.refunded_vat_cents,
            vatCents: row.refunded_vat_cents,
        },
        refundedCoupons: [],
        chargedBack: NOTHING_CHARGED_BACK,
    };
}

export function depositOf(
    rows: readonly Pick<
        LineRow,
        'amount' | 'deposit_in_price_cents' | 'net_cents' | 'part'
    >[],
): number {
    return rows.reduce(
        (sum, row) =>
            sum +
            (row.part === AmountPart.Deposit
                ? row.net_cents
                : row.deposit_in_price_cents * row.amount),
        0,
    );
}

export function readLineRows(
    scope: MedusaContainer,
    orderId: string,
): Promise<LineRow[]> {
    return scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderLineAmounts(
            { order_id: orderId },
            { order: { created_at: 'ASC', id: 'ASC' } },
        );
}

export async function readLines(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderedLine[]> {
    return (await readLineRows(scope, orderId)).map(orderedLineOf);
}

export const saveLineAmounts = createStep(
    'save-line-amounts',
    async ({ lines, orderId }: NewLineAmounts, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const rows = await orders.listOrderLineAmounts({ order_id: orderId });
        const known = new Set(
            rows.map((row) => keyOf(row.line_item_id, row.part)),
        );
        const saved = await orders.createOrderLineAmounts(
            lines
                .filter(
                    ({ amounts }) =>
                        !known.has(keyOf(amounts.lineId, amounts.part)),
                )
                .map(({ amounts, choices, depositInPriceCents, name }) => ({
                    order_id: orderId,
                    line_item_id: amounts.lineId,
                    amount: amounts.pieces,
                    name,
                    choices,
                    vat_rate: amounts.vatRate,
                    part: amounts.part,
                    gross_cents: amounts.grossCents,
                    package_cents: amounts.packageCents,
                    coupon_cents: amounts.couponCents,
                    points_cents: amounts.pointsCents,
                    net_cents: amounts.netCents,
                    vat_cents: amounts.vatCents,
                    deposit_in_price_cents: depositInPriceCents,
                })),
        );
        const ids = saved.map(({ id }) => id);
        return new StepResponse(ids, ids);
    },
    async (ids, { container }) => {
        await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .deleteOrderLineAmounts(ids ?? []);
    },
);
