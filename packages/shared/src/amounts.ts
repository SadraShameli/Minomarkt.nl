import {
    DEFAULT_LOCALE,
    Direction,
    directionOf,
    LANGUAGES,
    type Locale,
} from './values/locale.ts';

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
const KEPT_TOGETHER_START = '\u2066';
const KEPT_TOGETHER_END = '\u2069';

function fewestDecimals(cents: number, look: AmountLook): number {
    return look === AmountLook.Short && cents % CENTS_IN_EURO === 0
        ? 0
        : DECIMALS;
}

export function keptTogether(text: string, locale: Locale): string {
    return text !== '' && directionOf(locale) === Direction.RightToLeft
        ? `${KEPT_TOGETHER_START}${text}${KEPT_TOGETHER_END}`
        : text;
}

export function amountText(
    cents: number,
    {
        currency = 'EUR',
        locale = DEFAULT_LOCALE,
        look = AmountLook.Full,
    }: AmountOptions = {},
): string {
    const parts = new Intl.NumberFormat(LANGUAGES[locale].tag, {
        currency,
        currencyDisplay: 'narrowSymbol',
        maximumFractionDigits:
            look === AmountLook.Exact ? EXACT_DECIMALS : DECIMALS,
        minimumFractionDigits: fewestDecimals(cents, look),
        style: 'currency',
    })
        .formatToParts(Math.abs(cents) / CENTS_IN_EURO)
        .filter(({ type }) => type !== 'literal');
    const amount = [
        ...parts.filter(({ type }) => type === 'currency'),
        ...parts.filter(({ type }) => type !== 'currency'),
    ]
        .map(({ value }) => value)
        .join('');
    return keptTogether(cents < 0 ? `-${amount}` : amount, locale);
}
