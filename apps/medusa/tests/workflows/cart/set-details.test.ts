import { describe, expect, it } from 'vitest';

import { readProblem } from '~/lib/problem';
import { NEW_NOTES } from '~/workflows/cart/read-cart';
import { planDetails } from '~/workflows/cart/set-details';

import { cartWith, rowOf } from './shop-cart';

const NOW = new Date('2026-12-30T12:00:00.000Z');
const SATURDAY = { day: '2027-01-02', start: '17:00', end: '17:15' };

type Ordering = Parameters<typeof planDetails>[2];

const ORDERING: Ordering = {
    payMethods: ['ideal'],
    vatDay: 'order_day',
    waysToPay: ['online', 'cash'],
};
const BY_PICKUP_DAY: Ordering = { ...ORDERING, vatDay: 'pickup_day' };

const cart = cartWith([rowOf('soup')], {
    email: 'gast@example.test',
    phone: '0612345678',
});
const cartWithCoupon = {
    ...cart,
    notes: { ...NEW_NOTES, discountOrder: ['TIEN'] },
};

describe('the details of a cart', () => {
    it('change one by one and leave the rest alone', () => {
        expect(
            planDetails(cart, { firstName: 'Test' }, ORDERING, NOW),
        ).toMatchObject({
            contact: {
                shipping_address: { first_name: 'Test', id: 'address_1' },
            },
            notes: {},
            refresh: null,
        });
        expect(
            planDetails(
                cart,
                { method: null, note: 'Graag warm', way: 'cash' },
                ORDERING,
                NOW,
            ),
        ).toMatchObject({
            contact: {},
            notes: { method: null, note: 'Graag warm', way: 'cash' },
            refresh: null,
        });
    });

    it('remember that the shop filled in the time', () => {
        const details = { pickup: SATURDAY, pickupByShop: true };
        expect(planDetails(cart, details, ORDERING, NOW).notes).toEqual(
            details,
        );
    });

    it('take an emptied address away', () => {
        const { contact } = planDetails(cart, { email: '' }, ORDERING, NOW);
        expect(contact).toEqual({ email: null });
    });

    it.each([{ method: 'paypal' }, { way: 'cash' }] as const)(
        'refuse %j when that way is off',
        (details) => {
            const onlyIdeal: Ordering = { ...ORDERING, waysToPay: ['online'] };
            let problem = null;
            try {
                planDetails(cart, details, onlyIdeal, NOW);
            } catch (error) {
                problem = readProblem(error);
            }
            expect(problem?.code).toBe('payment_not_possible');
        },
    );
});

describe('calculating again', () => {
    it('makes new VAT lines when the pickup day counts and changes', () => {
        const refreshOf = (
            ordering: Ordering,
            day: string,
            chosen: typeof cart = cart,
        ) =>
            planDetails(chosen, { pickup: { ...SATURDAY, day } }, ordering, NOW)
                .refresh;
        expect(refreshOf(ORDERING, SATURDAY.day)).toBeNull();
        expect(refreshOf(BY_PICKUP_DAY, SATURDAY.day)).toEqual({
            newVat: true,
            promoCodes: null,
        });
        expect(refreshOf(BY_PICKUP_DAY, '2026-12-30')).toBeNull();
        expect(
            refreshOf(BY_PICKUP_DAY, SATURDAY.day, {
                ...cart,
                notes: { ...NEW_NOTES, pickup: SATURDAY },
            }),
        ).toBeNull();
    });

    it('asks the coupons again for another person', () => {
        const refreshOf = (details: { email?: string; phone?: string }) =>
            planDetails(cartWithCoupon, details, ORDERING, NOW).refresh;
        expect(refreshOf({ email: 'ander@example.test' })).toEqual({
            newVat: false,
            promoCodes: null,
        });
        expect(refreshOf({ phone: '0600000021' })).toEqual({
            newVat: false,
            promoCodes: null,
        });
        expect(refreshOf({ email: 'gast@example.test' })).toBeNull();
        expect(
            planDetails(cart, { email: '' }, ORDERING, NOW).refresh,
        ).toBeNull();
    });
});
