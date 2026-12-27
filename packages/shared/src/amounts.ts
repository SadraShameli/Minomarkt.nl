export const AmountLook = {
    Exact: 'exact',
    Full: 'full',
    Short: 'short',
} as const;

export type AmountLook = (typeof AmountLook)[keyof typeof AmountLook];

interface AmountOptions {
    readonly currency?: string;
    readonly look?: AmountLook;
}

const CENTS_IN_EURO = 100;
const DECIMALS = 2;
const EXACT_DECIMALS = 4;

function fewestDecimals(cents: number, look: AmountLook): number {
    return look === AmountLook.Short && cents % CENTS_IN_EURO === 0
        ? 0
        : DECIMALS;
}

export function amountText(
    cents: number,
    { currency = 'EUR', look = AmountLook.Full }: AmountOptions = {},
): string {
    const amount = new Intl.NumberFormat('nl-NL', {
        currency,
        maximumFractionDigits:
            look === AmountLook.Exact ? EXACT_DECIMALS : DECIMALS,
        minimumFractionDigits: fewestDecimals(cents, look),
        style: 'currency',
    })
        .formatToParts(Math.abs(cents) / CENTS_IN_EURO)
        .filter(({ type }) => type !== 'literal')
        .map(({ value }) => value)
        .join('');
    return cents < 0 ? `-${amount}` : amount;
}
