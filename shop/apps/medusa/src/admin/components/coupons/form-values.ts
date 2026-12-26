import { DiscountKind, toCents, toEuros } from '@minomarkt/money';

import {
    CouponInput,
    isErasedAddress,
} from '../../../workflows/customers/coupon-input.ts';
import type { CouponForStaff } from './read-coupons.ts';

const DECIMAL = /^\d+(?:[.,]\d{1,2})?$/;
const WHOLE = /^\d+$/;

type StoredCoupon = CouponForStaff['coupon'];

export interface CouponFormValues {
    allowedEmails: string;
    amount: string;
    code: string;
    endsOn: string;
    isWelcome: boolean;
    kind: DiscountKind;
    maximum: string;
    maximumPieces: string;
    minimum: string;
    notCategoryIds: string[];
    notDishIds: string[];
    notWithOffers: boolean;
    note: string;
    onlyCategoryIds: string[];
    onlyDishIds: string[];
    standsAlone: boolean;
    startsOn: string;
    timesInTotal: string;
    timesPerPerson: string;
}

export type CouponField = keyof CouponFormValues;

const NEW_COUPON: CouponFormValues = {
    allowedEmails: '',
    amount: '',
    code: '',
    endsOn: '',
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

const OTHER_NAMES: Readonly<Record<string, CouponField>> = {
    discount: 'amount',
    maximumCents: 'maximum',
    minimumCents: 'minimum',
};

function decimalText(hundredths: number | null): string {
    return hundredths === null
        ? ''
        : toEuros(hundredths).replace('.', ',').replace(/,00$/, '');
}

function numberText(value: number | null): string {
    return value === null ? '' : String(value);
}

function readDecimal(text: string): number | null {
    const typed = text.trim();
    if (typed === '') {
        return null;
    }
    return DECIMAL.test(typed) ? toCents(typed.replace(',', '.')) : Number.NaN;
}

function readWhole(text: string): number | null {
    const typed = text.trim();
    if (typed === '') {
        return null;
    }
    return WHOLE.test(typed) ? Number(typed) : Number.NaN;
}

export function valuesOf(coupon: StoredCoupon | null): CouponFormValues {
    if (coupon === null) {
        return NEW_COUPON;
    }
    const { conditions, discount } = coupon;
    return {
        allowedEmails: conditions.allowedEmails
            .filter((entry) => !isErasedAddress(entry))
            .join('\n'),
        amount: decimalText(
            discount.kind === DiscountKind.Percent
                ? discount.percentHundredths
                : discount.amountCents,
        ),
        code: coupon.code,
        endsOn: coupon.endsOn ?? '',
        isWelcome: coupon.isWelcome,
        kind: discount.kind,
        maximum: decimalText(conditions.maximumCents),
        maximumPieces: numberText(conditions.maximumPieces),
        minimum: decimalText(conditions.minimumCents),
        notCategoryIds: conditions.notCategoryIds,
        notDishIds: conditions.notDishIds,
        notWithOffers: conditions.notWithOffers,
        note: coupon.note,
        onlyCategoryIds: conditions.onlyCategoryIds,
        onlyDishIds: conditions.onlyDishIds,
        standsAlone: conditions.standsAlone,
        startsOn: coupon.startsOn ?? '',
        timesInTotal: numberText(conditions.timesInTotal),
        timesPerPerson: numberText(conditions.timesPerPerson),
    };
}

export function fieldOf(path: readonly PropertyKey[]): CouponField | null {
    const [first, second] = path.map(String);
    const name = first === 'conditions' ? second : first;
    if (name === undefined) {
        return null;
    }
    const other = OTHER_NAMES[name];
    if (other !== undefined) {
        return other;
    }
    return Object.hasOwn(NEW_COUPON, name) ? (name as CouponField) : null;
}

export type ReadForm =
    | { readonly coupon: CouponInput }
    | { readonly faults: readonly CouponField[] };

export function readForm(
    values: CouponFormValues,
    erasedAddresses: readonly string[],
): ReadForm {
    const amount = readDecimal(values.amount);
    const result = CouponInput.safeParse({
        code: values.code,
        conditions: {
            allowedEmails: [
                ...values.allowedEmails
                    .split('\n')
                    .map((entry) => entry.trim())
                    .filter(Boolean),
                ...erasedAddresses,
            ],
            maximumCents: readDecimal(values.maximum),
            maximumPieces:
                values.kind === DiscountKind.Fixed
                    ? null
                    : readWhole(values.maximumPieces),
            minimumCents: readDecimal(values.minimum),
            notCategoryIds: values.notCategoryIds,
            notDishIds: values.notDishIds,
            notWithOffers: values.notWithOffers,
            onlyCategoryIds: values.onlyCategoryIds,
            onlyDishIds: values.onlyDishIds,
            standsAlone: values.standsAlone,
            timesInTotal: readWhole(values.timesInTotal),
            timesPerPerson: readWhole(values.timesPerPerson),
        },
        discount:
            values.kind === DiscountKind.Percent
                ? { kind: values.kind, percentHundredths: amount }
                : { amountCents: amount, kind: values.kind },
        endsOn: values.endsOn || null,
        isWelcome: values.isWelcome,
        note: values.note,
        startsOn: values.startsOn || null,
    });
    if (result.success) {
        return { coupon: result.data };
    }
    const faults = result.error.issues.flatMap(
        ({ path }) => fieldOf(path) ?? [],
    );
    return { faults: [...new Set(faults)] };
}
