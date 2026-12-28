import type { CartView } from '@minomarkt/shared/shapes/cart';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CartEvent, CartWish } from '~/features/cart/cart-wishes';
import {
    measureCartEvent,
    measureCartPage,
} from '~/features/cart/measure-cart';
import type * as Measuring from '~/features/measuring';
import type * as Items from '~/features/measuring/items';

import { EXAMPLE_CART } from '../checkout/example-cart';
import { sampleLine, samplePackage } from './sample-cart';

const { measuring } = vi.hoisted(() => ({
    measuring: {
        measureAddToCart: vi.fn<typeof Measuring.measureAddToCart>(),
        measureCouponApplied: vi.fn(),
        measureCouponRejected: vi.fn(),
        measureOrderedAgain: vi.fn(),
        measureRemoveFromCart: vi.fn<typeof Measuring.measureRemoveFromCart>(),
        measureViewCart: vi.fn(),
    },
}));

vi.mock('~/features/measuring', async () => ({
    ...measuring,
    cartItems: (
        await vi.importActual<typeof Items>('~/features/measuring/items')
    ).cartItems,
}));

const REFUSED = { code: 'busy', values: {} } as const;

function cart(changes: Partial<CartView> = {}): CartView {
    return { ...EXAMPLE_CART, ...changes };
}

function withPieces(...pieces: number[]): CartView {
    return cart({
        lines: pieces.map((amount, place) =>
            sampleLine(`line_${place}`, { pieces: amount }),
        ),
    });
}

function change(
    wish: CartWish,
    before: CartView | null,
    after: CartView | null,
    problem: CartEvent['problem'] = null,
) {
    measureCartEvent({ after, before, problem, wish });
    const quantitiesOf = (measure: typeof measuring.measureAddToCart) =>
        (measure.mock.lastCall?.[0] ?? []).map(({ googleId, quantity }) => [
            googleId,
            quantity,
        ]);
    return {
        added: quantitiesOf(measuring.measureAddToCart),
        removed: quantitiesOf(measuring.measureRemoveFromCart),
    };
}

const amount = (pieces: number): CartWish => ({
    change: { lineId: 'line_0', pieces },
    kind: 'change_line',
});

afterEach(() => {
    vi.clearAllMocks();
});

describe('measuring the cart', () => {
    it('counts only the difference', () => {
        expect(change(amount(5), withPieces(2), withPieces(5))).toEqual({
            added: [['11', 3]],
            removed: [],
        });
        expect(change(amount(1), withPieces(5), withPieces(1))).toEqual({
            added: [],
            removed: [['11', 4]],
        });
    });

    it('counts nothing when two lines become one', () => {
        expect(change(amount(3), withPieces(1, 2), withPieces(3))).toEqual({
            added: [],
            removed: [],
        });
    });

    it('counts an undo as adding', () => {
        expect(
            change(
                { kind: 'restore', removedKey: 'line_0' },
                null,
                withPieces(2),
            ).added,
        ).toEqual([['11', 2]]);
    });

    it('counts a package as one item with its own id', () => {
        const filled = cart({
            packages: [samplePackage('copy', ['one', 'two'])],
        });
        expect(
            change(
                { kind: 'remove_package', packageKey: 'copy' },
                filled,
                cart(),
            ).removed,
        ).toEqual([['bundle_21', 1]]);
    });

    it('counts nothing after a refusal or when the cart was opened', () => {
        change(amount(5), withPieces(2), withPieces(5), REFUSED);
        change({ kind: 'open_order' }, withPieces(2), withPieces(5));
        expect(measuring.measureAddToCart).not.toHaveBeenCalled();
    });

    it.each<[CartWish]>([
        [{ code: 'ZOMER10', kind: 'add_coupon' }],
        [{ kind: 'set_points', points: 80 }],
    ])('tells whether a discount was accepted: %o', (wish) => {
        change(wish, cart(), cart());
        expect(measuring.measureCouponApplied).toHaveBeenCalledOnce();
        change(wish, cart(), cart(), REFUSED);
        expect(measuring.measureCouponRejected).toHaveBeenCalledOnce();
    });

    it('says nothing when a discount is taken off', () => {
        change({ kind: 'set_points', points: 0 }, cart(), cart());
        change({ code: 'ZOMER10', kind: 'remove_coupon' }, cart(), cart());
        expect(measuring.measureCouponApplied).not.toHaveBeenCalled();
    });

    it('counts what was ordered again only on a page that may', () => {
        const filled = withPieces(1);
        const added = [{ id: 'one', pieces: 1 }];
        window.history.replaceState(
            null,
            '',
            '/afrekenen/bestelling-ontvangen/1042/?code=test',
        );
        measureCartEvent({
            after: filled,
            before: cart(),
            problem: null,
            told: { added, messages: [] },
            wish: {
                fromLink: false,
                key: 'key',
                kind: 'order_again',
                order: { key: null, number: '1042' },
            },
        });
        expect(measuring.measureOrderedAgain).not.toHaveBeenCalled();
        window.history.replaceState(null, '', '/winkelmandje/');
        measureCartPage(filled);
        expect(measuring.measureViewCart).toHaveBeenCalledWith(filled);
        expect(measuring.measureOrderedAgain).toHaveBeenCalledExactlyOnceWith(
            filled,
            added,
        );
    });
});
