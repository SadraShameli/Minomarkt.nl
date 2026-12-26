import type { AmountsInput, AmountsLine } from '../src/calculate-amounts.ts';
import type { Discount } from '../src/discounts.ts';
import type { PackageCopy } from '../src/packages.ts';
import type { PointsRules } from '../src/points.ts';
import { type Random, times } from './random.ts';

export const RULES: PointsRules = {
    earnRateTenths: 10,
    rounding: 'floor',
    valueHundredths: 500,
    minimumPoints: 50,
    maximum: { kind: 'none' },
};

const DISHES = {
    grill: { dishCents: 1245, vatRate: 900 },
    toast: { dishCents: 795, vatRate: 900 },
    soup: { dishCents: 550, vatRate: 900 },
    fries: { dishCents: 333, vatRate: 900 },
    mint: { dishCents: 295, vatRate: 900 },
    beer: { dishCents: 370, vatRate: 2100 },
    wine: { dishCents: 1899, vatRate: 2100 },
    gift: { dishCents: 0, vatRate: 900 },
} as const;

type DishName = keyof typeof DISHES;

export function order(
    dishId: DishName,
    pieces = 1,
    changes: Partial<AmountsLine> = {},
): AmountsLine {
    return {
        lineId: dishId,
        dishId,
        pieces,
        ...DISHES[dishId],
        choices: [],
        depositCents: 0,
        packageKey: null,
        ...changes,
    };
}

export function cart(
    lines: AmountsLine[],
    changes: Partial<AmountsInput> = {},
): AmountsInput {
    return {
        lines,
        packages: [],
        discountsAsAdded: [],
        points: RULES,
        depositMode: 'off',
        ...changes,
    };
}

export function percentOff(
    percentHundredths: number,
    lines: readonly AmountsLine[],
    code = 'percent',
): Discount {
    return {
        code,
        kind: 'percent',
        percentHundredths,
        lineIds: lines.map(({ lineId }) => lineId),
        maximumPieces: null,
    };
}

export function amountOff(amountCents: number, code = 'amount'): Discount {
    return { code, kind: 'fixed', amountCents };
}

export function pointsOff(points: number, isOnOrder = false) {
    return { kind: 'points', points, isOnOrder } as const;
}

export function firstPackage(key = 'p1') {
    const lines = [
        order('grill', 1, { lineId: `${key}-grill`, packageKey: key }),
        order('toast', 1, { lineId: `${key}-toast`, packageKey: key }),
        order('mint', 2, { lineId: `${key}-mint`, packageKey: key }),
    ];
    const copy: PackageCopy = {
        key,
        price: { rule: 'percent', percentHundredths: 1000 },
        items: [
            { dishId: 'grill', pieces: 1 },
            { dishId: 'toast', pieces: 1 },
            { dishId: 'mint', pieces: 2 },
        ],
    };
    return { lines, copy };
}

export function secondPackage(key = 'p2') {
    const lines = [
        order('soup', 2, { lineId: `${key}-soup`, packageKey: key }),
        order('beer', 1, { lineId: `${key}-beer`, packageKey: key }),
    ];
    const copy: PackageCopy = {
        key,
        price: { rule: 'fixed_discount', discountCents: 900 },
        items: [
            { dishId: 'soup', pieces: 2 },
            { dishId: 'beer', pieces: 1 },
        ],
    };
    return { lines, copy };
}

export function randomCart(random: Random): AmountsInput {
    const names = Object.keys(DISHES) as DishName[];
    const loose = times(random(1, 4), (index) =>
        order(names[random(0, names.length - 1)] ?? 'soup', random(1, 5), {
            lineId: `loose-${index}`,
            choices: random(0, 1) === 0 ? [] : [{ priceCents: random(1, 200) }],
            depositCents: random(0, 2) === 0 ? 15 : 0,
        }),
    );
    const made = [
        ...(random(0, 1) === 0 ? [firstPackage()] : []),
        ...(random(0, 1) === 0 ? [secondPackage()] : []),
    ];
    const lines = [...made.flatMap((one) => one.lines), ...loose];
    const discounts = [
        percentOff(random(1, 100) * 100, lines),
        amountOff(random(1, 6_000)),
        pointsOff(random(50, 600)),
        {
            code: 'per-product',
            kind: 'per_product',
            amountCents: random(1, 400),
            lineIds: lines.map(({ lineId }) => lineId),
            maximumPieces: random(0, 1) === 0 ? null : random(1, 6),
        } satisfies Discount,
    ].filter(() => random(0, 1) === 0);

    return cart(lines, {
        packages: made.map(({ copy }) => copy),
        discountsAsAdded: discounts,
        depositMode:
            (['off', 'separate', 'included'] as const)[random(0, 2)] ?? 'off',
    });
}
