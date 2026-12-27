import { randomUUID } from 'node:crypto';

import { DiscountKind } from '@minomarkt/money';
import { CouponUseState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { COUPONS_MODULE } from '../../../apps/medusa/src/modules/coupons/index.ts';
import type { CouponsService } from '../../../apps/medusa/src/modules/coupons/service.ts';
import { CouponWork } from '../../../apps/medusa/src/workflows/customers/check-coupon-change.ts';
import { CouponInput } from '../../../apps/medusa/src/workflows/customers/coupon-input.ts';
import { CouponState } from '../../../apps/medusa/src/workflows/customers/coupon-state.ts';
import {
    CouponQuestion,
    readCoupon,
    readCoupons,
} from '../../../apps/medusa/src/workflows/customers/read/coupons.ts';
import { runSaveCoupon } from '../../../apps/medusa/src/workflows/customers/save-coupon.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeStaff } from './invented-owner.ts';
import { makeOrder } from './invented-people.ts';

const PHONE = '+31612345678';

let shop: StartedShop;
let coupons: CouponsService;
let couponId: string;

beforeAll(async () => {
    shop = await startShop();
    coupons = shop.scope.resolve<CouponsService>(COUPONS_MODULE);
    const { id } = await runSaveCoupon(
        shop.scope,
        { channel: Channel.Dashboard, person: await makeStaff(shop.scope) },
        {
            coupon: CouponInput.parse({
                code: 'VERZONNEN10',
                conditions: {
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
                    timesInTotal: 1,
                    timesPerPerson: 1,
                },
                discount: {
                    kind: DiscountKind.Percent,
                    percentHundredths: 1000,
                },
                endsOn: null,
                startsOn: null,
            }),
            promotionId: null,
            work: CouponWork.Make,
        },
    );
    couponId = id;
});

afterAll(() => shop?.stop());

describe('reading coupons', () => {
    it('scenario 7: shows who used it, and what was given back', async () => {
        const orderId = await makeOrder(shop.scope, { phone: PHONE });
        const { phoneKey } = personKeys({ phone: PHONE });
        await coupons.createCouponUses([
            {
                order_id: `order_${randomUUID()}`,
                promotion_id: couponId,
                state: CouponUseState.GivenBack,
            },
            {
                order_id: orderId,
                phone_key: phoneKey,
                promotion_id: couponId,
                state: CouponUseState.Used,
            },
        ]);
        const opened = await readCoupon(shop.scope, couponId);
        expect(opened).toMatchObject({
            isUsed: true,
            state: CouponState.LimitReached,
            used: 1,
            usesTotal: 2,
        });
        expect(
            opened.uses.find(({ order }) => order?.id === orderId)?.state,
        ).toBe(CouponUseState.Used);
        const person = { customerId: null, ...personKeys({ phone: PHONE }) };
        expect(await coupons.countUse(couponId, person)).toEqual({
            byPerson: 1,
            inTotal: 1,
        });
    });

    it('counts the uses of each coupon by itself', async () => {
        const other = `promo_${randomUUID()}`;
        const unused = `promo_${randomUUID()}`;
        await coupons.createCouponUses([
            { promotion_id: other, state: CouponUseState.Held },
            { promotion_id: other, state: CouponUseState.Used },
            { promotion_id: other, state: CouponUseState.GivenBack },
        ]);
        const counts = await coupons.countUses([other, unused]);
        expect([...counts]).toEqual([[other, 2]]);
        expect((await coupons.countUses([])).size).toBe(0);
    });

    it('finds by a part of the code and by state', async () => {
        const ask = async (question: Record<string, unknown>) =>
            (await readCoupons(shop.scope, CouponQuestion.parse(question)))
                .total;
        expect(await ask({ words: 'zonnen1' })).toBe(1);
        expect(await ask({ words: 'ANDERS' })).toBe(0);
        expect(await ask({ state: CouponState.LimitReached })).toBe(1);
        expect(await ask({ state: CouponState.Active })).toBe(0);
    });
});
