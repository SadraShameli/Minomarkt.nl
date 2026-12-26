import type {
    AmountColumns,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { AmountPart } from '@minomarkt/shared/values/order';

export const NO_AMOUNTS: AmountColumns = {
    grossCents: 0,
    packageCents: 0,
    couponCents: 0,
    pointsCents: 0,
    netCents: 0,
    baseCents: 0,
    vatCents: 0,
};

function combine(
    first: AmountColumns,
    second: AmountColumns,
    join: (first: number, second: number) => number,
): AmountColumns {
    return {
        grossCents: join(first.grossCents, second.grossCents),
        packageCents: join(first.packageCents, second.packageCents),
        couponCents: join(first.couponCents, second.couponCents),
        pointsCents: join(first.pointsCents, second.pointsCents),
        netCents: join(first.netCents, second.netCents),
        baseCents: join(first.baseCents, second.baseCents),
        vatCents: join(first.vatCents, second.vatCents),
    };
}

export function addColumns(
    first: AmountColumns,
    second: AmountColumns,
): AmountColumns {
    return combine(first, second, (left, right) => left + right);
}

export function subtractColumns(
    first: AmountColumns,
    second: AmountColumns,
): AmountColumns {
    return combine(first, second, (left, right) => left - right);
}

export function sumColumns(columns: readonly AmountColumns[]): AmountColumns {
    return columns.reduce(addColumns, NO_AMOUNTS);
}

export function isWithoutAmounts(columns: AmountColumns): boolean {
    return Object.values(subtractColumns(columns, NO_AMOUNTS)).every(
        (cents) => cents === 0,
    );
}

export function sumPerRate(amounts: readonly RateAmounts[]): RateAmounts[] {
    const rates = new Map<string, RateAmounts>();
    for (const amount of amounts) {
        const { part, vatRate } = amount;
        const key = `${part}:${vatRate}`;
        rates.set(key, {
            part,
            vatRate,
            ...addColumns(rates.get(key) ?? NO_AMOUNTS, amount),
        });
    }
    return [...rates.values()].toSorted(
        (first, second) =>
            Number(first.part === AmountPart.Deposit) -
                Number(second.part === AmountPart.Deposit) ||
            first.vatRate - second.vatRate,
    );
}

export function subtractRows(
    first: readonly RateAmounts[],
    second: readonly RateAmounts[],
): RateAmounts[] {
    const opposite = second.map(({ part, vatRate, ...columns }) => ({
        part,
        vatRate,
        ...subtractColumns(NO_AMOUNTS, columns),
    }));
    return sumPerRate([...first, ...opposite]).filter(
        (row) => !isWithoutAmounts(row),
    );
}

export function oppositeRows(rows: readonly RateAmounts[]): RateAmounts[] {
    return subtractRows([], rows);
}
