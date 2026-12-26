import { createMollieClient } from '@mollie/api-client';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PageAction } from '../../../../infra/local/mollie/page.ts';
import { startMollie } from '../../../../infra/local/mollie/server.ts';
import {
    PaymentChoice,
    RefundAnswer,
} from '../../../../infra/local/mollie/store.ts';

const MINUTE = 60_000;
const SHOP = 'https://localhost:1/afrekenen/';

let folder: string;
let passed: number;
let received: string[];
let answers: number[];
let shop: ReturnType<typeof startShop>;
let mollie: ReturnType<typeof startMollie>;

function startShop() {
    return Bun.serve({
        hostname: '127.0.0.1',
        port: 0,
        fetch: async (request) => {
            received.push(await request.text());
            return new Response(null, { status: answers.shift() ?? 200 });
        },
    });
}

function start() {
    return startMollie({
        port: 0,
        file: join(folder, 'state.json'),
        now: () => new Date(Date.now() + passed),
    });
}

function client(apiKey = 'test_invented') {
    return createMollieClient({
        apiKey,
        apiEndpoint: `${mollie.address}/v2/`,
    });
}

function euros(value: string) {
    return { currency: 'EUR', value };
}

function makePayment(idempotencyKey?: string, description = 'Bestelling 1') {
    return client().payments.create({
        amount: euros('25.00'),
        description,
        redirectUrl: SHOP,
        cancelUrl: `${SHOP}?gestopt=1`,
        webhookUrl: `http://localhost:${shop.port}/bericht`,
        metadata: { key: 'mino-pay:1' },
        idempotencyKey,
    });
}

function press(path: string, fields: Record<string, string>) {
    return fetch(`${mollie.address}${path}`, {
        method: 'POST',
        body: new URLSearchParams(fields),
        redirect: 'manual',
    });
}

function choose(id: string, choice: PaymentChoice) {
    return press(`/pay/${id}`, { choice });
}

function act(id: string, fields: Record<string, string>) {
    return press(`/pay/${id}/actions`, fields);
}

async function makePaidPayment() {
    const payment = await makePayment();
    await choose(payment.id, PaymentChoice.Paid);
    return payment;
}

function refund(paymentId: string, value: string) {
    return client().paymentRefunds.create({
        paymentId,
        amount: euros(value),
        metadata: { key: 'mino-refund:1' },
    });
}

beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'pretend-mollie-'));
    passed = 0;
    received = [];
    answers = [];
    shop = startShop();
    mollie = start();
});

afterEach(async () => {
    await mollie.stop();
    await shop.stop(true);
    rmSync(folder, { recursive: true });
});

describe('making and reading payments', () => {
    it('gives an open payment with a page to pay on', async () => {
        const payment = await makePayment();

        expect(payment).toMatchObject({
            status: 'open',
            isCancelable: true,
            method: null,
            amount: euros('25.00'),
            metadata: { key: 'mino-pay:1' },
        });
        expect(payment.getCheckoutUrl()).toBe(
            `${mollie.address}/pay/${payment.id}`,
        );
    });

    it('sends the customer to localhost, also when a container asks', async () => {
        const { id } = await makePayment();
        const answer = await fetch(`${mollie.address}/v2/payments/${id}`, {
            headers: {
                authorization: 'Bearer test_invented',
                host: 'host.docker.internal:4000',
            },
        });

        expect(await answer.json()).toMatchObject({
            _links: {
                checkout: { href: `${mollie.address}/pay/${id}` },
            },
        });
    });

    it('accepts a payment without metadata', async () => {
        const payment = await client().payments.create({
            amount: euros('0.01'),
            description: 'Bestelling 2',
            redirectUrl: SHOP,
        });

        expect(payment.metadata).toBeNull();
    });

    it.each(['1', '1,00', '0.00', '-1.00', '1.000'])(
        'refuses the amount %s',
        async (value) => {
            await expect(
                client().payments.create({
                    amount: euros(value),
                    description: 'Bestelling 3',
                    redirectUrl: SHOP,
                }),
            ).rejects.toMatchObject({ statusCode: 422 });
        },
    );

    it('sends no messages away from this computer', async () => {
        await expect(
            client().payments.create({
                amount: euros('1.00'),
                description: 'Bestelling 4',
                redirectUrl: SHOP,
                webhookUrl: 'https://shop.example.test/bericht',
            }),
        ).rejects.toMatchObject({ statusCode: 422, field: 'webhookUrl' });
    });

    it('refuses a live key and an unknown payment', async () => {
        await expect(
            client('live_invented').payments.page(),
        ).rejects.toMatchObject({ statusCode: 401 });
        await expect(
            client().payments.get('tr_unknown'),
        ).rejects.toMatchObject({ statusCode: 404 });
    });

    it('lists every payment once, newest first', async () => {
        for (let number = 0; number < 130; number += 1) {
            await makePayment(undefined, `Bestelling ${number}`);
        }
        const names: string[] = [];
        for await (const payment of client().payments.iterate()) {
            names.push(payment.description);
        }

        expect(names).toHaveLength(130);
        expect(new Set(names).size).toBe(130);
        expect(names[0]).toBe('Bestelling 129');
    });

    it('lists the ways to pay', async () => {
        const methods = await client().methods.list();

        expect(methods.map((method) => method.id)).toEqual([
            'ideal',
            'creditcard',
        ]);
    });

    it('keeps its payments after a restart', async () => {
        const payment = await makePaidPayment();
        await mollie.stop();
        mollie = start();

        expect((await client().payments.get(payment.id)).status).toBe('paid');
    });
});

describe('the key against repeating', () => {
    it('gives the first payment again within the hour', async () => {
        const first = await makePayment('mino-pay:1');
        const second = await makePayment('mino-pay:1');

        expect(second.id).toBe(first.id);
        expect(await client().payments.page()).toHaveLength(1);
    });

    it('forgets the key after an hour', async () => {
        const first = await makePayment('mino-pay:1');
        passed = 61 * MINUTE;

        expect((await makePayment('mino-pay:1')).id).not.toBe(first.id);
    });

    it('refuses the key for another request', async () => {
        await makePayment('mino-pay:1');

        await expect(
            makePayment('mino-pay:1', 'Bestelling 2'),
        ).rejects.toMatchObject({ statusCode: 400 });
    });
});

describe('the choices on the page', () => {
    it.each([
        [PaymentChoice.Paid, 'paid', SHOP],
        [PaymentChoice.Failed, 'failed', SHOP],
        [PaymentChoice.Expired, 'expired', SHOP],
        [PaymentChoice.Canceled, 'canceled', `${SHOP}?gestopt=1`],
    ])('%s ends the payment and sends one message', async (...row) => {
        const [choice, status, address] = row;
        const payment = await makePayment();
        const answer = await choose(payment.id, choice);
        await mollie.takeTurn();

        expect(answer.headers.get('location')).toBe(address);
        expect((await client().payments.get(payment.id)).status).toBe(status);
        await expect.poll(() => received).toEqual([`id=${payment.id}`]);
    });

    it('double sends the message twice', async () => {
        const payment = await makePayment();
        await choose(payment.id, PaymentChoice.Double);

        await expect
            .poll(() => received)
            .toEqual([`id=${payment.id}`, `id=${payment.id}`]);
    });

    it('late cannot be closed and is paid afterwards', async () => {
        const payment = await makePayment();
        await choose(payment.id, PaymentChoice.Late);
        passed = 60 * MINUTE;
        await mollie.takeTurn();

        await expect(
            client().payments.cancel(payment.id),
        ).rejects.toMatchObject({ statusCode: 422 });
        expect((await client().payments.get(payment.id)).status).toBe(
            'pending',
        );
        expect(received).toEqual([]);

        await choose(payment.id, PaymentChoice.Paid);
        expect((await client().payments.get(payment.id)).status).toBe('paid');
    });

    it('no answer keeps the shop waiting without a message', async () => {
        const payment = await makePayment();
        await choose(payment.id, PaymentChoice.NoAnswer);
        const answer = await Promise.race([
            client().payments.get(payment.id),
            Bun.sleep(500),
        ]);

        expect(answer).toBeUndefined();
        expect(received).toEqual([]);

        await act(payment.id, { action: PageAction.Speak });
        expect((await client().payments.get(payment.id)).status).toBe('open');
    });

    it('says that it is not real and shows no foreign HTML', async () => {
        const payment = await makePayment(undefined, '<b>Bestelling</b>');
        const page = await fetch(`${mollie.address}/pay/${payment.id}`);
        const text = await page.text();

        expect(text).toContain('NIET ECHT');
        expect(text).not.toContain('<b>Bestelling</b>');
    });
});

describe('closing and time', () => {
    it('closes an open payment', async () => {
        const payment = await makePayment();

        expect((await client().payments.cancel(payment.id)).status).toBe(
            'canceled',
        );
    });

    it('lets an open payment expire after a quarter', async () => {
        const payment = await makePayment();
        passed = 15 * MINUTE;
        await mollie.takeTurn();

        expect((await client().payments.get(payment.id)).status).toBe(
            'expired',
        );
    });

    it('sends a message again when the shop did not take it', async () => {
        answers = [503];
        const payment = await makePayment();
        await choose(payment.id, PaymentChoice.Paid);
        await expect
            .poll(async () =>
                (await fetch(`${mollie.address}/pay/${payment.id}`)).text(),
            )
            .toContain(': 503');
        expect(received).toHaveLength(1);

        passed = MINUTE;
        await expect.poll(() => received).toHaveLength(2);
    });
});

describe('refunds', () => {
    it('makes a refund and counts it on the payment', async () => {
        const { id } = await makePaidPayment();
        const made = await refund(id, '5.50');

        expect(made).toMatchObject({
            status: 'pending',
            paymentId: id,
            metadata: { key: 'mino-refund:1' },
        });
        expect(await client().payments.get(id)).toMatchObject({
            amountRefunded: euros('5.50'),
            amountRemaining: euros('19.50'),
        });

        passed = MINUTE;
        await mollie.takeTurn();
        const [done] = await client().paymentRefunds.page({ paymentId: id });
        expect(done?.status).toBe('refunded');
    });

    it('refuses too much, and the same amount within the hour', async () => {
        const { id } = await makePaidPayment();
        await refund(id, '3.00');

        await expect(refund(id, '3.00')).rejects.toMatchObject({
            statusCode: 409,
        });
        await expect(refund(id, '22.01')).rejects.toMatchObject({
            statusCode: 422,
        });

        passed = 61 * MINUTE;
        expect((await refund(id, '3.00')).status).toBe('pending');
    });

    it('refuses a refund when the page says so', async () => {
        const { id } = await makePaidPayment();
        await act(id, {
            action: PageAction.RefundAnswer,
            answer: RefundAnswer.Refuse,
        });

        await expect(refund(id, '3.00')).rejects.toMatchObject({
            statusCode: 422,
        });
        expect(await client().refunds.page()).toHaveLength(0);
    });

    it('leaves a refund in the queue until the page ends it', async () => {
        const { id } = await makePaidPayment();
        await act(id, {
            action: PageAction.RefundAnswer,
            answer: RefundAnswer.Queue,
        });
        const queued = await refund(id, '3.00');
        passed = 60 * MINUTE;
        await mollie.takeTurn();
        expect(
            (await client().paymentRefunds.get(queued.id, { paymentId: id }))
                .status,
        ).toBe('queued');

        await act(id, { action: PageAction.FailRefund, id: queued.id });
        expect(
            (await client().paymentRefunds.get(queued.id, { paymentId: id }))
                .status,
        ).toBe('failed');
        expect(await client().payments.get(id)).toMatchObject({
            amountRemaining: euros('25.00'),
        });
    });

    it('keeps a refund that got no answer', async () => {
        const { id } = await makePaidPayment();
        await act(id, {
            action: PageAction.RefundAnswer,
            answer: RefundAnswer.NoAnswer,
        });
        const answer = await Promise.race([refund(id, '5.50'), Bun.sleep(500)]);
        expect(answer).toBeUndefined();

        const refunds = await client().paymentRefunds.page({ paymentId: id });
        expect(refunds.map((entry) => entry.metadata)).toEqual([
            { key: 'mino-refund:1' },
        ]);
    });

    it('lists a refund that was made outside the shop', async () => {
        const { id } = await makePaidPayment();
        await act(id, { action: PageAction.Refund, amount: '10,00' });

        const refunds = await client().refunds.page();
        expect(refunds.map((entry) => entry.amount)).toEqual([euros('10.00')]);
        expect(refunds[0]?.metadata).toBeNull();
    });
});

describe('chargebacks', () => {
    it('makes one and reverses it', async () => {
        const { id } = await makePaidPayment();
        await act(id, { action: PageAction.ChargeBack, amount: '25,00' });
        const [made] = await client().chargebacks.page();
        expect(made).toMatchObject({
            paymentId: id,
            amount: euros('25.00'),
            reversedAt: null,
        });

        await act(id, {
            action: PageAction.ReverseChargeback,
            id: made?.id ?? '',
        });
        const [reversed] = await client().paymentChargebacks.page({
            paymentId: id,
        });
        expect(reversed?.reversedAt).toEqual(expect.any(String));
    });
});
