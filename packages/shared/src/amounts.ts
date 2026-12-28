import { isolated } from './isolated.ts';
import { DEFAULT_LOCALE, LANGUAGES, type Locale } from './values/locale.ts';

export const AmountLook = {
    Exact: 'exact',
    Full: 'full',
    Short: 'short',
} as const;

export type AmountLook = (typeof AmountLook)[keyof typeof AmountLook];

interface AmountOptions {
    readonly currency?: string;
    readonly locale?: Locale | undefined;
    readonly look?: AmountLook;
}

const CENTS_IN_EURO = 100;
const DECIMALS = 2;
const EXACT_DECIMALS = 4;

const formats = new Map<string, Intl.NumberFormat>();

function fewestDecimals(cents: number, look: AmountLook): number {
    return look === AmountLook.Short && cents % CENTS_IN_EURO === 0
        ? 0
        : DECIMALS;
}

function formatFor(
    locale: Locale,
    currency: string,
    fewest: number,
    most: number,
): Intl.NumberFormat {
    const name = [locale, currency, fewest, most].join(' ');
    const known = formats.get(name);
    if (known) {
        return known;
    }
    const format = new Intl.NumberFormat(LANGUAGES[locale].tag, {
        currency,
        currencyDisplay: 'narrowSymbol',
        maximumFractionDigits: most,
        minimumFractionDigits: fewest,
        style: 'currency',
    });
    formats.set(name, format);
    return format;
}

export function amountText(
    cents: number,
    {
        currency = 'EUR',
        locale = DEFAULT_LOCALE,
        look = AmountLook.Full,
    }: AmountOptions = {},
): string {
    const parts = formatFor(
        locale,
        currency,
        fewestDecimals(cents, look),
        look === AmountLook.Exact ? EXACT_DECIMALS : DECIMALS,
    )
        .formatToParts(Math.abs(cents) / CENTS_IN_EURO)
        .filter(({ type }) => type !== 'literal');
    const amount = [
        ...parts.filter(({ type }) => type === 'currency'),
        ...parts.filter(({ type }) => type !== 'currency'),
    ]
        .map(({ value }) => value)
        .join('');
    return isolated(cents < 0 ? `-${amount}` : amount, locale);
}
