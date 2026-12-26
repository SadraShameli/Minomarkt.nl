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

export type UsedParts = ReadonlyMap<string, number>;

export const PARTS_OF_PIECE = 10_000;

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

function countParts(
    lines: readonly PricedLine[],
    maximumParts: number | null,
): number[] {
    let left =
        maximumParts ?? sum(lines.map(({ pieces }) => pieces * PARTS_OF_PIECE));
    return lines.map(({ pieces }) => {
        const counted = Math.min(pieces * PARTS_OF_PIECE, left);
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
    maximumParts: number | null,
): number[] {
    const counted = countParts(lines, maximumParts);
    return lines.map(({ leftCents, pieces, pieceCents, grossCents }, index) => {
        const perPiece =
            maximumParts === null
                ? amountCents
                : Math.min(amountCents, pieceCents);
        const wanted = shareOf(
            perPiece * at(counted, index),
            grossCents,
            pieces * PARTS_OF_PIECE * pieceCents,
            Rounding.HalfUp,
        );
        return Math.min(leftCents, wanted);
    });
}

export function percentage(
    lines: readonly OpenLine[],
    percentHundredths: number,
    maximumParts: number | null,
): number[] {
    const counted = countParts(lines, maximumParts);
    const roundedDown = lines.map(({ leftCents, pieces }, index) =>
        shareOf(
            leftCents * at(counted, index),
            percentHundredths,
            pieces * PARTS_OF_PIECE * WHOLE_IN_HUNDREDTHS,
            Rounding.Down,
        ),
    );

    const partlyCounted = lines.find(({ pieces }, index) => {
        const count = at(counted, index);
        return count > 0 && count < pieces * PARTS_OF_PIECE;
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
        parts * PARTS_OF_PIECE * WHOLE_IN_HUNDREDTHS,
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

function amountsOf(
    discount: Discount,
    lines: readonly OpenLine[],
    maximumParts: number | null,
): number[] {
    switch (discount.kind) {
        case DiscountKind.PerProduct:
            return amountPerProduct(
                lines,
                discount.amountCents,
                maximumParts,
            );
        case DiscountKind.Percent:
            return percentage(
                lines,
                discount.percentHundredths,
                maximumParts,
            );
        case DiscountKind.Fixed:
            return fixedAmount(lines, discount.amountCents);
    }
}

function maximumPartsLeft(
    discount: Discount,
    usedParts: UsedParts,
): number | null {
    const maximum = maximumOf(discount);
    const used = usedParts.get(discount.code) ?? 0;
    return maximum === null
        ? null
        : Math.max(0, maximum * PARTS_OF_PIECE - used);
}

function countedWithMaximum(
    lines: readonly OpenLine[],
    discount: Discount,
    usedParts: UsedParts,
): number | null {
    const maximum = maximumOf(discount);
    if (maximum === null) {
        return null;
    }
    const parts =
        sum(countParts(lines, maximumPartsLeft(discount, usedParts))) +
        (usedParts.get(discount.code) ?? 0);
    return Math.min(maximum, Math.round(parts / PARTS_OF_PIECE)) || null;
}

export function giveDiscounts(
    lines: readonly PricedLine[],
    discounts: readonly Discount[],
    usedParts: UsedParts = new Map(),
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
        const cents = amountsOf(
            discount,
            counting,
            maximumPartsLeft(discount, usedParts),
        );
        const centsByLine = new Map(
            counting.map(({ lineId }, index) => [lineId, at(cents, index)]),
        );
        openLines = openLines.map((line) => ({
            ...line,
            leftCents: line.leftCents - (centsByLine.get(line.lineId) ?? 0),
        }));
        return {
            code: discount.code,
            pieces: countedWithMaximum(counting, discount, usedParts),
            centsByLine,
        };
    });
}
