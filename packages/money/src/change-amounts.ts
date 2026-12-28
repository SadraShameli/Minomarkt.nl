import type {
    Amounts,
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import {
    AmountPart,
    AmountRowKind,
    DepositMode,
    POINTS_DISCOUNT,
} from '@minomarkt/shared/values/order';

import {
    addTotals,
    type AmountsInput,
    type AmountsLine,
    calculateGoods,
    depositLine,
    grossOfLine,
    includedDeposit,
    priceOfPiece,
} from './calculate-amounts.ts';
import {
    addColumns,
    isWithoutAmounts,
    NO_AMOUNTS,
    oppositeRows,
    subtractColumns,
    subtractRows,
    sumColumns,
} from './columns.ts';
import {
    type Discount,
    DiscountKind,
    inOrderOfDiscounts,
    PARTS_OF_PIECE,
    type UsedParts,
} from './discounts.ts';
import {
    at,
    divideAmount,
    Rounding,
    shareOf,
    sum,
    WHOLE_IN_HUNDREDTHS,
} from './divide.ts';
import {
    basicPricesInCopy,
    type BookedSaving,
    packageSaving,
} from './packages.ts';
import { discountOnOrder } from './points.ts';
import {
    addCoupons,
    leftOfLines,
    NOTHING_CHARGED_BACK,
    type OrderedLine,
    shareOfNet,
    subtractCoupons,
} from './refund-amounts.ts';

export type ChangedLine = OrderedLine & {
    dishId: string;
    packageKey: string | null;
};

export type ChangeInput = {
    lines: readonly ChangedLine[];
    packages: Amounts['packages'];
    newOrder: AmountsInput;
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

function findLine<Line extends LineAmounts>(
    lines: readonly Line[],
    lineId: string,
    part: AmountPart,
): Line | undefined {
    return lines.find((line) => line.lineId === lineId && line.part === part);
}

function freezeMoneyWithoutPieces(
    lines: readonly ChangedLine[],
    { lines: newLines }: AmountsInput,
): ChangedLine[] {
    return lines.map((line) => {
        const wanted = newLines.find(({ lineId }) => lineId === line.lineId);
        const isWithoutPieces =
            line.pieces === line.refundedPieces &&
            (wanted?.pieces ?? 0) === line.refundedPieces;
        return isWithoutPieces
            ? {
                  ...line,
                  refunded: sumColumns([line]),
                  refundedCoupons: line.coupons,
              }
            : line;
    });
}

function goodsLeft(
    lines: readonly ChangedLine[],
    { lines: newLines }: AmountsInput,
) {
    return newLines.map((newLine) => {
        const old = findLine(lines, newLine.lineId, AmountPart.Goods);
        const pieces = newLine.pieces - (old?.refundedPieces ?? 0);
        const cents = grossOfLine(newLine) - (old?.refunded.grossCents ?? 0);
        return {
            ...newLine,
            pieces,
            orderedPieces: newLine.pieces,
            pieceCents: priceOfPiece(newLine),
            grossCents: pieces === 0 ? 0 : Math.max(0, cents),
        };
    });
}

function depositsLeft(
    lines: readonly ChangedLine[],
    { lines: newLines, depositMode }: AmountsInput,
): LineAmounts[] {
    if (depositMode !== DepositMode.Separate) {
        return [];
    }
    return newLines.flatMap(({ lineId, pieces, depositCents }) => {
        const old = findLine(lines, lineId, AmountPart.Deposit);
        const left = pieces - (old?.refundedPieces ?? 0);
        const cents = depositCents * pieces - (old?.refunded.grossCents ?? 0);
        return depositCents > 0 && left > 0
            ? [depositLine(lineId, left, Math.max(0, cents))]
            : [];
    });
}

function discountsLeft(
    lines: readonly ChangedLine[],
    { discountsAsAdded, points }: AmountsInput,
    goodsCents: number,
): Discount[] {
    const refunded = sumColumns(lines.map((line) => line.refunded));
    const refundedCoupons = addCoupons(
        lines.flatMap((line) => line.refundedCoupons),
        [],
    );
    return discountsAsAdded.map((discount) => {
        if (discount.kind === POINTS_DISCOUNT) {
            const wholeCents = discountOnOrder(
                discount.points,
                goodsCents,
                points,
                sumColumns(lines).pointsCents,
            );
            return {
                code: POINTS_DISCOUNT,
                kind: DiscountKind.Fixed,
                amountCents: Math.max(0, wholeCents - refunded.pointsCents),
            };
        }
        if (discount.kind !== DiscountKind.Fixed) {
            return discount;
        }
        const used = refundedCoupons.find(({ code }) => code === discount.code);
        return {
            ...discount,
            amountCents: Math.max(0, discount.amountCents - (used?.cents ?? 0)),
        };
    });
}

type PartOfLine = {
    pieces: number;
    grossCents: number;
    coupons: LineAmounts['coupons'];
};

function centsOf(coupons: LineAmounts['coupons'], code: string): number {
    return coupons.find((coupon) => coupon.code === code)?.cents ?? 0;
}

function discountOnEveryPiece(
    discount: Discount,
    earlier: readonly Discount[],
    { grossCents, coupons }: PartOfLine,
    pieceCents: number,
): number {
    if (discount.kind === DiscountKind.Percent) {
        const earlierCents = sum(
            earlier.map(({ code }) => centsOf(coupons, code)),
        );
        return shareOf(
            grossCents - earlierCents,
            discount.percentHundredths,
            WHOLE_IN_HUNDREDTHS,
            Rounding.HalfUp,
        );
    }
    return pieceCents === 0
        ? 0
        : shareOf(
              Math.min(discount.amountCents, pieceCents),
              grossCents,
              pieceCents,
              Rounding.HalfUp,
          );
}

function partsOf(pieces: number, part: number, whole: number): number {
    return whole <= 0
        ? 0
        : shareOf(
              pieces * PARTS_OF_PIECE,
              Math.max(0, Math.min(part, whole)),
              whole,
              Rounding.Down,
          );
}

function refundedParts(
    { pieces, refundedPieces }: ChangedLine,
    cents: number,
    centsOnEveryPiece: number,
): number {
    const counts = Array.from({ length: pieces + 1 }, (_, count) => count);
    const fitting = counts.find(
        (count) =>
            Math.abs(cents * pieces - centsOnEveryPiece * count) <= pieces,
    );
    return fitting === undefined
        ? partsOf(refundedPieces, cents - 1, centsOnEveryPiece)
        : partsOf(refundedPieces, fitting, pieces);
}

function partsUsedByRefunds(
    lines: readonly ChangedLine[],
    { discountsAsAdded }: AmountsInput,
): UsedParts {
    const discounts = inOrderOfDiscounts(
        discountsAsAdded.filter(
            (discount) => discount.kind !== POINTS_DISCOUNT,
        ),
    );
    const goods = lines.filter(
        ({ part, pieces }) => part === AmountPart.Goods && pieces > 0,
    );
    const usedParts = new Map<string, number>();

    for (const [index, discount] of discounts.entries()) {
        if (
            discount.kind === DiscountKind.Fixed ||
            discount.maximumPieces === null
        ) {
            continue;
        }
        const { code, maximumPieces } = discount;
        const earlier = discounts.slice(0, index);
        const perLine = goods.map((line) => {
            const pieceCents = Math.round(line.grossCents / line.pieces);
            const refunded = {
                pieces: line.refundedPieces,
                grossCents: line.refunded.grossCents,
                coupons: line.refundedCoupons,
            };
            const left = {
                pieces: line.pieces - line.refundedPieces,
                grossCents: line.grossCents - line.refunded.grossCents,
                coupons: subtractCoupons(line.coupons, line.refundedCoupons),
            };
            return {
                refunded: refundedParts(
                    line,
                    centsOf(refunded.coupons, code),
                    discountOnEveryPiece(
                        discount,
                        earlier,
                        refunded,
                        pieceCents,
                    ),
                ),
                left: partsOf(
                    left.pieces,
                    centsOf(left.coupons, code),
                    discountOnEveryPiece(discount, earlier, left, pieceCents),
                ),
            };
        });
        const mostUsed =
            maximumPieces * PARTS_OF_PIECE -
            sum(perLine.map(({ left }) => left));
        const used = sum(perLine.map(({ refunded }) => refunded));
        usedParts.set(code, Math.max(0, Math.min(used, mostUsed)));
    }
    return usedParts;
}

function checkRefunded(
    lines: readonly ChangedLine[],
    { lines: newLines }: AmountsInput,
): void {
    for (const line of lines) {
        const { lineId, part, refunded, refundedPieces, refundedCoupons } =
            line;
        const wanted = newLines.find((newLine) => newLine.lineId === lineId);
        if (
            part === AmountPart.Goods &&
            (wanted?.pieces ?? 0) < refundedPieces
        ) {
            throw new RangeError('refunded_piece_cannot_be_removed');
        }
        if (
            sum(refundedCoupons.map(({ cents }) => cents)) !==
            refunded.couponCents
        ) {
            throw new RangeError('refunded_coupon_without_its_code');
        }
    }
}

function addRefunded(
    lines: readonly ChangedLine[],
    left: readonly LineAmounts[],
): LineAmounts[] {
    const kept = left.map((line) => {
        const old = findLine(lines, line.lineId, line.part);
        return old === undefined
            ? line
            : {
                  ...line,
                  pieces: line.pieces + old.refundedPieces,
                  ...addColumns(line, old.refunded),
                  coupons: addCoupons(old.refundedCoupons, line.coupons),
              };
    });
    const onlyRefunded = lines
        .filter(({ lineId, part }) => !findLine(left, lineId, part))
        .filter(
            ({ refunded, refundedPieces }) =>
                refundedPieces > 0 || !isWithoutAmounts(refunded),
        )
        .map((line) => ({
            lineId: line.lineId,
            part: line.part,
            vatRate: line.vatRate,
            pieces: line.refundedPieces,
            ...line.refunded,
            coupons: line.refundedCoupons,
        }));
    return [...kept, ...onlyRefunded];
}

function isNothingLeft(line: ChangedLine): boolean {
    return (
        line.pieces === line.refundedPieces &&
        isWithoutAmounts(subtractColumns(line, line.refunded))
    );
}

function refundedSavings({
    lines,
    packages,
}: ChangeInput): Amounts['packages'] {
    const goods = lines.filter(({ part }) => part === AmountPart.Goods);
    const refundedCents = sumColumns(
        goods.map(({ refunded }) => refunded),
    ).packageCents;
    const copies = packages.map(({ key, savingCents }) => {
        const ofCopy = goods.filter(({ packageKey }) => packageKey === key);
        const onOwnLines = sumColumns(ofCopy.map(({ refunded }) => refunded));
        const isGone = ofCopy.every(isNothingLeft);
        return {
            goneCents: isGone ? savingCents : 0,
            ownCents: isGone
                ? 0
                : Math.min(savingCents, onOwnLines.packageCents),
        };
    });

    const gone = copies.map(({ goneCents }) => goneCents);
    const ofGone = divideAmount(Math.min(refundedCents, sum(gone)), gone);
    const restCents = refundedCents - sum(ofGone);
    const own = copies.map(({ ownCents }) => ownCents);
    const ofOwn = sum(own) <= restCents ? own : divideAmount(restCents, own);
    const outside = divideAmount(
        restCents - sum(ofOwn),
        packages.map(
            ({ savingCents }, index) =>
                savingCents - at(ofGone, index) - at(ofOwn, index),
        ),
    );
    return packages.map(({ key }, index) => ({
        key,
        savingCents: at(ofGone, index) + at(ofOwn, index) + at(outside, index),
    }));
}

function piecesPerDish(
    lines: readonly { dishId: string; pieces: number }[],
): Map<string, number> {
    const pieces = new Map<string, number>();
    for (const line of lines) {
        pieces.set(line.dishId, (pieces.get(line.dishId) ?? 0) + line.pieces);
    }
    return pieces;
}

function bookedPerLine(
    oldLines: readonly ChangedLine[],
    newLines: readonly AmountsLine[],
): Map<string, number> {
    const booked = new Map<string, number>();
    for (const dishId of new Set(oldLines.map((line) => line.dishId))) {
        const old = oldLines.filter((line) => line.dishId === dishId);
        const now = newLines.filter((line) => line.dishId === dishId);
        const left = old.map(
            (line) => line.packageCents - line.refunded.packageCents,
        );
        const isSame = old.every(
            ({ lineId, pieces }) =>
                pieces === 0 ||
                now.some(
                    (line) => line.lineId === lineId && line.pieces >= pieces,
                ),
        );
        if (isSame) {
            for (const [index, { lineId }] of old.entries()) {
                booked.set(lineId, at(left, index));
            }
            continue;
        }
        const divided = divideAmount(
            sum(left),
            now.map((line) => {
                const before = old.find(({ lineId }) => lineId === line.lineId);
                return line.pieces - (before?.refundedPieces ?? 0);
            }),
        );
        for (const [index, { lineId }] of now.entries()) {
            booked.set(lineId, at(divided, index));
        }
    }
    return booked;
}

function savingsThatStay(
    { lines, packages, newOrder }: ChangeInput,
    refunded: Amounts['packages'],
): Map<string, BookedSaving> {
    const goods = lines.filter(({ part }) => part === AmountPart.Goods);
    const stays = new Map<string, BookedSaving>();

    for (const [index, { key, savingCents }] of packages.entries()) {
        const ofCopy = goods.filter(({ packageKey }) => packageKey === key);
        const refundedCents = refunded[index]?.savingCents ?? 0;
        const isRefunded =
            refundedCents > 0 ||
            ofCopy.some(
                (line) =>
                    line.refundedPieces > 0 || !isWithoutAmounts(line.refunded),
            );
        const newLines = newOrder.lines.filter(
            ({ packageKey }) => packageKey === key,
        );
        const newPieces = piecesPerDish(newLines);
        const isWhole = [...piecesPerDish(ofCopy)].every(
            ([dishId, pieces]) => (newPieces.get(dishId) ?? 0) >= pieces,
        );
        const copy = newOrder.packages.find((one) => one.key === key);
        const isBookedHigher =
            copy !== undefined &&
            savingCents >
                packageSaving(
                    sum(basicPricesInCopy(newLines, copy) ?? []),
                    copy.price,
                );
        if ((isRefunded || isBookedHigher) && isWhole) {
            stays.set(key, {
                savingCents: savingCents - refundedCents,
                centsByLine: bookedPerLine(ofCopy, newLines),
            });
        }
    }
    return stays;
}

function addSavings(
    left: Amounts['packages'],
    refunded: Amounts['packages'],
): Amounts['packages'] {
    const savings = new Map(
        left.map(({ key, savingCents }) => [key, savingCents]),
    );
    for (const { key, savingCents } of refunded) {
        if (savings.has(key) || savingCents > 0) {
            savings.set(key, (savings.get(key) ?? 0) + savingCents);
        }
    }
    return [...savings].map(([key, savingCents]) => ({ key, savingCents }));
}

function addCouponTotals(
    lines: readonly LineAmounts[],
    left: Amounts['coupons'],
): Amounts['coupons'] {
    const totals = addCoupons(
        lines.flatMap(({ coupons }) => coupons),
        [],
    );
    const codes = new Set([...left, ...totals].map(({ code }) => code));
    return [...codes].map((code) => ({
        code,
        cents: totals.find((total) => total.code === code)?.cents ?? 0,
        pieces: left.find((coupon) => coupon.code === code)?.pieces ?? null,
    }));
}

function moneyBackOn(line: ChangedLine | undefined) {
    return (
        line && {
            refundedPieces: line.refundedPieces,
            refunded: line.refunded,
            refundedCoupons: line.refundedCoupons,
            chargedBack: line.chargedBack,
        }
    );
}

export function changeAmounts(input: ChangeInput): ChangeAmounts {
    const { newOrder } = input;
    checkRefunded(input.lines, newOrder);

    const oldLines = freezeMoneyWithoutPieces(input.lines, newOrder);
    const frozen = { ...input, lines: oldLines };
    const refunded = refundedSavings(frozen);
    const restLines = goodsLeft(oldLines, newOrder);
    const refundedGoodsCents = sumColumns(
        oldLines
            .filter(({ part }) => part === AmountPart.Goods)
            .map((line) => line.refunded),
    ).grossCents;
    const rest = calculateGoods({
        lines: restLines,
        packages: newOrder.packages,
        points: newOrder.points,
        bookedSavings: savingsThatStay(frozen, refunded),
        usedParts: partsUsedByRefunds(oldLines, newOrder),
        discountsAsAdded: discountsLeft(
            oldLines,
            newOrder,
            sum(restLines.map(({ grossCents }) => grossCents)) +
                refundedGoodsCents,
        ),
    });
    const lines = addRefunded(oldLines, [
        ...rest.lines,
        ...depositsLeft(oldLines, newOrder),
    ]);
    const amounts = addTotals(
        {
            lines,
            coupons: addCouponTotals(lines, rest.coupons),
            packages: addSavings(rest.packages, refunded),
        },
        includedDeposit(newOrder),
        newOrder.points,
    );

    const rows = subtractRows(
        leftOfLines(
            lines.map((line) => ({
                refundedPieces: 0,
                refunded: NO_AMOUNTS,
                refundedCoupons: [],
                chargedBack: NOTHING_CHARGED_BACK,
                ...moneyBackOn(findLine(input.lines, line.lineId, line.part)),
                ...line,
            })),
        ),
        leftOfLines(input.lines),
    );
    return { amounts, rows, differenceCents: sumColumns(rows).netCents };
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
