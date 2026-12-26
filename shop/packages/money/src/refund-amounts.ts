import type {
    AmountColumns,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import {
    type RefundTarget,
    RefundWhat,
} from '@minomarkt/shared/shapes/refund';
import { RefundPurpose } from '@minomarkt/shared/values/order';

import {
    isWithoutAmounts,
    oppositeRows,
    subtractColumns,
    sumColumns,
    sumPerRate,
} from './columns.ts';
import { at, divideAmount, Rounding, shareOf, sum } from './divide.ts';
import { pointsAfterRefund, type PointsBalance } from './points.ts';

export type OrderedLine = LineAmounts & {
    refundedPieces: number;
    refunded: AmountColumns;
    refundedCoupons: LineAmounts['coupons'];
};

export type PaymentLeft = { paymentId: string; leftCents: number };

export type RefundInput = {
    lines: readonly OrderedLine[];
    target: RefundTarget;
    owedCents: number;
    paymentsNewestFirst: readonly PaymentLeft[];
    points: PointsBalance;
};

export type RefundPart = {
    paymentId: string;
    purpose: RefundPurpose;
    amountCents: number;
    lines: LineAmounts[];
    rows: RateAmounts[];
};

export type RefundAmounts = {
    amountCents: number;
    owedDifferenceCents: number;
    lines: LineAmounts[];
    rates: RateAmounts[];
    parts: RefundPart[];
    pointsTakenOff: number;
    pointsGivenBack: number;
};

type Discounts = Pick<
    AmountColumns,
    'couponCents' | 'packageCents' | 'pointsCents'
>;

export function between(
    value: number,
    lowest: number,
    highest: number,
): number {
    return Math.max(lowest, Math.min(highest, value));
}

function shareOfDiscounts(
    left: AmountColumns,
    part: number,
    whole: number,
): Discounts {
    const share = (cents: number): number =>
        shareOf(cents, part, whole, Rounding.HalfUp);
    return {
        packageCents: share(left.packageCents),
        couponCents: share(left.couponCents),
        pointsCents: share(left.pointsCents),
    };
}

function makeShare(
    left: AmountColumns,
    discounts: Discounts,
    netCents: number,
    vatShare: number,
): AmountColumns {
    const vatCents = between(
        vatShare,
        Math.max(0, left.vatCents - (left.netCents - netCents)),
        Math.min(netCents, left.vatCents),
    );
    return {
        ...discounts,
        grossCents: netCents + sum(Object.values(discounts)),
        netCents,
        baseCents: netCents - vatCents,
        vatCents,
    };
}

export function shareOfNet(
    left: AmountColumns,
    netCents: number,
): AmountColumns {
    return makeShare(
        left,
        shareOfDiscounts(left, netCents, left.netCents),
        netCents,
        shareOf(left.vatCents, netCents, left.netCents, Rounding.HalfUp),
    );
}

function shareOfPieces(left: LineAmounts, pieces: number): AmountColumns {
    const discounts = shareOfDiscounts(left, pieces, left.pieces);
    const grossCents = shareOf(
        left.grossCents,
        pieces,
        left.pieces,
        Rounding.HalfUp,
    );
    return makeShare(
        left,
        discounts,
        between(grossCents - sum(Object.values(discounts)), 0, left.netCents),
        shareOf(left.vatCents, pieces, left.pieces, Rounding.HalfUp),
    );
}

function withColumns(
    line: LineAmounts,
    pieces: number,
    columns: AmountColumns,
): LineAmounts {
    const { lineId, part, vatRate, coupons } = line;
    const cents =
        coupons.length === 0
            ? []
            : divideAmount(
                  columns.couponCents,
                  coupons.map((coupon) => coupon.cents),
              );
    return {
        lineId,
        part,
        vatRate,
        pieces,
        ...columns,
        coupons: coupons
            .map(({ code }, index) => ({ code, cents: at(cents, index) }))
            .filter((coupon) => coupon.cents > 0),
    };
}

export function addCoupons(
    first: LineAmounts['coupons'],
    second: LineAmounts['coupons'],
): LineAmounts['coupons'] {
    const centsPerCode = new Map<string, number>();
    for (const { code, cents } of [...first, ...second]) {
        centsPerCode.set(code, (centsPerCode.get(code) ?? 0) + cents);
    }
    return [...centsPerCode]
        .map(([code, cents]) => ({ code, cents }))
        .filter(({ cents }) => cents !== 0);
}

export function subtractCoupons(
    first: LineAmounts['coupons'],
    second: LineAmounts['coupons'],
): LineAmounts['coupons'] {
    return addCoupons(
        first,
        second.map(({ code, cents }) => ({ code, cents: 0 - cents })),
    );
}

function withoutPart(
    line: LineAmounts,
    part: AmountColumns & Pick<LineAmounts, 'coupons' | 'pieces'>,
): LineAmounts {
    return {
        lineId: line.lineId,
        part: line.part,
        vatRate: line.vatRate,
        pieces: line.pieces - part.pieces,
        ...subtractColumns(line, part),
        coupons: subtractCoupons(line.coupons, part.coupons),
    };
}

function isEmpty(line: LineAmounts): boolean {
    return line.pieces === 0 && isWithoutAmounts(line);
}

export function leftOfLines(lines: readonly OrderedLine[]): LineAmounts[] {
    return lines
        .map((line) =>
            withoutPart(line, {
                ...line.refunded,
                pieces: line.refundedPieces,
                coupons: line.refundedCoupons,
            }),
        )
        .filter((line) => !isEmpty(line));
}

function netOf(lines: readonly AmountColumns[]): number {
    return sumColumns(lines).netCents;
}

function takeAmount(
    left: readonly LineAmounts[],
    amountCents: number,
): LineAmounts[] {
    const netLeft = netOf(left);
    if (amountCents > netLeft) {
        throw new RangeError('more_than_is_left_on_the_order');
    }
    if (amountCents === netLeft) {
        return [...left];
    }
    const perLine = divideAmount(
        amountCents,
        left.map(({ netCents }) => netCents),
    );
    return left.flatMap((line, index) => {
        const cents = at(perLine, index);
        if (cents === 0) {
            return [];
        }
        return cents === line.netCents
            ? [line]
            : [withColumns(line, 0, shareOfNet(line, cents))];
    });
}

function takePieces(
    left: readonly LineAmounts[],
    wanted: readonly { lineId: string; pieces: number }[],
): LineAmounts[] {
    const piecesOf = (
        lines: readonly { lineId: string; pieces: number }[],
        lineId: string,
    ): number[] =>
        lines
            .filter((line) => line.lineId === lineId)
            .map(({ pieces }) => pieces);

    for (const { lineId } of wanted) {
        const mostLeft = Math.max(0, ...piecesOf(left, lineId));
        if (sum(piecesOf(wanted, lineId)) > mostLeft) {
            throw new RangeError('more_pieces_than_are_left');
        }
    }
    return left.flatMap((line) => {
        const pieces = Math.min(
            line.pieces,
            sum(piecesOf(wanted, line.lineId)),
        );
        if (pieces === 0) {
            return [];
        }
        return pieces === line.pieces
            ? [line]
            : [withColumns(line, pieces, shareOfPieces(line, pieces))];
    });
}

function subtractLines(
    lines: readonly LineAmounts[],
    taken: readonly LineAmounts[],
): LineAmounts[] {
    return lines
        .map((line) => {
            const part = taken.find(
                (one) => one.lineId === line.lineId && one.part === line.part,
            );
            return part === undefined
                ? line
                : withoutPart(line, part);
        })
        .filter((line) => !isEmpty(line));
}

function takeFromPayments(
    payments: readonly PaymentLeft[],
    amountCents: number,
): { taken: PaymentLeft[]; left: PaymentLeft[] } {
    let missing = amountCents;
    const taken = payments.map(({ paymentId, leftCents }) => {
        const cents = Math.min(leftCents, missing);
        missing -= cents;
        return { paymentId, leftCents: cents };
    });
    if (missing > 0) {
        throw new RangeError('more_than_was_paid');
    }
    return {
        taken: taken.filter(({ leftCents }) => leftCents > 0),
        left: payments.map(({ paymentId, leftCents }, index) => ({
            paymentId,
            leftCents: leftCents - (taken[index]?.leftCents ?? 0),
        })),
    };
}

function readTarget(
    { target, owedCents, paymentsNewestFirst }: RefundInput,
    left: readonly LineAmounts[],
): { owedDifferenceCents: number; lines: LineAmounts[] } {
    switch (target.what) {
        case RefundWhat.Lines:
            return {
                owedDifferenceCents: owedCents,
                lines: takePieces(left, target.lines),
            };
        case RefundWhat.Amount: {
            const owedDifferenceCents = Math.min(owedCents, target.amountCents);
            return {
                owedDifferenceCents,
                lines: takeAmount(
                    left,
                    target.amountCents - owedDifferenceCents,
                ),
            };
        }
        case RefundWhat.All: {
            const paidCents = sum(
                paymentsNewestFirst.map(({ leftCents }) => leftCents),
            );
            const owedDifferenceCents = Math.min(owedCents, paidCents);
            return {
                owedDifferenceCents,
                lines: takeAmount(
                    left,
                    Math.min(paidCents - owedDifferenceCents, netOf(left)),
                ),
            };
        }
    }
}

export function refundAmounts(input: RefundInput): RefundAmounts {
    const { owedDifferenceCents, lines: chosenLines } = readTarget(
        input,
        leftOfLines(input.lines),
    );
    const orderCents = netOf(chosenLines);
    const lines = orderCents === 0 ? [] : chosenLines;

    const difference = takeFromPayments(
        input.paymentsNewestFirst,
        owedDifferenceCents,
    );
    const order = takeFromPayments(difference.left, orderCents);

    let linesLeft = lines;
    const orderParts = order.taken.map(({ paymentId, leftCents }) => {
        const taken = takeAmount(linesLeft, leftCents);
        linesLeft = subtractLines(linesLeft, taken);
        return {
            paymentId,
            purpose: RefundPurpose.Order,
            amountCents: leftCents,
            lines: taken,
            rows: oppositeRows(taken),
        };
    });

    const totalCents = netOf(input.lines);
    const refundedCents = netOf(input.lines.map(({ refunded }) => refunded));
    const before = pointsAfterRefund(input.points, totalCents, refundedCents);
    const after = pointsAfterRefund(
        input.points,
        totalCents,
        refundedCents + orderCents,
    );

    return {
        amountCents: owedDifferenceCents + orderCents,
        owedDifferenceCents,
        lines,
        rates: sumPerRate(lines),
        parts: [
            ...difference.taken.map(({ paymentId, leftCents }) => ({
                paymentId,
                purpose: RefundPurpose.Difference,
                amountCents: leftCents,
                lines: [],
                rows: [],
            })),
            ...orderParts,
        ],
        pointsTakenOff: before.earned - after.earned,
        pointsGivenBack: before.spent - after.spent,
    };
}
