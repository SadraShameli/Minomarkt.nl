import type { CartNotes } from '@minomarkt/shared/shapes/cart';
import { describe, expect, it } from 'vitest';

import { joining, joinNotes } from '~/workflows/cart/join-carts';
import { NEW_NOTES } from '~/workflows/cart/read-cart';

import { cartWith, rowOf } from './shop-cart';

const REMOVED: CartNotes['removedLines'][number] = {
    coupons: [],
    key: 'line_old',
    lines: [
        {
            choices: [],
            dishId: 'beer',
            package: null,
            pieces: 1,
            position: 1,
        },
    ],
    position: 1,
    removedAt: '2027-01-09T12:00:00.000Z',
};
const PICKUP = { day: '2027-01-09', start: '17:00', end: '17:15' };

describe('the lines of two carts', () => {
    const account = cartWith(
        [
            rowOf('soup', 2, { id: 'own_soup', position: 0 }),
            rowOf('fries', 1, { id: 'own_fries', position: 3 }),
        ],
        { id: 'cart_account' },
    );
    const guest = cartWith(
        [
            rowOf('soup', 19, { id: 'guest_soup', position: 0 }),
            rowOf('grill', 1, { id: 'guest_grill', position: 2 }),
        ],
        {
            depositLine: {
                id: 'guest_deposit',
                name: 'Statiegeld',
                pieces: 1,
                unitPrice: 0.15,
            },
            firstName: 'Test',
            id: 'cart_guest',
            phone: '0612345678',
        },
    );

    it('remember which orders went back into one of them', () => {
        const refill = { answer: 'cart_guest', key: 'reopen-order_1' };
        const notes = {
            ...NEW_NOTES,
            handledActions: [refill, { answer: 'guest_soup', key: 'added' }],
        };
        expect(
            joining(account, { ...guest, notes }).notes.handledActions,
        ).toEqual([{ answer: 'cart_account', key: refill.key }]);
    });

    it('are added up or moved behind the others, above a limit too', () => {
        const change = joining(account, guest);
        expect(change).toMatchObject({
            answer: 'cart_account',
            cartId: 'cart_account',
            emptiedCartId: 'cart_guest',
            removedIds: ['guest_deposit', 'guest_soup'],
        });
        expect(change.rewritten).toEqual([
            { data: { quantity: 21 }, lineId: 'own_soup' },
            {
                data: { cart_id: 'cart_account', metadata: { position: 6 } },
                lineId: 'guest_grill',
            },
        ]);
    });

    it('fill in only the details that the account has not', () => {
        expect(joining(account, guest).contact).toEqual({
            shipping_address: {
                first_name: 'Test',
                id: 'address_1',
                phone: '0612345678',
            },
        });
        const filled = { ...account, firstName: 'Ander', phone: '0600000021' };
        expect(joining(filled, guest).contact).toEqual({});
    });
});

describe('the notes of two carts', () => {
    it('count the coupon of the guest first', () => {
        const joined = joinNotes(
            { ...NEW_NOTES, discountOrder: ['KLANT', 'BEIDE'] },
            { ...NEW_NOTES, discountOrder: ['GAST', 'BEIDE'] },
            0,
        );
        expect(joined.discountOrder).toEqual(['GAST', 'BEIDE', 'KLANT']);
    });

    it('keep a chosen time above one that the shop filled in', () => {
        const other = { ...PICKUP, end: '20:15', start: '20:00' };
        const chosen: CartNotes = { ...NEW_NOTES, pickup: PICKUP };
        const filledIn: CartNotes = {
            ...NEW_NOTES,
            pickup: other,
            pickupByShop: true,
        };
        const own = { pickup: PICKUP, pickupByShop: false };
        expect(joinNotes(chosen, filledIn, 0)).toMatchObject(own);
        expect(joinNotes(filledIn, chosen, 0)).toMatchObject(own);
        expect(joinNotes(NEW_NOTES, filledIn, 0)).toMatchObject({
            pickup: other,
            pickupByShop: true,
        });
    });

    it('take what the guest chose last and keep the rest', () => {
        const account: CartNotes = {
            ...NEW_NOTES,
            method: 'ideal',
            note: 'Oud',
            pickup: PICKUP,
            pointsWanted: 60,
            way: 'online',
        };
        const guest: CartNotes = {
            ...NEW_NOTES,
            note: 'Nieuw',
            rememberedWelcome: true,
            way: 'cash',
        };
        expect(joinNotes(account, guest, 0)).toMatchObject({
            method: null,
            note: 'Nieuw',
            pickup: PICKUP,
            pointsWanted: 60,
            rememberedWelcome: true,
            way: 'cash',
        });
        expect(joinNotes(account, NEW_NOTES, 0)).toMatchObject({
            method: 'ideal',
            note: 'Oud',
            way: 'online',
        });
    });

    it('keep removed lines of both, each with a free place', () => {
        const { removedLines } = joinNotes(
            { ...NEW_NOTES, removedLines: [REMOVED] },
            { ...NEW_NOTES, removedLines: [{ ...REMOVED, key: 'guest' }] },
            4,
        );
        expect(
            removedLines.map(({ key, lines, position }) => [
                key,
                position,
                lines[0]?.position,
            ]),
        ).toEqual([
            ['line_old', 1, 1],
            ['guest', 5, 5],
        ]);
    });
});
