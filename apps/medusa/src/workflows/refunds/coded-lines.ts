import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    divideAmount,
    type OrderedLine,
    roundToCents,
    sumColumns,
    sumOf,
} from '@minomarkt/money';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import { AmountPart, RefundState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { readLines } from '~/workflows/place/save-line-amounts';

import { readSharesAtBank, type RefundRow, sharesOf } from './refund-shares';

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

const CodedOrders = z.array(z.object({ items: CodedItems.nullish() }));

const PricedOrders = z.array(
    z.object({
        items: z
            .array(z.object({ id: z.string(), unit_price: z.coerce.string() }))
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

export function couponsOfAdjustments(
    adjustments:
        | readonly {
              readonly amount: number | string;
              readonly code?: string | null | undefined;
          }[]
        | null
        | undefined,
): LineCoupons {
    return totalPerCode(
        (adjustments ?? []).flatMap(({ amount, code }) =>
            code ? [{ code, cents: roundToCents(amount) }] : [],
        ),
    );
}

export function fitCoupons(
    coupons: LineCoupons,
    couponCents: number,
): LineCoupons {
    const weights = coupons.map(({ cents }) => cents);
    if (sumOf(weights, (cents) => cents) === couponCents) {
        return coupons;
    }
    const divided = weights.some((cents) => cents > 0)
        ? divideAmount(couponCents, weights)
        : [];
    return coupons
        .map(({ code }, index) => ({ code, cents: divided[index] ?? 0 }))
        .filter(({ cents }) => cents > 0);
}

function sharesOfLine(
    shares: readonly LineAmounts[],
    line: Pick<LineAmounts, 'lineId' | 'part'>,
): LineAmounts[] {
    return shares.filter(
        ({ lineId, part }) => lineId === line.lineId && part === line.part,
    );
}

export function withChargedBack(
    lines: readonly OrderedLine[],
    atBank: readonly LineAmounts[],
): OrderedLine[] {
    return lines.map((line) => {
        const shares = sharesOfLine(atBank, line);
        return {
            ...line,
            chargedBack: {
                ...sumColumns(shares),
                coupons: totalPerCode(shares.flatMap(({ coupons }) => coupons)),
            },
        };
    });
}

export function withCodes(
    lines: readonly OrderedLine[],
    couponsOnItems: ReadonlyMap<string, LineCoupons>,
    refunds: readonly RefundRow[],
    atBank: readonly LineAmounts[],
): OrderedLine[] {
    const refunded = refunds
        .filter(({ state }) => state !== RefundState.Failed)
        .flatMap(sharesOf);
    return withChargedBack(lines, atBank).map((line) => {
        const refundedCoupons = totalPerCode(
            sharesOfLine(refunded, line).flatMap(({ coupons }) => coupons),
        );
        const onItem = couponsOnItems.get(line.lineId);
        return {
            ...line,
            coupons:
                line.part === AmountPart.Goods
                    ? onItem
                        ? fitCoupons(onItem, line.couponCents)
                        : totalPerCode([
                              ...refundedCoupons,
                              ...line.chargedBack.coupons,
                          ])
                    : [],
            refundedCoupons,
        };
    });
}

export async function readPiecePrices(
    scope: MedusaContainer,
    orderId: string,
): Promise<Map<string, number>> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: ['items.id', 'items.unit_price'],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    const [order] = PricedOrders.parse(data);
    return new Map(
        (order?.items ?? []).map(({ id, unit_price: price }) => [
            id,
            roundToCents(price),
        ]),
    );
}

export async function readCodedLines(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderedLine[]> {
    const [lines, refunds, atBank, { data }] = await Promise.all([
        readLines(scope, orderId),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
        readSharesAtBank(scope, orderId),
        scope.resolve(ContainerRegistrationKeys.QUERY).graph(
            {
                entity: 'order',
                fields: ['items.*', 'items.adjustments.*'],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        ),
    ]);
    const [order] = CodedOrders.parse(data);
    const couponsOnItems = new Map(
        (order?.items ?? []).map(({ adjustments, id }) => [
            id,
            couponsOfAdjustments(adjustments),
        ]),
    );
    return withCodes(lines, couponsOnItems, refunds, atBank);
}
