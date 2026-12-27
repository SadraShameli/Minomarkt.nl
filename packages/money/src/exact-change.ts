import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import { AmountPart } from '@minomarkt/shared/values/order';

import {
    changeAmounts,
    type ChangedLine,
    type ChangeInput,
} from './change-amounts.ts';
import { addColumns, subtractColumns, sumColumns } from './columns.ts';
import {
    addCoupons,
    refundAmounts,
    subtractCoupons,
    withChargedBack,
} from './refund-amounts.ts';

export type RefundsAtBank = {
    isChangedSince: boolean;
    refunds: readonly (readonly LineAmounts[])[];
};

function join(
    lines: readonly ChangedLine[],
    shares: readonly LineAmounts[],
    isGiven: boolean,
): ChangedLine[] {
    const columns = isGiven ? addColumns : subtractColumns;
    const coupons = isGiven ? addCoupons : subtractCoupons;
    return lines.map((line) =>
        shares
            .filter(
                ({ lineId, part }) =>
                    lineId === line.lineId && part === line.part,
            )
            .reduce<ChangedLine>(
                (total, share) => ({
                    ...total,
                    refundedPieces:
                        total.refundedPieces +
                        (isGiven ? share.pieces : -share.pieces),
                    refunded: columns(total.refunded, share),
                    refundedCoupons: coupons(
                        total.refundedCoupons,
                        share.coupons,
                    ),
                }),
                line,
            ),
    );
}

function refundAgain(
    lines: readonly ChangedLine[],
    shares: readonly LineAmounts[],
): ChangedLine[] {
    const dishes = shares.filter(
        ({ part, pieces }) => part === AmountPart.Goods && pieces > 0,
    );
    const { netCents } = sumColumns(shares);
    const again = refundAmounts({
        lines,
        owedCents: 0,
        paymentsNewestFirst: [
            { paymentId: '', leftCents: sumColumns(lines).netCents },
        ],
        target:
            dishes.length > 0
                ? { what: 'lines', lines: dishes }
                : { what: 'amount', amountCents: netCents },
        triedLines: [],
    });
    return join(lines, again.lines, true);
}

function keptAfter(input: ChangeInput): number {
    const refunded = sumColumns(input.lines.map((line) => line.refunded));
    return changeAmounts(input).amounts.total.netCents - refunded.netCents;
}

export function isExactChange(
    input: ChangeInput,
    { isChangedSince, refunds }: RefundsAtBank,
): boolean {
    if (isChangedSince) {
        return false;
    }
    const lines = withChargedBack(input.lines, []);
    const before = refunds.reduce<ChangedLine[]>(
        (total, shares) => join(total, shares, false),
        lines,
    );
    try {
        return (
            keptAfter({
                ...input,
                lines: refunds.reduce<ChangedLine[]>(refundAgain, before),
            }) === keptAfter({ ...input, lines })
        );
    } catch (error) {
        if (error instanceof RangeError) {
            return false;
        }
        throw error;
    }
}
