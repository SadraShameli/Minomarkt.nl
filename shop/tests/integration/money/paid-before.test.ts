import { randomUUID } from 'node:crypto';

import {
    OrderState,
    PaymentOutcome,
    PaymentState,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import {
    type EarlierPerson,
    findPaidBefore,
    paidBefore,
} from '../../../apps/medusa/src/modules/orders/paid-before.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;
let orders: OrdersService;
let payments: PaymentsService;
let lastNumber = 700_000;

function newPerson(): EarlierPerson & { emailKey: string; phoneKey: string } {
    return {
        customerId: null,
        emailKey: randomUUID(),
        phoneKey: randomUUID(),
        exceptOrderId: null,
    };
}

async function makeOrder(
    keys: { email_key?: string; phone_key?: string },
): Promise<string> {
    const orderId = `order_${randomUUID()}`;
    lastNumber += 1;
    await orders.createOrderRecords({
        order_id: orderId,
        state: OrderState.Received,
        visible_number: lastNumber,
        access_key: randomUUID(),
        way_to_pay: WayToPay.Online,
        channel: Channel.Site,
        placed_at: new Date(),
        ...keys,
    });
    return orderId;
}

async function pay(
    orderId: string,
    outcome: PaymentOutcome,
): Promise<string> {
    const { id } = await payments.createMolliePayments({
        order_id: orderId,
        amount_cents: 2500,
        state: PaymentState.Paid,
        outcome,
        key: randomUUID(),
    });
    return id;
}

async function refund(
    orderId: string,
    paymentId: string,
    amountCents: number,
): Promise<void> {
    await payments.createRefundRecords({
        order_id: orderId,
        mollie_payment_id: paymentId,
        purpose: RefundPurpose.Order,
        amount_cents: amountCents,
        way: RefundWay.Online,
        key: randomUUID(),
        state: RefundState.AtMollie,
        source: RefundSource.Staff,
        requested_at: new Date(),
    });
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    payments = shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
});

afterAll(() => shop.stop());

describe('paidBefore', () => {
    it('finds a paid order by email address and by phone number', async () => {
        const person = newPerson();
        await pay(
            await makeOrder({ email_key: person.emailKey }),
            PaymentOutcome.Booked,
        );
        expect(await paidBefore(shop.scope, person)).toBe(true);
        expect(
            await paidBefore(shop.scope, { ...person, emailKey: null }),
        ).toBe(false);

        await pay(
            await makeOrder({ phone_key: person.phoneKey }),
            PaymentOutcome.Booked,
        );
        expect(
            await paidBefore(shop.scope, { ...person, emailKey: null }),
        ).toBe(true);
    });

    it('leaves out the order at hand', async () => {
        const person = newPerson();
        const orderId = await makeOrder({ email_key: person.emailKey });
        await pay(orderId, PaymentOutcome.Booked);
        expect(
            await paidBefore(shop.scope, { ...person, exceptOrderId: orderId }),
        ).toBe(false);
    });

    it('does not count an order whose payment went back', async () => {
        const person = newPerson();
        const orderId = await makeOrder({ email_key: person.emailKey });
        await pay(orderId, PaymentOutcome.PaidBack);
        expect(await paidBefore(shop.scope, person)).toBe(false);
    });

    it('counts an order until everything is refunded', async () => {
        const person = newPerson();
        const orderId = await makeOrder({ email_key: person.emailKey });
        const paymentId = await pay(orderId, PaymentOutcome.Booked);
        await refund(orderId, paymentId, 1000);
        expect(await paidBefore(shop.scope, person)).toBe(true);
        await refund(orderId, paymentId, 1500);
        expect(await paidBefore(shop.scope, person)).toBe(false);
    });

    it('counts cash, until the step is put back', async () => {
        const person = newPerson();
        const orderId = await makeOrder({ email_key: person.emailKey });
        const cash = await payments.createCashPayments({
            order_id: orderId,
            payment_id: `pay_${randomUUID()}`,
            amount_cents: 2500,
            received_at: new Date(),
        });
        expect(await findPaidBefore(shop.scope, person)).toEqual([
            { orderId, number: String(lastNumber) },
        ]);
        await payments.updateCashPayments({
            id: cash.id,
            taken_back_at: new Date(),
        });
        expect(await paidBefore(shop.scope, person)).toBe(false);
    });

    it('knows nobody without an account, address or number', async () => {
        expect(
            await paidBefore(shop.scope, {
                customerId: null,
                emailKey: null,
                phoneKey: null,
                exceptOrderId: null,
            }),
        ).toBe(false);
    });
});
