import { DiscountKind } from '@minomarkt/money';

import type { StoredCoupon } from '../../lib/coupons/api.ts';

const ERASED_ADDRESS = /^[\da-f]{64}$/;
const DECIMAL = /^\d{1,6}(?:[.,]\d{1,2})?$/;
const WHOLE = /^\d{1,9}$/;
const HUNDRED = 100;

export interface CouponValues {
    readonly amount: string;
    readonly code: string;
    readonly emails: string;
    readonly endsOn: string;
    readonly erasedEmails: readonly string[];
    readonly isWelcome: boolean;
    readonly kind: DiscountKind;
    readonly maximum: string;
    readonly maximumPieces: string;
    readonly minimum: string;
    readonly notCategoryIds: readonly string[];
    readonly notDishIds: readonly string[];
    readonly notWithOffers: boolean;
    readonly note: string;
    readonly onlyCategoryIds: readonly string[];
    readonly onlyDishIds: readonly string[];
    readonly standsAlone: boolean;
    readonly startsOn: string;
    readonly timesInTotal: string;
    readonly timesPerPerson: string;
}

export const EMPTY_COUPON: CouponValues = {
    amount: '',
    code: '',
    emails: '',
    endsOn: '',
    erasedEmails: [],
    isWelcome: false,
    kind: DiscountKind.Percent,
    maximum: '',
    maximumPieces: '',
    minimum: '',
    notCategoryIds: [],
    notDishIds: [],
    notWithOffers: false,
    note: '',
    onlyCategoryIds: [],
    onlyDishIds: [],
    standsAlone: false,
    startsOn: '',
    timesInTotal: '',
    timesPerPerson: '',
};

function decimalText(hundredths: number | null): string {
    return hundredths === null
        ? ''
        : (hundredths / HUNDRED).toFixed(2).replace('.', ',');
}

function wholeText(number: number | null): string {
    return number === null ? '' : String(number);
}

export function valuesOf({
    code,
    conditions,
    discount,
    endsOn,
    isWelcome,
    note,
    startsOn,
}: StoredCoupon): CouponValues {
    const isErased = (entry: string): boolean => ERASED_ADDRESS.test(entry);
    return {
        amount: decimalText(
            discount.kind === DiscountKind.Percent
                ? discount.percentHundredths
                : discount.amountCents,
        ),
        code,
        emails: conditions.allowedEmails
            .filter((entry) => !isErased(entry))
            .join('\n'),
        endsOn: endsOn ?? '',
        erasedEmails: conditions.allowedEmails.filter(isErased),
        isWelcome,
        kind: discount.kind,
        maximum: decimalText(conditions.maximumCents),
        maximumPieces: wholeText(conditions.maximumPieces),
        minimum: decimalText(conditions.minimumCents),
        notCategoryIds: conditions.notCategoryIds,
        notDishIds: conditions.notDishIds,
        notWithOffers: conditions.notWithOffers,
        note,
        onlyCategoryIds: conditions.onlyCategoryIds,
        onlyDishIds: conditions.onlyDishIds,
        standsAlone: conditions.standsAlone,
        startsOn: startsOn ?? '',
        timesInTotal: wholeText(conditions.timesInTotal),
        timesPerPerson: wholeText(conditions.timesPerPerson),
    };
}

function hundredthsOf(text: string): number | null {
    const typed = text.trim();
    if (!DECIMAL.test(typed)) {
        return null;
    }
    const [whole = '', part = ''] = typed.split(/[.,]/);
    return Number(whole) * HUNDRED + Number(part.padEnd(2, '0'));
}

function wholeOf(text: string): number | null {
    const typed = text.trim();
    return WHOLE.test(typed) && Number(typed) > 0 ? Number(typed) : null;
}

export type CouponField =
    | 'amount'
    | 'code'
    | 'emails'
    | 'endsOn'
    | 'isWelcome'
    | 'maximum'
    | 'maximumPieces'
    | 'minimum'
    | 'notChoices'
    | 'onlyChoices'
    | 'startsOn'
    | 'timesInTotal'
    | 'timesPerPerson';

export function wrongFields(values: CouponValues): CouponField[] {
    const amounts = ['minimum', 'maximum'] as const;
    const numbers = [
        'maximumPieces',
        'timesInTotal',
        'timesPerPerson',
    ] as const;
    return [
        ...(values.code.trim() === '' ? (['code'] as const) : []),
        ...((hundredthsOf(values.amount) ?? 0) === 0
            ? (['amount'] as const)
            : []),
        ...amounts.filter(
            (name) =>
                values[name].trim() !== '' &&
                (hundredthsOf(values[name]) ?? 0) === 0,
        ),
        ...numbers.filter(
            (name) =>
                values[name].trim() !== '' && wholeOf(values[name]) === null,
        ),
    ];
}

export function couponOf(values: CouponValues) {
    const amount = hundredthsOf(values.amount) ?? 0;
    return {
        code: values.code.trim(),
        conditions: {
            allowedEmails: [
                ...values.emails
                    .split(/[\s,;]+/)
                    .map((entry) => entry.toLowerCase())
                    .filter(Boolean),
                ...values.erasedEmails,
            ],
            maximumCents: hundredthsOf(values.maximum),
            maximumPieces:
                values.kind === DiscountKind.Fixed
                    ? null
                    : wholeOf(values.maximumPieces),
            minimumCents: hundredthsOf(values.minimum),
            notCategoryIds: values.notCategoryIds,
            notDishIds: values.notDishIds,
            notWithOffers: values.notWithOffers,
            onlyCategoryIds: values.onlyCategoryIds,
            onlyDishIds: values.onlyDishIds,
            standsAlone: values.standsAlone,
            timesInTotal: wholeOf(values.timesInTotal),
            timesPerPerson: wholeOf(values.timesPerPerson),
        },
        discount:
            values.kind === DiscountKind.Percent
                ? { kind: values.kind, percentHundredths: amount }
                : { amountCents: amount, kind: values.kind },
        endsOn: values.endsOn || null,
        isWelcome: values.isWelcome,
        note: values.note.trim(),
        startsOn: values.startsOn || null,
    };
}

const FIELD_OF: readonly (readonly [start: string, field: CouponField])[] = [
    ['code', 'code'],
    ['discount', 'amount'],
    ['endsOn', 'endsOn'],
    ['startsOn', 'startsOn'],
    ['isWelcome', 'isWelcome'],
    ['conditions.allowedEmails', 'emails'],
    ['conditions.maximumCents', 'maximum'],
    ['conditions.maximumPieces', 'maximumPieces'],
    ['conditions.minimumCents', 'minimum'],
    ['conditions.not', 'notChoices'],
    ['conditions.only', 'onlyChoices'],
    ['conditions.timesInTotal', 'timesInTotal'],
    ['conditions.timesPerPerson', 'timesPerPerson'],
];

export function fieldOfFault(path: string): CouponField | null {
    const name = path.replace(/^coupon\./, '');
    return FIELD_OF.find(([start]) => name.startsWith(start))?.[1] ?? null;
}
