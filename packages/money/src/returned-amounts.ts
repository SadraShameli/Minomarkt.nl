import type {
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';

import { oppositeRows, subtractRows, sumPerRate } from './columns.ts';
import {
    atVatRate,
    leftOfLines,
    type OrderedLine,
    withChargedBack,
} from './refund-amounts.ts';

export type ReturnedInput = {
    lines: readonly OrderedLine[];
    shares: readonly LineAmounts[];
    stillAtBank: readonly LineAmounts[];
};

export type ReturnedAmounts = {
    reversedRows: RateAmounts[];
    saleRows: RateAmounts[];
    changeRows: RateAmounts[];
};

export function returnedAmounts({
    lines,
    shares,
    stillAtBank,
}: ReturnedInput): ReturnedAmounts {
    const pairs = shares.map((share) => {
        const line = lines.find(
            ({ lineId, part }) =>
                lineId === share.lineId && part === share.part,
        );
        return [share, atVatRate(share, line?.vatRate ?? share.vatRate)];
    });
    const moved = pairs.filter(([share, now]) => share !== now);
    return {
        reversedRows: oppositeRows(moved.flatMap(([share]) => share ?? [])),
        saleRows: sumPerRate(moved.flatMap(([, now]) => now ?? [])),
        changeRows: subtractRows(
            leftOfLines(withChargedBack(lines, stillAtBank)),
            [
                ...leftOfLines(
                    withChargedBack(lines, [...stillAtBank, ...shares]),
                ),
                ...pairs.flatMap(([, now]) => now ?? []),
            ],
        ),
    };
}
