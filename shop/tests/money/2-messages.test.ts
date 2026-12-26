import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayMethod,
    PointsKind,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { createMollieClient } from '@mollie/api-client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../apps/medusa/src/modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../apps/medusa/src/modules/payments/service.ts';
import { POINTS_MODULE } from '../../apps/medusa/src/modules/points/index.ts';
import type { PointsService } from '../../apps/medusa/src/modules/points/service.ts';
import { PRINTING_MODULE } from '../../apps/medusa/src/modules/printing/index.ts';
import type { PrintingService } from '../../apps/medusa/src/modules/printing/service.ts';
import { retryPayment } from '../../apps/medusa/src/workflows/payments/retry-payment.ts';
import { syncPayments } from '../../apps/medusa/src/workflows/payments/sync-payments.ts';
import { placeOrder } from '../../apps/medusa/src/workflows/place/place-order.ts';
import { PageAction } from '../../infra/local/mollie/page.ts';
import { PaymentChoice } from '../../infra/local/mollie/store.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish } from './shop.ts';
import { killWhen, waitFor, whileStopped } from './together.ts';
import { letTimePass, readAlerts, readMessages, readPayments } from './watch.ts';

const DISH_CENTS = 1950;
const MADE_UP = 'tr_verzonnen12345';
const LONG_TEST = 240_000;

let shop: MoneyShop<PretendMollie>;
let dish: TestDish;
let checked: string[] = [];

async function newOrder(cart: NewCart = {}): Promise<string> {
    const { orderId } = await shop.order({
        dishes: [{ dishId: dish.id }],
        ...cart,
    });
    checked.push(orderId);
    return orderId;
}

function waitForReceived(orderId: string) {
    return waitFor(
        'The received order',
        () => shop.readState(orderId),
        (state) => state === OrderState.Received,
    );
}

function payments(): PaymentsService {
    return shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
}

function mollieEndpoint(): string {
    return shop.mollie.settings.MOLLIE_API_ENDPOINT ?? '';
}

async function silenceMollie(isSilent: boolean): Promise<void> {
    await fetch(new URL('/', mollieEndpoint()), {
        body: new URLSearchParams({
            action: isSilent ? PageAction.Silence : PageAction.Speak,
        }),
        method: 'POST',
        redirect: 'manual',
    });
}

async function countAtMollie(orderId: string): Promise<number> {
    const client = createMollieClient({
        apiEndpoint: mollieEndpoint(),
        apiKey: shop.mollie.key,
    });
    const found = await client.payments.page({ limit: 250 });
    return found.filter(({ metadata }) =>
        JSON.stringify(metadata).includes(orderId),
    ).length;
}

async function expectPaidOnce(orderId: string): Promise<void> {
    expect(await shop.checkMoney(orderId)).toMatchObject({
        backCents: 0,
        openCents: 0,
        paidCents: DISH_CENTS,
    });
    const booked = (await readPayments(shop, orderId)).filter(
        ({ outcome }) => outcome === PaymentOutcome.Booked,
    );
    expect(booked).toHaveLength(1);
    expect(await shop.readLedger(orderId)).toMatchObject([
        { kind: AmountRowKind.Sale, netCents: DISH_CENTS },
    ]);
    expect(
        await readMessages(shop, orderId, MessageKind.OrderConfirmed),
    ).toHaveLength(1);
    expect(await readAlerts(shop, orderId, AlertKind.OrderNew)).toHaveLength(1);
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    dish = await shop.newDish({ priceCents: DISH_CENTS });
});

afterEach(async () => {
    for (const orderId of checked) {
        await shop.checkMoney(orderId);
    }
    checked = [];
});

afterAll(() => shop.stop());

describe('money check 2: messages of Mollie', () => {
    it(
        'scenario 11: three messages, all late, count once',
        async () => {
            const customerId = await shop.newCustomer();
            const orderId = await newOrder({ customerId });
            const mollieId = await shop.answerPayment(
                orderId,
                PaymentChoice.Paid,
            );
            await whileStopped(shop.started.worker, () =>
                shop.sendMessage(mollieId, 3),
            );
            await waitForReceived(orderId);
            await shop.sendMessage(mollieId);
            await waitFor(
                'Every handled message',
                () => payments().listMollieMessages({ mollie_id: mollieId }),
                (messages) =>
                    messages.length >= 4 &&
                    messages.every((message) => message.handled_at !== null),
            );
            await expectPaidOnce(orderId);
            const entries = await shop.scope
                .resolve<PointsService>(POINTS_MODULE)
                .listPointsEntries({ order_id: orderId });
            expect(entries.map(({ kind }) => kind)).toEqual([
                PointsKind.Earned,
            ]);
            const jobs = await shop.scope
                .resolve<PrintingService>(PRINTING_MODULE)
                .listPrintJobs({ order_id: orderId });
            expect(jobs.length).toBeLessThanOrEqual(1);
        },
        LONG_TEST,
    );

    it('messages out of order end in the same state', async () => {
        const orderId = await newOrder();
        const failed = await shop.answerPayment(orderId, PaymentChoice.Failed);
        await retryPayment(shop.scope, {
            actor: { kind: ActorKind.Guest },
            cardToken: null,
            channel: Channel.Site,
            key: crypto.randomUUID(),
            method: PayMethod.Ideal,
            orderId,
        });
        await shop.pay(orderId);
        await waitForReceived(orderId);
        await shop.sendMessage(failed);
        await waitFor(
            'The handled old message',
            () => payments().listMollieMessages({ mollie_id: failed }),
            (messages) =>
                messages.length > 0 &&
                messages.every((message) => message.handled_at !== null),
        );
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        await expectPaidOnce(orderId);
    });

    it('the job finds a message that never came', async () => {
        const orderId = await newOrder();
        await shop.answerPayment(orderId, PaymentChoice.Paid);
        await letTimePass(shop, orderId, 2);
        await syncPayments(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        await expectPaidOnce(orderId);
    });

    it(
        'a worker that is killed halfway books the payment once',
        async () => {
            const orderId = await newOrder();
            const mollieId = await shop.answerPayment(
                orderId,
                PaymentChoice.Paid,
            );
            await Promise.all([
                killWhen(
                    shop.started.worker,
                    'The saved message',
                    () =>
                        payments().listMollieMessages({ mollie_id: mollieId }),
                    (messages) => messages.length > 0,
                ),
                shop.sendMessage(mollieId),
            ]);
            await letTimePass(shop, orderId, 2);
            await syncPayments(shop.scope);
            await waitForReceived(orderId);
            await expectPaidOnce(orderId);
        },
        LONG_TEST,
    );

    it('scenario 12: no answer at the start gives one payment', async () => {
        const cartId = await shop.newCart({ dishes: [{ dishId: dish.id }] });
        const { result } = await placeOrder(shop.scope).run({
            input: await shop.readOrderInput(cartId, WayToPay.Online),
        });
        const { orderId } = result;
        checked.push(orderId);
        await silenceMollie(true);
        try {
            await expect(shop.startPaying(orderId)).rejects.toMatchObject({
                code: 'shop:payment_unanswered',
            });
        } finally {
            await silenceMollie(false);
        }
        const [creating] = await readPayments(shop, orderId);
        expect(creating).toMatchObject({
            mollie_id: null,
            state: PaymentState.Creating,
        });
        await letTimePass(shop, orderId, 2);
        await syncPayments(shop.scope);
        const attempts = await readPayments(shop, orderId);
        expect(attempts.map(({ id }) => id)).toEqual([creating?.id]);
        expect(await countAtMollie(orderId)).toBe(1);
        await shop.pay(orderId);
        await waitForReceived(orderId);
        await expectPaidOnce(orderId);
    });

    it('scenario 15: another amount is shown and never booked', async () => {
        const orderId = await newOrder();
        const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
        const [line] = await orders.listOrderLineAmounts({
            order_id: orderId,
        });
        await orders.updateOrderLineAmounts({
            gross_cents: DISH_CENTS + 100,
            id: line?.id ?? '',
            net_cents: DISH_CENTS + 100,
        });
        const mollieId = await shop.pay(orderId);
        await waitFor(
            'The payment that is only shown',
            () => readPayments(shop, orderId),
            ([payment]) => payment?.outcome === PaymentOutcome.Shown,
        );
        await shop.sendMessage(mollieId);
        expect(await shop.readState(orderId)).toBe(
            OrderState.WaitingForPayment,
        );
        expect(await shop.readLedger(orderId)).toEqual([]);
        expect(
            await readAlerts(shop, orderId, AlertKind.PaymentCheck),
        ).toHaveLength(1);
        expect((await shop.checkMoney(orderId)).paidCents).toBe(0);
    });

    it('scenario 17: a made-up number gets the same answer', async () => {
        const orderId = await newOrder();
        const { mollie_id: known } = await shop.newestPayment(orderId);
        const ask = async (id: string) => {
            const response = await fetch(
                `${shop.started.server.address}/wp-json/mollie/v1/webhook`,
                { body: new URLSearchParams({ id }), method: 'POST' },
            );
            return { status: response.status, text: await response.text() };
        };
        const answer = await ask(known);
        expect(answer.status).toBe(200);
        expect(await ask(MADE_UP)).toEqual(answer);
        expect(await ask('geen nummer')).toEqual(answer);
        await waitFor(
            'The handled made-up message',
            () => payments().listMollieMessages({ mollie_id: MADE_UP }),
            ([message]) => message?.handled_at !== null,
        );
        expect(await payments().listMolliePayments({ mollie_id: MADE_UP }))
            .toEqual([]);
        expect(await shop.readState(orderId)).toBe(
            OrderState.WaitingForPayment,
        );
    });
});
