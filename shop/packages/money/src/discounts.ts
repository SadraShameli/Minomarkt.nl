import { at, Rounding, shareOf, sum } from './divide.ts';
import { WHOLE_IN_HUNDREDTHS } from './vat.ts';

export const DiscountKind = {
    PerProduct: 'per_product',
    Percent: 'percent',
    Fixed: 'fixed',
} as const;
export type DiscountKind = (typeof DiscountKind)[keyof typeof DiscountKind];

type OnSomeLines = {
    code: string;
    lineIds: readonly string[];
    maximumPieces: number | null;
};

export type PerProductDiscount = OnSomeLines & {
    kind: typeof DiscountKind.PerProduct;
    amountCents: number;
};

export type PercentDiscount = OnSomeLines & {
    kind: typeof DiscountKind.Percent;
    percentHundredths: number;
};

export type FixedDiscount = {
    code: string;
    kind: typeof DiscountKind.Fixed;
    amountCents: number;
};

export type Discount = PerProductDiscount | PercentDiscount | FixedDiscount;

export type PricedLine = {
    lineId: string;
    pieces: number;
    pieceCents: number;
    grossCents: number;
};

export type OpenLine = PricedLine & { leftCents: number };

export type GivenDiscount = {
    code: string;
    pieces: number | null;
    centsByLine: ReadonlyMap<string, number>;
};

const KIND_ORDER = [
    DiscountKind.PerProduct,
    DiscountKind.Percent,
    DiscountKind.Fixed,
] as const;

function maximumOf(discount: Discount): number | null {
    return discount.kind === DiscountKind.Fixed ? null : discount.maximumPieces;
}

export function inOrderOfDiscounts(discounts: readonly Discount[]): Discount[] {
    return discounts.toSorted(
        (first, second) =>
            KIND_ORDER.indexOf(first.kind) - KIND_ORDER.indexOf(second.kind) ||
            (maximumOf(first) ?? 0) - (maximumOf(second) ?? 0),
    );
}

export function dearestFirst<Line extends PricedLine>(
    lines: readonly Line[],
): Line[] {
    return lines.toSorted(
        (first, second) => second.pieceCents - first.pieceCents,
    );
}

export function countPieces(
    lines: readonly PricedLine[],
    maximumPieces: number | null,
): number[] {
    let left = maximumPieces ?? sum(lines.map(({ pieces }) => pieces));
    return lines.map(({ pieces }) => {
        const counted = Math.min(pieces, left);
        left -= counted;
        return counted;
    });
}

function centPerPiece(
    lines: readonly PricedLine[],
    leftCents: readonly number[],
    cents: number,
): number[] {
    let missing = cents;
    return lines.map(({ pieces }, index) => {
        const taken = Math.min(pieces, at(leftCents, index), missing);
        missing -= taken;
        return taken;
    });
}

export function amountPerProduct(
    lines: readonly OpenLine[],
    amountCents: number,
    maximumPieces: number | null,
): number[] {
    const counted = countPieces(lines, maximumPieces);
    return lines.map(({ leftCents, pieces, pieceCents, grossCents }, index) => {
        const perPiece =
            maximumPieces === null
                ? amountCents
                : Math.min(amountCents, pieceCents);
        const wanted = shareOf(
            perPiece * at(counted, index),
            grossCents,
            pieces * pieceCents,
            Rounding.HalfUp,
        );
        return Math.min(leftCents, wanted);
    });
}

export function percentage(
    lines: readonly OpenLine[],
    percentHundredths: number,
    maximumPieces: number | null,
): number[] {
    const counted = countPieces(lines, maximumPieces);
    const roundedDown = lines.map(({ leftCents, pieces }, index) =>
        shareOf(
            leftCents * at(counted, index),
            percentHundredths,
            pieces * WHOLE_IN_HUNDREDTHS,
            Rounding.Down,
        ),
    );

    const partlyCounted = lines.find(({ pieces }, index) => {
        const count = at(counted, index);
        return count > 0 && count < pieces;
    });
    const parts = partlyCounted?.pieces ?? 1;
    const countedParts = sum(
        lines.map(
            ({ leftCents, pieces }, index) =>
                (leftCents * at(counted, index) * parts) / pieces,
        ),
    );
    const whole = shareOf(
        countedParts,
        percentHundredths,
        parts * WHOLE_IN_HUNDREDTHS,
        Rounding.HalfDown,
    );

    const missing = centPerPiece(
        lines,
        lines.map(({ leftCents }, index) => leftCents - at(roundedDown, index)),
        Math.max(0, whole - sum(roundedDown)),
    );
    return roundedDown.map((cents, index) => cents + at(missing, index));
}

export function fixedAmount(
    lines: readonly OpenLine[],
    amountCents: number,
): number[] {
    let given = lines.map(() => 0);
    let rest = amountCents;

    while (rest > 0) {
        const left = lines.map(
            ({ leftCents }, index) => leftCents - at(given, index),
        );
        const pieces = sum(
            lines.map((line, index) => (at(left, index) > 0 ? line.pieces : 0)),
        );
        if (pieces === 0) {
            break;
        }
        const perPiece = Math.floor(rest / pieces);
        const more =
            perPiece === 0
                ? centPerPiece(lines, left, rest)
                : lines.map((line, index) =>
                      Math.min(at(left, index), perPiece * line.pieces),
                  );
        given = given.map((cents, index) => cents + at(more, index));
        rest = perPiece === 0 ? 0 : rest - sum(more);
    }
    return given;
}

function amountsOf(discount: Discount, lines: readonly OpenLine[]): number[] {
    switch (discount.kind) {
        case DiscountKind.PerProduct:
            return amountPerProduct(
                lines,
                discount.amountCents,
                discount.maximumPieces,
            );
        case DiscountKind.Percent:
            return percentage(
                lines,
                discount.percentHundredths,
                discount.maximumPieces,
            );
        case DiscountKind.Fixed:
            return fixedAmount(lines, discount.amountCents);
    }
}

function countedWithMaximum(
    lines: readonly OpenLine[],
    maximumPieces: number | null,
): number | null {
    if (maximumPieces === null) {
        return null;
    }
    return sum(countPieces(lines, maximumPieces)) || null;
}

export function giveDiscounts(
    lines: readonly PricedLine[],
    discounts: readonly Discount[],
): GivenDiscount[] {
    let openLines: OpenLine[] = dearestFirst(lines).map((line) => ({
        ...line,
        leftCents: line.grossCents,
    }));

    return inOrderOfDiscounts(discounts).map((discount) => {
        const counting = openLines.filter(
            ({ lineId, leftCents }) =>
                leftCents > 0 &&
                (discount.kind === DiscountKind.Fixed ||
                    discount.lineIds.includes(lineId)),
        );
        const cents = amountsOf(discount, counting);
        const centsByLine = new Map(
            counting.map(({ lineId }, index) => [lineId, at(cents, index)]),
        );
        openLines = openLines.map((line) => ({
            ...line,
            leftCents: line.leftCents - (centsByLine.get(line.lineId) ?? 0),
        }));
        return {
            code: discount.code,
            pieces: countedWithMaximum(counting, maximumOf(discount)),
            centsByLine,
        };
    });
}
