import { LimitName } from '@minomarkt/shared/limits';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it } from 'vitest';

import { findRule } from '../../../src/api/rules/index.ts';
import { Access } from '../../../src/api/rules/types.ts';

describe('the addresses of customers', () => {
    it.each([
        ['POST', '/admin/shop/people/find'],
        ['POST', '/admin/shop/people/export'],
        ['POST', '/admin/shop/people/erase'],
        ['GET', '/admin/shop/people/requests'],
        ['GET', '/admin/shop/points'],
        ['GET', '/admin/shop/reviews'],
    ])('are open to staff: %s %s', (method, address) => {
        expect(findRule(method, address)?.role).toBe(Access.Staff);
    });

    it.each([
        ['POST', '/admin/shop/customers/cus_1', StaffAction.CustomerCorrect],
        [
            'POST',
            '/admin/shop/customers/cus_1/password-link',
            StaffAction.CustomerCorrect,
        ],
        [
            'DELETE',
            '/admin/shop/customers/cus_1/addresses/cuaddr_1',
            StaffAction.CustomerCorrect,
        ],
        [
            'POST',
            '/admin/shop/customers/cus_1/orders',
            StaffAction.CustomerClaim,
        ],
        [
            'POST',
            '/admin/shop/customers/cus_1/points',
            StaffAction.PointsCorrect,
        ],
        ['POST', '/admin/shop/coupons', StaffAction.CouponMake],
        ['POST', '/admin/shop/coupons/promo_1/stop', StaffAction.CouponStop],
        ['DELETE', '/admin/shop/coupons/promo_1', StaffAction.CouponStop],
        ['POST', '/admin/promotions', StaffAction.CouponMake],
        ['POST', '/admin/promotions/promo_1', StaffAction.CouponMake],
        ['DELETE', '/admin/promotions/promo_1', StaffAction.CouponStop],
        ['POST', '/admin/shop/reviews/review_1', StaffAction.ReviewHandle],
    ])('belong to the owner: %s %s', (method, address, action) => {
        expect(findRule(method, address)).toMatchObject({
            action,
            role: Access.Owner,
        });
    });

    it.each([
        ['POST', '/admin/promotions/promo_1/rules/batch'],
        ['POST', '/admin/campaigns'],
        ['POST', '/admin/customers/cus_1'],
        ['GET', '/admin/shop/people/find'],
    ])('stay closed: %s %s', (method, address) => {
        expect(findRule(method, address)).toBeNull();
    });

    it('count a search as looking at personal data', () => {
        const rule = findRule('POST', '/admin/shop/people/find');
        expect(rule?.limit).toContain(LimitName.AdminPersonalData);
    });
});
