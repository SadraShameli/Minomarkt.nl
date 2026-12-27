import type {
    AmountColumns,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { AmountPart } from '@minomarkt/shared/values/order';

import type { LedgerRow } from './change-amounts.ts';
import {
    addColumns,
    oppositeRows,
    subtractColumns,
    subtractRows,
    sumPerRate,
} from './columns.ts';
import { vatInside } from './divide.ts';
import {
    addCoupons,
    between,
    leftOfLines,
    type OrderedLine,
    subtractCoupons,
    withMoneyBack,
} from './refund-amounts.ts';

export type MoveInput = {
    lines: readonly OrderedLine[];
    rows: readonly LedgerRow[];
    newVatRates: ReadonlyMap<string, number>;
};

export type MoveAmounts = {
    lines: OrderedLine[];
    reversedRows: RateAmounts[];
    saleRows: RateAmounts[];
};

export type FailedRefundInput = {
    lines: readonly OrderedLine[];
    refundLines: readonly LineAmounts[];
};

export type ReversedChargebackInput = {
    lines: readonly OrderedLine[];
    shares: readonly LineAmounts[];
};

type WithRate = AmountColumns &
    Pick<OrderedLine, 'lineId' | 'part' | 'vatRate'>;

export function moveAmounts({
    lines,
    rows,
    newVatRates,
}: MoveInput): MoveAmounts {
    const withNewVat = <Line extends WithRate>(line: Line): Line => {
        if (line.part === AmountPart.Deposit) {
            return line;
        }
        const vatRate = newVatRates.get(line.lineId);
        if (vatRate === undefined) {
            throw new RangeError('line_without_new_vat_rate');
        }
        const vatCents = vatInside(line.netCents, vatRate);
        return {
            ...line,
            vatRate,
            vatCents,
            baseCents: line.netCents - vatCents,
        };
    };

    const movedLines = lines.map((line) => {
        const { refunded } = withMoneyBack(line);
        const left = subtractColumns(line, refunded);
        const { vatRate, vatCents, baseCents } = withNewVat({
            ...left,
            lineId: line.lineId,
            part: line.part,
            vatRate: line.vatRate,
        });
        const moved = addColumns(refunded, {
            ...left,
            vatCents,
            baseCents,
        });
        return { ...line, ...moved, vatRate };
    });

    const left = leftOfLines(lines);
    return {
        lines: movedLines,
        reversedRows: oppositeRows(rows),
        saleRows:
            rows.length === 0
                ? []
                : subtractRows([...rows, ...left.map(withNewVat)], left),
    };
}

export function giveBackRefund({
    lines,
    refundLines,
}: FailedRefundInput): MoveAmounts {
    const atOldRate: LineAmounts[] = [];
    const atNewRate: LineAmounts[] = [];

    const linesAfter = lines.map((line) => {
        const share = refundLines.find(
            ({ lineId, part }) => lineId === line.lineId && part === line.part,
        );
        if (share === undefined) {
            return line;
        }
        const isAtOtherRate = share.vatRate !== line.vatRate;
        const left = subtractColumns(line, withMoneyBack(line).refunded);
        const vatCents = isAtOtherRate
            ? between(
                  vatInside(left.netCents + share.netCents, line.vatRate) -
                      left.vatCents,
                  0,
                  share.netCents,
              )
            : share.vatCents;
        const corrected = {
            ...share,
            vatRate: line.vatRate,
            vatCents,
            baseCents: share.netCents - vatCents,
        };
        if (isAtOtherRate) {
            atOldRate.push(share);
            atNewRate.push(corrected);
        }
        return {
            ...line,
            ...addColumns(subtractColumns(line, share), corrected),
            refundedPieces: line.refundedPieces - share.pieces,
            refunded: subtractColumns(line.refunded, share),
            refundedCoupons: subtractCoupons(
                line.refundedCoupons,
                share.coupons,
            ),
        };
    });

    return {
        lines: linesAfter,
        reversedRows: oppositeRows(atOldRate),
        saleRows: sumPerRate(atNewRate),
    };
}

export function giveBackChargeback({
    lines,
    shares,
}: ReversedChargebackInput): MoveAmounts {
    const asRefund = lines.map((line) => {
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
                  chargedBack: {
                      ...subtractColumns(line.chargedBack, share),
                      coupons: subtractCoupons(
                          line.chargedBack.coupons,
                          share.coupons,
                      ),
                  },
              };
    });
    return giveBackRefund({ lines: asRefund, refundLines: shares });
}
