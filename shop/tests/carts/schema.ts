import { ProblemCode } from '@minomarkt/shared/problems';
import {
    Cents,
    Day,
    Pieces,
    SignedCents,
    VatRate,
} from '@minomarkt/shared/shapes/basics';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    AmountRowKind,
    DepositMode,
    PointsMaximum,
    PointsRounding,
    VatDay,
} from '@minomarkt/shared/values/order';
import * as z from 'zod';

export const DishKey = {
    Grill: 'grill',
    Toast: 'toast',
    Soup: 'soup',
    Fries: 'fries',
    MintTea: 'mint_tea',
    Beer: 'beer',
    Wine: 'wine',
    Sample: 'sample',
    Gift: 'gift',
    Feast: 'feast',
    SundayFeast: 'sunday_feast',
} as const;

export type DishKey = (typeof DishKey)[keyof typeof DishKey];

export const ChoiceKey = {
    Garlic: 'garlic',
    Truffle: 'truffle',
    Cheese: 'cheese',
    Egg: 'egg',
    White: 'white',
    Brown: 'brown',
} as const;

export type ChoiceKey = (typeof ChoiceKey)[keyof typeof ChoiceKey];

export const PackageKey = { P1: 'p1', P2: 'p2', P3: 'p3' } as const;

export type PackageKey = (typeof PackageKey)[keyof typeof PackageKey];

export const DiscountKind = {
    PerProduct: 'per_product',
    Percent: 'percent',
    Amount: 'amount',
    Points: 'points',
} as const;

export type DiscountKind = (typeof DiscountKind)[keyof typeof DiscountKind];

export const Outcome = {
    Counts: 'counts',
    Refused: 'refused',
    Remembered: 'remembered',
} as const;

export type Outcome = (typeof Outcome)[keyof typeof Outcome];

export const ExampleKind = {
    Refund: 'refund',
    Change: 'change',
    VatDay: 'vat_day',
} as const;

export type ExampleKind = (typeof ExampleKind)[keyof typeof ExampleKind];

export const ExampleLine = z.object({
    dish: z.enum(DishKey),
    pieces: Pieces.default(1),
    choices: z.array(z.enum(ChoiceKey)).optional(),
});
export type ExampleLine = z.infer<typeof ExampleLine>;

export const ExamplePackage = z.object({
    package: z.enum(PackageKey),
    rule: z.enum(PriceRule),
    value: z.int().nonnegative().default(0),
    copies: z.array(z.array(ExampleLine).min(1)).min(1),
});
export type ExamplePackage = z.infer<typeof ExamplePackage>;

export const ExampleItem = z.union([ExamplePackage, ExampleLine]);
export type ExampleItem = z.infer<typeof ExampleItem>;

const outcome = z.enum(Outcome).default(Outcome.Counts);

const ExampleCoupon = z.object({
    kind: z.enum([
        DiscountKind.PerProduct,
        DiscountKind.Percent,
        DiscountKind.Amount,
    ]),
    code: z.string().min(1),
    value: z.int().positive(),
    minimumCents: Cents.nullable().default(null),
    standsAlone: z.boolean().default(false),
    expiredYesterday: z.boolean().default(false),
    welcome: z.boolean().default(false),
    outcome,
});

const ExamplePoints = z.object({
    kind: z.literal(DiscountKind.Points),
    points: z.int().positive(),
    outcome,
});

export const ExampleDiscount = z.discriminatedUnion('kind', [
    ExampleCoupon,
    ExamplePoints,
]);
export type ExampleDiscount = z.infer<typeof ExampleDiscount>;

const DishChange = z.object({
    dish: z.enum(DishKey),
    offerCents: Cents.optional(),
    choicePrices: z
        .array(z.object({ choice: z.enum(ChoiceKey), priceCents: Cents }))
        .default([]),
    weightGrams: z.int().positive().optional(),
    orderTimePassed: z.boolean().default(false),
});

const PointsRules = z.object({
    earnRate: z.number().nonnegative().default(1),
    rounding: z.enum(PointsRounding).default(PointsRounding.Floor),
    pointValueHundredths: z.int().positive().default(500),
    minimumPoints: z.int().nonnegative().default(50),
    maximumKind: z.enum(PointsMaximum).default(PointsMaximum.None),
    maximumValue: z.int().nonnegative().default(0),
});

const Person = z.object({ email: z.string(), phone: z.string() });

const columns = {
    grossCents: SignedCents,
    packageCents: SignedCents.default(0),
    couponCents: SignedCents.default(0),
    pointsCents: SignedCents.default(0),
    netCents: SignedCents,
    vatCents: SignedCents,
};

const ExpectedColumns = z.object(columns);
export type ExpectedColumns = z.infer<typeof ExpectedColumns>;

const VatAmount = z.object({ vatRate: VatRate, vatCents: SignedCents });
export type VatAmount = z.infer<typeof VatAmount>;

const ExpectedAmounts = z.object({
    lines: z.array(ExpectedColumns),
    coupons: z.array(z.object({ code: z.string(), cents: Cents })).default([]),
    packageSavingsCents: z.array(Cents).default([]),
    vat: z.array(VatAmount),
    goodsCents: Cents,
    pointsCents: Cents.default(0),
    pointsSpent: z.int().nonnegative().default(0),
    depositCents: Cents.default(0),
    totalCents: Cents,
    pointsEarned: z.int().nonnegative(),
});
export type ExpectedAmounts = z.infer<typeof ExpectedAmounts>;

const basket = {
    items: z.array(ExampleItem),
    dishChanges: z.array(DishChange).default([]),
    discounts: z.array(ExampleDiscount).default([]),
    points: PointsRules.prefault({}),
    depositMode: z.enum(DepositMode).default(DepositMode.Off),
};

const Basket = z.object(basket);
export type Basket = z.infer<typeof Basket>;

const head = {
    number: z.int().min(1).max(114),
    proves: z.string().min(1),
    steps: z.array(z.string().min(1)).min(1),
};

export const ExampleCart = z.object({
    ...head,
    ...basket,
    onlyNew: z.literal(false).default(false),
    removed: z.array(ExampleLine).default([]),
    person: Person.nullable().default(null),
    earlierOrder: Person.nullable().default(null),
    refused: z
        .object({
            code: z.enum(ProblemCode),
            items: z.array(ExampleItem).default([]),
        })
        .nullable()
        .default(null),
    difference: z
        .object({ reason: z.string().min(1), todayVat: z.array(VatAmount) })
        .nullable()
        .default(null),
    expected: ExpectedAmounts,
});
export type ExampleCart = z.infer<typeof ExampleCart>;

const ExpectedRow = z.object({
    kind: z.enum(AmountRowKind),
    part: z.enum(AmountPart),
    vatRate: VatRate,
    ...columns,
});
export type ExpectedRow = z.infer<typeof ExpectedRow>;

const lineNumber = z.int().nonnegative();

const ExampleRefund = z.object({
    ...head,
    kind: z.literal(ExampleKind.Refund),
    onlyNew: z.literal(true),
    order: z.int().positive(),
    after: z.array(z.int().positive()).default([]),
    pickedUp: z.boolean(),
    target: z.discriminatedUnion('what', [
        z.object({
            what: z.literal(RefundWhat.Lines),
            lines: z.array(z.object({ line: lineNumber, pieces: Pieces })),
        }),
        z.object({ what: z.literal(RefundWhat.Amount), amountCents: Cents }),
        z.object({ what: z.literal(RefundWhat.All) }),
    ]),
    expected: z.object({
        lines: z.array(z.object({ line: lineNumber, ...columns })),
        rows: z.array(ExpectedRow),
        pointsTakenOff: z.int().nonnegative(),
        pointsGivenBack: z.int().nonnegative(),
    }),
});
export type ExampleRefund = z.infer<typeof ExampleRefund>;

const ExampleChange = z.object({
    ...head,
    kind: z.literal(ExampleKind.Change),
    onlyNew: z.literal(true),
    order: z.int().positive(),
    after: z.array(z.int().positive()).default([]),
    items: z.array(ExampleItem),
    expected: z.object({
        amounts: ExpectedAmounts,
        rows: z.array(ExpectedRow),
        differenceCents: SignedCents,
    }),
});
export type ExampleChange = z.infer<typeof ExampleChange>;

const ExampleVatDay = z.object({
    ...head,
    kind: z.literal(ExampleKind.VatDay),
    onlyNew: z.literal(true),
    items: z.array(ExampleItem),
    orderDay: Day,
    pickupDay: Day,
    lowRates: z.array(z.object({ from: Day, vatRate: VatRate })),
    expected: z.array(
        z.object({
            vatDay: z.enum(VatDay),
            taxDay: Day,
            vatRate: VatRate,
            amounts: ExpectedAmounts,
            rows: z.array(ExpectedRow),
        }),
    ),
});
export type ExampleVatDay = z.infer<typeof ExampleVatDay>;

const ExampleOrder = z.discriminatedUnion('kind', [
    ExampleRefund,
    ExampleChange,
    ExampleVatDay,
]);
export type ExampleOrder = z.infer<typeof ExampleOrder>;

export function exampleCarts(
    carts: z.input<typeof ExampleCart>[],
): ExampleCart[] {
    return z.array(ExampleCart).parse(carts);
}

export function exampleOrders(
    orders: z.input<typeof ExampleOrder>[],
): ExampleOrder[] {
    return z.array(ExampleOrder).parse(orders);
}
