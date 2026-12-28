import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { ClockTime, Day } from '@minomarkt/shared/shapes/basics';

export const FieldKind = {
    Amount: 'amount',
    Day: 'day',
    Discount: 'discount',
    Text: 'text',
    Time: 'time',
    Whole: 'whole',
} as const;

export type FieldKind = (typeof FieldKind)[keyof typeof FieldKind];

export type DiscountValue =
    { readonly amountCents: number } | { readonly percent: number };

export interface FieldValues {
    readonly [FieldKind.Amount]: number;
    readonly [FieldKind.Day]: Day;
    readonly [FieldKind.Discount]: DiscountValue;
    readonly [FieldKind.Text]: string;
    readonly [FieldKind.Time]: ClockTime;
    readonly [FieldKind.Whole]: number;
}

export type FieldValue = FieldValues[FieldKind];

export interface AskedField {
    readonly isOptional?: boolean;
    readonly kind: FieldKind;
    readonly longest?: number;
}

export type Answer =
    | { readonly isValid: false }
    | { readonly isValid: true; readonly value: FieldValue | null };

const STOP_WORDS: ReadonlySet<string> = new Set([
    'annuleer',
    'annuleren',
    'cancel',
    'stop',
]);
const SKIP_WORDS: ReadonlySet<string> = new Set([
    '-',
    'geen',
    'leeg',
    'nee',
    'nvt',
    'overslaan',
]);
const DAYS_FROM_TODAY: ReadonlyMap<string, number> = new Map([
    ['vandaag', 0],
    ['today', 0],
    ['morgen', 1],
    ['tomorrow', 1],
    ['overmorgen', 2],
]);

const WHOLE = /^[+-]?\d{1,9}$/;
const AMOUNT = /^€?\s*(\d{1,7})(?:[.,](\d{1,2}))?$/;
const PERCENT = /^(\d{1,3})(?:[.,](\d{1,2}))?\s*%$/;
const TIME = /^([01]?\d|2[0-3])[:.]?([0-5]\d)$/;
const YEAR_FIRST = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const DAY_FIRST = /^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{4}))?$/;

const HINTS = {
    [FieldKind.Amount]: 'een bedrag, bijv. 7,50',
    [FieldKind.Day]: 'een datum, bijv. 31-12, 31-12-2027 of morgen',
    [FieldKind.Discount]: 'een percentage of bedrag, bijv. 10% of 7,50',
    [FieldKind.Time]: 'een tijd, bijv. 17:30',
    [FieldKind.Whole]: 'een heel getal, bijv. 50 of -20',
} as const;

export function isStopWord(text: string): boolean {
    return STOP_WORDS.has(text.trim().toLowerCase());
}

function existingDay(year: number, month: number, day: number): Day | null {
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
        ? date.toISOString().slice(0, 10)
        : null;
}

export function readDay(text: string, now: Date): Day | null {
    const today = dayOf(now);
    const wanted = text.trim().toLowerCase();
    const distance = DAYS_FROM_TODAY.get(wanted);
    if (distance !== undefined) {
        return addDays(today, distance);
    }
    const whole = YEAR_FIRST.exec(wanted);
    if (whole) {
        return existingDay(
            Number(whole[1]),
            Number(whole[2]),
            Number(whole[3]),
        );
    }
    const short = DAY_FIRST.exec(wanted);
    if (!short) {
        return null;
    }
    const [day, month] = [Number(short[1]), Number(short[2])];
    if (short[3] !== undefined) {
        return existingDay(Number(short[3]), month, day);
    }
    const thisYear = Number(today.slice(0, 4));
    const next = existingDay(thisYear, month, day);
    return next !== null && next >= today
        ? next
        : existingDay(thisYear + 1, month, day);
}

export function readTime(text: string): ClockTime | null {
    const found = TIME.exec(text.trim());
    return found?.[1] && found[2]
        ? `${found[1].padStart(2, '0')}:${found[2]}`
        : null;
}

export function readWhole(text: string): number | null {
    const wanted = text.trim();
    return WHOLE.test(wanted) ? Number(wanted) : null;
}

function readAmount(text: string): number | null {
    const found = AMOUNT.exec(text);
    return found
        ? Number(found[1]) * 100 + Number((found[2] ?? '').padEnd(2, '0'))
        : null;
}

function readDiscount(text: string): DiscountValue | null {
    const found = PERCENT.exec(text);
    if (found) {
        return { percent: Number(`${found[1]}.${found[2] ?? '0'}`) };
    }
    const amountCents = readAmount(text);
    return amountCents === null ? null : { amountCents };
}

function readKind(
    { kind, longest }: AskedField,
    text: string,
    now: Date,
): FieldValue | null {
    switch (kind) {
        case FieldKind.Amount: {
            return readAmount(text);
        }
        case FieldKind.Day: {
            return readDay(text, now);
        }
        case FieldKind.Discount: {
            return readDiscount(text);
        }
        case FieldKind.Text: {
            return longest === undefined || Array.from(text).length <= longest
                ? text
                : null;
        }
        case FieldKind.Time: {
            return readTime(text);
        }
        case FieldKind.Whole: {
            return readWhole(text);
        }
    }
}

export function readAnswer(
    field: AskedField,
    typed: string,
    now: Date,
): Answer {
    const text = typed.trim();
    if (text === '' || SKIP_WORDS.has(text.toLowerCase())) {
        return field.isOptional
            ? { isValid: true, value: null }
            : { isValid: false };
    }
    const value = readKind(field, text, now);
    return value === null ? { isValid: false } : { isValid: true, value };
}

export function hintOf({ kind, longest }: AskedField): string {
    if (kind !== FieldKind.Text) {
        return HINTS[kind];
    }
    return longest === undefined
        ? 'tekst'
        : `tekst van maximaal ${longest} tekens`;
}
