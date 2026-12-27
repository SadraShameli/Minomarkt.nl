import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { correctStep } from '@minomarkt/medusa/src/workflows/orders/correct-step';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import {
    BookingState,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PretendMollie } from '../mollie.ts';
import { startPretendMoneyShop } from '../setup.ts';
import type { MoneyShop } from '../shop.ts';
import { StoppedAction } from '../stop-at.ts';
import {
    LONG_TEST,
    stopBeforeEveryWrite,
    type StoppedCase,
} from './every-write.ts';
import {
    countNotes,
    HELD_ONCE,
    newStockedCart,
    orderUpTo,
    readOpenFulfillments,
    readPlaces,
    TOTAL_CENTS,
    USED_ONCE,
} from './stocked-order.ts';

const REASON = 'Verkeerde knop';

type StateToCorrect = typeof OrderState.PickedUp | typeof OrderState.Ready;

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

function correction(orderId: string, seenState: StateToCorrect) {
    return { ...askedBy(owner), orderId, reason: REASON, seenState };
}

async function newCase(seenState: StateToCorrect) {
    const { cart, readStock } = await newStockedCart(shop);
    const orderId = await orderUpTo(
        shop,
        owner,
        cart,
        WayToPay.Cash,
        seenState,
    );
    return {
        asked: {
            action: StoppedAction.CorrectStep,
            input: correction(orderId, seenState),
        },
        orderId,
        readStock,
    } as const;
}

type CorrectedOrder = Awaited<ReturnType<typeof newCase>>;

function correctedCase(
    from: StateToCorrect,
    to: OrderState,
    check: (order: CorrectedOrder) => Promise<void>,
): StoppedCase<CorrectedOrder> {
    return {
        check: async (order, { runJob }) => {
            const { orderId } = order;
            const state = await shop.readState(orderId);
            await runJob();
            if (state === from) {
                await correctStep(shop.scope).run({
                    input: correction(orderId, from),
                });
            }
            expect(await shop.readState(orderId)).toBe(to);
            expect(await countNotes(shop, orderId, REASON)).toBe(1);
            expect(
                await shop.scope
                    .resolve<StaffService>(STAFF_MODULE)
                    .listActionLogs({
                        action: StaffAction.OrderCorrectStep,
                        subject: orderId,
                    }),
            ).toHaveLength(1);
            await check(order);
        },
        make: () => newCase(from),
    };
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
});

afterAll(() => shop.stop());

describe('a step back that stops before any write', () => {
    it(
        'from ready gives the stock of before',
        async () => {
            const faults = await stopBeforeEveryWrite(
                shop,
                correctedCase(
                    OrderState.Ready,
                    OrderState.Preparing,
                    async ({ orderId, readStock }) => {
                        expect(await readStock()).toEqual([
                            HELD_ONCE,
                            HELD_ONCE,
                        ]);
                        expect(
                            await readOpenFulfillments(shop, orderId),
                        ).toEqual([]);
                        await makeReady(shop.scope).run({
                            input: { ...askedBy(owner), orderId },
                        });
                        expect(await readStock()).toEqual([
                            USED_ONCE,
                            USED_ONCE,
                        ]);
                        await shop.checkMoney(orderId);
                    },
                ),
            );
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );

    it(
        'from picked up takes the cash back once and holds the place',
        async () => {
            const readCash = (orderId: string) =>
                shop.scope
                    .resolve<PaymentsService>(PAYMENTS_MODULE)
                    .listCashPayments({ order_id: orderId });
            const faults = await stopBeforeEveryWrite(
                shop,
                correctedCase(
                    OrderState.PickedUp,
                    OrderState.Ready,
                    async ({ orderId, readStock }) => {
                        expect(await readStock()).toEqual([
                            USED_ONCE,
                            USED_ONCE,
                        ]);
                        const cash = await readCash(orderId);
                        expect(cash).toHaveLength(1);
                        expect(cash[0]).toMatchObject({
                            taken_back_at: expect.any(Date) as unknown,
                            taken_back_by: owner.staffId,
                            taken_back_reason: expect.stringContaining(
                                REASON,
                            ) as unknown,
                        });
                        expect(await readPlaces(shop, orderId)).toEqual([
                            BookingState.Active,
                        ]);
                        const [fulfillment, ...others] =
                            await readOpenFulfillments(shop, orderId);
                        expect(others).toEqual([]);
                        expect(fulfillment?.delivered_at).toBeNull();
                        expect(await shop.checkMoney(orderId)).toMatchObject({
                            openCents: TOTAL_CENTS,
                            paidCents: 0,
                        });
                        await handOver(shop.scope, {
                            ...askedBy(owner),
                            orderId,
                        });
                        expect(await shop.checkMoney(orderId)).toMatchObject({
                            openCents: 0,
                            paidCents: TOTAL_CENTS,
                        });
                        expect(await readCash(orderId)).toHaveLength(2);
                    },
                ),
            );
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );
});
