import { randomUUID } from 'node:crypto';

import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    BookingState,
    OrderSource,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { LEDGER_MODULE } from '@minomarkt/medusa/src/modules/ledger/index';
import type { LedgerService } from '@minomarkt/medusa/src/modules/ledger/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import {
    orderReceived,
    orderWaiting,
} from '@minomarkt/medusa/src/workflows/place/order-received';
import { readOrderMoney } from '@minomarkt/medusa/src/workflows/place/read-order-money';
import { saveLineAmounts } from '@minomarkt/medusa/src/workflows/place/save-line-amounts';
import { saveOrderRecord } from '@minomarkt/medusa/src/workflows/place/save-order-record';
import { type StartedShop, startShop } from '../start.ts';

const HOLD_END = new Date('2099-01-01T12:00:00Z');
const SYSTEM = {
    actor: { kind: ActorKind.System },
    channel: Channel.System,
} as const;

interface NewOrder {
    readonly orderId: string;
    readonly lineId: string;
    readonly number: number;
}

const placeInvented = createWorkflow(
    'place-invented-order',
    (input: WorkflowData<NewOrder>) => {
        saveOrderRecord(
            transform({ input }, ({ input: { number, orderId } }) => ({
                orderId,
                visibleNumber: number,
                wayToPay: WayToPay.Online,
                channel: Channel.Site,
                contact: { email: 'klant@example.test', phone: '0612345678' },
                origin: { source: OrderSource.Direct, detail: '' },
                measuring: null,
                holdUntil: HOLD_END,
                placedAt: new Date(),
                preorderDay: null,
                reviewNoticeShown: false,
                reviewRefused: false,
                pickupConfirmed: true,
                wantsAccount: false,
                note: 'Zonder ui',
            })),
        );
        saveLineAmounts(
            transform({ input }, ({ input: { lineId, orderId } }) => ({
                orderId,
                lines: [
                    {
                        name: 'Soep',
                        choices: [],
                        amounts: {
                            lineId,
                            part: 'goods',
                            vatRate: 900,
                            pieces: 1,
                            grossCents: 550,
                            packageCents: 0,
                            couponCents: 0,
                            pointsCents: 0,
                            netCents: 550,
                            baseCents: 505,
                            vatCents: 45,
                            coupons: [],
                        },
                        depositInPriceCents: 0,
                    },
                ],
            })),
        );
        orderWaiting(
            transform({ input }, ({ input: { orderId } }) => ({
                ...SYSTEM,
                orderId,
                holdUntil: HOLD_END,
            })),
        );
        return new WorkflowResponse(input.orderId);
    },
);

const maybeFail = createStep('fail-after-received', async (fails: boolean) => {
    if (fails) {
        throw new Error('Invented fault');
    }
    return new StepResponse(null);
});

const receiveInvented = createWorkflow(
    'receive-invented-order',
    (input: WorkflowData<{ orderId: string; fails: boolean }>) => {
        orderReceived(
            transform({ input }, ({ input: { orderId } }) => ({
                ...SYSTEM,
                orderId,
                paidAfterHold: false,
            })),
        );
        maybeFail(input.fails);
        return new WorkflowResponse(input.orderId);
    },
);

let shop: StartedShop;
let orders: OrdersService;
let pickup: PickupService;
let orderId: string;
let lastNumber = 800_000;

function receive(fails = false) {
    return receiveInvented(shop.scope).run({ input: { orderId, fails } });
}

async function readBooking() {
    const [booking] = await pickup.listPickupBookings({ order_id: orderId });
    return booking;
}

async function readState() {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    return record?.state;
}

function readKeys() {
    return shop.scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({ key: { $like: `%${orderId}%` } });
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
});

afterAll(() => shop.stop());

beforeEach(async () => {
    const order = await shop.scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        email: 'klant@example.test',
        shipping_address: {
            first_name: 'Verzonnen',
            last_name: 'Klant',
            phone: '0612345678',
            country_code: 'nl',
        },
        items: [{ title: 'Soep', quantity: 1, unit_price: 5.5 }],
    });
    orderId = order.id;
    lastNumber += 1;
    await placeInvented(shop.scope).run({
        input: {
            orderId,
            lineId: order.items?.[0]?.id ?? '',
            number: lastNumber,
        },
    });
    await pickup.createPickupBookings({
        order_id: orderId,
        day: '2099-01-01',
        starts_at: new Date('2099-01-01T16:00:00Z'),
        ends_at: new Date('2099-01-01T16:15:00Z'),
        hold_until: HOLD_END,
        state: BookingState.Active,
    });
});

describe('order-received', () => {
    it('takes the place for good and writes the sale', async () => {
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 550,
            paidCents: 0,
        });
        await receive();
        expect(await readState()).toBe(OrderState.Received);
        expect((await readBooking())?.hold_until).toBeNull();
        const sums = await shop.scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .readSums(orderId);
        expect(sums).toEqual([
            expect.objectContaining({ netCents: 550, vatCents: 45 }),
        ]);
    });

    it('writes and sends nothing twice', async () => {
        await receive();
        const messages = await readKeys();
        expect(messages.length).toBeGreaterThan(0);
        const error: unknown = await receive().catch(
            (thrown: unknown) => thrown,
        );
        expect(readProblem(error)?.code).toBe(ProblemCode.AlreadyDone);
        expect(await readKeys()).toHaveLength(messages.length);
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 550,
        });
    });

    it('can run again after a run that was undone', async () => {
        await expect(receive(true)).rejects.toThrow('Invented fault');
        expect(await readState()).toBe(OrderState.WaitingForPayment);
        expect((await readBooking())?.hold_until).toEqual(HOLD_END);
        expect(await readKeys()).toHaveLength(0);
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 550,
        });
        await receive();
        expect(await readState()).toBe(OrderState.Received);
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 550,
        });
    });
});
