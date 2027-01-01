import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { PRINTING_MODULE } from '@minomarkt/medusa/src/modules/printing/index';
import type { PrintingService } from '@minomarkt/medusa/src/modules/printing/service';
import { orderAndPay } from '@minomarkt/medusa/src/workflows/checkout/order-and-pay';
import { retryPayment } from '@minomarkt/medusa/src/workflows/payments/retry-payment';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { placeOrder } from '@minomarkt/medusa/src/workflows/place/place-order';
import { readOrderMoney } from '@minomarkt/medusa/src/workflows/place/read-order-money';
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
import { PageAction } from '@minomarkt/tests/fakes/mollie/page';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { mollieClient, type PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish } from './shop.ts';
import { killWhen, waitFor, whileStopped } from './together.ts';
import {
    letTimePass,
    readAlerts,
    readMessages,
    readPayments,
    waitForAlert,
    waitForFreeOrder,
} from './watch.ts';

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
    const found = await mollieClient(shop.mollie).payments.list({ limit: 250 });
    const { payments: rows = [] } = found.result.embedded;
    return rows.filter(({ metadata }) =>
        JSON.stringify(metadata ?? null).includes(orderId),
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
    return () => shop.stop();
});

beforeAll(async () => {
    dish = await shop.newDish({ priceCents: DISH_CENTS });
});

afterEach(async () => {
    for (const orderId of checked) {
        await shop.checkMoney(orderId);
    }
    checked = [];
});

describe('money check 2: messages of Mollie', () => {
    it('books a paid response before a webhook or return', async () => {
        const cartId = await shop.newCart({ dishes: [{ dishId: dish.id }] });
        const input = await shop.readOrderInput(cartId, WayToPay.Online);
        shop.mollie.payNextWithoutWebhook();
        const placed = await orderAndPay(shop.scope, {
            ...input,
            cardToken: null,
        });
        checked.push(placed.orderId);
        expect(placed.payAddress).toBeNull();
        expect(await shop.readState(placed.orderId)).toBe(OrderState.Received);
        await expectPaidOnce(placed.orderId);
        const { mollie_id } = await shop.newestPayment(placed.orderId);
        const received = await payments().listMollieMessages({ mollie_id });
        expect(received).toHaveLength(0);
        await shop.sendMessage(mollie_id);
        await waitFor(
            'Late callback processed',
            () => payments().listMollieMessages({ mollie_id }),
            (rows) => rows.some((row) => row.handled_at !== null),
        );
        await expectPaidOnce(placed.orderId);
    });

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
            expectedOpenCents: (await readOrderMoney(shop.scope, orderId))
                .openCents,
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
            await waitForFreeOrder(shop, orderId);
            await letTimePass(shop, orderId, 2);
            await syncPayments(shop.scope);
            await waitForReceived(orderId);
            await expectPaidOnce(orderId);
        },
        LONG_TEST,
    );

    it('scenario 12: no answer at the start gives one payment', async () => {
        const cartId = await shop.newCart({ dishes: [{ dishId: dish.id }] });
        const { orderId } = await placeOrder(
            shop.scope,
            await shop.readOrderInput(cartId, WayToPay.Online),
        );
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
        await waitForAlert(shop, orderId, AlertKind.PaymentCheck);
        expect((await shop.checkMoney(orderId)).paidCents).toBe(0);
    });

    it('scenario 17: a made-up number gets the same answer', async () => {
        const orderId = await newOrder();
        const { mollie_id: known } = await shop.newestPayment(orderId);
        const ask = async (id: string) => {
            const response = await fetch(
                `${shop.started.server.address}/webhooks/mollie`,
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
        expect(
            await payments().listMolliePayments({ mollie_id: MADE_UP }),
        ).toEqual([]);
        expect(await shop.readState(orderId)).toBe(
            OrderState.WaitingForPayment,
        );
    });
});
