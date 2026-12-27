import { RefundAnswer } from '@minomarkt/infra/local/mollie/store';
import {
    continueCancel,
    startCancel,
} from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    CancelCause,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PretendMollie } from '../mollie.ts';
import { startPretendMoneyShop } from '../setup.ts';
import type { MoneyShop } from '../shop.ts';
import { StoppedAction } from '../stop-at.ts';
import { readMessages } from '../watch.ts';
import { LONG_TEST, stopBeforeEveryWrite } from './every-write.ts';
import {
    countNotes,
    expectCancelled,
    NEVER_ORDERED,
    newStockedCart,
    orderUpTo,
    readGivenBack,
    TOTAL_CENTS,
} from './stocked-order.ts';

const REASON = 'Klant is ziek';

const REQUESTED: ReadonlySet<OrderState> = new Set([
    OrderState.CancelRequested,
    OrderState.Cancelled,
]);

interface OrderToCancel {
    readonly isPaid: boolean;
    readonly isRefused: boolean;
    readonly state: OrderState;
    readonly way: WayToPay;
}

const PAID: OrderToCancel = {
    isPaid: true,
    isRefused: false,
    state: OrderState.Received,
    way: WayToPay.Online,
};

const ORDERS: readonly (readonly [name: string, order: OrderToCancel])[] = [
    ['a paid order', PAID],
    ['a ready order', { ...PAID, state: OrderState.Ready }],
    ['a cash order', { ...PAID, isPaid: false, way: WayToPay.Cash }],
    [
        'a waiting order',
        { ...PAID, isPaid: false, state: OrderState.WaitingForPayment },
    ],
    [
        'an order of which Mollie refuses the refund',
        { ...PAID, isRefused: true },
    ],
];

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

function cancellation(orderId: string) {
    return {
        ...askedBy(owner),
        cause: CancelCause.Staff,
        orderId,
        reason: REASON,
    };
}

async function acceptRefund(orderId: string): Promise<void> {
    expect(await shop.readState(orderId)).toBe(OrderState.CancelRequested);
    expect(await readGivenBack(shop, orderId)).toEqual([]);
    const { mollie_id: mollieId } = await shop.newestPayment(orderId);
    await shop.mollie.answerRefunds(mollieId, RefundAnswer.Accept);
    await continueCancel(shop.scope, orderId);
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
});

afterAll(() => shop.stop());

describe('a cancel that stops before any write', () => {
    it.each(ORDERS)(
        'ends at zero for %s',
        async (_name, { isPaid, isRefused, state, way }) => {
            const backCents = isPaid ? [TOTAL_CENTS] : [];
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId, readStock }, { runJob }) => {
                    const reached = await shop.readState(orderId);
                    await runJob();
                    if (!REQUESTED.has(reached)) {
                        await startCancel(shop.scope, cancellation(orderId));
                    }
                    if (isRefused) {
                        await acceptRefund(orderId);
                    }
                    await runJob();
                    await expectCancelled(shop, orderId);
                    expect(await readStock()).toEqual([
                        NEVER_ORDERED,
                        NEVER_ORDERED,
                    ]);
                    expect(await readGivenBack(shop, orderId)).toEqual(
                        backCents,
                    );
                    expect(await countNotes(shop, orderId, REASON)).toBe(1);
                    expect(
                        await readMessages(
                            shop,
                            orderId,
                            MessageKind.OrderCancelled,
                        ),
                    ).toHaveLength(
                        state === OrderState.WaitingForPayment ? 0 : 1,
                    );
                    if (isPaid) {
                        const { mollie_id: mollieId } =
                            await shop.newestPayment(orderId);
                        const { refundedCents } =
                            await shop.mollie.read(mollieId);
                        expect(refundedCents).toBe(TOTAL_CENTS);
                    }
                },
                make: async () => {
                    const { cart, readStock } = await newStockedCart(shop);
                    const orderId = await orderUpTo(
                        shop,
                        owner,
                        cart,
                        way,
                        state,
                    );
                    if (isRefused) {
                        const { mollie_id: mollieId } =
                            await shop.newestPayment(orderId);
                        await shop.mollie.answerRefunds(
                            mollieId,
                            RefundAnswer.Refuse,
                        );
                    }
                    return {
                        asked: {
                            action: StoppedAction.CancelOrder,
                            input: cancellation(orderId),
                        },
                        orderId,
                        readStock,
                    };
                },
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );
});
