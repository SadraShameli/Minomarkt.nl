export const WHOLE_IN_HUNDREDTHS = 10_000;

export const Rounding = {
    Down: 'down',
    HalfDown: 'half_down',
    HalfUp: 'half_up',
    Up: 'up',
} as const;
export type Rounding = (typeof Rounding)[keyof typeof Rounding];

export function toSafeNumber(value: bigint): number {
    const result = Number(value);
    if (!Number.isSafeInteger(result)) {
        throw new RangeError('amount_too_large');
    }
    return result;
}

function goesUp(rest: bigint, whole: bigint, rounding: Rounding): boolean {
    switch (rounding) {
        case Rounding.Down: {
            return false;
        }
        case Rounding.HalfDown: {
            return rest * 2n > whole;
        }
        case Rounding.HalfUp: {
            return rest * 2n >= whole;
        }
        case Rounding.Up: {
            return rest > 0n;
        }
    }
}

export function divideWhole(
    amount: bigint,
    whole: bigint,
    rounding: Rounding,
): number {
    if (whole <= 0n) {
        throw new RangeError('nothing_to_divide_by');
    }
    const size = amount < 0n ? -amount : amount;
    const down = size / whole;
    const rounded = goesUp(size % whole, whole, rounding) ? down + 1n : down;
    return toSafeNumber(amount < 0n ? -rounded : rounded);
}

export function shareOf(
    amount: number,
    part: number,
    whole: number,
    rounding: Rounding,
): number {
    return divideWhole(BigInt(amount) * BigInt(part), BigInt(whole), rounding);
}

export function sum(values: readonly number[]): number {
    return values.reduce((total, value) => total + value, 0);
}

export function sumOf<Row>(
    rows: readonly Row[],
    of: (row: Row) => number,
): number {
    return rows.reduce((total, row) => total + of(row), 0);
}

export function at(values: readonly number[], index: number): number {
    const value = values[index];
    if (value === undefined) {
        throw new RangeError('no_amount_at_index');
    }
    return value;
}

export function divideAmount(
    amount: number,
    weights: readonly number[],
): number[] {
    if (weights.some((weight) => weight < 0)) {
        throw new RangeError('negative_weight');
    }
    const whole = sum(weights);
    if (whole === 0) {
        if (weights.length === 0 && amount !== 0) {
            throw new RangeError('nothing_to_divide_over');
        }
        return weights.length === 0
            ? []
            : divideAmount(
                  amount,
                  weights.map(() => 1),
              );
    }

    const size = Math.abs(amount);
    const shares = weights.map((weight) =>
        shareOf(size, weight, whole, Rounding.Down),
    );
    const missing = size - sum(shares);
    const largestRests = weights
        .map((weight, index) => ({
            index,
            rest: (BigInt(size) * BigInt(weight)) % BigInt(whole),
        }))
        .toSorted((first, second) => Number(second.rest - first.rest))
        .slice(0, missing);
    const withCent = new Set(largestRests.map(({ index }) => index));

    return shares.map((share, index) => {
        const cents = withCent.has(index) ? share + 1 : share;
        return amount < 0 ? 0 - cents : cents;
    });
}

export function vatInside(cents: number, vatRate: number): number {
    return shareOf(
        cents,
        vatRate,
        WHOLE_IN_HUNDREDTHS + vatRate,
        Rounding.HalfDown,
    );
}
