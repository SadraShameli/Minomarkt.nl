import type {
    Amounts,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { AmountPart, AmountRowKind } from '@minomarkt/shared/values/order';

import {
    isWithoutAmounts,
    oppositeRows,
    subtractRows,
    sumColumns,
    sumPerRate,
} from './columns.ts';
import { at, divideAmount, sum } from './divide.ts';
import { pointsEarned, type PointsRules, pointsSpent } from './points.ts';
import {
    type OrderedLine,
    shareOfNet,
    withColumns,
} from './refund-amounts.ts';

export type ChangeInput = {
    lines: readonly OrderedLine[];
    newAmounts: Amounts;
    points: PointsRules;
};

export type ChangeAmounts = {
    amounts: Amounts;
    rows: RateAmounts[];
    differenceCents: number;
};

export type LedgerRow = RateAmounts & {
    kind: AmountRowKind;
    sourceId: string;
};

function keepRefunded(
    oldLine: OrderedLine,
    newLine: LineAmounts | undefined,
): LineAmounts | null {
    const { refunded, refundedPieces } = oldLine;
    const wantedPieces = newLine?.pieces ?? 0;
    if (oldLine.part === AmountPart.Goods && wantedPieces < refundedPieces) {
        throw new RangeError('refunded_piece_cannot_be_removed');
    }
    const pieces = Math.max(wantedPieces, refundedPieces);
    if (newLine !== undefined && newLine.netCents >= refunded.netCents) {
        const netLeft = newLine.netCents - refunded.netCents;
        const vatCents = Math.max(
            refunded.vatCents,
            Math.min(newLine.vatCents, refunded.vatCents + netLeft),
        );
        return {
            ...newLine,
            pieces,
            vatCents,
            baseCents: newLine.netCents - vatCents,
        };
    }
    return newLine === undefined && isWithoutAmounts(refunded)
        ? null
        : withColumns(oldLine, pieces, refunded);
}

function isSameLine(first: LineAmounts, second: LineAmounts): boolean {
    return first.lineId === second.lineId && first.part === second.part;
}

function grossOf(lines: readonly LineAmounts[], part: AmountPart): number {
    return sum(
        lines
            .filter((line) => line.part === part)
            .map(({ grossCents }) => grossCents),
    );
}

export function changeAmounts({
    lines: oldLines,
    newAmounts,
    points,
}: ChangeInput): ChangeAmounts {
    const kept = newAmounts.lines.map((newLine) => {
        const oldLine = oldLines.find((line) => isSameLine(line, newLine));
        return oldLine === undefined ? newLine : keepRefunded(oldLine, newLine);
    });
    const removed = oldLines
        .filter(
            (oldLine) =>
                !newAmounts.lines.some((line) => isSameLine(oldLine, line)),
        )
        .map((line) => keepRefunded(line, undefined));
    const lines = [...kept, ...removed].filter((line) => line !== null);

    const total = sumColumns(lines);
    const depositCents =
        newAmounts.depositCents +
        grossOf(lines, AmountPart.Deposit) -
        grossOf(newAmounts.lines, AmountPart.Deposit);
    const codes = new Set([
        ...newAmounts.coupons.map(({ code }) => code),
        ...lines.flatMap(({ coupons }) => coupons.map(({ code }) => code)),
    ]);

    return {
        amounts: {
            lines,
            rates: sumPerRate(lines),
            total,
            coupons: [...codes].map((code) => ({
                code,
                cents: sum(
                    lines.flatMap(({ coupons }) =>
                        coupons
                            .filter((coupon) => coupon.code === code)
                            .map(({ cents }) => cents),
                    ),
                ),
                pieces:
                    newAmounts.coupons.find((coupon) => coupon.code === code)
                        ?.pieces ?? null,
            })),
            packages: newAmounts.packages,
            goodsCents: grossOf(lines, AmountPart.Goods),
            depositCents,
            pointsSpent: pointsSpent(total.pointsCents, points.valueHundredths),
            pointsEarned: pointsEarned(total.netCents - depositCents, points),
        },
        rows: subtractRows(lines, oldLines),
        differenceCents: total.netCents - sumColumns(oldLines).netCents,
    };
}

function takePartOfRows(
    rows: readonly RateAmounts[],
    amountCents: number,
): RateAmounts[] {
    const below = rows.filter(({ netCents }) => netCents < 0);
    const above = rows.filter(({ netCents }) => netCents > 0);
    const perRow = divideAmount(
        amountCents - sumColumns(below).netCents,
        above.map(({ netCents }) => netCents),
    );
    return [
        ...below,
        ...above.map((row, index) => ({
            part: row.part,
            vatRate: row.vatRate,
            ...shareOfNet(row, at(perRow, index)),
        })),
    ];
}

type Taken = { taken: RateAmounts[]; left: RateAmounts[][] };

function takeNewest(
    salesNewestFirst: readonly RateAmounts[][],
    amountCents: number,
): Taken {
    let missing = amountCents;
    const taken: RateAmounts[] = [];
    const left: RateAmounts[][] = [];

    for (const rows of salesNewestFirst) {
        const { netCents } = sumColumns(rows);
        if (missing === 0) {
            left.push(rows);
        } else if (netCents <= missing) {
            taken.push(...rows);
            missing -= netCents;
        } else {
            const part = takePartOfRows(rows, missing);
            taken.push(...part);
            left.push(subtractRows(rows, part));
            missing = 0;
        }
    }
    if (missing > 0) {
        throw new RangeError('more_open_than_was_sold');
    }
    return { taken, left };
}

function groupBySource(rows: readonly LedgerRow[]): LedgerRow[][] {
    const groups = new Map<string, LedgerRow[]>();
    for (const row of rows) {
        const key = `${row.kind}:${row.sourceId}`;
        groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    return [...groups.values()];
}

export function openRows(
    rowsOldestFirst: readonly LedgerRow[],
    openCents: number,
): RateAmounts[] {
    if (openCents === sumColumns(rowsOldestFirst).netCents) {
        return oppositeRows(rowsOldestFirst);
    }
    if (openCents <= 0) {
        return [];
    }

    let salesNewestFirst: RateAmounts[][] = [];
    for (const group of groupBySource(rowsOldestFirst)) {
        const kind = group[0]?.kind;
        if (kind === AmountRowKind.Sale || kind === AmountRowKind.Change) {
            salesNewestFirst = [group, ...salesNewestFirst];
        }
        if (kind === AmountRowKind.Reversed) {
            salesNewestFirst = takeNewest(
                salesNewestFirst,
                -sumColumns(group).netCents,
            ).left;
        }
    }
    return oppositeRows(takeNewest(salesNewestFirst, openCents).taken);
}
