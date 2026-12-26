import { describe, expect, it } from 'vitest';

import { CouponState } from '../../../../src/workflows/customers/coupon-state.ts';
import {
    couponState,
} from '../../../../src/workflows/customers/read/coupons.ts';

const NOW = new Date('2027-01-09T12:00:00Z');
const BEFORE = new Date('2027-01-08T23:00:00Z');
const AFTER = new Date('2027-01-10T23:00:00Z');

const CONDITIONS = {
    allowedEmails: [],
    maximumCents: null,
    maximumPieces: null,
    minimumCents: null,
    notCategoryIds: [],
    notDishIds: [],
    notWithOffers: false,
    onlyCategoryIds: [],
    onlyDishIds: [],
    standsAlone: false,
    timesInTotal: 5,
    timesPerPerson: null,
};

const COUPON = {
    conditions: CONDITIONS,
    endsAt: AFTER,
    isOn: true,
    startsAt: BEFORE,
};

describe('couponState', () => {
    it.each([
        [CouponState.Active, {}, 4],
        [CouponState.Active, { endsAt: null, startsAt: null }, 0],
        [CouponState.Planned, { startsAt: AFTER }, 0],
        [CouponState.Expired, { endsAt: BEFORE }, 5],
        [CouponState.Expired, { endsAt: NOW }, 0],
        [CouponState.LimitReached, {}, 5],
        [CouponState.Off, { isOn: false, startsAt: AFTER }, 5],
    ])('is %s with %j and used %i times', (state, changes, used) => {
        expect(couponState({ ...COUPON, ...changes }, used, NOW)).toBe(state);
    });
});
