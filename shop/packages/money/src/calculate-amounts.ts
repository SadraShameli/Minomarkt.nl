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
    type PricedLine,
    type UsedParts,
} from './discounts.ts';
import { at, divideAmount, sum } from './divide.ts';
import {
    type BookedSaving,
    divideSaving,
    type OrderedPieces,
    type PackageCopy,
    savingAsBooked,
    savingOfCopy,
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

export type AmountsRest = Omit<AmountsInput, 'depositMode' | 'lines'> & {
    lines: readonly GrossLine[];
    bookedSavings: ReadonlyMap<string, BookedSaving>;
    usedParts: UsedParts;
};

export type GoodsAmounts = Pick<Amounts, 'coupons' | 'lines' | 'packages'>;

type GrossLine = AmountsLine & OrderedPieces & PricedLine;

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

export function grossOfLine(line: AmountsLine): number {
    return priceOfPiece(line) * line.pieces;
}

export function goodsAmount(lines: readonly AmountsLine[]): number {
    return sum(lines.map(grossOfLine));
}

function readDiscounts({
    lines,
    discountsAsAdded,
    points,
}: AmountsRest): Discount[] {
    return discountsAsAdded.map((discount) =>
        discount.kind === POINTS_DISCOUNT
            ? {
                  code: POINTS_DISCOUNT,
                  kind: DiscountKind.Fixed,
                  amountCents: pointsDiscount(
                      discount.points,
                      sum(lines.map(({ grossCents }) => grossCents)),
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
    { lines, packages: copies, bookedSavings }: AmountsRest,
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
        const booked = bookedSavings.get(copy.key);
        const { savingCents, basicPrices, planned } =
            booked === undefined
                ? savingOfCopy(lines, copy)
                : savingAsBooked(lines, booked);
        if (savingCents === 0) {
            packages.push({ key: copy.key, savingCents: 0 });
            continue;
        }
        const divided = divideSaving(
            savingCents,
            planned,
            left,
            lines.map(({ packageKey }) => packageKey === key),
        );
        left = left.map((cents, index) => cents - at(divided.taken, index));
        packages.push({ key: copy.key, savingCents: sum(divided.taken) });
        for (const [vatRate, vatCents] of vatOfSaving(
            sum(divided.taken),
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

export function depositLine(
    lineId: string,
    pieces: number,
    cents: number,
): LineAmounts {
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
}

function depositLines(lines: readonly AmountsLine[]): LineAmounts[] {
    return lines
        .filter(({ depositCents }) => depositCents > 0)
        .map(({ lineId, pieces, depositCents }) =>
            depositLine(lineId, pieces, depositCents * pieces),
        );
}

export function calculateGoods(input: AmountsRest): GoodsAmounts {
    const { lines } = input;
    const given = giveDiscounts(
        lines,
        readDiscounts(input),
        input.usedParts,
    );
    const coupons = given.filter(({ code }) => code !== POINTS_DISCOUNT);
    const spent = given.filter(({ code }) => code === POINTS_DISCOUNT);

    const afterDiscounts = lines.map(
        (line) => line.grossCents - centsOnLine(given, line),
    );
    const savings = savePackages(input, afterDiscounts);
    const net = afterDiscounts.map(
        (cents, index) => cents - at(savings.centsPerLine, index),
    );
    const vat = vatPerLine(lines, afterDiscounts, net, savings.vatPerRate);

    return {
        lines: lines.map((line, index) => ({
            lineId: line.lineId,
            part: AmountPart.Goods,
            vatRate: line.vatRate,
            pieces: line.pieces,
            grossCents: line.grossCents,
            packageCents: at(savings.centsPerLine, index),
            couponCents: centsOnLine(coupons, line),
            pointsCents: centsOnLine(spent, line),
            netCents: at(net, index),
            baseCents: at(net, index) - at(vat, index),
            vatCents: at(vat, index),
            coupons: coupons
                .map(({ code, centsByLine }) => ({
                    code,
                    cents: centsByLine.get(line.lineId) ?? 0,
                }))
                .filter(({ cents }) => cents > 0),
        })),
        coupons: coupons.map(({ code, pieces, centsByLine }) => ({
            code,
            cents: sum([...centsByLine.values()]),
            pieces,
        })),
        packages: savings.packages,
    };
}

export function addTotals(
    goods: GoodsAmounts,
    includedDepositCents: number,
    points: PointsRules,
): Amounts {
    const { lines } = goods;
    const total = sumColumns(lines);
    const grossOf = (part: AmountPart): number =>
        sumColumns(lines.filter((line) => line.part === part)).grossCents;
    const depositCents = includedDepositCents + grossOf(AmountPart.Deposit);

    return {
        ...goods,
        rates: sumPerRate(lines),
        total,
        goodsCents: grossOf(AmountPart.Goods),
        depositCents,
        pointsSpent: pointsSpent(total.pointsCents, points.valueHundredths),
        pointsEarned: pointsEarned(total.netCents - depositCents, points),
    };
}

export function includedDeposit({ lines, depositMode }: AmountsInput): number {
    return depositMode === DepositMode.Included
        ? sum(lines.map(({ depositCents, pieces }) => depositCents * pieces))
        : 0;
}

export function calculateAmounts(input: AmountsInput): Amounts {
    const { lines, points, depositMode } = input;
    const goods = calculateGoods({
        ...input,
        lines: lines.map((line) => ({
            ...line,
            pieceCents: priceOfPiece(line),
            grossCents: grossOfLine(line),
            orderedPieces: line.pieces,
        })),
        bookedSavings: new Map(),
        usedParts: new Map(),
    });
    const deposits =
        depositMode === DepositMode.Separate ? depositLines(lines) : [];
    return addTotals(
        { ...goods, lines: [...goods.lines, ...deposits] },
        includedDeposit(input),
        points,
    );
}
