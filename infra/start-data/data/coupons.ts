import type { CategoryKey, DishKey } from './dishes.ts';
import type { Moment } from './moment.ts';

export const CouponKind = {
    Percent: 'percent',
    Amount: 'amount',
    AmountPerDish: 'amount_per_dish',
} as const;

export type CouponKind = (typeof CouponKind)[keyof typeof CouponKind];

export type CouponDiscount =
    | { kind: typeof CouponKind.Percent; percent: number }
    | { kind: typeof CouponKind.Amount; amountCents: number }
    | { kind: typeof CouponKind.AmountPerDish; amountCents: number };

export type Coupon = {
    key: string;
    code: string;
    discount: CouponDiscount;
    isOn: boolean;
    startsAt: Moment | null;
    endsAt: Moment | null;
    minimumCents: number | null;
    maximumCents: number | null;
    isNotWithOffers: boolean;
    onlyDishes: readonly DishKey[];
    onlyCategories: readonly CategoryKey[];
    notDishes: readonly DishKey[];
    notCategories: readonly CategoryKey[];
    maxItems: number | null;
    allowedEmails: readonly string[];
    standsAlone: boolean;
    timesPerPerson: number | null;
    timesInTotal: number | null;
    isWelcomeOffer: boolean;
    noteForStaff: string;
};

const plain = {
    isOn: true,
    startsAt: null,
    endsAt: null,
    minimumCents: null,
    maximumCents: null,
    isNotWithOffers: false,
    onlyDishes: [],
    onlyCategories: [],
    notDishes: [],
    notCategories: [],
    maxItems: null,
    allowedEmails: [],
    standsAlone: false,
    timesPerPerson: null,
    timesInTotal: null,
    isWelcomeOffer: false,
} as const satisfies Partial<Coupon>;

const couponList = [
    {
        ...plain,
        key: 'welkom',
        code: 'PROEFWELKOM',
        discount: { kind: CouponKind.Percent, percent: 15 },
        minimumCents: 2000,
        timesPerPerson: 1,
        standsAlone: true,
        isWelcomeOffer: true,
        noteForStaff: 'Verzonnen welkomstaanbieding.',
    },
    {
        ...plain,
        key: 'procent',
        code: 'PROEF5',
        discount: { kind: CouponKind.Percent, percent: 5 },
        noteForStaff: 'Zonder voorwaarden, samen te gebruiken.',
    },
    {
        ...plain,
        key: 'bedrag',
        code: 'PROEFDRIE',
        discount: { kind: CouponKind.Amount, amountCents: 300 },
        maximumCents: 5000,
        noteForStaff: 'Tot en met 50 euro.',
    },
    {
        ...plain,
        key: 'per-gerecht',
        code: 'PROEFSTUK',
        discount: { kind: CouponKind.AmountPerDish, amountCents: 75 },
        maxItems: 2,
        noteForStaff: 'Voor hoogstens twee gerechten.',
    },
    {
        ...plain,
        key: 'geen-aanbieding',
        code: 'PROEFVOL',
        discount: { kind: CouponKind.Percent, percent: 8 },
        isNotWithOffers: true,
        noteForStaff: 'Niet op aanbiedingen.',
    },
    {
        ...plain,
        key: 'alleen-gerecht',
        code: 'PROEFBURGER',
        discount: { kind: CouponKind.Percent, percent: 20 },
        onlyDishes: ['burger-tractor'],
        noteForStaff: 'Alleen voor één gerecht.',
    },
    {
        ...plain,
        key: 'alleen-categorie',
        code: 'PROEFPIZZA',
        discount: { kind: CouponKind.Percent, percent: 6 },
        onlyCategories: ['pizzas'],
        noteForStaff: 'Alleen voor één categorie.',
    },
    {
        ...plain,
        key: 'niet-gerecht',
        code: 'PROEFGEENTAS',
        discount: { kind: CouponKind.Amount, amountCents: 200 },
        notDishes: ['linnen-tas'],
        noteForStaff: 'Niet als de tas erbij zit.',
    },
    {
        ...plain,
        key: 'niet-categorie',
        code: 'PROEFETEN',
        discount: { kind: CouponKind.Percent, percent: 7 },
        notCategories: ['dranken'],
        noteForStaff: 'Niet voor dranken.',
    },
    {
        ...plain,
        key: 'adressen',
        code: 'PROEFVRIEND',
        discount: { kind: CouponKind.Amount, amountCents: 450 },
        allowedEmails: ['noor@example.test', '*@vrienden.example.test'],
        noteForStaff: 'Alleen voor deze adressen.',
    },
    {
        ...plain,
        key: 'gratis',
        code: 'PROEFGRATIS',
        discount: { kind: CouponKind.Percent, percent: 100 },
        timesInTotal: 25,
        noteForStaff: 'Maakt de bestelling gratis.',
    },
    {
        ...plain,
        key: 'voorbij',
        code: 'PROEFOUD',
        discount: { kind: CouponKind.Percent, percent: 9 },
        startsAt: { daysFromNow: -40, time: '00:00' },
        endsAt: { daysFromNow: -5, time: '23:59' },
        noteForStaff: 'De einddatum is voorbij.',
    },
    {
        ...plain,
        key: 'straks',
        code: 'PROEFSTRAKS',
        discount: { kind: CouponKind.Percent, percent: 9 },
        startsAt: { daysFromNow: 10, time: '00:00' },
        endsAt: { daysFromNow: 20, time: '23:59' },
        noteForStaff: 'Begint later.',
    },
    {
        ...plain,
        key: 'uit',
        code: 'PROEFUIT',
        discount: { kind: CouponKind.Amount, amountCents: 100 },
        isOn: false,
        noteForStaff: 'Staat uit.',
    },
] as const satisfies readonly Coupon[];

export type CouponKey = (typeof couponList)[number]['key'];

export const coupons: readonly (Coupon & { key: CouponKey })[] = couponList;
