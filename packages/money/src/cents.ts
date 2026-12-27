import { divideWhole, Rounding, toSafeNumber } from './divide.ts';

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i;
const EURO_DECIMALS = 2;

type Decimal = { digits: bigint; decimals: number };

function readDecimal(value: number | string): Decimal {
    const [, minus, whole, fraction = '', exponent = '0'] =
        DECIMAL.exec(String(value).trim()) ?? [];
    if (whole === undefined) {
        throw new RangeError('not_a_decimal_number');
    }
    const size = BigInt(whole + fraction);
    const digits = minus === '-' ? -size : size;
    const decimals = fraction.length - Number(exponent);
    return decimals < 0
        ? { digits: digits * 10n ** BigInt(-decimals), decimals: 0 }
        : { digits, decimals };
}

export function toWholeParts(value: number | string, places: number): number {
    const { digits, decimals } = readDecimal(value);
    if (decimals <= places) {
        return toSafeNumber(digits * 10n ** BigInt(places - decimals));
    }
    const tooSmall = 10n ** BigInt(decimals - places);
    if (digits % tooSmall !== 0n) {
        throw new RangeError('too_many_decimals');
    }
    return toSafeNumber(digits / tooSmall);
}

export function toCents(euros: number | string): number {
    return toWholeParts(euros, EURO_DECIMALS);
}

export function roundToCents(euros: number | string): number {
    const { digits, decimals } = readDecimal(euros);
    return divideWhole(
        digits * 10n ** BigInt(EURO_DECIMALS),
        10n ** BigInt(decimals),
        Rounding.HalfUp,
    );
}

export function toEuros(cents: number): string {
    if (!Number.isSafeInteger(cents)) {
        throw new RangeError('not_whole_cents');
    }
    const digits = String(Math.abs(cents)).padStart(EURO_DECIMALS + 1, '0');
    const euros = digits.slice(0, -EURO_DECIMALS);
    return `${cents < 0 ? '-' : ''}${euros}.${digits.slice(-EURO_DECIMALS)}`;
}
