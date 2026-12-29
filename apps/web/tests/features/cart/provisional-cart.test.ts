import { calculateAmounts } from '@minomarkt/money';
import type { CartLine, CartView } from '@minomarkt/shared/shapes/cart';
import {
    DepositMode,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { describe, expect, it } from 'vitest';

import { type CartPress, PressKind } from '~/features/cart/cart-press';
import type { CartWish } from '~/features/cart/cart-wishes';
import {
    provisionalCart,
    type ProvisionalFacts,
} from '~/features/cart/provisional-cart';
import { WishKind } from '~/features/cart/wish-kind';
import type { SeenItem } from '~/features/menu';

import {
    sampleLine,
    samplePackage,
    sampleSeenDish,
    sampleSeenPackage,
} from './sample-cart';

const RATES: Readonly<Record<string, number>> = { ayran: 900, beer: 2100 };

const BEER = sampleLine('beer', {
    depositCents: 15,
    pieceCents: 370,
    totalCents: 370,
});

function ayran(pieces: number): CartLine {
    return sampleLine('ayran', {
        depositCents: 15 * pieces,
        pieceCents: 215,
        pieces,
        totalCents: 215 * pieces,
    });
}

const LINES = [ayran(2), BEER];
const THREE = [ayran(3), BEER];

function cartOf(
    lines: readonly CartLine[],
    depositMode: DepositMode = DepositMode.Included,
): CartView {
    return {
        ...EXAMPLE_CART,
        amounts: calculateAmounts({
            depositMode,
            discountsAsAdded: [],
            lines: lines.map((line) => ({
                choices: [],
                depositCents: 15,
                dishCents: line.pieceCents,
                dishId: line.dishId,
                lineId: line.id,
                packageKey: null,
                pieces: line.pieces,
                vatRate: RATES[line.id] ?? 0,
            })),
            packages: [],
            points: {
                earnRateTenths: 0,
                maximum: { kind: PointsMaximum.None },
                minimumPoints: 0,
                rounding: PointsRounding.Floor,
                valueHundredths: 0,
            },
        }),
        count: lines.reduce((sum, { pieces }) => sum + pieces, 0),
        lines: [...lines],
    };
}

const FACTS: ProvisionalFacts = {
    depositMode: DepositMode.Included,
    mayGetWelcome: false,
    mayHoldMore: false,
    realId: (id) => id,
    seenOf: ({ seen }) => seen,
    starts: new Map(),
};

function pending(wish: CartWish, seen: SeenItem | null = null): CartPress[] {
    return [{ ids: [], key: 'press', kind: PressKind.Wish, seen, wish }];
}

const MORE: CartWish = {
    change: { lineId: 'ayran', pieces: 3 },
    kind: WishKind.ChangeLine,
};

describe('the provisional cart', () => {
    it.each([DepositMode.Included, DepositMode.Separate])(
        'has the amounts of the server with deposit %s',
        (depositMode) => {
            const after = provisionalCart(
                cartOf(LINES, depositMode),
                pending(MORE),
                { ...FACTS, depositMode },
            );
            expect(after.cart?.lines).toEqual(THREE);
            expect(after.cart?.amounts).toEqual(
                cartOf(THREE, depositMode).amounts,
            );
            expect(after).toMatchObject({
                addedPieces: 1,
                knowsGoods: true,
                knowsTotal: true,
            });
        },
    );

    it('leaves out a line that is removed', () => {
        const after = provisionalCart(
            cartOf(LINES),
            pending({ kind: WishKind.RemoveLine, lineId: 'beer' }),
            FACTS,
        );
        expect(after.cart?.count).toBe(2);
        expect(after.cart?.amounts).toEqual(cartOf([ayran(2)]).amounts);
    });

    it('waits for the total next to a coupon, not for the goods', () => {
        const kept: CartView = {
            ...cartOf(LINES),
            coupons: [
                {
                    code: 'ZOMER',
                    pieces: null,
                    savingCents: 80,
                    welcome: false,
                },
            ],
        };
        const after = provisionalCart(kept, pending(MORE), FACTS);
        expect(after.knowsGoods).toBe(true);
        expect(after.knowsTotal).toBe(false);
        expect(after.cart?.amounts.goodsCents).toBe(1015);
        expect(after.cart?.amounts.total.netCents).toBe(
            kept.amounts.total.netCents,
        );
    });

    it('takes a coupon off with the whole total', () => {
        const kept: CartView = {
            ...cartOf(LINES),
            coupons: [
                {
                    code: 'ZOMER',
                    pieces: null,
                    savingCents: 80,
                    welcome: false,
                },
            ],
        };
        const off = pending({ code: 'zomer', kind: WishKind.RemoveCoupon });
        const after = provisionalCart(kept, off, FACTS);
        expect(after.cart?.coupons).toEqual([]);
        expect(after.cart?.amounts).toEqual(cartOf(LINES).amounts);
        expect(after.knowsTotal).toBe(true);

        const welcome = { applied: false, remembered: true };
        expect(
            provisionalCart({ ...kept, welcome }, off, FACTS).knowsTotal,
        ).toBe(false);
    });

    it('takes the points off at once', () => {
        const start = cartOf(LINES);
        const { amounts } = start;
        const kept: CartView = {
            ...start,
            amounts: {
                ...amounts,
                total: { ...amounts.total, pointsCents: 250 },
            },
        };
        const after = provisionalCart(
            kept,
            pending({ kind: WishKind.SetPoints, points: 0 }),
            FACTS,
        );
        expect(after.cart?.amounts).toEqual(amounts);
        expect(after.knowsTotal).toBe(true);
    });

    it('keeps the price per package while the amount changes', () => {
        const kept: CartView = {
            ...cartOf(LINES),
            packages: [samplePackage('copy', ['one', 'two'])],
        };
        const after = provisionalCart(
            kept,
            pending({
                change: { packageKey: 'copy', pieces: 3 },
                kind: WishKind.ChangePackage,
            }),
            FACTS,
        );
        expect(after.cart?.packages[0]).toMatchObject({
            pieces: 3,
            savingCents: 900,
            totalCents: 8100,
        });
        expect(after.addedPieces).toBe(2);
        expect(after.knowsTotal).toBe(false);
    });

    it('shows other choices with the price that the window showed', () => {
        const seen = {
            choices: [
                {
                    choiceId: 'large',
                    groupId: 'size',
                    groupTitle: 'Maat',
                    label: 'Groot',
                    priceCents: 100,
                },
            ],
            pieceCents: 315,
        };
        const after = provisionalCart(
            cartOf(LINES),
            pending(
                {
                    change: { choices: [], lineId: 'ayran', pieces: 2 },
                    kind: WishKind.ChangeLine,
                },
                { line: seen },
            ),
            FACTS,
        );
        expect(after.cart?.lines[0]).toMatchObject({
            ...seen,
            totalCents: 630,
        });
        expect(after.knowsTotal).toBe(true);
    });

    it('counts a new dish without knowing its price', () => {
        const after = provisionalCart(
            null,
            pending({
                kind: WishKind.AddDish,
                order: { choices: [], dishId: 'ayran', pieces: 2 },
            }),
            FACTS,
        );
        const cart: unknown = expect.objectContaining({ count: 2, lines: [] });
        expect(after).toEqual({
            addedPieces: 2,
            cart,
            knowsGoods: false,
            knowsTotal: false,
            knowsVat: false,
        });
    });

    it('changes nothing for a coupon that is on its way', () => {
        const kept = cartOf(LINES);
        const after = provisionalCart(
            kept,
            pending({ code: 'ZOMER', kind: WishKind.AddCoupon }),
            FACTS,
        );
        expect(after.cart).toBe(kept);
        expect(after.knowsGoods).toBe(true);
        expect(after.knowsTotal).toBe(false);
    });

    it('adds up a dish that is in the cart with the same choices', () => {
        const after = provisionalCart(
            cartOf(LINES),
            pending(
                {
                    kind: WishKind.AddDish,
                    order: { choices: [], dishId: 'kapsalon', pieces: 1 },
                },
                { dish: sampleSeenDish('kapsalon', { priceCents: 9999 }) },
            ),
            FACTS,
        );
        expect(after.cart?.lines).toEqual(THREE);
        expect(after.knowsVat).toBe(true);
    });

    it('knows the total of a new dish, but not its VAT', () => {
        const after = provisionalCart(
            cartOf(LINES),
            pending(
                {
                    kind: WishKind.AddDish,
                    order: { choices: [], dishId: 'soep', pieces: 2 },
                },
                { dish: sampleSeenDish('soep', { priceCents: 450 }) },
            ),
            FACTS,
        );
        expect(after.cart?.amounts.total.netCents).toBe(215 * 2 + 370 + 900);
        expect(after.cart?.amounts.rates).toEqual(cartOf(LINES).amounts.rates);
        expect(after).toMatchObject({ knowsTotal: true, knowsVat: false });
    });

    it('waits when the price is that of an older page', () => {
        const after = provisionalCart(
            null,
            pending(
                {
                    kind: WishKind.AddDish,
                    order: { choices: [], dishId: 'soep', pieces: 1 },
                },
                { dish: sampleSeenDish('soep', { isPriceOfNow: false }) },
            ),
            FACTS,
        );
        expect(after.cart?.lines).toHaveLength(1);
        expect(after).toMatchObject({ knowsGoods: false, knowsTotal: false });
    });

    it('is sure of nothing while an older cart may still come', () => {
        const wish: CartWish = {
            kind: WishKind.AddDish,
            order: { choices: [], dishId: 'soep', pieces: 1 },
        };
        const added = (facts: Partial<ProvisionalFacts>) =>
            provisionalCart(
                null,
                pending(wish, { dish: sampleSeenDish('soep') }),
                { ...FACTS, ...facts },
            );
        expect(added({ mayHoldMore: true })).toMatchObject({
            knowsGoods: false,
            knowsTotal: false,
        });
        expect(added({ mayGetWelcome: true })).toMatchObject({
            knowsGoods: true,
            knowsTotal: false,
        });
    });

    it('does not guess how a deposit is counted', () => {
        const soda = sampleSeenDish('soda', { depositCents: 15 });
        const wish: CartWish = {
            kind: WishKind.AddDish,
            order: { choices: [], dishId: 'soda', pieces: 1 },
        };
        const known = (depositMode: DepositMode | null) =>
            provisionalCart(null, pending(wish, { dish: soda }), {
                ...FACTS,
                depositMode,
            });
        expect(known(null).knowsTotal).toBe(false);
        expect(known(DepositMode.Separate).cart?.amounts.total.netCents).toBe(
            1015,
        );
        expect(known(DepositMode.Off).cart?.amounts.depositCents).toBe(0);
    });

    it('adds a package with what it saves', () => {
        const after = provisionalCart(
            null,
            pending(
                {
                    kind: WishKind.AddPackage,
                    order: {
                        items: [{ choices: [], itemId: 'item-one' }],
                        packageId: 'feest',
                        pieces: 2,
                    },
                },
                { offered: sampleSeenPackage('feest') },
            ),
            FACTS,
        );
        expect(after.cart?.packages[0]).toMatchObject({
            dishesCents: 6000,
            pieces: 2,
            savingCents: 600,
            totalCents: 5400,
        });
        expect(after).toMatchObject({ knowsGoods: true, knowsTotal: false });
    });

    it('shows the points at once that the shop offered to spend', () => {
        const kept: CartView = {
            ...cartOf(LINES),
            points: {
                balance: 120,
                earned: 8,
                earnedCents: 40,
                needed: 0,
                neededForCents: 250,
                signedIn: true,
                spendable: 100,
                spendableCents: 500,
                spent: 0,
            },
        };
        const spend = (points: number) =>
            provisionalCart(
                kept,
                pending({ kind: WishKind.SetPoints, points }),
                FACTS,
            );
        const after = spend(100);
        expect(after.cart?.amounts.total.pointsCents).toBe(500);
        expect(after.cart?.points?.spent).toBe(100);
        expect(after).toMatchObject({ knowsGoods: true, knowsTotal: false });
        expect(spend(60).cart).toBe(kept);
    });

    it('adds an order again, and joins what is in the cart already', () => {
        const wish: CartWish = {
            fromLink: false,
            key: 'key',
            kind: WishKind.OrderAgain,
            order: { key: null, number: '1042' },
        };
        const after = provisionalCart(
            cartOf(LINES),
            pending(wish, {
                again: [
                    { dish: sampleSeenDish('kapsalon'), pieces: 1 },
                    {
                        dish: sampleSeenDish('soep', { priceCents: 450 }),
                        pieces: 2,
                    },
                    { offered: sampleSeenPackage('feest'), pieces: 1 },
                ],
            }),
            FACTS,
        );
        expect(after.addedPieces).toBe(4);
        expect(after.cart?.lines.map(({ pieces }) => pieces)).toEqual([
            3, 1, 2,
        ]);
        expect(after.cart?.packages).toHaveLength(1);
        expect(after.knowsGoods).toBe(true);
        expect(
            provisionalCart(cartOf(LINES), pending(wish), FACTS).knowsGoods,
        ).toBe(false);
    });
});
