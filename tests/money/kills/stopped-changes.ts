import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { notPickedUp } from '@minomarkt/medusa/src/workflows/orders/not-picked-up';
import { finishStoppedChange } from '@minomarkt/medusa/src/workflows/orders/settle-difference';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { previewRefund } from '@minomarkt/medusa/src/workflows/refunds/preview-refund';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import { makeReady } from '@minomarkt/medusa/src/workflows/staff-orders/staff-steps';
import { addMinutes } from '@minomarkt/shared/dates';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import {
    CancelCause,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prepareChange } from '../change.ts';
import type { PretendMollie } from '../mollie.ts';
import { startPretendMoneyShop } from '../setup.ts';
import type { MoneyShop } from '../shop.ts';
import { StoppedAction } from '../stop-at.ts';
import {
    type AfterTheStop,
    LONG_TEST,
    stopBeforeEveryWrite,
} from './every-write.ts';
import {
    expectCancelled,
    expectSameAtMedusa,
    expectSameTotalAtMedusa,
    HELD_ONCE,
    NEVER_ORDERED,
    orderUpTo,
    readGivenBack,
    readStockOf,
    STOCK,
    USED_ONCE,
} from './stocked-order.ts';

const DISH_CENTS = 2000;
const SOUP_CENTS = 500;
const PAID_CENTS = DISH_CENTS + SOUP_CENTS;
const PART_CENTS = 300;

interface ChangedOrder {
    readonly backCents: number;
    readonly openCents: number;
    readonly orderId: string;
    readonly readStock: () => ReturnType<typeof readStockOf>;
    readonly soups: number;
}

interface NextAction {
    readonly act: (orderId: string, after: AfterTheStop) => Promise<void>;
    readonly check: (order: ChangedOrder) => Promise<void>;
}

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

async function readSoups(orderId: string): Promise<number> {
    const { lines } = await readOrder(shop.scope, orderId);
    return lines.reduce((sum, { pieces }) => sum + pieces, 0) - 1;
}

async function letThePickupTimeEnd(orderId: string): Promise<void> {
    const pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    const [booking] = await pickup.listPickupBookings({ order_id: orderId });
    await pickup.updatePickupBookings({
        ends_at: addMinutes(new Date(), -1),
        id: booking?.id ?? '',
        starts_at: addMinutes(new Date(), -16),
    });
}

const CANCEL: NextAction = {
    act: async (orderId) => {
        await startCancel(shop.scope, {
            ...askedBy(owner),
            cause: CancelCause.Staff,
            orderId,
            reason: '',
        });
    },
    check: async ({ orderId, readStock }) => {
        await expectCancelled(shop, orderId);
        const given = await readGivenBack(shop, orderId);
        expect(given.reduce((sum, cents) => sum + cents, 0)).toBe(PAID_CENTS);
        expect(await readStock()).toEqual([NEVER_ORDERED, NEVER_ORDERED]);
    },
};

const REFUND: NextAction = {
    act: async (orderId) => {
        await finishStoppedChange(shop.scope, orderId);
        const target = {
            amountCents: PART_CENTS,
            what: RefundWhat.Amount,
        } as const;
        const { key } = await previewRefund(shop.scope, { orderId, target });
        await refundOrder(shop.scope, {
            ...askedBy(owner),
            orderId,
            previewKey: key,
            reason: 'Verzonnen',
            stock: [],
            target,
        });
    },
    check: async ({ backCents, openCents, orderId, readStock, soups }) => {
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: backCents + PART_CENTS,
            onTheWayCents: 0,
            openCents,
            paidCents: PAID_CENTS,
        });
        await expectSameTotalAtMedusa(shop, orderId);
        expect(await readStock()).toEqual([
            HELD_ONCE,
            { held: soups, stocked: STOCK },
        ]);
    },
};

const NOT_PICKED_UP: NextAction = {
    act: async (orderId) => {
        await makeReady(shop.scope).run({
            input: { ...askedBy(owner), orderId },
        });
        await letThePickupTimeEnd(orderId);
        await notPickedUp(shop.scope, { ...askedBy(owner), orderId });
    },
    check: async ({ backCents, orderId, readStock, soups }) => {
        expect(await shop.readState(orderId)).toBe(OrderState.NotPickedUp);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents,
            onTheWayCents: 0,
            openCents: 0,
            paidCents: PAID_CENTS,
        });
        expect(await readStock()).toEqual([
            USED_ONCE,
            { held: 0, stocked: STOCK - soups },
        ]);
    },
};

const TWO_JOBS: NextAction = {
    act: (_orderId, { runJob }) => runJob(2),
    check: async ({ backCents, openCents, orderId, readStock, soups }) => {
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents,
            onTheWayCents: 0,
            openCents,
            paidCents: PAID_CENTS,
        });
        await expectSameTotalAtMedusa(shop, orderId);
        expect(await readStock()).toEqual([
            HELD_ONCE,
            { held: soups, stocked: STOCK },
        ]);
    },
};

const NEXT_ACTIONS = [
    ['a cancel', CANCEL],
    ['a refund', REFUND],
    ['not picked up', NOT_PICKED_UP],
    ['two jobs together', TWO_JOBS],
] as const;

export function checkStoppedChanges(direction: string, wanted: number) {
    beforeAll(async () => {
        shop = await startPretendMoneyShop();
        owner = await shop.newStaff(Role.Owner);
    });

    afterAll(() => shop.stop());

    describe('a change that stops before any write', () => {
        it.each(NEXT_ACTIONS)(
            direction + ', then at once %s',
            async (_name, { act, check }) => {
                const faults = await stopBeforeEveryWrite(shop, {
                    check: async ({ orderId, readStock }, after) => {
                        await act(orderId, after);
                        await after.runJob();
                        const soups = await readSoups(orderId);
                        expect(
                            after.isStopped ? [1, wanted] : [wanted],
                        ).toContain(soups);
                        const differenceCents = (soups - 1) * SOUP_CENTS;
                        await check({
                            backCents: Math.max(0, -differenceCents),
                            openCents: Math.max(0, differenceCents),
                            orderId,
                            readStock,
                            soups,
                        });
                        await expectSameAtMedusa(shop, orderId);
                    },
                    make: async () => {
                        const dish = await shop.newDish({
                            priceCents: DISH_CENTS,
                            stock: STOCK,
                        });
                        const soup = await shop.newDish({
                            priceCents: SOUP_CENTS,
                            stock: STOCK,
                        });
                        const orderId = await orderUpTo(
                            shop,
                            owner,
                            {
                                dishes: [
                                    { dishId: dish.id },
                                    { dishId: soup.id },
                                ],
                            },
                            WayToPay.Online,
                            OrderState.Preparing,
                        );
                        const { lines } = await readOrder(shop.scope, orderId);
                        const line = lines.find(
                            ({ dishId }) => dishId === soup.id,
                        );
                        const { input } = await prepareChange(
                            shop,
                            owner,
                            orderId,
                            {
                                lines: [
                                    { lineId: line?.id ?? '', pieces: wanted },
                                ],
                            },
                        );
                        return {
                            asked: { action: StoppedAction.ChangeOrder, input },
                            orderId,
                            readStock: () =>
                                readStockOf(shop, [
                                    dish.variantId,
                                    soup.variantId,
                                ]),
                        };
                    },
                });
                expect(faults).toEqual([]);
            },
            LONG_TEST,
        );
    });
}
