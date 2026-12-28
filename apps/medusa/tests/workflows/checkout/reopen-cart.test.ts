import {
    cartWith,
    rowOf,
} from '@minomarkt/medusa/tests/workflows/cart/shop-cart';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    OrderState,
    PaymentState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { type CartRow, NEW_NOTES } from '~/workflows/cart/read-cart';
import {
    isBeingPaid,
    movedLines,
    refilling,
    withLostNames,
    withoutRefill,
} from '~/workflows/checkout/reopen-cart';

const PICKUP = { day: '2027-01-09', end: '17:15', start: '17:00' };

function inPackage(key: string, itemId: string): CartRow['package'] {
    return {
        itemId,
        items: [{ dishId: 'grill', pieces: 1 }],
        key,
        name: 'Grillpakket',
        packageId: 'package_1',
        pieces: 1,
        price: { discountCents: 100, rule: PriceRule.FixedDiscount },
    };
}

const OLD = cartWith(
    [
        rowOf('soup', 2, { id: 'old_soup', position: 0 }),
        rowOf('grill', 1, {
            id: 'old_grill',
            package: inPackage('copy_1', 'item_1'),
            position: 1,
        }),
    ],
    {
        email: 'sam@example.test',
        firstName: 'Sam',
        id: 'cart_old',
        notes: {
            ...NEW_NOTES,
            discountOrder: ['TIEN', 'points'],
            method: PayMethod.Ideal,
            note: 'Zonder ui',
            pickup: PICKUP,
            pointsWanted: 100,
            rememberedWelcome: true,
            way: WayToPay.Online,
        },
        phone: '0612345678',
    },
);

describe('a new cart for the dishes of an order', () => {
    const empty = cartWith([], { id: 'cart_new' });

    it('gets every line, the details and the time', () => {
        const { change, copies } = refilling(empty, OLD);
        expect(copies).toEqual([
            { lineId: 'old_soup', position: 0 },
            { lineId: 'old_grill', position: 1 },
        ]);
        expect(change).toMatchObject({
            cartId: 'cart_new',
            contact: {
                email: 'sam@example.test',
                shipping_address: { first_name: 'Sam', phone: '0612345678' },
            },
            notes: {
                method: PayMethod.Ideal,
                note: 'Zonder ui',
                pickup: PICKUP,
                pickupConfirmed: false,
                way: WayToPay.Online,
            },
            rewritten: [],
        });
    });

    it('waits with coupon, points and offer until they are free', () => {
        expect(refilling(empty, OLD).change.notes).toMatchObject({
            discountOrder: [],
            pointsWanted: 0,
            rememberedWelcome: false,
        });
    });
});

describe('a cart that has dishes already', () => {
    const present = cartWith(
        [
            rowOf('soup', 1, { id: 'own_soup', position: 0 }),
            rowOf('grill', 1, { id: 'own_grill', position: 4 }),
        ],
        {
            email: 'robin@example.test',
            firstName: 'Robin',
            id: 'cart_new',
            notes: { ...NEW_NOTES, discountOrder: ['EIGEN'] },
        },
    );

    it('adds up the same dish, and never one of a package', () => {
        const { change, copies } = refilling(present, OLD);
        expect(change.rewritten).toEqual([
            { data: { quantity: 3 }, lineId: 'own_soup' },
        ]);
        expect(copies).toEqual([{ lineId: 'old_grill', position: 6 }]);
    });

    it('keeps its own person and coupon', () => {
        const { contact, notes } = refilling(present, OLD).change;
        expect(contact).toEqual({
            shipping_address: { id: 'address_1', phone: '0612345678' },
        });
        expect(notes.discountOrder).toEqual(['EIGEN']);
    });
});

describe('an order that could not be closed after the refill', () => {
    const refill = { answer: 'cart_new', key: 'reopen-order_1' };
    const added = { answer: 'line_toast', key: 'added-by-another-tab' };
    const filled = cartWith(
        [
            rowOf('soup', 5, { id: 'new_soup', position: 0 }),
            rowOf('grill', 1, {
                id: 'new_grill',
                package: inPackage('copy_1', 'item_1'),
                position: 1,
            }),
            rowOf('toast', 1, { id: 'new_toast', position: 2 }),
        ],
        {
            id: 'cart_new',
            notes: { ...NEW_NOTES, handledActions: [refill, added] },
        },
    );
    const refilled = { before: NEW_NOTES, written: {} };

    it('takes back its own dishes and nothing of another tab', () => {
        expect(withoutRefill(filled, OLD, 'order_1', refilled)).toMatchObject({
            cartId: 'cart_new',
            notes: { handledActions: [added] },
            removedIds: ['new_grill'],
            rewritten: [{ data: { quantity: 3 }, lineId: 'new_soup' }],
        });
    });

    it('takes nothing back that was not put in', () => {
        expect(withoutRefill(filled, OLD, 'order_2', refilled)).toMatchObject({
            notes: {},
            removedIds: [],
            rewritten: [],
        });
    });

    it('gives back the own details, but not over a newer choice', () => {
        const before = {
            ...NEW_NOTES,
            method: null,
            note: 'Eigen wens',
            way: WayToPay.Cash,
        };
        const present = cartWith([], { id: 'cart_new', notes: before });
        const written = refilling(present, OLD).change.notes;
        const newer = { ...PICKUP, end: '18:15', start: '18:00' };
        const now = cartWith([], {
            id: 'cart_new',
            notes: {
                ...before,
                ...written,
                handledActions: [refill],
                pickup: newer,
            },
        });
        const { notes } = withoutRefill(now, OLD, 'order_1', {
            before,
            written,
        });
        expect(notes).toMatchObject({
            method: null,
            note: 'Eigen wens',
            way: WayToPay.Cash,
        });
        expect(notes).not.toHaveProperty('pickup');
    });
});

it('keeps the names of coupon and points that did not come along', () => {
    const old = cartWith([], {
        notes: {
            ...NEW_NOTES,
            discountOrder: ['TIEN', 'points'],
            pointsWanted: 100,
        },
    });
    expect(withLostNames(NEW_NOTES, old)).toEqual(['TIEN', 'points']);
    expect(
        withLostNames(
            {
                ...NEW_NOTES,
                discountOrder: ['points', 'TIEN'],
                pointsWanted: 100,
            },
            old,
        ),
    ).toEqual(['points', 'TIEN']);
});

it('names the new line of each old line', () => {
    const cart = cartWith([
        rowOf('grill', 1, { id: 'new_loose', position: 0 }),
        rowOf('grill', 1, {
            id: 'new_grill',
            package: inPackage('copy_1', 'item_1'),
            position: 1,
        }),
        rowOf('soup', 2, { id: 'new_soup', position: 2 }),
    ]);
    expect(movedLines(cart, OLD)).toEqual([
        { newLineId: 'new_soup', oldLineId: 'old_soup' },
        { newLineId: 'new_grill', oldLineId: 'old_grill' },
    ]);
    expect(movedLines({ lines: [] }, OLD)).toEqual([]);
});

describe('an order that is being paid', () => {
    const attempt = (state: PaymentState) => ({
        method: PayMethod.Ideal,
        payAddress: null,
        startedAt: '2027-01-09T16:00:00.000Z',
        state,
    });

    it.each([
        [PaymentState.Creating, true],
        [PaymentState.Open, true],
        [PaymentState.Failed, false],
        [PaymentState.Canceled, false],
        [PaymentState.Expired, false],
    ])('with an attempt that is %s: %s', (state, isPaid) => {
        expect(
            isBeingPaid({
                lastAttempt: attempt(state),
                state: OrderState.WaitingForPayment,
            }),
        ).toBe(isPaid);
    });

    it('is so before the first attempt was made', () => {
        const state = OrderState.WaitingForPayment;
        expect(isBeingPaid({ lastAttempt: null, state })).toBe(true);
    });

    it('is not so when its time is over', () => {
        expect(
            isBeingPaid({
                lastAttempt: attempt(PaymentState.Open),
                state: OrderState.PaymentExpired,
            }),
        ).toBe(false);
    });
});
