import { randomUUID } from 'node:crypto';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { AmountPart } from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import type { PointsService } from '../../../apps/medusa/src/modules/points/service.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { readPersonOrders } from '../../../apps/medusa/src/workflows/customers/read/person-orders.ts';
import { startClaiming } from '../../../apps/medusa/src/workflows/customers/start-claiming.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeStaff, problemOf, questionOf } from './invented-owner.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

let shop: StartedShop;
let owner: StaffPerson;
let customerId: string;
let orderId: string;

function start(
    body: { confirmation: string } | { order: string },
    person = owner,
) {
    return startClaiming(
        shop.scope,
        { channel: Channel.Dashboard, person },
        customerId,
        body,
    );
}

function newCustomer(): Promise<string> {
    return makeCustomer(shop.scope, {
        email: `${randomUUID()}@example.test`,
        first_name: 'Noor',
    });
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeStaff(shop.scope);
});

afterAll(() => shop?.stop());

beforeEach(async () => {
    customerId = await newCustomer();
    orderId = await makeOrder(shop.scope, { phone: '+31612345678' });
    await shop.scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .createOrderLineAmounts({
            amount: 1,
            coupon_cents: 0,
            gross_cents: 2300,
            line_item_id: `item_${randomUUID()}`,
            name: 'Verzonnen gerecht',
            net_cents: 2300,
            order_id: orderId,
            package_cents: 0,
            part: AmountPart.Goods,
            points_cents: 0,
            vat_cents: 190,
            vat_rate: 900,
        });
});

describe("putting a guest's order on an account", () => {
    it('scenario 18: shows the points first, and adds them once', async () => {
        const points = shop.scope.resolve<PointsService>(POINTS_MODULE);
        const { code, lines } = await questionOf(start({ order: orderId }));
        expect(lines[1]).toContain('23 punten');
        expect((await points.readBalance(customerId)).balance).toBe(0);
        await start({ confirmation: code });
        const { orders } = await readPersonOrders(shop.scope, customerId);
        expect(orders.map(({ id }) => id)).toEqual([orderId]);
        expect((await points.readBalance(customerId)).balance).toBe(23);
        expect((await problemOf(start({ order: orderId })))?.code).toBe(
            ProblemCode.AlreadyDone,
        );
        const logs = await shop.scope
            .resolve<StaffService>(STAFF_MODULE)
            .listActionLogs({
                action: StaffAction.CustomerClaim,
                result: ActionResult.Done,
                subject: customerId,
            });
        expect(logs).toHaveLength(1);
    });

    it('scenario 18: refuses staff, another account and an unknown number', async () => {
        const { code } = await questionOf(start({ order: orderId }));
        const member = await makeStaff(shop.scope, Role.Staff);
        expect(
            (await problemOf(start({ confirmation: code }, member)))?.code,
        ).toBe(ProblemCode.NotAllowed);
        expect(await problemOf(start({ order: '999999999' }))).toMatchObject({
            values: { fields: [{ field: 'order' }] },
        });
        const strange = await makeOrder(shop.scope, {
            customerId: await newCustomer(),
        });
        expect((await problemOf(start({ order: strange })))?.code).toBe(
            ProblemCode.NotPossibleNow,
        );
    });
});
