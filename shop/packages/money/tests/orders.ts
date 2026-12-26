import type { Amounts, RateAmounts } from '@minomarkt/shared/shapes/amounts';
import type { AmountRowKind } from '@minomarkt/shared/values/order';

import {
    type AmountsLine,
    calculateAmounts,
} from '../src/calculate-amounts.ts';
import type { LedgerRow } from '../src/change-amounts.ts';
import { addColumns, NO_AMOUNTS } from '../src/columns.ts';
import type {
    OrderedLine,
    RefundAmounts,
    RefundInput,
} from '../src/refund-amounts.ts';
import { cart, order } from './examples.ts';

export function ordered({ lines }: Amounts): OrderedLine[] {
    return lines.map((line) => ({
        ...line,
        refundedPieces: 0,
        refunded: NO_AMOUNTS,
    }));
}

export function afterRefund(
    lines: readonly OrderedLine[],
    { lines: shares }: RefundAmounts,
): OrderedLine[] {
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
        points: { earned: 0, spent: 0 },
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
