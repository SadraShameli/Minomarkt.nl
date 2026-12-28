import { calculateAmounts } from '@minomarkt/money';
import type { CartLine, CartView } from '@minomarkt/shared/shapes/cart';
import {
    DepositMode,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { describe, expect, it } from 'vitest';

import type { CartWish } from '~/features/cart/cart-wishes';
import {
    type PendingWish,
    provisionalCart,
} from '~/features/cart/provisional-cart';
import { WishKind } from '~/features/cart/wish-kind';

import { sampleLine, samplePackage } from './sample-cart';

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

function pending(
    wish: CartWish,
    seen: PendingWish['seen'] = null,
): PendingWish[] {
    return [{ seen, wish }];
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
        const after = provisionalCart(kept, pending(MORE));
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
        const after = provisionalCart(kept, off);
        expect(after.cart?.coupons).toEqual([]);
        expect(after.cart?.amounts).toEqual(cartOf(LINES).amounts);
        expect(after.knowsTotal).toBe(true);

        const welcome = { applied: false, remembered: true };
        expect(provisionalCart({ ...kept, welcome }, off).knowsTotal).toBe(
            false,
        );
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
                seen,
            ),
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
        );
        expect(after).toEqual({
            addedPieces: 2,
            cart: null,
            knowsGoods: false,
            knowsTotal: false,
        });
    });

    it('changes nothing for a coupon that is on its way', () => {
        const kept = cartOf(LINES);
        const after = provisionalCart(
            kept,
            pending({ code: 'ZOMER', kind: WishKind.AddCoupon }),
        );
        expect(after.cart).toBe(kept);
        expect(after.knowsGoods).toBe(true);
        expect(after.knowsTotal).toBe(false);
    });
});
