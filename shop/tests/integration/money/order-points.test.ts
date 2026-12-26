import { randomUUID } from 'node:crypto';

import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import {
    PointsCause,
    type PointsService,
} from '../../../apps/medusa/src/modules/points/service.ts';
import {
    type OrderPointsInput,
    settleOrderPoints,
} from '../../../apps/medusa/src/workflows/orders/order-points.ts';
import { type StartedShop, startShop } from '../start.ts';

interface SettleInput {
    readonly fails: boolean;
    readonly order: OrderPointsInput;
}

const SETTINGS = PointsSettings.parse({});

const CORRECTION = 5;

const maybeFail = createStep(
    'invented-fault',
    async (
        { fails, order: { customerId: owner, orderId } }: SettleInput,
        { container },
    ) => {
        if (fails && owner !== null) {
            const service = container.resolve<PointsService>(POINTS_MODULE);
            await service.add(container, {
                customerId: owner,
                key: randomUUID(),
                points: CORRECTION,
                reason: 'Verzonnen',
                person: 'user_invented',
                orderId,
                expiresAt: null,
            });
            throw new Error('Invented fault');
        }
        return new StepResponse(null);
    },
);

const settle = createWorkflow(
    'settle-invented-order-points',
    (input: WorkflowData<SettleInput>) => {
        const alerts = settleOrderPoints(input.order);
        maybeFail(input);
        return new WorkflowResponse(alerts);
    },
);

let shop: StartedShop;
let points: PointsService;
let order: OrderPointsInput;
let customerId: string;

async function run(
    changes: Partial<OrderPointsInput>,
    fails = false,
): Promise<AlertKind[]> {
    order = { ...order, ...changes };
    const { result } = await settle(shop.scope).run({
        input: { order, fails },
    });
    return result;
}

function add(amount: number): Promise<void> {
    return points.add(shop.scope, {
        customerId,
        key: randomUUID(),
        points: amount,
        reason: 'Verzonnen',
        person: 'user_invented',
        orderId: null,
        expiresAt: null,
    });
}

function rows() {
    return points.listPointsEntries(
        { order_id: order.orderId },
        { order: { created_at: 'ASC', id: 'ASC' } },
    );
}

const RECEIVED = { state: OrderState.Received, cause: PointsCause.Received };
const PICKED_UP = { state: OrderState.PickedUp, cause: PointsCause.PickedUp };
const STEP_BACK = { state: OrderState.Ready, cause: PointsCause.StepBack };
const NOT_PICKED_UP = {
    state: OrderState.NotPickedUp,
    cause: PointsCause.NotPickedUp,
};

beforeAll(async () => {
    shop = await startShop();
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
});

afterAll(() => shop.stop());

beforeEach(async () => {
    customerId = `cus_${randomUUID()}`;
    order = {
        ...RECEIVED,
        orderId: `order_${randomUUID()}`,
        orderNumber: '1001',
        customerId,
        isPaidOnline: false,
        totalCents: 2000,
        refundedCents: 0,
        depositCents: 0,
        pointsDiscountCents: 500,
        holdUntil: null,
        settings: SETTINGS,
    };
    await add(100);
});

describe('settleOrderPoints', () => {
    it('books received and picked up once, however often it runs', async () => {
        for (const step of [RECEIVED, RECEIVED, PICKED_UP, PICKED_UP]) {
            expect(await run(step)).toEqual([]);
        }
        expect(await points.readBalance(customerId)).toEqual({
            balance: 20,
            free: 20,
            pending: 0,
        });
        expect(await rows()).toHaveLength(3);
    });

    it('does nothing for a guest', async () => {
        expect(await run({ customerId: null })).toEqual([]);
        expect(await rows()).toEqual([]);
    });

    it('follows two refunds of a part and the failure of one', async () => {
        await run(PICKED_UP);
        const balances: number[] = [];
        for (const refundedCents of [500, 1500, 1000, 2000]) {
            await run({ cause: PointsCause.Refunded, refundedCents });
            balances.push((await points.readBalance(customerId)).balance);
        }
        expect(balances).toEqual([40, 80, 60, 100]);
    });

    it('scenario 3 of the customers: counts without deposit, and half after a refund', async () => {
        const paid = { depositCents: 30, isPaidOnline: true, totalCents: 2380 };
        await run({ ...paid, pointsDiscountCents: 0 });
        await run(PICKED_UP);
        expect((await points.readBalance(customerId)).balance).toBe(123);
        await run({ cause: PointsCause.Refunded, refundedCents: 1190 });
        expect((await points.readBalance(customerId)).balance).toBe(112);
    });

    it('can be put back a step twice', async () => {
        await run(RECEIVED);
        for (let round = 0; round < 2; round += 1) {
            await run(PICKED_UP);
            expect((await points.readBalance(customerId)).balance).toBe(20);
            await run(STEP_BACK);
            expect(await points.readBalance(customerId)).toEqual({
                balance: 0,
                free: 0,
                pending: 20,
            });
        }
    });

    it('takes points again, as far as they are there', async () => {
        await run(RECEIVED);
        await run(NOT_PICKED_UP);
        expect((await points.readBalance(customerId)).balance).toBe(100);
        await add(-70);
        expect(await run(PICKED_UP)).toEqual([AlertKind.PointsShort]);
        expect((await points.readBalance(customerId)).balance).toBe(0);
    });

    it('goes below zero only for a late payment', async () => {
        await add(-70);
        const alerts = await run({
            ...RECEIVED,
            cause: PointsCause.LatePayment,
        });
        expect(alerts).toEqual([
            AlertKind.PointsShort,
            AlertKind.PointsNegative,
        ]);
        expect((await points.readBalance(customerId)).balance).toBe(-70);
    });

    it('changes only the hold while the order waits', async () => {
        const waiting = {
            state: OrderState.WaitingForPayment,
            cause: PointsCause.OrderChanged,
            holdUntil: new Date('2099-01-01T12:00:00Z'),
        };
        await run(waiting);
        await run({ ...waiting, pointsDiscountCents: 300 });
        expect(await points.readBalance(customerId)).toEqual({
            balance: 100,
            free: 40,
            pending: 0,
        });
    });

    it('undoes only its own rows, and can run again', async () => {
        await run(RECEIVED);
        const before = await points.readBalance(customerId);
        const amount = (await rows()).length;
        await expect(run(PICKED_UP, true)).rejects.toThrow('Invented fault');
        expect(await points.readBalance(customerId)).toEqual({
            balance: before.balance + CORRECTION,
            free: before.free + CORRECTION,
            pending: before.pending,
        });
        expect(await rows()).toHaveLength(amount + 1);
        await run(PICKED_UP);
        expect((await points.readBalance(customerId)).balance).toBe(
            20 + CORRECTION,
        );
    });
});
