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
} from './columns.ts';
import { vatInside } from './divide.ts';
import {
    between,
    leftOfLines,
    type OrderedLine,
    subtractCoupons,
    withChargedBack,
} from './refund-amounts.ts';

export type MoveInput = {
    lines: readonly OrderedLine[];
    rows: readonly LedgerRow[];
    newVatRates: ReadonlyMap<string, number>;
    atBank: readonly LineAmounts[];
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

type WithRate = AmountColumns &
    Pick<OrderedLine, 'lineId' | 'part' | 'vatRate'>;

export function moveAmounts({
    lines,
    rows,
    newVatRates,
    atBank,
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

    const movedLines = withChargedBack(
        lines.map((line) => {
            const left = subtractColumns(line, line.refunded);
            const { vatRate, vatCents, baseCents } = withNewVat({
                ...left,
                lineId: line.lineId,
                part: line.part,
                vatRate: line.vatRate,
            });
            const moved = addColumns(line.refunded, {
                ...left,
                vatCents,
                baseCents,
            });
            return { ...line, ...moved, vatRate };
        }),
        atBank,
    );

    return {
        lines: movedLines,
        reversedRows: oppositeRows(rows),
        saleRows:
            rows.length === 0
                ? []
                : subtractRows(
                      [...rows, ...leftOfLines(movedLines)],
                      leftOfLines(lines),
                  ),
    };
}

export function giveBackRefund({
    lines,
    refundLines,
}: FailedRefundInput): MoveAmounts {
    const linesAfter = lines.map((line) => {
        const share = refundLines.find(
            ({ lineId, part }) => lineId === line.lineId && part === line.part,
        );
        if (share === undefined) {
            return line;
        }
        const left = subtractColumns(line, line.refunded);
        const vatCents =
            share.vatRate === line.vatRate
                ? share.vatCents
                : between(
                      vatInside(left.netCents + share.netCents, line.vatRate) -
                          left.vatCents,
                      0,
                      share.netCents,
                  );
        return {
            ...line,
            ...addColumns(subtractColumns(line, share), {
                ...share,
                vatCents,
                baseCents: share.netCents - vatCents,
            }),
            refundedPieces: line.refundedPieces - share.pieces,
            refunded: subtractColumns(line.refunded, share),
            refundedCoupons: subtractCoupons(
                line.refundedCoupons,
                share.coupons,
            ),
        };
    });
    const rows = subtractRows(leftOfLines(linesAfter), [
        ...leftOfLines(lines),
        ...refundLines,
    ]);
    return {
        lines: linesAfter,
        reversedRows: rows.filter(({ netCents }) => netCents < 0),
        saleRows: rows.filter(({ netCents }) => netCents >= 0),
    };
}
