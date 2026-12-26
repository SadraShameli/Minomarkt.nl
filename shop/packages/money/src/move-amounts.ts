import type {
    AmountColumns,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { AmountPart } from '@minomarkt/shared/values/order';

import type { LedgerRow } from './change-amounts.ts';
import {
    addColumns,
    oppositeRows,
    subtractColumns,
    sumColumns,
    sumPerRate,
} from './columns.ts';
import {
    leftOfLines,
    type OrderedLine,
    takeAmount,
} from './refund-amounts.ts';
import { vatInside } from './vat.ts';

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
    });

    return {
        lines: movedLines,
        reversedRows: oppositeRows(rows),
        saleRows:
            rows.length === 0
                ? []
                : sumPerRate(
                      takeAmount(
                          leftOfLines(lines),
                          sumColumns(rows).netCents,
                      ).map(withNewVat),
                  ),
    };
}
