import type {
    Amounts,
    LineAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';
import { AmountPart, DepositMode } from '@minomarkt/shared/values/order';

import { NO_AMOUNTS, sumColumns, sumPerRate } from './columns.ts';
import {
    type Discount,
    DiscountKind,
    type GivenDiscount,
    giveDiscounts,
} from './discounts.ts';
import { at, divideAmount, sum } from './divide.ts';
import {
    basicPricesInCopy,
    divideSaving,
    type PackageCopy,
    packageSaving,
    vatOfSaving,
} from './packages.ts';
import {
    pointsDiscount,
    pointsEarned,
    type PointsRules,
    pointsSpent,
} from './points.ts';
import { vatInside } from './vat.ts';

export type AmountsLine = {
    lineId: string;
    dishId: string;
    pieces: number;
    dishCents: number;
    choices: readonly { priceCents: number }[];
    depositCents: number;
    vatRate: number;
    packageKey: string | null;
};

export type SpentPoints = {
    kind: typeof POINTS_DISCOUNT;
    points: number;
    isOnOrder: boolean;
};

export type AmountsInput = {
    lines: readonly AmountsLine[];
    packages: readonly PackageCopy[];
    discountsAsAdded: readonly (Discount | SpentPoints)[];
    points: PointsRules;
    depositMode: DepositMode;
};

type Savings = {
    packages: Amounts['packages'];
    centsPerLine: readonly number[];
    vatPerRate: ReadonlyMap<number, number>;
};

export function priceOfPiece({
    dishCents,
    choices,
}: Pick<AmountsLine, 'choices' | 'dishCents'>): number {
    return dishCents + sum(choices.map(({ priceCents }) => priceCents));
}

function grossOfLine(line: AmountsLine): number {
    return priceOfPiece(line) * line.pieces;
}

export function goodsAmount(lines: readonly AmountsLine[]): number {
    return sum(lines.map(grossOfLine));
}

function readDiscounts({
    lines,
    discountsAsAdded,
    points,
}: AmountsInput): Discount[] {
    return discountsAsAdded.map((discount) =>
        discount.kind === POINTS_DISCOUNT
            ? {
                  code: POINTS_DISCOUNT,
                  kind: DiscountKind.Fixed,
                  amountCents: pointsDiscount(
                      discount.points,
                      goodsAmount(lines),
                      points,
                      discount.isOnOrder,
                  ),
              }
            : discount,
    );
}

function centsOnLine(
    given: readonly GivenDiscount[],
    { lineId }: AmountsLine,
): number {
    return sum(given.map(({ centsByLine }) => centsByLine.get(lineId) ?? 0));
}

function savePackages(
    lines: readonly AmountsLine[],
    copies: readonly PackageCopy[],
    afterDiscounts: readonly number[],
): Savings {
    const keys = new Set(lines.map(({ packageKey }) => packageKey));
    keys.delete(null);
    const vatRates = lines.map(({ vatRate }) => vatRate);
    const packages: Amounts['packages'] = [];
    const vatPerRate = new Map<number, number>();
    let left = afterDiscounts;

    for (const key of keys) {
        const copy = copies.find((candidate) => candidate.key === key);
        if (copy === undefined) {
            throw new RangeError('package_of_line_is_missing');
        }
        const basicPrices = basicPricesInCopy(lines, copy) ?? [];
        const saving = packageSaving(sum(basicPrices), copy.price);
        if (saving === 0) {
            packages.push({ key: copy.key, savingCents: 0 });
            continue;
        }
        const divided = divideSaving(
            saving,
            basicPrices,
            left,
            lines.map(({ packageKey }) => packageKey === key),
        );
        left = left.map((cents, index) => cents - at(divided.taken, index));
        packages.push({ key: copy.key, savingCents: sum(divided.taken) });
        for (const [vatRate, vatCents] of vatOfSaving(
            saving,
            basicPrices,
            divided,
            vatRates,
        )) {
            vatPerRate.set(
                vatRate,
                (vatPerRate.get(vatRate) ?? 0) + vatCents,
            );
        }
    }

    return {
        packages,
        centsPerLine: afterDiscounts.map(
            (cents, index) => cents - at(left, index),
        ),
        vatPerRate,
    };
}

function vatPerLine(
    lines: readonly AmountsLine[],
    afterDiscounts: readonly number[],
    netPerLine: readonly number[],
    savedVatPerRate: ReadonlyMap<number, number>,
): number[] {
    const beforeSaving = lines.map(({ vatRate }, index) =>
        vatInside(at(afterDiscounts, index), vatRate),
    );
    let result = beforeSaving;

    for (const [vatRate, savedVat] of savedVatPerRate) {
        const onlyThisRate = (cents: readonly number[]): number[] =>
            lines.map((line, index) =>
                line.vatRate === vatRate ? at(cents, index) : 0,
            );
        const net = onlyThisRate(netPerLine);
        const vat = Math.min(
            sum(net),
            Math.max(0, sum(onlyThisRate(beforeSaving)) - savedVat),
        );
        const divided = divideAmount(vat, net);
        result = result.map((cents, index) =>
            lines[index]?.vatRate === vatRate ? at(divided, index) : cents,
        );
    }
    return result;
}

function depositLines(lines: readonly AmountsLine[]): LineAmounts[] {
    return lines
        .filter(({ depositCents }) => depositCents > 0)
        .map(({ lineId, pieces, depositCents }) => {
            const cents = depositCents * pieces;
            return {
                lineId,
                part: AmountPart.Deposit,
                vatRate: 0,
                pieces,
                ...NO_AMOUNTS,
                grossCents: cents,
                netCents: cents,
                baseCents: cents,
                coupons: [],
            };
        });
}

export function calculateAmounts(input: AmountsInput): Amounts {
    const { lines, points, depositMode } = input;
    const given = giveDiscounts(
        lines.map((line) => ({ ...line, pieceCents: priceOfPiece(line) })),
        readDiscounts(input),
    );
    const coupons = given.filter(({ code }) => code !== POINTS_DISCOUNT);
    const spent = given.filter(({ code }) => code === POINTS_DISCOUNT);

    const afterDiscounts = lines.map(
        (line) => grossOfLine(line) - centsOnLine(given, line),
    );
    const savings = savePackages(lines, input.packages, afterDiscounts);
    const net = afterDiscounts.map(
        (cents, index) => cents - at(savings.centsPerLine, index),
    );
    const vat = vatPerLine(lines, afterDiscounts, net, savings.vatPerRate);

    const goodsLines = lines.map((line, index): LineAmounts => {
        const { lineId, vatRate, pieces } = line;
        return {
            lineId,
            part: AmountPart.Goods,
            vatRate,
            pieces,
            grossCents: grossOfLine(line),
            packageCents: at(savings.centsPerLine, index),
            couponCents: centsOnLine(coupons, line),
            pointsCents: centsOnLine(spent, line),
            netCents: at(net, index),
            baseCents: at(net, index) - at(vat, index),
            vatCents: at(vat, index),
            coupons: coupons
                .map(({ code, centsByLine }) => ({
                    code,
                    cents: centsByLine.get(lineId) ?? 0,
                }))
                .filter(({ cents }) => cents > 0),
        };
    });

    const allLines =
        depositMode === DepositMode.Separate
            ? [...goodsLines, ...depositLines(lines)]
            : goodsLines;
    const total = sumColumns(allLines);
    const depositCents =
        depositMode === DepositMode.Off
            ? 0
            : sum(lines.map((line) => line.depositCents * line.pieces));

    return {
        lines: allLines,
        rates: sumPerRate(allLines),
        total,
        coupons: coupons.map(({ code, pieces, centsByLine }) => ({
            code,
            cents: sum([...centsByLine.values()]),
            pieces,
        })),
        packages: savings.packages,
        goodsCents: goodsAmount(lines),
        depositCents,
        pointsSpent: pointsSpent(total.pointsCents, points.valueHundredths),
        pointsEarned: pointsEarned(total.netCents - depositCents, points),
    };
}
