import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { type OrderedLine, roundToCents } from '@minomarkt/money';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import { AmountPart, RefundState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { readLines } from '../place/save-line-amounts.ts';
import { type RefundRow, sharesOf } from './refund-shares.ts';

export type LineCoupons = LineAmounts['coupons'];

const CodedItems = z.array(
    z.object({
        id: z.string(),
        adjustments: z
            .array(
                z.object({
                    amount: z.coerce.string(),
                    code: z.string().nullish(),
                }),
            )
            .nullish(),
    }),
);

export function totalPerCode(coupons: LineCoupons): LineCoupons {
    const totals = new Map<string, number>();
    for (const { cents, code } of coupons) {
        totals.set(code, (totals.get(code) ?? 0) + cents);
    }
    return [...totals].map(([code, cents]) => ({ code, cents }));
}

export function withCodes(
    lines: readonly OrderedLine[],
    couponsOnItems: ReadonlyMap<string, LineCoupons>,
    refunds: readonly RefundRow[],
): OrderedLine[] {
    const shares = refunds
        .filter(({ state }) => state !== RefundState.Failed)
        .flatMap(sharesOf);
    return lines.map((line) => {
        const refundedCoupons = totalPerCode(
            shares
                .filter(
                    ({ lineId, part }) =>
                        lineId === line.lineId && part === line.part,
                )
                .flatMap(({ coupons }) => coupons),
        );
        return {
            ...line,
            coupons:
                line.part === AmountPart.Goods
                    ? (couponsOnItems.get(line.lineId) ?? refundedCoupons)
                    : [],
            refundedCoupons,
        };
    });
}

export async function readCodedLines(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderedLine[]> {
    const [lines, refunds, { data }] = await Promise.all([
        readLines(scope, orderId),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
        scope.resolve(ContainerRegistrationKeys.QUERY).graph(
            {
                entity: 'order',
                fields: [
                    'items.id',
                    'items.adjustments.amount',
                    'items.adjustments.code',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        ),
    ]);
    const couponsOnItems = new Map(
        CodedItems.parse(data[0]?.items ?? []).map(({ adjustments, id }) => [
            id,
            totalPerCode(
                (adjustments ?? []).flatMap(({ amount, code }) =>
                    code ? [{ code, cents: roundToCents(amount) }] : [],
                ),
            ),
        ]),
    );
    return withCodes(lines, couponsOnItems, refunds);
}
