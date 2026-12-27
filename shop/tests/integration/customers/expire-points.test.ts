import { randomUUID } from 'node:crypto';

import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import {
    PointsCause,
    type PointsService,
} from '@minomarkt/medusa/src/modules/points/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { expireAllPoints } from '@minomarkt/medusa/src/workflows/customers/expire-points';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountPart,
    PointsExpiry,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subDays } from 'date-fns';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const DAYS = 365;

let shop: StartedShop;
let points: PointsService;
let customerId: string;

async function useExpiry(expiry: PointsExpiry): Promise<void> {
    const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
    await system.changeSetting({
        change: (stored) => ({ ...stored, expiry, expiryDays: DAYS }),
        encryptedKeys: {},
        group: SettingGroup.Points,
        person: 'staff_invented',
    });
    forgetSettings(SettingGroup.Points);
}

async function add(
    amount: number,
    madeAt: Date,
    changes: Record<string, unknown> = {},
): Promise<void> {
    const { id } = await points.createPointsEntries({
        cause: PointsCause.PickedUp,
        customer_id: customerId,
        key: randomUUID(),
        kind: amount > 0 ? PointsKind.Earned : PointsKind.Redeemed,
        points: amount,
        state: PointsState.Final,
        ...changes,
    });
    await shop.scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)('points_entry')
        .where({ id })
        .update({ created_at: madeAt });
}

function expired() {
    return points.listPointsEntries({
        customer_id: customerId,
        kind: PointsKind.Expired,
    });
}

beforeAll(async () => {
    shop = await startShop();
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
});

afterAll(() => shop?.stop());

beforeEach(async () => {
    customerId = await makeCustomer(shop.scope, {
        email: `${randomUUID()}@example.test`,
    });
});

describe('the night of points', () => {
    it('scenario 6: takes only the rest of the oldest points, once a night', async () => {
        await useExpiry(PointsExpiry.Rolling);
        const now = new Date();
        await add(100, subDays(now, 400), { expires_at: subDays(now, 35) });
        await add(40, subDays(now, 10), { expires_at: subDays(now, -355) });
        await add(-30, subDays(now, 5));
        await expireAllPoints(shop.scope, now);
        await expireAllPoints(shop.scope, now);
        expect((await expired()).map((entry) => entry.points)).toEqual([-70]);
        expect((await points.readBalance(customerId)).balance).toBe(40);
    });

    it('takes everything after a long time without a change', async () => {
        await useExpiry(PointsExpiry.Inactivity);
        await add(60, subDays(new Date(), DAYS + 1));
        await expireAllPoints(shop.scope);
        expect((await points.readBalance(customerId)).balance).toBe(0);
    });

    it('leaves a correction without a day alone', async () => {
        await useExpiry(PointsExpiry.Rolling);
        await add(60, subDays(new Date(), 900), { kind: PointsKind.Manual });
        await expireAllPoints(shop.scope);
        expect(await expired()).toEqual([]);
    });

    it('goes on after a customer that fails', async () => {
        await useExpiry(PointsExpiry.Rolling);
        const wrong = customerId;
        await add(80, subDays(new Date(), 3));
        await add(20, subDays(new Date(), 2), { kind: PointsKind.Redeemed });
        customerId = await makeCustomer(shop.scope, {
            email: `${randomUUID()}@example.test`,
        });
        await add(50, subDays(new Date(), 400), {
            expires_at: subDays(new Date(), 1),
        });
        const night = await expireAllPoints(shop.scope);
        expect(night.customersFailed).toBeGreaterThan(0);
        expect(await expired()).toHaveLength(1);
        expect(
            await shop.scope
                .resolve<SystemService>(SYSTEM_MODULE)
                .listMessages({
                    kind: AlertKind.PointsFailed,
                    place: 'dashboard',
                    subject: `customer:${wrong}`,
                }),
        ).toHaveLength(1);
        expect((await points.readBalance(wrong)).balance).toBe(100);
        await points.deletePointsEntries(
            (await points.listPointsEntries({ customer_id: wrong })).map(
                ({ id }) => id,
            ),
        );
    });

    it('expires nothing with "never", and still repairs an order', async () => {
        await useExpiry(PointsExpiry.Never);
        await add(60, subDays(new Date(), 900), {
            expires_at: subDays(new Date(), 500),
        });
        const orderId = await makeOrder(shop.scope, { customerId });
        await shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .createOrderLineAmounts({
                amount: 1,
                coupon_cents: 0,
                gross_cents: 1000,
                line_item_id: `item_${randomUUID()}`,
                name: 'Verzonnen gerecht',
                net_cents: 1000,
                order_id: orderId,
                package_cents: 0,
                part: AmountPart.Goods,
                points_cents: 0,
                vat_cents: 83,
                vat_rate: 900,
            });
        const night = await expireAllPoints(shop.scope);
        expect(night.customers).toBe(0);
        expect(await expired()).toEqual([]);
        expect((await points.readBalance(customerId)).balance).toBe(70);
    });
});
