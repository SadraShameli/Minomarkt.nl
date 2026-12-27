import {
    ContainerRegistrationKeys,
    Modules,
    OrderChangeType,
} from '@medusajs/framework/utils';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { startPreparing } from '@minomarkt/medusa/src/workflows/orders/start-preparing';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { refundByHand } from '@minomarkt/medusa/src/workflows/refunds/refund-by-hand';
import { writeRefundTransaction } from '@minomarkt/medusa/src/workflows/refunds/send-refund';
import { roundToCents } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import {
    CancelCause,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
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

import { askedBy } from '../integration/money/invented-order.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, TestDish } from './shop.ts';
import { waitFor } from './together.ts';
import { letTimePass, readRefunds } from './watch.ts';

const DISH_CENTS = 1950;
const PART_CENTS = 300;

const writeAgain = createWorkflow(
    'stopped-refund-write-again',
    (input: WorkflowData<{ orderId: string; refundId: string }>) => {
        writeRefundTransaction({
            orderId: input.orderId,
            refundId: input.refundId,
        });
        return new WorkflowResponse(input.refundId);
    },
);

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

function readTransactions(orderId: string) {
    return shop.scope
        .resolve(Modules.ORDER)
        .listOrderTransactions({ order_id: orderId, reference: 'refund' });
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
    const credits: unknown[] = data;
    return credits;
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
    dish = await shop.newDish({ priceCents: DISH_CENTS });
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

    it('writes the transaction that Medusa missed, once', async () => {
        const orderId = await refundedInCash();
        const [transaction] = await readTransactions(orderId);
        const { id } = await requireRefund(orderId);
        await shop.scope
            .resolve(Modules.ORDER)
            .deleteOrderTransactions([transaction?.id ?? '']);
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .updateRefundRecords({ id, refund_id: null });
        expect(await readTransactions(orderId)).toHaveLength(0);
        await runJobTwice(orderId);
        const after = await readTransactions(orderId);
        expect(after).toHaveLength(1);
        expect(after[0]?.reference_id).toBe(transaction?.reference_id);
        expect(roundToCents(String(after[0]?.amount))).toBe(-PART_CENTS);
        await shop.checkMoney(orderId);
    });
});

describe('a refund at Mollie that stops after Medusa made it', () => {
    it('writes the transaction that Medusa missed, once', async () => {
        const { orderId } = await shop.paidOrder({
            dishes: [{ dishId: dish.id }],
        });
        await waitFor(
            'The received order',
            () => shop.readState(orderId),
            (state) => state === OrderState.Received,
        );
        await startCancel(shop.scope, {
            ...askedBy(owner),
            cause: CancelCause.Staff,
            orderId,
            reason: '',
        });
        const [transaction] = await readTransactions(orderId);
        const { id } = await requireRefund(orderId);
        await shop.scope
            .resolve(Modules.ORDER)
            .deleteOrderTransactions([transaction?.id ?? '']);
        await writeAgain(shop.scope).run({ input: { orderId, refundId: id } });
        await writeAgain(shop.scope).run({ input: { orderId, refundId: id } });
        const after = await readTransactions(orderId);
        expect(after).toHaveLength(1);
        expect(roundToCents(String(after[0]?.amount))).toBe(-DISH_CENTS);
    });
});
