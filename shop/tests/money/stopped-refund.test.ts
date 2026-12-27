import {
    ContainerRegistrationKeys,
    Modules,
    OrderChangeType,
} from '@medusajs/framework/utils';
import { dayOf } from '@minomarkt/shared/dates';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { startPreparing } from '@minomarkt/medusa/src/workflows/orders/start-preparing';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { refundByHand } from '@minomarkt/medusa/src/workflows/refunds/refund-by-hand';
import { askedBy } from '../integration/money/invented-order.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, TestDish } from './shop.ts';
import { letTimePass, readRefunds } from './watch.ts';

const PART_CENTS = 300;

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let dish: TestDish;

async function refundedInCash(): Promise<string> {
    const { orderId } = await shop.order(
        { dishes: [{ dishId: dish.id }] },
        WayToPay.Cash,
    );
    for (const step of [startPreparing, makeReady]) {
        await step(shop.scope).run({ input: { ...askedBy(owner), orderId } });
    }
    await handOver(shop.scope, { ...askedBy(owner), orderId });
    expect(await shop.readState(orderId)).toBe(OrderState.PickedUp);
    await refundByHand(shop.scope, {
        ...askedBy(owner),
        amountCents: PART_CENTS,
        day: dayOf(new Date()),
        orderId,
        reason: 'Verzonnen',
        triesAgain: null,
    });
    return orderId;
}

async function requireRefund(orderId: string) {
    const [refund] = await readRefunds(shop, orderId);
    if (!refund) {
        throw new Error(`Order ${orderId} has no refund.`);
    }
    return refund;
}

async function readCredits(orderId: string) {
    const { data } = await shop.scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_change',
            fields: ['id'],
            filters: {
                change_type: OrderChangeType.CREDIT_LINE,
                order_id: orderId,
                status: ['pending', 'requested'],
            },
        });
    return data;
}

async function runJobTwice(orderId: string): Promise<void> {
    for (let turn = 0; turn < 2; turn += 1) {
        await letTimePass(shop, orderId, 2);
        await syncPayments(shop.scope);
    }
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    dish = await shop.newDish({ priceCents: 1950 });
});

afterEach(() => vi.restoreAllMocks());

afterAll(() => shop.stop());

describe('a refund by hand that stops halfway at Medusa', () => {
    it('throws a half made credit line away', async () => {
        vi.spyOn(
            shop.scope.resolve(Modules.PAYMENT),
            'refundPayment',
        ).mockRejectedValueOnce(new Error('stopped'));
        const orderId = await refundedInCash();
        expect((await requireRefund(orderId)).refund_id).toBeNull();
        await shop.scope.resolve(Modules.ORDER).createOrderChange({
            change_type: OrderChangeType.CREDIT_LINE,
            order_id: orderId,
        });
        expect(await readCredits(orderId)).toHaveLength(1);
        await runJobTwice(orderId);
        expect(await readCredits(orderId)).toHaveLength(0);
        expect((await requireRefund(orderId)).refund_id).not.toBeNull();
        await shop.checkMoney(orderId);
    });
});
