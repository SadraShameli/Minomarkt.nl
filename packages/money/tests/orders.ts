import type {
    Amounts,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import type { AmountRowKind } from '@minomarkt/shared/values/order';

import {
    type AmountsLine,
    calculateAmounts,
} from '../src/calculate-amounts.ts';
import type { ChangedLine, LedgerRow } from '../src/change-amounts.ts';
import { addColumns, NO_AMOUNTS } from '../src/columns.ts';
import {
    addCoupons,
    NOTHING_CHARGED_BACK,
    type OrderedLine,
    type RefundAmounts,
    type RefundInput,
} from '../src/refund-amounts.ts';
import { cart, order } from './examples.ts';

export function ordered(
    { lines }: Amounts,
    cartLines: readonly AmountsLine[] = [],
): ChangedLine[] {
    return lines.map((line) => ({
        ...line,
        refundedPieces: 0,
        refunded: NO_AMOUNTS,
        refundedCoupons: [],
        chargedBack: NOTHING_CHARGED_BACK,
        dishId:
            cartLines.find(({ lineId }) => lineId === line.lineId)?.dishId ??
            line.lineId,
        packageKey:
            cartLines.find(({ lineId }) => lineId === line.lineId)
                ?.packageKey ?? null,
    }));
}

export function afterChange(
    before: readonly ChangedLine[],
    amounts: Amounts,
    cartLines: readonly AmountsLine[] = [],
): ChangedLine[] {
    return ordered(amounts, cartLines).map((line) => {
        const old = before.find(
            ({ lineId, part }) => lineId === line.lineId && part === line.part,
        );
        return {
            ...line,
            refundedPieces: old?.refundedPieces ?? 0,
            refunded: old?.refunded ?? NO_AMOUNTS,
            refundedCoupons: old?.refundedCoupons ?? [],
            chargedBack: old?.chargedBack ?? NOTHING_CHARGED_BACK,
            dishId: old?.dishId ?? line.dishId,
            packageKey: old?.packageKey ?? line.packageKey,
        };
    });
}

export function afterRefund<Line extends OrderedLine>(
    lines: readonly Line[],
    { lines: shares }: Pick<RefundAmounts, 'lines'>,
): Line[] {
    return lines.map((line) => {
        const share = shares.find(
            ({ lineId, part }) => lineId === line.lineId && part === line.part,
        );
        return share === undefined
            ? line
            : {
                  ...line,
                  refundedPieces: line.refundedPieces + share.pieces,
                  refunded: addColumns(line.refunded, share),
                  refundedCoupons: addCoupons(
                      line.refundedCoupons,
                      share.coupons,
                  ),
              };
    });
}

export function afterChargeback<Line extends OrderedLine>(
    lines: readonly Line[],
    shares: readonly LineAmounts[],
): Line[] {
    return lines.map((line) => {
        const share = shares.find(
            ({ lineId, part }) => lineId === line.lineId && part === line.part,
        );
        return share === undefined
            ? line
            : {
                  ...line,
                  chargedBack: {
                      ...addColumns(line.chargedBack, share),
                      coupons: addCoupons(
                          line.chargedBack.coupons,
                          share.coupons,
                      ),
                  },
              };
    });
}

export function paid(leftCents: number, paymentId = 'payment') {
    return { paymentId, leftCents };
}

export function refundOf(
    lines: readonly OrderedLine[],
    changes: Partial<RefundInput> = {},
): RefundInput {
    return {
        lines,
        target: { what: 'all' },
        owedCents: 0,
        paymentsNewestFirst: [paid(1_000_000)],
        triedLines: [],
        ...changes,
    };
}

export function ledger(
    kind: AmountRowKind,
    sourceId: string,
    rows: readonly RateAmounts[],
): LedgerRow[] {
    return rows.map((row) => ({ ...row, kind, sourceId }));
}

export const PATH_DISH = order('grill', 1, {
    lineId: 'dish',
    dishCents: 1950,
});

export function pathAmounts(...lines: AmountsLine[]): Amounts {
    return calculateAmounts(cart(lines));
}

export const PATH_ORDER = pathAmounts(PATH_DISH, order('soup'));
