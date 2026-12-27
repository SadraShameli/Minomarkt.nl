import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { PriceRule } from '@minomarkt/shared/values/catalogue';

import type { PricedLine } from './discounts.ts';
import {
    at,
    divideAmount,
    Rounding,
    shareOf,
    sum,
    vatInside,
    WHOLE_IN_HUNDREDTHS,
} from './divide.ts';

export type PackageCopy = {
    key: string;
    price: PackagePrice;
    items: readonly { dishId: string; pieces: number }[];
};

export type PackagedLine = {
    dishId: string;
    pieces: number;
    dishCents: number;
    packageKey: string | null;
};

export type OrderedPieces = { orderedPieces: number };

export type CopySaving = {
    savingCents: number;
    basicPrices: readonly number[];
    planned: readonly number[];
};

export type BookedSaving = {
    savingCents: number;
    centsByLine: ReadonlyMap<string, number>;
};

const NO_SAVING: CopySaving = { savingCents: 0, basicPrices: [], planned: [] };

export type DividedSaving = {
    planned: readonly number[];
    taken: readonly number[];
};

export function packageSaving(
    dishesCents: number,
    price: PackagePrice,
): number {
    switch (price.rule) {
        case PriceRule.Sum: {
            return 0;
        }
        case PriceRule.Percent: {
            return shareOf(
                dishesCents,
                price.percentHundredths,
                WHOLE_IN_HUNDREDTHS,
                Rounding.HalfUp,
            );
        }
        case PriceRule.FixedDiscount: {
            return Math.min(dishesCents, price.discountCents);
        }
        case PriceRule.FixedPrice: {
            return Math.max(0, dishesCents - price.priceCents);
        }
    }
}

export function basicPricesInCopy(
    lines: readonly PackagedLine[],
    copy: PackageCopy,
): number[] | null {
    const needed = new Map<string, number>();
    for (const { dishId, pieces } of copy.items) {
        needed.set(dishId, (needed.get(dishId) ?? 0) + pieces);
    }

    const prices = lines.map((line) => {
        if (line.packageKey !== copy.key) {
            return 0;
        }
        const stillNeeded = needed.get(line.dishId) ?? 0;
        const counted = Math.min(line.pieces, stillNeeded);
        needed.set(line.dishId, stillNeeded - counted);
        return counted * line.dishCents;
    });
    const isComplete = Array.from(needed).every(([, pieces]) => pieces === 0);
    return isComplete ? prices : null;
}

export function savingOfCopy(
    lines: readonly (OrderedPieces & PackagedLine & PricedLine)[],
    copy: PackageCopy,
): CopySaving {
    const whole =
        basicPricesInCopy(
            lines.map((line) => ({ ...line, pieces: line.orderedPieces })),
            copy,
        ) ?? [];
    const planned = packageSaving(sum(whole), copy.price);
    if (planned === 0) {
        return NO_SAVING;
    }
    const basicPrices = lines.map(
        ({ grossCents, orderedPieces, pieceCents }, index) =>
            at(whole, index) === 0
                ? 0
                : shareOf(
                      at(whole, index),
                      grossCents,
                      orderedPieces * pieceCents,
                      Rounding.HalfUp,
                  ),
    );
    const savingCents = shareOf(
        planned,
        sum(basicPrices),
        sum(whole),
        Rounding.HalfUp,
    );
    return {
        savingCents,
        basicPrices,
        planned: divideAmount(savingCents, basicPrices),
    };
}

export function savingAsBooked(
    lines: readonly PricedLine[],
    { savingCents, centsByLine }: BookedSaving,
): CopySaving {
    const booked = lines.map(({ lineId }) => centsByLine.get(lineId) ?? 0);
    const planned = divideAmount(Math.min(savingCents, sum(booked)), booked);
    return { savingCents, basicPrices: planned, planned };
}

export function divideSaving(
    savingCents: number,
    planned: readonly number[],
    leftCents: readonly number[],
    isInCopy: readonly boolean[],
): DividedSaving {
    let taken = planned.map((cents, index) =>
        Math.min(cents, at(leftCents, index)),
    );

    for (const inCopy of [true, false]) {
        const room = leftCents.map((left, index) =>
            isInCopy[index] === inCopy ? left - at(taken, index) : 0,
        );
        const moved = Math.min(savingCents - sum(taken), sum(room));
        if (moved <= 0) {
            continue;
        }
        const more = divideAmount(moved, room);
        taken = taken.map((cents, index) => cents + at(more, index));
    }
    return { planned, taken };
}

function perRate(
    cents: readonly number[],
    vatRates: readonly number[],
): Map<number, number> {
    const result = new Map<number, number>();
    for (const [index, vatRate] of vatRates.entries()) {
        result.set(vatRate, (result.get(vatRate) ?? 0) + at(cents, index));
    }
    return result;
}

export function vatOfSaving(
    savingCents: number,
    basicPrices: readonly number[],
    { planned, taken }: DividedSaving,
    vatRates: readonly number[],
): Map<number, number> {
    const plannedPerRate = perRate(planned, vatRates);
    const takenPerRate = perRate(taken, vatRates);
    const basicPerRate = perRate(basicPrices, vatRates);
    const isTakenAsPlanned = [...takenPerRate].every(
        ([vatRate, cents]) => plannedPerRate.get(vatRate) === cents,
    );

    const result = new Map<number, number>();
    for (const [vatRate, cents] of takenPerRate) {
        const basic = basicPerRate.get(vatRate) ?? 0;
        if (cents === 0 && basic === 0) {
            continue;
        }
        result.set(
            vatRate,
            isTakenAsPlanned
                ? shareOf(
                      savingCents,
                      basic * vatRate,
                      sum(basicPrices) * (WHOLE_IN_HUNDREDTHS + vatRate),
                      Rounding.HalfDown,
                  )
                : vatInside(cents, vatRate),
        );
    }
    return result;
}
